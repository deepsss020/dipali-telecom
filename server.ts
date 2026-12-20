import fs from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';
import compression from 'compression';
import express from 'express';
import { attachJsonErrorHandler, createApiApp } from './server/app';
import { DipaliStore } from './server/store';
import { buildRobots, buildSitemap, renderPage } from './server/seo';
import { makeStaticCacheHeaders } from './server/staticCache';

dotenv.config();

const PORT = Number(process.env.PORT || 3000);
const IS_PRODUCTION = process.env.NODE_ENV === 'production';

async function startServer() {
  const store = new DipaliStore();
  const app = createApiApp(store);

  if (!IS_PRODUCTION) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    const template = fs.readFileSync(path.join(distDir, 'index.html'), 'utf8');
    // Public web address: APP_URL on the live site; otherwise taken from the request (fine for local testing).
    const siteUrlFor = (req: express.Request) => {
      const configured = (process.env.APP_URL || '').trim();
      if (/^https?:\/\//i.test(configured) && !/localhost|127\.0\.0\.1/.test(configured)) {
        return configured.replace(/\/+$/, '');
      }
      const proto = req.get('x-forwarded-proto') === 'https' ? 'https' : req.protocol;
      return `${proto}://${req.get('host') || 'localhost'}`;
    };
    // Compress pages and static files only. API responses are deliberately left uncompressed (private data, BREACH-style attacks).
    app.use(compression());
    app.get('/sitemap.xml', (req, res) => {
      res.setHeader('Cache-Control', 'public, max-age=3600');
      res.type('application/xml').send(buildSitemap(siteUrlFor(req), store.getPublicProducts()));
    });
    app.get('/robots.txt', (req, res) => {
      res.setHeader('Cache-Control', 'public, max-age=3600');
      res.type('text/plain').send(buildRobots(siteUrlFor(req)));
    });
    app.use(express.static(distDir, { index: false, setHeaders: makeStaticCacheHeaders(distDir) }));
    app.get('*', (req, res) => {
      const { html, status } = renderPage(template, {
        pathname: req.path,
        siteUrl: siteUrlFor(req),
        settings: store.getPublicSettings(),
        products: store.getPublicProducts(),
      });
      // Pages are small and change with the settings: always revalidate (no-cache), never keep stale copies.
      res.setHeader('Cache-Control', 'no-cache');
      res.status(status).type('html').send(html);
    });
  }

  attachJsonErrorHandler(app);

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Dipali Telecom server running on port ${PORT}`);
  });

  // Recovery: re-send owner alert emails for enquiries that were saved but not yet delivered.
  const retryEmails = app.locals.retryEnquiryEmails as (() => Promise<number>) | undefined;
  if (retryEmails) {
    const sweep = () => {
      retryEmails()
        .then((n) => {
          if (n > 0) console.log(`Enquiry email retry: delivered ${n} pending alert(s).`);
        })
        .catch((err) => console.warn('Enquiry email retry failed:', err instanceof Error ? err.message : err));
    };
    setTimeout(sweep, 30_000).unref();
    setInterval(sweep, 5 * 60_000).unref();
  }
}

startServer().catch((err) => {
  console.error('Fatal server startup error:', err);
  process.exit(1);
});
