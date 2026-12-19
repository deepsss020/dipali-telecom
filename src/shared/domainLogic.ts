import { z } from "zod";

export function formatINR(amount: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(amount);
}

export function normalizeIndianPhone(raw: string): string | null {
  const input = raw.trim();

  // Validate format with permitted spaces and internal hyphen.
  const match = input.match(/^(?:(?:\+91|91|0) ?)?([6-9]\d{4})[ -]?(\d{5})$/);

  if (!match) {
    return null;
  }

  // Normalize valid numbers into Indian international format.
  return `+91${match[1]}${match[2]}`;
}

export function validateIndianPhone(raw: string): boolean {
  return normalizeIndianPhone(raw) !== null;
}

export const ENQUIRY_SUCCESS_MESSAGE =
  "Thank you for contacting Dipali Telecom! Your enquiry has been submitted successfully. Our team will contact you shortly.";

/** Shown when the enquiry is safely saved but the email alert to the shop could not be delivered yet. */
export function enquirySavedWithoutEmailMessage(referenceId: string): string {
  return `Your enquiry has been saved (Reference: ${referenceId}), but our email alert to the shop could not be delivered right now. Please call us at +91 7378158386 so we can respond quickly.`;
}

export const ENQUIRY_FAILURE_MESSAGE =
  "We couldn't submit your enquiry at the moment. Please try again or call us at +91 7378158386.";

export function formatTelHref(rawPhone: string): string {
  const cleaned = rawPhone.replace(/[^\d+]/g, "");
  return `tel:${cleaned || "+917378158386"}`;
}

export function formatMailtoHref(rawEmail: string): string {
  const cleaned = rawEmail.trim().replace(/[\r\n\0]/g, "");
  return `mailto:${cleaned}`;
}

export function stripEmailHeaderChars(raw: string | undefined | null): string {
  return (raw ?? "")
    .replace(/[\r\n\0\t]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function formatIstDateTime(date: Date = new Date()): {
  date: string;
  time: string;
} {
  const dateFmt = new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "2-digit",
    month: "long",
    year: "numeric",
  }).format(date);
  const timeFmt = new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: true,
  }).format(date);
  return { date: dateFmt, time: `${timeFmt} IST` };
}

export interface EnquiryEmailPayload {
  subject: string;
  text: string;
  html: string;
  replyTo?: string;
}

export function buildEnquiryEmailPayload(
  enquiry: {
    name: string;
    phone: string;
    email?: string;
    category?: string;
    item?: string;
    brand?: string;
    model?: string;
    subject: string;
    message: string;
    /** Enquiry reference ID (e.g. enq-1a2b3c4d), shown in subject and body when provided. */
    referenceId?: string;
  },
  submittedAt: Date = new Date(),
): EnquiryEmailPayload {
  const cleanName = stripEmailHeaderChars(enquiry.name);
  const cleanPhone = stripEmailHeaderChars(enquiry.phone);
  const cleanEmail = stripEmailHeaderChars(enquiry.email);
  const cleanCategory =
    stripEmailHeaderChars(enquiry.category) || "General Enquiry";
  const cleanItem = stripEmailHeaderChars(enquiry.item);
  const cleanBrand = stripEmailHeaderChars(enquiry.brand);
  const cleanModel = stripEmailHeaderChars(enquiry.model);
  const cleanSubjectLine = stripEmailHeaderChars(enquiry.subject);
  const cleanMessage = enquiry.message.replace(/\0/g, "").trim();
  const { date, time } = formatIstDateTime(submittedAt);

  const cleanRef = stripEmailHeaderChars(enquiry.referenceId);
  const subject = `New Website Enquiry | Dipali Telecom | ${cleanCategory}${cleanRef ? ` | Ref ${cleanRef}` : ""}`;
  const productOrService = cleanItem || cleanSubjectLine || "Not specified";
  const emailDisplay = cleanEmail || "Not provided";
  const brandDisplay = cleanBrand || "Not specified";
  const modelDisplay = cleanModel || "Not specified";

  const text = [
    "NEW CUSTOMER ENQUIRY",
    "",
    "A customer has submitted an enquiry through the Dipali Telecom website.",
    "",
    `Customer Name: ${cleanName}`,
    `Mobile Number: ${cleanPhone}`,
    `Email Address: ${emailDisplay}`,
    `Enquiry Category: ${cleanCategory}`,
    `Product/Service: ${productOrService}`,
    `Smartphone Brand: ${brandDisplay}`,
    `Smartphone Model: ${modelDisplay}`,
    `Customer Message: ${cleanMessage}`,
    ...(cleanRef ? [`Reference ID: ${cleanRef}`] : []),
    `Submission Date: ${date}`,
    `Submission Time: ${time}`,
    "Source: Dipali Telecom Website",
    "",
    "Please contact the customer regarding this enquiry.",
  ].join("\n");

  const row = (label: string, value: string) =>
    `<tr><td style="padding:8px 12px;border:1px solid #E4E4E7;background:#FAF9F6;font-weight:600;color:#18181B;width:190px;vertical-align:top;">${escapeHtml(label)}</td><td style="padding:8px 12px;border:1px solid #E4E4E7;color:#18181B;white-space:pre-line;">${escapeHtml(value)}</td></tr>`;

  const html = [
    '<div style="font-family:Inter,Arial,sans-serif;max-width:640px;margin:0 auto;color:#18181B;">',
    '<div style="background:#18181B;color:#FAF9F6;padding:16px 20px;border-bottom:3px solid #EA580C;">',
    '<h2 style="margin:0;font-size:18px;letter-spacing:0.04em;">NEW CUSTOMER ENQUIRY</h2>',
    '<p style="margin:4px 0 0;font-size:13px;color:#FFEDD5;">Dipali Telecom Website</p>',
    "</div>",
    '<div style="padding:20px;background:#FFFFFF;border:1px solid #E4E4E7;">',
    '<p style="margin:0 0 16px;font-size:14px;">A customer has submitted an enquiry through the Dipali Telecom website.</p>',
    '<table style="width:100%;border-collapse:collapse;font-size:13px;">',
    row("Customer Name", cleanName),
    row("Mobile Number", cleanPhone),
    row("Email Address", emailDisplay),
    row("Enquiry Category", cleanCategory),
    row("Product/Service", productOrService),
    row("Smartphone Brand", brandDisplay),
    row("Smartphone Model", modelDisplay),
    row("Customer Message", cleanMessage),
    ...(cleanRef ? [row("Reference ID", cleanRef)] : []),
    row("Submission Date", date),
    row("Submission Time", time),
    row("Source", "Dipali Telecom Website"),
    "</table>",
    '<p style="margin:16px 0 0;font-size:13px;color:#71717A;">Please contact the customer regarding this enquiry.</p>',
    "</div>",
    "</div>",
  ].join("");

  const validReplyTo =
    cleanEmail && z.string().email().safeParse(cleanEmail).success
      ? cleanEmail
      : undefined;

  return { subject, text, html, replyTo: validReplyTo };
}

