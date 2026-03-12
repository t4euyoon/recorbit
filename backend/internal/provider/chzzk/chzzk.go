package chzzk

import (
	"encoding/json"
	"fmt"
	"log"
	"strings"
	"sync"
	_ "embed"

	"chzzk-manager/internal/config"
	"chzzk-manager/internal/provider"
)

//go:embed metadata.json
var metadataJSON []byte

var (
	chzzkMetadata provider.ProviderMetadata
	metadataOnce  sync.Once
)

// ChzzkProvider implements provider.Provider for the Naver Chzzk platform.
type ChzzkProvider struct{}

func New() *ChzzkProvider {
	return &ChzzkProvider{}
}

func (p *ChzzkProvider) GetName() string {
	return "chzzk"
}

// ValidateID checks if the channel ID is a valid 32-character hex string.
func (p *ChzzkProvider) ValidateID(id string) error {
	if len(id) != 32 {
		return fmt.Errorf("chzzk channel ID must be 32 characters, got %d", len(id))
	}
	return nil
}

// GetLiveStatus calls the Chzzk API to check if the channel is currently broadcasting.
func (p *ChzzkProvider) GetLiveStatus(id string) (bool, string, error) {
	client := p.newClient()
	resp, err := client.GetLiveDetail(id)
	if err != nil {
		return false, "", fmt.Errorf("failed to fetch live detail: %w", err)
	}
	if resp.Content == nil {
		return false, "", nil
	}
	isLive := resp.Content.Status == "OPEN"
	title := resp.Content.LiveTitle

	return isLive, title, nil
}

// GetStreamURL returns the Chzzk live page URL that streamlink can parse.
func (p *ChzzkProvider) GetStreamURL(id string) (string, error) {
	return fmt.Sprintf("https://chzzk.naver.com/live/%s", id), nil
}

// GetHeaders returns the HTTP headers required for Chzzk stream access.
func (p *ChzzkProvider) GetHeaders() map[string]string {
	headers := map[string]string{
		"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/121.0.0.0 Safari/537.36",
		"Origin":     "https://chzzk.naver.com",
		"Referer":    "https://chzzk.naver.com/",
	}
	return headers
}

// GetChannelImage fetches the channel profile image from the Chzzk API.
func (p *ChzzkProvider) GetChannelImage(id string) string {
	client := p.newClient()
	info, err := client.GetChannelInfo(id)
	if err != nil || info.Content == nil {
		return ""
	}
	return info.Content.ChannelImageUrl
}

// GetLiveImageURL fetches the live thumbnail URL for this channel (Chzzk-specific).
func (p *ChzzkProvider) GetLiveImageURL(id string) string {
	client := p.newClient()
	resp, err := client.GetLiveDetail(id)
	if err != nil || resp.Content == nil {
		return ""
	}
	if resp.Content.LiveImageUrl != "" {
		return strings.ReplaceAll(resp.Content.LiveImageUrl, "{type}", "480")
	}
	return ""
}

// GetMetadata returns Chzzk platform UI metadata.
func (p *ChzzkProvider) GetMetadata() provider.ProviderMetadata {
	metadataOnce.Do(func() {
		if err := json.Unmarshal(metadataJSON, &chzzkMetadata); err != nil {
			log.Printf("[ChzzkProvider] Failed to parse metadata.json: %v", err)
		}
	})
	return chzzkMetadata
}

// ValidateConfig checks if stored Chzzk cookies (NID_SES, NID_AUT) are valid.
// Returns status on-demand without persisting to DB.
func (p *ChzzkProvider) ValidateConfig() (string, error) {
	nidSes := config.Get(config.CategoryChzzk, config.KeyChzzkNIDSES)
	nidAut := config.Get(config.CategoryChzzk, config.KeyChzzkNIDAUT)

	if nidSes == "" || nidAut == "" {
		return config.StatusInvalid, nil
	}

	client := NewClientWithCookies(nidSes, nidAut)
	valid, err := client.ValidateCookies()
	if err != nil {
		log.Printf("[ChzzkProvider] Cookie validation error: %v", err)
		return config.StatusInvalid, nil
	}

	if !valid {
		return config.StatusExpired, nil
	}
	return config.StatusValid, nil
}

// newClient creates a Chzzk API client with auth cookies from encrypted DB config.
func (p *ChzzkProvider) newClient() *Client {
	nidSes := config.Get(config.CategoryChzzk, config.KeyChzzkNIDSES)
	nidAut := config.Get(config.CategoryChzzk, config.KeyChzzkNIDAUT)
	if nidSes != "" && nidAut != "" {
		return NewClientWithCookies(nidSes, nidAut)
	}
	return NewClient()
}
