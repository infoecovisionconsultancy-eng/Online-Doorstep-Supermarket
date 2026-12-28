import { useState } from 'react';
import {
  ArrowUp,
  Banknote,
  CalendarClock,
  CheckCircle2,
  Clock,
  Copy,
  Landmark,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  Share2,
  ShieldCheck,
  Smartphone,
  Truck,
} from 'lucide-react';
import type { Branch } from '../shared/types';
import type { AppRoute } from './Header';

const CONTACT_PHONE = '+254701313210';
const WHATSAPP_ENQUIRY_URL =
  'https://wa.me/254701313210?text=Hello%20Online%20Doorstep%20Supermarket%2C%20I%20would%20like%20to%20make%20an%20enquiry.';

interface FooterProps {
  branches: Branch[];
  activeCountyCount: number;
  productCount: number;
  categoryCount: number;
  onNavigate: (
    route: AppRoute,
    opts?: {
      category?: string;
      audience?: string;
      tier?: string;
      query?: string;
      policyTab?: string;
      dashboardRole?: 'customer' | 'sales' | 'admin';
    }
  ) => void;
}

const DEFAULT_HUBS: Array<Pick<Branch, 'id' | 'name' | 'address' | 'phone' | 'hours'>> = [
  {
    id: 'br-nbo-kil',
    name: 'Nairobi Kilimani Flagship',
    address: 'Argwings Kodhek Rd, Kilimani',
    phone: CONTACT_PHONE,
    hours: '7:00 AM – 9:30 PM',
  },
  {
    id: 'br-nbo-wst',
    name: 'Nairobi Westlands Hub',
    address: 'Woodvale Grove, Westlands',
    phone: CONTACT_PHONE,
    hours: '7:00 AM – 9:30 PM',
  },
  {
    id: 'br-nbo-krn',
    name: 'Nairobi Karen & Lang’ata Hub',
    address: 'Karen Shopping Centre, Lang’ata Rd',
    phone: CONTACT_PHONE,
    hours: '7:30 AM – 9:00 PM',
  },
];

