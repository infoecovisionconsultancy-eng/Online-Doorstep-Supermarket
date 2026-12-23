import { useEffect, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Globe2,
  MessageCircle,
  Pause,
  Play,
  ShieldCheck,
  Sparkles,
  Tag,
  Truck,
} from 'lucide-react';
import type { AppRoute } from './Header';

const IMG_PANTRY = '/src/assets/images/cat_pantry_grains_1797751075599.jpg';
const IMG_PRODUCE = '/src/assets/images/cat_fresh_produce_1797751074930.jpg';
const IMG_ELECTRONICS = '/src/assets/images/cat_3d_electronics_bundle_1797846858251.jpg';
const IMG_DIASPORA = '/src/assets/images/hero_3d_supermarket_1797846856403.jpg';
const IMG_DELIVERY = '/src/assets/images/hero_grocery_banner_1797751074989.jpg';

const OFFICIAL_WA_DIASPORA =
  'https://wa.me/254701313210?text=Hello%20Online%20Doorstep%20Supermarket%2C%20I%20am%20ordering%20from%20abroad%20for%20delivery%20to%20family%20in%20Kenya.';

interface ReelItem {
  id: string;
  tag: string;
  badge: string;
  title: string;
  headline: string;
  caption: string;
  image: string;
  imageAlt: string;
  durationLabel: string;
  points: string[];
  ctaLabel: string;
  ctaKind: 'route' | 'whatsapp';
  route?: AppRoute;
  category?: string;
}

const DOORSTEP_REELS: ReelItem[] = [
  {
    id: 'affordable-charges',
    tag: 'Affordable Pricing',
    badge: 'KARIBU10 · 10% Off',
    title: 'Everyday Kenyan Value',
    headline: 'Fair shelf prices and transparent delivery charges—zero surprises at checkout.',
    caption:
      'Compare clearly labelled KSh prices across everyday staples, household packs, and seasonal offers designed for real family budgets.',
    image: IMG_PANTRY,
    imageAlt: 'Affordable Kenyan pantry grains, flour and household staples',
    durationLabel: 'Reel 01 / 05',
    points: [
      'Clear KSh item prices with promo code KARIBU10 on orders above KSh 1,000',
      'Upfront distance-based delivery fees calculated before you pay',
      'Value, Middle Class & Premium tier options to match every household budget',
    ],
    ctaLabel: 'Browse Affordable Deals',
    ctaKind: 'route',
    route: 'shop',
  },
  {
    id: 'quality-standards',
    tag: 'Quality Checked',
    badge: '20 Curated Aisles',
    title: 'High-Standard Commodities',
    headline: 'Fresh produce, chilled dairy, and inspected essentials packed with care.',
    caption:
      'Every basket is picked from trusted Kenyan suppliers and checked for freshness, sealed packaging, and clear expiry dates before dispatch.',
    image: IMG_PRODUCE,
    imageAlt: 'Fresh Kenyan vegetables and fruits sorted for quality delivery',
    durationLabel: 'Reel 02 / 05',
    points: [
      'Daily-sorted fruits, vegetables, eggs, bakery & chilled butcher cuts',
      'Batch and expiry visibility managed right from our store inventory system',
      'Clean, secure packing to keep dry goods and chilled items separated',
    ],
    ctaLabel: 'Shop Fresh Produce',
    ctaKind: 'route',
    route: 'shop',
    category: 'cat-produce',
  },
  {
    id: 'abroad-bridge',
    tag: 'Diaspora Bridge',
    badge: 'Worldwide → Kenya',
    title: 'Shop Home From Abroad',
    headline: 'Supporting family, students & projects in Kenya—from anywhere in the world.',
    caption:
      'Whether you live in the UK, US, Europe, Gulf, or across Africa, place one online order and we deliver groceries, hampers & supplies straight to your loved ones.',
    image: IMG_DIASPORA,
    imageAlt: 'Online Doorstep Supermarket basket prepared for family delivery in Kenya',
    durationLabel: 'Reel 03 / 05',
    points: [
      'Order groceries, school supplies, or festive hampers remotely in minutes',
      'Flexible payment coordination: M-Pesa, Bank Transfer, Card or Cash on Delivery',
      'Direct order assistance on WhatsApp & Call: +254701313210',
    ],
    ctaLabel: 'Order From Abroad on WhatsApp',
    ctaKind: 'whatsapp',
  },
  {
    id: 'tech-essentials',
    tag: 'Non-Food Standards',
    badge: 'Lipa Mdogo Mdogo',
    title: 'Tech, Home & Campus Gear',
    headline: 'Beyond groceries—phones, laptops, cables, furniture & music gear built to last.',
    caption:
      'Equip your Kenyan home, university student, office, or church band with genuine commodities and optional 4 or 5-month instalment plans.',
    image: IMG_ELECTRONICS,
    imageAlt: 'Electronics bundle including phones, laptops and accessories for Kenya',
    durationLabel: 'Reel 04 / 05',
    points: [
      'Phones, study laptops, power cables, appliances & sound equipment',
      'Transparent 4 or 5-month Lipa Mdogo Mdogo quotes on eligible items',
      'Official digital receipts saved to your customer account',
    ],
    ctaLabel: 'View Lipa Mdogo Mdogo',
    ctaKind: 'route',
    route: 'hire-purchase',
  },
  {
    id: 'nationwide-fulfilment',
    tag: 'Fast Fulfilment',
    badge: '24 Zones · 10 Counties',
    title: 'Reliable Doorstep Delivery',
    headline: 'Same-day Nairobi hub dispatch and coordinated deliveries across Kenya.',
    caption:
      'Powered by Kilimani Flagship, Westlands Hub, and Karen & Lang’ata Hub with live order tracking and PIN-verified handovers.',
    image: IMG_DELIVERY,
    imageAlt: 'Fresh grocery basket ready for doorstep delivery across Kenya',
    durationLabel: 'Reel 05 / 05',
    points: [
      'Nairobi hubs serving Kilimani, Westlands, Karen, Lang’ata & surrounding estates',
      'Reach across 24 delivery zones spanning 10 Kenyan counties',
      'Track prep, dispatch, rider assignment & delivery confirmation PIN online',
    ],
    ctaLabel: 'Explore All 20 Aisles',
    ctaKind: 'route',
    route: 'categories',
  },
];

