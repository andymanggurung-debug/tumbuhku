import { execSync } from 'node:child_process';
import { defineConfig } from 'vite';
import preact from '@preact/preset-vite';

let gitSha = 'dev';
try {
  gitSha = execSync('git rev-parse --short HEAD', { encoding: 'utf8' }).trim();
} catch {}

export default defineConfig({
  base: './',
  define: {
    __APP_VERSION__: JSON.stringify('0.1.0'),
    __GIT_SHA__: JSON.stringify(gitSha),
  },
  plugins: [preact()],
});
