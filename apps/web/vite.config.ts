import { defineConfig } from 'vite'
import { fileURLToPath } from 'node:url'
const proxy = { '/api': process.env.RISKIN_QA === 'amm' && process.env.CHAIN_ID==='31337' ? 'http://127.0.0.1:18853' : process.env.CHAIN_ID === '10143' ? 'http://127.0.0.1:8789' : 'http://127.0.0.1:8787' }
export default defineConfig({
  build: { license: { fileName: 'licenses.md' } },
  server: {
    proxy,
    fs: {
      allow: ['.', '../../node_modules', '../../packages/shared', '../../packages/chain'].map((p) =>
        fileURLToPath(new URL(p, import.meta.url)),
      ),
      deny: [
        '**/.env*',
        '**/.git/**',
        '**/.runtime/**',
        '**/.coordination/**',
        '**/*.sqlite*',
        '**/*.{pem,key}',
      ],
    },
  },
  preview: { proxy },
})