export function sanitizeWhatsAppNumber(raw: string): string | null {
  const digits = raw.replace(/\D/g, "");
  if (digits.length < 10 || digits.length > 15) {
    return null;
  }
  if (digits.length === 10) {
    return `91${digits}`;
  }
  return digits;
}

export function buildWhatsAppUrl(
  rawNumber: string,
  message: string,
): string | null {
  const cleaned = sanitizeWhatsAppNumber(rawNumber);
  if (!cleaned) return null;
  return `https://wa.me/${cleaned}?text=${encodeURIComponent(message)}`;
}

export function buildRepairEnquiryMessage(
  brand?: string,
  model?: string,
  issue?: string,
): string {
  if (brand && model && issue) {
    return `Hello Dipali Telecom! I would like to enquire about repairing my ${brand} ${model} (${issue}).`;
  }
  return "Hello Dipali Telecom! I would like to enquire about repairing my mobile phone.";
}

export function buildProductEnquiryMessage(
  productName: string,
  variant?: string,
): string {
  const parts = [
    `Hello Dipali Telecom! I would like to enquire about ${productName}`,
  ];
  if (variant) parts.push(`(${variant})`);
  parts.push("Please share availability details.");
  return parts.join(" ");
}

export function sanitizeSafeUrl(raw: string | undefined | null): string {
  const trimmed = (raw ?? "").trim();
  if (!trimmed) return "";
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === "http:" || parsed.protocol === "https:") {
      return parsed.toString();
    }
    return "";
  } catch {
    return "";
  }
}

export const DEFAULT_PRODUCT_IMAGE =
  "/src/assets/images/product_cases_glass_1797425631756.jpg";

export function sanitizeProductImageUrl(
  raw: string | undefined | null,
): string {
  const trimmed = (raw ?? "").trim();
  if (!trimmed) return DEFAULT_PRODUCT_IMAGE;
  if (
    trimmed.startsWith("/src/assets/") ||
    trimmed.startsWith("/images/") ||
    trimmed.startsWith("/assets/")
  ) {
    return trimmed.includes("..") ? DEFAULT_PRODUCT_IMAGE : trimmed;
  }
  const safeExternal = sanitizeSafeUrl(trimmed);
  return safeExternal || DEFAULT_PRODUCT_IMAGE;
}

export const ACCESSORY_CATEGORY_VALUES = [
  "Mobile Back Covers",
  "Tempered Glass",
  "Screen Protectors",
  "Chargers",
  "USB Cables",
  "Earphones",
  "Wireless Earbuds",
  "Bluetooth Headphones",
  "Power Banks",
  "Mobile Holders",
  "Smartwatches",
  "Memory Cards",
  "OTG Adapters",
  "Car Chargers",
  "Other Accessories",
] as const;

