package recorder

import (
	"bufio"
	"context"
	"fmt"
	"log"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"sync"
	"syscall"
	"time"
)

// StreamlinkRecorder records streams using the streamlink CLI.
// Platform-agnostic: StreamURL, Headers, and Cookies are injected by the caller.
type StreamlinkRecorder struct {
	StreamerID     uint
	ChannelID      string
	StreamerName   string
	OutputFolder   string
	Quality        string
	StreamURL      string            // Platform-resolved stream URL
	Headers        map[string]string // Platform-specific HTTP headers
	Cookies        map[string]string // Platform-specific cookies (key=value)
	OutputFilename string            // Populated once recording starts
	LiveTitle      string            // Current broadcast title (set by scheduler)

	CurrentSpeed float64 // Current download speed in MB/s
	speedLock    sync.RWMutex

	cmd        *exec.Cmd
	status     Status
	statusLock sync.RWMutex
	logs       []string
	logsLock   sync.RWMutex

	OnLog func(string)
}

// CheckStreamlinkInstalled returns an error if streamlink is not found on PATH.
func CheckStreamlinkInstalled() error {
	if _, err := exec.LookPath("streamlink"); err != nil {
		return fmt.Errorf("streamlink not found on PATH: %w", err)
	}
	return nil
}

func NewStreamlinkRecorder(streamerID uint, channelID, streamerName, savePath, quality, streamURL string, headers, cookies map[string]string, onLog func(string)) *StreamlinkRecorder {
	return &StreamlinkRecorder{
		StreamerID:   streamerID,
		ChannelID:    channelID,
		StreamerName: streamerName,
		OutputFolder: savePath,
		Quality:      quality,
		StreamURL:    streamURL,
		Headers:      headers,
		Cookies:      cookies,
		status:       StatusIdle,
		logs:         make([]string, 0),
		CurrentSpeed: 0.0,
		OnLog:        onLog,
	}
}

func (r *StreamlinkRecorder) Start(ctx context.Context) error {
	r.setStatus(StatusRecording)
	r.addLog(fmt.Sprintf("Starting Streamlink recording for %s (%s)", r.StreamerName, r.ChannelID))

	// Ensure output directory exists
	if err := os.MkdirAll(r.OutputFolder, 0755); err != nil {
		r.setStatus(StatusError)
		return fmt.Errorf("failed to create output directory: %w", err)
	}

	// Output file (use .ts — streamlink outputs raw transport stream)
	timestamp := time.Now().Format("2006-01-02_150405")
	filename := fmt.Sprintf("[%s]_%s.ts", timestamp, r.StreamerName)
	outputPath := filepath.Join(r.OutputFolder, filename)
	r.OutputFilename = filename
	r.addLog(fmt.Sprintf("Output file: %s", outputPath))

	// Map quality: "1080p" -> "best", etc.
	quality := mapQuality(r.Quality)

	// Build streamlink command args
	args := []string{
		"--hls-live-restart",
		"--stream-segment-threads", "3",
		"--loglevel", "debug",
	}

	// Add platform-specific headers
	for key, val := range r.Headers {
		args = append(args, "--http-header", fmt.Sprintf("%s=%s", key, val))
	}

	// Add platform-specific cookies
	for key, val := range r.Cookies {
		args = append(args, "--http-cookie", fmt.Sprintf("%s=%s", key, val))
	}

	args = append(args, "-o", outputPath, r.StreamURL, quality)
	r.addLog(fmt.Sprintf("Command: streamlink %s", strings.Join(args, " ")))
	r.cmd = exec.CommandContext(ctx, "streamlink", args...)

	// Capture stderr (streamlink writes all logs there)
	stderrPipe, err := r.cmd.StderrPipe()
	if err != nil {
		r.setStatus(StatusError)
		return fmt.Errorf("could not get stderr pipe: %w", err)
	}
	// Capture stdout (actual stream data — only present when piping, usually not used with -o)
	stdoutPipe, err := r.cmd.StdoutPipe()
	if err != nil {
		r.setStatus(StatusError)
		return fmt.Errorf("could not get stdout pipe: %w", err)
	}

	if err := r.cmd.Start(); err != nil {
		r.setStatus(StatusError)
		r.addLog(fmt.Sprintf("Failed to start streamlink: %v", err))
		return err
	}
	r.addLog(fmt.Sprintf("Streamlink started (PID: %d)", r.cmd.Process.Pid))
	log.Printf("[Streamlink] Started recording for %s (PID: %d)", r.StreamerName, r.cmd.Process.Pid)

	var wg sync.WaitGroup
	wg.Add(2)

	// Read stderr (streamlink progress logs)
	go func() {
		defer wg.Done()
		scanner := bufio.NewScanner(stderrPipe)
		for scanner.Scan() {
			line := scanner.Text()

			// Parse Level
			lowerLine := strings.ToLower(line)

			if strings.Contains(lowerLine, "[debug]") {
				continue // Skip debug logs for DB storage to save space
			}

			// Add to local rings and SSE
			r.addLog(line)
			log.Printf("[Streamlink][%s] %s", r.StreamerName, line)

			// Detect "no playable streams" — stream is offline/not started
			if strings.Contains(line, "No playable streams found") ||
				strings.Contains(line, "error: Unable to open URL") ||
				strings.Contains(line, "error: No streams") {
				r.addLog("[Streamlink] Stream not available or offline.")
				r.setStatus(StatusError)
			}

			// Parse download speed: e.g. "[download] Written 12.3 MB (4.5 MB/s)" or "(200 KB/s)"
			if strings.Contains(line, "[download] Written") {
				startIdx := strings.LastIndex(line, "(")
				endIdx := strings.LastIndex(line, "/s)")
				if startIdx != -1 && endIdx != -1 && endIdx > startIdx {
					speedStr := strings.TrimSpace(line[startIdx+1 : endIdx])
					var val float64
					var unit string
					if _, err := fmt.Sscanf(speedStr, "%f %s", &val, &unit); err == nil {
						if unit == "KB" {
							val = val / 1024.0
						} else if unit == "GB" {
							val = val * 1024.0
						}
						// Update exact speed
						r.speedLock.Lock()
						r.CurrentSpeed = val
						r.speedLock.Unlock()
					}
				}
			}
		}
	}()

	// Drain stdout (shouldn't have data with -o, but drain to avoid pipe block)
	go func() {
		defer wg.Done()
		scanner := bufio.NewScanner(stdoutPipe)
		for scanner.Scan() {
			// ignore stdout data
			_ = scanner.Text()
		}
	}()

	waitErr := r.cmd.Wait()
	wg.Wait()

	if waitErr != nil && ctx.Err() == nil {
		// Ignore standard interrupt exit codes (130 for SIGINT shell, or "exit status 2" for some subcommands)
		errStr := waitErr.Error()
		if !strings.Contains(errStr, "exit status 130") && !strings.Contains(errStr, "exit status 2") {
			r.setStatus(StatusError)
			r.addLog(fmt.Sprintf("Streamlink exited with error: %v", waitErr))
			log.Printf("[Streamlink][%s] Exited with error: %v", r.StreamerName, waitErr)
		} else {
			r.setStatus(StatusIdle)
			r.addLog("Recording completed (interrupted gracefully). Saved to " + outputPath)
			log.Printf("[Streamlink][%s] Recording completed (graceful stop): %s", r.StreamerName, outputPath)
		}
	} else {
		r.setStatus(StatusIdle)
		r.addLog("Recording completed. Saved to " + outputPath)
		log.Printf("[Streamlink][%s] Recording completed: %s", r.StreamerName, outputPath)
	}

	return nil
}

