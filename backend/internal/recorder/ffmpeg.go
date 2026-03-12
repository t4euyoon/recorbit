package recorder

import (
	"bufio"
	"context"
	"fmt"
	"log"
	"os"
	"os/exec"
	"path/filepath"
	"sync"
	"time"
)

// FFmpegRecorder implements the Recorder interface using direct ffmpeg CLI.
type FFmpegRecorder struct {
	StreamerID     uint
	ChannelID      string
	StreamerName   string
	OutputFolder   string
	Quality        string
	StreamURL      string
	OutputFilename string // Populated once recording starts — used by scheduler to update DB

	cmd        *exec.Cmd
	status     Status
	statusLock sync.RWMutex
	logs       []string
	logsLock   sync.RWMutex
}

func NewFFmpegRecorder(streamerID uint, channelID, streamerName, streamURL, outputFolder, quality string) *FFmpegRecorder {
	return &FFmpegRecorder{
		StreamerID:   streamerID,
		ChannelID:    channelID,
		StreamerName: streamerName,
		StreamURL:    streamURL,
		OutputFolder: outputFolder,
		Quality:      quality,
		status:       StatusIdle,
		logs:         make([]string, 0),
	}
}

func (r *FFmpegRecorder) Start(ctx context.Context) error {
	r.setStatus(StatusRecording)
	r.addLog(fmt.Sprintf("Starting FFmpeg recording for %s (%s)", r.StreamerName, r.ChannelID))

	// Ensure output directory exists
	if err := os.MkdirAll(r.OutputFolder, 0755); err != nil {
		r.setStatus(StatusError)
		return fmt.Errorf("failed to create output directory %s: %w", r.OutputFolder, err)
	}

	// Output file path
	timestamp := time.Now().Format("2006-01-02_150405")
	filename := fmt.Sprintf("[%s]_%s.mp4", timestamp, r.StreamerName)
	outputPath := filepath.Join(r.OutputFolder, filename)

	// Store filename so scheduler can persist it to DB
	r.OutputFilename = filename
	r.addLog(fmt.Sprintf("Output file: %s", outputPath))

	// Auth headers for Chzzk streams
	headers := "User-Agent: Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36\r\nOrigin: https://chzzk.naver.com\r\nReferer: https://chzzk.naver.com/\r\n"

	r.addLog("Executing FFmpeg...")

	// Build ffmpeg command
	// Note: Chzzk uses fMP4 HLS segments (.m4v/.m4s), so we need:
	//   -allowed_extensions ALL   — to allow non-standard segment extensions
	//   -c copy                   — stream copy (no re-encoding)
	// Do NOT use -bsf:a aac_adtstoasc — that's for MPEG-TS segments only
	r.cmd = exec.CommandContext(ctx, "ffmpeg",
		"-headers", headers,
		"-allowed_extensions", "ALL",
		"-protocol_whitelist", "file,http,https,tcp,tls,crypto,data",
		"-i", r.StreamURL,
		"-c", "copy",
		"-y", // overwrite if exists
		outputPath,
	)

	// Capture stderr (ffmpeg outputs progress here)
	stderrPipe, err := r.cmd.StderrPipe()
	if err != nil {
		r.setStatus(StatusError)
		return fmt.Errorf("could not get stderr pipe: %w", err)
	}

	if err := r.cmd.Start(); err != nil {
		r.setStatus(StatusError)
		r.addLog(fmt.Sprintf("Failed to start ffmpeg: %v", err))
		return err
	}

	r.addLog(fmt.Sprintf("FFmpeg started (PID: %d)", r.cmd.Process.Pid))
	log.Printf("[FFmpeg] Started recording for %s (PID: %d)", r.StreamerName, r.cmd.Process.Pid)

	// Read stderr in background
	var wg sync.WaitGroup
	wg.Add(1)
	go func() {
		defer wg.Done()
		scanner := bufio.NewScanner(stderrPipe)
		for scanner.Scan() {
			text := scanner.Text()
			if text != "" {
				r.addLog(text)
				// Mirror key FFmpeg messages to terminal for easier debugging
				log.Printf("[FFmpeg][%s] %s", r.StreamerName, text)
			}
		}
	}()

	// Wait for process to finish
	waitErr := r.cmd.Wait()
	wg.Wait() // drain remaining logs

	if waitErr != nil {
		r.setStatus(StatusError)
		r.addLog(fmt.Sprintf("FFmpeg exited: %v", waitErr))
	} else {
		r.setStatus(StatusIdle)
		r.addLog("Recording completed. Saved to " + outputPath)
	}

	return nil
}

func (r *FFmpegRecorder) Stop() error {
	r.addLog("Force stopping FFmpeg recording...")
	if r.cmd != nil && r.cmd.Process != nil {
		if err := r.cmd.Process.Kill(); err != nil {
			r.addLog(fmt.Sprintf("Failed to kill ffmpeg process: %v", err))
			return err
		}
	}
	r.setStatus(StatusIdle)
	return nil
}

func (r *FFmpegRecorder) GetStatus() Status {
	r.statusLock.RLock()
	defer r.statusLock.RUnlock()
	return r.status
}

func (r *FFmpegRecorder) setStatus(s Status) {
	r.statusLock.Lock()
	defer r.statusLock.Unlock()
	r.status = s
}

func (r *FFmpegRecorder) GetLogs() ([]string, error) {
	r.logsLock.RLock()
	defer r.logsLock.RUnlock()

	logsCopy := make([]string, len(r.logs))
	copy(logsCopy, r.logs)
	return logsCopy, nil
}

func (r *FFmpegRecorder) addLog(msg string) {
	r.logsLock.Lock()
	defer r.logsLock.Unlock()

	line := fmt.Sprintf("[%s] [FFmpeg] %s", time.Now().Format("2006-01-02 15:04:05"), msg)
	r.logs = append(r.logs, line)

	if len(r.logs) > 500 {
		r.logs = r.logs[len(r.logs)-500:]
	}
}
