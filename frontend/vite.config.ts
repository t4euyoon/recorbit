import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { platformIcons } from './plugins/vite-plugin-platform-icons'

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    platformIcons({
      platforms: {
        chzzk: 'https://chzzk.naver.com',
        twitch: 'https://twitch.tv',
        youtube: 'https://youtube.com',
      },
    }),
  ],
  server: {
    proxy: {
      '/api': {
        target: 'http://localhost:3000',
        changeOrigin: true,
      },
    },
  },
})
