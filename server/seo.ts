import type { BusinessSettings, Product } from '../src/shared/types';
import { DEFAULT_ROUTE_META, ROUTE_META, type RouteMeta } from '../src/shared/seoMeta';
import { IMAGE_VARIANTS } from '../src/shared/imageVariants';

const HERO_IMAGE = '/src/assets/images/hero_smartphone_repair_1797425631307.jpg';
const HERO_BASE = 'hero_smartphone_repair_1797425631307';
// Must stay identical to the <img> in HomePage (same srcset + sizes) so the browser reuses the preloaded file.
const HERO_SIZES = '(min-width: 1024px) 560px, calc(100vw - 56px)';
const PRIVATE_PATHS = new Set(['/admin']);

export function escapeAttr(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function jsonLdSafe(obj: unknown): string {
  // "<" escaped so a value can never close the script tag.
  return JSON.stringify(obj, null, 2).replace(/</g, '\\u003c');
}

export function buildLocalBusinessJsonLd(settings: BusinessSettings, siteUrl: string) {
  const open = settings.operatingHours.filter((d) => d.open);
  const data: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': 'LocalBusiness',
    name: settings.businessName,
    description: `Mobile Repairing, Smartphone Accessories and Mobile Care Shop. ${settings.tagline}`,
    slogan: settings.tagline,
    url: siteUrl,
    telephone: settings.phone,
    email: settings.email,
    address: { '@type': 'PostalAddress', streetAddress: settings.address },
    image: `${siteUrl}${HERO_IMAGE}`,
  };
  if (open.length > 0) {
    data.openingHoursSpecification = open.map((d) => ({
      '@type': 'OpeningHoursSpecification',
      dayOfWeek: d.day,
      opens: d.start,
      closes: d.end,
    }));
  }
  return data;
}

export interface SeoResult {
  html: string;
  status: number;
}

function truncate(text: string, max: number) {
  const t = text.replace(/\s+/g, ' ').trim();
  return t.length <= max ? t : `${t.slice(0, max - 1).trimEnd()}…`;
}

export function renderPage(
  template: string,
  opts: { pathname: string; siteUrl: string; settings: BusinessSettings; products: Product[] }
): SeoResult {
  const { settings, products } = opts;
  const siteUrl = opts.siteUrl.replace(/\/+$/, '');
  const pathname = opts.pathname.length > 1 ? opts.pathname.replace(/\/+$/, '') : opts.pathname;

  let meta: RouteMeta = DEFAULT_ROUTE_META;
  let status = 200;
  let noindex = false;
  let image = `${siteUrl}${HERO_IMAGE}`;
  let canonicalPath = pathname;

  const productMatch = pathname.match(/^\/product\/([^/]+)$/);
  if (ROUTE_META[pathname]) {
    meta = ROUTE_META[pathname];
    noindex = PRIVATE_PATHS.has(pathname);
  } else if (productMatch) {
    let id = productMatch[1];
    try {
      id = decodeURIComponent(id);
    } catch {
      /* keep raw id */
    }
    const product = products.find((p) => p.id === id);
    if (product) {
      meta = {
        title: `${product.name} | Dipali Telecom`,
        description: truncate(product.description || `${product.name} available at Dipali Telecom.`, 160),
      };
      canonicalPath = `/product/${encodeURIComponent(product.id)}`;
      if (product.images[0]?.startsWith('/')) image = `${siteUrl}${product.images[0]}`;
    } else {
      status = 404;
      noindex = true;
      meta = { title: 'Page not found | Dipali Telecom', description: DEFAULT_ROUTE_META.description };
    }
  } else {
    status = 404;
    noindex = true;
    meta = { title: 'Page not found | Dipali Telecom', description: DEFAULT_ROUTE_META.description };
  }

  const title = escapeAttr(meta.title);
  const desc = escapeAttr(meta.description);
  const canonical = escapeAttr(`${siteUrl}${canonicalPath === '/' ? '/' : canonicalPath}`);

  let html = template;
  html = html.replace(/<title>[\s\S]*?<\/title>/, `<title>${title}</title>`);
  html = html.replace(/(<meta\s+name="description"\s+content=")[^"]*(")/, `$1${desc}$2`);
  html = html.replace(/(<meta\s+property="og:title"\s+content=")[^"]*(")/, `$1${title}$2`);
  html = html.replace(/(<meta\s+property="og:description"\s+content=")[^"]*(")/, `$1${desc}$2`);
  html = html.replace(/(<meta\s+name="twitter:title"\s+content=")[^"]*(")/, `$1${title}$2`);
  html = html.replace(/(<meta\s+name="twitter:description"\s+content=")[^"]*(")/, `$1${desc}$2`);
  // The templates wrap long content over several lines, so match across whitespace.
  html = html.replace(/(<meta\s+name="description"\s+content=")[^"]*(")/, `$1${desc}$2`);

  const heroWidths = IMAGE_VARIANTS[HERO_BASE];
  const heroPreload =
    pathname === '/' && heroWidths
      ? `<link rel="preload" as="image" type="image/webp" fetchpriority="high" href="/src/assets/images/${HERO_BASE}-${heroWidths[Math.min(2, heroWidths.length - 1)]}.webp" imagesrcset="${heroWidths
          .map((w) => `/src/assets/images/${HERO_BASE}-${w}.webp ${w}w`)
          .join(', ')}" imagesizes="${HERO_SIZES}" />`
      : '';

  const extra = [
    `<link rel="canonical" href="${canonical}" />`,
    `<meta property="og:url" content="${canonical}" />`,
    `<meta property="og:image" content="${escapeAttr(image)}" />`,
    `<meta name="twitter:image" content="${escapeAttr(image)}" />`,
    noindex ? '<meta name="robots" content="noindex, nofollow" />' : '',
  ]
    .filter(Boolean)
    .join('\n    ');
  html = html.replace('</head>', `    ${extra}\n  </head>`);
  if (heroPreload) html = html.replace(/(<meta charset="UTF-8" \/>)/, `$1\n    ${heroPreload}`);

  const ld = `<script type="application/ld+json">\n${jsonLdSafe(buildLocalBusinessJsonLd(settings, siteUrl))}\n    </script>`;
  html = /<script type="application\/ld\+json">[\s\S]*?<\/script>/.test(html)
    ? html.replace(/<script type="application\/ld\+json">[\s\S]*?<\/script>/, () => ld)
    : html.replace('</head>', () => `    ${ld}\n  </head>`);

  return { html, status };
}

export function buildSitemap(siteUrl: string, products: Product[]): string {
  const base = siteUrl.replace(/\/+$/, '');
  const pages = ['/', '/repair', '/shop', '/about', '/contact'];
  // Policy pages are DRAFT until the owner approves the wording, so they are kept out of the sitemap.
  const urls = [
    ...pages.map((p) => `${base}${p === '/' ? '/' : p}`),
    ...products.map((p) => `${base}/product/${encodeURIComponent(p.id)}`),
  ];
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls
    .map((u) => `  <url><loc>${escapeAttr(u)}</loc></url>`)
    .join('\n')}\n</urlset>\n`;
}

export function buildRobots(siteUrl: string): string {
  return `User-agent: *\nAllow: /\nDisallow: /api/\n\nSitemap: ${siteUrl.replace(/\/+$/, '')}/sitemap.xml\n`;
}
