package chzzk

import (
	"encoding/json"
	"fmt"
	"io"
	"log"
	"net/http"
	"time"
)

const (
	LiveDetailAPIBaseURL  = "https://api.chzzk.naver.com/service/v3/channels/%s/live-detail"
	ChannelInfoAPIBaseURL = "https://api.chzzk.naver.com/service/v1/channels/%s"
	FollowingAPIBaseURL   = "https://api.chzzk.naver.com/service/v1/channels/followings"
)

// Client is a HTTP client for the Chzzk API.
type Client struct {
	httpClient *http.Client
	nidSes     string
	nidAut     string
}

// NewClient creates a new Chzzk API client (anonymous).
func NewClient() *Client {
	return &Client{
		httpClient: &http.Client{Timeout: 10 * time.Second},
	}
}

// NewClientWithCookies creates a Chzzk client with Naver authentication cookies.
func NewClientWithCookies(nidSes, nidAut string) *Client {
	return &Client{
		httpClient: &http.Client{Timeout: 10 * time.Second},
		nidSes:     nidSes,
		nidAut:     nidAut,
	}
}

// LiveDetailResponse represents the response structure of the live-detail API.
type LiveDetailResponse struct {
	Code    int         `json:"code"`
	Message string      `json:"message"`
	Content *LiveDetail `json:"content"`
}

// LiveDetail contains the detailed information of a stream.
type LiveDetail struct {
	LiveID           int    `json:"liveId"`
	LiveTitle        string `json:"liveTitle"`
	Status           string `json:"status"` // "OPEN", "CLOSE", "BLOCK"
	LiveImageUrl     string `json:"liveImageUrl"`
	LivePlaybackJson string `json:"livePlaybackJson"`
}

// LivePlayback represents the unmarshaled structure of LivePlaybackJson.
type LivePlayback struct {
	Media []struct {
		MediaID  string `json:"mediaId"`
		Protocol string `json:"protocol"`
		Path     string `json:"path"`
	} `json:"media"`
}

// GetLiveDetail fetches the live details for a given channel ID.
func (c *Client) GetLiveDetail(channelID string) (*LiveDetailResponse, error) {
	url := fmt.Sprintf(LiveDetailAPIBaseURL, channelID)

	req, err := http.NewRequest("GET", url, nil)
	if err != nil {
		return nil, fmt.Errorf("failed to create request: %w", err)
	}

	// Basic headers mimicking a typical browser / the python script
	req.Header.Set("User-Agent", "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/121.0.0.0 Safari/537.36")
	req.Header.Set("Origin", "https://chzzk.naver.com")
	req.Header.Set("DNT", "1")
	req.Header.Set("Connection", "keep-alive")
	c.addAuth(req)

	resp, err := c.httpClient.Do(req)
	if err != nil {
		return nil, fmt.Errorf("http request failed: %w", err)
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		return nil, fmt.Errorf("unexpected status code: %d", resp.StatusCode)
	}

	var detailResp LiveDetailResponse
	if err := json.NewDecoder(resp.Body).Decode(&detailResp); err != nil {
		return nil, fmt.Errorf("failed to decode response: %w", err)
	}

	return &detailResp, nil
}

// addAuth attaches Naver NID_SES / NID_AUT cookies to the request if configured.
func (c *Client) addAuth(req *http.Request) {
	if c.nidSes != "" && c.nidAut != "" {
		req.Header.Set("Cookie", fmt.Sprintf("NID_SES=%s; NID_AUT=%s", c.nidSes, c.nidAut))
	}
}

// FollowingChannel represents a channel that the authenticated user follows.
type FollowingChannel struct {
	ChannelID       string `json:"channelId"`
	ChannelName     string `json:"channelName"`
	ChannelImageUrl string `json:"channelImageUrl"`
	IsLive          bool   `json:"openLive"`
}

// FollowingResponse represents the paginated following API response based on the new structure.
type FollowingResponse struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
	Content *struct {
		TotalCount    int `json:"totalCount"`
		TotalPage     int `json:"totalPage"`
		FollowingList []struct {
			ChannelId string `json:"channelId"`
			Channel   struct {
				ChannelId       string `json:"channelId"`
				ChannelName     string `json:"channelName"`
				ChannelImageUrl string `json:"channelImageUrl"`
				VerifiedMark    bool   `json:"verifiedMark"`
			} `json:"channel"`
			Streamer struct {
				OpenLive bool `json:"openLive"`
			} `json:"streamer"`
		} `json:"followingList"`
	} `json:"content"`
}

