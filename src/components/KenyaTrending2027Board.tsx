import { useMemo, useState } from 'react';
import {
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  Flame,
  Layers,
  PackageCheck,
  Percent,
  Search,
  ShoppingBag,
  Sparkles,
  Tag,
  TrendingUp,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { Category, PublicProduct } from '../shared/types';
import {
  classifyDemandLevel,
  PROMOTIONAL_BUNDLES_2027,
  Q1_2027_MARKETING_CALENDAR,
} from '../utils/catalogue2027Insights';
import { formatKES } from '../utils/commerce';
import {
  buildDemandMixData,
  buildTopCategoryChartData,
  buildTopDeals,
  buildWaveChartData,
  computeTrendingMetrics,
  DEMAND_COLORS,
  filterTrendingProducts2027,
  getDiscountPercent,
  getEffectivePrice,
  getSavingsAmount,
  resolveProductWave,
  TREND_WAVES_2027,
  type TrendMonthIndex,
  type TrendSortOption,
  type TrendWaveId,
} from '../utils/kenyaTrending2027';

interface KenyaTrending2027BoardProps {
  products: PublicProduct[];
  categories: Category[];
  onAddCart: (product: PublicProduct) => void;
  onOpenDetail?: (product: PublicProduct) => void;
  onOpenCategory?: (categoryId: string) => void;
  onGoShop: () => void;
}

const MONTH_PILLS: Array<{ idx: TrendMonthIndex; label: string; short: string; accent: string }> = [
  { idx: 0, label: 'January 2027', short: 'Jan 2027', accent: '#F59E0B' },
  { idx: 1, label: 'February 2027', short: 'Feb 2027', accent: '#10B981' },
  { idx: 2, label: 'March 2027', short: 'Mar 2027', accent: '#38BDF8' },
];

const BUNDLE_ACCENTS = [
  { bar: 'bg-[#D97706]', soft: 'bg-[#FFFBEB]', text: 'text-[#92400E]', border: 'border-[#FDE68A]' },
  { bar: 'bg-[#059669]', soft: 'bg-[#ECFDF5]', text: 'text-[#065F46]', border: 'border-[#A7F3D0]' },
  { bar: 'bg-[#2563EB]', soft: 'bg-[#EFF6FF]', text: 'text-[#1E3A8A]', border: 'border-[#BFDBFE]' },
  { bar: 'bg-[#DB2777]', soft: 'bg-[#FDF2F8]', text: 'text-[#9D174D]', border: 'border-[#FBCFE8]' },
];

function ProductThumb({ src, alt }: { src: string; alt: string }) {
  const [failed, setFailed] = useState(false);
  if (failed || !src) {
    return (
      <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-[#ECFDF5] to-[#EFF6FF] text-[#047857]">
        <PackageCheck className="w-8 h-8 opacity-60" />
      </div>
    );
  }
  return (
    <img
      src={src}
      alt={alt}
      loading="lazy"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
    />
  );
}

export function KenyaTrending2027Board({
  products,
  categories,
  onAddCart,
  onOpenDetail,
  onOpenCategory,
  onGoShop,
}: KenyaTrending2027BoardProps) {
  const [monthIndex, setMonthIndex] = useState<TrendMonthIndex>(0);
  const [waveId, setWaveId] = useState<TrendWaveId>('all');
  const [query, setQuery] = useState('');
  const [onlyDeals, setOnlyDeals] = useState(false);
  const [sortBy, setSortBy] = useState<TrendSortOption>('rank');
  const [expandedAll, setExpandedAll] = useState(false);

  const metrics = useMemo(() => computeTrendingMetrics(products, categories), [products, categories]);
  const waveData = useMemo(() => buildWaveChartData(products), [products]);
  const demandMix = useMemo(() => buildDemandMixData(products), [products]);
  const topCategories = useMemo(() => buildTopCategoryChartData(products, categories, 8), [products, categories]);
  const topDeals = useMemo(() => buildTopDeals(products, 6), [products]);

  const rankedProducts = useMemo(
    () =>
      filterTrendingProducts2027(products, {
        waveId,
        monthIndex,
        query,
        onlyDeals,
        sortBy,
      }),
    [products, waveId, monthIndex, query, onlyDeals, sortBy]
  );

  const visibleProducts = expandedAll ? rankedProducts : rankedProducts.slice(0, 16);
  const activeCalendar = Q1_2027_MARKETING_CALENDAR[monthIndex];

  const handleWaveSelect = (nextWave: TrendWaveId) => {
    setWaveId((prev) => (prev === nextWave && nextWave !== 'all' ? 'all' : nextWave));
    setExpandedAll(false);
  };

  return (
    <div className="space-y-6">
      {/* Colourful Executive Hero Banner */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#0B3B2C] via-[#047857] to-[#0E7490] text-white p-6 sm:p-7 shadow-sm">
        <div className="pointer-events-none absolute -top-20 -right-16 w-72 h-72 rounded-full bg-[#F59E0B]/20 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 left-1/3 w-72 h-72 rounded-full bg-[#38BDF8]/15 blur-3xl" />

        <div className="relative flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5">
          <div className="space-y-2 max-w-2xl">
            <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#FDE68A]">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Online Doorstep Supermarket · Kenya 2027 Demand Radar</span>
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight leading-tight">
              Trending Items Across Kenya Ahead of January 2027
            </h2>
            <p className="text-sm text-white/85 leading-relaxed">
              Live overview of all <span className="font-bold tabular-nums">{metrics.totalSkus}</span> supermarket items across{' '}
              <span className="font-bold tabular-nums">{metrics.totalAisles}</span> aisles — combining Term 1 back-to-school essentials,
              everyday groceries, personal care, solar backup gear, home living, and health staples. Use code{' '}
              <span className="font-mono font-bold text-[#FDE68A]">KARIBU10</span> for 10% off eligible baskets.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row lg:flex-col items-stretch sm:items-center lg:items-end gap-3 shrink-0">
            <div className="inline-flex p-1 rounded-xl bg-black/20 border border-white/15 gap-1" role="tablist" aria-label="Q1 2027 month selector">
              {MONTH_PILLS.map((m) => {
                const active = monthIndex === m.idx;
                return (
                  <button
                    key={m.idx}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setMonthIndex(m.idx)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors whitespace-nowrap cursor-pointer ${
                      active ? 'bg-white text-[#0F172A] shadow-xs' : 'text-white/85 hover:bg-white/10'
                    }`}
                  >
                    {m.short}
                  </button>
                );
              })}
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onGoShop}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#F59E0B] text-[#0F172A] text-xs font-bold hover:bg-[#FBBF24] transition-colors cursor-pointer"
              >
                <ShoppingBag className="w-3.5 h-3.5" />
                <span>Browse Full Shop</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* 5-Tile Colourful Executive KPI Strip */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
        {[
          {
            label: 'Total Live SKUs',
            value: String(metrics.totalSkus),
            sub: `${metrics.totalAisles} Kenya aisles stocked`,
            bar: 'bg-[#059669]',
            well: 'bg-[#ECFDF5]',
            iconColor: 'text-[#059669]',
            valueColor: 'text-[#065F46]',
            icon: Layers,
          },
          {
            label: 'Trending & Best Sellers',
            value: String(metrics.trendingCount + metrics.bestSellerCount),
            sub: `${metrics.trendingCount} trending · ${metrics.bestSellerCount} best sellers`,
            bar: 'bg-[#2563EB]',
            well: 'bg-[#EFF6FF]',
            iconColor: 'text-[#2563EB]',
            valueColor: 'text-[#1E3A8A]',
            icon: Flame,
          },
          {
            label: 'Term 1 Priority SKUs',
            value: String(metrics.seasonalPriorityCount),
            sub: 'Uniforms, books, stationery & lab',
            bar: 'bg-[#D97706]',
            well: 'bg-[#FFFBEB]',
            iconColor: 'text-[#D97706]',
            valueColor: 'text-[#92400E]',
            icon: CalendarDays,
          },
          {
            label: 'Active Price Deals',
            value: String(metrics.onDealCount),
            sub: `${metrics.inStockPct}% catalog ready to ship`,
            bar: 'bg-[#E11D48]',
            well: 'bg-[#FFF1F2]',
            iconColor: 'text-[#E11D48]',
            valueColor: 'text-[#9F1239]',
            icon: Tag,
          },
          {
            label: 'Avg. Deal Savings',
            value: `${metrics.avgDiscountPct}%`,
            sub: 'Across discounted Kenya SKUs',
            bar: 'bg-[#7C3AED]',
            well: 'bg-[#F5F3FF]',
            iconColor: 'text-[#7C3AED]',
            valueColor: 'text-[#5B21B6]',
            icon: Percent,
          },
        ].map((kpi) => {
          const Icon = kpi.icon;
          return (
            <div key={kpi.label} className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-xs">
              <div className={`h-1.5 ${kpi.bar}`} />
              <div className="p-4 sm:p-5">
                <div className="flex items-start justify-between gap-2">
                  <p className="text-xs font-semibold text-[#475569]">{kpi.label}</p>
                  <div className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${kpi.well}`}>
                    <Icon className={`w-4 h-4 ${kpi.iconColor}`} />
                  </div>
                </div>
                <p className={`mt-2 font-display text-2xl sm:text-3xl font-bold tabular-nums ${kpi.valueColor}`}>
                  {kpi.value}
                </p>
                <p className="mt-1 text-xs text-[#64748B] tabular-nums">{kpi.sub}</p>
              </div>
            </div>
          );
        })}
      </div>

      {/* Interactive Charts Row */}
      <div className="grid lg:grid-cols-12 gap-5 items-stretch">
        {/* Left: Wave Comparison Bar Chart */}
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-5 flex flex-col justify-between shadow-xs">
          <div className="flex flex-wrap items-start justify-between gap-2 mb-4">
            <div>
              <h3 className="font-display text-base font-bold text-[#0F172A]">
                Kenya 2027 Demand Waves (SKUs vs. Trending)
              </h3>
              <p className="text-xs text-[#64748B] mt-0.5">
                Click any wave pill below or bar in the chart to filter the live trending catalogue.
              </p>
            </div>
            {waveId !== 'all' && (
              <button
                type="button"
                onClick={() => handleWaveSelect('all')}
                className="text-xs font-bold text-[#047857] hover:underline cursor-pointer"
              >
                Reset filter
              </button>
            )}
          </div>
          <div className="h-[260px] w-full min-w-0">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={waveData} margin={{ top: 8, right: 12, left: -12, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis
                  dataKey="name"
                  tick={{ fontSize: 11, fill: '#334155', fontWeight: 600 }}
                  axisLine={{ stroke: '#CBD5E1' }}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fontSize: 11, fill: '#64748B' }}
                  axisLine={false}
                  tickLine={false}
                  allowDecimals={false}
                />
                <Tooltip
                  cursor={{ fill: '#F8FAFC' }}
                  contentStyle={{
                    borderRadius: 12,
                    border: '1px solid #E2E8F0',
                    fontSize: 12,
                    boxShadow: '0 6px 18px rgba(15,23,42,0.08)',
                  }}
                  formatter={(value: unknown, name: unknown) => [
                    `${String(value)} SKUs`,
                    name === 'totalSkus' ? 'Total in wave' : 'Trending / Best Seller',
                  ]}
                />
                <Bar
                  dataKey="totalSkus"
                  radius={[6, 6, 0, 0]}
                  cursor="pointer"
                  onClick={(entry) => {
                    if (entry?.id) handleWaveSelect(entry.id as TrendWaveId);
                  }}
                >
                  {waveData.map((entry) => (
                    <Cell
                      key={entry.id}
                      fill={entry.color}
                      fillOpacity={waveId === 'all' || waveId === entry.id ? 0.92 : 0.28}
                    />
                  ))}
                </Bar>
                <Bar dataKey="trendingSkus" fill="#0F172A" fillOpacity={0.28} radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-3 pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#64748B]">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-xs bg-[#059669] inline-block" />
              Coloured bar: total SKUs in demand wave
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-xs bg-[#0F172A]/30 inline-block" />
              Overlay bar: trending &amp; best-seller SKUs
            </span>
          </div>
        </div>

        {/* Right: Q1 Demand Mix Donut */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-5 flex flex-col justify-between shadow-xs">
          <div>
            <h3 className="font-display text-base font-bold text-[#0F172A]">Q1 2027 Demand Tier Mix</h3>
            <p className="text-xs text-[#64748B] mt-0.5">
              Share of catalog classified by expected Kenyan buying velocity.
            </p>
          </div>
          <div className="grid sm:grid-cols-2 gap-3 items-center my-2">
            <div className="h-[200px] w-full min-w-0">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={demandMix}
                    dataKey="count"
                    nameKey="level"
                    cx="50%"
                    cy="50%"
                    innerRadius={52}
                    outerRadius={82}
                    paddingAngle={3}
                  >
                    {demandMix.map((entry) => (
                      <Cell key={entry.level} fill={entry.color} stroke="#FFFFFF" strokeWidth={2} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{
                      borderRadius: 10,
                      border: '1px solid #E2E8F0',
                      fontSize: 12,
                    }}
                    formatter={(value: unknown, name: unknown) => [`${String(value)} SKUs`, String(name)]}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <div className="space-y-2.5">
              {demandMix.map((d) => (
                <div key={d.level} className="flex items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="w-3 h-3 rounded-xs shrink-0" style={{ backgroundColor: d.color }} />
                    <span className="font-semibold text-[#0F172A] truncate">{d.level}</span>
                  </div>
                  <span className="font-bold tabular-nums text-[#334155] shrink-0">
                    {d.count} <span className="font-normal text-[#64748B]">({d.pct}%)</span>
                  </span>
                </div>
              ))}
            </div>
          </div>
          <div className="pt-3 border-t border-slate-100 text-[11px] text-[#475569] flex items-center justify-between gap-2 tabular-nums">
            <span>Stocked &amp; ready to dispatch</span>
            <span className="font-bold text-[#047857]">
              {metrics.inStockCount} / {metrics.totalSkus} ({metrics.inStockPct}%)
            </span>
          </div>
        </div>
      </div>

      {/* Top Aisles Density Bar + Selected Month Playbook */}
      <div className="grid lg:grid-cols-12 gap-5 items-stretch">
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-5 shadow-xs">
          <div className="flex items-start justify-between gap-2 mb-3">
            <div>
              <h3 className="font-display text-base font-bold text-[#0F172A]">
                Top Performing Aisles by Trending Depth
              </h3>
              <p className="text-xs text-[#64748B] mt-0.5">
                Aisles carrying the highest count of trending and fast-moving products.
              </p>
            </div>
          </div>
          <div className="h-[240px] w-full min-w-0">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={topCategories}
                layout="vertical"
                margin={{ top: 4, right: 20, left: 6, bottom: 4 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" horizontal={false} />
                <XAxis type="number" tick={{ fontSize: 11, fill: '#64748B' }} allowDecimals={false} axisLine={false} tickLine={false} />
                <YAxis
                  type="category"
                  dataKey="name"
                  width={154}
                  tick={{ fontSize: 11, fill: '#1E293B', fontWeight: 500 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  contentStyle={{ borderRadius: 10, border: '1px solid #E2E8F0', fontSize: 12 }}
                  formatter={(value: unknown) => [`${String(value)} SKUs`, 'Trending / Live']}
                />
                <Bar dataKey="totalSkus" radius={[0, 6, 6, 0]} barSize={16}>
                  {topCategories.map((c) => (
                    <Cell key={c.categoryId} fill={c.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-5 rounded-2xl border border-[#FDE68A] bg-gradient-to-br from-[#FFFBEB] via-[#FFFFFF] to-[#ECFDF5] p-5 flex flex-col justify-between gap-4 shadow-xs">
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-[#B45309]">
                <TrendingUp className="w-3.5 h-3.5" />
                {activeCalendar.month} Focus
              </span>
              <span className="text-[11px] font-semibold text-[#047857]">Q1 2027 Calendar</span>
            </div>
            <h3 className="font-display text-lg font-bold text-[#0F172A]">{activeCalendar.theme}</h3>
            <p className="text-xs text-[#334155] leading-relaxed">{activeCalendar.recommendedAction}</p>
            <div className="pt-1 flex flex-wrap gap-1.5">
              {activeCalendar.priorityFocus.map((focus) => (
                <span
                  key={focus}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-white border border-slate-200 text-[11px] font-semibold text-[#0F172A]"
                >
                  <CheckCircle2 className="w-3 h-3 text-[#059669]" />
                  {focus}
                </span>
              ))}
            </div>
          </div>

          <div className="pt-3 border-t border-[#FDE68A]/80">
            <p className="text-[11px] font-bold text-[#0F172A] mb-2">Biggest Live Savings Right Now</p>
            <div className="grid grid-cols-2 gap-2">
              {topDeals.slice(0, 4).map((p) => {
                const pct = getDiscountPercent(p);
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => (onOpenDetail ? onOpenDetail(p) : onAddCart(p))}
                    className="text-left p-2 rounded-lg bg-white border border-slate-200 hover:border-[#059669] transition-colors flex items-center gap-2 cursor-pointer min-w-0"
                  >
                    <img
                      src={p.imageUrl}
                      alt={p.name}
                      loading="lazy"
                      referrerPolicy="no-referrer"
                      className="w-9 h-9 rounded-md object-cover bg-slate-100 shrink-0"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-[11px] font-semibold text-[#0F172A] truncate">{p.name}</p>
                      <p className="text-[10px] font-bold text-[#BE123C] tabular-nums">
                        Save {pct}% · {formatKES(getEffectivePrice(p))}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* ALL Trending Kenya Items Showcase */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-5 shadow-xs">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <h3 className="font-display text-lg sm:text-xl font-bold text-[#0F172A]">
              All Trending Kenya Items — {activeCalendar.month} Ranking
            </h3>
            <p className="text-xs text-[#64748B] mt-0.5 tabular-nums">
              Showing {visibleProducts.length} of {rankedProducts.length} matching products ranked by seasonal demand, trend status &amp; value.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative flex-1 min-w-[200px] sm:w-56">
              <Search className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setExpandedAll(false);
                }}
                placeholder="Search trending items…"
                aria-label="Search trending Kenya 2027 items"
                className="w-full h-9 pl-9 pr-3 rounded-lg border border-slate-300 text-xs focus:outline-none focus:border-[#059669]"
              />
            </div>

            <button
              type="button"
              onClick={() => {
                setOnlyDeals((prev) => !prev);
                setExpandedAll(false);
              }}
              aria-pressed={onlyDeals}
              className={`h-9 px-3 rounded-lg border text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                onlyDeals
                  ? 'bg-[#E11D48] border-[#E11D48] text-white'
                  : 'bg-white border-slate-300 text-[#334155] hover:border-[#E11D48] hover:text-[#BE123C]'
              }`}
            >
              Deals only
            </button>

            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as TrendSortOption)}
              aria-label="Sort trending products"
              className="h-9 pl-3 pr-7 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-[#0F172A] cursor-pointer"
            >
              <option value="rank">2027 Trend Rank</option>
              <option value="savings">Biggest Savings %</option>
              <option value="price_asc">Price: Low to High</option>
              <option value="price_desc">Price: High to Low</option>
            </select>
          </div>
        </div>

        {/* Colourful Wave Filter Tabs */}
        <div className="flex flex-wrap gap-2" role="tablist" aria-label="Filter by Kenya demand wave">
          <button
            type="button"
            role="tab"
            aria-selected={waveId === 'all'}
            onClick={() => handleWaveSelect('all')}
            className={`px-3.5 py-2 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
              waveId === 'all'
                ? 'bg-[#0F172A] text-white shadow-xs'
                : 'bg-slate-100 text-[#334155] hover:bg-slate-200'
            }`}
          >
            All Waves ({products.length})
          </button>
          {TREND_WAVES_2027.map((w) => {
            const count = waveData.find((d) => d.id === w.id)?.totalSkus ?? 0;
            const active = waveId === w.id;
            return (
              <button
                key={w.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => handleWaveSelect(w.id)}
                className="px-3.5 py-2 rounded-lg border text-xs font-bold transition-all cursor-pointer tabular-nums"
                style={
                  active
                    ? { backgroundColor: w.color, borderColor: w.color, color: '#FFFFFF' }
                    : { backgroundColor: w.softBg, borderColor: w.borderColor, color: w.textColor }
                }
              >
                {w.shortLabel} ({count})
              </button>
            );
          })}
        </div>

        {/* Responsive Trending Product Cards Grid */}
        {visibleProducts.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-10 text-center space-y-2">
            <p className="font-display text-sm font-bold text-[#0F172A]">No trending products match this filter</p>
            <p className="text-xs text-[#64748B]">Try clearing your search or switching back to All Waves.</p>
            <button
              type="button"
              onClick={() => {
                setQuery('');
                setOnlyDeals(false);
                setWaveId('all');
              }}
              className="mt-2 px-4 py-2 rounded-lg bg-[#059669] text-white text-xs font-bold hover:bg-[#047857] cursor-pointer"
            >
              Reset all filters
            </button>
          </div>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {visibleProducts.map((p) => {
              const effPrice = getEffectivePrice(p);
              const discPct = getDiscountPercent(p);
              const savings = getSavingsAmount(p);
              const wave = resolveProductWave(p.categoryId);
              const demandLevel = classifyDemandLevel({
                categoryId: p.categoryId,
                bestSeller: p.bestSeller,
                trending: p.trending,
                name: p.name,
              });
              const demandColor = DEMAND_COLORS[demandLevel];
              const inStock = p.availableQuantity > 0;

              return (
                <article
                  key={p.id}
                  className="group bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col justify-between transition-colors hover:border-slate-300"
                >
                  <div>
                    <div
                      className={`relative aspect-[4/3] bg-slate-100 overflow-hidden ${onOpenDetail ? 'cursor-pointer' : ''}`}
                      onClick={() => onOpenDetail?.(p)}
                    >
                      <ProductThumb src={p.imageUrl} alt={p.name} />
                      <div className="h-1 w-full absolute bottom-0 left-0" style={{ backgroundColor: wave.color }} />
                      {discPct > 0 && (
                        <span className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded-md bg-[#E11D48] text-white text-[10px] font-bold tabular-nums shadow-xs">
                          -{discPct}%
                        </span>
                      )}
                      {p.trending && (
                        <span className="absolute top-2.5 right-2.5 px-2 py-0.5 rounded-md bg-[#0F172A]/85 text-[#FDE68A] text-[10px] font-bold">
                          Trending
                        </span>
                      )}
                    </div>

                    <div className="p-3.5 space-y-1.5">
                      <p className="text-[11px] font-semibold truncate" style={{ color: wave.textColor }}>
                        {p.categoryName} · {demandLevel} Demand
                      </p>
                      <h4
                        onClick={() => onOpenDetail?.(p)}
                        className={`text-sm font-bold text-[#0F172A] leading-snug line-clamp-2 min-h-[2.5rem] ${
                          onOpenDetail ? 'cursor-pointer hover:text-[#047857]' : ''
                        }`}
                      >
                        {p.name}
                      </h4>
                      <p className="text-[11px] text-[#64748B] truncate">
                        {p.brand} · {p.unit}
                      </p>

                      <div className="pt-1 flex items-baseline gap-2 tabular-nums">
                        <span className="font-display text-base font-bold text-[#0F172A]">
                          {formatKES(effPrice)}
                        </span>
                        {discPct > 0 && (
                          <span className="text-xs text-[#94A3B8] line-through">
                            {formatKES(p.sellingPrice)}
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] font-medium tabular-nums" style={{ color: demandColor }}>
                        {savings > 0 ? `Save ${formatKES(savings)} · ` : ''}
                        {inStock ? `${p.availableQuantity} in stock` : 'Temporarily out of stock'}
                      </p>
                    </div>
                  </div>

                  <div className="px-3.5 pb-3.5 flex items-center gap-2">
                    <button
                      type="button"
                      disabled={!inStock}
                      onClick={() => onAddCart(p)}
                      className="flex-1 h-9 rounded-lg bg-[#059669] hover:bg-[#047857] disabled:bg-slate-200 disabled:text-slate-500 text-white text-xs font-bold transition-colors cursor-pointer disabled:cursor-not-allowed"
                    >
                      {inStock ? 'Add to Cart' : 'Out of Stock'}
                    </button>
                    {onOpenCategory && (
                      <button
                        type="button"
                        onClick={() => onOpenCategory(p.categoryId)}
                        title={`Open ${p.categoryName} aisle`}
                        aria-label={`Open ${p.categoryName} aisle`}
                        className="w-9 h-9 rounded-lg border border-slate-200 hover:border-[#059669] text-[#334155] hover:text-[#047857] flex items-center justify-center transition-colors cursor-pointer"
                      >
                        <ArrowRight className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}

        {rankedProducts.length > 16 && (
          <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => setExpandedAll((prev) => !prev)}
              className="px-5 py-2.5 rounded-xl border border-[#059669] bg-[#ECFDF5] text-[#065F46] text-xs font-bold hover:bg-[#059669] hover:text-white transition-colors cursor-pointer"
            >
              {expandedAll
                ? 'Show Top 16 Trending Items'
                : `Show All ${rankedProducts.length} Trending Items`}
            </button>
          </div>
        )}
      </div>

      {/* Featured January 2027 Promotional Bundles Strip */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-display text-lg font-bold text-[#0F172A]">
              High-Demand Q1 2027 Shopping Bundles
            </h3>
            <p className="text-xs text-[#64748B]">
              Curated value packs designed for Kenyan households, parents, students, and small businesses.
            </p>
          </div>
          <button
            type="button"
            onClick={onGoShop}
            className="inline-flex items-center gap-1 text-xs font-bold text-[#047857] hover:underline cursor-pointer"
          >
            <span>Explore all bundles in Shop</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {PROMOTIONAL_BUNDLES_2027.slice(0, 4).map((b, idx) => {
            const accent = BUNDLE_ACCENTS[idx % BUNDLE_ACCENTS.length];
            return (
              <div
                key={b.title}
                className="bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col justify-between shadow-xs"
              >
                <div>
                  <div className={`h-1.5 ${accent.bar}`} />
                  <div className="p-4 space-y-1.5">
                    <p className={`text-[10px] font-bold uppercase tracking-wide ${accent.text}`}>
                      {b.audience}
                    </p>
                    <h4 className="font-display text-sm font-bold text-[#0F172A]">{b.title}</h4>
                    <p className="text-xs text-[#475569] leading-relaxed">{b.contents}</p>
                  </div>
                </div>
                <div className={`px-4 py-3 border-t ${accent.border} ${accent.soft}`}>
                  <p className={`text-xs font-bold tabular-nums ${accent.text}`}>{b.indicativeRangeKES}</p>
                  <p className="text-[11px] text-[#334155] mt-0.5">{b.suggestedPromo}</p>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
