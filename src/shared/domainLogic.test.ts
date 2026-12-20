import test from "node:test";
import assert from "node:assert/strict";
import {
  adminPasscodeSchema,
  adminProductCreateSchema,
  adminSettingsUpdateSchema,
  buildEnquiryEmailPayload,
  buildProductEnquiryMessage,
  buildWhatsAppUrl,
  contactEnquirySchema,
  DEFAULT_PRODUCT_IMAGE,
  escapeHtml,
  formatMailtoHref,
  formatTelHref,
  normalizeIndianPhone,
  sanitizeProductImageUrl,
  sanitizeSafeUrl,
  stripEmailHeaderChars,
  validateIndianPhone,
} from "./domainLogic";
import { DEFAULT_BUSINESS_SETTINGS } from "./catalogData";

test("validates and normalizes Indian mobile numbers", () => {
  assert.equal(validateIndianPhone("9876543210"), true);
  assert.equal(validateIndianPhone("+91 98765-43210"), true);
  assert.equal(validateIndianPhone("09876543210"), true);
  assert.equal(normalizeIndianPhone("9876543210"), "+919876543210");
  assert.equal(validateIndianPhone("1234567890"), false);
  assert.equal(validateIndianPhone("98765"), false);
});
test("rejects malformed Indian mobile numbers", () => {
  assert.equal(validateIndianPhone("-9876543210"), false);
  assert.equal(validateIndianPhone("98765.43210"), false);
  assert.equal(validateIndianPhone("98765abc10"), false);
  assert.equal(validateIndianPhone("98765@3210"), false);
  assert.equal(validateIndianPhone("0000000000"), false);
  assert.equal(validateIndianPhone("987654321"), false);
  assert.equal(validateIndianPhone("98765432101"), false);
  assert.equal(validateIndianPhone("98765--43210"), false);
  assert.equal(validateIndianPhone("9876543210-"), false);
  assert.equal(validateIndianPhone(""), false);
  assert.equal(validateIndianPhone("   "), false);

  assert.equal(normalizeIndianPhone("-9876543210"), null);
  assert.equal(normalizeIndianPhone("98765.43210"), null);
});

test("accepts and normalizes supported mobile formats", () => {
  assert.equal(normalizeIndianPhone("9876543210"), "+919876543210");
  assert.equal(normalizeIndianPhone("+919876543210"), "+919876543210");
  assert.equal(normalizeIndianPhone("+91 98765-43210"), "+919876543210");
  assert.equal(normalizeIndianPhone("98765 43210"), "+919876543210");
  assert.equal(normalizeIndianPhone("98765-43210"), "+919876543210");
  assert.equal(normalizeIndianPhone("09876543210"), "+919876543210");
  assert.equal(normalizeIndianPhone("919876543210"), "+919876543210");
});

test("verifies Dipali Telecom contact defaults and Monday-Sunday 10:30-21:30 operating hours", () => {
  assert.equal(DEFAULT_BUSINESS_SETTINGS.phone, "+91 7378158386");
  assert.equal(DEFAULT_BUSINESS_SETTINGS.email, "dipalivarjani@gmail.com");
  assert.equal(
    DEFAULT_BUSINESS_SETTINGS.address,
    "66/104, Dipali Telecom, Sheopur Road, Near Delonix School",
  );
  assert.equal(DEFAULT_BUSINESS_SETTINGS.city, "");
  assert.ok(
    DEFAULT_BUSINESS_SETTINGS.googleMapsUrl.startsWith(
      "https://www.google.com/maps/search/?api=1&query=",
    ),
  );
  assert.equal(DEFAULT_BUSINESS_SETTINGS.whatsappNumber, "");
  assert.equal(DEFAULT_BUSINESS_SETTINGS.operatingHours.length, 7);
  for (const day of DEFAULT_BUSINESS_SETTINGS.operatingHours) {
    assert.equal(day.open, true);
    assert.equal(day.start, "10:30");
    assert.equal(day.end, "21:30");
  }
});

test("validates contact enquiry schema with optional category, brand, manual model, and item", () => {
  const validWithOther = contactEnquirySchema.safeParse({
    name: "Aarav Sharma",
    phone: "9876543210",
    email: "aarav@example.com",
    category: "Mobile Repair Enquiry",
    brand: "Lava",
    model: "Agni 3 5G",
    item: "Screen Replacement",
    subject: "Screen replacement enquiry",
    message: "Display cracked after drop, please advise when I can visit.",
  });
  assert.equal(validWithOther.success, true);

  const invalidPhone = contactEnquirySchema.safeParse({
    name: "Aarav Sharma",
    phone: "12345",
    subject: "Repair enquiry",
    message: "Need screen repair details.",
  });
  assert.equal(invalidPhone.success, false);
  assert.equal(
    invalidPhone.error.issues[0]?.message,
    "Enter a valid 10-digit Indian mobile number",
  );
});

