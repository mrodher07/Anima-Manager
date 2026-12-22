import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  build: {
    rollupOptions: {
      output: {
        // Lo que no es nuestro cambia poco: aparte, el navegador no lo vuelve a bajar cada
        // vez que se publica una versión.
        manualChunks: { react: ['react', 'react-dom'], nube: ['@supabase/supabase-js'] },
      },
    },
  },
  test: { environment: 'node', include: ['src/**/*.test.ts'] },
});
