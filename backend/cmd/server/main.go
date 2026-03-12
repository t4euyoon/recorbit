package main

import (
	"context"
	"log"
	"os"
	"os/signal"
	"strings"
	"syscall"

	"chzzk-manager/internal/api"
	"chzzk-manager/internal/config"
	"chzzk-manager/internal/db"
	"chzzk-manager/internal/models"
	"chzzk-manager/internal/provider"
	chzzkProv "chzzk-manager/internal/provider/chzzk"
	twitchProv "chzzk-manager/internal/provider/twitch"
	youtubeProv "chzzk-manager/internal/provider/youtube"
	"chzzk-manager/internal/service"

	"github.com/gofiber/fiber/v2"
	"github.com/joho/godotenv"
)

func main() {
	// Root .env Load
	if err := godotenv.Load(".env"); err != nil {
		log.Println("No .env file found, relying on system environment variables")
	}

	log.Println("Starting Recorbit...")

	// Initialize AES-256 encryption (must come before DB init to encrypt seed values)
	if err := config.InitCrypto(); err != nil {
		log.Fatalf("Failed to initialize encryption: %v", err)
	}

	// Initialize the database (SQLite path per instructions: ./data/app.db)
	err := db.InitDB(config.DefaultDBPath)
	if err != nil {
		log.Fatalf("Failed to initialize database: %v", err)
	}

	log.Println("Database setup complete.")

	// Seed default configs (ensures all config keys exist in DB)
	config.SeedDefaults()

	// Register config change hooks dynamically
	config.OnConfigChange(config.CategoryGlobal, config.KeyLogLevel, func(val string) {
		db.SetLogLevel(val)
	})
	// Apply initial log level
	if initialLogLevel := config.Get(config.CategoryGlobal, config.KeyLogLevel); initialLogLevel != "" {
		db.SetLogLevel(initialLogLevel)
	}

	// Register platform providers
	provider.Register(chzzkProv.New())
	provider.Register(twitchProv.NewProvider())
	provider.Register(youtubeProv.NewProvider())
	log.Printf("Registered providers: %v", provider.List())

	log.Println("Starting Background Scheduler...")

	// Setup background scheduler
	ctx, cancel := context.WithCancel(context.Background())

	// Initialize Logging System
	service.GlobalLogBuffer = service.NewLogBuffer()
	go service.GlobalLogBuffer.StartFlushWorker()
	go service.StartLogRetentionScheduler()

	sched := service.NewScheduler()

	go sched.Start(ctx)

	// Initialize Fiber App
	app := fiber.New(fiber.Config{
		AppName:               "Recorbit",
		DisableStartupMessage: true,
	})

	// Initialize SSE Hub
	hub := api.NewSSEHub()
	go hub.Run()

	sched.OnLog = func(streamerID uint, line string) {
		level := "INFO"
		parts := strings.SplitN(line, "::", 2)
		if len(parts) == 2 {
			level = parts[0]
			line = parts[1]
		}

		// Send to SSE Hub
		hub.BroadcastLog(streamerID, line)

		// Send to SQLite Batch Buffer
		if service.GlobalLogBuffer != nil {
			service.GlobalLogBuffer.WriteLog(streamerID, level, line)
		}
	}

	// Start Network Bandwidth Monitor
	service.StartNetworkMonitor()

	go service.StartBroadcasters(hub, sched, func(s *service.Scheduler) interface{} {
		var streamers []models.Streamer
		if err := db.DB.Find(&streamers).Error; err != nil {
			return nil
		}
		return api.BuildStreamerResponses(streamers, s)
	})

	// Setup API Routes
	api.SetupRoutes(app, sched, hub)

	// Register Static Routes for Frontend (Build tag handles dev vs release)
	api.RegisterStaticRoutes(app)

	// Start web server in background
	go func() {
		log.Printf("Starting Web Server on %s...", config.ServerPort)
		if err := app.Listen(config.ServerPort); err != nil {
			log.Fatalf("Fiber Listen Error: %v", err)
		}
	}()

	// Wait for termination signal
	sigChan := make(chan os.Signal, 1)
	signal.Notify(sigChan, syscall.SIGINT, syscall.SIGTERM)
	<-sigChan

	log.Println("Shutting down gracefully...")
	cancel() // This stops the scheduler and all active recordings.
	log.Println("Recorbit shutdown complete.")
}
