// Shared vitest setup: the whole frontend scope runs many jsdom files in parallel and the first
// ChatWorkspace render in a file pays a cold MUI start. The Testing Library default of 1 s for
// findBy*/waitFor then misses on a loaded machine, while the same file is green alone.
// Node-environment files have no DOM and skip this.
if (typeof document !== 'undefined') {
  const { configure } = await import('@testing-library/react');
  configure({ asyncUtilTimeout: 5000 });
}
