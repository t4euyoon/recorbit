# Project Instructions: Recorbit

> **이 문서는 아키텍처 결정, 보안 모델, 그리고 반드시 지켜야 할 제약 조건을 정의합니다.**
> 구현 디테일(CSS 값, API 스키마 등)은 코드를 직접 참조하세요. 이 문서는 "왜" 그렇게 설계했는지에 집중합니다.

---

## 1. Core Architecture & SoC

Naver Chzzk 플랫폼의 라이브 방송을 자동으로 감지·녹화하고, 웹 대시보드로 모니터링하는 단일 바이너리 시스템.
`//go:embed`로 React 프론트엔드를 Go 바이너리에 내장 (Release 빌드 시). 개발 시에는 HMR 전전용 API 서버로 동작. Docker 지원.

### 1.1 Backend Layer Responsibilities

| Layer | 패키지 | 책임 | **하지 않는 것** |
|-------|--------|------|-----------------|
| Entry | `cmd/server/` | 초기화, Graceful Shutdown | 비즈니스 로직 |
| API | `internal/api/` | HTTP 파싱, 라우팅, SSE Hub | DB 쿼리 조합, 폴링 |
| Service | `internal/service/` | 스케줄링, 메트릭스 폴링, 자가 치유, 로그 버퍼링 | HTTP 응답 구성 |
| Config | `internal/config/` | AppConfig CRUD, AES 암복호화, 시드 | — |
| Provider | `internal/provider/` | 플랫폼별 API 호출 캡슐화 | 설정 직접 저장 |
| Recorder | `internal/recorder/` | Streamlink 프로세스 생명주기 | 플랫폼 API 호출 |
| DB | `internal/db/` | GORM 초기화, SQLite PRAGMA | 비즈니스 로직 |

### 1.2 Frontend Layer Responsibilities

| Layer | 경로 | 책임 |
|-------|------|------|
| Services | `src/services/api.ts` | **모든** Axios 통신을 중앙 관리 |
| Hooks | `src/hooks/useSSE.ts` | SSE 연결 + React Query 캐시 직접 업데이트 |
| Views | `src/views/` | 페이지 레벨 조립 |
| Features | `src/components/features/` | 도메인 로직이 결합된 컴포넌트 |
| Common | `src/components/common/` | 도메인 무관 순수 UI 컴포넌트 |

### 1.3 디렉토리 구조

```
/
├── backend/                     # Go (Fiber + GORM + SQLite)
│   ├── cmd/server/main.go       # 진입점
│   ├── internal/
│   │   ├── api/                 # 라우팅, 핸들러, SSE Hub, 정적 파일 서빙
│   │   ├── config/              # AppConfig KV, 암복호화
│   │   ├── db/                  # DB 초기화
│   │   ├── models/              # GORM 모델 (Streamer, AppConfig 등)
│   │   ├── provider/            # 플랫폼별 API 연동 (Chzzk 등)
│   │   ├── recorder/            # Streamlink 생명주기 관리
│   │   └── service/             # 스케줄러, 메트릭, 로그 리텐션
│   ├── scripts/generate_key.sh  # AES-256 키 생성 스크립트
│   └── .air.toml                # 라이브 리로딩 설정
├── frontend/                    # React (Vite + Tailwind 4 + Bun)
│   ├── dist/                    # 빌드 산출물 (Backend에 의해 서빙됨)
│   └── src/                     # 소스 코드 (React 컴포넌트, 서비스, 훅)
├── data/                        # SQLite DB + 녹화 파일 (런타임 생성)
└── Justfile                     # 통합 빌드/실행 환경 구성
```

---

### 1.4 빌드 및 실행 (Justfile Workflow)

> **규칙: 플랫폼 종속적인 shell 스크립트나 Makefile 대신 `Justfile`을 사용하여 크로스플랫폼 빌드와 실행을 보장한다.**

