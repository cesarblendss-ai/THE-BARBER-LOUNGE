// The Barber Lounge — Site Content

import { SITE_URL } from "./constants";

/** Legacy Booksy profile URL — staff/admin helpers only; not customer CTAs. */
export const BOOKING_URL =
  "https://booksy.com/en-us/1180862_the-barber-lounge_barber-shop_103886_antioch";

/** On-page Tim Cho booking funnel (preferred CTA path). Ends at on-site receipt. */
export const SITE_BOOK_PATH = "/book";

/**
 * Google review link — Cesar: paste your GBP "Ask for reviews" URL here.
 *
 * In Google Business Profile: Home → Ask for reviews → Share review form → Copy link.
 * Common formats:
 *   https://g.page/r/YOUR_SHORT_CODE/review
 *   https://search.google.com/local/writereview?placeid=ChIJ...
 *
 * Optional: set GOOGLE_PLACE_ID below and leave GOOGLE_REVIEW_URL empty to auto-build
 * the writereview URL from Place ID (find Place ID in GBP or Google Maps share link).
 */
export const GOOGLE_PLACE_ID = "";

export const GOOGLE_REVIEW_URL =
  GOOGLE_PLACE_ID.trim().length > 0
    ? `https://search.google.com/local/writereview?placeid=${GOOGLE_PLACE_ID.trim()}`
    : "https://g.page/r/REPLACE_WITH_GBP_REVIEW_LINK/review";

export const SITE = {
  name: "The Barber Lounge",
  address: "1518 A St, Antioch, CA 94509",
  phone: "(925) 209-5995",
  phoneTel: "+19252095995",
  email: "thebarberlounge00@gmail.com",
  instagram: "@thebarberlounges1",
  instagramUrl: "https://www.instagram.com/thebarberlounges1/",
  rating: 5.0,
  reviewCount: 180,
};

export const HOURS = [
  { day: "Sunday", hours: "8:00 AM – 7:00 PM" },
  { day: "Monday", hours: "10:00 AM – 7:00 PM" },
  { day: "Tuesday", hours: "Closed" },
  { day: "Wednesday", hours: "9:00 AM – 7:00 PM" },
  { day: "Thursday", hours: "9:00 AM – 7:00 PM" },
  { day: "Friday", hours: "9:00 AM – 7:00 PM" },
  { day: "Saturday", hours: "8:00 AM – 7:00 PM" },
];

// ============================= HOMEPAGE =============================

export const HOME = {
  hero: {
    eyebrow: "THE BARBER LOUNGE • ANTIOCH, CA",
    headline: "More Than a Haircut.",
    subheadline: "Precision cuts. Premium service. Antioch, California.",
    ctaPrimary: { label: "Book Your Cut", href: SITE_BOOK_PATH },
    ctaSecondary: { label: "Call Now", href: `tel:${SITE.phoneTel}` },
    trustBar: `${SITE.rating}★ rating · ${SITE.reviewCount}+ five-star reviews · ${SITE.address}`,
  },
  valueProps: [
    {
      title: "Precision, Every Time",
      body: "Every Signature service includes a full consultation, precision cutting, styling, and a Hot Lather Finish.",
    },
    {
      title: "Clean Shop, Clean Cuts",
      body: "A comfortable, upscale space with on-site parking, Wi-Fi, and a kid-friendly welcome.",
    },
    {
      title: "Barbers Who Show Up",
      body: "A team of specialists in fades, tapers, and beard work, each with their own following of repeat clients.",
    },
  ],
  featuredServices: [
    { name: "Regular haircut", price: "$50", time: "1 hr" },
    { name: "Haircut & beard", price: "$65", time: "1 hr" },
  ],
  aboutTeaser: {
    headline: "Meet the Team",
    body: "The Barber Lounge was built to give Antioch a barbershop where precision, consistency, and professional service come standard.",
    cta: { label: "Meet the Team", href: "/about" },
  },
  finalCta: {
    headline: "Ready when you are.",
    cta: { label: "Book Your Cut", href: SITE_BOOK_PATH },
  },
};

