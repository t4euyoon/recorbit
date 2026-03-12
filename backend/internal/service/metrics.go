package service

import (
	"sync"
	"time"

	"chzzk-manager/internal/config"

	"github.com/shirou/gopsutil/v3/cpu"
	"github.com/shirou/gopsutil/v3/disk"
	"github.com/shirou/gopsutil/v3/mem"
	psnet "github.com/shirou/gopsutil/v3/net"
)

// Metrics는 시스템 메트릭스 구조체.
type Metrics struct {
	CPUUsage     float64 `json:"cpu_usage"`
	MemUsage     float64 `json:"mem_usage"`
	MemUsed      float64 `json:"mem_used"`
	MemTotal     float64 `json:"mem_total"`
	DiskUsage    float64 `json:"disk_usage"`
	DiskUsed     float64 `json:"disk_used"`
	DiskTotal    float64 `json:"disk_total"`
	UploadMbps   float64 `json:"upload_mbps"`
	DownloadMbps float64 `json:"download_mbps"`
}

// CollectMetrics는 현재 시스템 메트릭스를 수집하여 반환한다.
func CollectMetrics() Metrics {
	var m Metrics

	// CPU
	if cpuPercents, err := cpu.Percent(0, false); err == nil && len(cpuPercents) > 0 {
		m.CPUUsage = cpuPercents[0]
	}

	// Memory
	if v, err := mem.VirtualMemory(); err == nil && v != nil {
		m.MemUsage = v.UsedPercent
		m.MemUsed = float64(v.Used) / config.BytesPerGB
		m.MemTotal = float64(v.Total) / config.BytesPerGB
	}

	// Disk
	path := config.GetRecordSavePath()
	if d, err := disk.Usage(path); err == nil && d != nil {
		m.DiskUsage = d.UsedPercent
		m.DiskUsed = float64(d.Used) / config.BytesPerGB
		m.DiskTotal = float64(d.Total) / config.BytesPerGB
	}

	// Network
	m.UploadMbps, m.DownloadMbps = GetNetworkBandwidth()

	return m
}

// Network bandwidth cached state (updated by background goroutine)
var (
	netMu              sync.RWMutex
	cachedUploadMbps   float64
	cachedDownloadMbps float64
)

// StartNetworkMonitor starts a background goroutine that computes network
// upload/download rates and caches them.
func StartNetworkMonitor() {
	go func() {
		counters, err := psnet.IOCounters(false)
		if err != nil || len(counters) == 0 {
			return
		}
		prevSent := counters[0].BytesSent
		prevRecv := counters[0].BytesRecv
		prevTime := time.Now()

		ticker := time.NewTicker(config.MetricsBroadcastInterval)
		defer ticker.Stop()

		for range ticker.C {
			counters, err := psnet.IOCounters(false)
			if err != nil || len(counters) == 0 {
				continue
			}

			now := time.Now()
			elapsed := now.Sub(prevTime).Seconds()
			if elapsed <= 0 {
				continue
			}

			deltaSent := float64(counters[0].BytesSent - prevSent)
			deltaRecv := float64(counters[0].BytesRecv - prevRecv)

			upload := (deltaSent * 8.0) / (elapsed * 1_000_000) // bytes → Mbps
			download := (deltaRecv * 8.0) / (elapsed * 1_000_000)

			netMu.Lock()
			cachedUploadMbps = upload
			cachedDownloadMbps = download
			netMu.Unlock()

			prevSent = counters[0].BytesSent
			prevRecv = counters[0].BytesRecv
			prevTime = now
		}
	}()
}

// GetNetworkBandwidth returns the cached upload/download Mbps.
func GetNetworkBandwidth() (float64, float64) {
	netMu.RLock()
	defer netMu.RUnlock()
	return cachedUploadMbps, cachedDownloadMbps
}

// HubInterface abstracts the BroadcastMetrics and BroadcastStatus methods from API's SSEHub.
type HubInterface interface {
	BroadcastMetrics(metrics interface{})
	BroadcastStatus(statuses interface{})
}

// StatusBuilder는 SSE 브로드캐스트용 스트리머 상태 목록을 생성하는 콜백.
// 순환 의존을 피하기 위해 main.go에서 주입.
type StatusBuilder func(sched *Scheduler) interface{}

// StartBroadcasters starts background polling to broadcast metrics and status.
func StartBroadcasters(hub HubInterface, sched *Scheduler, buildStatus StatusBuilder) {
	ticker := time.NewTicker(config.MetricsBroadcastInterval)
	defer ticker.Stop()

	for range ticker.C {
		hub.BroadcastMetrics(CollectMetrics())

		if buildStatus != nil {
			hub.BroadcastStatus(buildStatus(sched))
		}
	}
}
