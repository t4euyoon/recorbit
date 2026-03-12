package config

// Config categories
const (
	CategoryGlobal = "global"
	CategoryChzzk  = "chzzk"
)

// Global config keys
const (
	KeyRecordSavePath       = "record_save_path"
	KeyCheckIntervalSeconds = "check_interval_seconds"
	KeyMaxConcurrentRecords = "max_concurrent_records"
	KeyLogLevel             = "log_level"
)

// Chzzk platform config keys
const (
	KeyChzzkNIDSES = "nid_ses"
	KeyChzzkNIDAUT = "nid_aut"
)

// Config status values
const (
	StatusValid   = "valid"
	StatusInvalid = "invalid"
	StatusExpired = "expired"
)

// DefaultConfig defines seed data and validation metadata for each config key.
type DefaultConfig struct {
	Category        string
	Key             string
	Value           string
	IsSensitive     bool
	NeedsValidation bool // true이면 GET/PUT configs 시 실시간 유효성 검사 실행
}

// DefaultConfigs defines the seed data for first-run initialization.
var DefaultConfigs = []DefaultConfig{
	{CategoryGlobal, KeyRecordSavePath, "./data/records", false, false},
	{CategoryGlobal, KeyCheckIntervalSeconds, "60", false, false},
	{CategoryGlobal, KeyMaxConcurrentRecords, "5", false, false},
	{CategoryGlobal, KeyLogLevel, "warn", false, false},
	{CategoryChzzk, KeyChzzkNIDSES, "", true, true},
	{CategoryChzzk, KeyChzzkNIDAUT, "", true, true},
}

// NeedsValidation은 지정된 카테고리/키가 실시간 검증 대상인지 반환한다.
func NeedsValidation(category, key string) bool {
	for _, dc := range DefaultConfigs {
		if dc.Category == category && dc.Key == key {
			return dc.NeedsValidation
		}
	}
	return false
}

// HasValidatableKeys는 카테고리에 검증 대상 키가 하나라도 있는지 반환한다.
func HasValidatableKeys(category string) bool {
	for _, dc := range DefaultConfigs {
		if dc.Category == category && dc.NeedsValidation {
			return true
		}
	}
	return false
}
