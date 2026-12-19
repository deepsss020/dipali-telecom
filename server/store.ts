import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {
  DEFAULT_BUSINESS_SETTINGS,
  DEMO_PRODUCTS,
} from '../src/shared/catalogData';
import {
  DEFAULT_PRODUCT_IMAGE,
  normalizeIndianPhone,
  sanitizeProductImageUrl,
  sanitizeSafeUrl,
} from '../src/shared/domainLogic';
import type {
  AuditLogEntry,
  BusinessSettings,
  ContactEnquiry,
  CustomerReview,
  InventoryTransaction,
  Product,
} from '../src/shared/types';

export interface AdminCredentialRecord {
  salt: string;
  hash: string;
  claimedAt: string;
  /** scrypt cost parameters used for this hash (absent on records created by older versions). */
  scrypt?: { N: number; r: number; p: number };
}

export interface DatabaseState {
  settings: BusinessSettings;
  products: Product[];
  inventoryTransactions: InventoryTransaction[];
  reviews: CustomerReview[];
  enquiries: ContactEnquiry[];
  auditLogs: AuditLogEntry[];
  adminCredential?: AdminCredentialRecord;
}

function createInitialState(): DatabaseState {
  return {
    settings: structuredClone(DEFAULT_BUSINESS_SETTINGS),
    products: structuredClone(DEMO_PRODUCTS),
    inventoryTransactions: DEMO_PRODUCTS.map((p) => ({
      id: `tx-seed-${p.id}`,
      productId: p.id,
      productName: p.name,
      delta: p.stock,
      previousStock: 0,
      newStock: p.stock,
      reason: 'initial_seed',
      actor: 'system',
      createdAt: p.createdAt,
    })),
    reviews: [],
    enquiries: [],
    auditLogs: [],
  };
}

// scrypt cost for NEW admin passcodes (about 64 MB of memory per login attempt; logins are rate limited).
const SCRYPT_PARAMS = { N: 65536, r: 8, p: 1, maxmem: 160 * 1024 * 1024 } as const;

export class DipaliStore {
  private state: DatabaseState;
  private filePath: string | null;

  constructor(
    // DATA_DIR lets a host mount a persistent disk/volume (e.g. /data) so enquiries, products and settings survive restarts.
    filePath: string | null = path.resolve(process.env.DATA_DIR?.trim() || path.resolve(process.cwd(), 'data'), 'dipali-telecom-db.json')
  ) {
    this.filePath = filePath;
    this.state = this.loadState();
  }

