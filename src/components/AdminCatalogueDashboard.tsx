import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Download,
  FileSpreadsheet,
  FolderKanban,
  Layers,
  Package,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  Search,
  Sparkles,
  Trash2,
  TrendingUp,
  Upload,
} from 'lucide-react';
import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { AdminProduct, Branch, Category, Supplier } from '../shared/types';
import { api } from '../lib/api';
import { buildCatalogueExportCsv } from '../utils/catalogueCsv';
import { buildWaveChartData } from '../utils/kenyaTrending2027';
import {
  calculateProductProfit,
  classifyDemandLevel,
  classifyProcurementMode,
  isRegulatedHealthItem,
  PROMOTIONAL_BUNDLES_2027,
  Q1_2027_MARKETING_CALENDAR,
  RETENTION_RECOMMENDATIONS_2027,
  type DemandLevel,
  type ProcurementMode,
} from '../utils/catalogue2027Insights';
import { formatKES } from '../utils/commerce';
import { AdminProductManager } from './AdminProductManager';

interface AdminCatalogueDashboardProps {
  products: AdminProduct[];
  categories: Category[];
  branches: Branch[];
  suppliers: Supplier[];
  csvText: string;
  onCsvTextChange: (val: string) => void;
  onBulkCsv: () => void;
  onOpenScanner: () => void;
  onRefresh: () => void;
  onStorefrontChanged: () => void;
  onNotify: (msg: string) => void;
  autoOpenCreateTick?: number;
  initialMode?: CatalogueMode;
}

type CatalogueMode = 'table' | 'spreadsheet' | 'categories' | 'csv' | 'strategy2027';
type ProductStatus = 'active' | 'out_of_stock' | 'draft';

interface RowDraft {
  name: string;
  brand: string;
  categoryId: string;
  unit: string;
  buyingPrice: string;
  sellingPrice: string;
  discountedPrice: string;
  availableQuantity: string;
  status: ProductStatus;
  featured: boolean;
  bestSeller: boolean;
  newArrival: boolean;
  trending: boolean;
}

function toDraft(p: AdminProduct): RowDraft {
  return {
    name: p.name,
    brand: p.brand,
    categoryId: p.categoryId,
    unit: p.unit,
    buyingPrice: String(p.buyingPrice),
    sellingPrice: String(p.sellingPrice),
    discountedPrice: p.discountedPrice ? String(p.discountedPrice) : '',
    availableQuantity: String(p.availableQuantity),
    status: p.status,
    featured: Boolean(p.featured),
    bestSeller: Boolean(p.bestSeller),
    newArrival: Boolean(p.newArrival),
    trending: Boolean(p.trending),
  };
}

