package twitch

import (
	"fmt"
	"strings"

	"chzzk-manager/internal/provider"
)

type TwitchProvider struct{}

func NewProvider() *TwitchProvider {
	return &TwitchProvider{}
}

func (p *TwitchProvider) GetName() string {
	return "twitch"
}

// GetMetadata returns Twitch platform UI metadata.
func (p *TwitchProvider) GetMetadata() provider.ProviderMetadata {
	return provider.ProviderMetadata{
		ID:               "twitch",
		Name:             provider.LocalizedText{"en": "Twitch (Planned)", "ko": "트위치 (준비 중)"},
		InputPlaceholder: provider.LocalizedText{"en": "Channel Name (e.g. pokimane)", "ko": "채널명 (예: pokimane)"},
	}
}

func (p *TwitchProvider) ValidateID(id string) error {
	if strings.TrimSpace(id) == "" {
		return fmt.Errorf("twitch channel ID cannot be empty")
	}
	// Basic validation (Twitch username format: alphanumeric and underscore)
	if strings.ContainsAny(id, " /\\?%#") {
		return fmt.Errorf("invalid twitch channel ID format")
	}
	return nil
}

func (p *TwitchProvider) GetLiveStatus(id string) (bool, string, error) {
	// For Twitch, we rely on streamlink to determine live status during the recording phase,
	// or we can implement Twitch API integration here.
	// For this basic provider, we'll assume it's live and let streamlink handle the offline case.
	//
	// Alternatively, without Twitch API keys, we can't reliably check the title.
	return true, "Twitch Stream", nil
}

func (p *TwitchProvider) GetStreamURL(id string) (string, error) {
	return fmt.Sprintf("https://twitch.tv/%s", id), nil
}

func (p *TwitchProvider) GetHeaders() map[string]string {
	return nil // Streamlink handles Twitch headers automatically
}

func (p *TwitchProvider) GetChannelImage(id string) string {
	return "" // Can be implemented with Twitch API
}

// ValidateConfig returns "valid" — no platform-specific config to validate without API keys.
func (p *TwitchProvider) ValidateConfig() (string, error) {
	return "valid", nil
}
