import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// 使用相對路徑 base: './'，確保在 GitHub Pages 子路徑 (/ColorFit1/) 也能正確載入資源
export default defineConfig({
  base: './',
  plugins: [react()],
  server: {
    port: 5173,
    host: true,
  },
});
