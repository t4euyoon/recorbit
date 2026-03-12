package config

import "time"

// 기본 경로
const (
	DefaultRecordSavePath = "../data/records"
	DefaultDBPath         = "../data/app.db"
)

// JWT 관련 상수
const (
	JWTCookieName = "jwt_token"
	JWTExpiry     = 24 * time.Hour
)

// 스케줄러/서비스 타이밍 상수
const (
	DefaultCheckInterval    = 60 * time.Second
	HealthCheckInterval     = 30 * time.Second
	MetricsBroadcastInterval = 2 * time.Second
	GracefulStopTimeout     = 5 * time.Second
)

// 로그 버퍼링 상수
const (
	LogBufferCapacity  = 2000
	LogFlushInterval   = 5 * time.Second
	LogFlushThreshold  = 500
	LogBatchSize       = 100
)

// SSE Hub 상수
const (
	SSEBroadcastBuffer = 100
	SSEClientBuffer    = 10
)

// 단위 변환 상수
const BytesPerGB = 1024 * 1024 * 1024

// 서버 설정 상수
const ServerPort = ":3000"