  private loadState(): DatabaseState {
    if (!this.filePath) {
      return createInitialState();
    }
    try {
      if (fs.existsSync(this.filePath)) {
        const raw = fs.readFileSync(this.filePath, 'utf-8');
        const parsed = JSON.parse(raw) as Partial<DatabaseState> & { bookings?: unknown[]; orders?: unknown[] };
        // One-time safety copy: older versions stored repair bookings / orders, which no longer exist.
        if ((parsed.bookings?.length ?? 0) > 0 || (parsed.orders?.length ?? 0) > 0) {
          try {
            fs.copyFileSync(this.filePath, `${this.filePath}.legacy-backup.json`);
          } catch (err) {
            console.error('Could not write legacy backup before dropping old booking/order data:', err);
          }
        }
        const defaults = createInitialState();
        const loadedSettings: BusinessSettings = {
          ...defaults.settings,
          ...(parsed.settings ?? {}),
          phone: parsed.settings?.phone?.trim() || defaults.settings.phone,
          email: parsed.settings?.email?.trim() || defaults.settings.email,
          address: parsed.settings?.address?.trim() || defaults.settings.address,
          googleMapsUrl: parsed.settings?.googleMapsUrl?.trim() || defaults.settings.googleMapsUrl,
          policies: {
            ...defaults.settings.policies,
            ...(parsed.settings?.policies ?? {}),
          },
        };
        for (const legacyKey of ['gstNumber', 'gstPercent', 'deliveryEnabled', 'codEnabled', 'deliveryCharge', 'freeDeliveryThreshold', 'onlinePaymentConfigured']) {
          delete (loadedSettings as unknown as Record<string, unknown>)[legacyKey];
        }
        if (Array.isArray(loadedSettings.faqs)) {
          loadedSettings.faqs = loadedSettings.faqs.map((faq) =>
            faq.id === 'faq-hours' && faq.answer.includes('10:30 A.M. to 9:30 P.M. IST (Asia/Kolkata)')
              ? { ...faq, answer: defaults.settings.faqs.find((f) => f.id === 'faq-hours')?.answer ?? faq.answer }
              : faq
          );
        }
        const demoImageUpgrades: Record<string, { legacy: string; next: string }> = {
          'demo-prod-glass-02': {
            legacy: '/src/assets/images/product_cases_glass_1797425631756.jpg',
            next: '/src/assets/images/accessory_tempered_glass_1797611429426.jpg',
          },
          'demo-prod-cable-04': {
            legacy: '/src/assets/images/product_gan_charger_1797425632545.jpg',
            next: '/src/assets/images/accessory_usb_cables_1797611406137.jpg',
          },
          'demo-prod-watch-07': {
            legacy: '/src/assets/images/product_powerbank_watch_1797425633114.jpg',
            next: '/src/assets/images/accessory_smartwatch_1797611430667.jpg',
          },
        };
        const loadedProducts = Array.isArray(parsed.products)
          ? parsed.products.map((prod) => {
              const upgrade = prod.isDemo ? demoImageUpgrades[prod.id] : undefined;
              if (upgrade && prod.images.length === 1 && prod.images[0] === upgrade.legacy) {
                return { ...prod, images: [upgrade.next] };
              }
              return prod;
            })
          : defaults.products;
        return {
          settings: loadedSettings,
          products: loadedProducts,
          inventoryTransactions: Array.isArray(parsed.inventoryTransactions)
            ? parsed.inventoryTransactions
            : defaults.inventoryTransactions,
          reviews: Array.isArray(parsed.reviews) ? parsed.reviews : [],
          enquiries: Array.isArray(parsed.enquiries) ? parsed.enquiries : [],
          auditLogs: Array.isArray(parsed.auditLogs) ? parsed.auditLogs : [],
          adminCredential:
            parsed.adminCredential &&
            typeof parsed.adminCredential.salt === 'string' &&
            typeof parsed.adminCredential.hash === 'string'
              ? parsed.adminCredential
              : undefined,
        };
      }
    } catch (err) {
      console.error('Failed to load store file, starting with clean defaults:', err);
      // Never overwrite a damaged database silently: keep a copy so it can be inspected or repaired.
      try {
        fs.copyFileSync(this.filePath, `${this.filePath}.corrupt-${Date.now()}.json`);
        console.error('A copy of the unreadable database was saved next to it (*.corrupt-*.json).');
      } catch {
        /* nothing more we can do */
      }
    }
    const fresh = createInitialState();
    this.persist(fresh);
    return fresh;
  }

  private persist(nextState: DatabaseState = this.state): boolean {
    if (!this.filePath) return true;
    try {
      const dir = path.dirname(this.filePath);
      fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
      const tmpPath = `${this.filePath}.tmp`;
      // The file holds customer phone numbers and the admin passcode hash: owner-only permissions.
      fs.writeFileSync(tmpPath, JSON.stringify(nextState, null, 2), { encoding: 'utf-8', mode: 0o600 });
      fs.renameSync(tmpPath, this.filePath);
      return true;
    } catch (err) {
      console.error('Failed to persist store:', err);
      return false;
    }
  }

  private addAuditLog(actor: string, action: string, targetType: string, targetId: string, summary: string) {
    this.state.auditLogs.unshift({
      id: `audit-${crypto.randomUUID().slice(0, 8)}`,
      actor,
      action,
      targetType,
      targetId,
      summary,
      createdAt: new Date().toISOString(),
    });
    if (this.state.auditLogs.length > 500) {
      this.state.auditLogs = this.state.auditLogs.slice(0, 500);
    }
  }

  hasClaimedAdminCredential(): boolean {
    return Boolean(this.state.adminCredential?.salt && this.state.adminCredential?.hash);
  }

  claimAdminCredential(
    passcode: string
  ): { ok: true } | { ok: false; error: string; statusCode: number } {
    if (this.hasClaimedAdminCredential()) {
      return {
        ok: false,
        error: 'Administrator passcode has already been claimed.',
        statusCode: 409,
      };
    }
    const trimmed = passcode.trim();
    if (trimmed.length < 8 || trimmed.length > 128) {
      return {
        ok: false,
        error: 'Administrator passcode must be between 8 and 128 characters.',
        statusCode: 400,
      };
    }
    const salt = crypto.randomBytes(16).toString('hex');
    const hash = crypto.scryptSync(trimmed, salt, 64, SCRYPT_PARAMS).toString('hex');
    this.state.adminCredential = {
      salt,
      hash,
      scrypt: { N: SCRYPT_PARAMS.N, r: SCRYPT_PARAMS.r, p: SCRYPT_PARAMS.p },
      claimedAt: new Date().toISOString(),
    };
    this.addAuditLog('system', 'claim_admin', 'security', 'admin', 'First-run administrator passcode claimed');
    this.persist();
    return { ok: true };
  }

