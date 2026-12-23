import {
  Award,
  CheckCircle2,
  CreditCard,
  Globe,
  MapPin,
  Search,
  ShoppingBag,
  Smartphone,
  Sparkles,
  Tag,
  Truck,
} from 'lucide-react';

type LogoKey =
  | 'jumia'
  | 'kilimall'
  | 'jiji'
  | 'glovo'
  | 'shopify'
  | 'woocommerce'
  | 'truehost'
  | 'carrefour'
  | 'naivas'
  | 'quickmart';

interface PartnerLogoItem {
  key: LogoKey;
  name: string;
  sublabel: string;
  group: 'Online Platform' | 'Online Supermarket';
  wordmarkColor: string;
  accentBg: string;
}

const ALL_ONLINE_BUSINESS_LOGOS: PartnerLogoItem[] = [
  {
    key: 'jumia',
    name: 'Jumia Kenya',
    sublabel: 'General Marketplace',
    group: 'Online Platform',
    wordmarkColor: '#202A24',
    accentBg: '#FFF4E8',
  },
  {
    key: 'kilimall',
    name: 'Kilimall',
    sublabel: 'Online Marketplace',
    group: 'Online Platform',
    wordmarkColor: '#C62828',
    accentBg: '#FDECEC',
  },
  {
    key: 'jiji',
    name: 'Jiji Kenya',
    sublabel: 'Classified Marketplace',
    group: 'Online Platform',
    wordmarkColor: '#1E8E2E',
    accentBg: '#ECF9EE',
  },
  {
    key: 'glovo',
    name: 'Glovo',
    sublabel: 'Delivery Platform',
    group: 'Online Platform',
    wordmarkColor: '#008A6E',
    accentBg: '#FFF8D6',
  },
  {
    key: 'shopify',
    name: 'Shopify',
    sublabel: 'Online Store Builder',
    group: 'Online Platform',
    wordmarkColor: '#2F611E',
    accentBg: '#EEF6E9',
  },
  {
    key: 'woocommerce',
    name: 'WooCommerce',
    sublabel: 'Custom Online Stores',
    group: 'Online Platform',
    wordmarkColor: '#6B3FA0',
    accentBg: '#F4EEF9',
  },
  {
    key: 'truehost',
    name: 'Truehost Kenya',
    sublabel: 'Website & Hosting',
    group: 'Online Platform',
    wordmarkColor: '#0369A1',
    accentBg: '#EAF5FC',
  },
  {
    key: 'carrefour',
    name: 'Carrefour Kenya',
    sublabel: 'Online Supermarket',
    group: 'Online Supermarket',
    wordmarkColor: '#004E9E',
    accentBg: '#EEF4FB',
  },
  {
    key: 'naivas',
    name: 'Naivas Online',
    sublabel: 'Online Supermarket',
    group: 'Online Supermarket',
    wordmarkColor: '#00843D',
    accentBg: '#FFF5EC',
  },
  {
    key: 'quickmart',
    name: 'Quickmart Q-Soko',
    sublabel: 'Online Supermarket',
    group: 'Online Supermarket',
    wordmarkColor: '#006837',
    accentBg: '#EDF7F1',
  },
];

