// @vitest-environment node
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { expect, it } from 'vitest';

// Builds the e2e entry the way the package build does (tsc, rootDir src) and loads
// the emitted file the `./e2e` export points at.
it('emits a loadable ./e2e entry with its dependencies', async () => {
  const pkg = JSON.parse(readFileSync(resolve('package.json'), 'utf8'));
  expect(pkg.exports['./e2e']).toBe('./dist/entries/e2e.js');
  const out = mkdtempSync(join(tmpdir(), 'ucm-e2e-build-'));
  try {
    execFileSync(process.execPath, [
      resolve('node_modules/typescript/bin/tsc'),
      '-p', 'tsconfig.build.json', '--outDir', out,
    ], { cwd: resolve('.'), stdio: 'pipe' });
    const built = await import(pathToFileURL(join(out, 'entries', 'e2e.js')).href);
    expect(Object.keys(built)).toEqual(['setPrivacyChoice']);
    expect(typeof built.setPrivacyChoice).toBe('function');
  } finally {
    rmSync(out, { recursive: true, force: true });
  }
}, 120000);