test("builds safe enquiry email payload with exact subject/template, IST time, replyTo, and sanitization", () => {
  assert.equal(formatTelHref("+91 7378158386"), "tel:+917378158386");
  assert.equal(
    formatMailtoHref(" dipalivarjani@gmail.com\r\n"),
    "mailto:dipalivarjani@gmail.com",
  );
  assert.equal(
    stripEmailHeaderChars("Test\r\nBcc: evil@example.com"),
    "Test Bcc: evil@example.com",
  );
  assert.equal(
    escapeHtml('<script>alert("x")</script>'),
    "&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt;",
  );

  const fixedDate = new Date("2026-12-18T06:00:00Z"); // 11:30:00 AM IST
  const payload = buildEnquiryEmailPayload(
    {
      name: "Priya\r\nVerma",
      phone: "+919876543210",
      email: "priya@example.com",
      category: "Product Enquiry\r\nBcc: bad@example.com",
      item: "VoltCore 35W Charger",
      brand: "Apple",
      model: "iPhone 15",
      subject: "Charger availability",
      message: "Is <script>alert(1)</script> in stock?",
    },
    fixedDate,
  );

  assert.equal(
    payload.subject,
    "New Website Enquiry | Dipali Telecom | Product Enquiry Bcc: bad@example.com",
  );
  assert.ok(!payload.subject.includes("\r") && !payload.subject.includes("\n"));
  assert.equal(payload.replyTo, "priya@example.com");
  assert.ok(payload.text.includes("NEW CUSTOMER ENQUIRY"));
  assert.ok(payload.text.includes("Customer Name: Priya Verma"));
  assert.ok(payload.text.includes("Mobile Number: +919876543210"));
  assert.ok(payload.text.includes("Email Address: priya@example.com"));
  assert.ok(payload.text.includes("Product/Service: VoltCore 35W Charger"));
  assert.ok(payload.text.includes("Smartphone Brand: Apple"));
  assert.ok(payload.text.includes("Smartphone Model: iPhone 15"));
  assert.ok(payload.text.includes("IST"));
  assert.ok(payload.text.includes("Source: Dipali Telecom Website"));
  assert.ok(!payload.html.includes("<script>"));
  assert.ok(payload.html.includes("&lt;script&gt;alert(1)&lt;/script&gt;"));

  const noEmailPayload = buildEnquiryEmailPayload({
    name: "Rohan",
    phone: "+919876543210",
    email: "",
    subject: "Battery check",
    message: "Need a quick battery check today.",
  });
  assert.equal(noEmailPayload.replyTo, undefined);
  assert.ok(noEmailPayload.text.includes("Email Address: Not provided"));
});

test("builds product enquiry messages without prices and checks WhatsApp URL guard", () => {
  const prodMsg = buildProductEnquiryMessage(
    "VoltCore 35W Compact GaN USB-C Charger",
    "White",
  );
  assert.ok(prodMsg.includes("VoltCore 35W Compact GaN USB-C Charger"));
  assert.ok(!prodMsg.includes("₹"));

  const url = buildWhatsAppUrl("9876543210", prodMsg);
  assert.ok(url?.startsWith("https://wa.me/919876543210?text="));
  assert.equal(buildWhatsAppUrl("", "Hello"), null);
});

test("sanitizes external URLs and product images", () => {
  assert.equal(
    sanitizeSafeUrl("https://maps.google.com/?q=test"),
    "https://maps.google.com/?q=test",
  );
  assert.equal(sanitizeSafeUrl("javascript:alert(1)"), "");
  assert.equal(sanitizeSafeUrl("data:text/html,<script>alert(1)</script>"), "");
  assert.equal(sanitizeSafeUrl("not-a-url"), "");

  assert.equal(
    sanitizeProductImageUrl(
      "/src/assets/images/product_gan_charger_1797425632545.jpg",
    ),
    "/src/assets/images/product_gan_charger_1797425632545.jpg",
  );
  assert.equal(
    sanitizeProductImageUrl("/src/assets/../../etc/passwd"),
    DEFAULT_PRODUCT_IMAGE,
  );
  assert.equal(
    sanitizeProductImageUrl("javascript:alert(1)"),
    DEFAULT_PRODUCT_IMAGE,
  );
});

test("enforces strict admin Zod schemas", () => {
  assert.equal(
    adminPasscodeSchema.safeParse({ passcode: "short" }).success,
    false,
  );
  assert.equal(
    adminPasscodeSchema.safeParse({ passcode: "StrongPass#2026" }).success,
    true,
  );

  assert.equal(
    adminProductCreateSchema.safeParse({
      name: "Test Case",
      price: -10,
      stock: 5,
    }).success,
    false,
  );
  assert.equal(
    adminSettingsUpdateSchema.safeParse({
      googleMapsUrl: "javascript:alert(1)",
    }).success,
    false,
  );
});
