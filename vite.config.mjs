import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  test: {
    // Whole-scope runs load the host; 5 s (the default) is too tight for a cold ChatWorkspace render.
    testTimeout: 15000,
    setupFiles: ['./tests/setupTimeouts.js', './tests/setupBlobUrl.js'],
  },
});
