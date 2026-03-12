package api

import (
	"encoding/json"
	"sync"

	"chzzk-manager/internal/config"
)

// SSEEvent represents a single payload sent over the SSE connection
type SSEEvent struct {
	Type string      `json:"type"` // "metrics", "status", "log"
	Data interface{} `json:"data"` // Payload dependent on `Type`
}

// Client represents an active SSE connection
type Client struct {
	MessageChan chan []byte
	ViewingID   uint // The streamer ID the client is currently viewing logs for (0 meant none)
}

// SSEHub manages all active SSE connections and broadcasts events.
type SSEHub struct {
	clients    map[*Client]bool
	register   chan *Client
	unregister chan *Client
	broadcast  chan SSEEvent
	mutex      sync.RWMutex
}

func NewSSEHub() *SSEHub {
	return &SSEHub{
		clients:    make(map[*Client]bool),
		register:   make(chan *Client),
		unregister: make(chan *Client),
		broadcast:  make(chan SSEEvent, config.SSEBroadcastBuffer),
	}
}

// Run starts the Hub's main event loop in a goroutine.
func (h *SSEHub) Run() {
	for {
		select {
		case client := <-h.register:
			h.mutex.Lock()
			h.clients[client] = true
			h.mutex.Unlock()

		case client := <-h.unregister:
			h.mutex.Lock()
			if _, ok := h.clients[client]; ok {
				delete(h.clients, client)
				close(client.MessageChan) // Signal goroutine to tear down
			}
			h.mutex.Unlock()

		case event := <-h.broadcast:
			// Marshal event to JSON string once
			data, err := json.Marshal(event)
			if err != nil {
				continue
			}

			h.mutex.RLock()
			for client := range h.clients {
				// If event is a log, only send if client is viewing this specific streamer
				if event.Type == "log" {
					logData, ok := event.Data.(LogEventData)
					if ok && client.ViewingID != logData.StreamerID {
						continue // Client is not viewing this log
					}
				}

				select {
				case client.MessageChan <- data:
					// Sent successfully
				default:
					// Cannot send, client channel blocked/dead. Clean it up.
					h.mutex.RUnlock()
					h.unregister <- client
					h.mutex.RLock()
				}
			}
			h.mutex.RUnlock()
		}
	}
}

// RegisterClient adds a new client and returns it.
func (h *SSEHub) RegisterClient(viewingID uint) *Client {
	client := &Client{
		MessageChan: make(chan []byte, config.SSEClientBuffer),
		ViewingID:   viewingID,
	}
	h.register <- client
	return client
}

// UnregisterClient removes the client.
func (h *SSEHub) UnregisterClient(client *Client) {
	h.unregister <- client
}

// --- Specific Broadcasting Helpers ---

type LogEventData struct {
	StreamerID uint   `json:"streamerId"`
	Line       string `json:"line"`
}

// BroadcastMetrics pushes a metrics update to all clients.
func (h *SSEHub) BroadcastMetrics(metrics interface{}) {
	h.broadcast <- SSEEvent{Type: "metrics", Data: metrics}
}

// BroadcastStatus pushes a bulk streamers list (or status changes) to all clients.
func (h *SSEHub) BroadcastStatus(streamers interface{}) {
	h.broadcast <- SSEEvent{Type: "status", Data: streamers}
}

// BroadcastLog pushes a parsed streamlink log line. Only routes to clients viewing this streamer.
func (h *SSEHub) BroadcastLog(streamerID uint, line string) {
	h.broadcast <- SSEEvent{Type: "log", Data: LogEventData{StreamerID: streamerID, Line: line}}
}
