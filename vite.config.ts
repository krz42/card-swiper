import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Relative base: the same build works at https://<user>.github.io/card-swiper/ and locally.
export default defineConfig({
  base: './',
  plugins: [react()],
});
