package youtube

import (
	"fmt"
	"strings"

	"chzzk-manager/internal/provider"
)

type YouTubeProvider struct{}

func NewProvider() *YouTubeProvider {
	return &YouTubeProvider{}
}

func (p *YouTubeProvider) GetName() string {
	return "youtube"
}

// GetMetadata returns YouTube platform UI metadata.
func (p *YouTubeProvider) GetMetadata() provider.ProviderMetadata {
	return provider.ProviderMetadata{
		ID:               "youtube",
		Name:             provider.LocalizedText{"en": "YouTube (Planned)", "ko": "유튜브 (준비 중)"},
		InputPlaceholder: provider.LocalizedText{"en": "Channel Handle (e.g. @channel)", "ko": "채널 핸들 (예: @channel) 또는 UC... ID"},
	}
}

func (p *YouTubeProvider) ValidateID(id string) error {
	if strings.TrimSpace(id) == "" {
		return fmt.Errorf("youtube channel ID cannot be empty")
	}
	return nil
}

func (p *YouTubeProvider) GetLiveStatus(id string) (bool, string, error) {
	// For YouTube, without API keys, we rely on streamlink to determine live status.
	// We return true here so the scheduler attempts recording.
	return true, "YouTube Stream", nil
}

func (p *YouTubeProvider) GetStreamURL(id string) (string, error) {
	// YouTube channels typically use @handle format or channel/ID format.
	// If the user inputs a handle (e.g., 'zooly'), streamlink expects youtube.com/@zooly.
	// Let's assume the user enters the handle or channel ID.
	if strings.HasPrefix(id, "UC") {
		return fmt.Sprintf("https://youtube.com/channel/%s/live", id), nil
	}

	// Default assume handle format
	if !strings.HasPrefix(id, "@") {
		id = "@" + id
	}
	return fmt.Sprintf("https://youtube.com/%s/live", id), nil
}

func (p *YouTubeProvider) GetHeaders() map[string]string {
	return nil // Streamlink handles YouTube automatically
}

func (p *YouTubeProvider) GetChannelImage(id string) string {
	return ""
}

// ValidateConfig returns "valid" — no platform-specific config to validate without API keys.
func (p *YouTubeProvider) ValidateConfig() (string, error) {
	return "valid", nil
}
