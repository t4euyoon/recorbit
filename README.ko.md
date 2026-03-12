# Recorbit

<p align="center">
  <img src="./frontend/public/recorbit.svg" alt="Recorbit Logo" width="150" />
</p>

<p align="center">
  <a href="README.md">English</a> | <a href="README.ko.md">한국어</a>
</p>

**Recorbit**은 백엔드 주도(Backend-Driven UI) 아키텍처 기반의 자동 스트리머 녹화 매니저입니다. 강력한 안정성을 위해 설계되었으며, 다중 플랫폼의 라이브 방송을 자동으로 감지하여 Streamlink를 통해 녹화합니다.

## 🚀 주요 기능

- **자동 녹화**: Streamlink 연동을 통한 라이브 감지 및 백그라운드 자동 녹화.
- **백엔드 주도 UI (Backend-Driven UI)**: 프론트엔드 배포 없이 플랫폼이 추가될 때마다 백엔드 스키마 기반으로 설정 화면이 자동 구성됩니다.
- **실시간 시스템 메트릭**: 단일 SSE 연결을 통해 CPU, RAM, Disk, 네트워크 사용량을 실시간 모니터링합니다.
- **모듈형 프로바이더 시스템**: 확장이 쉬운 아키텍처 지원 (기본 치지직 연동 외 확장 용이).
- **자동 저장 설정**: 설정 변경 사항은 디바운스 처리와 함께 자동 저장됩니다.
- **자가 치유 (Self-Healing) 및 로그 관리**: 중단된 프로세스를 복구하고 오래된 기록을 자동 삭제합니다.

## 🗺️ 지원 현황 및 로드맵 (Support Status & Roadmap)

현재 **치지직(Chzzk)** 다운로드만 완벽하게 지원됩니다.
- [x] 치지직 (Naver Chzzk)
- [ ] 유튜브 (YouTube - 지원 예정)
- [ ] 트위치 (Twitch - 지원 예정)

## 📸 스크린샷

![Login Screen](./docs/screenshots/01_login_view.png)
_인증 화면_

![Dashboard](./docs/screenshots/03_dashboard_main.png)
_대시보드: 시스템 메트릭과 라이브 스트리머 현황_

![Streamers List](./docs/screenshots/04_streamers_list.png)
_스트리머 관리 목록_

![Add Streamer Modal](./docs/screenshots/05_add_streamer_modal.png)
_스트리머 추가 모달_

![Settings View](./docs/screenshots/07_settings_main.png)
_설정 화면: Backend-Driven UI 기반의 플랫폼 설정_

## 🛠️ 설치 및 실행

1. **필수 패키지 설치**: [Go](https://golang.org/), [Bun](https://bun.sh/) (또는 Node.js), `just` 커맨드 러너가 필요합니다.
2. **프로젝트 설정**:
   ```bash
   git clone https://github.com/t4euyoon/recorbit.git
   cd recorbit
   ```
3. **앱 빌드**:
   `just build`를 실행하여 프론트엔드를 빌드함과 동시에 Go 바이너리에 내장(Embed)합니다.
   ```bash
   just build
   ```
4. **서버 실행**:
   ```bash
   ./backend/recorbit
   ```
5. **개발 모드**:
   라이브 리로딩 환경에서 개발하려면 다음 커맨드를 사용합니다.
   ```bash
   just run
   ```

## 📝 라이선스

MIT License
