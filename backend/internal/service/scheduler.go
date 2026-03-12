package service

import (
	"context"
	"log"
	"sync"
	"time"

	"chzzk-manager/internal/config"
	"chzzk-manager/internal/db"
	"chzzk-manager/internal/models"
	"chzzk-manager/internal/provider"
	chzzkProvider "chzzk-manager/internal/provider/chzzk"
	"chzzk-manager/internal/recorder"
)

// Scheduler manages the background checking and recording lifecycle.
// All streamers are always monitored for live status (regardless of is_active).
// is_active only controls whether recording starts when a stream goes live.
type Scheduler struct {
	recordings map[uint]context.CancelFunc           // streamerID -> cancel func (recording only)
	recorders  map[uint]*recorder.StreamlinkRecorder // streamerID -> recorder instance
	mutex      sync.RWMutex

	// Live status tracking — updated every check cycle for ALL streamers
	liveStatuses map[uint]bool
	liveTitles   map[uint]string
	liveMutex    sync.RWMutex

	maxConcurrent int
	OnLog         func(streamerID uint, line string)
}

func NewScheduler() *Scheduler {
	return &Scheduler{
		recordings:   make(map[uint]context.CancelFunc),
		recorders:    make(map[uint]*recorder.StreamlinkRecorder),
		liveStatuses: make(map[uint]bool),
		liveTitles:   make(map[uint]string),
	}
}

// Start begins the continuous background scheduling loop.
func (s *Scheduler) Start(ctx context.Context) {
	log.Println("Starting background scheduler...")

	// Clean Start: Synchronize DB states
	log.Println("[Scheduler] Performing Clean Start DB synchronization...")
	db.DB.Model(&models.Streamer{}).Where("is_recording = ?", true).Update("is_recording", false)
	db.DB.Model(&models.History{}).Where("end_time = ? OR end_time IS NULL", time.Time{}).Update("end_time", time.Now())

	// Start Health Check Loop
	go s.startHealthCheckLoop(ctx)

	// Tick initially, then load from settings
	s.checkStreamers()

	// Using a default of 60 seconds if not set
	ticker := time.NewTicker(config.DefaultCheckInterval)
	defer ticker.Stop()

	for {
		select {
		case <-ctx.Done():
			log.Println("Stopping scheduler...")
			s.stopAllRecordings()
			return
		case <-ticker.C:
			// Fetch interval dynamically from DB to allow hot-reloading interval
			interval := config.GetInt(config.CategoryGlobal, config.KeyCheckIntervalSeconds, 60)
			if interval > 0 {
				ticker.Reset(time.Duration(interval) * time.Second)
			}
			s.checkStreamers()
		}
	}
}

func (s *Scheduler) checkStreamers() {
	// Fetch ALL streamers — monitoring is NOT gated by is_active
	var streamers []models.Streamer
	if err := db.DB.Find(&streamers).Error; err != nil {
		log.Printf("Scheduler Error: failed to fetch streamers: %v", err)
		return
	}

	for _, streamer := range streamers {
		// If already recording, live status is implicitly true — skip check
		if s.isRecording(streamer.ID) {
			continue
		}

		go s.checkAndMaybeRecord(streamer)
	}
}

// checkAndMaybeRecord checks a streamer's live status and starts recording if appropriate.
func (s *Scheduler) checkAndMaybeRecord(streamer models.Streamer) {
	p := provider.Get(streamer.Platform)
	if p == nil {
		log.Printf("[Scheduler] No provider registered for platform '%s' (streamer: %s). Skipping.", streamer.Platform, streamer.StreamerName)
		return
	}

	// Always check live status
	isLive, liveTitle, err := p.GetLiveStatus(streamer.ChannelID)
	if err != nil {
		log.Printf("[Scheduler] Error checking live status for %s: %v", streamer.StreamerName, err)
		return
	}

	// Update live status map (for all streamers, regardless of is_active)
	s.setLiveStatus(streamer.ID, isLive, liveTitle)

	if !isLive {
		return
	}

	// Update thumbnail (Chzzk-specific)
	if cp, ok := p.(*chzzkProvider.ChzzkProvider); ok {
		thumb := cp.GetLiveImageURL(streamer.ChannelID)
		if thumb != "" && streamer.LiveImageUrl != thumb {
			db.DB.Model(&streamer).Update("live_image_url", thumb)
		}
	}

	// Gate recording on is_active — monitoring continues regardless
	if !streamer.IsActive {
		log.Printf("[Scheduler] %s is LIVE but recording disabled (is_active=false). Monitoring only.", streamer.StreamerName)
		return
	}

	// Check max concurrent
	maxConcurrent := config.GetInt(config.CategoryGlobal, config.KeyMaxConcurrentRecords, 5)
	if s.activeRecordingsCount() >= maxConcurrent {
		log.Printf("Max concurrent recordings reached (%d). Skipping %s", maxConcurrent, streamer.StreamerName)
		return
	}

	// Double-check not already recording (race condition guard)
	if s.isRecording(streamer.ID) {
		return
	}

	log.Printf("[Scheduler] %s is LIVE! Starting recording...", streamer.StreamerName)
	s.startRecording(streamer, p, liveTitle)
}

