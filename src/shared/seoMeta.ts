// Page titles/descriptions shared by the browser (App.tsx) and the server (server/seo.ts), so crawlers and visitors see the same text.
export interface RouteMeta {
  title: string;
  description: string;
}

export const ROUTE_META: Record<string, RouteMeta> = {
  '/': {
    title: 'Dipali Telecom – Mobile Repairing & Smartphone Accessories',
    description:
      'Dipali Telecom: Your Phone. Our Expertise. Professional smartphone repairs, quality mobile accessories, and dependable device care.',
  },
  '/repair': {
    title: 'Repair Services | Dipali Telecom',
    description:
      'Screen replacement, battery replacement, charging port repair, liquid damage treatment, and motherboard diagnostics at Dipali Telecom.',
  },
  '/shop': {
    title: 'Shop Mobile Accessories | Dipali Telecom',
    description:
      'Explore smartphone cases, 9H tempered glass, GaN fast chargers, USB cables, wireless earbuds, and power banks at Dipali Telecom.',
  },
  '/about': {
    title: 'About Us | Dipali Telecom',
    description: 'Learn about Dipali Telecom — transparent mobile diagnostics and dependable smartphone care.',
  },
  '/contact': {
    title: 'Contact Us | Dipali Telecom',
    description:
      'Visit Dipali Telecom at 66/104, Dipali Telecom, Sheopur Road, Near Delonix School, call +91 7378158386, email dipalivarjani@gmail.com, or send an online enquiry (Monday to Sunday, 10:30 AM – 9:30 PM IST).',
  },
  '/admin': {
    title: 'Admin Dashboard | Dipali Telecom',
    description: 'Protected Dipali Telecom store operations console.',
  },
  '/privacy-policy': {
    title: 'Privacy Policy | Dipali Telecom',
    description: 'Privacy Policy for Dipali Telecom mobile repair and accessories services.',
  },
  '/terms': {
    title: 'Terms & Conditions | Dipali Telecom',
    description: 'Terms and Conditions for Dipali Telecom repairs and accessories.',
  },
  '/warranty-policy': {
    title: 'Repair Warranty Policy | Dipali Telecom',
    description: 'Service warranty terms for smartphone repairs completed at Dipali Telecom.',
  },
  '/return-policy': {
    title: 'Return & Refund Policy | Dipali Telecom',
    description: 'Accessory return and exchange policy at Dipali Telecom.',
  },
};

export const DEFAULT_ROUTE_META: RouteMeta = {
  title: 'Dipali Telecom – Your Phone. Our Expertise.',
  description: 'Dipali Telecom: Mobile Repairing, Smartphone Accessories, and Dependable Device Care.',
};
