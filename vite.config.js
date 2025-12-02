import { defineConfig } from 'vite'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import path from 'path'

// https://vite.dev/config/
export default defineConfig({
  base: '/login/',
  plugins: [
    react({
      babel: {
        plugins: [['babel-plugin-react-compiler']],
      },
    }),
    tailwindcss(),
  ],
  build: {
    rollupOptions: {
      output: {
        entryFileNames: 'Restaurant-login.js',

        // Set the name for any other JavaScript chunks created by code splitting.
        // This is necessary to prevent these from getting hashed names.
        chunkFileNames: 'Restaurant-login-chunk.js',

        // Set the name for static assets like CSS.
        assetFileNames: (assetInfo) => {
          // You can use a function for more control.
          // In this case, we name the main CSS file and let other assets (like fonts or images)
          // keep their default hashed names.
          if (assetInfo.name.endsWith('.css')) {
            return 'Restaurant-login.css';
          }
          return 'assets/[name]-[hash][extname]';
        },
      },
    },
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  }
})
