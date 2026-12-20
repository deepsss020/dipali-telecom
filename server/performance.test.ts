import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import assert from 'node:assert/strict';
import { cacheControlFor } from './staticCache';
import { renderPage } from './seo';
import { DipaliStore } from './store';
import { IMAGE_VARIANTS } from '../src/shared/imageVariants';
import { isPlausibleEmail } from '../src/shared/domainHelpers';
import { webpSrcSet } from '../src/components/ResilientImage';

const ROOT = path.resolve(import.meta.dirname, '..');

function listFiles(dir: string, out: string[] = []): string[] {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) listFiles(full, out);
    else out.push(full);
  }
  return out;
}

test('browser code never pulls the zod validation library into the main bundle', () => {
  const sourceFiles = listFiles(path.join(ROOT, 'src')).filter(
    (f) => /\.(ts|tsx)$/.test(f) && !f.endsWith('.test.ts')
  );
  const offenders: string[] = [];
  for (const file of sourceFiles) {
    const rel = path.relative(ROOT, file).split(path.sep).join('/');
    if (rel === 'src/shared/schemas.ts' || rel === 'src/shared/domainLogic.ts') continue; // the only places allowed to touch zod
    const text = fs.readFileSync(file, 'utf8');
    // static (top-of-file) imports only; the review form uses a dynamic import() on purpose
    for (const line of text.split('\n')) {
      if (/^\s*import\s.*from\s+['"]zod['"]/.test(line)) offenders.push(`${rel}: imports zod`);
      if (/^\s*import\s.*from\s+['"].*shared\/domainLogic['"]/.test(line)) offenders.push(`${rel}: imports domainLogic (use domainHelpers)`);
      if (/^\s*import\s.*from\s+['"].*shared\/schemas['"]/.test(line) && !rel.endsWith('pages/ContactPage.tsx')) {
        offenders.push(`${rel}: statically imports schemas (load it with import() instead)`);
      }
    }
  }
  assert.deepEqual(offenders, []);
});

test('every responsive WebP listed in the image manifest exists and is smaller than its JPG', () => {
  const dir = path.join(ROOT, 'src/assets/images');
  for (const [base, widths] of Object.entries(IMAGE_VARIANTS)) {
    const jpg = path.join(dir, `${base}.jpg`);
    assert.ok(fs.existsSync(jpg), `${base}.jpg missing`);
    for (const w of widths) {
      const webp = path.join(dir, `${base}-${w}.webp`);
      assert.ok(fs.existsSync(webp), `${base}-${w}.webp missing`);
    }
    const largest = path.join(dir, `${base}-${widths[widths.length - 1]}.webp`);
    assert.ok(fs.statSync(largest).size < fs.statSync(jpg).size, `${base}: webp not smaller than jpg`);
  }
});

test('webpSrcSet only applies to bundled JPGs listed in the manifest', () => {
  const base = Object.keys(IMAGE_VARIANTS)[0];
  assert.ok(webpSrcSet(`/src/assets/images/${base}.jpg`)?.includes(`${base}-320.webp 320w`));
  assert.equal(webpSrcSet('/src/assets/images/unknown-photo.jpg'), null);
  assert.equal(webpSrcSet('https://example.com/a.jpg'), null);
  assert.equal(webpSrcSet(`/src/assets/images/${base}.jpg?x=1`), null);
});

test('cache rules: hashed assets are immutable, pages are never cached', () => {
  assert.equal(cacheControlFor('assets/index-abc123.js'), 'public, max-age=31536000, immutable');
  assert.equal(cacheControlFor('fonts/Inter-latin.woff2'), 'public, max-age=604800');
  assert.equal(cacheControlFor('src/assets/images/x-640.webp'), 'public, max-age=604800');
  assert.equal(cacheControlFor('index.html'), 'no-cache');
  assert.equal(cacheControlFor('something-else.bin'), null);
  assert.equal(cacheControlFor('assets\\win-style.js'), 'public, max-age=31536000, immutable');
});

test('home page preloads the real LCP hero image; other pages do not', () => {
  const store = new DipaliStore(null);
  const tpl = '<html><head><meta charset="UTF-8" /><title>x</title></head><body></body></html>';
  const base = { siteUrl: 'https://example.test', settings: store.getPublicSettings(), products: store.getPublicProducts() };
  const home = renderPage(tpl, { ...base, pathname: '/' }).html;
  assert.match(home, /<link rel="preload" as="image" type="image\/webp" fetchpriority="high"[^>]*imagesrcset="[^"]*hero_smartphone_repair[^"]*640w/);
  assert.ok(home.indexOf('rel="preload"') < home.indexOf('<title>'), 'preload must come early in <head>');
  assert.ok(!renderPage(tpl, { ...base, pathname: '/shop' }).html.includes('rel="preload"'));
});

test('lightweight e-mail check accepts normal addresses and rejects header-injection attempts', () => {
  assert.equal(isPlausibleEmail('priya@example.com'), true);
  assert.equal(isPlausibleEmail('a.b+c@sub.example.co.in'), true);
  assert.equal(isPlausibleEmail('no-at-sign.example.com'), false);
  assert.equal(isPlausibleEmail('a@b'), false);
  assert.equal(isPlausibleEmail('a b@example.com'), false);
  assert.equal(isPlausibleEmail('a@example.com\r\nBcc: evil@example.com'), false);
  assert.equal(isPlausibleEmail('<script>@example.com'), false);
});