function BrandLogoMark({ logoKey }: { logoKey: LogoKey }) {
  switch (logoKey) {
    case 'jumia':
      return (
        <svg viewBox="0 0 48 48" className="w-11 h-11 shrink-0" aria-hidden="true">
          <circle cx="24" cy="24" r="22" fill="#F68B1E" />
          <path
            d="M24 10.5l3.9 8.1 8.9 1.2-6.5 6.2 1.6 8.9L24 30.6l-7.9 4.3 1.6-8.9-6.5-6.2 8.9-1.2L24 10.5z"
            fill="#FFFFFF"
          />
        </svg>
      );
    case 'kilimall':
      return (
        <svg viewBox="0 0 48 48" className="w-11 h-11 shrink-0" aria-hidden="true">
          <rect x="3" y="3" width="42" height="42" rx="12" fill="#E52D27" />
          <path
            d="M16 17c0-4.4 3.6-8 8-8s8 3.6 8 8"
            fill="none"
            stroke="#FFFFFF"
            strokeWidth="3.2"
            strokeLinecap="round"
          />
          <rect x="11" y="16" width="26" height="21" rx="5" fill="#FFFFFF" />
          <path
            d="M19 21v11M28.5 21L21 26.8l8 5.2"
            stroke="#E52D27"
            strokeWidth="3.2"
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
          />
        </svg>
      );
    case 'jiji':
      return (
        <svg viewBox="0 0 48 48" className="w-11 h-11 shrink-0" aria-hidden="true">
          <rect x="3" y="3" width="42" height="42" rx="12" fill="#3DB83A" />
          <path
            d="M17 15v15a4 4 0 01-4 4"
            stroke="#FFFFFF"
            strokeWidth="4"
            strokeLinecap="round"
            fill="none"
          />
          <path
            d="M25 20v10"
            stroke="#FFFFFF"
            strokeWidth="4"
            strokeLinecap="round"
            fill="none"
          />
          <circle cx="25" cy="14" r="2.4" fill="#FFFFFF" />
          <path
            d="M33 20v10a4 4 0 01-4 4"
            stroke="#FFFFFF"
            strokeWidth="4"
            strokeLinecap="round"
            fill="none"
          />
          <circle cx="33" cy="14" r="2.4" fill="#FFFFFF" />
        </svg>
      );
    case 'glovo':
      return (
        <svg viewBox="0 0 48 48" className="w-11 h-11 shrink-0" aria-hidden="true">
          <circle cx="24" cy="24" r="22" fill="#FFC244" />
          <path
            d="M24 10c-5.8 0-10.4 4.5-10.4 10.1 0 7.1 8.5 14.5 9.7 15.6a1.1 1.1 0 001.4 0c1.2-1.1 9.7-8.5 9.7-15.6C34.4 14.5 29.8 10 24 10z"
            fill="#00A082"
          />
          <circle cx="24" cy="20" r="4.2" fill="#FFC244" />
        </svg>
      );
    case 'shopify':
      return (
        <svg viewBox="0 0 48 48" className="w-11 h-11 shrink-0" aria-hidden="true">
          <rect x="3" y="3" width="42" height="42" rx="12" fill="#5E8E3E" />
          <path
            d="M17.5 16c0-4 2.9-7 6.5-7s6.5 3 6.5 7"
            fill="none"
            stroke="#D9F0B8"
            strokeWidth="3"
            strokeLinecap="round"
          />
          <path
            d="M11 16h26l-2.2 21.5a2 2 0 01-2 1.8H15.2a2 2 0 01-2-1.8L11 16z"
            fill="#95BF47"
          />
          <path
            d="M28.2 22.8c-1.2-.8-2.9-1.2-4.6-1.2-2.4 0-3.9 1.1-3.9 2.7 0 3.7 8.4 2 8.4 6.6 0 2.5-2.1 4-5.2 4-2.1 0-3.9-.6-5.1-1.5"
            fill="none"
            stroke="#FFFFFF"
            strokeWidth="3.2"
            strokeLinecap="round"
          />
        </svg>
      );
    case 'woocommerce':
      return (
        <svg viewBox="0 0 48 48" className="w-11 h-11 shrink-0" aria-hidden="true">
          <rect x="3" y="7" width="42" height="29" rx="9" fill="#7F54B3" />
          <path d="M29 35l7 7-1.5-8z" fill="#7F54B3" />
          <path
            d="M9.5 17l3.2 10.5L16 19l3.3 8.5L22.5 17"
            fill="none"
            stroke="#FFFFFF"
            strokeWidth="2.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="28.3" cy="22.3" r="3.8" fill="none" stroke="#FFFFFF" strokeWidth="2.7" />
          <circle cx="38.2" cy="22.3" r="3.8" fill="none" stroke="#FFFFFF" strokeWidth="2.7" />
        </svg>
      );
    case 'truehost':
      return (
        <svg viewBox="0 0 48 48" className="w-11 h-11 shrink-0" aria-hidden="true">
          <rect x="3" y="3" width="42" height="42" rx="12" fill="#0284C7" />
          <path
            d="M15.5 32h18a6.5 6.5 0 001.4-12.8A9 9 0 0017.5 17a7.5 7.5 0 00-2 15z"
            fill="#FFFFFF"
          />
          <path
            d="M24 27.5v-8m0 0l-3.5 3.5M24 19.5l3.5 3.5"
            stroke="#0284C7"
            strokeWidth="2.8"
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
          />
        </svg>
      );
    case 'carrefour':
      return (
        <svg viewBox="0 0 48 48" className="w-11 h-11 shrink-0" aria-hidden="true">
          <rect x="3" y="3" width="42" height="42" rx="12" fill="#FFFFFF" stroke="#D7E2EE" strokeWidth="2" />
          <path d="M22.5 13L11.5 24l11 11-3.5-11 3.5-11z" fill="#E30613" />
          <path d="M25.5 13l11 11-11 11 3.5-11-3.5-11z" fill="#004E9E" />
          <path
            d="M27.8 20.5c-1.1-1.3-2.5-1.9-3.9-1.9-2.8 0-4.9 2.2-4.9 5.4s2.1 5.4 4.9 5.4c1.4 0 2.8-.6 3.9-1.9"
            fill="none"
            stroke="#FFFFFF"
            strokeWidth="2.6"
            strokeLinecap="round"
          />
        </svg>
      );
    case 'naivas':
      return (
        <svg viewBox="0 0 48 48" className="w-11 h-11 shrink-0" aria-hidden="true">
          <rect x="3" y="3" width="42" height="42" rx="12" fill="#00843D" />
          <path
            d="M14 33V15l20 18V15"
            fill="none"
            stroke="#FFFFFF"
            strokeWidth="4.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="35.5" cy="12.5" r="4.5" fill="#F58220" />
        </svg>
      );
    case 'quickmart':
      return (
        <svg viewBox="0 0 48 48" className="w-11 h-11 shrink-0" aria-hidden="true">
          <rect x="3" y="3" width="42" height="42" rx="12" fill="#006837" />
          <circle cx="22.5" cy="22.5" r="10.5" fill="none" stroke="#FFFFFF" strokeWidth="4.2" />
          <path
            d="M28.5 28.5l6.5 6.5"
            stroke="#ED1C24"
            strokeWidth="4.8"
            strokeLinecap="round"
          />
          <circle cx="22.5" cy="22.5" r="3.4" fill="#F3A712" />
        </svg>
      );
  }
}

