package service

import (
	"log"
	"time"

	"chzzk-manager/internal/config"
	"chzzk-manager/internal/db"
	"chzzk-manager/internal/models"
)

// GlobalLogBuffer is the single instance of the log buffer, initialized on startup.
var GlobalLogBuffer *LogBuffer

// LogBuffer handles batching logs and flushing them to the database to minimize disk writes.
type LogBuffer struct {
	incoming chan models.StreamerLog
}

// NewLogBuffer creates a new log buffer instance.
func NewLogBuffer() *LogBuffer {
	return &LogBuffer{
		incoming: make(chan models.StreamerLog, config.LogBufferCapacity),
	}
}

// Start FLushWorker begins the background process of bulk inserting logs.
func (b *LogBuffer) StartFlushWorker() {
	ticker := time.NewTicker(config.LogFlushInterval)
	defer ticker.Stop()

	var batch []models.StreamerLog

	flush := func() {
		if len(batch) > 0 {
			// Bulk insert into SQLite
			if err := db.DB.CreateInBatches(batch, config.LogBatchSize).Error; err != nil {
				log.Printf("[LogBuffer] Failed to flush logs to DB: %v", err)
			} else {
				// Clear batch
				batch = batch[:0]
			}
		}
	}

	for {
		select {
		case line := <-b.incoming:
			batch = append(batch, line)
			if len(batch) >= config.LogFlushThreshold {
				flush() // Flush immediately if the batch gets too big before the ticker
			}
		case <-ticker.C:
			flush()
		}
	}
}

// WriteLog queues a log line for database insertion.
func (b *LogBuffer) WriteLog(streamerID uint, level, message string) {
	select {
	case b.incoming <- models.StreamerLog{
		StreamerID: streamerID,
		Level:      level,
		Message:    message,
		CreatedAt:  time.Now(),
	}:
		// Successfully queued
	default:
		// Buffer full, drop log to prevent blocking the recording goroutine
		log.Printf("[LogBuffer] WARNING: Log buffer full, dropping log for StreamerID %d", streamerID)
	}
}