// ============================= ABOUT =============================

export type TeamMember = {
  name: string;
  /** Instagram username only — lowercase, no @, no spaces */
  handle: string | null;
  /** Booksy staffer id for deep-link booking */
  booksyStafferId: string | null;
  /** Optional `/team/{avatarSlug}.jpg` when there is no Instagram handle */
  avatarSlug?: string | null;
};

export function instagramProfileUrl(handle: string): string {
  return `https://www.instagram.com/${handle.replace(/^@/, "").trim()}/`;
}

/** Local PFP path under public/team/ (dots in handles become hyphens). */
export function teamAvatarPath(handle: string): string {
  const safe = handle.replace(/^@/, "").trim().replace(/\./g, "-");
  return `/team/${safe}.jpg`;
}

/** Avatar path from Instagram handle or explicit avatarSlug (no fake IG links). */
export function teamMemberAvatarPath(
  member: Pick<TeamMember, "handle" | "avatarSlug">,
): string | null {
  const handle = member.handle?.replace(/^@/, "").trim();
  if (handle) return teamAvatarPath(handle);
  const slug = member.avatarSlug?.trim();
  return slug ? `/team/${slug}.jpg` : null;
}

/**
 * Live Booksy roster (business 1180862) — verified 2026-12-15.
 * Braulio Gómez is no longer on Booksy staff; Loublendzz, Ramiro, and Soni added.
 */
export const ABOUT = {
  team: [
    { name: "Alexis Franco", handle: "lexblendzz", booksyStafferId: "1124582" },
    { name: "Cesar Silva", handle: "cesarblendss", booksyStafferId: "1653463" },
    { name: "Kristian Guerra", handle: "mr.icylinez", booksyStafferId: "1659337" },
    { name: "Sebastian Guardado", handle: "blendz_bysebas", booksyStafferId: "1691142" },
    { name: "Loublendzz", handle: "loublendzz", booksyStafferId: "1895456" },
    {
      name: "Ramiro Almaraz",
      handle: null,
      booksyStafferId: "1892042",
      avatarSlug: "ramiro-almaraz",
    },
    { name: "Soni Vilingia", handle: null, booksyStafferId: "1891742" },
  ] satisfies TeamMember[],
};

// ============================= SERVICES =============================

export const SERVICE_REGULAR = "Regular haircut";
export const SERVICE_HAIRCUT_BEARD = "Haircut & beard";

export type ServiceItem = {
  name: string;
  price: string;
  time: string;
  description: string;
};

/** Primary bookable services — the only two menu options online and in booking. */
export const BOOKABLE_SERVICES: ServiceItem[] = [
  {
    name: SERVICE_REGULAR,
    price: "$50",
    time: "1 hr",
    description: "Consultation, precision cutting, styling, Hot Lather Finish",
  },
  {
    name: SERVICE_HAIRCUT_BEARD,
    price: "$65",
    time: "1 hr",
    description: "Consultation, Hot Towel, precision cutting, styling, Hot Lather Finish",
  },
];

export const SERVICES = {
  hero: {
    headline: "Every Cut. Every Detail. Done Right.",
    subheadline:
      "Regular haircut or haircut and beard. Every visit includes a full consultation so you leave looking exactly how you pictured it.",
  },
  list: BOOKABLE_SERVICES,
  addOns:
    "Ask your barber about additional services — kids cuts, beard trims, designs, eyebrow cleanup, and hot towel upgrades — at your appointment.",
  note: "Regular haircut ($50) and Haircut & beard ($65) are our main bookable services. Ask in the chair or call for anything else.",
  cta: { label: "Book Your Service", href: SITE_BOOK_PATH },
};

export function isPrimaryService(name: string): boolean {
  return name === SERVICE_REGULAR || name === SERVICE_HAIRCUT_BEARD;
}