// startRecording starts the actual recording process for a live, active streamer.
func (s *Scheduler) startRecording(streamer models.Streamer, p provider.Provider, liveTitle string) {
	ctx, cancel := context.WithCancel(context.Background())

	streamURL, err := p.GetStreamURL(streamer.ChannelID)
	if err != nil {
		log.Printf("[Scheduler] Failed to get stream URL for %s: %v", streamer.StreamerName, err)
		cancel()
		return
	}

	headers := p.GetHeaders()
	cookies := make(map[string]string)

	// Chzzk-specific cookies — read from encrypted DB config
	if streamer.Platform == "chzzk" {
		nidSes := config.Get(config.CategoryChzzk, config.KeyChzzkNIDSES)
		nidAut := config.Get(config.CategoryChzzk, config.KeyChzzkNIDAUT)
		if nidSes != "" {
			cookies["NID_SES"] = nidSes
		}
		if nidAut != "" {
			cookies["NID_AUT"] = nidAut
		}
	}

	recordSavePath := config.GetRecordSavePath()

	rec := recorder.NewStreamlinkRecorder(
		streamer.ID,
		streamer.ChannelID,
		streamer.StreamerName,
		recordSavePath,
		streamer.PreferredQuality,
		streamURL,
		headers,
		cookies,
		func(line string) {
			if s.OnLog != nil {
				s.OnLog(streamer.ID, line)
			}
		},
	)
	rec.LiveTitle = liveTitle

	s.addRecording(streamer.ID, cancel, rec)
	db.DB.Model(&streamer).Update("is_recording", true)

	defer func() {
		s.removeRecording(streamer.ID)
		db.DB.Model(&streamer).Update("is_recording", false)
		// Live status remains untouched here. It will be naturally re-evaluated on the next checkStreamers tick.
	}()

	// DB History tracking
	history := models.History{
		StreamerID: streamer.ID,
		FileName:   "Recording in progress...",
		StartTime:  time.Now(),
	}
	db.DB.Create(&history)

	err = rec.Start(ctx)

	log.Printf("[Scheduler] Recording process finished for %s.", streamer.StreamerName)
	history.EndTime = time.Now()
	if rec.OutputFilename != "" {
		history.FileName = rec.OutputFilename
	}
	db.DB.Save(&history)

	if err != nil && err != context.Canceled {
		log.Printf("[Scheduler] Recording error for %s: %v", streamer.StreamerName, err)
	}
}

// TriggerCheck immediately checks a single streamer's live status and starts recording if live.
func (s *Scheduler) TriggerCheck(streamer models.Streamer) {
	if s.isRecording(streamer.ID) {
		log.Printf("[Scheduler] Streamer %s already recording, skipping trigger.", streamer.StreamerName)
		return
	}

	log.Printf("[Scheduler] 스트리머 %s 활성화됨: 모니터링을 재개합니다.", streamer.StreamerName)
	go s.checkAndMaybeRecord(streamer)
}

