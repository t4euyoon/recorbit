# Recorbit

<p align="center">
  <img src="./frontend/public/recorbit.svg" alt="Recorbit Logo" width="150" />
</p>

<p align="center">
  <a href="README.md">English</a> | <a href="README.ko.md">한국어</a>
</p>

**Recorbit** is an automated streamer recording manager with a Backend-Driven UI architecture. Designed for robustness and minimal manual intervention, it automatically detects live broadcasts across multiple platforms and records them using Streamlink.

## 🚀 Key Features

- **Automated Recording**: Seamless live status detection and recording via Streamlink.
- **Backend-Driven UI**: Platform configuration panels and settings are dynamically generated from the backend's schema. Adding a new provider doesn't require frontend deployment.
- **Real-Time System Metrics**: Monitor your CPU, RAM, Disk, and Network usage via a single efficient Server-Sent Events (SSE) connection.
- **Modular Provider System**: Easily extendable architecture to support multiple platforms (e.g., Chzzk, Twitch, YouTube).
- **Auto-Save Settings**: Configuration changes are automatically saved with debouncing.
- **Self-Healing & Log Retention**: Background processes ensure stuck tasks are recovered and outdated logs are cleaned up smoothly.

## 🗺️ Support Status & Roadmap

Currently, **Chzzk** is fully supported out of the box.
- [x] Chzzk (Naver)
- [ ] YouTube (Planned)
- [ ] Twitch (Planned)

## 📸 Screenshots

![Login Screen](./docs/screenshots/01_login_view.png)
_Authentication view._

![Dashboard](./docs/screenshots/03_dashboard_main.png)
_Dashboard view with system metrics and live streamers._

![Streamers List](./docs/screenshots/04_streamers_list.png)
_Streamer management list view._

![Add Streamer Modal](./docs/screenshots/05_add_streamer_modal.png)
_Adding a new streamer with dynamically loaded platform status._

![Settings View](./docs/screenshots/07_settings_main.png)
_Platform configuration settings (Backend-Driven UI)._

## 🛠️ Installation & Setup

1. **Install Prerequisites**: Ensure you have [Go](https://golang.org/), [Bun](https://bun.sh/) (or Node.js), and `just` installed.
2. **Setup the Project**:
   ```bash
   git clone https://github.com/t4euyoon/recorbit.git
   cd recorbit
   ```
3. **Build the Application**:
   Use `just build` to build the frontend and embed it into the Go binary.
   ```bash
   just build
   ```
4. **Run the Server**:
   ```bash
   ./backend/recorbit
   ```
5. **Development Mode**:
   For live-reloading during development, run:
   ```bash
   just run
   ```

## 📝 License

MIT License