- **`just run`**: 백엔드(Air)와 프론트엔드(Vite) 개발 서버를 동시 실행.
- **`just build`**: 프론트엔드를 빌드하여 `frontend/dist`에 에셋을 생성하고, 백엔드를 `release` 태그와 함께 빌드 (프론트엔드 정적 파일이 Go 바이너리에 임베디드 됨).
- 세부 작업별 커맨드: `just run backend`, `just run frontend`, `just build backend`, `just build frontend`.

---

### 1.5 컴포넌트 원자화 규칙 (Separation of Concerns)

- **UI와 비즈니스(데이터) 로직 분리**: 순수 UI 컴포넌트(Presentational)는 데이터 페칭, 상태 저장 등 비즈니스 로직을 포함하지 않으며 오직 Props로만 렌더링 방식 결정.
- **Hook을 통한 제어**: 상태 관리와 API 호출 로직은 Custom Hook 또는 Container/Service 컴포넌트 위치로 분리하여 뷰 로직의 복잡도 최소화.
- **재사용성을 위한 모듈화**: 버튼, 모달, 입력폼 같은 공통 요소는 `src/components/common`에 두며 외부 문맥을 알지 못하게 작성.

---

### 1.6 정적 vs 동적 리소스 규칙

> **정적 리소스와 생성된(동적) 리소스를 명확히 구분한다.**
- **`frontend/public/` (Static Assets)**: 로고(`recorbit.svg`), 커스텀 배너 등 빌드 시점에 포함되며 변경되지 않는 파일.
- **`data/` (Generated Assets)**: 애플리케이션 실행 중 생성되는 DB 파일, 다운로드된 스트리머 프로필 이미지 등은 절대 소스코드 트리에 저장되지 않고 런타임용 외부 스토리지 디렉토리로 취급.

---

### 1.7 Backend-Driven UI (config_schema) 규칙

- **Settings UI의 자동화**: 각 플랫폼별 설정 요소는 프론트엔드에 하드코딩하지 않고 Backend에서 내려주는 Markdown 기반 `config_schema`와 헬프 텍스트를 파싱하여 동적으로 생성(`PlatformConfigCard`, `PlatformAccordionList`).
- 이를 통해 새로운 플랫폼(Provider)이 추가되어도 프론트엔드의 재배포 없이 설정 화면 UI가 자동으로 구성.

---

## 2. Security & Config Model

### 2.1 인증: HttpOnly Cookie JWT

> **규칙: JWT는 반드시 HttpOnly 쿠키로 관리한다. localStorage 사용 금지.**

- 로그인 → `Set-Cookie: jwt_token` (HTTPOnly, SameSite=Lax)
- 미들웨어: `TokenLookup: "cookie:jwt_token"`
- 프론트엔드: `withCredentials: true` (Axios, EventSource 모두)
- 401 → `window.dispatchEvent('auth_required')` → App.tsx가 로그인으로 전환
- `/login` 페이지에서는 이벤트 발생 안 함 (무한 루프 방지)

### 2.2 AppConfig KV 저장소

> **규칙: 모든 애플리케이션 설정은 `AppConfig` 테이블(KV)에서 관리. `os.Getenv()`는 JWT_SECRET, ADMIN_USER/PASS, ENCRYPTION_KEY에만 허용.**

```go
type AppConfig struct {
    ID          uint       `gorm:"primaryKey"`
    Category    string     `gorm:"uniqueIndex:idx_category_key"` // "global" | platform name
    ConfigKey   string     `gorm:"uniqueIndex:idx_category_key"`
    ConfigValue string     `gorm:"type:text"`                     // plain or AES-256 encrypted
    IsSensitive bool       `gorm:"default:false"`
    Status      string     `gorm:"default:'valid'"`               // valid/invalid/expired
    LastChecked *time.Time
    UpdatedAt   time.Time
}
```

**CRUD 패턴:**
- 읽기: `config.Get(category, key)` — sensitive이면 자동 복호화
- 쓰기: `config.Set(category, key, value, isSensitive)` — sensitive이면 자동 암호화
- 모든 키는 `internal/config/keys.go`에 Go 상수로 정의. 문자열 하드코딩 금지.