  verifyAdminCredential(passcode: string): boolean {
    const cred = this.state.adminCredential;
    if (!cred?.salt || !cred?.hash) return false;
    // Older records have no stored parameters and were created with Node's defaults.
    const params = cred.scrypt
      ? { N: cred.scrypt.N, r: cred.scrypt.r, p: cred.scrypt.p, maxmem: SCRYPT_PARAMS.maxmem }
      : undefined;
    const derived = crypto.scryptSync(passcode, cred.salt, 64, params);
    const stored = Buffer.from(cred.hash, 'hex');
    if (derived.length !== stored.length) return false;
    return crypto.timingSafeEqual(derived, stored);
  }

  getPublicSettings(): BusinessSettings {
    return this.state.settings;
  }

  updateSettings(patch: Partial<BusinessSettings>, actor = 'admin'): BusinessSettings {
    const sanitizedPatch: Partial<BusinessSettings> = { ...patch };
    if (typeof sanitizedPatch.googleMapsUrl === 'string') {
      sanitizedPatch.googleMapsUrl = sanitizeSafeUrl(sanitizedPatch.googleMapsUrl);
    }
    if (typeof sanitizedPatch.instagramUrl === 'string') {
      sanitizedPatch.instagramUrl = sanitizeSafeUrl(sanitizedPatch.instagramUrl);
    }
    if (typeof sanitizedPatch.facebookUrl === 'string') {
      sanitizedPatch.facebookUrl = sanitizeSafeUrl(sanitizedPatch.facebookUrl);
    }
    if (typeof sanitizedPatch.youtubeUrl === 'string') {
      sanitizedPatch.youtubeUrl = sanitizeSafeUrl(sanitizedPatch.youtubeUrl);
    }
    this.state.settings = {
      ...this.state.settings,
      ...sanitizedPatch,
      policies: {
        ...this.state.settings.policies,
        ...(patch.policies ?? {}),
      },
    };
    this.addAuditLog(actor, 'update_settings', 'settings', 'business', 'Updated website & business settings');
    this.persist();
    return this.state.settings;
  }

  getPublicProducts(): Product[] {
    return this.state.products.filter((p) => !p.archived);
  }

  getAllProducts(): Product[] {
    return this.state.products;
  }

  createProduct(
    input: Omit<Product, 'id' | 'slug' | 'createdAt' | 'updatedAt'>,
    actor = 'admin'
  ): Product {
    const now = new Date().toISOString();
    const id = `prod-${crypto.randomUUID().slice(0, 8)}`;
    const baseSlug = input.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
    const rawImages = Array.isArray(input.images) && input.images.length > 0 ? input.images : [DEFAULT_PRODUCT_IMAGE];
    const cleanImages = rawImages.map((img) => sanitizeProductImageUrl(img));
    const product: Product = {
      ...input,
      id,
      slug: `${baseSlug || 'accessory'}-${id.slice(-4)}`,
      price: Math.max(0, Number(input.price)),
      originalPrice:
        typeof input.originalPrice === 'number' ? Math.max(0, Number(input.originalPrice)) : null,
      stock: Math.max(0, Math.floor(Number(input.stock))),
      lowStockThreshold: Math.max(0, Math.floor(Number(input.lowStockThreshold))),
      images: cleanImages,
      createdAt: now,
      updatedAt: now,
    };
    this.state.products.unshift(product);
    if (product.stock > 0) {
      this.state.inventoryTransactions.unshift({
        id: `tx-${crypto.randomUUID().slice(0, 8)}`,
        productId: product.id,
        productName: product.name,
        delta: product.stock,
        previousStock: 0,
        newStock: product.stock,
        reason: 'manual_adjustment',
        actor,
        createdAt: now,
      });
    }
    this.addAuditLog(actor, 'create_product', 'product', product.id, `Added product ${product.name}`);
    this.persist();
    return product;
  }

