// Page side of the offline worker. The build helper (vitePlugin.js) is a separate file on purpose:
// it runs in Node while the app is built and must not pull in page code.
export { enableOfflineShell } from './enableOfflineShell';
