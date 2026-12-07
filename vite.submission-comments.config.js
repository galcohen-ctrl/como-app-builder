import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// The launch page is also served by a plain static server, without the Vite shell.
export default defineConfig({
  plugins: [react()],
  publicDir: false,
  define: { 'process.env.NODE_ENV': JSON.stringify('production') },
  build: {
    outDir: 'public/submit/review-tools',
    lib: {
      entry: 'src/comments/submission.js',
      formats: ['iife'],
      name: 'SubmissionReview',
      fileName: () => 'comments.js',
      cssFileName: 'comments',
    },
  },
})