export const contactEnquirySchema = z.object({
  name: z.string().trim().min(2, "Name is required").max(80),
  phone: z
    .string()
    .trim()
    .refine(validateIndianPhone, "Enter a valid 10-digit Indian mobile number"),
  email: z
    .string()
    .trim()
    .email("Invalid email address")
    .max(120)
    .optional()
    .or(z.literal("")),
  category: z.string().trim().max(80).optional().or(z.literal("")),
  brand: z.string().trim().max(60).optional().or(z.literal("")),
  model: z.string().trim().max(80).optional().or(z.literal("")),
  item: z.string().trim().max(140).optional().or(z.literal("")),
  subject: z.string().trim().min(3, "Subject is required").max(120),
  message: z
    .string()
    .trim()
    .min(10, "Please enter at least 10 characters")
    .max(1000),
});

export const reviewSubmissionSchema = z.object({
  customerName: z.string().trim().min(2, "Name is required").max(60),
  deviceOrItem: z
    .string()
    .trim()
    .min(2, "Device or product name is required")
    .max(80),
  rating: z.number().int().min(1).max(5),
  comment: z
    .string()
    .trim()
    .min(10, "Please share a brief genuine review")
    .max(500),
});

export const adminPasscodeSchema = z.object({
  passcode: z
    .string()
    .trim()
    .min(8, "Administrator passcode must be at least 8 characters.")
    .max(128, "Administrator passcode must be 128 characters or fewer."),
});

export const adminProductCreateSchema = z.object({
  name: z.string().trim().min(2, "Product name is required").max(140),
  brand: z.string().trim().min(1).max(60).default("Dipali Select"),
  category: z.enum(ACCESSORY_CATEGORY_VALUES).default("Other Accessories"),
  compatibleModels: z
    .array(z.string().trim().min(1).max(80))
    .min(1)
    .max(25)
    .default(["Universal"]),
  price: z.number().finite().min(0, "Price cannot be negative").max(500000),
  originalPrice: z.number().finite().min(0).max(500000).nullable().optional(),
  stock: z
    .number()
    .int()
    .min(0, "Stock cannot be negative")
    .max(100000)
    .default(0),
  lowStockThreshold: z.number().int().min(0).max(10000).default(5),
  images: z.array(z.string().trim().max(500)).max(8).optional(),
  description: z.string().trim().max(2000).default(""),
  specs: z
    .record(z.string().trim().max(80), z.string().trim().max(200))
    .default({}),
  variants: z
    .array(z.string().trim().min(1).max(60))
    .min(1)
    .max(15)
    .default(["Standard"]),
  featured: z.boolean().default(false),
  isDemo: z.boolean().default(false),
});

export const adminProductUpdateSchema = adminProductCreateSchema
  .extend({
    archived: z.boolean(),
  })
  .partial();

export const adminEnquiryUpdateSchema = z
  .object({
    status: z.enum(["new", "in_review", "resolved"]),
  })
  .strict();

export const adminReviewUpdateSchema = z
  .object({
    approved: z.boolean(),
  })
  .strict();

const optionalSafeUrlSchema = z
  .string()
  .trim()
  .max(400)
  .refine(
    (val) => val === "" || sanitizeSafeUrl(val) !== "",
    "URL must start with http:// or https://",
  );

export const adminSettingsUpdateSchema = z
  .object({
    businessName: z.string().trim().min(2).max(80),
    tagline: z.string().trim().min(2).max(120),
    secondaryTagline: z.string().trim().max(120),
    ownerName: z.string().trim().max(80),
    phone: z.string().trim().max(30),
    whatsappNumber: z.string().trim().max(25),
    email: z.string().trim().email("Invalid email address").or(z.literal("")),
    address: z.string().trim().max(300),
    city: z.string().trim().max(80),
    googleMapsUrl: optionalSafeUrlSchema,
    instagramUrl: optionalSafeUrlSchema,
    facebookUrl: optionalSafeUrlSchema,
    youtubeUrl: optionalSafeUrlSchema,
    heroHeadline: z.string().trim().min(2).max(140),
    heroSubtext: z.string().trim().max(400),
    promoBannerEnabled: z.boolean(),
    promoBannerTitle: z.string().trim().max(160),
    promoBannerSubtitle: z.string().trim().max(260),
    promoBannerCta: z.string().trim().max(60),
    warrantyDays: z.number().int().min(0).max(730),
    warrantySummary: z.string().trim().max(500),
    returnSummary: z.string().trim().max(500),
    supportedBrands: z.array(z.string().trim().min(1).max(40)).max(30),
    operatingHours: z
      .array(
        z.object({
          day: z.string().trim().max(20),
          open: z.boolean(),
          start: z.string().regex(/^\d{2}:\d{2}$/),
          end: z.string().regex(/^\d{2}:\d{2}$/),
        }),
      )
      .max(7),
  })
  .partial();