const SUPERMARKET_PILLARS = [
  {
    key: 'carrefour' as LogoKey,
    name: 'Carrefour Kenya',
    tag: 'Premium Benchmark',
    pillar: 'Carrefour-inspired: Premium website experience',
    bullets: [
      'Extensive product catalogue & crisp imagery',
      'Express & scheduled delivery choices',
      'Multiple payments & loyalty perks',
    ],
  },
  {
    key: 'naivas' as LogoKey,
    name: 'Naivas Online',
    tag: 'Local Market Benchmark',
    pillar: 'Naivas-inspired: Affordable everyday shopping',
    bullets: [
      'Wide selection of Kenyan groceries & staples',
      'Fresh produce & household essentials',
      'Mobile-friendly convenience ordering',
    ],
  },
  {
    key: 'quickmart' as LogoKey,
    name: 'Quickmart Q-Soko',
    tag: 'Digital Shopping Benchmark',
    pillar: 'Quickmart-inspired: M-Pesa & mobile shopping',
    bullets: [
      'Streamlined M-Pesa-oriented checkout',
      'Branch-linked stock & home delivery',
      'Integrated rewards & digital offers',
    ],
  },
];

const COMPARISON_ROWS: Array<{
  feature: string;
  carrefour: string;
  naivas: string;
  quickmart: string;
  doorstep: string;
}> = [
  { feature: 'Online shopping', carrefour: 'Yes', naivas: 'Yes', quickmart: 'Yes', doorstep: 'Yes' },
  { feature: 'Grocery categories', carrefour: 'Yes', naivas: 'Yes', quickmart: 'Yes', doorstep: '20 Aisles' },
  { feature: 'Mobile app / PWA', carrefour: 'Yes', naivas: 'Yes', quickmart: 'Q-Soko', doorstep: 'Web + Mobile' },
  { feature: 'M-Pesa checkout', carrefour: 'Supported', naivas: 'Verify at checkout', quickmart: 'Yes', doorstep: 'Daraja STK' },
  { feature: 'Home delivery', carrefour: 'Yes', naivas: 'Yes', quickmart: 'Yes', doorstep: '10 Counties' },
  { feature: 'Loyalty & offers', carrefour: 'Yes', naivas: 'Offers & promos', quickmart: 'Yes', doorstep: 'Points + KARIBU10' },
];