/** @deprecated Bracket drafts removed — all services in list are published. */
export function isPublishedService(name: string): boolean {
  return !name.startsWith("[");
}

export function getPublishedServices() {
  return SERVICES.list.filter((service) => isPublishedService(service.name));
}

// ============================= FAQ =============================

export const FAQ = [
  {
    q: "Do I need an appointment, or do you take walk-ins?",
    a: "Appointments are recommended and easiest to book online. Walk-ins are welcome when a chair is open — call ahead on busy days to check availability.",
  },
  {
    q: "How do I book an appointment?",
    a: `Book online anytime through our booking page, or reach us at ${SITE.phone}.`,
  },
  {
    q: "What forms of payment do you accept?",
    a: "We accept credit cards and cash.",
  },
  {
    q: "Is The Barber Lounge kid-friendly?",
    a: "Yes — we welcome clients of all ages in a clean, comfortable shop.",
  },
  {
    q: "What if I need to cancel or reschedule?",
    a: "Please reschedule or cancel at least 24 hours ahead when possible. Late cancellations or no-shows may affect future booking availability.",
  },
  {
    q: "Do you offer beard grooming and hot towel shaves?",
    a: "Yes — Haircut & beard ($65) includes a hot towel and precision beard work. Ask your barber about other grooming add-ons.",
  },
  {
    q: "Is parking available?",
    a: "Yes, on-site parking is available.",
  },
  {
    q: "Can I request a specific barber?",
    a: "Absolutely — choose your barber when you book online, or ask us for a recommendation.",
  },
  {
    q: "Where are you located?",
    a: SITE.address,
  },
  {
    q: "What are your hours?",
    a: HOURS.map((h) => `${h.day} ${h.hours}`).join(" · "),
  },
];

// ============================= TESTIMONIALS =============================

export const TESTIMONIALS = {
  hero: {
    headline: "Don't Just Take Our Word For It.",
    subheadline: `${SITE.reviewCount}+ five-star reviews and counting.`,
  },
  quotes: [
    {
      quote:
        "Braulio is an amazing barber! Always gives a clean, consistent cut and pays attention to every detail. Great service and a great experience every time. Highly recommend asking for Braulio!",
      attribution: "Mir Asim · $50-60",
    },
    {
      quote:
        "Braulio did an excellent job on my mid fade haircut. The fade came out clean, sharp, and exactly how I wanted it.",
      attribution: "Jhojan Zelaya · $50-60",
    },
    {
      quote:
        "Braulio's a great dude and an amazing barber. He's really skilled and pays attention to detail. He's also very accommodating with appointments",
      attribution: "Dominique Gomez · $50-60",
    },
    {
      quote:
        "Followed Lex over here when he opened this shop. All the barbers here do incredible work and what I really appreciate is...",
      attribution: "Anthony Velázquez",
    },
    {
      quote:
        "Great barbershop. Clean spot, chill vibe, and they really take their time with your cut. Left with exactly what I wanted definitely coming back. I personally recommend lex the barber he'll get you right!!!!",
      attribution: "Diego Elias",
    },
    {
      quote:
        "Ive been going with Alexis for a little over 7 years now and i can say every time he's got me right. We always have a great time. I truly can't see myself going to another barber",
      attribution: "gerardo delgadillo · $50-60",
    },
    {
      quote:
        "Alexis, Cesar and all the boys did an amazing job. Really take their time to welcome us and get us right.",
      attribution: "Jesus Cruz · $60-70",
    },
    {
      quote:
        "10/10 experience. Alexis and Cesar are professional, respectful, and communicative. Great vibe, great service, and great young entrepreneurs. I highly recommend this spot to any future clients",
      attribution: "Jose Sandoval",
    },
    {
      quote:
        "Great Service and beautiful place they got going on haircut came out clean Barber Cesar never disappoints",
      attribution: "Luis Salgado Carlon · $50-60",
    },
    {
      quote:
        "Sebastián the barber is very professional and left me looking real fresh, 11/10 will recommend getting cut by him, great hospitality and very respectful also gave me a free water!",
      attribution: "Alex Jones · $50-60",
    },
    {
      quote:
        "Sebastian hooked it up with a perfect haircut, on time and easy to book. I highly recommend this place.",
      attribution: "Alexander Velazquez · $50-60",
    },
    {
      quote:
        "Great place with good vibes the inside is super nice and my barber Sebass gets me right every single time.",
      attribution: "Matt T · $40-50",
    },
    {
      quote:
        "I called today at 12 pm if they had any appointments for a toddler. He was able to get me within the next hour.",
      attribution: "Kimberly Sanchez · $50-60",
    },
    {
      quote:
        "Very professional not only do you get a haircut but you get a whole experience with hot lather plus towel first barbershop that does this and I highly recommend",
      attribution: "Mannie925",
    },
    {
      quote:
        "This barber was clean, professional, and cut my son's hair so nice. Didn't take forever at all, and my son was very happy with his cut. Now he's ready for his first day of school.",
      attribution: "Kristyna, Signature Haircut",
    },
  ],
  cta: { label: "Ready to Join Them? Book Now", href: SITE_BOOK_PATH },
};