const REEL_DURATION_MS = 6000;

interface DoorstepReelsShowcaseProps {
  onNavigate: (
    route: AppRoute,
    opts?: { category?: string; audience?: string; tier?: string; query?: string }
  ) => void;
}

export function DoorstepReelsShowcase({ onNavigate }: DoorstepReelsShowcaseProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(true);
  const [isHovered, setIsHovered] = useState(false);

  const activeReel = DOORSTEP_REELS[activeIndex];

  useEffect(() => {
    if (!isPlaying || isHovered) return;
    const timer = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % DOORSTEP_REELS.length);
    }, REEL_DURATION_MS);
    return () => window.clearInterval(timer);
  }, [isPlaying, isHovered]);

  const goPrev = () => {
    setActiveIndex((prev) => (prev - 1 + DOORSTEP_REELS.length) % DOORSTEP_REELS.length);
  };

  const goNext = () => {
    setActiveIndex((prev) => (prev + 1) % DOORSTEP_REELS.length);
  };

  return (
    <section
      aria-label="Online Doorstep Spotlight Reels"
      className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-12 scroll-mt-20"
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      {/* Section Header */}
      <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
        <div>
          <p className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#168447]">
            <Sparkles className="w-3.5 h-3.5 text-[#F3A712]" />
            Spotlight Reels · Kenya &amp; Abroad
          </p>
          <h2 className="mt-1 font-display text-2xl sm:text-3xl font-bold text-[#202A24] tracking-tight">
            Quality You Trust, Prices You Love—Delivered From Anywhere
          </h2>
          <p className="mt-1.5 text-sm text-[#526158] max-w-2xl">
            Watch why families, students, and diaspora shoppers rely on Online Doorstep Supermarket for affordable charges, high-standard commodities, and reliable doorstep service across Kenya.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setIsPlaying((p) => !p)}
            aria-pressed={!isPlaying}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#DDE7E0] bg-white text-xs font-semibold text-[#14452F] hover:bg-[#F2F7F4] cursor-pointer"
          >
            {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            <span>{isPlaying ? 'Pause Reels' : 'Play Reels'}</span>
          </button>
          <button
            type="button"
            onClick={goPrev}
            aria-label="Previous reel"
            className="w-9 h-9 rounded-xl border border-[#DDE7E0] bg-white text-[#202A24] hover:border-[#168447] hover:text-[#168447] inline-flex items-center justify-center cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={goNext}
            aria-label="Next reel"
            className="w-9 h-9 rounded-xl border border-[#DDE7E0] bg-white text-[#202A24] hover:border-[#168447] hover:text-[#168447] inline-flex items-center justify-center cursor-pointer"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Main Split Cinema Reel Stage */}
      <div className="grid lg:grid-cols-12 gap-6 items-stretch">
        {/* Left: Featured Vertical Story Reel Card */}
        <div className="lg:col-span-5 relative rounded-3xl overflow-hidden bg-[#14452F] min-h-[460px] sm:min-h-[500px] shadow-md group">
          <img
            key={activeReel.id}
            src={activeReel.image}
            alt={activeReel.imageAlt}
            className="absolute inset-0 w-full h-full object-cover transition-transform duration-700 scale-[1.03] group-hover:scale-[1.07]"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#0B2217]/95 via-[#0B2217]/40 to-[#0B2217]/45" />

          {/* Top Progress Bars + Tag */}
          <div className="relative z-10 p-4 sm:p-5 space-y-3">
            <div className="grid grid-cols-5 gap-1.5" role="tablist" aria-label="Spotlight reel progress">
              {DOORSTEP_REELS.map((r, idx) => (
                <button
                  key={r.id}
                  type="button"
                  role="tab"
                  aria-selected={idx === activeIndex}
                  aria-label={`Play reel: ${r.title}`}
                  onClick={() => setActiveIndex(idx)}
                  className="h-1.5 rounded-full overflow-hidden bg-white/30 cursor-pointer"
                >
                  <span
                    className={`block h-full rounded-full transition-all duration-300 ${
                      idx < activeIndex
                        ? 'w-full bg-[#F3A712]'
                        : idx === activeIndex
                          ? 'w-full bg-white'
                          : 'w-0 bg-white'
                    }`}
                  />
                </button>
              ))}
            </div>

            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/15 backdrop-blur-xs border border-white/25 text-[11px] font-bold text-white">
                <span className="w-2 h-2 rounded-full bg-[#F3A712]" />
                {activeReel.tag}
              </span>
              <span className="font-mono text-[11px] font-semibold text-white/90 bg-black/30 px-2.5 py-1 rounded-full">
                {activeReel.durationLabel}
              </span>
            </div>
          </div>

          {/* Bottom Reel Caption & Action */}
          <div className="absolute bottom-0 inset-x-0 z-10 p-5 sm:p-6 text-white space-y-3">
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#F3A712] text-[#202A24] text-[11px] font-extrabold">
              {activeReel.badge}
            </span>
            <h3 className="font-display text-2xl sm:text-3xl font-bold leading-tight">
              {activeReel.title}
            </h3>
            <p className="text-sm text-white/90 leading-relaxed">{activeReel.headline}</p>
            <div className="pt-1 flex flex-wrap items-center gap-2.5">
              {activeReel.ctaKind === 'whatsapp' ? (
                <a
                  href={OFFICIAL_WA_DIASPORA}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#168447] hover:bg-[#19944F] text-white text-xs font-bold shadow-xs transition-colors"
                >
                  <MessageCircle className="w-4 h-4" />
                  <span>{activeReel.ctaLabel}</span>
                </a>
              ) : (
                <button
                  type="button"
                  onClick={() =>
                    onNavigate(
                      activeReel.route || 'shop',
                      activeReel.category ? { category: activeReel.category } : undefined
                    )
                  }
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white text-[#14452F] hover:bg-[#E6F3EC] text-xs font-bold shadow-xs transition-colors cursor-pointer"
                >
                  <span>{activeReel.ctaLabel}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              )}
              <button
                type="button"
                onClick={goNext}
                className="inline-flex items-center gap-1 px-3 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 border border-white/25 text-white text-xs font-semibold cursor-pointer"
              >
                <span>Next Reel</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>

        {/* Right: Reel Breakdown + Kenya & Abroad Bridge Panel */}
        <div className="lg:col-span-7 flex flex-col gap-5 justify-between">
          {/* Active Reel Detail Card */}
          <div className="bg-white border border-[#DDE7E0] rounded-3xl p-6 sm:p-7 shadow-xs space-y-5 flex-1 flex flex-col justify-between">
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-bold uppercase tracking-wider text-[#168447]">
                  Now Showing · {activeReel.tag}
                </p>
                <span className="text-[11px] font-medium text-[#526158]">
                  Online Doorstep Supermarket · Kenya
                </span>
              </div>
              <h3 className="font-display text-xl sm:text-2xl font-bold text-[#202A24]">
                {activeReel.headline}
              </h3>
              <p className="text-sm text-[#526158] leading-relaxed">{activeReel.caption}</p>

              <ul className="space-y-2.5 pt-1">
                {activeReel.points.map((point) => (
                  <li key={point} className="flex items-start gap-2.5 text-sm text-[#202A24]">
                    <CheckCircle2 className="w-4 h-4 text-[#168447] shrink-0 mt-0.5" />
                    <span>{point}</span>
                  </li>
                ))}
              </ul>
            </div>

            {/* 3 Core Promise Strip */}
            <div className="grid sm:grid-cols-3 gap-3 pt-4 border-t border-[#E8EFEA]">
              <div className="flex items-start gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-[#E6F3EC] text-[#168447] flex items-center justify-center shrink-0">
                  <Tag className="w-4 h-4" />
                </div>
                <div>
                  <p className="text-xs font-bold text-[#202A24]">Affordable Charges</p>
                  <p className="text-[11px] text-[#526158]">Transparent KSh &amp; zone fees</p>
                </div>
              </div>
              <div className="flex items-start gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-[#FEF3C7] text-[#B45309] flex items-center justify-center shrink-0">
                  <ShieldCheck className="w-4 h-4" />
                </div>
                <div>
                  <p className="text-xs font-bold text-[#202A24]">High Standards</p>
                  <p className="text-[11px] text-[#526158]">Freshness &amp; quality checked</p>
                </div>
              </div>
              <div className="flex items-start gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-[#E6F3EC] text-[#14452F] flex items-center justify-center shrink-0">
                  <Truck className="w-4 h-4" />
                </div>
                <div>
                  <p className="text-xs font-bold text-[#202A24]">10 Counties</p>
                  <p className="text-[11px] text-[#526158]">24 Kenyan delivery zones</p>
                </div>
              </div>
            </div>
          </div>

          {/* Bridging Online Business From Abroad Card */}
          <div className="bg-gradient-to-r from-[#14452F] to-[#168447] text-white rounded-3xl p-6 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="space-y-1.5 max-w-xl">
                <p className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#FDE08D]">
                  <Globe2 className="w-3.5 h-3.5" />
                  Bridging Kenya &amp; the Diaspora
                </p>
                <h3 className="font-display text-lg sm:text-xl font-bold">
                  Living Abroad? Shop &amp; Deliver Directly to Family in Kenya
                </h3>
                <p className="text-xs text-white/85 leading-relaxed">
                  Order online from the UK, US, Europe, Gulf, or anywhere worldwide. We pack quality groceries, hampers, school gear, and essentials and deliver straight to your loved ones’ doorstep.
                </p>
              </div>
              <a
                href={OFFICIAL_WA_DIASPORA}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#F3A712] text-[#202A24] text-xs font-extrabold hover:bg-[#F7B93E] shrink-0 transition-colors"
              >
                <MessageCircle className="w-4 h-4" />
                <span>WhatsApp +254701313210</span>
              </a>
            </div>

            <div className="mt-4 pt-4 border-t border-white/15 grid sm:grid-cols-3 gap-3 text-[11px]">
              <div className="flex items-center gap-2">
                <span className="w-5 h-5 rounded-full bg-white/15 text-[#FDE08D] font-bold inline-flex items-center justify-center shrink-0">
                  1
                </span>
                <span className="text-white/90">Pick items online from any country</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-5 h-5 rounded-full bg-white/15 text-[#FDE08D] font-bold inline-flex items-center justify-center shrink-0">
                  2
                </span>
                <span className="text-white/90">Pay via M-Pesa, Bank, Card or COD</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-5 h-5 rounded-full bg-white/15 text-[#FDE08D] font-bold inline-flex items-center justify-center shrink-0">
                  3
                </span>
                <span className="text-white/90">PIN-verified doorstep delivery in Kenya</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 5 Clickable Reel Thumbnails Strip */}
      <div className="mt-5 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        {DOORSTEP_REELS.map((reel, idx) => {
          const active = idx === activeIndex;
          return (
            <button
              key={reel.id}
              type="button"
              onClick={() => setActiveIndex(idx)}
              className={`group relative rounded-2xl overflow-hidden aspect-[4/3] text-left cursor-pointer border-2 transition-all ${
                active
                  ? 'border-[#168447] ring-2 ring-[#168447]/25 shadow-sm'
                  : 'border-transparent hover:border-[#168447]/45 opacity-85 hover:opacity-100'
              }`}
            >
              <img
                src={reel.image}
                alt={reel.title}
                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/25 to-transparent" />
              <div className="absolute top-2.5 right-2.5 w-6 h-6 rounded-full bg-white/25 backdrop-blur-xs text-white flex items-center justify-center">
                {active && isPlaying ? (
                  <Pause className="w-3 h-3" />
                ) : (
                  <Play className="w-3 h-3 fill-current" />
                )}
              </div>
              <div className="absolute bottom-2.5 inset-x-2.5 text-white">
                <p className="text-[10px] font-bold text-[#FDE08D] uppercase tracking-wide">
                  {reel.tag}
                </p>
                <p className="text-xs font-bold leading-tight mt-0.5 line-clamp-1">{reel.title}</p>
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
}