const FIVE_ADVANTAGES = [
  { icon: Search, title: 'Smart shopping', desc: 'Fast search, aisle filters & barcode lookup' },
  { icon: Tag, title: 'Affordable prices', desc: 'Clear everyday pricing & special offers' },
  { icon: CreditCard, title: 'M-Pesa integration', desc: 'Daraja STK Push, bank & cash options' },
  { icon: Truck, title: 'Fast fulfilment', desc: 'Transparent fees across Nairobi & Kenya' },
  { icon: Award, title: 'Customer loyalty', desc: 'Points, repeat baskets & festive rewards' },
];

interface KenyaEcosystemShowcaseProps {
  compact?: boolean;
}

export function KenyaEcosystemShowcase({ compact = false }: KenyaEcosystemShowcaseProps) {
  return (
    <section
      aria-label="Our Partners Online Business"
      className={
        compact
          ? 'space-y-5 scroll-mt-20'
          : 'max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8 scroll-mt-20'
      }
    >
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#168447]">
            <Globe className="w-3.5 h-3.5" />
            Kenya Online Commerce Network · 2026
          </p>
          <h2 className="mt-1.5 font-display text-2xl sm:text-3xl font-bold text-[#202A24] tracking-tight">
            Our Partners Online Business
          </h2>
          <p className="mt-1.5 text-sm text-[#526158] max-w-2xl">
            Bringing together Kenya’s leading online business platforms and supermarket benchmarks—combining Carrefour’s polish, Naivas’s everyday affordability, and Quickmart Q-Soko’s M-Pesa convenience.
          </p>
        </div>
        {!compact && (
          <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#E6F3EC] border border-[#B8DEC6] text-xs font-semibold text-[#116A39]">
            <MapPin className="w-3.5 h-3.5" />
            Serving Nairobi &amp; 10 Kenyan Counties
          </div>
        )}
      </div>

      {/* Unified Non-Clickable Logo Wall (All 10 Combined) */}
      <div className="bg-white border border-[#DDE7E0] rounded-2xl p-5 sm:p-6 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-5 pb-3 border-b border-[#EDF2EE]">
          <h3 className="text-xs font-bold uppercase tracking-wider text-[#14452F] flex items-center gap-1.5">
            <ShoppingBag className="w-3.5 h-3.5 text-[#168447]" />
            Our Partners Online Business — 7 Platforms &amp; 3 Supermarkets
          </h3>
          <span className="text-[11px] font-medium text-[#64748B]">
            Logo showcase · Links deactivated
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3.5">
          {ALL_ONLINE_BUSINESS_LOGOS.map((item) => (
            <div
              key={item.key}
              className="flex flex-col items-center justify-center text-center px-3 py-4 rounded-xl border border-[#E6ECE8] select-none"
              style={{ backgroundColor: item.accentBg }}
            >
              <BrandLogoMark logoKey={item.key} />
              <span
                className="mt-2.5 font-display text-sm font-extrabold tracking-tight leading-tight"
                style={{ color: item.wordmarkColor }}
              >
                {item.name}
              </span>
              <span className="mt-0.5 text-[10px] font-semibold text-[#526158] leading-snug">
                {item.sublabel}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Three Strategic Learning Pillars (Non-Clickable) */}
      <div className="grid md:grid-cols-3 gap-4">
        {SUPERMARKET_PILLARS.map((s) => (
          <div
            key={s.name}
            className="bg-white border border-[#DDE7E0] rounded-2xl p-5 flex flex-col justify-between gap-4"
          >
            <div>
              <div className="flex items-center gap-3">
                <BrandLogoMark logoKey={s.key} />
                <div>
                  <h3 className="font-display text-base font-bold text-[#202A24]">{s.name}</h3>
                  <p className="text-[11px] font-semibold text-[#526158]">{s.tag}</p>
                </div>
              </div>

              <p className="mt-3.5 text-xs font-bold text-[#14452F] bg-[#E6F3EC] rounded-lg px-3 py-1.5">
                {s.pillar}
              </p>

              <ul className="mt-3 space-y-1.5 text-xs text-[#526158]">
                {s.bullets.map((b) => (
                  <li key={b} className="flex items-start gap-2">
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#168447] shrink-0 mt-0.5" />
                    <span>{b}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        ))}
      </div>

      {/* 5 Competitive Advantages Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        {FIVE_ADVANTAGES.map((a) => {
          const Icon = a.icon;
          return (
            <div
              key={a.title}
              className="bg-[#14452F] text-white rounded-xl p-4 flex flex-col gap-2"
            >
              <div className="w-8 h-8 rounded-lg bg-white/12 flex items-center justify-center text-[#F3A712]">
                <Icon className="w-4 h-4" />
              </div>
              <p className="text-xs font-bold">{a.title}</p>
              <p className="text-[11px] text-white/75 leading-snug">{a.desc}</p>
            </div>
          );
        })}
      </div>

      {/* Comparison Matrix */}
      <div className="bg-white border border-[#DDE7E0] rounded-2xl overflow-x-auto">
        <div className="px-5 py-3.5 border-b border-[#E6ECE8] bg-[#FAFDFB] flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-xs font-bold text-[#202A24] flex items-center gap-1.5">
            <ShoppingBag className="w-3.5 h-3.5 text-[#168447]" />
            Kenya Online Supermarket Feature Comparison
          </h3>
          <span className="inline-flex items-center gap-1 text-[11px] text-[#526158]">
            <Smartphone className="w-3.5 h-3.5 text-[#168447]" /> Mobile-first · Doorstep fulfilment
          </span>
        </div>
        <table className="w-full text-left text-xs min-w-[600px]">
          <thead className="border-b border-[#E6ECE8] text-[#526158] bg-white">
            <tr>
              <th className="p-3.5 font-semibold">Feature</th>
              <th className="p-3.5 font-semibold">Carrefour</th>
              <th className="p-3.5 font-semibold">Naivas</th>
              <th className="p-3.5 font-semibold">Quickmart</th>
              <th className="p-3.5 font-bold text-[#168447] bg-[#E6F3EC]/60">Online Doorstep</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E6ECE8]">
            {COMPARISON_ROWS.map((row) => (
              <tr key={row.feature} className="hover:bg-[#FAFDFB]">
                <td className="p-3.5 font-medium text-[#202A24]">{row.feature}</td>
                <td className="p-3.5 text-[#526158]">{row.carrefour}</td>
                <td className="p-3.5 text-[#526158]">{row.naivas}</td>
                <td className="p-3.5 text-[#526158]">{row.quickmart}</td>
                <td className="p-3.5 font-bold text-[#116A39] bg-[#E6F3EC]/45">
                  <span className="inline-flex items-center gap-1">
                    <Sparkles className="w-3 h-3 text-[#F3A712]" />
                    {row.doorstep}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <p className="text-[11px] text-[#64748B] leading-relaxed">
        All brand names and custom emblem marks displayed under Our Partners Online Business represent Kenya’s wider digital commerce ecosystem and supermarket benchmarks referenced for service quality and market comparison. Respective trademarks belong to their owners and do not imply formal legal affiliation or endorsement.
      </p>
    </section>
  );
}