// Stop gracefully terminates the streamlink process using SIGINT.
// If the process does not exit within 5 seconds, it falls back to Kill.
func (r *StreamlinkRecorder) Stop() error {
	r.addLog("Stopping Streamlink recording (graceful)...")
	if r.cmd == nil || r.cmd.Process == nil {
		return nil
	}

	// Send SIGINT for graceful shutdown (streamlink/ffmpeg finalize files)
	if err := r.cmd.Process.Signal(os.Interrupt); err != nil {
		r.addLog(fmt.Sprintf("Interrupt signal failed, force killing: %v", err))
		r.cmd.Process.Kill()
		return err
	}

	// Wait up to 5 seconds for graceful exit
	done := make(chan error, 1)
	go func() { done <- r.cmd.Wait() }()

	select {
	case <-done:
		r.addLog("Streamlink process exited gracefully.")
	case <-time.After(5 * time.Second):
		r.addLog("Graceful shutdown timeout (5s). Force killing process.")
		r.cmd.Process.Kill()
	}

	r.setStatus(StatusIdle)
	r.speedLock.Lock()
	r.CurrentSpeed = 0.0
	r.speedLock.Unlock()
	return nil
}

func (r *StreamlinkRecorder) GetCurrentSpeed() float64 {
	r.speedLock.RLock()
	defer r.speedLock.RUnlock()
	return r.CurrentSpeed
}

func (r *StreamlinkRecorder) IsProcessRunning() bool {
	if r.cmd == nil || r.cmd.Process == nil {
		return false
	}
	// Send signal 0 to check if process exists
	err := r.cmd.Process.Signal(syscall.Signal(0))
	return err == nil
}

func (r *StreamlinkRecorder) GetStatus() Status {
	r.statusLock.RLock()
	defer r.statusLock.RUnlock()
	return r.status
}

func (r *StreamlinkRecorder) setStatus(s Status) {
	r.statusLock.Lock()
	defer r.statusLock.Unlock()
	r.status = s
}

func (r *StreamlinkRecorder) GetLogs() ([]string, error) {
	r.logsLock.RLock()
	defer r.logsLock.RUnlock()
	logsCopy := make([]string, len(r.logs))
	copy(logsCopy, r.logs)
	return logsCopy, nil
}

func (r *StreamlinkRecorder) addLog(msg string) {
	r.logsLock.Lock()
	defer r.logsLock.Unlock()
	line := fmt.Sprintf("[Streamlink] %s", msg)
	r.logs = append(r.logs, line)
	if len(r.logs) > 500 {
		r.logs = r.logs[len(r.logs)-500:]
	}

	level := "INFO"
	lowerLine := strings.ToLower(line)
	if strings.Contains(lowerLine, "[error]") || strings.Contains(lowerLine, "error:") {
		level = "ERROR"
	} else if strings.Contains(lowerLine, "[warn]") {
		level = "WARN"
	}

	if r.OnLog != nil && !strings.Contains(lowerLine, "[debug]") {
		// Pass level encoding through the line or handle differently?
		// Best to just pass the raw line and let the receiver parse the level if needed,
		// but since we want to share this pipe... Let's use a structured callback in the future.
		// For now, prepend the level if not present, but streamlink already has [cli][info] etc.
		go r.OnLog(level + "::" + line) // Non-blocking push
	}
}

// mapQuality converts user-facing quality strings to streamlink quality identifiers.
func mapQuality(q string) string {
	switch q {
	case "1080p", "1080p60":
		return "best"
	case "720p", "720p60":
		return "720p"
	case "480p":
		return "480p"
	case "360p":
		return "360p"
	case "144p":
		return "worst"
	default:
		return "best"
	}
}
