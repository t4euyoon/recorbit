package api

import (
	"bufio"
	"fmt"
	"os"
	"strings"
	"time"

	chzzkClient "chzzk-manager/internal/provider/chzzk"
	"chzzk-manager/internal/config"
	"chzzk-manager/internal/db"
	"chzzk-manager/internal/models"
	"chzzk-manager/internal/provider"
	"chzzk-manager/internal/recorder"
	"chzzk-manager/internal/service"

	jwtware "github.com/gofiber/contrib/jwt"
	"github.com/gofiber/fiber/v2"
	"github.com/golang-jwt/jwt/v5"
)

// SetupRoutes registers all API routes.
func SetupRoutes(app *fiber.App, sched *service.Scheduler, hub *SSEHub) {
	// Login route (Public)
	app.Post("/api/login", Login)

	// Logout route (Public)
	app.Post("/api/logout", Logout)

	// JWT Middleware
	app.Use("/api", jwtware.New(jwtware.Config{
		SigningKey:  jwtware.SigningKey{Key: []byte(os.Getenv("JWT_SECRET"))},
		TokenLookup: "cookie:" + config.JWTCookieName,
		ErrorHandler: func(c *fiber.Ctx, err error) error {
			return respondError(c, fiber.StatusUnauthorized, "Unauthorized")
		},
	}))

	api := app.Group("/api")

	// Auth verification
	api.Get("/auth/verify", func(c *fiber.Ctx) error {
		return c.JSON(fiber.Map{"isAuthenticated": true})
	})

	api.Get("/streamers", GetStreamers(sched))
	api.Post("/streamers", AddStreamer)
	api.Delete("/streamers/:id", DeleteStreamer(sched, hub))
	api.Patch("/streamers/:id", ToggleStreamerActive(sched, hub))

	// Config (AppConfig KV store)
	api.Get("/configs", GetConfigs)
	api.Put("/configs", UpdateConfigs)

	api.Get("/records", GetRecords)
	api.Delete("/records/:id", DeleteRecord)

	api.Get("/metrics", GetMetrics)

	// SSE
	api.Get("/sse", HandleSSE(hub))
	api.Get("/logs/history/:id", GetLogsHistory)

	// Chzzk authenticated features
	api.Get("/auth/session-check", CheckSessionStatus)
	api.Get("/chzzk/following", GetFollowingList)

	// Provider list
	api.Get("/providers", func(c *fiber.Ctx) error {
		return c.JSON(provider.ListMetadata())
	})

	// Health check
	app.Get("/health", func(c *fiber.Ctx) error {
		return c.SendString("OK")
	})
}

// Login -> POST /api/login
func Login(c *fiber.Ctx) error {
	type Request struct {
		User string `json:"user"`
		Pass string `json:"pass"`
	}
	var req Request
	if err := c.BodyParser(&req); err != nil {
		return respondError(c, 400, "invalid request body")
	}

	if req.User != os.Getenv("ADMIN_USER") || req.Pass != os.Getenv("ADMIN_PASS") {
		return respondError(c, 401, "invalid credentials")
	}

	token := jwt.NewWithClaims(jwt.SigningMethodHS256, jwt.MapClaims{
		"user": req.User,
		"exp":  time.Now().Add(config.JWTExpiry).Unix(),
	})

	t, err := token.SignedString([]byte(os.Getenv("JWT_SECRET")))
	if err != nil {
		return respondError(c, 500, "failed to sign token")
	}

	c.Cookie(&fiber.Cookie{
		Name:     config.JWTCookieName,
		Value:    t,
		Expires:  time.Now().Add(config.JWTExpiry),
		HTTPOnly: true,
		Secure:   c.Protocol() == "https",
		SameSite: "Lax",
		Path:     "/",
	})

	return c.JSON(fiber.Map{"success": true})
}