export function AdminCatalogueDashboard(props: AdminCatalogueDashboardProps) {
  const {
    products,
    categories,
    branches,
    suppliers,
    csvText,
    onCsvTextChange,
    onBulkCsv,
    onOpenScanner,
    onRefresh,
    onStorefrontChanged,
    onNotify,
    autoOpenCreateTick = 0,
    initialMode = 'table',
  } = props;

  const [mode, setMode] = useState<CatalogueMode>(initialMode);

  useEffect(() => {
    if (autoOpenCreateTick > 0) {
      setMode('table');
    }
  }, [autoOpenCreateTick]);

  // KPI metrics including live gross margin & indicative stock profit
  const kpis = useMemo(() => {
    const active = products.filter((p) => p.status === 'active').length;
    const draft = products.filter((p) => p.status === 'draft').length;
    const lowStock = products.filter((p) => p.availableQuantity <= p.minStockLevel).length;
    const onSale = products.filter((p) => p.discountedPrice && p.discountedPrice < p.sellingPrice).length;
    let marginSum = 0;
    let estStockProfit = 0;
    const demandCounts: Record<DemandLevel, number> = {
      'Very High': 0,
      High: 0,
      Medium: 0,
      Seasonal: 0,
    };
    const procurementCounts: Record<ProcurementMode, number> = {
      'Short Shelf Life': 0,
      'Cold / Careful Storage': 0,
      'Bulk Purchase': 0,
      'Seasonal Priority': 0,
      'Frequent Restock': 0,
    };
    let regulatedHealthCount = 0;
    let naivasVerifiedCount = 0;
    let indicative2027Count = 0;

    for (const p of products) {
      const pf = calculateProductProfit(p.buyingPrice, p.sellingPrice, p.discountedPrice);
      marginSum += pf.grossMarginPct;
      estStockProfit += Math.max(0, pf.grossProfit) * Math.max(0, p.availableQuantity);
      demandCounts[
        classifyDemandLevel({
          categoryId: p.categoryId,
          bestSeller: p.bestSeller,
          trending: p.trending,
          name: p.name,
        })
      ]++;
      procurementCounts[classifyProcurementMode(p.categoryId)]++;
      if (isRegulatedHealthItem({ categoryId: p.categoryId, name: p.name })) regulatedHealthCount++;
      if (p.platformSource === 'Naivas Online Reference Rate') naivasVerifiedCount++;
      if (p.platformSource === 'Indicative 2027 Market Estimate') indicative2027Count++;
    }

    const avgMarginPct = products.length > 0 ? Math.round((marginSum / products.length) * 10) / 10 : 0;

    return {
      total: products.length,
      active,
      draft,
      lowStock,
      onSale,
      aisles: categories.length,
      avgMarginPct,
      estStockProfit,
      demandCounts,
      procurementCounts,
      regulatedHealthCount,
      naivasVerifiedCount,
      indicative2027Count,
    };
  }, [products, categories]);

  // --- Spreadsheet & Bulk Edit state ---
  const [sheetSearch, setSheetSearch] = useState('');
  const [sheetCat, setSheetCat] = useState('all');
  const [sheetStatus, setSheetStatus] = useState<'all' | ProductStatus | 'low_stock' | 'dirty'>('all');
  const [drafts, setDrafts] = useState<Record<string, RowDraft>>({});
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [savingSheet, setSavingSheet] = useState(false);

  // Bulk bar inputs
  const [bulkStatus, setBulkStatus] = useState<ProductStatus>('active');
  const [bulkCategoryId, setBulkCategoryId] = useState(categories[0]?.id || '');
  const [bulkPercent, setBulkPercent] = useState('5');
  const [bulkFlag, setBulkFlag] = useState<'featured' | 'bestSeller' | 'newArrival' | 'trending'>('featured');
  const [bulkBusy, setBulkBusy] = useState(false);
  const [confirmBulkDelete, setConfirmBulkDelete] = useState(false);

  // --- Category Editor state ---
  const [catName, setCatName] = useState('');
  const [catDesc, setCatDesc] = useState('');
  const [catImg, setCatImg] = useState('');
  const [catSaving, setCatSaving] = useState(false);
  const [editingCatId, setEditingCatId] = useState<string | null>(null);
  const [catDraft, setCatDraft] = useState<{ name: string; description: string; imageUrl: string; sortOrder: string }>({
    name: '',
    description: '',
    imageUrl: '',
    sortOrder: '0',
  });
  const [deletingCatId, setDeletingCatId] = useState<string | null>(null);

  // --- CSV Export & Upsert state ---
  const [upsertCsv, setUpsertCsv] = useState('');
  const [upsertBusy, setUpsertBusy] = useState(false);
  const [upsertResult, setUpsertResult] = useState<{ added: number; updated: number; skipped: number } | null>(null);
  const csvFileRef = useRef<HTMLInputElement | null>(null);

  const dirtyIds = useMemo(() => Object.keys(drafts), [drafts]);

  const sheetProducts = useMemo(() => {
    const q = sheetSearch.trim().toLowerCase();
    return products.filter((p) => {
      if (sheetCat !== 'all' && p.categoryId !== sheetCat) return false;
      if (sheetStatus === 'dirty' && !drafts[p.id]) return false;
      if (sheetStatus === 'low_stock' && p.availableQuantity > p.minStockLevel) return false;
      if (
        sheetStatus !== 'all' &&
        sheetStatus !== 'dirty' &&
        sheetStatus !== 'low_stock' &&
        p.status !== sheetStatus
      ) {
        return false;
      }
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.brand.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.barcode.toLowerCase().includes(q) ||
        p.categoryName.toLowerCase().includes(q)
      );
    });
  }, [products, sheetSearch, sheetCat, sheetStatus, drafts]);

  const setField = <K extends keyof RowDraft>(p: AdminProduct, field: K, value: RowDraft[K]) => {
    setDrafts((prev) => {
      const current = prev[p.id] ?? toDraft(p);
      return { ...prev, [p.id]: { ...current, [field]: value } };
    });
  };

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const allVisibleSelected =
    sheetProducts.length > 0 && sheetProducts.every((p) => selectedIds.includes(p.id));

  const toggleSelectAllVisible = () => {
    if (allVisibleSelected) {
      const vis = new Set(sheetProducts.map((p) => p.id));
      setSelectedIds((prev) => prev.filter((id) => !vis.has(id)));
    } else {
      setSelectedIds((prev) => Array.from(new Set([...prev, ...sheetProducts.map((p) => p.id)])));
    }
  };

  const handleSaveAllSheet = async () => {
    if (dirtyIds.length === 0) return;
    setSavingSheet(true);
    let saved = 0;
    const failed: string[] = [];

    for (const id of dirtyIds) {
      const orig = products.find((p) => p.id === id);
      const d = drafts[id];
      if (!orig || !d) continue;

      const sell = Number(d.sellingPrice);
      const buy = Number(d.buyingPrice);
      const disc = d.discountedPrice.trim() ? Number(d.discountedPrice) : null;
      const qty = Number(d.availableQuantity);

      if (!d.name.trim() || !Number.isFinite(sell) || sell <= 0 || !Number.isFinite(buy) || buy < 0) {
        failed.push(orig.name);
        continue;
      }
      if (disc !== null && (!Number.isFinite(disc) || disc <= 0 || disc >= sell)) {
        failed.push(`${orig.name} (discount must be lower than sell price)`);
        continue;
      }

      try {
        await api.updateProduct(id, {
          name: d.name.trim(),
          brand: d.brand.trim() || orig.brand,
          categoryId: d.categoryId,
          unit: d.unit.trim() || orig.unit,
          buyingPrice: Math.round(buy),
          sellingPrice: Math.round(sell),
          discountedPrice: disc === null ? null : Math.round(disc),
          availableQuantity: Number.isFinite(qty) && qty >= 0 ? Math.floor(qty) : orig.availableQuantity,
          status: d.status,
          featured: d.featured,
          bestSeller: d.bestSeller,
          newArrival: d.newArrival,
          trending: d.trending,
        });
        saved++;
      } catch (err) {
        failed.push(`${orig.name} (${err instanceof Error ? err.message : 'failed'})`);
      }
    }

    setSavingSheet(false);
    if (saved > 0) {
      setDrafts((prev) => {
        const next = { ...prev };
        for (const id of dirtyIds) {
          const orig = products.find((p) => p.id === id);
          if (orig && !failed.some((f) => f.startsWith(orig.name))) delete next[id];
        }
        return next;
      });
      onRefresh();
      onStorefrontChanged();
    }
    if (failed.length > 0) {
      onNotify(`Saved ${saved} item(s). ${failed.length} could not save: ${failed[0]}`);
    } else {
      onNotify(`Saved changes to ${saved} catalogue item(s).`);
    }
  };

  const runBulkAction = async (
    action: 'set_status' | 'set_category' | 'adjust_price_percent' | 'set_flag' | 'delete',
    extra: Record<string, unknown> = {}
  ) => {
    if (selectedIds.length === 0) return;
    setBulkBusy(true);
    try {
      const res = await api.bulkUpdateProducts({
        ids: selectedIds,
        action,
        ...(extra as {
          status?: ProductStatus;
          categoryId?: string;
          percent?: number;
          flag?: 'featured' | 'bestSeller' | 'newArrival' | 'trending';
          enabled?: boolean;
        }),
      });
      setSelectedIds([]);
      setConfirmBulkDelete(false);
      onRefresh();
      onStorefrontChanged();
      onNotify(`Updated ${res.affected} selected product(s).`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Bulk update failed.');
    } finally {
      setBulkBusy(false);
    }
  };

  const handleCreateCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!catName.trim()) return;
    setCatSaving(true);
    try {
      await api.createCategory({
        name: catName.trim(),
        description: catDesc.trim() || undefined,
        imageUrl: catImg.trim() || undefined,
      });
      setCatName('');
      setCatDesc('');
      setCatImg('');
      onRefresh();
      onStorefrontChanged();
      onNotify('New supermarket aisle created.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Could not create aisle.');
    } finally {
      setCatSaving(false);
    }
  };

  const startEditCategory = (c: Category) => {
    setEditingCatId(c.id);
    setCatDraft({
      name: c.name,
      description: c.description || '',
      imageUrl: c.imageUrl || '',
      sortOrder: String(c.sortOrder ?? 0),
    });
  };

  const handleSaveCategory = async (id: string) => {
    if (!catDraft.name.trim()) return;
    setCatSaving(true);
    try {
      await api.updateCategory(id, {
        name: catDraft.name.trim(),
        description: catDraft.description.trim(),
        imageUrl: catDraft.imageUrl.trim() || undefined,
        sortOrder: Number.isFinite(Number(catDraft.sortOrder)) ? Math.floor(Number(catDraft.sortOrder)) : 0,
      });
      setEditingCatId(null);
      onRefresh();
      onStorefrontChanged();
      onNotify('Category updated across the storefront.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Could not update category.');
    } finally {
      setCatSaving(false);
    }
  };

  const handleDeleteCategory = async (c: Category) => {
    setDeletingCatId(c.id);
    try {
      await api.deleteCategory(c.id);
      onRefresh();
      onStorefrontChanged();
      onNotify(`Deleted aisle "${c.name}".`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Could not delete category.');
    } finally {
      setDeletingCatId(null);
    }
  };

  const handleExportCatalogueCsv = () => {
    const csv = '\uFEFF' + buildCatalogueExportCsv(products);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `online-doorstep-2027-catalogue-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    onNotify(`Exported ${products.length} products to Excel-ready 2027 CSV.`);
  };

  const handleLoadCsvFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setUpsertCsv(reader.result);
        setUpsertResult(null);
      }
    };
    reader.readAsText(file);
  };

  const handleRunUpsertCsv = async () => {
    if (!upsertCsv.trim()) {
      onNotify('Paste CSV rows or upload a CSV file first.');
      return;
    }
    setUpsertBusy(true);
    setUpsertResult(null);
    try {
      const res = await api.bulkImportCsv(upsertCsv);
      const summary = {
        added: res.added || 0,
        updated: res.updated || 0,
        skipped: res.skipped || 0,
      };
      setUpsertResult(summary);
      onRefresh();
      onStorefrontChanged();
      onNotify(`CSV applied: ${summary.updated} updated, ${summary.added} added, ${summary.skipped} skipped.`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'CSV upsert failed.');
    } finally {
      setUpsertBusy(false);
    }
  };

  const modes: Array<{ id: CatalogueMode; label: string; icon: typeof Package; badge?: string }> = [
    { id: 'table', label: 'Catalogue Table', icon: Package },
    {
      id: 'spreadsheet',
      label: 'Spreadsheet & Bulk Edit',
      icon: FileSpreadsheet,
      badge: dirtyIds.length > 0 ? `${dirtyIds.length} unsaved` : undefined,
    },
    { id: 'categories', label: 'Categories & Aisles', icon: FolderKanban },
    { id: 'csv', label: 'CSV Export & Upsert', icon: Layers },
    { id: 'strategy2027', label: '2027 Strategy & Profit', icon: TrendingUp },
  ];

  return (
    <div className="space-y-5">
      {/* Colour-Coded Catalogue KPI Summary */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3">
        {[
          { label: 'Total Products', value: kpis.total, tone: 'text-[#0F172A]', bar: 'bg-[#0F172A]' },
          { label: 'Active Live', value: kpis.active, tone: 'text-[#065F46]', bar: 'bg-[#059669]' },
          { label: 'Total Aisles', value: kpis.aisles, tone: 'text-[#1E3A8A]', bar: 'bg-[#2563EB]' },
          { label: 'Avg Gross Margin', value: `${kpis.avgMarginPct}%`, tone: 'text-[#0F766E]', bar: 'bg-[#0D9488]' },
          { label: 'Est. Stock Profit', value: formatKES(kpis.estStockProfit), tone: 'text-[#5B21B6]', bar: 'bg-[#7C3AED]' },
          { label: 'Low Stock', value: kpis.lowStock, tone: kpis.lowStock > 0 ? 'text-[#92400E]' : 'text-[#065F46]', bar: kpis.lowStock > 0 ? 'bg-[#D97706]' : 'bg-[#059669]' },
          { label: 'On Discount', value: kpis.onSale, tone: 'text-[#9F1239]', bar: 'bg-[#E11D48]' },
          { label: 'Draft / Hidden', value: kpis.draft, tone: 'text-slate-600', bar: 'bg-slate-400' },
        ].map((card) => (
          <div key={card.label} className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-xs">
            <div className={`h-1 ${card.bar}`} />
            <div className="px-3.5 py-3">
              <p className="text-[11px] font-medium text-[#55635B] truncate">{card.label}</p>
              <p className={`text-lg font-bold tabular-nums mt-0.5 truncate ${card.tone}`}>{card.value}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Mode Switcher Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white border border-[#E0E7E2] rounded-xl p-2">
        <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label="Catalogue editing modes">
          {modes.map((m) => {
            const Icon = m.icon;
            const active = mode === m.id;
            return (
              <button
                key={m.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setMode(m.id)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#168447] text-white shadow-xs'
                    : 'text-[#202A24] hover:bg-[#F2F7F4]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{m.label}</span>
                {m.badge && (
                  <span
                    className={`ml-1 px-1.5 py-0.5 rounded text-[10px] font-bold ${
                      active ? 'bg-[#F3A712] text-[#202A24]' : 'bg-amber-100 text-amber-900'
                    }`}
                  >
                    {m.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={handleExportCatalogueCsv}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#168447]/30 bg-[#E6F3EC] text-[#116A39] text-xs font-semibold hover:bg-[#D4EBDD] cursor-pointer"
        >
          <Download className="w-3.5 h-3.5" />
          <span>Export Import-Ready 2027 CSV ({products.length})</span>
        </button>
      </div>

      {/* MODE 1: Classic Catalogue Table + 15-field form + Barcode Scanner */}
      {mode === 'table' && (
        <AdminProductManager
          products={products}
          categories={categories}
          branches={branches}
          suppliers={suppliers}
          csvText={csvText}
          onCsvTextChange={onCsvTextChange}
          onBulkCsv={onBulkCsv}
          onOpenScanner={onOpenScanner}
          onRefresh={onRefresh}
          onStorefrontChanged={onStorefrontChanged}
          onNotify={onNotify}
          autoOpenCreateTick={autoOpenCreateTick}
        />
      )}

      {/* MODE 2: Spreadsheet & Bulk Edit */}
      {mode === 'spreadsheet' && (
        <div className="space-y-4">
          {/* Filters + Save Bar */}
          <div className="bg-white border border-[#E0E7E2] rounded-xl p-4 flex flex-wrap items-end justify-between gap-3">
            <div className="flex flex-wrap items-end gap-3 flex-1 min-w-[260px]">
              <div className="flex-1 min-w-[200px]">
                <label htmlFor="sheet-search" className="block text-[11px] font-medium text-[#55635B] mb-1">
                  Search all products
                </label>
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-[#55635B] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="sheet-search"
                    type="search"
                    value={sheetSearch}
                    onChange={(e) => setSheetSearch(e.target.value)}
                    placeholder="Filter by name, brand, SKU, barcode"
                    className="w-full h-9 pl-8 pr-3 rounded-lg border border-[#E0E7E2] text-xs bg-white"
                  />
                </div>
              </div>
              <div>
                <label htmlFor="sheet-cat" className="block text-[11px] font-medium text-[#55635B] mb-1">
                  Aisle
                </label>
                <select
                  id="sheet-cat"
                  value={sheetCat}
                  onChange={(e) => setSheetCat(e.target.value)}
                  className="h-9 px-2.5 rounded-lg border border-[#E0E7E2] text-xs bg-white"
                >
                  <option value="all">All {categories.length} aisles</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="sheet-status" className="block text-[11px] font-medium text-[#55635B] mb-1">
                  Filter
                </label>
                <select
                  id="sheet-status"
                  value={sheetStatus}
                  onChange={(e) => setSheetStatus(e.target.value as typeof sheetStatus)}
                  className="h-9 px-2.5 rounded-lg border border-[#E0E7E2] text-xs bg-white"
                >
                  <option value="all">All statuses</option>
                  <option value="active">Active</option>
                  <option value="draft">Draft</option>
                  <option value="out_of_stock">Out of stock</option>
                  <option value="low_stock">Low stock</option>
                  <option value="dirty">Unsaved edits ({dirtyIds.length})</option>
                </select>
              </div>
            </div>

            <div className="flex items-center gap-2">
              {dirtyIds.length > 0 && (
                <button
                  type="button"
                  onClick={() => setDrafts({})}
                  disabled={savingSheet}
                  className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-[#E0E7E2] text-xs font-medium text-[#55635B] hover:text-[#202A24] cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Discard
                </button>
              )}
              <button
                type="button"
                disabled={dirtyIds.length === 0 || savingSheet}
                onClick={handleSaveAllSheet}
                className="inline-flex items-center gap-1.5 h-9 px-4 rounded-lg bg-[#168447] text-white text-xs font-bold hover:bg-[#126B39] disabled:opacity-50 cursor-pointer"
              >
                {savingSheet ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                <span>Save All Changes ({dirtyIds.length})</span>
              </button>
            </div>
          </div>

          {/* Bulk Action Bar (shown when rows are selected) */}
          {selectedIds.length > 0 && (
            <div className="bg-[#14452F] text-white rounded-xl p-3.5 flex flex-wrap items-center gap-3 text-xs">
              <span className="font-bold text-[#F3A712] tabular-nums">{selectedIds.length} selected</span>

              <div className="flex items-center gap-1.5">
                <select
                  aria-label="Bulk status"
                  value={bulkStatus}
                  onChange={(e) => setBulkStatus(e.target.value as ProductStatus)}
                  className="h-8 px-2 rounded-md bg-white text-[#202A24] text-xs"
                >
                  <option value="active">Active</option>
                  <option value="draft">Draft</option>
                  <option value="out_of_stock">Out of stock</option>
                </select>
                <button
                  type="button"
                  disabled={bulkBusy}
                  onClick={() => runBulkAction('set_status', { status: bulkStatus })}
                  className="h-8 px-2.5 rounded-md bg-white/15 hover:bg-white/25 font-semibold cursor-pointer"
                >
                  Apply Status
                </button>
              </div>

              <div className="flex items-center gap-1.5">
                <select
                  aria-label="Bulk category"
                  value={bulkCategoryId}
                  onChange={(e) => setBulkCategoryId(e.target.value)}
                  className="h-8 px-2 rounded-md bg-white text-[#202A24] text-xs max-w-[170px]"
                >
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  disabled={bulkBusy}
                  onClick={() => runBulkAction('set_category', { categoryId: bulkCategoryId })}
                  className="h-8 px-2.5 rounded-md bg-white/15 hover:bg-white/25 font-semibold cursor-pointer"
                >
                  Move Aisle
                </button>
              </div>

              <div className="flex items-center gap-1.5">
                <input
                  type="number"
                  aria-label="Price adjustment percent"
                  value={bulkPercent}
                  onChange={(e) => setBulkPercent(e.target.value)}
                  className="w-16 h-8 px-2 rounded-md bg-white text-[#202A24] text-xs text-right"
                />
                <span className="text-white/80">%</span>
                <button
                  type="button"
                  disabled={bulkBusy}
                  onClick={() => runBulkAction('adjust_price_percent', { percent: Number(bulkPercent) })}
                  className="h-8 px-2.5 rounded-md bg-[#F3A712] text-[#202A24] font-bold hover:brightness-105 cursor-pointer"
                >
                  Adjust Price
                </button>
              </div>

              <div className="flex items-center gap-1.5">
                <select
                  aria-label="Bulk merchandising flag"
                  value={bulkFlag}
                  onChange={(e) => setBulkFlag(e.target.value as typeof bulkFlag)}
                  className="h-8 px-2 rounded-md bg-white text-[#202A24] text-xs"
                >
                  <option value="featured">Featured</option>
                  <option value="bestSeller">Best Seller</option>
                  <option value="newArrival">New Arrival</option>
                  <option value="trending">Trending</option>
                </select>
                <button
                  type="button"
                  disabled={bulkBusy}
                  onClick={() => runBulkAction('set_flag', { flag: bulkFlag, enabled: true })}
                  className="h-8 px-2 rounded-md bg-white/15 hover:bg-white/25 font-semibold cursor-pointer"
                >
                  Tag On
                </button>
                <button
                  type="button"
                  disabled={bulkBusy}
                  onClick={() => runBulkAction('set_flag', { flag: bulkFlag, enabled: false })}
                  className="h-8 px-2 rounded-md bg-white/15 hover:bg-white/25 font-semibold cursor-pointer"
                >
                  Tag Off
                </button>
              </div>

              <div className="ml-auto flex items-center gap-2">
                {confirmBulkDelete ? (
                  <>
                    <button
                      type="button"
                      disabled={bulkBusy}
                      onClick={() => runBulkAction('delete')}
                      className="h-8 px-3 rounded-md bg-rose-600 hover:bg-rose-700 font-bold cursor-pointer"
                    >
                      Confirm Delete ({selectedIds.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmBulkDelete(false)}
                      className="h-8 px-2.5 rounded-md bg-white/15 hover:bg-white/25 cursor-pointer"
                    >
                      Cancel
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmBulkDelete(true)}
                    className="inline-flex items-center gap-1 h-8 px-2.5 rounded-md bg-rose-600/80 hover:bg-rose-600 font-semibold cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Delete
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Editable Grid */}
          <div className="bg-white border border-[#E0E7E2] rounded-xl overflow-x-auto">
            <table className="w-full text-left text-xs min-w-[1160px]">
              <thead className="border-b border-[#E0E7E2] bg-[#F8FAF8] text-[#55635B]">
                <tr>
                  <th className="p-2.5 w-9">
                    <input
                      type="checkbox"
                      aria-label="Select all visible products"
                      checked={allVisibleSelected}
                      onChange={toggleSelectAllVisible}
                      className="accent-[#168447] cursor-pointer"
                    />
                  </th>
                  <th className="p-2.5 font-medium">Product Name</th>
                  <th className="p-2.5 font-medium w-32">Brand</th>
                  <th className="p-2.5 font-medium w-44">Aisle</th>
                  <th className="p-2.5 font-medium w-28">Unit</th>
                  <th className="p-2.5 font-medium w-24 text-right">Cost</th>
                  <th className="p-2.5 font-medium w-24 text-right">Sell (KSh)</th>
                  <th className="p-2.5 font-medium w-24 text-right">Sale (KSh)</th>
                  <th className="p-2.5 font-medium w-20 text-right">Margin</th>
                  <th className="p-2.5 font-medium w-20 text-right">Stock</th>
                  <th className="p-2.5 font-medium w-28">Status</th>
                  <th className="p-2.5 font-medium w-40">Badges</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E0E7E2]">
                {sheetProducts.map((p) => {
                  const row = drafts[p.id] ?? toDraft(p);
                  const isDirty = Boolean(drafts[p.id]);
                  const isSel = selectedIds.includes(p.id);
                  return (
                    <tr
                      key={p.id}
                      className={
                        isDirty
                          ? 'bg-amber-50/70'
                          : isSel
                            ? 'bg-[#E6F3EC]/50'
                            : 'hover:bg-[#F8FAF8]/70'
                      }
                    >
                      <td className="p-2">
                        <input
                          type="checkbox"
                          aria-label={`Select ${p.name}`}
                          checked={isSel}
                          onChange={() => toggleSelect(p.id)}
                          className="accent-[#168447] cursor-pointer"
                        />
                      </td>
                      <td className="p-2">
                        <div className="flex items-center gap-2">
                          <img
                            src={p.imageUrl}
                            alt=""
                            className="w-7 h-7 rounded object-cover border border-[#E0E7E2] shrink-0"
                          />
                          <input
                            aria-label={`Name for ${p.name}`}
                            value={row.name}
                            onChange={(e) => setField(p, 'name', e.target.value)}
                            className="w-full h-8 px-2 rounded border border-[#E0E7E2] bg-white text-xs font-medium text-[#202A24]"
                          />
                        </div>
                      </td>
                      <td className="p-2">
                        <input
                          aria-label={`Brand for ${p.name}`}
                          value={row.brand}
                          onChange={(e) => setField(p, 'brand', e.target.value)}
                          className="w-full h-8 px-2 rounded border border-[#E0E7E2] bg-white text-xs"
                        />
                      </td>
                      <td className="p-2">
                        <select
                          aria-label={`Category for ${p.name}`}
                          value={row.categoryId}
                          onChange={(e) => setField(p, 'categoryId', e.target.value)}
                          className="w-full h-8 px-1.5 rounded border border-[#E0E7E2] bg-white text-xs"
                        >
                          {categories.map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.name}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="p-2">
                        <input
                          aria-label={`Unit for ${p.name}`}
                          value={row.unit}
                          onChange={(e) => setField(p, 'unit', e.target.value)}
                          className="w-full h-8 px-2 rounded border border-[#E0E7E2] bg-white text-xs"
                        />
                      </td>
                      <td className="p-2">
                        <input
                          type="number"
                          min="0"
                          aria-label={`Cost for ${p.name}`}
                          value={row.buyingPrice}
                          onChange={(e) => setField(p, 'buyingPrice', e.target.value)}
                          className="w-full h-8 px-2 rounded border border-[#E0E7E2] bg-white text-xs text-right tabular-nums"
                        />
                      </td>
                      <td className="p-2">
                        <input
                          type="number"
                          min="1"
                          aria-label={`Sell price for ${p.name}`}
                          value={row.sellingPrice}
                          onChange={(e) => setField(p, 'sellingPrice', e.target.value)}
                          className="w-full h-8 px-2 rounded border border-[#168447]/40 bg-white text-xs font-semibold text-[#14452F] text-right tabular-nums"
                        />
                      </td>
                      <td className="p-2">
                        <input
                          type="number"
                          min="0"
                          placeholder="—"
                          aria-label={`Sale price for ${p.name}`}
                          value={row.discountedPrice}
                          onChange={(e) => setField(p, 'discountedPrice', e.target.value)}
                          className="w-full h-8 px-2 rounded border border-[#E0E7E2] bg-white text-xs text-right tabular-nums"
                        />
                      </td>
                      <td className="p-2 text-right tabular-nums">
                        {(() => {
                          const pf = calculateProductProfit(
                            Number(row.buyingPrice) || 0,
                            Number(row.sellingPrice) || 0,
                            row.discountedPrice.trim() ? Number(row.discountedPrice) : null
                          );
                          const tone =
                            pf.grossMarginPct < 10
                              ? 'text-rose-700'
                              : pf.grossMarginPct >= 22
                                ? 'text-[#168447]'
                                : 'text-[#202A24]';
                          return (
                            <span className={`font-semibold ${tone}`} title={`Gross profit: ${formatKES(pf.grossProfit)}`}>
                              {pf.grossMarginPct}%
                            </span>
                          );
                        })()}
                      </td>
                      <td className="p-2">
                        <input
                          type="number"
                          min="0"
                          aria-label={`Stock for ${p.name}`}
                          value={row.availableQuantity}
                          onChange={(e) => setField(p, 'availableQuantity', e.target.value)}
                          className="w-full h-8 px-2 rounded border border-[#E0E7E2] bg-white text-xs text-right tabular-nums"
                        />
                      </td>
                      <td className="p-2">
                        <select
                          aria-label={`Status for ${p.name}`}
                          value={row.status}
                          onChange={(e) => setField(p, 'status', e.target.value as ProductStatus)}
                          className="w-full h-8 px-1.5 rounded border border-[#E0E7E2] bg-white text-xs"
                        >
                          <option value="active">Active</option>
                          <option value="draft">Draft</option>
                          <option value="out_of_stock">Out</option>
                        </select>
                      </td>
                      <td className="p-2">
                        <div className="flex items-center gap-1">
                          {(
                            [
                              ['featured', 'F', 'Featured'],
                              ['bestSeller', 'B', 'Best seller'],
                              ['newArrival', 'N', 'New arrival'],
                              ['trending', 'T', 'Trending'],
                            ] as const
                          ).map(([key, short, title]) => (
                            <button
                              key={key}
                              type="button"
                              title={title}
                              aria-pressed={row[key]}
                              onClick={() => setField(p, key, !row[key])}
                              className={`w-7 h-7 rounded text-[10px] font-bold border cursor-pointer ${
                                row[key]
                                  ? 'bg-[#168447] text-white border-[#168447]'
                                  : 'bg-white text-[#55635B] border-[#E0E7E2] hover:bg-[#F2F7F4]'
                              }`}
                            >
                              {short}
                            </button>
                          ))}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p className="text-[11px] text-[#55635B]">
            Showing {sheetProducts.length} of {products.length} items · Badge keys: <strong>F</strong> Featured,{' '}
            <strong>B</strong> Best seller, <strong>N</strong> New arrival, <strong>T</strong> Trending. Every change is logged in Audit.
          </p>
        </div>
      )}

      {/* MODE 3: Categories & Aisles Manager */}
      {mode === 'categories' && (
        <div className="space-y-5">
          <form
            onSubmit={handleCreateCategory}
            className="bg-white border border-[#E0E7E2] rounded-xl p-5 grid sm:grid-cols-4 gap-3 items-end"
          >
            <div>
              <label htmlFor="cat-new-name" className="block text-[11px] font-medium text-[#55635B] mb-1">
                New aisle name
              </label>
              <input
                id="cat-new-name"
                required
                value={catName}
                onChange={(e) => setCatName(e.target.value)}
                placeholder="e.g. Organic Honey & Jams"
                className="w-full h-9 px-3 rounded-lg border border-[#E0E7E2] text-xs bg-white"
              />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="cat-new-desc" className="block text-[11px] font-medium text-[#55635B] mb-1">
                Short description
              </label>
              <input
                id="cat-new-desc"
                value={catDesc}
                onChange={(e) => setCatDesc(e.target.value)}
                placeholder="Describe what shoppers will find in this aisle"
                className="w-full h-9 px-3 rounded-lg border border-[#E0E7E2] text-xs bg-white"
              />
            </div>
            <div>
              <button
                type="submit"
                disabled={catSaving}
                className="w-full h-9 px-4 rounded-lg bg-[#168447] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 hover:bg-[#126B39] disabled:opacity-60 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Supermarket Aisle
              </button>
            </div>
            <div className="sm:col-span-4">
              <label htmlFor="cat-new-img" className="block text-[11px] font-medium text-[#55635B] mb-1">
                Optional cover image URL
              </label>
              <input
                id="cat-new-img"
                value={catImg}
                onChange={(e) => setCatImg(e.target.value)}
                placeholder="https://... or /assets/..."
                className="w-full h-9 px-3 rounded-lg border border-[#E0E7E2] text-xs bg-white"
              />
            </div>
          </form>

          <div className="grid md:grid-cols-2 gap-3.5">
            {categories
              .slice()
              .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0))
              .map((c) => {
                const count = products.filter((p) => p.categoryId === c.id).length;
                const isEditing = editingCatId === c.id;
                return (
                  <div
                    key={c.id}
                    className="bg-white border border-[#E0E7E2] rounded-xl p-4 flex items-start gap-3.5"
                  >
                    <img
                      src={isEditing && catDraft.imageUrl ? catDraft.imageUrl : c.imageUrl}
                      alt={c.name}
                      className="w-14 h-14 rounded-lg object-cover border border-[#E0E7E2] shrink-0 bg-[#F2F7F4]"
                    />
                    <div className="flex-1 min-w-0">
                      {isEditing ? (
                        <div className="space-y-2">
                          <input
                            value={catDraft.name}
                            onChange={(e) => setCatDraft((prev) => ({ ...prev, name: e.target.value }))}
                            className="w-full h-8 px-2.5 rounded border border-[#168447] text-xs font-semibold"
                          />
                          <input
                            value={catDraft.description}
                            onChange={(e) => setCatDraft((prev) => ({ ...prev, description: e.target.value }))}
                            placeholder="Description"
                            className="w-full h-8 px-2.5 rounded border border-[#E0E7E2] text-xs"
                          />
                          <div className="flex gap-2">
                            <input
                              value={catDraft.imageUrl}
                              onChange={(e) => setCatDraft((prev) => ({ ...prev, imageUrl: e.target.value }))}
                              placeholder="Image URL"
                              className="flex-1 h-8 px-2.5 rounded border border-[#E0E7E2] text-[11px]"
                            />
                            <input
                              type="number"
                              value={catDraft.sortOrder}
                              onChange={(e) => setCatDraft((prev) => ({ ...prev, sortOrder: e.target.value }))}
                              aria-label="Sort order"
                              className="w-16 h-8 px-2 rounded border border-[#E0E7E2] text-xs text-right"
                            />
                          </div>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              disabled={catSaving}
                              onClick={() => handleSaveCategory(c.id)}
                              className="inline-flex items-center gap-1 px-3 py-1 rounded bg-[#168447] text-white text-xs font-semibold cursor-pointer"
                            >
                              <Check className="w-3 h-3" /> Save
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingCatId(null)}
                              className="px-3 py-1 rounded border border-[#E0E7E2] text-xs text-[#55635B] cursor-pointer"
                            >
                              Cancel
                            </button>
                          </div>
                        </div>
                      ) : (
                        <>
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <h3 className="text-sm font-bold text-[#202A24]">{c.name}</h3>
                              <p className="text-[11px] text-[#55635B] mt-0.5 line-clamp-2">{c.description}</p>
                            </div>
                            <span className="shrink-0 text-[11px] font-semibold text-[#14452F] tabular-nums">
                              {count} items
                            </span>
                          </div>
                          <div className="flex items-center gap-2 mt-2.5">
                            <button
                              type="button"
                              onClick={() => startEditCategory(c)}
                              className="px-2.5 py-1 rounded border border-[#E0E7E2] text-[11px] font-semibold text-[#14452F] hover:bg-[#F2F7F4] cursor-pointer"
                            >
                              Edit Aisle
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setSheetCat(c.id);
                                setMode('spreadsheet');
                              }}
                              className="px-2.5 py-1 rounded border border-[#E0E7E2] text-[11px] font-medium text-[#55635B] hover:bg-[#F2F7F4] cursor-pointer"
                            >
                              Edit Products
                            </button>
                            <button
                              type="button"
                              disabled={count > 0 || deletingCatId === c.id}
                              onClick={() => handleDeleteCategory(c)}
                              title={count > 0 ? 'Move products out before deleting' : 'Delete empty aisle'}
                              className="px-2.5 py-1 rounded border border-rose-200 text-[11px] font-medium text-rose-700 hover:bg-rose-50 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed ml-auto"
                            >
                              Delete
                            </button>
                          </div>
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
          </div>
        </div>
      )}

      {/* MODE 4: CSV Export & Bulk Upsert */}
      {mode === 'csv' && (
        <div className="grid lg:grid-cols-5 gap-5">
          <div className="lg:col-span-3 bg-white border border-[#E0E7E2] rounded-xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-[#202A24] flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4 text-[#F3A712]" />
                  Bulk Price &amp; Catalogue CSV Upsert
                </h3>
                <p className="text-[11px] text-[#55635B] mt-0.5">
                  Matches existing products by <strong>SKU → Barcode → Name</strong> and updates prices/details automatically; new rows are added.
                </p>
              </div>
              <div>
                <input
                  ref={csvFileRef}
                  type="file"
                  accept=".csv,text/csv"
                  onChange={handleLoadCsvFile}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => csvFileRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#14452F] text-[#14452F] text-xs font-semibold hover:bg-[#F2F7F4] cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" />
                  Load CSV File
                </button>
              </div>
            </div>

            <textarea
              rows={10}
              value={upsertCsv}
              onChange={(e) => setUpsertCsv(e.target.value)}
              placeholder={`SKU,Barcode,Name,Category,Brand,Unit,BuyingPrice,SellingPrice,DiscountedPrice,Stock,Status,Description,ImageUrl\nODS-DAI-0018,6161100102890,Brookside Fresh Whole Milk,Dairy and eggs,Brookside,500ml Pouch,60,85,,140,active,,`}
              className="w-full p-3 rounded-lg border border-[#E0E7E2] font-mono text-[11px] bg-[#F8FAF8]"
            />

            <div className="flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => setUpsertCsv(buildCatalogueExportCsv(products))}
                className="text-xs font-semibold text-[#168447] hover:underline cursor-pointer"
              >
                Load current {products.length} products into editor
              </button>
              <button
                type="button"
                disabled={upsertBusy || !upsertCsv.trim()}
                onClick={handleRunUpsertCsv}
                className="inline-flex items-center gap-1.5 h-9 px-5 rounded-lg bg-[#168447] text-white text-xs font-bold hover:bg-[#126B39] disabled:opacity-50 cursor-pointer"
              >
                {upsertBusy && <RefreshCw className="w-3.5 h-3.5 animate-spin" />}
                <span>Apply CSV Updates</span>
              </button>
            </div>

            {upsertResult && (
              <div className="p-3.5 rounded-lg bg-[#E6F3EC] border border-[#A7D7BA] text-xs text-[#116A39] font-medium">
                Done — <strong>{upsertResult.updated}</strong> updated, <strong>{upsertResult.added}</strong> added,{' '}
                <strong>{upsertResult.skipped}</strong> skipped.
              </div>
            )}
          </div>

          <div className="lg:col-span-2 bg-white border border-[#E0E7E2] rounded-xl p-5 space-y-4">
            <h3 className="text-sm font-bold text-[#202A24]">Round-Trip Price Update Workflow</h3>
            <ol className="space-y-2.5 text-xs text-[#55635B] list-decimal list-inside">
              <li>Click <strong>Export CSV</strong> to download all {products.length} items safely.</li>
              <li>Open in Excel or Google Sheets and edit any price, stock, description, category, or status column.</li>
              <li>Save as CSV, click <strong>Load CSV File</strong> (or paste directly), then click <strong>Apply CSV Updates</strong>.</li>
            </ol>
            <div className="pt-3 border-t border-[#E0E7E2] space-y-2">
              <p className="text-[11px] font-semibold text-[#202A24]">Quick sample row value preview</p>
              {products.slice(0, 3).map((p) => (
                <div key={p.id} className="flex items-center justify-between text-[11px] gap-2">
                  <span className="truncate text-[#55635B]">{p.name}</span>
                  <span className="font-semibold text-[#14452F] tabular-nums shrink-0">
                    {formatKES(p.discountedPrice ?? p.sellingPrice)}
                  </span>
                </div>
              ))}
            </div>
            <button
              type="button"
              onClick={handleExportCatalogueCsv}
              className="w-full h-9 rounded-lg border border-[#168447] text-[#168447] text-xs font-bold inline-flex items-center justify-center gap-1.5 hover:bg-[#E6F3EC] cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Download Full Catalogue CSV
            </button>
          </div>
        </div>
      )}

      {/* MODE 5: 2027 Strategy, Profitability, Marketing Calendar & Bundles */}
      {mode === 'strategy2027' && (
        <div className="space-y-5">
          {/* Header & Export CTA */}
          <div className="bg-gradient-to-r from-[#0B3B2C] via-[#047857] to-[#0E7490] text-white rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4 shadow-sm">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#FDE68A]">
                Kenya 2027 Catalogue Intelligence
              </p>
              <h3 className="font-display text-lg font-bold mt-0.5">
                Profitability, Demand Mix, Q1 Calendar &amp; Promotional Bundles
              </h3>
              <p className="text-xs text-white/85 mt-1 max-w-2xl">
                {kpis.naivasVerifiedCount} items carry verified <strong>Naivas Online Reference Rates</strong>;{' '}
                {kpis.indicative2027Count} expansion items are labeled <strong>Indicative 2027 Market Estimate</strong> for
                honest procurement planning until supplier quotes are confirmed.
              </p>
            </div>
            <button
              type="button"
              onClick={handleExportCatalogueCsv}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#F59E0B] text-[#0F172A] text-xs font-bold hover:bg-[#FBBF24] cursor-pointer shrink-0"
            >
              <Download className="w-4 h-4" />
              Export Import-Ready 2027 CSV
            </button>
          </div>

          {/* Interactive 2027 Demand Waves Bar Chart */}
          <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs">
            <h4 className="text-sm font-bold text-[#0F172A]">2027 Demand Wave Coverage ({products.length} Live SKUs)</h4>
            <p className="text-[11px] text-[#64748B] mt-0.5">
              Total SKUs stacked beside trending &amp; best-seller counts across Kenya&apos;s 6 key January 2027 retail waves.
            </p>
            <div className="mt-4 h-[230px] w-full min-w-0">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={buildWaveChartData(products)} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#334155', fontWeight: 600 }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} allowDecimals={false} />
                  <Tooltip
                    contentStyle={{ borderRadius: 10, border: '1px solid #E2E8F0', fontSize: 12 }}
                    formatter={(value: unknown, name: unknown) => [
                      `${String(value)} SKUs`,
                      name === 'totalSkus' ? 'Total in wave' : 'Trending / Best Seller',
                    ]}
                  />
                  <Bar dataKey="totalSkus" radius={[6, 6, 0, 0]}>
                    {buildWaveChartData(products).map((entry) => (
                      <Cell key={entry.id} fill={entry.color} />
                    ))}
                  </Bar>
                  <Bar dataKey="trendingSkus" fill="#0F172A" fillOpacity={0.26} radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Demand & Procurement Distributions */}
          <div className="grid lg:grid-cols-2 gap-4">
            <div className="bg-white border border-[#E0E7E2] rounded-xl p-5">
              <h4 className="text-sm font-bold text-[#202A24]">Live Demand Distribution ({products.length} SKUs)</h4>
              <p className="text-[11px] text-[#55635B] mt-0.5">
                Classified across everyday Kenyan household staples, personal care, tech &amp; January school season.
              </p>
              <div className="mt-4 space-y-2.5">
                {(['Very High', 'High', 'Medium', 'Seasonal'] as const).map((lvl) => {
                  const cnt = kpis.demandCounts[lvl];
                  const pct = products.length > 0 ? Math.round((cnt / products.length) * 100) : 0;
                  const barColor =
                    lvl === 'Very High'
                      ? 'bg-[#168447]'
                      : lvl === 'High'
                        ? 'bg-[#0284C7]'
                        : lvl === 'Seasonal'
                          ? 'bg-[#F3A712]'
                          : 'bg-[#64748B]';
                  return (
                    <div key={lvl}>
                      <div className="flex items-center justify-between text-xs mb-1">
                        <span className="font-semibold text-[#202A24]">{lvl} Demand</span>
                        <span className="tabular-nums text-[#55635B]">
                          {cnt} SKUs ({pct}%)
                        </span>
                      </div>
                      <div className="h-2 rounded-full bg-[#EFF3F0] overflow-hidden">
                        <div className={`h-full rounded-full ${barColor}`} style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="bg-white border border-[#E0E7E2] rounded-xl p-5">
              <h4 className="text-sm font-bold text-[#202A24]">Procurement &amp; Health Compliance Guide</h4>
              <p className="text-[11px] text-[#55635B] mt-0.5">
                Flags stock rotation priority and separates regulated health gear from ordinary consumer goods.
              </p>
              <div className="mt-3 grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                {Object.entries(kpis.procurementCounts).map(([label, cnt]) => (
                  <div key={label} className="rounded-lg bg-[#F8FAF8] border border-[#E0E7E2] p-3">
                    <p className="text-[10px] font-medium text-[#55635B] leading-tight">{label}</p>
                    <p className="text-base font-bold text-[#14452F] tabular-nums mt-1">{cnt}</p>
                  </div>
                ))}
                <div className="rounded-lg bg-amber-50 border border-amber-200 p-3">
                  <p className="text-[10px] font-medium text-amber-900 leading-tight">Regulated Health Flag</p>
                  <p className="text-base font-bold text-amber-900 tabular-nums mt-1">{kpis.regulatedHealthCount}</p>
                </div>
              </div>
              <p className="text-[11px] text-[#55635B] mt-3 leading-relaxed">
                Items flagged as <strong>Regulated Health Items</strong> (thermometers, blood-pressure monitors, oximeters,
                first-aid/antiseptics) require standard PPB / KEBS verification before retail dispatch.
              </p>
            </div>
          </div>

          {/* Q1 2027 Marketing Calendar */}
          <div className="bg-white border border-[#E0E7E2] rounded-xl p-5">
            <h4 className="text-sm font-bold text-[#202A24]">January – March 2027 Seasonal Marketing Calendar</h4>
            <div className="mt-4 grid md:grid-cols-3 gap-4">
              {Q1_2027_MARKETING_CALENDAR.map((m) => (
                <div key={m.month} className="rounded-xl border border-[#E0E7E2] bg-[#F8FAF8] p-4 space-y-2">
                  <p className="text-xs font-bold uppercase tracking-wider text-[#168447]">{m.month}</p>
                  <p className="font-display text-sm font-bold text-[#17201B]">{m.theme}</p>
                  <p className="text-[11px] font-medium text-[#202A24]">
                    Focus: {m.priorityFocus.join(' · ')}
                  </p>
                  <p className="text-[11px] text-[#55635B] leading-relaxed">{m.recommendedAction}</p>
                </div>
              ))}
            </div>
          </div>

          {/* 8 Promotional Bundles */}
          <div className="bg-white border border-[#E0E7E2] rounded-xl p-5">
            <h4 className="text-sm font-bold text-[#202A24]">8 Recommended Promotional Bundles (2027)</h4>
            <div className="mt-4 grid sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
              {PROMOTIONAL_BUNDLES_2027.map((b) => (
                <div key={b.title} className="rounded-xl border border-[#E0E7E2] p-4 flex flex-col justify-between gap-2 bg-white">
                  <div>
                    <p className="text-[10px] font-semibold uppercase tracking-wide text-[#168447]">{b.audience}</p>
                    <p className="font-display text-sm font-bold text-[#17201B] mt-1">{b.title}</p>
                    <p className="text-[11px] text-[#55635B] mt-1.5 leading-relaxed">{b.contents}</p>
                  </div>
                  <div className="pt-2 border-t border-[#E0E7E2] mt-2">
                    <p className="text-xs font-bold text-[#14452F] tabular-nums">{b.indicativeRangeKES}</p>
                    <p className="text-[10px] text-amber-800 font-medium mt-0.5">{b.suggestedPromo}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Retention Recommendations */}
          <div className="bg-white border border-[#E0E7E2] rounded-xl p-5">
            <h4 className="text-sm font-bold text-[#202A24]">Customer Retention &amp; Repeat-Order Playbook</h4>
            <ul className="mt-3 grid md:grid-cols-2 gap-2.5 text-xs text-[#202A24]">
              {RETENTION_RECOMMENDATIONS_2027.map((tip) => (
                <li key={tip} className="flex items-start gap-2 rounded-lg bg-[#F8FAF8] border border-[#E0E7E2] p-3">
                  <Check className="w-3.5 h-3.5 text-[#168447] shrink-0 mt-0.5" />
                  <span className="leading-relaxed">{tip}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </div>
  );
}
