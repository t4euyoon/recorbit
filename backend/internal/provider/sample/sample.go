// Package sample provides a reference implementation of the provider.Provider interface.
// Use this as a starting point when adding support for a new streaming platform.
//
// To add a new platform:
//  1. Create a new package: internal/provider/<platform>/
//  2. Implement all methods of the provider.Provider interface (see provider.go)
//  3. Register your provider in cmd/main.go:
//     provider.Register(myplatform.New())
//  4. Add the platform to the DB migration if needed (the 'platform' column default is 'chzzk')
//
// IMPORTANT NOTES:
//   - All methods must be safe for concurrent use (multiple goroutines may call them simultaneously).
//   - Network calls should use reasonable timeouts (10-15 seconds recommended).
//   - GetStreamURL should return a URL compatible with streamlink or ffmpeg.
//   - GetHeaders are passed to streamlink via --http-header flags at recording time.
package sample

import (
	"fmt"

	"chzzk-manager/internal/provider"
)

// SampleProvider is a dummy implementation for development and testing.
// It always reports the channel as offline.
type SampleProvider struct{}

// New creates a new SampleProvider instance.
func New() *SampleProvider {
	return &SampleProvider{}
}

// GetName returns the unique platform identifier.
// This value is used as the key in the provider registry and stored in the DB.
func (p *SampleProvider) GetName() string {
	return "sample"
}

// GetMetadata returns sample platform UI metadata.
func (p *SampleProvider) GetMetadata() provider.ProviderMetadata {
	return provider.ProviderMetadata{
		ID:               "sample",
		Name:             provider.LocalizedText{"en": "Sample", "ko": "샘플"},
		InputPlaceholder: provider.LocalizedText{"en": "Channel ID", "ko": "채널 ID"},
	}
}

// ValidateID checks whether the given ID is valid for this platform.
// For example, YouTube uses alphanumeric channel IDs, Twitch uses lowercase usernames, etc.
// Return nil if valid, or a descriptive error if invalid.
func (p *SampleProvider) ValidateID(id string) error {
	if len(id) == 0 {
		return fmt.Errorf("sample: channel ID cannot be empty")
	}
	return nil
}

// GetLiveStatus checks whether the channel is currently live.
//
// Implementation guidelines:
//   - Call the platform's public/private API to check stream status.
//   - Return (true, "stream title", nil) if live.
//   - Return (false, "", nil) if offline.
//   - Return (false, "", err) if the API call fails.
//   - Always set a timeout on HTTP requests (recommended: 10 seconds).
func (p *SampleProvider) GetLiveStatus(id string) (bool, string, error) {
	// TODO: Replace with actual API call to check live status.
	// Example:
	//   resp, err := http.Get(fmt.Sprintf("https://api.sample.com/channels/%s/live", id))
	//   if err != nil { return false, "", err }
	//   ... parse response ...
	return false, "", nil
}

// GetStreamURL returns the URL that streamlink/ffmpeg will use to capture the stream.
//
// Implementation guidelines:
//   - For platforms supported by streamlink, return the live page URL.
//     Example: "https://www.twitch.tv/<username>"
//   - For platforms not supported by streamlink, extract and return the direct HLS/DASH URL.
//     Example: "https://cdn.sample.com/live/<id>/playlist.m3u8"
//   - If the URL requires authentication tokens, embed them in the URL or provide via GetHeaders().
func (p *SampleProvider) GetStreamURL(id string) (string, error) {
	return fmt.Sprintf("https://www.sample.com/live/%s", id), nil
}

// GetHeaders returns HTTP headers required for stream access.
//
// Implementation guidelines:
//   - Include any Origin, Referer, or custom auth headers the platform requires.
//   - These are passed to streamlink as: --http-header "Key=Value"
//   - Return an empty map if no special headers are needed.
//   - Do NOT include cookies here; use streamlink's --http-cookie flag instead.
func (p *SampleProvider) GetHeaders() map[string]string {
	return map[string]string{
		"User-Agent": "Mozilla/5.0 (compatible; StreamRecorder/1.0)",
	}
}

// GetChannelImage returns the channel's profile image URL.
//
// Implementation guidelines:
//   - Call the platform's API to fetch the channel/user profile image.
//   - Return an empty string if unavailable or not supported.
//   - This is used for display purposes only; not critical for recording.
func (p *SampleProvider) GetChannelImage(id string) string {
	return ""
}

// ValidateConfig checks if platform-specific configuration is valid.
// For the sample provider, always returns "valid".
func (p *SampleProvider) ValidateConfig() (string, error) {
	return "valid", nil
}
