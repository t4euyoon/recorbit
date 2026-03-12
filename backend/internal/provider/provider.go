package provider

// Provider defines the interface that all recording platform plugins must implement.
// Each platform (Chzzk, YouTube, AfreecaTV, etc.) provides a concrete implementation.
type Provider interface {
	// GetName returns the unique platform identifier (e.g., "chzzk", "youtube").
	// This value is stored in the DB 'platform' column and used as the registry key.
	GetName() string

	// GetMetadata returns the platform's UI metadata for dynamic frontend rendering.
	GetMetadata() ProviderMetadata

	// ValidateID checks whether the given channel/streamer ID is valid for this platform.
	// Returns nil if valid, or a descriptive error if invalid.
	ValidateID(id string) error

	// GetLiveStatus checks whether the channel is currently live.
	// Returns:
	//   - isLive: true if the channel is currently broadcasting
	//   - title: the current stream/broadcast title (empty if offline)
	//   - err: any error encountered during the API call
	GetLiveStatus(id string) (isLive bool, title string, err error)

	// GetStreamURL returns the URL that streamlink/ffmpeg should use to capture the stream.
	// This could be a direct HLS URL or a page URL that streamlink can parse.
	GetStreamURL(id string) (string, error)

	// GetHeaders returns platform-specific HTTP headers required for stream access.
	// These headers are passed to streamlink via --http-header flags.
	// Example: {"Origin": "https://chzzk.naver.com", "Referer": "https://chzzk.naver.com/"}
	GetHeaders() map[string]string

	// GetChannelImage returns the channel's profile image URL if available.
	// Returns empty string if not supported or unavailable.
	GetChannelImage(id string) string

	// ValidateConfig checks if the stored configuration for this platform is valid.
	// Returns the new status ("valid", "invalid", "expired") and any error.
	// Implementations should read their config from the config package and validate against the platform API.
	ValidateConfig() (status string, err error)
}

// LocalizedText allows providers to return language-specific strings (e.g., map[string]string{"en": "Text", "ko": "텍스트"})
type LocalizedText map[string]string

// ConfigField defines a single configuration field for a platform's settings page.
type ConfigField struct {
	Key         string        `json:"key"`
	Label       LocalizedText `json:"label"`
	Type        string        `json:"type"` // "text" | "number" | "sensitive"
	Required    bool          `json:"required"`
	Description LocalizedText `json:"description,omitempty"`
	HelpText    LocalizedText `json:"help_text,omitempty"`
}

// ProviderMetadata contains all UI-relevant information about a provider.
// Served via GET /api/providers for dynamic frontend rendering.
type ProviderMetadata struct {
	ID               string        `json:"id"`
	Name             LocalizedText `json:"name"`
	InputPlaceholder LocalizedText `json:"input_placeholder"`
	ConfigSchema     []ConfigField `json:"config_schema,omitempty"`
	GuideMarkdown    LocalizedText `json:"guide_markdown,omitempty"`
}
