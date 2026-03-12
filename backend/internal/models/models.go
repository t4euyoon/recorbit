package models

import (
	"time"

	"gorm.io/gorm"
)

// Streamer represents a streaming channel to be recorded.
type Streamer struct {
	ID               uint   `gorm:"primaryKey"`
	ChannelID        string `gorm:"uniqueIndex;not null"`
	StreamerName     string `gorm:"not null"`
	Platform         string `gorm:"not null;default:'chzzk'"` // Provider plugin name
	IsActive         bool   `gorm:"default:true"`
	IsRecording      bool   `gorm:"default:false"` // Process sync flag
	PreferredQuality string `gorm:"default:'1080p'"`
	LiveImageUrl     string `gorm:"type:text"` // Live broadcast thumbnail
	ChannelImageUrl  string `gorm:"type:text"` // Channel profile picture
	CreatedAt        time.Time
	UpdatedAt        time.Time
	DeletedAt        gorm.DeletedAt `gorm:"index"`
}

// AppConfig represents a single configuration entry in the Key-Value config store.
type AppConfig struct {
	ID          uint       `gorm:"primaryKey"`
	Category    string     `gorm:"not null;uniqueIndex:idx_category_key"` // "global" or platform name (e.g. "chzzk")
	ConfigKey   string     `gorm:"not null;uniqueIndex:idx_category_key"` // constant key name
	ConfigValue string     `gorm:"type:text"`                             // plain or AES-256 encrypted value
	IsSensitive bool       `gorm:"default:false"`                         // if true, value is encrypted
	Status      string     `gorm:"default:'valid'"`                       // valid / invalid / expired
	LastChecked *time.Time                                                // last validation timestamp
	UpdatedAt   time.Time
}

// History represents a completed recording session.
type History struct {
	ID         uint `gorm:"primaryKey"`
	StreamerID uint `gorm:"index"`
	Streamer   Streamer
	FileName   string `gorm:"not null"`
	FileSize   int64  `gorm:"not null"` // in bytes
	StartTime  time.Time
	EndTime    time.Time
	CreatedAt  time.Time
	UpdatedAt  time.Time
}

// StreamerLog represents a single log line captured during a recording.
type StreamerLog struct {
	ID         uint      `gorm:"primaryKey"`
	StreamerID uint      `gorm:"index:idx_streamer_created"`
	Level      string    `gorm:"not null"` // INFO, WARN, ERROR
	Message    string    `gorm:"type:text;not null"`
	CreatedAt  time.Time `gorm:"index:idx_streamer_created"`
}
