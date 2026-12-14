import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');

function brokenLocalLinks(source, origin) {
  const broken = [];
  for (const [, target] of source.matchAll(/\]\(([^)]+)\)/g)) {
    if (/^(?:https?:|mailto:)/.test(target)) continue;
    const [file, anchor] = target.split('#');
    const destination = path.resolve(path.dirname(path.join(root, origin)), file || path.basename(origin));
    if (!destination.startsWith(root + path.sep) || !fs.existsSync(destination) || !fs.statSync(destination).isFile()) {
      broken.push(target);
      continue;
    }
    if (anchor) {
      const headings = fs.readFileSync(destination, 'utf8').match(/^#{1,6}\s+.+$/gm) || [];
      const anchors = headings.map((heading) => heading.replace(/^#+\s+/, '').toLowerCase()
        .replace(/[^\w\s-]/g, '').trim().replace(/\s+/g, '-'));
      if (!anchors.includes(anchor)) broken.push(target);
    }
  }
  return broken;
}

describe('design reference entry', () => {
  it('resolves local technical and migration links and anchors offline', () => {
    for (const file of ['DESIGN.md', 'docs/THEME-ADOPTION.md']) {
      expect(brokenLocalLinks(read(file), file)).toEqual([]);
    }
    const entry = read('DESIGN.md');
    for (const destination of ['docs/THEME-ADOPTION.md', 'docs/TYPE-SCALE.md', 'docs/DARK-TOKENS.md', 'docs/CHART-LAYOUT.md', 'src/theme/themeCompleteness.js']) {
      expect(entry).toContain(`](${destination})`);
    }
    expect(brokenLocalLinks('[missing](docs/TYPE-SCALE.md#missing-anchor)', 'DESIGN.md'))
      .toEqual(['docs/TYPE-SCALE.md#missing-anchor']);
    expect(brokenLocalLinks('[missing](docs/no-such-file.md)', 'DESIGN.md'))
      .toEqual(['docs/no-such-file.md']);
  });

  it('maps historical references to the workspace and preserves the source revision', () => {
    const entry = read('DESIGN.md');
    const workspace = 'https://github.com/bigler-webapps/webapps/blob/master/DESIGN.md';
    expect(entry).toContain(`](${workspace})`);
    expect(entry).toContain('https://github.com/bigler-webapps/ui-core-micha/blob/0c6aca83f8b7941d7064b1098a3c35ae433ba392/DESIGN.md)');
    const sections = new Map([...entry.matchAll(/\[([^\]]+)\]\(([^)]+)\)/g)]
      .map(([, label, target]) => [target, label.match(/#\d+[ab]?/g)]));
    for (const [section, ids] of Object.entries({
      identity: ['#1', '#2', '#3'],
      'information-design': ['#4', '#5', '#6', '#7'],
      charts: ['#8', '#8a', '#8b', '#9'],
      craft: ['#10', '#11', '#12'],
      structure: ['#13', '#14', '#15', '#16'],
    })) {
      expect(sections.get(`${workspace}#${section}`)).toEqual(ids);
    }
    expect(read('docs/THEME-ADOPTION.md')).toContain('1e3924a72c52048327d51f179812fce63eb634fa/');
  });
});
