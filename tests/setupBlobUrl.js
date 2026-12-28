// jsdom 31.3 moved the internals Vitest 5.1.2 reads a Blob through, so `URL.createObjectURL` with a
// jsdom Blob or File throws in the test environment only (vitest-dev/vitest#12288, fixed after
// 5.1.2). Only that one error is answered with a placeholder URL; a test that replaces
// `createObjectURL` itself is unaffected. Delete this file once Vitest releases the fix.
if (typeof window !== 'undefined' && typeof URL.createObjectURL === 'function') {
  const createObjectURL = URL.createObjectURL.bind(URL);
  let placeholders = 0;
  URL.createObjectURL = (value) => {
    try {
      return createObjectURL(value);
    } catch (error) {
      if (!/jsdom Blob/.test(error?.message)) throw error;
      placeholders += 1;
      return `blob:jsdom-placeholder-${placeholders}`;
    }
  };
}
