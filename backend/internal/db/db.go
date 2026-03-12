package db

import (
	"log"
	"os"
	"path/filepath"

	"chzzk-manager/internal/models"

	"github.com/glebarez/sqlite"
	"gorm.io/gorm"
	"gorm.io/gorm/logger"
)

// DB is the global database connection instance.
var DB *gorm.DB

// Dynamic logger mode variable that can be updated concurrently safely because we use it in a mutable way where gorm locks occasionally internally or we don't care about a tiny race.
// Note: gorm Custom logger approaches exist, but the easiest is using default logger config if possible, or wrapping it.
// Actually, logger.Default.LogMode(...) returns a NEW logger instance, it doesn't mutate.
// So we need a custom wrapper.
type dynamicLogger struct {
	logger.Interface
}

func (l *dynamicLogger) LogMode(level logger.LogLevel) logger.Interface {
	return &dynamicLogger{
		Interface: l.Interface.LogMode(level),
	}
}

var currentLogger = &dynamicLogger{Interface: logger.Default.LogMode(logger.Warn)}

// SetLogLevel dynamically updates the global connection's log level.
func SetLogLevel(level string) {
	if DB == nil {
		return
	}
	
	var mode logger.LogLevel
	switch level {
	case "silent":
		mode = logger.Silent
	case "error":
		mode = logger.Error
	case "warn":
		mode = logger.Warn
	case "info":
		mode = logger.Info
	default:
		mode = logger.Warn
	}
	
	cl := currentLogger.Interface.LogMode(mode)
	currentLogger.Interface = cl
	DB.Logger = currentLogger
	log.Printf("[DB] Log level set to %s", level)
}

// InitDB initializes the SQLite database connection and auto-migrates models.
func InitDB(dbPath string) error {
	// Ensure the directory exists
	if err := os.MkdirAll(filepath.Dir(dbPath), 0755); err != nil {
		return err
	}

	db, err := gorm.Open(sqlite.Open(dbPath), &gorm.Config{
		Logger: currentLogger,
	})
	if err != nil {
		return err
	}

	// Apply SQLite PRAGMAs for performance
	db.Exec("PRAGMA journal_mode=WAL;")
	db.Exec("PRAGMA synchronous=NORMAL;")

	// Auto-migrate the schema
	err = db.AutoMigrate(
		&models.Streamer{},
		&models.AppConfig{},
		&models.History{},
		&models.StreamerLog{},
	)
	if err != nil {
		return err
	}

	DB = db
	log.Printf("Database initialized successfully at %s", dbPath)
	return nil
}

