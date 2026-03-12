package service

import (
	"log"
	"os"
	"strconv"
	"time"

	"chzzk-manager/internal/db"
	"chzzk-manager/internal/models"
)

// StartLogRetentionScheduler runs daily to delete logs older than LOG_RETENTION_DAYS (default 7 days)
func StartLogRetentionScheduler() {
	retentionDays := 7
	if envDays := os.Getenv("LOG_RETENTION_DAYS"); envDays != "" {
		if parsed, err := strconv.Atoi(envDays); err == nil && parsed > 0 {
			retentionDays = parsed
		}
	}

	ticker := time.NewTicker(24 * time.Hour)
	defer ticker.Stop()

	// Run once immediately on startup
	runRetention(retentionDays)

	for range ticker.C {
		runRetention(retentionDays)
	}
}

func runRetention(days int) {
	threshold := time.Now().AddDate(0, 0, -days)
	log.Printf("[Retention] Deleting StreamerLogs older than %s (%d days)...", threshold.Format(time.RFC3339), days)

	res := db.DB.Where("created_at < ?", threshold).Delete(&models.StreamerLog{})
	if res.Error != nil {
		log.Printf("[Retention] Error deleting old logs: %v", res.Error)
		return
	}

	if res.RowsAffected > 0 {
		log.Printf("[Retention] Deleted %d old log rows. Running VACUUM...", res.RowsAffected)
		if err := db.DB.Exec("VACUUM").Error; err != nil {
			log.Printf("[Retention] VACUUM failed: %v", err)
		} else {
			log.Printf("[Retention] VACUUM completed successfully.")
		}
	}
}