  updateProduct(id: string, patch: Partial<Product>, actor = 'admin'): Product | null {
    const index = this.state.products.findIndex((p) => p.id === id);
    if (index === -1) return null;
    const prev = this.state.products[index];
    const now = new Date().toISOString();
    const cleanPatch: Partial<Product> = { ...patch };
    if (Array.isArray(cleanPatch.images) && cleanPatch.images.length > 0) {
      cleanPatch.images = cleanPatch.images.map((img) => sanitizeProductImageUrl(img));
    }
    if (typeof cleanPatch.price === 'number') {
      cleanPatch.price = Math.max(0, cleanPatch.price);
    }
    if (typeof cleanPatch.stock === 'number') {
      cleanPatch.stock = Math.max(0, Math.floor(cleanPatch.stock));
    }
    const updated: Product = {
      ...prev,
      ...cleanPatch,
      id: prev.id,
      createdAt: prev.createdAt,
      updatedAt: now,
    };
    if (typeof updated.stock === 'number' && updated.stock !== prev.stock) {
      this.state.inventoryTransactions.unshift({
        id: `tx-${crypto.randomUUID().slice(0, 8)}`,
        productId: prev.id,
        productName: updated.name,
        delta: updated.stock - prev.stock,
        previousStock: prev.stock,
        newStock: updated.stock,
        reason: 'manual_adjustment',
        actor,
        createdAt: now,
      });
    }
    this.state.products[index] = updated;
    this.addAuditLog(actor, 'update_product', 'product', id, `Updated product ${updated.name}`);
    this.persist();
    return updated;
  }

  archiveProduct(id: string, actor = 'admin'): boolean {
    const prod = this.state.products.find((p) => p.id === id);
    if (!prod) return false;
    prod.archived = true;
    prod.updatedAt = new Date().toISOString();
    this.addAuditLog(actor, 'archive_product', 'product', id, `Archived product ${prod.name}`);
    this.persist();
    return true;
  }

  getApprovedReviews(): CustomerReview[] {
    return this.state.reviews.filter((r) => r.approved);
  }

  getAllReviews(): CustomerReview[] {
    return this.state.reviews;
  }

  submitReview(input: {
    customerName: string;
    deviceOrItem: string;
    rating: number;
    comment: string;
  }): CustomerReview {
    const review: CustomerReview = {
      id: `rev-${crypto.randomUUID().slice(0, 8)}`,
      customerName: input.customerName.trim(),
      deviceOrItem: input.deviceOrItem.trim(),
      rating: input.rating,
      comment: input.comment.trim(),
      approved: false, // Always moderated before public display
      createdAt: new Date().toISOString(),
    };
    this.state.reviews.unshift(review);
    this.persist();
    return review;
  }

  moderateReview(id: string, approved: boolean, actor = 'admin'): CustomerReview | null {
    const rev = this.state.reviews.find((r) => r.id === id);
    if (!rev) return null;
    rev.approved = approved;
    this.addAuditLog(actor, 'moderate_review', 'review', id, `${approved ? 'Approved' : 'Hidden'} review by ${rev.customerName}`);
    this.persist();
    return rev;
  }

  hasRecentDuplicateEnquiry(
    phone: string,
    subject: string,
    message: string,
    windowMs = 60_000,
    now: Date = new Date()
  ): boolean {
    const normalizedPhone = normalizeIndianPhone(phone);
    if (!normalizedPhone) return false;
    const normSubject = subject.trim().toLowerCase();
    const normMessage = message.trim().toLowerCase();
    return this.state.enquiries.some(
      (e) =>
        e.phone === normalizedPhone &&
        e.subject.trim().toLowerCase() === normSubject &&
        e.message.trim().toLowerCase() === normMessage &&
        now.getTime() - new Date(e.createdAt).getTime() < windowMs
    );
  }

  submitEnquiry(input: {
    name: string;
    phone: string;
    email?: string;
    category?: string;
    brand?: string;
    model?: string;
    item?: string;
    subject: string;
    message: string;
  }): { ok: true; enquiry: ContactEnquiry } | { ok: false; error: string; reason: 'invalid' | 'storage' } {
    const normalizedPhone = normalizeIndianPhone(input.phone);
    if (!normalizedPhone) {
      return { ok: false, error: 'Enter a valid 10-digit Indian mobile number.', reason: 'invalid' };
    }
    const enquiry: ContactEnquiry = {
      id: `enq-${crypto.randomUUID().slice(0, 8)}`,
      name: input.name.trim(),
      phone: normalizedPhone,
      email: input.email?.trim() || undefined,
      category: input.category?.trim() || 'General Enquiry',
      brand: input.brand?.trim() || undefined,
      model: input.model?.trim() || undefined,
      item: input.item?.trim() || undefined,
      subject: input.subject.trim(),
      message: input.message.trim(),
      status: 'new',
      createdAt: new Date().toISOString(),
      emailStatus: 'pending',
      emailAttempts: 0,
    };
    this.state.enquiries.unshift(enquiry);
    // Never report success unless the enquiry is really stored.
    if (!this.persist()) {
      this.state.enquiries = this.state.enquiries.filter((e) => e.id !== enquiry.id);
      return { ok: false, error: 'Could not save the enquiry.', reason: 'storage' };
    }
    return { ok: true, enquiry };
  }

