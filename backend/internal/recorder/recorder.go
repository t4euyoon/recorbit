package recorder

import (
	"context"
)

// Status represents the current status of a recorder.
type Status string

const (
	StatusIdle      Status = "IDLE"
	StatusRecording Status = "RECORDING"
	StatusError     Status = "ERROR"
)

// Recorder defines the interface for a Chzzk stream recorder.
type Recorder interface {
	// Start begins the recording process in a separate goroutine.
	// It uses the provided context to manage the lifecycle of the recording.
	Start(ctx context.Context) error

	// Stop gracefully terminates the ongoing recording process.
	Stop() error

	// GetStatus returns the current recording status.
	GetStatus() Status

	// GetLogs returns the stdout/stderr logs of the recording process.
	// This can be used to stream logs via WebSocket or SSE.
	GetLogs() ([]string, error)
}
