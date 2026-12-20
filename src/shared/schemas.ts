import { z } from "zod";
import {
  ACCESSORY_CATEGORY_VALUES,
  sanitizeSafeUrl,
  validateIndianPhone,
} from "./domainHelpers";

// The browser runs under a strict Content-Security-Policy without 'unsafe-eval'. Zod's optional JIT compiler probes
// `new Function()`, which is blocked there and shows up as a console/DevTools issue. Plain (non-JIT) mode is
// identical in behaviour and fast enough for form validation.
if (typeof window !== "undefined") {
  z.config({ jitless: true });
}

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