### 2.3 Write-Only 보안 모델 (AES-256-GCM)

- `is_sensitive=true` → DB 저장 시 AES-256-GCM 암호화
- **API 응답에서 민감 값의 실제 내용은 절대 노출 안 함.** `has_value: true` + `config_status`만 반환.
- 내부 서비스(`scheduler`, `provider`)만 `config.Get()`으로 복호화된 값에 접근.
- 암호화 키: `.env`의 `ENCRYPTION_KEY` (64자 hex). 미설정 시 `JWT_SECRET`의 SHA-256으로 파생.
- 키 생성: `./scripts/generate_key.sh`

### 2.4 Config Status 워크플로

1. 사용자 입력 → `PUT /api/configs` → 암호화 저장
2. "유효성 검사" → `POST /api/configs/validate` → Provider의 `ValidateConfig()` 호출
3. 결과 → `config_status` 업데이트 → 프론트엔드 배지(유효/만료/무효) 시각화

### 2.5 환경변수 (`.env`)

```env
JWT_SECRET=<random>
ADMIN_USER=admin
ADMIN_PASS=<password>
ENCRYPTION_KEY=<64-char hex>  # scripts/generate_key.sh로 생성
LOG_RETENTION_DAYS=7          # 기본값: 7
```

- NID_SES/NID_AUT는 `.env`가 아닌 **DB(AppConfig)에 암호화 저장**. 프론트엔드 Settings에서 관리.

---

## 3. Recording & Provider System

### 3.1 Provider 인터페이스

> **핵심 원칙: Scheduler는 특정 플랫폼에 직접 의존하지 않는다. 모든 플랫폼별 로직은 `Provider` 인터페이스 뒤에 캡슐화.**

```go
type Provider interface {
    GetName() string
    ValidateID(id string) error
    GetLiveStatus(id string) (isLive bool, title string, err error)
    GetStreamURL(id string) (string, error)
    GetHeaders() map[string]string
    GetChannelImage(id string) string
    ValidateConfig() (status string, err error)
}
```

**새 플랫폼 추가:**
1. `internal/provider/<platform>/` 패키지 생성 (`sample/sample.go` 참조)
2. `Provider` 인터페이스 전체 구현
3. `cmd/server/main.go`에 `provider.Register()` 추가

### 3.2 Scheduler 생명주기

```
[Tick] → DB에서 모든 Streamer 조회
    → provider.GetLiveStatus() (is_active 무관, **항상** 모니터링)
    → Live && is_active → checkAndMaybeRecord() goroutine
    → Live && !is_active → 상태만 업데이트, 녹화 안 함
```

- 체크 주기: `config.GetInt(CategoryGlobal, KeyCheckIntervalSeconds, 60)` — 동적 핫 리로딩
- 동시 녹화 제한: `config.GetInt(CategoryGlobal, KeyMaxConcurrentRecords, 5)`
- 각 녹화는 독립 goroutine + `context.Context`로 생명주기 관리

### 3.3 `is_active` 토글 규칙

| 상태 | 라이브 체크 | 녹화 시작 | UI 표시 |
|------|------------|----------|---------|
| `is_active=true` + Live | ✓ | ✓ | Recording |
| `is_active=false` + Live | ✓ | ✗ | Live (No REC) |
| `is_active=false` + Offline | ✓ | ✗ | Inactive (dimmed) |

### 3.4 Graceful Shutdown

> **규칙: 녹화 중인 프로세스를 즉시 Kill하지 않는다.**

1. `SIGINT` 전송 → Streamlink가 파일을 안전하게 마무리
2. **5초 대기** 후 미종료 시 `SIGKILL` 강제 종료
3. `Scheduler.StopRecording(streamerID)`가 이 전체 흐름을 캡슐화

### 3.5 Self-Healing (Health Check Loop)

30초마다 DB에서 `is_recording=true`인 스트리머를 스캔. 프로세스가 죽었으면 DB 상태를 정정하고 재시작을 시도.

---

## 4. Data & Real-time Flow

### 4.1 통합 SSE Hub

