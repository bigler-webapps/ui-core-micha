// Check for the tests of an app that uses the offline part (Node only: it reads files).
//
// Import it from '@micha.bigler/ui-core-micha/offline-check' in a test, never in app code: it is not part of the
// package root and must not be pulled into a browser bundle.

import { readdir, readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const WORKER_FILES = ['sw.js', 'sw-offline.js', 'sw-offline-off.js'];
const MANIFEST_PATTERN = /<script\b[^>]*\bid=["']ucm-offline-manifest["'][^>]*>([\s\S]*?)<\/script>/i;
const MAX_PARTS = 5000;
const MAX_PAGE_DEPTH = 4;

function installedWorkerDirectory() {
  // This file is dist/testing/checkOfflineSetup.js in the installed package (src/testing/ in the repository).
  return path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'notifications', 'serviceWorker');
}

async function readIfPresent(file) {
  try {
    return await readFile(file);
  } catch (error) {
    if (['ENOENT', 'ENOTDIR', 'EISDIR'].includes(error?.code)) return null;
    throw error;
  }
}

// Whether a file exists, without reading it.
async function isFile(file) {
  try {
    return (await stat(file)).isFile();
  } catch (error) {
    if (['ENOENT', 'ENOTDIR', 'ENAMETOOLONG', 'EINVAL', 'ERR_INVALID_ARG_VALUE'].includes(error?.code)) return false;
    throw error;
  }
}

const withoutCarriageReturns = (buffer) => buffer.toString('latin1').replace(/\r\n/g, '\n');

async function workerFileFindings(directory) {
  const findings = [];
  const canonicalDirectory = installedWorkerDirectory();
  for (const name of WORKER_FILES) {
    const canonical = await readIfPresent(path.join(canonicalDirectory, name));
    const copy = await readIfPresent(path.join(directory, name));
    if (copy === null) {
      findings.push({ check: 'worker-file', reason: `${name} is missing in ${directory}. Copy it from the installed package (dist/notifications/serviceWorker/${name}).` });
    } else if (canonical === null) {
      findings.push({ check: 'worker-file', reason: `The installed package has no ${name}; cannot compare. Is the package version one that has the offline part?` });
    } else if (!copy.equals(canonical)) {
      const endingsOnly = withoutCarriageReturns(copy) === withoutCarriageReturns(canonical);
      findings.push({
        check: 'worker-file',
        reason: `${name} in ${directory} differs from the installed version${endingsOnly ? ' (only the line endings differ)' : ''}. Copy it again, byte for byte, from dist/notifications/serviceWorker/${name}.`,
      });
    }
  }
  return findings;
}

async function findPages(directory, depth = 0) {
  let entries;
  try {
    entries = await readdir(directory, { withFileTypes: true });
  } catch (error) {
    if (error?.code === 'ENOENT' || error?.code === 'ENOTDIR') return [];
    throw error;
  }
  const pages = [];
  for (const entry of entries) {
    const full = path.join(directory, entry.name);
    if (entry.isFile() && /\.html?$/i.test(entry.name)) pages.push(full);
    else if (entry.isDirectory() && depth < MAX_PAGE_DEPTH && entry.name !== 'node_modules') pages.push(...await findPages(full, depth + 1));
  }
  return pages;
}

function readManifest(html) {
  const match = MANIFEST_PATTERN.exec(html);
  if (!match) return { missing: true };
  try {
    return { manifest: JSON.parse(match[1]) };
  } catch {
    return { broken: true };
  }
}

function partProblem(part) {
  if (typeof part !== 'string' || part.charAt(0) !== '/' || part.charAt(1) === '/') return 'is not a path that starts with a single "/"';
  if (/[?#]/.test(part)) return 'has a query or a fragment';
  if (/^\/(api|__ucm-offline__)(\/|$)/.test(part)) return 'is /api, /__ucm-offline__ or below them, which the worker never saves';
  if (part.includes('\\') || /%(2f|5c)/i.test(part)) return 'has a backslash or an encoded slash or backslash';
  if (part.replace(/%2e/gi, '.').split('/').includes('..')) return 'has a ".." segment';
  // The worker's rule (isPartPath in sw-offline.js): the part must already be the canonical path of its URL.
  let canonical = null;
  try {
    canonical = new URL(part, 'https://example.invalid').pathname;
  } catch {
    // Not a URL path at all: reported below.
  }
  if (canonical !== part) return 'is not a canonical URL path (a space, a "." segment or another character the worker would rewrite)';
  return null;
}

function notOwnProblem(notOwn) {
  if (notOwn === undefined) return null;
  if (!Array.isArray(notOwn)) return 'is not a list';
  return notOwn.every((entry) => typeof entry === 'string' && entry.charAt(0) === '/')
    ? null
    : 'has an entry that is not a string starting with "/"';
}

function decoded(part) {
  try {
    return decodeURIComponent(part);
  } catch {
    return part;
  }
}

// A part is a URL path such as /static/assets/index-AbCd.js; in the build folder it is assets/index-AbCd.js. The base
// ("/static/") is cut off one segment at a time, or exactly when the caller names it.
async function partExists(part, directories, base) {
  const segments = decoded(part).split('/').filter(Boolean);
  const candidates = [];
  if (base) {
    const prefix = base.endsWith('/') ? base : `${base}/`;
    if (!part.startsWith(prefix)) return false;
    candidates.push(decoded(part.slice(prefix.length)).split('/').filter(Boolean));
  } else {
    for (let cut = 0; cut < segments.length; cut += 1) candidates.push(segments.slice(cut));
  }
  for (const directory of directories) {
    for (const candidate of candidates) {
      const file = path.resolve(directory, ...candidate);
      const inside = path.relative(path.resolve(directory), file);
      if (!inside || inside === '..' || inside.startsWith(`..${path.sep}`) || path.isAbsolute(inside)) continue;
      if (await isFile(file)) return true;
    }
  }
  return false;
}

async function partFindings({ buildDirectory, publicDirectory, base }) {
  const pages = await findPages(buildDirectory);
  const findings = [];
  const directories = Array.from(new Set([buildDirectory, publicDirectory]));
  let found = 0;
  for (const page of pages) {
    const { manifest, missing, broken } = readManifest(await readFile(page, 'utf8'));
    if (missing) continue;
    found += 1;
    const name = path.relative(buildDirectory, page) || path.basename(page);
    if (broken || !manifest || manifest.v !== 1 || !Array.isArray(manifest.parts)) {
      findings.push({ check: 'manifest', reason: `${name} has an offline manifest block the worker would ignore (format version 1 with a list of parts is required).` });
      continue;
    }
    if (typeof manifest.build !== 'string' || !/^[A-Za-z0-9_-]{1,64}$/.test(manifest.build)) {
      findings.push({ check: 'manifest', reason: `${name}: the build name of the offline manifest is not 1 to 64 characters of A-Z a-z 0-9 _ -.` });
    }
    if (manifest.parts.length === 0 || manifest.parts.length > MAX_PARTS) {
      findings.push({ check: 'manifest', reason: `${name}: the offline manifest names ${manifest.parts.length} parts (1 to ${MAX_PARTS} are allowed).` });
    }
    const notOwnIssue = notOwnProblem(manifest.notOwn);
    if (notOwnIssue) findings.push({ check: 'manifest', reason: `${name}: the notOwn list of the offline manifest ${notOwnIssue}; the worker would ignore the block.` });
    for (const part of manifest.parts) {
      const problem = partProblem(part);
      if (problem) {
        findings.push({ check: 'manifest', reason: `${name}: the part ${JSON.stringify(part)} ${problem}.` });
      } else if (!(await partExists(part, directories, base))) {
        findings.push({ check: 'parts', reason: `${name} names the part ${part}, which does not exist in ${buildDirectory}.` });
      }
    }
  }
  if (found === 0) {
    findings.push({
      check: 'manifest',
      reason: pages.length
        ? `No page in ${buildDirectory} has the offline manifest block. Add offlineManifestPlugin() to the build.`
        : `No html page found in ${buildDirectory}. Pass the build folder (the output of the build) as buildDirectory.`,
    });
  }
  return findings;
}

/**
 * Checks, for an app's tests, that the three worker files copied into the app are those of the installed package
 * version, and that the parts the built pages name exist in the build.
 *
 * @param {object} options
 * @param {string} options.publicDirectory The app's `public/` folder (or the build folder) holding the copied
 *   `sw.js`, `sw-offline.js` and `sw-offline-off.js`.
 * @param {string} [options.buildDirectory] The build output with the html pages. Defaults to `publicDirectory`.
 * @param {string} [options.base] The public base the build is served under, for example `/static/`. Without it a
 *   part is looked for with every leading segment cut off in turn.
 * @returns {Promise<{ findings: Array<{ check: 'worker-file'|'manifest'|'parts', reason: string }> }>}
 *   An empty list means the setup is right.
 */
export async function checkOfflineSetup({ publicDirectory, buildDirectory = publicDirectory, base } = {}) {
  if (typeof publicDirectory !== 'string' || !publicDirectory) {
    throw new TypeError('checkOfflineSetup needs `publicDirectory`: the folder with the copied worker files.');
  }
  const findings = [
    ...await workerFileFindings(publicDirectory),
    ...await partFindings({ buildDirectory, publicDirectory, base }),
  ];
  return { findings };
}
