import { useEffect, useState } from 'react';
import { ArrowRight, Gift, Music, PartyPopper, Sparkles, UtensilsCrossed, X } from 'lucide-react';
import { getFestiveGreeting, getNewYear2027Countdown } from '../utils/festive';
import type { AppRoute } from './Header';

const FESTIVE_BANNER_IMG = '/src/assets/images/festive_xmas_2027_banner_1797853351016.jpg';

const LIGHT_COLORS = ['#FBBF24', '#F87171', '#34D399', '#FDE68A', '#FB7185', '#6EE7B7'];

const PARTICLES: Array<{
  left: string;
  size: string;
  color: string;
  delay: string;
  duration: string;
  rounded: boolean;
}> = [
  { left: '4%', size: '7px', color: '#FBBF24', delay: '0s', duration: '11s', rounded: true },
  { left: '11%', size: '6px', color: '#EF4444', delay: '2.2s', duration: '13s', rounded: false },
  { left: '19%', size: '8px', color: '#FFFFFF', delay: '4.1s', duration: '10.5s', rounded: true },
  { left: '27%', size: '6px', color: '#10B981', delay: '1.3s', duration: '12.5s', rounded: false },
  { left: '36%', size: '7px', color: '#FDE047', delay: '5.6s', duration: '11.5s', rounded: true },
  { left: '44%', size: '5px', color: '#FB7185', delay: '0.8s', duration: '14s', rounded: true },
  { left: '53%', size: '7px', color: '#FBBF24', delay: '3.4s', duration: '12s', rounded: false },
  { left: '62%', size: '6px', color: '#FFFFFF', delay: '6.2s', duration: '10.8s', rounded: true },
  { left: '70%', size: '8px', color: '#EF4444', delay: '2.7s', duration: '13.2s', rounded: true },
  { left: '79%', size: '6px', color: '#34D399', delay: '4.9s', duration: '11.8s', rounded: false },
  { left: '87%', size: '7px', color: '#FBBF24', delay: '1.6s', duration: '12.8s', rounded: true },
  { left: '94%', size: '6px', color: '#FFFFFF', delay: '3.9s', duration: '10.2s', rounded: true },
];

export function FestiveSparklesOverlay({ enabled }: { enabled: boolean }) {
  if (!enabled) return null;
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-30 overflow-hidden select-none"
    >
      {PARTICLES.map((p, idx) => (
        <span
          key={idx}
          className="festive-particle absolute -top-4 opacity-0 shadow-xs"
          style={{
            left: p.left,
            width: p.size,
            height: p.size,
            backgroundColor: p.color,
            borderRadius: p.rounded ? '9999px' : '2px',
            animationDelay: p.delay,
            animationDuration: p.duration,
          }}
        />
      ))}
    </div>
  );
}

interface FestiveTopStripProps {
  sparklesOn: boolean;
  onToggleSparkles: () => void;
  onDismiss: () => void;
}

