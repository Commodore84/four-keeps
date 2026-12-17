import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import { execFileSync } from 'node:child_process';

const releaseVersion = (() => {
  try { return execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim(); }
  catch { return process.env.VERCEL_GIT_COMMIT_SHA || 'local-development'; }
})();
export default defineConfig({
  define: { __FOUR_KEEPS_RELEASE__: JSON.stringify(releaseVersion) },
  plugins: [react(), {
    name: 'four-keeps-release-marker',
    apply: 'build',
    generateBundle() {
      this.emitFile({type:'asset',fileName:'release.json',source:JSON.stringify({version:releaseVersion})});
    },
  }],
  // Relative asset paths work on Vercel's root domain and GitHub Pages' /four-keeps/ path.
  base: './',
  test: { environment: 'node', include: ['src/**/*.test.ts','tests/*.test.ts'],
    // Preserve non-Rogue class tests in source, but do not run them during Rogue-first development.
    exclude: process.env.FOUR_KEEPS_ALL_CLASSES_TESTS==='1'?[]:[
      'src/game/creation-wizard-preparation.test.ts',
      'src/game/imported-warlock.test.ts',
      'src/game/imported-wizard-combat.test.ts',
      'src/game/imported-wizard.test.ts',
    ] },
});