// Logout -> POST /api/logout
func Logout(c *fiber.Ctx) error {
	c.Cookie(&fiber.Cookie{
		Name:     config.JWTCookieName,
		Value:    "",
		Expires:  time.Now().Add(-time.Hour),
		HTTPOnly: true,
		SameSite: "Lax",
		Path:     "/",
	})
	return c.JSON(fiber.Map{"success": true})
}

// StreamerResponse wraps the Streamer model for the frontend.
type StreamerResponse struct {
	models.Streamer
	IsRecording bool   `json:"isRecording"`
	IsLive      bool   `json:"isLive"`
	LiveTitle   string `json:"liveTitle,omitempty"`
}

// BuildStreamerResponses는 DB 스트리머 목록을 StreamerResponse 슬라이스로 변환한다.
func BuildStreamerResponses(streamers []models.Streamer, sched *service.Scheduler) []StreamerResponse {
	responses := make([]StreamerResponse, 0, len(streamers))
	for _, s := range streamers {
		var isRecording bool
		if rec := sched.GetRecorder(s.ID); rec != nil {
			isRecording = rec.GetStatus() == recorder.StatusRecording
		}
		responses = append(responses, StreamerResponse{
			Streamer:    s,
			IsRecording: isRecording,
			IsLive:      sched.IsLive(s.ID),
			LiveTitle:   sched.GetLiveTitle(s.ID),
		})
	}
	return responses
}

// GetStreamers -> GET /api/streamers
func GetStreamers(sched *service.Scheduler) fiber.Handler {
	return func(c *fiber.Ctx) error {
		var streamers []models.Streamer
		if err := db.DB.Find(&streamers).Error; err != nil {
			return respondError(c, 500, err.Error())
		}
		return c.JSON(BuildStreamerResponses(streamers, sched))
	}
}

// AddStreamer -> POST /api/streamers
func AddStreamer(c *fiber.Ctx) error {
	type Request struct {
		ChannelID    string `json:"channelId"`
		StreamerName string `json:"streamerName"`
		Platform     string `json:"platform"`
	}
	var req Request
	if err := c.BodyParser(&req); err != nil {
		return respondError(c, 400, "invalid request body")
	}

	if req.Platform == "" {
		req.Platform = "chzzk"
	}

	p := provider.Get(req.Platform)
	if p == nil {
		return respondErrorf(c, 400, "unknown platform: %s", req.Platform)
	}

	streamer := models.Streamer{
		ChannelID:    req.ChannelID,
		StreamerName: req.StreamerName,
		Platform:     req.Platform,
		IsActive:     true,
	}

	if img := p.GetChannelImage(req.ChannelID); img != "" {
		streamer.ChannelImageUrl = img
	}

	// Use channel name from chzzk API if not provided
	if streamer.StreamerName == "" && req.Platform == "chzzk" {
		chzzkAPI := chzzkClient.NewClient()
		if info, err := chzzkAPI.GetChannelInfo(req.ChannelID); err == nil && info.Content != nil {
			streamer.StreamerName = info.Content.ChannelName
		}
	}

	if err := db.DB.Create(&streamer).Error; err != nil {
		return respondError(c, 500, err.Error())
	}

	return c.Status(201).JSON(StreamerResponse{Streamer: streamer, IsRecording: false})
}

// DeleteStreamer -> DELETE /api/streamers/:id
func DeleteStreamer(sched *service.Scheduler, hub *SSEHub) fiber.Handler {
	return func(c *fiber.Ctx) error {
		streamerID, err := parseID(c, "id")
		if err != nil {
			return respondError(c, 400, "invalid streamer id")
		}

		sched.StopRecording(streamerID)
		time.Sleep(500 * time.Millisecond)

		if err := db.DB.Unscoped().Delete(&models.Streamer{}, streamerID).Error; err != nil {
			return respondError(c, 500, err.Error())
		}

		go broadcastCurrentStatus(sched, hub)
		return c.SendStatus(204)
	}
}