// ============================= CONTACT =============================

export const CONTACT = {
  hero: {
    headline: "Visit the shop",
    subheadline: "1518 A St, Antioch — walk-ins welcome, appointments preferred.",
  },
  address: SITE.address,
  hours: HOURS,
  phone: SITE.phone,
  email: SITE.email,
  instagram: SITE.instagram,
  formFields: ["Name", "Phone", "Email", "Preferred Barber", "Message"],
  cta: { label: "Book Your Appointment", href: SITE_BOOK_PATH },
};

// ============================= SEO / LOCAL BUSINESS SCHEMA =============================

export const LOCAL_BUSINESS_SCHEMA = {
  "@context": "https://schema.org",
  "@type": "BarberShop",
  name: SITE.name,
  address: {
    "@type": "PostalAddress",
    streetAddress: "1518 A St",
    addressLocality: "Antioch",
    addressRegion: "CA",
    postalCode: "94509",
    addressCountry: "US",
  },
  telephone: SITE.phoneTel,
  email: SITE.email,
  image: `${SITE_URL}/logo.png`,
  priceRange: "$$",
  areaServed: [
    { "@type": "City", name: "Antioch", containedInPlace: { "@type": "State", name: "California" } },
    { "@type": "City", name: "Pittsburg", containedInPlace: { "@type": "State", name: "California" } },
    { "@type": "City", name: "Brentwood", containedInPlace: { "@type": "State", name: "California" } },
    { "@type": "City", name: "Oakley", containedInPlace: { "@type": "State", name: "California" } },
    { "@type": "City", name: "Bay Point", containedInPlace: { "@type": "State", name: "California" } },
    { "@type": "City", name: "Discovery Bay", containedInPlace: { "@type": "State", name: "California" } },
    { "@type": "City", name: "Concord", containedInPlace: { "@type": "State", name: "California" } },
    { "@type": "City", name: "Martinez", containedInPlace: { "@type": "State", name: "California" } },
  ],
  aggregateRating: {
    "@type": "AggregateRating",
    ratingValue: SITE.rating,
    reviewCount: SITE.reviewCount,
  },
  openingHoursSpecification: HOURS.filter((h) => h.hours !== "Closed").map((h) => ({
    "@type": "OpeningHoursSpecification",
    dayOfWeek: h.day,
    opens: h.hours.split(" – ")[0],
    closes: h.hours.split(" – ")[1],
  })),
  hasOfferCatalog: {
    "@type": "OfferCatalog",
    name: "Barber Services",
    itemListElement: BOOKABLE_SERVICES.map((service) => ({
      "@type": "Offer",
      price: service.price.replace("$", ""),
      priceCurrency: "USD",
      itemOffered: {
        "@type": "Service",
        name: service.name,
        description: service.description,
      },
    })),
  },
  sameAs: [SITE.instagramUrl],
};
