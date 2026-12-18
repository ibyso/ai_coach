import babel from '@rolldown/plugin-babel'
import react, { reactCompilerPreset } from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [react(), babel({ presets: [reactCompilerPreset()] })],
  server: {
    // /api 로 시작하는 요청은 FastAPI(8000)로 넘긴다.
    // 화면과 API 가 같은 주소(5173)에서 나가는 것처럼 보여 CORS 설정이 필요 없다.
    proxy: {
      '/api': { target: 'http://localhost:8000', changeOrigin: true },
    },
  },
})
