import { useMemo, useState } from 'react';
import { ArrowRight, BookOpen, CheckCircle2, Clock, MapPin, Search, ShieldCheck, Star, Truck } from 'lucide-react';
import type { Category, DeliveryZone, PublicProduct } from '../shared/types';
import type { AppRoute } from './Header';
import { ProductCard } from './ProductCard';
import { FestiveSeasonShowcase } from './FestiveSeason';
import { DoorstepReelsShowcase } from './DoorstepReelsShowcase';
import { KenyaEcosystemShowcase } from './KenyaEcosystemShowcase';
import { pickHomeHighlights } from '../utils/reporting';

const HERO_IMG = '/src/assets/images/hero_grocery_banner_1797751074989.jpg';
const IMG_PRODUCE = '/src/assets/images/cat_fresh_produce_1797751074930.jpg';
const IMG_DAIRY = '/src/assets/images/cat_dairy_bakery_1797751075199.jpg';
const IMG_PANTRY = '/src/assets/images/cat_pantry_grains_1797751075599.jpg';
const IMG_MEAT = '/src/assets/images/cat_meat_beverages_1797751077143.jpg';
const IMG_HOME = '/src/assets/images/cat_household_care_1797751076525.jpg';
const IMG_FURNITURE = '/src/assets/images/cat_furniture_home_1797756664486.jpg';
const IMG_ELECTRONICS = '/src/assets/images/cat_3d_electronics_bundle_1797846858251.jpg';
const IMG_3D_PHONES = '/src/assets/images/cat_3d_phones_1797846854326.jpg';
const IMG_3D_LAPTOPS = '/src/assets/images/cat_3d_laptops_1797846855074.jpg';
const IMG_3D_ACCESSORIES = '/src/assets/images/cat_3d_accessories_1797846856253.jpg';
const IMG_3D_SPORTS = '/src/assets/images/cat_3d_sports_1797846856886.jpg';
const IMG_3D_CABLES = '/src/assets/images/cat_3d_power_cables_1797848467375.jpg';
const IMG_3D_MUSIC = '/src/assets/images/cat_3d_music_band_1797848469070.jpg';
const IMG_UNIFORMS = '/src/assets/images/cat_school_uniforms_1798022523622.jpg';
const IMG_LAB = '/src/assets/images/cat_lab_apparatus_1798022522785.jpg';
const IMG_BOOKS = '/src/assets/images/cat_books_textbooks_1798022525934.jpg';
const IMG_SMART_TVS = '/src/assets/images/cat_smart_tvs_1798022781693.jpg';
const IMG_WOOFERS = '/src/assets/images/cat_woofers_hoofers_1798022780372.jpg';
const IMG_CYBER_CAFE = '/src/assets/images/cat_cyber_cafe_electronics_1798022781046.jpg';
const IMG_ENERGY = '/src/assets/images/cat_energy_solar_1798443885638.jpg';
const IMG_FASHION = '/src/assets/images/cat_fashion_lifestyle_1798443885745.jpg';
const IMG_AUTO_OFFICE = '/src/assets/images/cat_auto_business_1798443885750.jpg';
const IMG_WELLNESS = '/src/assets/images/cat_health_wellness_1798443886546.jpg';
import { KENYA_AUDIENCE_DIRECTORY } from '../utils/audiences';
import { MARKET_TIERS } from '../utils/marketTiers';
import { JAN_2027_PRIORITY_COLLECTIONS } from '../utils/catalogue2027Insights';

interface HomeViewProps {
  products: PublicProduct[];
  categories: Category[];
  zones: DeliveryZone[];
  selectedZoneId: string;
  wishlistIds: string[];
  onSelectZone: (zoneId: string) => void;
  onAdd: (product: PublicProduct) => void;
  onToggleWishlist: (productId: string) => void;
  onOpenDetail: (product: PublicProduct) => void;
  onNavigate: (
    route: AppRoute,
    opts?: { category?: string; audience?: string; tier?: string; query?: string; policyTab?: string; dashboardRole?: 'customer' | 'sales' | 'admin' }
  ) => void;
}

const FEATURED_AISLES = [
  { label: 'Fruits and vegetables', catId: 'cat-produce', countText: 'Harvested daily', img: IMG_PRODUCE },
  { label: 'Dairy and eggs', catId: 'cat-dairy-eggs', countText: 'Chilled & farm fresh', img: IMG_DAIRY },
  { label: 'Cereals and dry foods', catId: 'cat-cereals-dry', countText: 'Kenyan pantry staples', img: IMG_PANTRY },
  { label: 'Meat, poultry and fish', catId: 'cat-meat-fish', countText: 'Butcher & chilled cuts', img: IMG_MEAT },
  { label: 'Cleaning and household', catId: 'cat-clean', countText: 'Home essentials', img: IMG_HOME },
];