export function FestiveTopStrip({ sparklesOn, onToggleSparkles, onDismiss }: FestiveTopStripProps) {
  const greeting = getFestiveGreeting();
  return (
    <div
      role="region"
      aria-label="Festive Season Greeting"
      className="relative bg-gradient-to-r from-[#881337] via-[#14452F] to-[#9A3412] text-white border-b border-[#FBBF24]/35 overflow-hidden"
    >
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-2 flex flex-wrap items-center justify-between gap-2 text-xs sm:text-[13px]">
        <div className="flex items-center gap-2 min-w-0">
          <PartyPopper className="w-4 h-4 text-[#FDE047] shrink-0" />
          <p className="truncate font-medium">
            <strong className="font-bold text-[#FEF08A]">{greeting.headline}!</strong>{' '}
            <span className="hidden md:inline text-white/90">
              Festive hampers, specials &amp; doorstep delivery across Kenya · Code{' '}
              <strong className="text-[#FEF08A]">KARIBU10</strong> for 10% off
            </span>
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onToggleSparkles}
            aria-pressed={sparklesOn}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-white/15 hover:bg-white/25 text-[11px] font-semibold text-white transition-colors cursor-pointer"
          >
            <Sparkles className={`w-3.5 h-3.5 ${sparklesOn ? 'text-[#FDE047]' : 'text-white/70'}`} />
            <span>{sparklesOn ? 'Sparkles on' : 'Sparkles off'}</span>
          </button>
          <button
            type="button"
            onClick={onDismiss}
            aria-label="Hide festive banner"
            className="p-1 rounded-md hover:bg-white/20 text-white/80 hover:text-white transition-colors cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}

interface FestiveSeasonShowcaseProps {
  onNavigate: (
    route: AppRoute,
    opts?: { category?: string; audience?: string; tier?: string; policyTab?: string; dashboardRole?: 'customer' | 'sales' | 'admin' }
  ) => void;
}

export function FestiveSeasonShowcase({ onNavigate }: FestiveSeasonShowcaseProps) {
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const cd = getNewYear2027Countdown(nowMs);
  const greeting = getFestiveGreeting(nowMs);
  const pad = (n: number) => String(n).padStart(2, '0');

  return (
    <section
      aria-label="Merry Christmas and Happy New Year 2027 Festive Season"
      className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-2"
    >
      <div className="relative rounded-3xl overflow-hidden bg-gradient-to-br from-[#7F1D1D] via-[#14452F] to-[#0F3826] text-white shadow-lg border border-[#F59E0B]/40">
        {/* Twinkling festive string-light row along top edge */}
        <div
          aria-hidden="true"
          className="absolute top-0 inset-x-0 flex items-center justify-around px-4 py-1.5 border-b border-white/10 bg-black/15 z-10"
        >
          {Array.from({ length: 18 }).map((_, i) => (
            <span
              key={i}
              className="festive-light-dot w-2.5 h-2.5 rounded-full shadow-sm"
              style={{
                backgroundColor: LIGHT_COLORS[i % LIGHT_COLORS.length],
                boxShadow: `0 0 8px ${LIGHT_COLORS[i % LIGHT_COLORS.length]}`,
                animationDelay: `${(i % 6) * 0.35}s`,
              }}
            />
          ))}
        </div>

        <div className="grid lg:grid-cols-12 gap-6 items-stretch pt-8">
          {/* Left copy + live countdown */}
          <div className="lg:col-span-7 px-6 sm:px-9 pb-7 pt-2 flex flex-col justify-center">
            <div className="inline-flex items-center gap-2 text-[#FEF08A] text-xs font-bold uppercase tracking-[0.14em]">
              <Gift className="w-4 h-4 text-[#FDE047]" />
              <span>Festive Season 2026 &rarr; 2027 &bull; Kenya</span>
            </div>

            <h2 className="mt-3 font-display text-[clamp(1.85rem,3.1vw,2.75rem)] font-extrabold leading-[1.08] tracking-tight text-white">
              {greeting.headline}
            </h2>

            <p className="mt-3 text-sm sm:text-[15px] text-[#F1F5F2]/90 leading-relaxed max-w-[54ch]">
              {greeting.sublabel} From Christmas family feasts and fresh farm produce to phones, laptops, music gear, and Lipa Mdogo Mdogo holiday gifts.
            </p>

            {/* Countdown to New Year 2027 (EAT / Nairobi) */}
            {!cd.isNewYear ? (
              <div className="mt-5">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#FDE68A] mb-2">
                  Countdown to New Year 2027 (East Africa Time)
                </p>
                <div className="grid grid-cols-4 gap-2.5 max-w-sm tabular-nums">
                  {[
                    { label: 'Days', value: pad(cd.days), bg: 'bg-[#991B1B]/80 border-[#FCA5A5]/30' },
                    { label: 'Hours', value: pad(cd.hours), bg: 'bg-[#B45309]/80 border-[#FDE68A]/35' },
                    { label: 'Mins', value: pad(cd.minutes), bg: 'bg-[#065F46]/85 border-[#6EE7B7]/35' },
                    { label: 'Secs', value: pad(cd.seconds), bg: 'bg-[#701A75]/75 border-[#F5D0FE]/30' },
                  ].map((unit) => (
                    <div
                      key={unit.label}
                      className={`rounded-xl border px-2 py-2.5 text-center backdrop-blur-xs ${unit.bg}`}
                    >
                      <p className="font-display text-xl sm:text-2xl font-extrabold leading-none text-white">
                        {unit.value}
                      </p>
                      <p className="text-[10px] uppercase tracking-wider text-white/85 mt-1">
                        {unit.label}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div className="mt-5 inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#B45309]/85 border border-[#FDE68A]/50 text-[#FEF9C3] font-semibold text-sm w-fit">
                <PartyPopper className="w-4 h-4" />
                <span>Welcome to 2027! Thank you for shopping with Online Doorstep.</span>
              </div>
            )}

            {/* Quick festive CTAs */}
            <div className="mt-6 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => onNavigate('shop')}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#FBBF24] hover:bg-[#F59E0B] text-[#17201B] text-sm font-bold transition-colors shadow-sm cursor-pointer"
              >
                <Gift className="w-4 h-4" />
                <span>Shop Festive Specials</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate('hire-purchase')}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-white/15 hover:bg-white/25 border border-white/25 text-white text-sm font-semibold transition-colors cursor-pointer"
              >
                <span>Lipa Mdogo Mdogo Gifts</span>
              </button>
            </div>

            <p className="mt-3 text-xs text-[#FDE68A]">
              Festive Offer: Apply code <strong className="font-mono text-white">KARIBU10</strong> at checkout for 10% off orders above KSh 1,000.
            </p>
          </div>

          {/* Right studio festive image */}
          <div className="lg:col-span-5 relative min-h-[240px] lg:min-h-full p-4 lg:p-6 lg:pl-0 flex">
            <div className="relative w-full rounded-2xl overflow-hidden border border-[#FDE68A]/35 shadow-xl bg-[#0B261A]">
              {!imgFailed ? (
                <img
                  src={FESTIVE_BANNER_IMG}
                  alt="Colourful Christmas hamper with crimson ribbons, golden baubles, evergreen pine branches, red apples, chocolates, and warm fairy lights"
                  onError={() => setImgFailed(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center p-8 text-center">
                  <Gift className="w-10 h-10 text-[#FBBF24] mb-2" />
                  <p className="font-display text-lg font-bold text-[#FEF08A]">Season&apos;s Greetings 2027</p>
                </div>
              )}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-black/65 to-transparent"
              />
              <div className="absolute bottom-3 left-3.5 right-3.5 flex items-center justify-between text-xs text-white font-medium">
                <span>Same-day Nairobi &amp; 10 counties</span>
                <span className="font-bold text-[#FDE047]">2026 &rarr; 2027</span>
              </div>
            </div>
          </div>
        </div>

        {/* 3 colourful festive shopping lanes */}
        <div className="grid grid-cols-1 sm:grid-cols-3 border-t border-white/15 bg-black/20">
          <button
            type="button"
            onClick={() => onNavigate('shop', { category: 'cat-produce' })}
            className="flex items-center gap-3 px-5 py-3.5 text-left hover:bg-white/10 transition-colors border-b sm:border-b-0 sm:border-r border-white/15 cursor-pointer"
          >
            <span className="w-9 h-9 rounded-lg bg-[#DC2626] flex items-center justify-center shrink-0">
              <UtensilsCrossed className="w-4 h-4 text-white" />
            </span>
            <div>
              <p className="text-xs font-bold text-white">Christmas Feast &amp; Groceries</p>
              <p className="text-[11px] text-white/75">Fresh produce, meats &amp; bakery</p>
            </div>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('shop', { category: 'cat-music' })}
            className="flex items-center gap-3 px-5 py-3.5 text-left hover:bg-white/10 transition-colors border-b sm:border-b-0 sm:border-r border-white/15 cursor-pointer"
          >
            <span className="w-9 h-9 rounded-lg bg-[#D97706] flex items-center justify-center shrink-0">
              <Music className="w-4 h-4 text-white" />
            </span>
            <div>
              <p className="text-xs font-bold text-white">Holiday Music &amp; Party Gear</p>
              <p className="text-[11px] text-white/75">PA systems, drums &amp; keyboards</p>
            </div>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('shop', { category: 'cat-phones' })}
            className="flex items-center gap-3 px-5 py-3.5 text-left hover:bg-white/10 transition-colors cursor-pointer"
          >
            <span className="w-9 h-9 rounded-lg bg-[#059669] flex items-center justify-center shrink-0">
              <Gift className="w-4 h-4 text-white" />
            </span>
            <div>
              <p className="text-xs font-bold text-white">New Year 2027 Gift Picks</p>
              <p className="text-[11px] text-white/75">Phones, laptops &amp; accessories</p>
            </div>
          </button>
        </div>
      </div>
    </section>
  );
}

export function FestiveCustomerGreeting({ customerName }: { customerName: string }) {
  const greeting = getFestiveGreeting();
  const firstName = customerName.trim().split(/\s+/)[0] || 'Valued Customer';
  return (
    <div className="rounded-2xl bg-gradient-to-r from-[#881337] via-[#14452F] to-[#B45309] text-white px-5 py-4 flex flex-wrap items-center justify-between gap-3 border border-[#FDE68A]/35 shadow-sm">
      <div className="flex items-center gap-3">
        <span className="w-10 h-10 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
          <PartyPopper className="w-5 h-5 text-[#FDE047]" />
        </span>
        <div>
          <p className="font-display text-sm sm:text-base font-bold text-[#FEF9C3]">
            {greeting.headline}, {firstName}!
          </p>
          <p className="text-xs text-white/85">
            Thank you for celebrating the festive season with Online Doorstep Supermarket. Enjoy code{' '}
            <strong className="font-mono text-[#FEF08A]">KARIBU10</strong> for 10% off orders above KSh 1,000.
          </p>
        </div>
      </div>
      <Sparkles className="w-5 h-5 text-[#FDE047] shrink-0 hidden sm:block" />
    </div>
  );
}
