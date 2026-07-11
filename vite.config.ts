import { defineConfig } from 'vite';
import { execSync } from 'node:child_process';

// The short commit sha becomes the build id shown in the menu footer and
// matched against the versions/index.json manifest by the Archive screen.
let buildId = 'dev';
try {
  const sha = execSync('git rev-parse --short=7 HEAD', {
    stdio: ['ignore', 'pipe', 'ignore'],
  })
    .toString()
    .trim();
  if (sha) buildId = sha;
} catch {
  // Not a git checkout (or git missing): keep the "dev" fallback.
}

// Relative base so the built dist/ runs from the Pages root and from any
// versions/<sha>/ snapshot subfolder.
export default defineConfig({
  base: './',
  define: {
    __BUILD_ID__: JSON.stringify(buildId),
  },
  build: {
    // Three.js is isolated in a stable, browser-cacheable vendor chunk while
    // gameplay code stays small.
    chunkSizeWarningLimit: 600,
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            {
              name: 'vendor',
              test: /node_modules/,
            },
          ],
        },
      },
    },
  },
});
