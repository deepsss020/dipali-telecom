import React, { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Clock, Loader2, Mail, MapPin, MessageCircle, Phone, Send } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { ENQUIRY_CATEGORIES } from '../shared/catalogData';
import { contactEnquirySchema } from '../shared/schemas';
import {
  buildWhatsAppUrl,
  ENQUIRY_FAILURE_MESSAGE,
  ENQUIRY_SUCCESS_MESSAGE,
  formatMailtoHref,
  formatTelHref,
  sanitizeSafeUrl,
} from '../shared/domainHelpers';
import { Reveal } from '../components/Reveal';

export function ContactPage() {
  const { settings, notify } = useStore();
  const [searchParams] = useSearchParams();

  const paramBrand = searchParams.get('brand') || '';
  const paramSubject = searchParams.get('subject') || '';
  const paramItem = searchParams.get('item') || '';
  const paramCategory = searchParams.get('category') || '';

  const inferCategory = (cat: string, item: string, subject: string, brand: string) => {
    if (cat && (ENQUIRY_CATEGORIES as readonly string[]).includes(cat)) return cat;
    if (subject.toLowerCase().includes('repair') || brand) return 'Mobile Repair Enquiry';
    if (item) return 'Product Enquiry';
    return 'General Enquiry';
  };

  const isOtherParam = paramBrand === 'Other';
  const isKnownBrand = Boolean(
    paramBrand &&
      settings.supportedBrands.some((b) => b.toLowerCase() === paramBrand.toLowerCase())
  );

  const [selectedBrandOption, setSelectedBrandOption] = useState(() => {
    if (isOtherParam) return 'Other';
    if (isKnownBrand) return paramBrand;
    if (paramBrand) return 'Other';
    return '';
  });
  const [customBrand, setCustomBrand] = useState(() =>
    !isOtherParam && !isKnownBrand && paramBrand ? paramBrand : ''
  );
  const [category, setCategory] = useState(() =>
    inferCategory(paramCategory, paramItem, paramSubject, paramBrand)
  );
  const [selectedItem, setSelectedItem] = useState(paramItem);
  const [model, setModel] = useState('');
  const [form, setForm] = useState({
    name: '',
    phone: '',
    email: '',
    subject: paramSubject || (paramItem ? `Enquiry: ${paramItem}` : ''),
    message: paramItem
      ? `Hello Dipali Telecom, I would like to know more about ${paramItem}.`
      : '',
  });
  const [website, setWebsite] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [successText, setSuccessText] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (paramBrand) {
      if (paramBrand === 'Other') {
        setSelectedBrandOption('Other');
      } else if (settings.supportedBrands.some((b) => b.toLowerCase() === paramBrand.toLowerCase())) {
        setSelectedBrandOption(paramBrand);
        setCustomBrand('');
      } else {
        setSelectedBrandOption('Other');
        setCustomBrand(paramBrand);
      }
    }
    if (paramCategory || paramItem || paramSubject || paramBrand) {
      setCategory(inferCategory(paramCategory, paramItem, paramSubject, paramBrand));
    }
    if (paramItem) {
      setSelectedItem(paramItem);
    }
    if (paramSubject) {
      setForm((prev) => ({ ...prev, subject: paramSubject }));
    } else if (paramItem) {
      setForm((prev) => ({
        ...prev,
        subject: `Enquiry: ${paramItem}`,
        message: prev.message || `Hello Dipali Telecom, I would like to know more about ${paramItem}.`,
      }));
    }
  }, [paramBrand, paramCategory, paramSubject, paramItem, settings.supportedBrands]);

  const displayPhone = settings.phone || '+91 7378158386';
  const telHref = formatTelHref(displayPhone);
  const displayEmail = settings.email || 'dipalivarjani@gmail.com';
  const mailtoHref = formatMailtoHref(displayEmail);

  const waUrl = useMemo(
    () =>
      buildWhatsAppUrl(
        settings.whatsappNumber,
        'Hello Dipali Telecom! I would like to get in touch regarding a repair or accessory.'
      ),
    [settings.whatsappNumber]
  );
  const safeMapsUrl = useMemo(() => sanitizeSafeUrl(settings.googleMapsUrl), [settings.googleMapsUrl]);

  const resolvedBrand =
    selectedBrandOption === 'Other' ? customBrand.trim() : selectedBrandOption.trim();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setError('');
    setSubmitted(false);
    setSuccessText('');

    if (selectedBrandOption === 'Other' && !customBrand.trim()) {
      setError('Please enter your smartphone brand name.');
      return;
    }
    if (selectedBrandOption === 'Other' && !model.trim()) {
      setError('Please enter your smartphone model.');
      return;
    }

    const parsed = contactEnquirySchema.safeParse({
      ...form,
      category: category || 'General Enquiry',
      brand: resolvedBrand || undefined,
      model: model.trim() || undefined,
      item: selectedItem.trim() || undefined,
    });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message || 'Please complete the required fields.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/enquiries', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...parsed.data, website }),
      });
      let data: { error?: string; message?: string; emailDelivered?: boolean } = {};
      try {
        data = await res.json();
      } catch {
        data = {};
      }
      if (!res.ok) {
        setError(data.error || ENQUIRY_FAILURE_MESSAGE);
      } else {
        const msg = data.message || ENQUIRY_SUCCESS_MESSAGE;
        setSubmitted(true);
        setSuccessText(msg);
        setForm({ name: '', phone: '', email: '', subject: '', message: '' });
        setCategory('General Enquiry');
        setSelectedItem('');
        setSelectedBrandOption('');
        setCustomBrand('');
        setModel('');
        notify(msg, data.emailDelivered === false ? 'info' : 'success');
      }
    } catch {
      setError(ENQUIRY_FAILURE_MESSAGE);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12">
      <Reveal className="border-b border-[#E4E4E7] pb-6 mb-10">
        <p className="text-xs font-semibold tracking-[0.12em] text-[#C2410C] mb-2">CONTACT US</p>
        <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-[#18181B]">
          Visit or Message Dipali Telecom
        </h1>
        <p className="text-sm text-[#71717A] mt-2">
          Reach our store counter for mobile repair guidance, spare part checks, or accessory availability.
        </p>
      </Reveal>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Store Details */}
        <div className="lg:col-span-5 space-y-5">
          <Reveal className="bg-white border border-[#E4E4E7] p-6 space-y-4">
            <h2 className="font-display text-lg font-bold text-[#18181B]">Shop Information</h2>

            <div className="flex items-start gap-3 text-sm">
              <MapPin className="w-4 h-4 text-[#EA580C] shrink-0 mt-1" />
              <div>
                <p className="font-semibold text-[#18181B]">Shop Address</p>
                <p className="text-[#71717A]">
                  {settings.address
                    ? settings.address
                    : 'Not yet configured by the store owner. Update in Admin → Website Settings.'}
                </p>
              </div>
            </div>

            <div className="group flex items-start gap-3 text-sm">
              <Phone className="w-4 h-4 text-[#EA580C] shrink-0 mt-1 transition-transform duration-200 group-hover:scale-110" />
              <div>
                <p className="font-semibold text-[#18181B]">Phone</p>
                <a href={telHref} className="inline-block py-1.5 -my-1.5 text-[#71717A] hover:text-[#C2410C] transition-colors">
                  {displayPhone}
                </a>
              </div>
            </div>

            <div className="group flex items-start gap-3 text-sm">
              <Mail className="w-4 h-4 text-[#EA580C] shrink-0 mt-1 transition-transform duration-200 group-hover:scale-110" />
              <div>
                <p className="font-semibold text-[#18181B]">Email</p>
                <a href={mailtoHref} className="inline-block py-1.5 -my-1.5 text-[#71717A] hover:text-[#C2410C] transition-colors">
                  {displayEmail}
                </a>
              </div>
            </div>

            <div className="flex flex-wrap gap-2.5 pt-2">
              {safeMapsUrl && (
                <a
                  href={safeMapsUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="px-4 py-2.5 bg-[#18181B] text-white text-xs font-semibold inline-flex items-center gap-1.5"
                >
                  <MapPin className="w-3.5 h-3.5" /> Get Directions
                </a>
              )}
              <a
                href={telHref}
                className="px-4 py-2.5 border border-[#18181B] text-[#18181B] hover:bg-[#18181B] hover:text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
              >
                <Phone className="w-3.5 h-3.5" /> Call Now
              </a>
              {waUrl && (
                <a
                  href={waUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="px-4 py-2.5 bg-[#25D366] text-[#18181B] text-xs font-semibold inline-flex items-center gap-1.5"
                >
                  <MessageCircle className="w-3.5 h-3.5" /> WhatsApp
                </a>
              )}
            </div>
          </Reveal>

          <Reveal delay={90} className="bg-white border border-[#E4E4E7] p-6">
            <h2 className="font-display text-base font-bold text-[#18181B] mb-3 inline-flex items-center gap-2">
              <Clock className="w-4 h-4 text-[#EA580C]" /> Operating Hours
            </h2>
            <p className="text-xs font-semibold text-[#C2410C] mb-3">
              Monday to Sunday · 10:30 AM – 9:30 PM IST
            </p>
            <dl className="divide-y divide-[#E4E4E7] text-xs">
              {settings.operatingHours.map((d) => (
                <div key={d.day} className="py-2 flex justify-between">
                  <dt className="font-medium text-[#18181B]">{d.day}</dt>
                  <dd className="tabular-nums text-[#71717A]">
                    {d.open
                      ? d.start === '10:30' && d.end === '21:30'
                        ? '10:30 AM – 9:30 PM IST'
                        : `${d.start} – ${d.end} IST`
                      : 'Closed'}
                  </dd>
                </div>
              ))}
            </dl>
          </Reveal>
        </div>

        {/* Contact Enquiry Form */}
        <Reveal delay={100} className="lg:col-span-7 bg-white border border-[#E4E4E7] p-6 sm:p-8">
          <h2 className="font-display text-xl font-bold text-[#18181B] mb-2">
            Send an Enquiry
          </h2>
          <p className="text-sm text-[#71717A] mb-6">
            Ask about a smartphone repair issue, spare part availability, or accessory compatibility.
          </p>

          {submitted && (
            <div
              role="status"
              className="mb-5 p-4 bg-[#15803D]/10 border border-[#15803D] text-sm text-[#15803D]"
            >
              {successText || ENQUIRY_SUCCESS_MESSAGE}
            </div>
          )}
          {error && (
            <div
              role="alert"
              className="mb-5 p-4 bg-[#DC2626]/10 border border-[#DC2626] text-sm text-[#DC2626] space-y-2.5"
            >
              <p>{error}</p>
              <a
                href={telHref}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#18181B] hover:bg-[#C2410C] text-white text-xs font-semibold transition-colors"
              >
                <Phone className="w-3.5 h-3.5" />
                Call Now ({displayPhone})
              </a>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Hidden honeypot field to deter automated spam */}
            <div aria-hidden="true" className="hidden">
              <label htmlFor="cnt-website">Website</label>
              <input
                id="cnt-website"
                name="website"
                type="text"
                tabIndex={-1}
                autoComplete="off"
                value={website}
                onChange={(e) => setWebsite(e.target.value)}
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="cnt-name" className="block text-xs font-semibold mb-1">
                  Your Name *
                </label>
                <input
                  id="cnt-name"
                  type="text"
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className="w-full px-3.5 py-2.5 border border-[#E4E4E7] text-sm dt-input-focus"
                />
              </div>
              <div>
                <label htmlFor="cnt-phone" className="block text-xs font-semibold mb-1">
                  Mobile Number *
                </label>
                <input
                  id="cnt-phone"
                  type="tel"
                  required
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  placeholder="9876543210"
                  className="w-full px-3.5 py-2.5 border border-[#E4E4E7] text-sm dt-input-focus"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="cnt-category" className="block text-xs font-semibold mb-1">
                  Enquiry Category *
                </label>
                <select
                  id="cnt-category"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full px-3.5 py-2.5 border border-[#E4E4E7] text-sm dt-input-focus bg-white"
                >
                  {ENQUIRY_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="cnt-item" className="block text-xs font-semibold mb-1">
                  Product / Service (Optional)
                </label>
                <input
                  id="cnt-item"
                  type="text"
                  value={selectedItem}
                  onChange={(e) => setSelectedItem(e.target.value)}
                  placeholder="e.g. Screen Replacement, GaN Charger"
                  className="w-full px-3.5 py-2.5 border border-[#E4E4E7] text-sm dt-input-focus"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="cnt-brand" className="block text-xs font-semibold mb-1">
                  Smartphone Brand (Optional)
                </label>
                <select
                  id="cnt-brand"
                  value={selectedBrandOption}
                  onChange={(e) => {
                    setSelectedBrandOption(e.target.value);
                    if (e.target.value !== 'Other') setCustomBrand('');
                  }}
                  className="w-full px-3.5 py-2.5 border border-[#E4E4E7] text-sm dt-input-focus bg-white"
                >
                  <option value="">General / Accessory Enquiry</option>
                  {settings.supportedBrands.map((b) => (
                    <option key={b} value={b}>
                      {b}
                    </option>
                  ))}
                  <option value="Other">Other</option>
                </select>
              </div>
              <div>
                <label htmlFor="cnt-model" className="block text-xs font-semibold mb-1">
                  Smartphone Model {selectedBrandOption === 'Other' ? '*' : '(Optional)'}
                </label>
                <input
                  id="cnt-model"
                  type="text"
                  required={selectedBrandOption === 'Other'}
                  value={model}
                  onChange={(e) => setModel(e.target.value)}
                  placeholder="e.g. iPhone 15, Galaxy S24, Narzo 70"
                  className="w-full px-3.5 py-2.5 border border-[#E4E4E7] text-sm dt-input-focus"
                />
              </div>
            </div>

            {selectedBrandOption === 'Other' && (
              <div>
                <label htmlFor="cnt-custom-brand" className="block text-xs font-semibold mb-1">
                  Enter Smartphone Brand Name *
                </label>
                <input
                  id="cnt-custom-brand"
                  type="text"
                  required
                  value={customBrand}
                  onChange={(e) => setCustomBrand(e.target.value)}
                  placeholder="e.g. Asus, Lava, Poco, iQOO, Infinix, Tecno"
                  className="w-full px-3.5 py-2.5 border border-[#E4E4E7] text-sm dt-input-focus"
                />
              </div>
            )}

            <div>
              <label htmlFor="cnt-email" className="block text-xs font-semibold mb-1">
                Email Address (Optional)
              </label>
              <input
                id="cnt-email"
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className="w-full px-3.5 py-2.5 border border-[#E4E4E7] text-sm dt-input-focus"
              />
            </div>

            <div>
              <label htmlFor="cnt-subject" className="block text-xs font-semibold mb-1">
                Subject *
              </label>
              <input
                id="cnt-subject"
                type="text"
                required
                value={form.subject}
                onChange={(e) => setForm({ ...form, subject: e.target.value })}
                placeholder="e.g. Display repair enquiry for OnePlus 12R"
                className="w-full px-3.5 py-2.5 border border-[#E4E4E7] text-sm dt-input-focus"
              />
            </div>

            <div>
              <label htmlFor="cnt-message" className="block text-xs font-semibold mb-1">
                Message *
              </label>
              <textarea
                id="cnt-message"
                rows={4}
                required
                value={form.message}
                onChange={(e) => setForm({ ...form, message: e.target.value })}
                className="w-full px-3.5 py-2.5 border border-[#E4E4E7] text-sm dt-input-focus"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="dt-btn-lift px-6 py-3 bg-[#C2410C] hover:bg-[#9A3412] disabled:opacity-60 disabled:cursor-not-allowed text-white text-sm font-semibold inline-flex items-center gap-2"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Submitting Enquiry…
                </>
              ) : (
                <>
                  <Send className="w-4 h-4" />
                  Submit Enquiry
                </>
              )}
            </button>
          </form>
        </Reveal>
      </div>
    </div>
  );
}
