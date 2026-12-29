import { defineConfig } from 'vite';

export default defineConfig({
  build: {
    chunkSizeWarningLimit: 600,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/three/examples/jsm/postprocessing')) return 'postprocessing';
          if (id.includes('node_modules/three')) return 'three';
        },
      },
    },
  },
});