// startHealthCheckLoop periodically checks for zombie DB entries where is_recording is true but process died
func (s *Scheduler) startHealthCheckLoop(ctx context.Context) {
	ticker := time.NewTicker(config.HealthCheckInterval)
	defer ticker.Stop()

	for {
		select {
		case <-ctx.Done():
			return
		case <-ticker.C:
			var streamers []models.Streamer
			// Find streamers that DB thinks are recording
			if err := db.DB.Where("is_recording = ?", true).Find(&streamers).Error; err != nil {
				continue
			}

			for _, streamer := range streamers {
				rec := s.GetRecorder(streamer.ID)
				isAlive := false
				if rec != nil {
					isAlive = rec.IsProcessRunning() && rec.GetStatus() == recorder.StatusRecording
				}

				if !isAlive {
					log.Printf("[Self-Healing] Detected ghost recording state for %s! Fixing DB and attempting restart...", streamer.StreamerName)

					// Force DB fix
					db.DB.Model(&streamer).Update("is_recording", false)

					// Clean up ghost memory
					s.mutex.Lock()
					if cancel, ok := s.recordings[streamer.ID]; ok {
						cancel()
						delete(s.recordings, streamer.ID)
					}
					delete(s.recorders, streamer.ID)
					s.mutex.Unlock()

					// Trigger check again immediately
					go s.TriggerCheck(streamer)
				}
			}
		}
	}
}

// --- Live status tracking ---

func (s *Scheduler) setLiveStatus(streamerID uint, isLive bool, title string) {
	s.liveMutex.Lock()
	defer s.liveMutex.Unlock()
	s.liveStatuses[streamerID] = isLive
	s.liveTitles[streamerID] = title
}

// IsLive returns whether a streamer is currently live (either broadcasting or recording).
func (s *Scheduler) IsLive(streamerID uint) bool {
	// If recording, always live
	if s.isRecording(streamerID) {
		return true
	}
	s.liveMutex.RLock()
	defer s.liveMutex.RUnlock()
	return s.liveStatuses[streamerID]
}

// GetLiveTitle returns the current broadcast title for a streamer.
func (s *Scheduler) GetLiveTitle(streamerID uint) string {
	// If recording, get title from recorder
	if rec := s.GetRecorder(streamerID); rec != nil {
		return rec.LiveTitle
	}
	s.liveMutex.RLock()
	defer s.liveMutex.RUnlock()
	return s.liveTitles[streamerID]
}

// --- Recording management ---

func (s *Scheduler) isRecording(streamerID uint) bool {
	s.mutex.RLock()
	defer s.mutex.RUnlock()
	_, exists := s.recordings[streamerID]
	return exists
}

func (r *Scheduler) addRecording(streamerID uint, cancel context.CancelFunc, rec *recorder.StreamlinkRecorder) {
	r.mutex.Lock()
	defer r.mutex.Unlock()
	r.recordings[streamerID] = cancel
	if rec != nil {
		r.recorders[streamerID] = rec
	}
}

func (s *Scheduler) removeRecording(streamerID uint) {
	s.mutex.Lock()
	defer s.mutex.Unlock()
	delete(s.recordings, streamerID)
	delete(s.recorders, streamerID)
}

func (s *Scheduler) GetRecorder(streamerID uint) *recorder.StreamlinkRecorder {
	s.mutex.RLock()
	defer s.mutex.RUnlock()
	return s.recorders[streamerID]
}

func (s *Scheduler) activeRecordingsCount() int {
	s.mutex.RLock()
	defer s.mutex.RUnlock()
	return len(s.recordings)
}

func (s *Scheduler) stopAllRecordings() {
	s.mutex.RLock()
	defer s.mutex.RUnlock()
	for _, cancel := range s.recordings {
		cancel()
	}
}

// StopRecording gracefully stops a specific streamer's recording process.
// The monitoring goroutine continues — only the recording is stopped.
func (s *Scheduler) StopRecording(streamerID uint) {
	s.mutex.RLock()
	rec := s.recorders[streamerID]
	cancel := s.recordings[streamerID]
	s.mutex.RUnlock()

	if rec != nil {
		rec.Stop() // Graceful SIGINT + 5s timeout
	}
	if cancel != nil {
		cancel()
	}
}

// GetTotalBandwidth returns the estimated total network bandwidth usage in MB/s.
func (s *Scheduler) GetTotalBandwidth() float64 {
	s.mutex.RLock()
	defer s.mutex.RUnlock()

	var total float64
	for _, rec := range s.recorders {
		if rec != nil && rec.GetStatus() == recorder.StatusRecording {
			total += rec.GetCurrentSpeed()
		}
	}
	return total
}
