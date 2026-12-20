export type AccessoryCategory =
  | 'Mobile Back Covers'
  | 'Tempered Glass'
  | 'Screen Protectors'
  | 'Chargers'
  | 'USB Cables'
  | 'Earphones'
  | 'Wireless Earbuds'
  | 'Bluetooth Headphones'
  | 'Power Banks'
  | 'Mobile Holders'
  | 'Smartwatches'
  | 'Memory Cards'
  | 'OTG Adapters'
  | 'Car Chargers'
  | 'Other Accessories';

export interface RepairServiceItem {
  id: string;
  slug: string;
  title: string;
  shortDescription: string;
  details: string;
  typicalDuration: string;
  startingPrice: number | null;
  iconKey:
    | 'screen'
    | 'battery'
    | 'charging'
    | 'water'
    | 'motherboard'
    | 'audio'
    | 'camera'
    | 'software'
    | 'network'
    | 'diagnosis';
}

export interface Product {
  id: string;
  slug: string;
  name: string;
  brand: string;
  category: AccessoryCategory;
  compatibleModels: string[];
  price: number;
  originalPrice?: number | null;
  stock: number;
  lowStockThreshold: number;
  images: string[];
  description: string;
  specs: Record<string, string>;
  variants: string[];
  featured: boolean;
  archived: boolean;
  isDemo: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface InventoryTransaction {
  id: string;
  productId: string;
  productName: string;
  delta: number;
  previousStock: number;
  newStock: number;
  reason: 'manual_adjustment' | 'initial_seed';
  referenceId?: string;
  actor: string;
  createdAt: string;
}

export interface CustomerReview {
  id: string;
  customerName: string;
  deviceOrItem: string;
  rating: number;
  comment: string;
  approved: boolean;
  createdAt: string;
}

export interface ContactEnquiry {
  id: string;
  name: string;
  phone: string;
  email?: string;
  category?: string;
  brand?: string;
  model?: string;
  item?: string;
  subject: string;
  message: string;
  status: 'new' | 'in_review' | 'resolved';
  createdAt: string;
  /** Delivery state of the "new enquiry" email to the shop owner (the enquiry itself is always saved first). */
  emailStatus?: 'pending' | 'sent' | 'failed';
  emailAttempts?: number;
  emailLastAttemptAt?: string;
  emailSentAt?: string;
  /** Short, secret-free reason of the last failed email attempt (admin only). */
  emailError?: string;
}

export interface AuditLogEntry {
  id: string;
  actor: string;
  action: string;
  targetType: string;
  targetId: string;
  summary: string;
  createdAt: string;
}

export interface FAQItem {
  id: string;
  question: string;
  answer: string;
}

export interface OperatingDay {
  day: string;
  open: boolean;
  start: string;
  end: string;
}

export interface PolicyDocument {
  title: string;
  isDraft: boolean;
  lastUpdated: string;
  content: string;
}

export interface BusinessSettings {
  businessName: string;
  tagline: string;
  secondaryTagline: string;
  ownerName: string;
  phone: string;
  whatsappNumber: string;
  email: string;
  address: string;
  city: string;
  googleMapsUrl: string;
  instagramUrl: string;
  facebookUrl: string;
  youtubeUrl: string;
  operatingHours: OperatingDay[];
  supportedBrands: string[];
  heroHeadline: string;
  heroSubtext: string;
  promoBannerEnabled: boolean;
  promoBannerTitle: string;
  promoBannerSubtitle: string;
  promoBannerCta: string;
  warrantyDays: number;
  warrantySummary: string;
  returnSummary: string;
  faqs: FAQItem[];
  policies: {
    privacy: PolicyDocument;
    terms: PolicyDocument;
    warranty: PolicyDocument;
    returns: PolicyDocument;
  };
}