  getEnquiryById(id: string): ContactEnquiry | null {
    return this.state.enquiries.find((e) => e.id === id) ?? null;
  }

  /** Enquiries whose owner-notification email is still not delivered (oldest first), for the retry sweep. */
  getEnquiriesNeedingEmail(opts: { maxAttempts: number; maxAgeMs: number; minGapMs: number; now?: Date }): ContactEnquiry[] {
    const now = (opts.now ?? new Date()).getTime();
    return this.state.enquiries
      .filter((e) => {
        if (e.emailStatus !== 'pending' && e.emailStatus !== 'failed') return false;
        if ((e.emailAttempts ?? 0) >= opts.maxAttempts) return false;
        if (now - new Date(e.createdAt).getTime() > opts.maxAgeMs) return false;
        const last = e.emailLastAttemptAt ? new Date(e.emailLastAttemptAt).getTime() : 0;
        return now - last >= opts.minGapMs;
      })
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  }

  recordEnquiryEmailAttempt(
    id: string,
    outcome: { ok: true } | { ok: false; error: string },
    actor = 'system'
  ): ContactEnquiry | null {
    const enq = this.state.enquiries.find((e) => e.id === id);
    if (!enq) return null;
    const nowIso = new Date().toISOString();
    enq.emailAttempts = (enq.emailAttempts ?? 0) + 1;
    enq.emailLastAttemptAt = nowIso;
    if (outcome.ok) {
      enq.emailStatus = 'sent';
      enq.emailSentAt = nowIso;
      enq.emailError = undefined;
    } else {
      enq.emailStatus = 'failed';
      enq.emailError = outcome.error.replace(/\s+/g, ' ').slice(0, 160);
    }
    this.addAuditLog(actor, 'enquiry_email', 'enquiry', id, `Enquiry email ${outcome.ok ? 'sent' : 'failed'} (attempt ${enq.emailAttempts})`);
    this.persist();
    return enq;
  }

  updateEnquiryStatus(id: string, status: ContactEnquiry['status'], actor = 'admin'): ContactEnquiry | null {
    const enq = this.state.enquiries.find((e) => e.id === id);
    if (!enq) return null;
    enq.status = status;
    this.addAuditLog(actor, 'update_enquiry', 'enquiry', id, `Marked enquiry ${id} as ${status}`);
    this.persist();
    return enq;
  }

  getAllEnquiries(): ContactEnquiry[] {
    return this.state.enquiries;
  }

  getInventoryTransactions(): InventoryTransaction[] {
    return this.state.inventoryTransactions;
  }

  getAuditLogs(): AuditLogEntry[] {
    return this.state.auditLogs;
  }

  getDashboardSummary() {
    const activeProducts = this.state.products.filter((p) => !p.archived);
    const lowStockProducts = activeProducts.filter((p) => p.stock <= p.lowStockThreshold);
    const emailsToResend = this.state.enquiries.filter((e) => e.emailStatus === 'pending' || e.emailStatus === 'failed').length;

    return {
      metrics: {
        totalProducts: activeProducts.length,
        lowStockCount: lowStockProducts.length,
        enquiriesCount: this.state.enquiries.length,
        newEnquiriesCount: this.state.enquiries.filter((e) => e.status === 'new').length,
        emailsToResend,
        pendingReviewsCount: this.state.reviews.filter((r) => !r.approved).length,
      },
      lowStockProducts,
      charts: {
        inventoryStatus: [
          {
            status: 'Healthy Stock',
            count: activeProducts.filter((p) => p.stock > p.lowStockThreshold).length,
          },
          {
            status: 'Low Stock',
            count: activeProducts.filter((p) => p.stock > 0 && p.stock <= p.lowStockThreshold).length,
          },
          {
            status: 'Out of Stock',
            count: activeProducts.filter((p) => p.stock === 0).length,
          },
        ],
      },
    };
  }
}
