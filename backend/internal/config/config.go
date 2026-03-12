package config

import (
	"fmt"
	"log"
	"strconv"
	"sync"

	"chzzk-manager/internal/db"
	"chzzk-manager/internal/models"
)

var (
	configHooks   = make(map[string][]func(string))
	configHooksMu sync.RWMutex
)

// OnConfigChange registers a callback to be invoked when a config value changes.
func OnConfigChange(category, key string, hook func(string)) {
	configHooksMu.Lock()
	defer configHooksMu.Unlock()
	k := category + ":" + key
	configHooks[k] = append(configHooks[k], hook)
}

func triggerHooks(category, key, value string) {
	configHooksMu.RLock()
	defer configHooksMu.RUnlock()
	k := category + ":" + key
	for _, hook := range configHooks[k] {
		go hook(value)
	}
}

// ConfigResponse is the API-safe representation of a config entry.
// Sensitive values are masked: Value is nil, HasValue indicates presence.
type ConfigResponse struct {
	Category        string `json:"category"`
	ConfigKey       string `json:"config_key"`
	Value           *string `json:"value,omitempty"`
	HasValue        bool   `json:"has_value"`
	IsSensitive     bool   `json:"is_sensitive"`
	Status          string `json:"config_status"`
	NeedsValidation bool   `json:"needs_validation"`
}

// ValidateFunc는 카테고리에 대한 실시간 검증을 수행하고 status를 반환하는 콜백.
type ValidateFunc func(category string) string

// Get retrieves a config value by category and key. Decrypts if sensitive.
// Returns empty string if not found or on error.
func Get(category, key string) string {
	var cfg models.AppConfig
	if err := db.DB.Where("category = ? AND config_key = ?", category, key).First(&cfg).Error; err != nil {
		return ""
	}

	if cfg.IsSensitive && cfg.ConfigValue != "" {
		plain, err := Decrypt(cfg.ConfigValue)
		if err != nil {
			log.Printf("[Config] Failed to decrypt %s/%s: %v", category, key, err)
			return ""
		}
		return plain
	}

	return cfg.ConfigValue
}

// GetInt retrieves a config value as an integer. Returns fallback on error.
func GetInt(category, key string, fallback int) int {
	val := Get(category, key)
	if val == "" {
		return fallback
	}
	n, err := strconv.Atoi(val)
	if err != nil {
		return fallback
	}
	return n
}

// Set stores a config value by category and key.
// If sensitive is true, the value is AES-256 encrypted before storage.
// Uses upsert semantics (create or update).
func Set(category, key, value string, sensitive bool) error {
	var cfg models.AppConfig
	result := db.DB.Where("category = ? AND config_key = ?", category, key).First(&cfg)

	storeValue := value
	if sensitive && value != "" {
		encrypted, err := Encrypt(value)
		if err != nil {
			return fmt.Errorf("failed to encrypt config value: %w", err)
		}
		storeValue = encrypted
	}

	if result.Error != nil {
		// Create new entry
		cfg = models.AppConfig{
			Category:    category,
			ConfigKey:   key,
			ConfigValue: storeValue,
			IsSensitive: sensitive,
		}
		err := db.DB.Create(&cfg).Error
		if err == nil {
			triggerHooks(category, key, value)
		}
		return err
	}

	// Update existing entry
	cfg.ConfigValue = storeValue
	cfg.IsSensitive = sensitive
	err := db.DB.Save(&cfg).Error
	if err == nil {
		triggerHooks(category, key, value)
	}
	return err
}

// GetByCategory returns all config entries for a given category.
func GetByCategory(category string) []models.AppConfig {
	var configs []models.AppConfig
	db.DB.Where("category = ?", category).Find(&configs)
	return configs
}

// GetAllGrouped returns all configs grouped by category, with sensitive values masked.
// validate 콜백이 nil이 아니면, NeedsValidation 키가 있는 카테고리에 대해 실시간 검증 수행.
func GetAllGrouped(validate ValidateFunc) map[string][]ConfigResponse {
	var configs []models.AppConfig
	db.DB.Order("category, config_key").Find(&configs)

	// 검증 대상 카테고리별로 실시간 status 캐시
	validationCache := make(map[string]string)
	if validate != nil {
		for _, cfg := range configs {
			cat := cfg.Category
			if _, cached := validationCache[cat]; !cached && HasValidatableKeys(cat) {
				// 값이 존재하는지 확인하고 검증 실행
				hasValues := false
				for _, c := range configs {
					if c.Category == cat && NeedsValidation(cat, c.ConfigKey) && c.ConfigValue != "" {
						hasValues = true
						break
					}
				}
				if hasValues {
					validationCache[cat] = validate(cat)
				} else {
					validationCache[cat] = StatusInvalid
				}
			}
		}
	}

	grouped := make(map[string][]ConfigResponse)
	for _, cfg := range configs {
		needsVal := NeedsValidation(cfg.Category, cfg.ConfigKey)

		resp := ConfigResponse{
			Category:        cfg.Category,
			ConfigKey:       cfg.ConfigKey,
			HasValue:        cfg.ConfigValue != "",
			IsSensitive:     cfg.IsSensitive,
			NeedsValidation: needsVal,
		}

		// status는 검증 대상 키에만 설정
		if needsVal {
			if status, ok := validationCache[cfg.Category]; ok {
				resp.Status = status
			}
		}

		if !cfg.IsSensitive {
			val := cfg.ConfigValue
			resp.Value = &val
		}

		grouped[cfg.Category] = append(grouped[cfg.Category], resp)
	}

	return grouped
}

// SeedDefaults inserts default config entries if they don't exist yet.
func SeedDefaults() {
	for _, dc := range DefaultConfigs {
		var count int64
		db.DB.Model(&models.AppConfig{}).
			Where("category = ? AND config_key = ?", dc.Category, dc.Key).
			Count(&count)

		if count == 0 {
			cfg := models.AppConfig{
				Category:    dc.Category,
				ConfigKey:   dc.Key,
				ConfigValue: dc.Value,
				IsSensitive: dc.IsSensitive,
			}
			// Encrypt default sensitive values if they have a value
			if dc.IsSensitive && dc.Value != "" {
				if encrypted, err := Encrypt(dc.Value); err == nil {
					cfg.ConfigValue = encrypted
				}
			}
			if err := db.DB.Create(&cfg).Error; err != nil {
				log.Printf("[Config] Failed to seed default %s/%s: %v", dc.Category, dc.Key, err)
			}
		}
	}
	log.Println("[Config] Default configs seeded.")
}

// GetRecordSavePath는 녹화 저장 경로를 반환한다. 미설정 시 기본값 사용.
func GetRecordSavePath() string {
	path := Get(CategoryGlobal, KeyRecordSavePath)
	if path == "" {
		return DefaultRecordSavePath
	}
	return path
}