// ToggleStreamerActive -> PATCH /api/streamers/:id
func ToggleStreamerActive(sched *service.Scheduler, hub *SSEHub) fiber.Handler {
	return func(c *fiber.Ctx) error {
		streamerID, err := parseID(c, "id")
		if err != nil {
			return respondError(c, 400, "invalid streamer id")
		}

		type Request struct {
			IsActive bool `json:"isActive"`
		}
		var req Request
		if err := c.BodyParser(&req); err != nil {
			return respondError(c, 400, "invalid request body")
		}

		var streamer models.Streamer
		if err := db.DB.First(&streamer, streamerID).Error; err != nil {
			return respondError(c, 404, "streamer not found")
		}

		streamer.IsActive = req.IsActive
		if err := db.DB.Save(&streamer).Error; err != nil {
			return respondError(c, 500, err.Error())
		}

		if !req.IsActive {
			sched.StopRecording(streamerID)
		} else {
			go sched.TriggerCheck(streamer)
		}

		go broadcastCurrentStatus(sched, hub)

		var isRecording bool
		if rec := sched.GetRecorder(streamerID); rec != nil {
			isRecording = rec.GetStatus() == recorder.StatusRecording
		}

		return c.JSON(StreamerResponse{
			Streamer:    streamer,
			IsRecording: isRecording,
			IsLive:      sched.IsLive(streamerID),
			LiveTitle:   sched.GetLiveTitle(streamerID),
		})
	}
}

// broadcastCurrentStatus fetches all streamers and broadcasts via SSE.
func broadcastCurrentStatus(sched *service.Scheduler, hub *SSEHub) {
	var streamers []models.Streamer
	if err := db.DB.Find(&streamers).Error; err != nil {
		return
	}
	hub.BroadcastStatus(BuildStreamerResponses(streamers, sched))
}

// GetConfigs -> GET /api/configs
// 검증 대상 키가 있는 카테고리에 대해 실시간 유효성 검사 수행.
func GetConfigs(c *fiber.Ctx) error {
	return c.JSON(config.GetAllGrouped(validateCategory))
}

// UpdateConfigs -> PUT /api/configs
// 저장 후 해당 카테고리의 실시간 유효성 검사 결과를 포함하여 반환.
func UpdateConfigs(c *fiber.Ctx) error {
	type ConfigEntry struct {
		Key   string `json:"key"`
		Value string `json:"value"`
	}
	type Request struct {
		Category string        `json:"category"`
		Configs  []ConfigEntry `json:"configs"`
	}
	var req Request
	if err := c.BodyParser(&req); err != nil {
		return respondError(c, 400, "invalid request body")
	}

	if req.Category == "" {
		return respondError(c, 400, "category is required")
	}

	for _, entry := range req.Configs {
		isSensitive := isSensitiveKey(req.Category, entry.Key)
		if err := config.Set(req.Category, entry.Key, entry.Value, isSensitive); err != nil {
			return respondErrorf(c, 500, "failed to save %s: %v", entry.Key, err)
		}
	}

	return c.JSON(config.GetAllGrouped(validateCategory))
}

// isSensitiveKey checks if a key is defined as sensitive.
func isSensitiveKey(category, key string) bool {
	for _, dc := range config.DefaultConfigs {
		if dc.Category == category && dc.Key == key {
			return dc.IsSensitive
		}
	}
	cfgs := config.GetByCategory(category)
	for _, cfg := range cfgs {
		if cfg.ConfigKey == key {
			return cfg.IsSensitive
		}
	}
	return false
}

// validateCategory는 카테고리에 대한 Provider 유효성 검사를 수행한다.
func validateCategory(category string) string {
	p := provider.Get(category)
	if p == nil {
		return config.StatusInvalid
	}
	status, err := p.ValidateConfig()
	if err != nil {
		return config.StatusInvalid
	}
	return status
}

// GetRecords -> GET /api/records
func GetRecords(c *fiber.Ctx) error {
	var records []models.History
	if err := db.DB.Preload("Streamer").Order("created_at desc").Find(&records).Error; err != nil {
		return respondError(c, 500, err.Error())
	}
	return c.JSON(records)
}