> **규칙: 프론트엔드는 Short Polling을 사용하지 않는다. 모든 실시간 데이터는 단일 SSE 연결.**

```
GET /api/sse?viewing={streamerID}
```

| Event | 대상 | 주기 | 내용 |
|-------|------|------|------|
| `metrics` | 전체 | ~2초 | CPU, RAM, Disk, 네트워크 |
| `status` | 전체 | ~2초 | 스트리머 목록 + 녹화/라이브 상태 |
| `log` | `viewing` 구독자 | 실시간 | Streamlink stdout/stderr |

**프론트엔드 수신:** `useSSE.ts` 훅 → `queryClient.setQueryData()` 직접 업데이트 (metrics, streamers)

### 4.2 Bulk 로그 파이프라인

```
Streamlink stderr → addLog() (레벨 파싱, DEBUG 무시)
    → OnLog 콜백 → SSE Hub 전송 + LogBuffer.WriteLog()
    → LogBuffer: chan(2000) → 5초 Ticker → CreateInBatches(batch, 100)
    → batch ≥ 500 → 즉시 플러시
    → buffer full → 로그 drop (녹화 goroutine 블로킹 방지)
```

### 4.3 로그 Retention

- 앱 시작 시 1회 + 이후 24시간 주기
- `LOG_RETENTION_DAYS` (기본 7) 이전 로그 삭제 → `VACUUM`

### 4.4 SQLite 성능

```sql
PRAGMA journal_mode=WAL;
PRAGMA synchronous=NORMAL;
```

---

## 5. Development Constraints (The "Never" List)

이 항목들은 아키텍처의 일관성을 유지하기 위해 **절대 위반하지 않아야 할** 규칙입니다.

| # | 규칙 | 이유 |
|---|------|------|
| 1 | **`localStorage`에 토큰 저장 금지** | XSS 방어. HttpOnly Cookie만 사용 |
| 2 | **Short Polling / WebSocket 사용 금지** | SSE 단일 연결만 사용 |
| 3 | **`toLocaleString()` / `toLocaleTimeString()` 금지** | 타임스탬프는 `YYYY-MM-DD HH:mm:ss` 고정 |
| 4 | **사용자 노출 텍스트 하드코딩 금지** | 반드시 `t('ns.key')` i18n 함수 사용 |
| 5 | **컴포넌트 내 직접 API URL 정의 금지** | 모든 통신은 `api.ts` 경유 |
| 6 | **`os.Getenv()`로 앱 설정 읽기 금지** | AppConfig DB 경유. 예외: JWT, Admin, EncryptionKey |
| 7 | **설정 키 문자열 하드코딩 금지** | `config/keys.go` 상수만 사용 |
| 8 | **민감 값 API 노출 금지** | `has_value` + `config_status`만 반환 |
| 9 | **녹화 프로세스 즉시 Kill 금지** | SIGINT → 5초 대기 → Kill 순서 |
| 10 | **헤더 대칭 구조 위반 금지** | `flex-1 / flex-none / flex-1` 패턴 유지 |
| 11 | **JSON 에러 응답 불일치 금지** | 항상 `{ "error": "..." }` 형식 |
| 12 | **Lucide 아이콘 `strokeWidth` 기본값 사용 금지** | `strokeWidth={1.5}` 통일 |

### 추가 기술 규칙

- **SQLite WAL 모드 유지.** 로그는 5초 단위 배치 삽입.
- **SPA Fallback:** release 빌드 시 `static_prod.go`에서 처리.
- **Build Tags:** 운영 빌드 시 `-tags release` 필수. 개발 시에는 태그 없이 실행.
- **Tailwind 테마 컬러:** `--color-chzzk: #00ffa3`, `--color-chzzk-dark: #00cc82`. 프로젝트 전역에서 `text-chzzk`, `bg-chzzk` 사용.
- **스크롤바:** `scrollbar-gutter: stable both-edges` (레이아웃 시프트 방지).
- **리소스 효율:** 개인 서버(NAS) 호스팅 전제. 메모리 점유율 최소화.