export function Footer({
  branches,
  activeCountyCount,
  productCount,
  categoryCount,
  onNavigate,
}: FooterProps) {
  const [email, setEmail] = useState('');
  const [subscribedEmail, setSubscribedEmail] = useState<string | null>(() => {
    try {
      return localStorage.getItem('ods_newsletter_email');
    } catch {
      return null;
    }
  });
  const [newsletterError, setNewsletterError] = useState<string | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);

  const shareUrl = typeof window !== 'undefined' ? window.location.origin : '';
  const shareText = `Shop fresh groceries, phones, laptops & music gear at Online Doorstep Supermarket! Use code KARIBU10 for 10% off orders above KSh 1,000. Call/WhatsApp ${CONTACT_PHONE}: ${shareUrl}`;

  const handleCopyStoreLink = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2500);
    } catch {
      setCopiedLink(false);
    }
  };

  const handleNativeShare = async () => {
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: 'Online Doorstep Supermarket',
          text: shareText,
          url: shareUrl,
        });
      } catch {
        // user cancelled share sheet
      }
    } else {
      handleCopyStoreLink();
    }
  };

  const hubs = branches.length > 0 ? branches.filter((b) => b.active).slice(0, 3) : DEFAULT_HUBS;
  const countiesLabel = activeCountyCount > 0 ? `${activeCountyCount} Kenyan counties` : 'Kenya nationwide';
  const catalogLabel =
    productCount > 0 && categoryCount > 0
      ? `${productCount} items across ${categoryCount} aisles`
      : '30 curated supermarket aisles';

  const handleSubscribe = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(cleaned)) {
      setNewsletterError('Please enter a valid email address.');
      return;
    }
    setNewsletterError(null);
    setSubscribedEmail(cleaned);
    setEmail('');
    try {
      localStorage.setItem('ods_newsletter_email', cleaned);
    } catch {
      // ignore storage quota errors
    }
  };

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <footer className="mt-12 bg-[#16201A] text-white border-t-4 border-[#168447]">
      {/* 1. Service & Value Trust Bar */}
      <div className="bg-[#1C2A22] border-b border-white/10">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {[
            {
              icon: Truck,
              title: 'Fast Doorstep Delivery',
              desc: `Same-day in Nairobi · ${countiesLabel}`,
            },
            {
              icon: ShieldCheck,
              title: 'Transparent Market Pricing',
              desc: catalogLabel,
            },
            {
              icon: CalendarClock,
              title: 'Lipa Mdogo Mdogo',
              desc: '4 or 5-month plans on eligible non-food items',
            },
            {
              icon: Smartphone,
              title: 'Flexible Kenyan Payments',
              desc: 'M-Pesa, Bank Transfer, Card & Cash on Delivery',
            },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <div key={item.title} className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#168447]/25 border border-[#168447]/50 flex items-center justify-center shrink-0">
                  <Icon className="w-5 h-5 text-[#F3A712]" />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-white">{item.title}</p>
                  <p className="text-xs text-[#C4D1C9] mt-0.5 leading-relaxed">{item.desc}</p>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* 2. Weekly Deals Signup Strip */}
      <div className="border-b border-white/10 bg-[#142019]">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-7 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5">
          <div className="max-w-xl">
            <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#F3A712]">
              <Mail className="w-4 h-4" />
              <span>Deals &amp; Festive Updates</span>
            </div>
            <h2 className="mt-1 font-display text-lg sm:text-xl font-bold text-white">
              Get today&apos;s special offers &amp; seasonal hampers in your inbox
            </h2>
            <p className="text-xs text-[#C4D1C9] mt-1">
              Use promo code <strong className="text-[#FDE08D]">KARIBU10</strong> for 10% off orders above KSh 1,000. Preview preference saved in your browser.
            </p>
          </div>

          <div className="w-full lg:w-auto lg:min-w-[380px]">
            {subscribedEmail ? (
              <div className="flex items-center justify-between gap-3 rounded-xl bg-[#168447]/20 border border-[#168447]/50 px-4 py-3 text-xs">
                <div className="flex items-center gap-2 text-[#E6F3EC] min-w-0">
                  <CheckCircle2 className="w-4 h-4 text-[#F3A712] shrink-0" />
                  <span className="truncate">
                    Saved deals preference for <strong>{subscribedEmail}</strong>
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setSubscribedEmail(null);
                    try {
                      localStorage.removeItem('ods_newsletter_email');
                    } catch {
                      // ignore
                    }
                  }}
                  className="text-[#FDE08D] font-semibold hover:underline shrink-0 cursor-pointer"
                >
                  Change
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubscribe} noValidate className="space-y-1.5">
                <div className="flex flex-col sm:flex-row gap-2">
                  <label htmlFor="footer-deals-email" className="sr-only">
                    Email address for offers
                  </label>
                  <input
                    id="footer-deals-email"
                    type="email"
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      if (newsletterError) setNewsletterError(null);
                    }}
                    placeholder="Enter your email address"
                    className="flex-1 h-11 px-3.5 rounded-lg bg-white/10 border border-white/20 text-sm text-white placeholder:text-[#9EB0A5] focus:border-[#F3A712] focus:outline-none"
                  />
                  <button
                    type="submit"
                    className="h-11 px-5 rounded-lg bg-[#F3A712] text-[#202A24] text-sm font-bold hover:bg-[#DD940B] transition-colors shrink-0 cursor-pointer"
                  >
                    Subscribe
                  </button>
                </div>
                {newsletterError && (
                  <p className="text-xs text-[#FDE08D]" role="alert">
                    {newsletterError}
                  </p>
                )}
              </form>
            )}
          </div>
        </div>
      </div>

      {/* 3. Main Multi-Column Navigation Grid */}
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-12 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-8 lg:gap-10">
        {/* Brand Column */}
        <div className="lg:col-span-3 space-y-4">
          <button
            type="button"
            onClick={() => onNavigate('home')}
            className="inline-flex items-center gap-3 text-left cursor-pointer group"
          >
            <img
              src="/assets/brand/doorstep-trolley-logo.png"
              alt="Online Doorstep Supermarket logo"
              className="w-12 h-12 rounded-full object-contain bg-white p-0.5 border-2 border-[#F3A712] shrink-0"
            />
            <div>
              <p className="font-display text-lg font-bold text-white group-hover:text-[#FDE08D] transition-colors leading-tight">
                Online Doorstep
              </p>
              <p className="text-[11px] font-semibold tracking-wider uppercase text-[#F3A712]">
                Supermarket
              </p>
            </div>
          </button>
          <p className="text-sm text-[#C4D1C9] leading-relaxed">
            Your Needs, Our Priority — Delivered to Your Doorstep. Serving households, campuses, and schools across {countiesLabel}.
          </p>
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#9EB0A5] mb-2">
              Accepted Payments
            </p>
            <div className="flex flex-wrap gap-2 text-[11px] font-semibold">
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-white/10 border border-white/15 text-[#E6F3EC]">
                <Smartphone className="w-3.5 h-3.5 text-[#34D399]" />
                M-Pesa
              </span>
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-white/10 border border-white/15 text-[#E6F3EC]">
                <Landmark className="w-3.5 h-3.5 text-[#FDE08D]" />
                Bank
              </span>
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-white/10 border border-white/15 text-[#E6F3EC]">
                <Banknote className="w-3.5 h-3.5 text-[#6EE7B7]" />
                Cash on Delivery
              </span>
            </div>
          </div>
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#9EB0A5] mb-2">
              Share With Friends &amp; Family
            </p>
            <div className="flex flex-wrap gap-2 text-[11px] font-semibold">
              <a
                href={`https://wa.me/?text=${encodeURIComponent(shareText)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-[#168447] hover:bg-[#116A39] text-white transition-colors"
              >
                <MessageCircle className="w-3.5 h-3.5" />
                <span>WhatsApp</span>
              </a>
              <button
                type="button"
                onClick={handleNativeShare}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-white/10 hover:bg-[#F3A712] hover:text-[#202A24] text-white border border-white/15 transition-colors cursor-pointer"
              >
                <Share2 className="w-3.5 h-3.5" />
                <span>Share</span>
              </button>
              <button
                type="button"
                onClick={handleCopyStoreLink}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-white/10 hover:bg-white/20 text-white border border-white/15 transition-colors cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>{copiedLink ? 'Copied!' : 'Copy Link'}</span>
              </button>
            </div>
          </div>
        </div>

        {/* Shop Departments */}
        <div className="lg:col-span-2">
          <h3 className="font-display text-sm font-bold text-white uppercase tracking-wider">
            Departments
          </h3>
          <ul className="mt-4 space-y-2.5 text-sm text-[#C4D1C9]">
            {[
              { label: 'All Products', action: () => onNavigate('shop') },
              { label: 'Browse Categories', action: () => onNavigate('categories') },
              { label: 'Fresh Produce', action: () => onNavigate('shop', { category: 'cat-produce' }) },
              { label: 'Phones & Laptops', action: () => onNavigate('shop', { category: 'cat-phones' }) },
              { label: 'Power Cables', action: () => onNavigate('shop', { category: 'cat-cables' }) },
              { label: 'Music & Band Gear', action: () => onNavigate('shop', { category: 'cat-music' }) },
              { label: 'School Uniforms', action: () => onNavigate('shop', { category: 'cat-uniforms' }) },
              { label: 'Lab Test Apparatus', action: () => onNavigate('shop', { category: 'cat-lab' }) },
              { label: 'Books & Textbooks', action: () => onNavigate('shop', { category: 'cat-books' }) },
              { label: 'Smart Televisions', action: () => onNavigate('shop', { category: 'cat-smart-tvs' }) },
              { label: 'Woofers & Hoofers', action: () => onNavigate('shop', { category: 'cat-woofers' }) },
              { label: 'Cyber Café Gear', action: () => onNavigate('shop', { category: 'cat-cyber-cafe' }) },
              { label: 'Energy & Solar', action: () => onNavigate('shop', { category: 'cat-energy' }) },
              { label: 'Fashion & Lifestyle', action: () => onNavigate('shop', { category: 'cat-fashion' }) },
              { label: 'Auto & Business', action: () => onNavigate('shop', { category: 'cat-auto-office' }) },
              { label: 'Health & Wellness', action: () => onNavigate('shop', { category: 'cat-wellness' }) },
              { label: 'Lipa Mdogo Mdogo', action: () => onNavigate('hire-purchase') },
            ].map((link) => (
              <li key={link.label}>
                <button
                  type="button"
                  onClick={link.action}
                  className="hover:text-[#F3A712] transition-colors text-left cursor-pointer"
                >
                  {link.label}
                </button>
              </li>
            ))}
          </ul>
        </div>

        {/* Accounts & Workspaces */}
        <div className="lg:col-span-2">
          <h3 className="font-display text-sm font-bold text-white uppercase tracking-wider">
            My Store
          </h3>
          <ul className="mt-4 space-y-2.5 text-sm text-[#C4D1C9]">
            {[
              { label: 'Track an Order', action: () => onNavigate('orders') },
              { label: 'Account & Wishlist', action: () => onNavigate('account') },
              { label: 'Customer Dashboard', action: () => onNavigate('dashboards', { dashboardRole: 'customer' }) },
              { label: 'Sales Dashboard', action: () => onNavigate('dashboards', { dashboardRole: 'sales' }) },
              { label: 'Admin Dashboard', action: () => onNavigate('dashboards', { dashboardRole: 'admin' }) },
              { label: 'Gmail Digests', action: () => onNavigate('digests') },
            ].map((link) => (
              <li key={link.label}>
                <button
                  type="button"
                  onClick={link.action}
                  className="hover:text-[#F3A712] transition-colors text-left cursor-pointer"
                >
                  {link.label}
                </button>
              </li>
            ))}
          </ul>
        </div>

        {/* Customer Care & Legal */}
        <div className="lg:col-span-2">
          <h3 className="font-display text-sm font-bold text-white uppercase tracking-wider">
            Customer Care
          </h3>
          <ul className="mt-4 space-y-2.5 text-sm text-[#C4D1C9]">
            {[
              { label: 'Make an Enquiry', action: () => onNavigate('support') },
              { label: 'Support Centre & FAQs', action: () => onNavigate('support') },
              { label: 'Delivery & Returns', action: () => onNavigate('policy', { policyTab: 'delivery' }) },
              { label: 'Privacy Policy', action: () => onNavigate('policy', { policyTab: 'privacy' }) },
              { label: 'Terms & Conditions', action: () => onNavigate('policy', { policyTab: 'terms' }) },
            ].map((link) => (
              <li key={link.label}>
                <button
                  type="button"
                  onClick={link.action}
                  className="hover:text-[#F3A712] transition-colors text-left cursor-pointer"
                >
                  {link.label}
                </button>
              </li>
            ))}
          </ul>
        </div>

        {/* Nairobi Fulfillment Hubs & Direct Enquiries */}
        <div className="lg:col-span-3 space-y-3">
          <h3 className="font-display text-sm font-bold text-white uppercase tracking-wider">
            Nairobi Hubs &amp; Contact
          </h3>
          <div className="rounded-xl bg-[#168447]/20 border border-[#168447]/50 p-3.5 space-y-2 text-xs">
            <p className="font-semibold text-[#FDE08D]">Direct Enquiries &amp; Orders</p>
            <a
              href={`tel:${CONTACT_PHONE}`}
              className="inline-flex items-center gap-2 text-sm font-bold text-white hover:text-[#F3A712] transition-colors tabular-nums"
            >
              <Phone className="w-4 h-4 text-[#F3A712]" />
              <span>{CONTACT_PHONE}</span>
            </a>
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <a
                href={WHATSAPP_ENQUIRY_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#168447] hover:bg-[#116A39] text-white font-semibold transition-colors"
              >
                <MessageCircle className="w-3.5 h-3.5" />
                <span>WhatsApp Enquiry</span>
              </a>
              <button
                type="button"
                onClick={() => onNavigate('support')}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-[#F3A712] hover:text-[#202A24] text-white font-semibold transition-colors cursor-pointer"
              >
                <Mail className="w-3.5 h-3.5" />
                <span>Enquiry Form</span>
              </button>
            </div>
          </div>
          <ul className="space-y-2.5 text-xs text-[#C4D1C9]">
            {hubs.map((hub) => (
              <li key={hub.id} className="rounded-xl bg-white/5 border border-white/10 p-3 space-y-1">
                <p className="text-sm font-semibold text-white">{hub.name.replace(/^Nairobi\s+/, '')}</p>
                <p className="flex items-start gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-[#F3A712] shrink-0 mt-0.5" />
                  <span>{hub.address}</span>
                </p>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-0.5">
                  <a
                    href={`tel:${hub.phone.replace(/\s+/g, '')}`}
                    className="inline-flex items-center gap-1 text-[#E6F3EC] hover:text-[#F3A712] transition-colors tabular-nums"
                  >
                    <Phone className="w-3 h-3" />
                    <span>{hub.phone}</span>
                  </a>
                  <span className="inline-flex items-center gap-1 text-[#9EB0A5]">
                    <Clock className="w-3 h-3" />
                    <span>{hub.hours}</span>
                  </span>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </div>

      {/* 4. Bottom Legal & Back-to-Top Bar */}
      <div className="border-t border-white/10 bg-[#101813]">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 pt-5 pb-24 md:py-5 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#9EB0A5]">
          <div className="text-center sm:text-left space-y-0.5">
            <p className="text-[#C4D1C9]">
              © {new Date().getFullYear()} Online Doorstep Supermarket. All rights reserved.
            </p>
            <p>
              Sample catalogue items are labelled for preview. M-Pesa Daraja operates in sandbox mode.
            </p>
          </div>
          <button
            type="button"
            onClick={scrollToTop}
            aria-label="Scroll back to top"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white/10 hover:bg-[#168447] text-white text-xs font-semibold border border-white/15 transition-colors cursor-pointer shrink-0"
          >
            <span>Back to top</span>
            <ArrowUp className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </footer>
  );
}
