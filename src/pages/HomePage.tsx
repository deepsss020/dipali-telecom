import React, { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  ChevronDown,
  MessageCircle,
  Phone,
  ShieldCheck,
  Smartphone,
  Star,
} from "lucide-react";
import { useStore } from "../context/StoreContext";
import {
  buildRepairEnquiryMessage,
  buildWhatsAppUrl,
  formatTelHref,
} from "../shared/domainHelpers";
import { ProductCard } from "../components/ProductCard";
import { ResilientImage } from "../components/ResilientImage";
import { Reveal } from "../components/Reveal";
import { ServiceGlyph } from "../components/ServiceGlyph";
import { GoogleReviewsCta } from "../components/GoogleReviewsCta";
export function HomePage() {
  const { settings, services, products, reviews, notify } = useStore();
  const [openFaqId, setOpenFaqId] = useState<string | null>(
    settings.faqs[0]?.id ?? null,
  );
  const [reviewFormOpen, setReviewFormOpen] = useState(false);
  const [reviewData, setReviewData] = useState({
    customerName: "",
    deviceOrItem: "",
    rating: 5,
    comment: "",
  });
  const [submittingReview, setSubmittingReview] = useState(false);
  const heroParallaxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (
      prefersReduced ||
      typeof window === "undefined" ||
      window.innerWidth < 1024
    )
      return;

    let rafId = 0;
    const onScroll = () => {
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(() => {
        const node = heroParallaxRef.current;
        if (!node) return;
        const y = Math.min(window.scrollY, 520);
        node.style.transform = `translate3d(0, ${(y * 0.035).toFixed(1)}px, 0)`;
      });
    };

    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("scroll", onScroll);
    };
  }, []);

  const displayPhone = settings.phone || "+91 7378158386";
  const telHref = formatTelHref(displayPhone);

  const featuredProducts = useMemo(
    () => products.filter((p) => p.featured).slice(0, 6),
    [products],
  );

  const whatsappUrl = useMemo(
    () =>
      buildWhatsAppUrl(settings.whatsappNumber, buildRepairEnquiryMessage()),
    [settings.whatsappNumber],
  );

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    // Validation library is only downloaded when a visitor actually submits a review.
    const { reviewSubmissionSchema } = await import("../shared/schemas");
    const parsed = reviewSubmissionSchema.safeParse(reviewData);
    if (!parsed.success) {
      notify(
        parsed.error.issues[0]?.message || "Please complete your review.",
        "error",
      );
      return;
    }
    setSubmittingReview(true);
    try {
      const res = await fetch("/api/reviews", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsed.data),
      });
      const data = await res.json();
      if (!res.ok) {
        notify(data.error || "Could not submit review.", "error");
      } else {
        notify(data.message || "Review submitted for approval.", "success");
        setReviewData({
          customerName: "",
          deviceOrItem: "",
          rating: 5,
          comment: "",
        });
        setReviewFormOpen(false);
      }
    } catch {
      notify("Network error submitting review.", "error");
    } finally {
      setSubmittingReview(false);
    }
  };

  return (
    <div>
      {/* 1. Split-Layout Hero Section */}
      <section className="border-b border-line bg-ivory">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 lg:py-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-center">
              <p className="dt-hero-eyebrow text-xs font-semibold tracking-[0.14em] text-muted mb-4">
                SMART SOLUTIONS FOR SMART DEVICES
              </p>
              <h1 className="font-display text-4xl sm:text-5xl lg:text-[54px] font-extrabold tracking-tight text-graphite leading-[1.08] mb-5 text-balance">
                <span className="dt-hero-line-mask">
                  <span className="dt-hero-line">Your Phone.</span>
                </span>
                <span className="dt-hero-line-mask">
                  <span className="dt-hero-line-2">
                    Our{" "}
                    <span className="dt-hero-accent-word text-brand-hover">
                      Expertise.
                    </span>
                  </span>
                </span>
              </h1>
              <p className="dt-hero-desc text-base sm:text-lg text-muted leading-relaxed max-w-xl mb-8">
                {settings.heroSubtext}
              </p>

              <div className="flex flex-wrap items-center gap-3">
                <Link
                  to="/contact"
                  className="dt-hero-cta-1 dt-btn-lift group px-6 py-3.5 bg-brand-hover hover:bg-[#9A3412] text-white text-sm font-semibold inline-flex items-center gap-2 whitespace-nowrap"
                >
                  Contact Us
                  <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1" />
                </Link>
                <Link
                  to="/shop"
                  className="dt-hero-cta-2 dt-btn-lift px-6 py-3.5 bg-white border border-graphite text-graphite hover:bg-graphite hover:text-white text-sm font-semibold whitespace-nowrap"
                >
                  Explore Accessories
                </Link>
                {whatsappUrl && (
                  <a
                    href={whatsappUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="dt-hero-cta-2 dt-btn-lift px-5 py-3.5 bg-whatsapp/15 border border-whatsapp text-graphite hover:bg-whatsapp text-sm font-semibold inline-flex items-center gap-2 whitespace-nowrap"
                  >
                    <MessageCircle className="w-4 h-4" />
                    Chat on WhatsApp
                  </a>
                )}
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="dt-hero-frame h-full min-h-[280px] lg:min-h-[420px] bg-white border border-line p-3 overflow-hidden">
                <div
                  ref={heroParallaxRef}
                  className="w-full h-full overflow-hidden"
                >
                  <ResilientImage
                    src="/src/assets/images/hero_smartphone_repair_1797425631307.jpg"
                    alt="Precision smartphone repair bench at Dipali Telecom with matte graphite hardware and burnt orange precision drivers"
                    loading="eager"
                    fetchPriority="high"
                    sizes="(min-width: 1024px) 560px, calc(100vw - 56px)"
                    className="dt-hero-img w-full h-full object-cover"
                  />
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Horizontal Trust Strip */}
      <section className="bg-white border-b border-line">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-5">
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4 text-sm">
            {[
              { label: "Expert Mobile Repair", sub: "Multi-brand bench care" },
              {
                label: "Quality Accessories",
                sub: "Tested everyday essentials",
              },
              {
                label: "Multi-Brand Support",
                sub: "Support for multiple brands",
              },
              {
                label: "Customer Support",
                sub: "Professional customer assistance",
              },
              { label: "Same-Day Options", sub: "Subject to part stock" },
              {
                label: "In-Shop Inspection",
                sub: "Honest bench diagnostics",
              },
            ].map((item) => (
              <div
                key={item.label}
                className="border-r last:border-r-0 border-line pr-3"
              >
                <p className="font-display font-bold text-graphite text-sm">
                  {item.label}
                </p>
                <p className="text-xs text-muted mt-0.5">{item.sub}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
      {/* 2b. Google Reviews call-to-action (links to Google; nothing is stored here) */}
      <GoogleReviewsCta />

      {/* 3. Repair Services Section */}
      <section className="py-16 lg:py-20 border-b border-line">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <Reveal className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-10">
            <div>
              <p className="text-xs font-semibold tracking-[0.12em] text-brand-hover mb-2">
                REPAIR SERVICES
              </p>
              <h2 className="font-display text-3xl sm:text-4xl font-extrabold text-graphite tracking-tight">
                Give Your Phone a Second Life.
              </h2>
            </div>
            <Link
              to="/repair"
              className="group py-2.5 -my-2.5 text-sm font-semibold text-graphite hover:text-brand-hover inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
            >
              View All Services{" "}
              <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1" />
            </Link>
          </Reveal>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4">
            {services.map((service, idx) => (
              <Reveal
                key={service.id}
                delay={Math.min(idx * 55, 360)}
                className="h-full"
              >
                <article className="group dt-accent-rule h-full bg-white border border-line p-5 flex flex-col justify-between hover:border-brand/60 transition-all duration-300 hover:-translate-y-1 hover:shadow-md">
                  <div>
                    <div className="w-10 h-10 bg-peach text-brand flex items-center justify-center mb-4 transition-transform duration-250 group-hover:scale-105">
                      <ServiceGlyph
                        iconKey={service.iconKey}
                        className="w-5 h-5"
                      />
                    </div>
                    <h3 className="font-display text-base font-bold text-graphite mb-2">
                      {service.title}
                    </h3>
                    <p className="text-xs text-muted leading-relaxed mb-4">
                      {service.shortDescription}
                    </p>
                  </div>

                  <div className="pt-3 border-t border-[#F4F3EF] space-y-3">
                    <div className="text-xs text-muted">
                      <span>{service.typicalDuration}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Link
                        to={`/contact?category=${encodeURIComponent("Mobile Repair Enquiry")}&item=${encodeURIComponent(service.title)}&subject=${encodeURIComponent(`${service.title} Enquiry`)}`}
                        className="group/btn flex-1 py-2 px-3 bg-graphite hover:bg-brand-hover text-white text-xs font-semibold text-center transition-colors inline-flex items-center justify-center gap-1 whitespace-nowrap"
                      >
                        Enquire Now
                        <ArrowRight className="w-3 h-3 transition-transform duration-200 group-hover/btn:translate-x-0.5" />
                      </Link>
                      <a
                        href={telHref}
                        className="py-2 px-2.5 border border-line hover:border-graphite text-graphite text-xs font-medium whitespace-nowrap transition-colors"
                      >
                        Call Now
                      </a>
                    </div>
                  </div>
                </article>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* 4. Supported Mobile Brands */}
      <section className="py-12 bg-white border-b border-line">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <Reveal className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
            <div>
              <h2 className="font-display text-xl font-bold text-graphite">
                Supported Smartphone Brands
              </h2>
              <p className="text-xs text-muted mt-1">
                Independent multi-brand repair support. We are not an official
                brand-authorized service center unless explicitly stated.
              </p>
            </div>
            <Link
              to="/contact?brand=Other"
              className="text-xs font-semibold text-brand-hover hover:underline whitespace-nowrap"
            >
              Don't see your model? Enter it manually →
            </Link>
          </Reveal>
          <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-3">
            {settings.supportedBrands.map((brand, idx) => (
              <Reveal key={brand} delay={Math.min(idx * 40, 280)}>
                <Link
                  to={`/contact?brand=${encodeURIComponent(brand)}`}
                  className="block px-4 py-3 bg-ivory border border-line hover:border-brand hover:bg-white text-center font-display text-sm font-bold text-graphite transition-all duration-200 hover:scale-[1.02]"
                >
                  {brand}
                </Link>
              </Reveal>
            ))}
            <Reveal delay={300}>
              <Link
                to="/contact?brand=Other"
                className="group px-4 py-3 bg-ivory border border-line hover:border-brand hover:bg-white text-center font-display text-sm font-bold text-graphite transition-all duration-200 hover:scale-[1.02] flex items-center justify-center gap-1.5"
              >
                <Smartphone className="w-4 h-4 text-brand transition-transform duration-200 group-hover:-rotate-6" />
                Other
              </Link>
            </Reveal>
          </div>
        </div>
      </section>

      {/* 6. Featured Products Grid */}
      <section className="py-16 lg:py-20 bg-white border-b border-line">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <Reveal className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
            <div>
              <h2 className="font-display text-3xl font-extrabold text-graphite tracking-tight">
                Featured Accessories
              </h2>
              <p className="text-sm text-muted mt-1">
                Browse curated mobile covers, fast chargers, wireless earbuds,
                and everyday essentials.
              </p>
            </div>
            <Link
              to="/shop"
              className="dt-btn-lift px-5 py-2.5 bg-graphite text-white text-sm font-medium hover:bg-brand-hover whitespace-nowrap self-start"
            >
              Shop Full Catalog
            </Link>
          </Reveal>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {featuredProducts.map((product, idx) => (
              <Reveal key={product.id} delay={Math.min(idx * 70, 350)}>
                <ProductCard product={product} />
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* 7. How Repair Works + Why Choose Dipali Telecom */}
      <section className="py-16 lg:py-20 border-b border-line">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <Reveal className="mb-12">
            <h2 className="font-display text-3xl font-extrabold text-graphite tracking-tight mb-3">
              How Repair Works
            </h2>
            <p className="text-sm text-muted max-w-2xl">
              Four simple steps from first enquiry to physical bench inspection
              and device handover.
            </p>
          </Reveal>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 mb-14">
            {[
              {
                step: "01",
                title: "Tell us your device",
                desc: "Share your smartphone brand and model, or enter any other brand manually.",
              },
              {
                step: "02",
                title: "Call or enquire",
                desc: "Reach Dipali Telecom by phone or send your device symptoms on our Contact Us page.",
              },
              {
                step: "03",
                title: "Shop diagnosis & confirmation",
                desc: "Bring your phone to the store for physical inspection before any repair work starts.",
              },
              {
                step: "04",
                title: "Collect repaired device",
                desc: "Receive complete quality verification and collect your device directly at the counter.",
              },
            ].map((item, idx) => (
              <Reveal key={item.step} delay={idx * 75} className="h-full">
                <div className="dt-accent-rule h-full bg-white border border-line p-6 transition-shadow duration-300 hover:shadow-sm">
                  <span className="font-mono text-xs font-semibold text-brand-hover block mb-3">
                    STEP {item.step}
                  </span>
                  <h3 className="font-display text-lg font-bold text-graphite mb-2">
                    {item.title}
                  </h3>
                  <p className="text-sm text-muted leading-relaxed">
                    {item.desc}
                  </p>
                </div>
              </Reveal>
            ))}
          </div>

          {/* Why Choose Dipali Telecom */}
          <Reveal className="bg-peach border border-line p-8 sm:p-10">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
              <div className="lg:col-span-5">
                <h3 className="font-display text-2xl sm:text-3xl font-extrabold text-graphite mb-3">
                  Why Choose Dipali Telecom?
                </h3>
                <p className="text-sm text-graphite-soft leading-relaxed">
                  Built around straightforward communication, physical bench
                  inspection before repair work, and quality mobile accessories
                  in one shop.
                </p>
              </div>
              <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4">
                {[
                  {
                    title: "Customer Approval First",
                    text: "Every smartphone undergoes physical inspection and confirmation before work proceeds.",
                  },
                  {
                    title: "Multi-Brand Expertise",
                    text: "Independent servicing support across Apple, Samsung, OnePlus, Xiaomi, and more.",
                  },
                  {
                    title: "Privacy Respect",
                    text: "We never request banking details, UPI PINs, or lock passwords online.",
                  },
                  {
                    title: "In-Store Compatibility Help",
                    text: "Verify cases, tempered glass, and fast chargers with your exact phone at the counter.",
                  },
                ].map((point) => (
                  <div
                    key={point.title}
                    className="bg-white p-4 border border-line"
                  >
                    <h4 className="font-display text-sm font-bold text-graphite mb-1">
                      {point.title}
                    </h4>
                    <p className="text-xs text-muted leading-relaxed">
                      {point.text}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </Reveal>
        </div>
      </section>

      {/* 8. Configurable Promotional Banner */}
      {settings.promoBannerEnabled && (
        <section className="bg-graphite text-white border-b border-graphite-soft">
          <Reveal className="max-w-7xl mx-auto px-4 sm:px-6 py-12 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
            <div>
              <p className="text-xs font-semibold tracking-[0.12em] text-brand-hover mb-2">
                {settings.secondaryTagline.toUpperCase()}
              </p>
              <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-white mb-2">
                {settings.promoBannerTitle}
              </h2>
              <p className="text-sm text-[#A1A1AA] max-w-2xl">
                {settings.promoBannerSubtitle}
              </p>
            </div>
            <Link
              to="/contact"
              className="dt-btn-lift px-6 py-3.5 bg-brand-hover hover:bg-[#9A3412] text-white text-sm font-semibold whitespace-nowrap shrink-0"
            >
              {settings.promoBannerCta || "Contact Us"}
            </Link>
          </Reveal>
        </section>
      )}

      {/* 9. Genuine Customer Reviews (Empty state until real moderated reviews exist) */}
      <section className="py-16 lg:py-20 bg-white border-b border-line">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
            <div>
              <h2 className="font-display text-3xl font-extrabold text-graphite tracking-tight">
                Customer Feedback
              </h2>
              <p className="text-sm text-muted mt-1">
                Verified customer experiences moderated by Dipali Telecom before
                publishing.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setReviewFormOpen((v) => !v)}
              className="px-4 py-2.5 border border-graphite text-sm font-semibold text-graphite hover:bg-graphite hover:text-white transition-colors self-start"
            >
              {reviewFormOpen ? "Cancel Feedback" : "Share Your Experience"}
            </button>
          </div>

          {reviewFormOpen && (
            <form
              onSubmit={handleReviewSubmit}
              className="mb-8 p-6 bg-ivory border border-line grid grid-cols-1 sm:grid-cols-2 gap-4"
            >
              <div>
                <label className="block text-xs font-semibold text-graphite mb-1">
                  Your Name *
                </label>
                <input
                  type="text"
                  required
                  value={reviewData.customerName}
                  onChange={(e) =>
                    setReviewData({
                      ...reviewData,
                      customerName: e.target.value,
                    })
                  }
                  className="w-full px-3 py-2 bg-white border border-line text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-graphite mb-1">
                  Device Repaired or Product Bought *
                </label>
                <input
                  type="text"
                  required
                  value={reviewData.deviceOrItem}
                  onChange={(e) =>
                    setReviewData({
                      ...reviewData,
                      deviceOrItem: e.target.value,
                    })
                  }
                  placeholder="e.g. iPhone 14 Screen / GaN Charger"
                  className="w-full px-3 py-2 bg-white border border-line text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-graphite mb-1">
                  Rating
                </label>
                <select
                  value={reviewData.rating}
                  onChange={(e) =>
                    setReviewData({
                      ...reviewData,
                      rating: Number(e.target.value),
                    })
                  }
                  className="w-full px-3 py-2 bg-white border border-line text-sm"
                >
                  {[5, 4, 3, 2, 1].map((n) => (
                    <option key={n} value={n}>
                      {n} Star{n > 1 ? "s" : ""}
                    </option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-graphite mb-1">
                  Your Review *
                </label>
                <textarea
                  rows={3}
                  required
                  value={reviewData.comment}
                  onChange={(e) =>
                    setReviewData({ ...reviewData, comment: e.target.value })
                  }
                  className="w-full px-3 py-2 bg-white border border-line text-sm"
                />
              </div>
              <div className="sm:col-span-2">
                <button
                  type="submit"
                  disabled={submittingReview}
                  className="px-5 py-2.5 bg-brand-hover hover:bg-[#9A3412] text-white text-sm font-semibold"
                >
                  {submittingReview
                    ? "Submitting…"
                    : "Submit Review for Moderation"}
                </button>
              </div>
            </form>
          )}

          {reviews.length === 0 ? (
            <div className="border border-line bg-ivory p-8 text-center">
              <ShieldCheck
                className="w-8 h-8 text-brand mx-auto mb-2"
                strokeWidth={1.5}
              />
              <p className="font-display font-bold text-graphite mb-1">
                No published customer reviews yet
              </p>
              <p className="text-sm text-muted">
                We display only genuine, owner-moderated customer feedback. Be
                the first to share your experience after visiting Dipali
                Telecom.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {reviews.map((rev) => (
                <article
                  key={rev.id}
                  className="border border-line bg-ivory p-6"
                >
                  <div
                    className="flex items-center gap-1 text-brand-hover mb-3"
                    aria-label={`${rev.rating} out of 5 stars`}
                  >
                    {Array.from({ length: rev.rating }).map((_, i) => (
                      <Star key={i} className="w-4 h-4 fill-brand" />
                    ))}
                  </div>
                  <p className="text-sm text-graphite leading-relaxed mb-4">
                    "{rev.comment}"
                  </p>
                  <div className="text-xs text-muted">
                    <span className="font-semibold text-graphite">
                      {rev.customerName}
                    </span>
                    <span aria-hidden="true"> · </span>
                    <span>{rev.deviceOrItem}</span>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* 10. Frequently Asked Questions */}
      <section className="py-16 lg:py-20 border-b border-line">
        <div className="max-w-4xl mx-auto px-4 sm:px-6">
          <h2 className="font-display text-3xl font-extrabold text-graphite tracking-tight mb-8">
            Frequently Asked Questions
          </h2>
          <div className="bg-white border border-line divide-y divide-line">
            {settings.faqs.map((faq) => {
              const isOpen = openFaqId === faq.id;
              return (
                <div key={faq.id}>
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setOpenFaqId(isOpen ? null : faq.id)}
                    className="w-full px-6 py-4 flex items-center justify-between gap-4 text-left hover:bg-ivory"
                  >
                    <span className="font-display text-base font-bold text-graphite">
                      {faq.question}
                    </span>
                    <ChevronDown
                      className={`w-4 h-4 text-muted shrink-0 transition-transform ${
                        isOpen ? "rotate-180 text-brand-hover" : ""
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <div className="px-6 pb-5 text-sm text-muted leading-relaxed">
                      {faq.answer}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 11. Final CTA */}
      <section className="py-16 bg-ivory">
        <Reveal className="max-w-7xl mx-auto px-4 sm:px-6 text-center">
          <Smartphone
            className="w-9 h-9 text-brand mx-auto mb-4"
            strokeWidth={1.5}
          />
          <h2 className="font-display text-3xl sm:text-4xl font-extrabold text-graphite tracking-tight mb-3">
            Broken Phone? We've Got You.
          </h2>
          <p className="text-sm sm:text-base text-muted max-w-xl mx-auto mb-8">
            Visit Dipali Telecom for bench inspection, explore smartphone
            accessories, or call our team directly.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <Link
              to="/contact"
              className="dt-btn-lift group px-6 py-3.5 bg-brand-hover hover:bg-[#9A3412] text-white text-sm font-semibold inline-flex items-center gap-2"
            >
              Contact Us
              <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1" />
            </Link>
            <a
              href={telHref}
              className="dt-btn-lift px-6 py-3.5 bg-white border border-graphite text-graphite hover:bg-graphite hover:text-white text-sm font-semibold inline-flex items-center gap-2"
            >
              <Phone className="w-4 h-4" />
              Call Now
            </a>
            {whatsappUrl && (
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noreferrer"
                className="dt-btn-lift px-6 py-3.5 bg-whatsapp text-graphite text-sm font-semibold inline-flex items-center gap-2 hover:brightness-95"
              >
                <MessageCircle className="w-4 h-4" />
                WhatsApp Us
              </a>
            )}
          </div>
        </Reveal>
      </section>
    </div>
  );
}