export function HomeView({
  products,
  categories,
  zones,
  selectedZoneId,
  wishlistIds,
  onSelectZone,
  onAdd,
  onToggleWishlist,
  onOpenDetail,
  onNavigate,
}: HomeViewProps) {
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [heroSearch, setHeroSearch] = useState('');
  const highlights = useMemo(() => pickHomeHighlights(products, 4), [products]);
  const activeZones = zones.filter((z) => z.active);
  const currentZone = activeZones.find((z) => z.id === selectedZoneId) ?? activeZones[0];
  const activeCountyCount = new Set(activeZones.map((z) => z.county)).size;

  const handleHeroSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onNavigate('shop', { query: heroSearch.trim() });
  };

  return (
    <div>
      {/* Colourful Merry Christmas & Happy New Year 2027 Customer Showcase */}
      <FestiveSeasonShowcase onNavigate={onNavigate} />

      {/* Editorial Hero Split */}
      <section className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 pt-8 pb-10">
        <div className="grid lg:grid-cols-12 gap-8 items-stretch">
          <div className="lg:col-span-5 flex flex-col justify-center py-4 lg:py-8">
            <p className="text-sm font-semibold text-[#168447]">
              Your Needs, Our Priority — Delivered to Your Doorstep.
            </p>
            <h1 className="mt-2.5 font-display text-[clamp(2.15rem,3.5vw,3.3rem)] font-bold leading-[1.08] tracking-tight text-[#202A24]">
              Freshness Delivered to Your Doorstep.
            </h1>
            <p className="mt-3.5 text-[15px] leading-relaxed text-[#526158] max-w-[46ch]">
              Same-day groceries in Nairobi, plus Furniture, Electronics, Laptops &amp; Music Gear shipped across {activeCountyCount} Kenyan counties.
            </p>

            {/* Quick Storefront Search */}
            <form onSubmit={handleHeroSearchSubmit} className="mt-5 max-w-md flex items-stretch gap-2">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-[#526158] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={heroSearch}
                  onChange={(e) => setHeroSearch(e.target.value)}
                  placeholder="Search groceries, brands and products..."
                  aria-label="Search groceries, brands and products"
                  className="w-full h-11 pl-9 pr-3 rounded-lg border border-[#DDE7E0] bg-white text-sm text-[#202A24] focus:border-[#168447]"
                />
              </div>
              <button
                type="submit"
                className="px-4 h-11 rounded-lg bg-[#F3A712] text-[#202A24] text-sm font-bold hover:bg-[#DD940B] transition-colors shrink-0 cursor-pointer"
              >
                Search
              </button>
            </form>

            {/* Zone Selector */}
            <div className="mt-4 max-w-md">
              <label htmlFor="hero-zone-select" className="block text-xs font-medium text-[#526158] mb-1.5">
                Delivery location ({activeZones.length} zones · {activeCountyCount} counties)
              </label>
              <div className="relative flex items-center">
                <MapPin className="w-4 h-4 text-[#168447] absolute left-3 pointer-events-none" />
                <select
                  id="hero-zone-select"
                  value={currentZone?.id ?? ''}
                  onChange={(e) => onSelectZone(e.target.value)}
                  className="w-full h-11 pl-9 pr-8 rounded-lg border border-[#DDE7E0] bg-white text-sm text-[#202A24] focus:border-[#168447]"
                >
                  {activeZones.map((z) => (
                    <option key={z.id} value={z.id}>
                      {z.county === 'Nairobi' ? z.name : `${z.county} — ${z.name}`} ({z.etaWindow})
                    </option>
                  ))}
                </select>
              </div>
              {currentZone && (
                <p className="mt-1.5 text-xs text-[#526158] tabular-nums">
                  Delivery KSh {currentZone.fee} · Free over KSh {currentZone.freeDeliveryThreshold.toLocaleString('en-KE')}
                </p>
              )}
            </div>

            <div className="mt-6 flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={() => onNavigate('shop')}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-[#168447] text-white text-sm font-semibold hover:bg-[#116A39] transition-colors cursor-pointer shadow-xs"
              >
                <span>Shop now</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate('digests')}
                className="inline-flex items-center gap-2 px-3 py-2 text-sm font-medium text-[#168447] hover:underline underline-offset-4 cursor-pointer"
              >
                <BookOpen className="w-4 h-4" />
                <span>Open Gmail digests</span>
              </button>
            </div>
          </div>

          <div className="lg:col-span-7 rounded-2xl overflow-hidden bg-[#E6F0EA] min-h-[280px] lg:min-h-[440px]">
            {!heroImgFailed ? (
              <img
                src={HERO_IMG}
                alt="Fresh grocery basket with avocados, vine tomatoes, kale, milk, and sourdough bread on a kitchen counter"
                referrerPolicy="no-referrer"
                onError={() => setHeroImgFailed(true)}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center p-10 text-[#14452F] font-display text-2xl font-semibold">
                Online Doorstep Supermarket
              </div>
            )}
          </div>
        </div>

        {/* Full-width 4-column service strip below hero */}
        <div className="mt-10 pt-8 border-t border-[#E0E7E2] grid grid-cols-2 lg:grid-cols-4 gap-6">
          <div className="flex items-start gap-3">
            <Truck className="w-5 h-5 text-[#14452F] shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-semibold text-[#17201B]">Same-day dispatch</p>
              <p className="text-xs text-[#55635B] mt-0.5">45–90 minute delivery windows</p>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <CheckCircle2 className="w-5 h-5 text-[#14452F] shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-semibold text-[#17201B]">{products.length} essentials stocked</p>
              <p className="text-xs text-[#55635B] mt-0.5">{categories.length} supermarket aisles ready</p>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <ShieldCheck className="w-5 h-5 text-[#14452F] shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-semibold text-[#17201B]">Flexible Kenyan payments</p>
              <p className="text-xs text-[#55635B] mt-0.5">M-Pesa, Cash on Delivery & Bank</p>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <Clock className="w-5 h-5 text-[#14452F] shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-semibold text-[#17201B]">Use code KARIBU10</p>
              <p className="text-xs text-[#55635B] mt-0.5">10% off orders above KSh 1,000</p>
            </div>
          </div>
        </div>
      </section>

      {/* Curated Aisles */}
      <section className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="flex items-end justify-between gap-4 mb-6">
          <div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#17201B]">
              Shop by aisle
            </h2>
            <p className="text-sm text-[#55635B] mt-1">
              Explore fresh produce, pantry staples, dairy, and household essentials.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('categories')}
            className="text-sm font-medium text-[#14452F] hover:underline underline-offset-4 whitespace-nowrap shrink-0 cursor-pointer"
          >
            All {categories.length} categories
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-5">
          {FEATURED_AISLES.map((aisle) => (
            <button
              key={aisle.catId}
              type="button"
              onClick={() => onNavigate('shop', { category: aisle.catId })}
              className="group text-left bg-white border border-[#E0E7E2] rounded-xl overflow-hidden hover:border-[#14452F]/40 transition-colors cursor-pointer"
            >
              <div className="aspect-[4/3] bg-[#F2F7F4] overflow-hidden">
                <img
                  src={aisle.img}
                  alt={aisle.label}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.04]"
                />
              </div>
              <div className="p-3.5">
                <p className="font-display text-sm font-semibold text-[#17201B] group-hover:text-[#14452F]">
                  {aisle.label}
                </p>
                <p className="text-xs text-[#55635B] mt-0.5">{aisle.countText}</p>
              </div>
            </button>
          ))}
        </div>

        {/* Nationwide Expansion Banner: Furniture & Electronics */}
        <div className="mt-10 grid md:grid-cols-2 gap-5">
          {[
            {
              catId: 'cat-furniture',
              title: 'Furniture',
              subtitle: 'Sofas, dining sets, office chairs & beds — insured freight to 10 Kenyan counties.',
              cta: 'Shop Furniture',
              img: IMG_FURNITURE,
              accent: 'bg-[#14452F]',
            },
            {
              catId: 'cat-electronics',
              title: 'Electronics',
              subtitle: 'Smart TVs, refrigerators, microwaves, laptops & audio — shipped nationwide.',
              cta: 'Shop Electronics',
              img: IMG_ELECTRONICS,
              accent: 'bg-[#1E3A8A]',
            },
          ].map((dept) => (
            <button
              key={dept.catId}
              type="button"
              onClick={() => onNavigate('shop', { category: dept.catId })}
              className="group relative text-left rounded-2xl overflow-hidden border border-[#E0E7E2] bg-[#0F172A] min-h-[210px] cursor-pointer"
            >
              <img
                src={dept.img}
                alt={dept.title}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover absolute inset-0 transition-transform duration-500 group-hover:scale-[1.04]"
              />
              <div className="relative h-full bg-gradient-to-r from-[#0B1215]/85 via-[#0B1215]/55 to-transparent p-6 flex flex-col justify-end min-h-[210px]">
                <span className={`inline-flex w-fit px-2.5 py-0.5 rounded-full text-[11px] font-semibold text-white ${dept.accent}`}>
                  Nationwide Delivery
                </span>
                <h3 className="mt-2 font-display text-2xl font-bold text-white">{dept.title}</h3>
                <p className="mt-1 text-xs sm:text-sm text-white/85 max-w-[38ch]">{dept.subtitle}</p>
                <span className="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold text-white group-hover:underline underline-offset-4">
                  <span>{dept.cta}</span>
                  <ArrowRight className="w-4 h-4" />
                </span>
              </div>
            </button>
          ))}
        </div>

        {/* 3D Studio Showcase: Phones, Laptops, Accessories & Sports */}
        <div className="mt-10">
          <div className="flex items-end justify-between gap-4 mb-5">
            <div>
              <h3 className="font-display text-xl sm:text-2xl font-bold text-[#17201B]">
                Phones, Laptops, Accessories &amp; Sports
              </h3>
              <p className="text-sm text-[#55635B] mt-0.5">
                Fair market prices with transparent discounts — delivered countrywide with distance-based transport.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('shop')}
              className="text-sm font-medium text-[#14452F] hover:underline underline-offset-4 whitespace-nowrap shrink-0 cursor-pointer"
            >
              View all deals
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {[
              { catId: 'cat-phones', title: 'Phones & Tablets', sub: 'Samsung, Xiaomi, Tecno & iPhone', img: IMG_3D_PHONES },
              { catId: 'cat-laptops', title: 'Laptops & Computing', sub: 'HP, Lenovo, Dell & MacBook Air', img: IMG_3D_LAPTOPS },
              { catId: 'cat-accessories', title: 'Accessories', sub: 'Power banks, earbuds & backpacks', img: IMG_3D_ACCESSORIES },
              { catId: 'cat-sports', title: 'Sports & Fitness', sub: 'Footballs, dumbbells & running gear', img: IMG_3D_SPORTS },
            ].map((item) => (
              <button
                key={item.catId}
                type="button"
                onClick={() => onNavigate('shop', { category: item.catId })}
                className="group text-left bg-white border border-[#E0E7E2] rounded-2xl overflow-hidden transition-all duration-300 ease-out hover:-translate-y-1 hover:shadow-[0_18px_34px_-16px_rgba(20,69,47,0.3)] hover:border-[#14452F]/40 motion-reduce:transform-none cursor-pointer"
              >
                <div className="aspect-[4/3] bg-[#F4F7F5] overflow-hidden">
                  <img
                    src={item.img}
                    alt={item.title}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.06] motion-reduce:transform-none"
                  />
                </div>
                <div className="p-4">
                  <p className="font-display text-base font-bold text-[#17201B] group-hover:text-[#14452F]">
                    {item.title}
                  </p>
                  <p className="text-xs text-[#55635B] mt-0.5">{item.sub}</p>
                </div>
              </button>
            ))}
          </div>

          {/* Power Cables & Music / Band Studio Showcase */}
          <div className="mt-6 grid grid-cols-1 md:grid-cols-2 gap-4">
            {[
              {
                catId: 'cat-cables',
                title: 'Power Cables & Electricals',
                sub: 'Surge strips, 30m reels, USB-C 100W, solar DC & generator cords',
                img: IMG_3D_CABLES,
              },
              {
                catId: 'cat-music',
                title: 'Music & Band Equipment',
                sub: 'Guitars, keyboards, drum kits, wireless mics & school/church PA rigs',
                img: IMG_3D_MUSIC,
              },
            ].map((item) => (
              <button
                key={item.catId}
                type="button"
                onClick={() => onNavigate('shop', { category: item.catId })}
                className="group flex flex-col sm:flex-row items-stretch text-left bg-white border border-[#E0E7E2] rounded-2xl overflow-hidden transition-all duration-300 ease-out hover:-translate-y-0.5 hover:shadow-[0_14px_28px_-14px_rgba(20,69,47,0.28)] hover:border-[#14452F]/40 motion-reduce:transform-none cursor-pointer"
              >
                <div className="sm:w-48 aspect-[4/3] sm:aspect-auto bg-[#F4F7F5] overflow-hidden shrink-0">
                  <img
                    src={item.img}
                    alt={item.title}
                    className="w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.05] motion-reduce:transform-none"
                  />
                </div>
                <div className="p-5 flex flex-col justify-center">
                  <p className="font-display text-lg font-bold text-[#17201B] group-hover:text-[#14452F]">
                    {item.title}
                  </p>
                  <p className="text-xs text-[#55635B] mt-1 leading-relaxed">{item.sub}</p>
                  <span className="mt-3 text-xs font-semibold text-[#14452F] inline-flex items-center gap-1">
                    Explore aisle <ArrowRight className="w-3.5 h-3.5" />
                  </span>
                </div>
              </button>
            ))}
          </div>

          {/* School Uniforms, Lab Test Apparatus & Books Showcase */}
          <div className="mt-4 grid grid-cols-1 md:grid-cols-3 gap-4">
            {[
              {
                catId: 'cat-uniforms',
                title: 'School Uniforms',
                sub: 'White shirts, navy sweaters, trousers, pleated skirts, ties & leather shoes',
                img: IMG_UNIFORMS,
              },
              {
                catId: 'cat-lab',
                title: 'Lab Test Apparatus',
                sub: 'Borosilicate beakers, flasks, test tubes, calipers, goggles & microscopes',
                img: IMG_LAB,
              },
              {
                catId: 'cat-books',
                title: 'Books & Textbooks',
                sub: 'Curriculum books, dictionaries, revision guides, exercise books & storybooks',
                img: IMG_BOOKS,
              },
            ].map((item) => (
              <button
                key={item.catId}
                type="button"
                onClick={() => onNavigate('shop', { category: item.catId })}
                className="group flex flex-col text-left bg-white border border-[#E0E7E2] rounded-2xl overflow-hidden transition-all duration-300 ease-out hover:-translate-y-0.5 hover:shadow-[0_14px_28px_-14px_rgba(20,69,47,0.28)] hover:border-[#14452F]/40 motion-reduce:transform-none cursor-pointer"
              >
                <div className="aspect-[4/3] bg-[#F4F7F5] overflow-hidden shrink-0">
                  <img
                    src={item.img}
                    alt={item.title}
                    className="w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.05] motion-reduce:transform-none"
                  />
                </div>
                <div className="p-4 flex-1 flex flex-col justify-between">
                  <div>
                    <p className="font-display text-base font-bold text-[#17201B] group-hover:text-[#14452F]">
                      {item.title}
                    </p>
                    <p className="text-xs text-[#55635B] mt-1 leading-relaxed">{item.sub}</p>
                  </div>
                  <span className="mt-3 text-xs font-semibold text-[#14452F] inline-flex items-center gap-1">
                    Explore aisle <ArrowRight className="w-3.5 h-3.5" />
                  </span>
                </div>
              </button>
            ))}
          </div>

          {/* Smart TVs, Woofers / Hoofers & Cyber Café Electronics Showcase */}
          <div className="mt-4 grid grid-cols-1 md:grid-cols-3 gap-4">
            {[
              {
                catId: 'cat-smart-tvs',
                title: 'Smart Televisions',
                sub: '32" to 65" frameless HD, 4K UHD & QLED Android/Google Smart TVs + mounts',
                img: IMG_SMART_TVS,
              },
              {
                catId: 'cat-woofers',
                title: 'Woofers & Home Theatre',
                sub: '2.1, 3.1 & 5.1 subwoofers (hoofers), soundbars & Bluetooth party towers',
                img: IMG_WOOFERS,
              },
              {
                catId: 'cat-cyber-cafe',
                title: 'Cyber Café Electronics',
                sub: 'Desktop PCs, multifunction printers, laminators, binders, routers & UPS',
                img: IMG_CYBER_CAFE,
              },
            ].map((item) => (
              <button
                key={item.catId}
                type="button"
                onClick={() => onNavigate('shop', { category: item.catId })}
                className="group flex flex-col text-left bg-white border border-[#E0E7E2] rounded-2xl overflow-hidden transition-all duration-300 ease-out hover:-translate-y-0.5 hover:shadow-[0_14px_28px_-14px_rgba(20,69,47,0.28)] hover:border-[#14452F]/40 motion-reduce:transform-none cursor-pointer"
              >
                <div className="aspect-[4/3] bg-[#F4F7F5] overflow-hidden shrink-0">
                  <img
                    src={item.img}
                    alt={item.title}
                    className="w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.05] motion-reduce:transform-none"
                  />
                </div>
                <div className="p-4 flex-1 flex flex-col justify-between">
                  <div>
                    <p className="font-display text-base font-bold text-[#17201B] group-hover:text-[#14452F]">
                      {item.title}
                    </p>
                    <p className="text-xs text-[#55635B] mt-1 leading-relaxed">{item.sub}</p>
                  </div>
                  <span className="mt-3 text-xs font-semibold text-[#14452F] inline-flex items-center gap-1">
                    Explore aisle <ArrowRight className="w-3.5 h-3.5" />
                  </span>
                </div>
              </button>
            ))}
          </div>

          {/* Kenya 2027 Expansion Aisles: Energy, Fashion, Auto/Business & Wellness */}
          <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              {
                catId: 'cat-energy',
                title: 'Energy & Solar Backup',
                sub: 'Solar lamps, LED bulbs, rechargeable torches, surge strips & batteries',
                img: IMG_ENERGY,
              },
              {
                catId: 'cat-fashion',
                title: 'Fashion & Lifestyle',
                sub: 'Casual tees, hoodies, polos, sports socks, bags, belts & umbrellas',
                img: IMG_FASHION,
              },
              {
                catId: 'cat-auto-office',
                title: 'Automotive & Business',
                sub: 'Car chargers, mounts, wipes, receipt books, POS rolls & tape',
                img: IMG_AUTO_OFFICE,
              },
              {
                catId: 'cat-wellness',
                title: 'Health & Wellness',
                sub: 'Yoga mats, insulated bottles, resistance bands & first-aid kits',
                img: IMG_WELLNESS,
              },
            ].map((item) => (
              <button
                key={item.catId}
                type="button"
                onClick={() => onNavigate('shop', { category: item.catId })}
                className="group flex flex-col text-left bg-white border border-[#E0E7E2] rounded-2xl overflow-hidden transition-all duration-300 ease-out hover:-translate-y-0.5 hover:shadow-[0_14px_28px_-14px_rgba(20,69,47,0.28)] hover:border-[#14452F]/40 motion-reduce:transform-none cursor-pointer"
              >
                <div className="aspect-[4/3] bg-[#F4F7F5] overflow-hidden shrink-0">
                  <img
                    src={item.img}
                    alt={item.title}
                    className="w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.05] motion-reduce:transform-none"
                  />
                </div>
                <div className="p-4 flex-1 flex flex-col justify-between">
                  <div>
                    <p className="font-display text-base font-bold text-[#17201B] group-hover:text-[#14452F]">
                      {item.title}
                    </p>
                    <p className="text-xs text-[#55635B] mt-1 leading-relaxed">{item.sub}</p>
                  </div>
                  <span className="mt-3 text-xs font-semibold text-[#14452F] inline-flex items-center gap-1">
                    Explore aisle <ArrowRight className="w-3.5 h-3.5" />
                  </span>
                </div>
              </button>
            ))}
          </div>

          {/* January 2027 Priority Collections */}
          <div className="mt-8 bg-[#F8FAF8] border border-[#E0E7E2] rounded-2xl p-5 sm:p-6">
            <div className="flex flex-wrap items-end justify-between gap-2 mb-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-[#168447]">
                  January 2027 Launch Focus
                </p>
                <h3 className="font-display text-xl font-bold text-[#17201B] mt-0.5">
                  Priority Homepage Collections
                </h3>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('shop')}
                className="text-xs font-semibold text-[#14452F] inline-flex items-center gap-1 hover:underline cursor-pointer"
              >
                Browse full {categories.length}-aisle catalogue <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
              {JAN_2027_PRIORITY_COLLECTIONS.map((col) => (
                <button
                  key={col.id}
                  type="button"
                  onClick={() => onNavigate('shop', { category: col.categoryId })}
                  className="text-left rounded-xl p-4 border transition-all hover:-translate-y-0.5 hover:shadow-md cursor-pointer flex flex-col justify-between gap-3"
                  style={{
                    backgroundColor: col.accentBg,
                    borderColor: col.accentBorder,
                  }}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className="text-xs font-bold tabular-nums opacity-80"
                        style={{ color: col.accentText }}
                      >
                        #{col.rank}
                      </span>
                      <span
                        className="text-[10px] font-semibold leading-tight text-right"
                        style={{ color: col.accentText }}
                      >
                        {col.badge}
                      </span>
                    </div>
                    <p
                      className="font-display text-sm font-bold mt-2 leading-snug"
                      style={{ color: col.accentText }}
                    >
                      {col.title}
                    </p>
                    <p className="text-[11px] text-[#202A24]/80 mt-1 leading-relaxed">
                      {col.subtitle}
                    </p>
                  </div>
                  <span
                    className="inline-flex items-center gap-1 text-[11px] font-bold"
                    style={{ color: col.accentText }}
                  >
                    Shop now <ArrowRight className="w-3 h-3" />
                  </span>
                </button>
              ))}
            </div>
          </div>

          {/* Shop by Demand Tier: Value, Middle Class & Premium */}
          <div className="mt-6 grid grid-cols-1 md:grid-cols-3 gap-4">
            {MARKET_TIERS.map((mt) => (
              <button
                key={mt.id}
                type="button"
                onClick={() => onNavigate('shop', { tier: mt.id })}
                className={`text-left rounded-2xl bg-white border ${mt.borderClass} p-5 hover:shadow-md transition-all cursor-pointer`}
              >
                <p className={`text-xs font-semibold uppercase tracking-wide ${mt.textClass}`}>{mt.audience}</p>
                <p className="mt-1 font-display text-lg font-bold text-[#17201B]">{mt.label}</p>
                <p className="mt-1 text-xs text-[#55635B] leading-relaxed">{mt.description}</p>
                <span className={`mt-3 inline-flex items-center gap-1 text-xs font-semibold ${mt.textClass}`}>
                  Shop {mt.shortLabel} tier <ArrowRight className="w-3.5 h-3.5" />
                </span>
              </button>
            ))}
          </div>

          <div className="mt-6 rounded-2xl bg-[#168447] text-white p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 shadow-xs">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-[#FDE08D]">
                Lipa Mdogo Mdogo · Excludes Food Stuff
              </p>
              <h4 className="mt-1 font-display text-lg sm:text-xl font-bold">
                Buy High-Value Items with 4 or 5-Month Lipa Mdogo Mdogo
              </h4>
              <p className="text-xs sm:text-sm text-[#E6F3EC] mt-1">
                Request an instant quote on laptops, phones, furniture, and electronics (KSh 5,000+). Pick up or receive delivery once fully cleared, with automated receipts and email reminders.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('hire-purchase')}
              className="shrink-0 px-5 py-2.5 rounded-lg bg-[#F3A712] text-[#202A24] text-sm font-bold hover:bg-[#DD940B] cursor-pointer"
            >
              View Lipa Mdogo Mdogo →
            </button>
          </div>
        </div>

        {/* Kenya Schools, Universities & Citizens Directory */}
        <div className="mt-10 rounded-2xl bg-white border border-[#E0E7E2] p-6 sm:p-8">
          <div className="flex flex-wrap items-end justify-between gap-4 mb-5">
            <div>
              <p className="text-xs font-semibold text-[#1F6E4A]">Kenya Institutional &amp; Citizen Access</p>
              <h3 className="mt-1 font-display text-xl sm:text-2xl font-bold text-[#17201B]">
                Tagged for Kenyan Schools, Universities &amp; Citizens
              </h3>
              <p className="text-sm text-[#55635B] mt-1">
                Select any campus, national school, or buyer group to view laptops, sports kits, phones, and essentials tagged for them.
              </p>
            </div>
          </div>
          <div className="grid md:grid-cols-3 gap-6">
            {(
              [
                { group: 'university', title: 'Universities & Colleges' },
                { group: 'school', title: 'National Secondary Schools' },
                { group: 'citizen', title: 'Kenyan Citizens & Buyers' },
              ] as const
            ).map((col) => (
              <div key={col.group}>
                <p className="text-xs font-semibold text-[#14452F] uppercase tracking-wider mb-2.5">
                  {col.title}
                </p>
                <div className="flex flex-wrap gap-2">
                  {KENYA_AUDIENCE_DIRECTORY.filter((a) => a.group === col.group).map((entry) => (
                    <button
                      key={entry.id}
                      type="button"
                      onClick={() => onNavigate('shop', { audience: entry.label })}
                      className="px-2.5 py-1.5 rounded-lg bg-[#F4F7F5] hover:bg-[#14452F] text-[#17201B] hover:text-white border border-[#E0E7E2] text-xs font-medium transition-colors cursor-pointer"
                    >
                      {entry.shortLabel}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
          <p className="mt-4 text-[11px] text-[#55635B]">
            Recommended catalogue tagging for Kenyan students, schools, and households — independent marketplace directory.
          </p>
        </div>
      </section>

      {/* 6. Best-Selling Products */}
      <section className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-12 border-t border-[#DDE7E0]">
        <div className="flex items-end justify-between gap-4 mb-6">
          <div>
            <p className="text-xs font-semibold text-[#168447]">Shopper Favourites</p>
            <h2 className="mt-0.5 font-display text-2xl sm:text-3xl font-bold text-[#202A24]">
              Best-Selling Products
            </h2>
            <p className="text-sm text-[#526158] mt-1">
              Most-ordered essentials across Nairobi and Kenyan counties.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('shop')}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#168447] hover:underline underline-offset-4 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span>Browse all {products.length}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {highlights.bestSellers.map((product) => (
            <ProductCard
              key={product.id}
              product={product}
              isWishlisted={wishlistIds.includes(product.id)}
              onAdd={onAdd}
              onToggleWishlist={onToggleWishlist}
              onOpenDetail={onOpenDetail}
            />
          ))}
        </div>
      </section>

      {/* 7. Today's Special Offers */}
      {highlights.specialOffers.length > 0 && (
        <section className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-10">
          <div className="rounded-3xl bg-[#FFFBEB] border border-[#F6D58E] p-6 sm:p-8">
            <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
              <div>
                <p className="text-xs font-bold uppercase tracking-wide text-[#B45309]">Limited Savings</p>
                <h2 className="mt-0.5 font-display text-2xl sm:text-3xl font-bold text-[#202A24]">
                  Today&apos;s Special Offers
                </h2>
                <p className="text-sm text-[#526158] mt-1">
                  Transparent discounts across groceries, phones, electronics &amp; home essentials.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('shop')}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#F3A712] text-[#202A24] text-sm font-bold hover:bg-[#DD940B] whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>View all offers</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {highlights.specialOffers.map((product) => (
                <ProductCard
                  key={product.id}
                  product={product}
                  isWishlisted={wishlistIds.includes(product.id)}
                  onAdd={onAdd}
                  onToggleWishlist={onToggleWishlist}
                  onOpenDetail={onOpenDetail}
                />
              ))}
            </div>
          </div>
        </section>
      )}

      {/* 8. New Arrivals */}
      <section className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-12 border-t border-[#DDE7E0]">
        <div className="flex items-end justify-between gap-4 mb-6">
          <div>
            <p className="text-xs font-semibold text-[#168447]">Just Stocked</p>
            <h2 className="mt-0.5 font-display text-2xl sm:text-3xl font-bold text-[#202A24]">
              New Arrivals
            </h2>
            <p className="text-sm text-[#526158] mt-1">
              Latest additions across tech, power cables, music gear &amp; household aisles.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('shop')}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#168447] hover:underline underline-offset-4 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span>See catalogue</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {highlights.newArrivals.map((product) => (
            <ProductCard
              key={product.id}
              product={product}
              isWishlisted={wishlistIds.includes(product.id)}
              onAdd={onAdd}
              onToggleWishlist={onToggleWishlist}
              onOpenDetail={onOpenDetail}
            />
          ))}
        </div>
      </section>

      {/* 9. Recommended Products */}
      <section className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-12 border-t border-[#DDE7E0]">
        <div className="flex items-end justify-between gap-4 mb-6">
          <div>
            <p className="text-xs font-semibold text-[#168447]">Curated For You</p>
            <h2 className="mt-0.5 font-display text-2xl sm:text-3xl font-bold text-[#202A24]">
              Recommended Products
            </h2>
            <p className="text-sm text-[#526158] mt-1">
              Top-rated value picks matched for Kenyan homes, campuses &amp; offices.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {highlights.recommended.map((product) => (
            <ProductCard
              key={product.id}
              product={product}
              isWishlisted={wishlistIds.includes(product.id)}
              onAdd={onAdd}
              onToggleWishlist={onToggleWishlist}
              onOpenDetail={onOpenDetail}
            />
          ))}
        </div>
      </section>

      {/* 10. Customer Testimonials (Preview Community Stories) */}
      <section className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-12 border-t border-[#DDE7E0]">
        <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
          <div>
            <p className="text-xs font-semibold text-[#168447]">Sample Shopper Feedback · Preview</p>
            <h2 className="mt-0.5 font-display text-2xl sm:text-3xl font-bold text-[#202A24]">
              What Kenyan shoppers value most
            </h2>
          </div>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {[
            {
              name: 'Grace M.',
              location: 'Kilimani, Nairobi',
              quote: 'Fresh sukuma wiki, milk, and dry cereals arrived before dinner with clear pricing on every item.',
              rating: 5,
            },
            {
              name: 'Daniel K.',
              location: 'Nakuru Town',
              quote: 'Ordered power cables and a study laptop using the 4-month Lipa Mdogo Mdogo quote — every receipt came straight through.',
              rating: 5,
            },
            {
              name: 'Faith O.',
              location: 'Kisumu',
              quote: 'Love switching between Value and Middle Class tiers so our school supply order stays right inside budget.',
              rating: 5,
            },
          ].map((t) => (
            <div key={t.name} className="bg-white border border-[#DDE7E0] rounded-2xl p-6 flex flex-col justify-between shadow-xs">
              <div>
                <div className="flex items-center gap-0.5 text-[#F3A712]" aria-label={`${t.rating} out of 5 stars`}>
                  {Array.from({ length: t.rating }).map((_, idx) => (
                    <Star key={idx} className="w-4 h-4 fill-current" />
                  ))}
                </div>
                <p className="mt-3 text-sm text-[#202A24] leading-relaxed">&ldquo;{t.quote}&rdquo;</p>
              </div>
              <div className="mt-4 pt-3 border-t border-[#DDE7E0]">
                <p className="text-sm font-semibold text-[#202A24]">{t.name}</p>
                <p className="text-xs text-[#526158]">{t.location}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Spotlight Reels: Affordable Charges, Quality Standards & Diaspora Bridge */}
      <DoorstepReelsShowcase onNavigate={onNavigate} />

      {/* Kenya Digital Commerce Ecosystem & Supermarket Benchmarks */}
      <KenyaEcosystemShowcase />

      {/* Unified Store + Gmail Digest & Operations Section */}
      <section className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-14 border-t border-[#E0E7E2]">
        <div className="grid md:grid-cols-2 gap-8 items-stretch">
          <div className="bg-white border border-[#E0E7E2] rounded-2xl p-8 flex flex-col justify-between">
            <div>
              <p className="text-xs font-medium text-[#1F6E4A]">Calm Reading Queue</p>
              <h2 className="mt-2 font-display text-2xl font-bold text-[#17201B]">
                Your Gmail newsletter digests, neatly organized.
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-[#55635B]">
                Connect Gmail with your permission to gather subscribed newsletters, weekly food briefings, and order confirmations into a serene magazine-style reading experience.
              </p>
            </div>
            <div className="mt-6">
              <button
                type="button"
                onClick={() => onNavigate('digests')}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg border border-[#14452F] text-[#14452F] text-sm font-semibold hover:bg-[#14452F] hover:text-white transition-colors cursor-pointer"
              >
                <span>Open digest reader</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="bg-[#14452F] text-white rounded-2xl p-8 flex flex-col justify-between">
            <div>
              <p className="text-xs font-medium text-[#A9D6BC]">Role-Based Dashboards</p>
              <h2 className="mt-2 font-display text-2xl font-bold">
                Dedicated workspaces for customers, sales staff, and admins.
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-white/80">
                Track deliveries and reorder in the Customer Dashboard, run counter POS and order prep in the Sales Dashboard, or manage inventory, riders, and P&amp;L in the Admin Dashboard.
              </p>
            </div>
            <div className="mt-6 flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => onNavigate('dashboards', { dashboardRole: 'customer' })}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-white text-[#14452F] text-sm font-semibold hover:bg-[#F2F7F4] transition-colors cursor-pointer"
              >
                <span>Customer</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate('dashboards', { dashboardRole: 'sales' })}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-white/15 text-white text-sm font-semibold hover:bg-white/25 transition-colors cursor-pointer border border-white/25"
              >
                <span>Sales</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate('dashboards', { dashboardRole: 'admin' })}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-white/15 text-white text-sm font-semibold hover:bg-white/25 transition-colors cursor-pointer border border-white/25"
              >
                <span>Admin</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
