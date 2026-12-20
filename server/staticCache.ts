import path from 'node:path';
import type { Response } from 'express';

/**
 * Cache rules for the files in dist/. Only public, non-personal files are ever cacheable:
 *  - assets/*  have a content hash in their name -> safe to keep for a year.
 *  - fonts/* and src/assets/* (pictures) keep a fixed name -> one week, then re-check.
 * HTML pages and every /api response are NOT cached (see app.ts and the page handler in server.ts).
 */
export function cacheControlFor(relativePath: string): string | null {
  const p = relativePath.replace(/\\/g, '/').replace(/^\/+/, '');
  if (p.startsWith('assets/')) return 'public, max-age=31536000, immutable';
  if (p.startsWith('fonts/') || p.startsWith('src/assets/')) return 'public, max-age=604800';
  if (p.endsWith('.html')) return 'no-cache';
  return null;
}

export function makeStaticCacheHeaders(distDir: string) {
  return (res: Response, filePath: string) => {
    const value = cacheControlFor(path.relative(distDir, filePath));
    if (value) res.setHeader('Cache-Control', value);
  };
}