// GetFollowingChannels fetches all channels the authenticated user follows.
// Requires NID_SES and NID_AUT cookies to be set. Returns all pages.
func (c *Client) GetFollowingChannels() ([]FollowingChannel, error) {
	if c.nidSes == "" || c.nidAut == "" {
		return nil, fmt.Errorf("Naver cookies (NID_SES, NID_AUT) are required")
	}

	all := []FollowingChannel{}
	page := 0 // The API might use 0-indexed or 1-indexed, but usually 0 is a safe start or doesn't hurt.
	size := 50

	for {
		reqURL := fmt.Sprintf("%s?page=%d&size=%d", FollowingAPIBaseURL, page, size)
		req, err := http.NewRequest("GET", reqURL, nil)
		if err != nil {
			return nil, err
		}
		c.addHeaders(req)
		c.addAuth(req)

		log.Printf("[Following API] Requesting: %s", reqURL)

		resp, err := c.httpClient.Do(req)
		if err != nil {
			return nil, fmt.Errorf("following API request failed: %w", err)
		}

		var fr FollowingResponse
		bodyBytes, _ := io.ReadAll(resp.Body)
		resp.Body.Close()

		if err := json.Unmarshal(bodyBytes, &fr); err != nil {
			log.Printf("[Following API] Decode Error: %v | Body: %s", err, string(bodyBytes))
			return nil, fmt.Errorf("failed to decode following response: %w", err)
		}

		if fr.Code != 200 || fr.Content == nil || len(fr.Content.FollowingList) == 0 {
			log.Printf("[Following API] No more data or error at page %d (Code: %d, Body: %s)", page, fr.Code, string(bodyBytes))
			break
		}

		log.Printf("[Following API] Received %d channels on page %d", len(fr.Content.FollowingList), page)
		for _, item := range fr.Content.FollowingList {
			all = append(all, FollowingChannel{
				ChannelID:       item.Channel.ChannelId,
				ChannelName:     item.Channel.ChannelName,
				ChannelImageUrl: item.Channel.ChannelImageUrl,
				IsLive:          item.Streamer.OpenLive,
			})
		}

		if len(fr.Content.FollowingList) < size {
			break
		}
		page++
	}

	return all, nil
}

// ValidateCookies checks if the provided Naver cookies are valid by making a test API call.
func (c *Client) ValidateCookies() (bool, error) {
	if c.nidSes == "" || c.nidAut == "" {
		return false, nil
	}

	reqURL := fmt.Sprintf("%s?size=1", FollowingAPIBaseURL)
	req, err := http.NewRequest("GET", reqURL, nil)
	if err != nil {
		return false, err
	}
	c.addHeaders(req)
	c.addAuth(req)

	resp, err := c.httpClient.Do(req)
	if err != nil {
		return false, err
	}
	defer resp.Body.Close()

	var fr FollowingResponse
	if err := json.NewDecoder(resp.Body).Decode(&fr); err != nil {
		return false, err
	}

	return fr.Code == 200, nil
}

func (c *Client) addHeaders(req *http.Request) {
	req.Header.Set("User-Agent", "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/145.0.0.0 Safari/537.36")
	req.Header.Set("Origin", "https://chzzk.naver.com")
	req.Header.Set("Accept", "application/json, text/plain, */*")
	req.Header.Set("Accept-Language", "ko-KR,ko;q=0.9,en-US;q=0.8,en;q=0.7,ja;q=0.6,zh-CN;q=0.5,zh;q=0.4")
	req.Header.Set("Front-Client-Platform-Type", "PC")
	req.Header.Set("Front-Client-Product-Type", "web")
}

// ChannelInfoResponse wraps the channel info API response.
type ChannelInfoResponse struct {
	Code    int `json:"code"`
	Content *struct {
		ChannelID       string `json:"channelId"`
		ChannelName     string `json:"channelName"`
		ChannelImageUrl string `json:"channelImageUrl"`
		VerifiedMark    bool   `json:"verifiedMark"`
	} `json:"content"`
}

// GetChannelInfo fetches basic channel info including the profile image URL.
func (c *Client) GetChannelInfo(channelID string) (*ChannelInfoResponse, error) {
	url := fmt.Sprintf(ChannelInfoAPIBaseURL, channelID)
	req, err := http.NewRequest("GET", url, nil)
	if err != nil {
		return nil, fmt.Errorf("failed to create channel info request: %w", err)
	}
	req.Header.Set("User-Agent", "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/121.0.0.0 Safari/537.36")
	req.Header.Set("Origin", "https://chzzk.naver.com")

	resp, err := c.httpClient.Do(req)
	if err != nil {
		return nil, fmt.Errorf("channel info request failed: %w", err)
	}
	defer resp.Body.Close()

	var infoResp ChannelInfoResponse
	if err := json.NewDecoder(resp.Body).Decode(&infoResp); err != nil {
		return nil, fmt.Errorf("failed to decode channel info: %w", err)
	}
	return &infoResp, nil
}