// DeleteRecord -> DELETE /api/records/:id
func DeleteRecord(c *fiber.Ctx) error {
	id := c.Params("id")

	var record models.History
	if err := db.DB.Preload("Streamer").First(&record, id).Error; err != nil {
		return respondError(c, 404, "Record not found")
	}

	filePath := fmt.Sprintf("%s/%s", config.GetRecordSavePath(), record.FileName)
	os.Remove(filePath)

	if err := db.DB.Delete(&models.History{}, id).Error; err != nil {
		return respondError(c, 500, err.Error())
	}
	return c.SendStatus(204)
}

// GetMetrics -> GET /api/metrics
func GetMetrics(c *fiber.Ctx) error {
	return c.JSON(service.CollectMetrics())
}

// CheckSessionStatus -> GET /api/auth/session-check
func CheckSessionStatus(c *fiber.Ctx) error {
	nidSes := config.Get(config.CategoryChzzk, config.KeyChzzkNIDSES)
	nidAut := config.Get(config.CategoryChzzk, config.KeyChzzkNIDAUT)

	if nidSes == "" || nidAut == "" {
		return c.JSON(fiber.Map{"is_set": false, "is_valid": false})
	}

	client := chzzkClient.NewClientWithCookies(nidSes, nidAut)
	valid, err := client.ValidateCookies()
	if err != nil {
		return c.JSON(fiber.Map{"is_set": true, "is_valid": false})
	}

	return c.JSON(fiber.Map{"is_set": true, "is_valid": valid})
}

// GetFollowingList -> GET /api/chzzk/following
func GetFollowingList(c *fiber.Ctx) error {
	nidSes := config.Get(config.CategoryChzzk, config.KeyChzzkNIDSES)
	nidAut := config.Get(config.CategoryChzzk, config.KeyChzzkNIDAUT)

	if nidSes == "" || nidAut == "" {
		return respondError(c, 400, "Chzzk session cookies not configured. Please set them in Settings.")
	}

	client := chzzkClient.NewClientWithCookies(nidSes, nidAut)
	channels, err := client.GetFollowingChannels()
	if err != nil {
		return respondError(c, 500, err.Error())
	}
	for i := range channels {
		channels[i].ChannelImageUrl = strings.ReplaceAll(channels[i].ChannelImageUrl, "{type}", "480")
	}

	return c.JSON(channels)
}

// HandleSSE -> GET /api/sse
func HandleSSE(hub *SSEHub) fiber.Handler {
	return func(c *fiber.Ctx) error {
		c.Set("Content-Type", "text/event-stream")
		c.Set("Cache-Control", "no-cache")
		c.Set("Connection", "keep-alive")
		c.Set("Transfer-Encoding", "chunked")
		c.Set("Access-Control-Allow-Origin", "*")

		var viewingID uint
		if v := c.Query("viewing"); v != "" {
			fmt.Sscanf(v, "%d", &viewingID)
		}

		client := hub.RegisterClient(viewingID)

		c.Context().SetBodyStreamWriter(func(w *bufio.Writer) {
			defer hub.UnregisterClient(client)

			for msg := range client.MessageChan {
				fmt.Fprintf(w, "data: %s\n\n", msg)
				w.Flush()
			}
		})

		return nil
	}
}

// GetLogsHistory -> GET /api/logs/history/:id
func GetLogsHistory(c *fiber.Ctx) error {
	streamerID, err := parseID(c, "id")
	if err != nil {
		return respondError(c, 400, "invalid streamer id")
	}

	var logs []models.StreamerLog
	limit := c.QueryInt("limit", 20)
	offset := c.QueryInt("offset", 0)

	if err := db.DB.Where("streamer_id = ?", streamerID).Order("id desc").Limit(limit).Offset(offset).Find(&logs).Error; err != nil {
		return respondError(c, 500, "failed to fetch logs")
	}

	// Reverse to chronological order
	for i, j := 0, len(logs)-1; i < j; i, j = i+1, j-1 {
		logs[i], logs[j] = logs[j], logs[i]
	}

	return c.JSON(logs)
}
