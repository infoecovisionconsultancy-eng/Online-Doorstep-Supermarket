import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Camera,
  Check,
  Edit3,
  Eye,
  EyeOff,
  ImagePlus,
  Lock,
  Plus,
  RefreshCw,
  ScanBarcode,
  Search,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import type { AdminProduct, Branch, Category, Supplier } from '../shared/types';
import { api } from '../lib/api';
import { formatKES } from '../utils/commerce';

interface AdminProductManagerProps {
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
}

type AvailabilityStatus = 'active' | 'out_of_stock' | 'draft';

const UNIT_PRESETS = [
  '1 Unit',
  '250g',
  '500g',
  '1 kg',
  '2 kg',
  '5 kg',
  '250ml',
  '500ml',
  '1 Litre',
  '2 Litres',
  '5 Litres',
  '1 Pack',
  '1 Bunch',
  '1 Loaf',
  '1 Tray (30 eggs)',
  '1 Box',
  '1 Set',
];

function suggestSku(categorySlug: string, name: string): string {
  const prefix = (categorySlug || 'gen').slice(0, 3).toUpperCase();
  const token = (name.replace(/[^a-zA-Z0-9]/g, '').slice(0, 4) || 'ITEM').toUpperCase();
  const rand = String(Math.floor(100 + Math.random() * 900));
  return `ODS-${prefix}-${token}-${rand}`;
}

export function AdminProductManager({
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
}: AdminProductManagerProps) {
  const defaultCatId = categories[0]?.id || 'cat-produce';
  const defaultBranchId = branches[0]?.id || 'br-nbo-kil';
  const defaultSupplierId = suppliers[0]?.id || '';

  // Form visibility & edit target
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // 15 product fields
  const [name, setName] = useState('');
  const [categoryId, setCategoryId] = useState(defaultCatId);
  const [subcategory, setSubcategory] = useState('');
  const [brand, setBrand] = useState('');
  const [description, setDescription] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [sku, setSku] = useState('');
  const [barcode, setBarcode] = useState('');
  const [sellingPrice, setSellingPrice] = useState('180');
  const [buyingPrice, setBuyingPrice] = useState('120');
  const [discountedPrice, setDiscountedPrice] = useState('');
  const [unit, setUnit] = useState('1 Unit');
  const [weight, setWeight] = useState('500g');
  const [supplierId, setSupplierId] = useState(defaultSupplierId);
  const [expiryDate, setExpiryDate] = useState('');
  const [status, setStatus] = useState<AvailabilityStatus>('active');
  const [branchId, setBranchId] = useState(defaultBranchId);
  const [availableQuantity, setAvailableQuantity] = useState('25');
  const [minStockLevel, setMinStockLevel] = useState('8');
  const [branchStockMap, setBranchStockMap] = useState<Record<string, string>>({});
  const [showPerBranchStock, setShowPerBranchStock] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Admin-only inline Delete confirmation & quick Price editor state
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [priceEditId, setPriceEditId] = useState<string | null>(null);
  const [priceSellDraft, setPriceSellDraft] = useState('');
  const [priceDiscDraft, setPriceDiscDraft] = useState('');
  const [priceCostDraft, setPriceCostDraft] = useState('');
  const [savingPrice, setSavingPrice] = useState(false);

  // Search & filter bar
  const [searchQuery, setSearchQuery] = useState('');
  const [filterCat, setFilterCat] = useState('all');
  const [filterBranch, setFilterBranch] = useState('all');
  const [filterSupplier, setFilterSupplier] = useState('all');
  const [filterStatus, setFilterStatus] = useState<'all' | AvailabilityStatus | 'low_stock'>('all');

  const resetForm = () => {
    setEditingId(null);
    setFormError(null);
    setName('');
    setCategoryId(defaultCatId);
    setSubcategory('');
    setBrand('');
    setDescription('');
    setImageUrl('');
    setSku('');
    setBarcode('');
    setSellingPrice('180');
    setBuyingPrice('120');
    setDiscountedPrice('');
    setUnit('1 Unit');
    setWeight('500g');
    setSupplierId(defaultSupplierId);
    setExpiryDate('');
    setStatus('active');
    setBranchId(defaultBranchId);
    setAvailableQuantity('25');
    setMinStockLevel('8');
    const initialMap: Record<string, string> = {};
    branches.forEach((b, idx) => {
      initialMap[b.id] = idx === 0 ? '25' : '0';
    });
    setBranchStockMap(initialMap);
    setShowPerBranchStock(false);
  };

  const openCreateForm = () => {
    resetForm();
    setFormOpen(true);
  };

  useEffect(() => {
    if (autoOpenCreateTick > 0) {
      resetForm();
      setFormOpen(true);
      if (typeof window !== 'undefined') {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoOpenCreateTick]);

  const openEditForm = (p: AdminProduct) => {
    setEditingId(p.id);
    setFormError(null);
    setName(p.name);
    setCategoryId(p.categoryId);
    setSubcategory(p.subcategory || '');
    setBrand(p.brand || '');
    setDescription(p.description || '');
    setImageUrl(p.imageUrl || '');
    setSku(p.sku || '');
    setBarcode(p.barcode || '');
    setSellingPrice(String(p.sellingPrice));
    setBuyingPrice(String(p.buyingPrice));
    setDiscountedPrice(p.discountedPrice ? String(p.discountedPrice) : '');
    setUnit(p.unit || '1 Unit');
    setWeight(p.weight || p.unit || '500g');
    setSupplierId(p.supplierId || suppliers.find((s) => s.name === p.supplierName)?.id || '');
    setExpiryDate(p.expiryDate || '');
    setStatus(p.status);
    setBranchId(p.branchId || defaultBranchId);
    setAvailableQuantity(String(p.availableQuantity));
    setMinStockLevel(String(p.minStockLevel || 8));
    const map: Record<string, string> = {};
    branches.forEach((b) => {
      map[b.id] = String(p.branchStock?.[b.id] ?? 0);
    });
    setBranchStockMap(map);
    setShowPerBranchStock(true);
    setFormOpen(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!/^image\/(jpeg|jpg|png|webp)$/i.test(file.type)) {
      setFormError('Please select a JPEG, PNG, or WebP image.');
      return;
    }
    if (file.size > 2.5 * 1024 * 1024) {
      setFormError('Image must be smaller than 2.5 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setImageUrl(reader.result);
        setFormError(null);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const sellNum = Number(sellingPrice);
    const buyNum = Number(buyingPrice);
    const discNum = discountedPrice.trim() ? Number(discountedPrice) : null;

    if (!name.trim()) {
      setFormError('Product name is required.');
      return;
    }
    if (!Number.isFinite(sellNum) || sellNum <= 0) {
      setFormError('Selling price in KES must be greater than zero.');
      return;
    }
    if (!Number.isFinite(buyNum) || buyNum < 0) {
      setFormError('Cost price must be zero or greater.');
      return;
    }
    if (discNum !== null && (!Number.isFinite(discNum) || discNum <= 0 || discNum >= sellNum)) {
      setFormError('Discount price must be positive and lower than the selling price.');
      return;
    }

    const branchStockPayload: Record<string, number> = {};
    if (showPerBranchStock && branches.length > 0) {
      branches.forEach((b) => {
        const val = Number(branchStockMap[b.id] ?? 0);
        branchStockPayload[b.id] = Number.isFinite(val) && val >= 0 ? Math.floor(val) : 0;
      });
    } else {
      const qty = Math.max(0, Math.floor(Number(availableQuantity) || 0));
      branches.forEach((b) => {
        branchStockPayload[b.id] = b.id === branchId ? qty : 0;
      });
    }
    const computedTotalStock = Object.values(branchStockPayload).reduce((s, v) => s + v, 0);
    const matchedSupplier = suppliers.find((s) => s.id === supplierId);

    const payload: Record<string, unknown> = {
      name: name.trim(),
      categoryId,
      subcategory: subcategory.trim() || categories.find((c) => c.id === categoryId)?.name || 'General',
      brand: brand.trim() || 'Doorstep Select',
      description: description.trim() || 'Quality supermarket product delivered fresh across Nairobi.',
      imageUrl: imageUrl.trim(),
      sku: sku.trim().toUpperCase() || undefined,
      barcode: barcode.trim() || undefined,
      sellingPrice: sellNum,
      buyingPrice: buyNum,
      discountedPrice: discNum,
      unit: unit.trim() || '1 Unit',
      weight: weight.trim() || unit.trim() || '500g',
      supplierId: matchedSupplier?.id || undefined,
      supplierName: matchedSupplier?.name || undefined,
      expiryDate: expiryDate.trim() || null,
      status: status === 'draft' ? 'draft' : computedTotalStock === 0 ? 'out_of_stock' : 'active',
      branchId,
      branchStock: branchStockPayload,
      availableQuantity: computedTotalStock,
      minStockLevel: Math.max(1, Math.floor(Number(minStockLevel) || 8)),
    };

    setSaving(true);
    try {
      if (editingId) {
        await api.updateProduct(editingId, payload);
        onNotify(`Updated "${name.trim()}" in catalogue.`);
      } else {
        await api.createProduct(payload);
        onNotify(`Added "${name.trim()}" to catalogue.`);
      }
      resetForm();
      setFormOpen(false);
      onRefresh();
      onStorefrontChanged();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Could not save product.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleDraft = async (p: AdminProduct) => {
    const nextStatus: AvailabilityStatus =
      p.status === 'draft' ? (p.availableQuantity > 0 ? 'active' : 'out_of_stock') : 'draft';
    try {
      await api.updateProduct(p.id, { status: nextStatus });
      onNotify(`${p.name} marked as ${nextStatus === 'draft' ? 'Draft (hidden from shoppers)' : nextStatus.replace('_', ' ')}.`);
      onRefresh();
      onStorefrontChanged();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to update product status.');
    }
  };

  const openQuickPriceEdit = (p: AdminProduct) => {
    setPriceEditId(p.id);
    setPriceSellDraft(String(p.sellingPrice));
    setPriceDiscDraft(p.discountedPrice ? String(p.discountedPrice) : '');
    setPriceCostDraft(String(p.buyingPrice));
    setConfirmDeleteId(null);
  };

  const handleSaveQuickPrice = async (p: AdminProduct) => {
    const sellNum = Number(priceSellDraft);
    const costNum = Number(priceCostDraft);
    const discRaw = priceDiscDraft.trim();
    const discNum = discRaw ? Number(discRaw) : null;
    if (!Number.isFinite(sellNum) || sellNum <= 0) {
      onNotify('Selling price must be greater than KSh 0.');
      return;
    }
    if (!Number.isFinite(costNum) || costNum < 0) {
      onNotify('Cost price must be KSh 0 or greater.');
      return;
    }
    if (discNum !== null && (!Number.isFinite(discNum) || discNum <= 0 || discNum >= sellNum)) {
      onNotify('Discount price must be greater than 0 and lower than selling price.');
      return;
    }
    setSavingPrice(true);
    try {
      await api.updateProduct(p.id, {
        sellingPrice: sellNum,
        buyingPrice: costNum,
        discountedPrice: discNum,
      });
      setPriceEditId(null);
      onNotify(`Updated KES pricing for "${p.name}".`);
      onRefresh();
      onStorefrontChanged();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Only administrators can update product prices.');
    } finally {
      setSavingPrice(false);
    }
  };

  const handleConfirmDelete = async (p: AdminProduct) => {
    setDeletingId(p.id);
    try {
      await api.deleteProduct(p.id);
      setConfirmDeleteId(null);
      onNotify(`Deleted "${p.name}" (${p.sku}) from catalogue.`);
      onRefresh();
      onStorefrontChanged();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Only administrators can delete products.');
    } finally {
      setDeletingId(null);
    }
  };

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return products.filter((p) => {
      if (filterCat !== 'all' && p.categoryId !== filterCat) return false;
      if (filterBranch !== 'all' && (p.branchStock?.[filterBranch] ?? 0) <= 0) return false;
      if (filterSupplier !== 'all' && p.supplierId !== filterSupplier && p.supplierName !== filterSupplier) return false;
      if (filterStatus === 'low_stock' && p.availableQuantity > p.minStockLevel) return false;
      if (filterStatus !== 'all' && filterStatus !== 'low_stock' && p.status !== filterStatus) return false;
      if (q) {
        return (
          p.name.toLowerCase().includes(q) ||
          p.sku.toLowerCase().includes(q) ||
          p.barcode.toLowerCase().includes(q) ||
          p.brand.toLowerCase().includes(q) ||
          (p.subcategory || '').toLowerCase().includes(q) ||
          (p.supplierName || '').toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [products, searchQuery, filterCat, filterBranch, filterSupplier, filterStatus]);

  const statusBadge = (s: AvailabilityStatus) => {
    if (s === 'draft') {
      return <span className="inline-block px-2 py-0.5 rounded bg-slate-100 text-slate-700 text-[10px] font-semibold">Draft</span>;
    }
    if (s === 'out_of_stock') {
      return <span className="inline-block px-2 py-0.5 rounded bg-amber-100 text-amber-800 text-[10px] font-semibold">Out of stock</span>;
    }
    return <span className="inline-block px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[10px] font-semibold">Active</span>;
  };

  const marginPercent = useMemo(() => {
    const s = Number(sellingPrice);
    const b = Number(buyingPrice);
    if (!Number.isFinite(s) || s <= 0 || !Number.isFinite(b)) return null;
    return (((s - b) / s) * 100).toFixed(1);
  }, [sellingPrice, buyingPrice]);

  return (
    <div className="space-y-6">
      {/* Banner + Actions */}
      <div className="bg-gradient-to-r from-[#14452F] via-[#0F766E] to-[#1D4ED8] text-white rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4 shadow-sm">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="font-display text-lg font-bold flex items-center gap-2">
              <ScanBarcode className="w-5 h-5 text-[#FDE68A]" /> Product Catalogue &amp; Barcode Intake
            </h2>
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-white/15 border border-white/25 text-[10px] font-bold tracking-wide uppercase">
              <Lock className="w-3 h-3" /> Admin Only: Add · Price · Delete
            </span>
          </div>
          <p className="text-xs text-white/85 mt-1">
            Add new items, update KES prices, delete discontinued products, and manage all {categories.length} aisles across Nairobi &amp; nationwide Kenya.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={openCreateForm}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-white text-[#14452F] text-xs font-bold hover:bg-[#F2F7F4] transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" /> Add Product
          </button>
          <button
            type="button"
            onClick={onOpenScanner}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#F59E0B] text-[#0F172A] text-xs font-bold hover:bg-[#FBBF24] transition-colors cursor-pointer"
          >
            <Camera className="w-4 h-4" /> Scan &amp; Snap Photo
          </button>
        </div>
      </div>

      {/* Complete 15-field Add / Edit Form */}
      {formOpen && (
        <form onSubmit={handleSubmit} className="bg-white border border-[#14452F]/25 rounded-2xl p-5 sm:p-6 space-y-5 shadow-sm">
          <div className="flex items-center justify-between gap-3 border-b border-[#E0E7E2] pb-3">
            <div>
              <h3 className="font-display text-base font-bold text-[#14452F]">
                {editingId ? 'Edit Product' : 'Add New Product'}
              </h3>
              <p className="text-xs text-[#55635B]">Complete any applicable fields. Cost price and supplier remain strictly internal.</p>
            </div>
            <button
              type="button"
              onClick={() => {
                setFormOpen(false);
                resetForm();
              }}
              aria-label="Close product form"
              className="w-8 h-8 rounded-lg border border-[#E0E7E2] flex items-center justify-center text-[#55635B] hover:text-[#17201B] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {formError && (
            <div role="alert" className="rounded-lg bg-red-50 border border-red-200 px-3 py-2 text-xs text-red-800">
              {formError}
            </div>
          )}

          {/* Row 1: Identity & Taxonomy */}
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            <div className="sm:col-span-2">
              <label htmlFor="pm-name" className="block text-[11px] font-medium text-[#55635B] mb-1">Product name *</label>
              <input
                id="pm-name"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Fresh Hass Avocados"
                className="w-full h-9 px-3 rounded-lg border border-[#E0E7E2] text-xs bg-white"
              />
            </div>
            <div>
              <label htmlFor="pm-category" className="block text-[11px] font-medium text-[#55635B] mb-1">Category *</label>
              <select
                id="pm-category"
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="w-full h-9 px-2.5 rounded-lg border border-[#E0E7E2] text-xs bg-white"
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="pm-subcat" className="block text-[11px] font-medium text-[#55635B] mb-1">Subcategory</label>
              <input
                id="pm-subcat"
                value={subcategory}
                onChange={(e) => setSubcategory(e.target.value)}
                placeholder="e.g. Tropical Fruits"
                className="w-full h-9 px-3 rounded-lg border border-[#E0E7E2] text-xs bg-white"
              />
            </div>
          </div>

          {/* Row 2: Brand, SKU, Barcode, Availability */}
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            <div>
              <label htmlFor="pm-brand" className="block text-[11px] font-medium text-[#55635B] mb-1">Brand</label>
              <input
                id="pm-brand"
                value={brand}
                onChange={(e) => setBrand(e.target.value)}
                placeholder="e.g. Brookside, FreshPick"
                className="w-full h-9 px-3 rounded-lg border border-[#E0E7E2] text-xs bg-white"
              />
            </div>
            <div>
              <label htmlFor="pm-sku" className="block text-[11px] font-medium text-[#55635B] mb-1">SKU</label>
              <div className="flex gap-1.5">
                <input
                  id="pm-sku"
                  value={sku}
                  onChange={(e) => setSku(e.target.value)}
                  placeholder="Auto-generated if blank"
                  className="flex-1 min-w-0 h-9 px-2.5 rounded-lg border border-[#E0E7E2] text-xs font-mono bg-white"
                />
                <button
                  type="button"
                  title="Generate SKU"
                  onClick={() => {
                    const slug = categories.find((c) => c.id === categoryId)?.slug || 'gen';
                    setSku(suggestSku(slug, name));
                  }}
                  className="h-9 px-2.5 rounded-lg border border-[#E0E7E2] text-[#14452F] hover:bg-[#F2F7F4] cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
            <div>
              <label htmlFor="pm-barcode" className="block text-[11px] font-medium text-[#55635B] mb-1">Barcode</label>
              <input
                id="pm-barcode"
                value={barcode}
                onChange={(e) => setBarcode(e.target.value)}
                placeholder="EAN-13 / auto if blank"
                className="w-full h-9 px-3 rounded-lg border border-[#E0E7E2] text-xs font-mono bg-white"
              />
            </div>
            <div>
              <label htmlFor="pm-status" className="block text-[11px] font-medium text-[#55635B] mb-1">Availability</label>
              <select
                id="pm-status"
                value={status}
                onChange={(e) => setStatus(e.target.value as AvailabilityStatus)}
                className="w-full h-9 px-2.5 rounded-lg border border-[#E0E7E2] text-xs bg-white"
              >
                <option value="active">Active (visible to shoppers)</option>
                <option value="out_of_stock">Out of stock</option>
                <option value="draft">Draft (hidden from shoppers)</option>
              </select>
            </div>
          </div>

          {/* Row 3: Pricing (KES) & Margin */}
          <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
            <div>
              <label htmlFor="pm-sell" className="block text-[11px] font-medium text-[#55635B] mb-1">Selling price (KES) *</label>
              <input
                id="pm-sell"
                type="number"
                required
                min="1"
                step="any"
                value={sellingPrice}
                onChange={(e) => setSellingPrice(e.target.value)}
                className="w-full h-9 px-3 rounded-lg border border-[#E0E7E2] text-xs tabular-nums bg-white"
              />
            </div>
            <div>
              <label htmlFor="pm-cost" className="block text-[11px] font-medium text-[#55635B] mb-1">Cost price (KES, internal) *</label>
              <input
                id="pm-cost"
                type="number"
                required
                min="0"
                step="any"
                value={buyingPrice}
                onChange={(e) => setBuyingPrice(e.target.value)}
                className="w-full h-9 px-3 rounded-lg border border-[#E0E7E2] text-xs tabular-nums bg-white"
              />
            </div>
            <div>
              <label htmlFor="pm-disc" className="block text-[11px] font-medium text-[#55635B] mb-1">Discount price (KES, optional)</label>
              <input
                id="pm-disc"
                type="number"
                min="0"
                step="any"
                placeholder="None"
                value={discountedPrice}
                onChange={(e) => setDiscountedPrice(e.target.value)}
                className="w-full h-9 px-3 rounded-lg border border-[#E0E7E2] text-xs tabular-nums bg-white"
              />
            </div>
            <div>
              <label htmlFor="pm-unit" className="block text-[11px] font-medium text-[#55635B] mb-1">Unit of measurement</label>
              <input
                id="pm-unit"
                list="unit-presets"
                value={unit}
                onChange={(e) => setUnit(e.target.value)}
                placeholder="e.g. 1 kg, 500ml"
                className="w-full h-9 px-3 rounded-lg border border-[#E0E7E2] text-xs bg-white"
              />
              <datalist id="unit-presets">
                {UNIT_PRESETS.map((u) => <option key={u} value={u} />)}
              </datalist>
            </div>
            <div>
              <label htmlFor="pm-weight" className="block text-[11px] font-medium text-[#55635B] mb-1">Net weight / pack</label>
              <input
                id="pm-weight"
                value={weight}
                onChange={(e) => setWeight(e.target.value)}
                placeholder="e.g. 500g"
                className="w-full h-9 px-3 rounded-lg border border-[#E0E7E2] text-xs bg-white"
              />
            </div>
          </div>
          {marginPercent !== null && (
            <p className="text-[11px] text-[#55635B] -mt-2 tabular-nums">
              Estimated gross margin: <span className={Number(marginPercent) >= 15 ? 'text-[#1F6E4A] font-semibold' : 'text-[#9A3412] font-semibold'}>{marginPercent}%</span>
            </p>
          )}

          {/* Row 4: Supplier, Expiry, Branch/Warehouse & Stock */}
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            <div>
              <label htmlFor="pm-supplier" className="block text-[11px] font-medium text-[#55635B] mb-1">Supplier (internal)</label>
              <select
                id="pm-supplier"
                value={supplierId}
                onChange={(e) => setSupplierId(e.target.value)}
                className="w-full h-9 px-2.5 rounded-lg border border-[#E0E7E2] text-xs bg-white"
              >
                <option value="">General Supplier</option>
                {suppliers.map((s) => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="pm-expiry" className="block text-[11px] font-medium text-[#55635B] mb-1">Expiry date (optional)</label>
              <div className="flex gap-1.5">
                <input
                  id="pm-expiry"
                  type="date"
                  value={expiryDate}
                  onChange={(e) => setExpiryDate(e.target.value)}
                  className="flex-1 min-w-0 h-9 px-2.5 rounded-lg border border-[#E0E7E2] text-xs bg-white tabular-nums"
                />
                {expiryDate && (
                  <button
                    type="button"
                    onClick={() => setExpiryDate('')}
                    className="h-9 px-2 rounded-lg border border-[#E0E7E2] text-[10px] text-[#55635B] hover:text-[#17201B] cursor-pointer"
                  >
                    Clear
                  </button>
                )}
              </div>
            </div>
            <div>
              <label htmlFor="pm-branch" className="block text-[11px] font-medium text-[#55635B] mb-1">Primary branch / warehouse</label>
              <select
                id="pm-branch"
                value={branchId}
                onChange={(e) => setBranchId(e.target.value)}
                className="w-full h-9 px-2.5 rounded-lg border border-[#E0E7E2] text-xs bg-white"
              >
                {branches.map((b) => (
                  <option key={b.id} value={b.id}>{b.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="pm-minstock" className="block text-[11px] font-medium text-[#55635B] mb-1">Reorder threshold</label>
              <input
                id="pm-minstock"
                type="number"
                min="1"
                value={minStockLevel}
                onChange={(e) => setMinStockLevel(e.target.value)}
                className="w-full h-9 px-3 rounded-lg border border-[#E0E7E2] text-xs tabular-nums bg-white"
              />
            </div>
          </div>

          {/* Stock Allocation */}
          <div className="rounded-xl bg-[#F8FAF8] border border-[#E0E7E2] p-3.5 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-[#17201B]">Available Stock Allocation</span>
              <button
                type="button"
                onClick={() => setShowPerBranchStock((prev) => !prev)}
                className="text-[11px] font-medium text-[#14452F] hover:underline cursor-pointer"
              >
                {showPerBranchStock ? 'Use single primary warehouse stock' : 'Split stock across Nairobi branches'}
              </button>
            </div>
            {showPerBranchStock ? (
              <div className="grid sm:grid-cols-3 gap-3">
                {branches.map((b) => (
                  <div key={b.id}>
                    <label htmlFor={`pm-br-${b.id}`} className="block text-[11px] text-[#55635B] mb-1 truncate">{b.name}</label>
                    <input
                      id={`pm-br-${b.id}`}
                      type="number"
                      min="0"
                      value={branchStockMap[b.id] ?? '0'}
                      onChange={(e) => setBranchStockMap((prev) => ({ ...prev, [b.id]: e.target.value }))}
                      className="w-full h-9 px-2.5 rounded-lg border border-[#E0E7E2] text-xs tabular-nums bg-white"
                    />
                  </div>
                ))}
              </div>
            ) : (
              <div className="max-w-xs">
                <label htmlFor="pm-stock" className="block text-[11px] text-[#55635B] mb-1">Opening quantity</label>
                <input
                  id="pm-stock"
                  type="number"
                  min="0"
                  value={availableQuantity}
                  onChange={(e) => setAvailableQuantity(e.target.value)}
                  className="w-full h-9 px-3 rounded-lg border border-[#E0E7E2] text-xs tabular-nums bg-white"
                />
              </div>
            )}
          </div>

          {/* Row 5: Description & Image */}
          <div className="grid md:grid-cols-3 gap-4">
            <div className="md:col-span-2">
              <label htmlFor="pm-desc" className="block text-[11px] font-medium text-[#55635B] mb-1">Description</label>
              <textarea
                id="pm-desc"
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Customer-facing description highlighting origin, pack contents, and key quality details."
                className="w-full p-2.5 rounded-lg border border-[#E0E7E2] text-xs bg-white"
              />
            </div>
            <div className="space-y-2">
              <label htmlFor="pm-img" className="block text-[11px] font-medium text-[#55635B]">Product image</label>
              <div className="flex items-start gap-2.5">
                <div className="w-16 h-16 rounded-lg border border-[#E0E7E2] bg-[#F2F7F4] overflow-hidden shrink-0 flex items-center justify-center">
                  {imageUrl ? (
                    <img src={imageUrl} alt="Preview" className="w-full h-full object-cover" />
                  ) : (
                    <ImagePlus className="w-5 h-5 text-[#55635B]" />
                  )}
                </div>
                <div className="flex-1 min-w-0 space-y-1.5">
                  <input
                    id="pm-img"
                    value={imageUrl.startsWith('data:') ? '' : imageUrl}
                    onChange={(e) => setImageUrl(e.target.value)}
                    placeholder="Paste image URL or upload"
                    className="w-full h-8 px-2.5 rounded-lg border border-[#E0E7E2] text-[11px] bg-white"
                  />
                  <div className="flex items-center gap-2">
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={handleImageUpload}
                      className="hidden"
                    />
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="px-2.5 py-1 rounded-md border border-[#14452F] text-[#14452F] text-[11px] font-medium hover:bg-[#F2F7F4] cursor-pointer"
                    >
                      Upload photo
                    </button>
                    {imageUrl && (
                      <button
                        type="button"
                        onClick={() => setImageUrl('')}
                        className="text-[11px] text-[#9A3412] hover:underline cursor-pointer"
                      >
                        Remove
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2 border-t border-[#E0E7E2]">
            <button
              type="button"
              onClick={() => {
                setFormOpen(false);
                resetForm();
              }}
              className="h-9 px-4 rounded-lg border border-[#E0E7E2] text-xs font-medium text-[#55635B] hover:text-[#17201B] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="h-9 px-5 rounded-lg bg-[#14452F] text-white text-xs font-semibold hover:bg-[#1A563B] disabled:opacity-60 inline-flex items-center gap-1.5 cursor-pointer"
            >
              {saving && <RefreshCw className="w-3.5 h-3.5 animate-spin" />}
              <span>{editingId ? 'Save Product Changes' : 'Create Product'}</span>
            </button>
          </div>
        </form>
      )}

      {/* Search & Filter Toolbar */}
      <div className="bg-white border border-[#E0E7E2] rounded-xl p-4 grid sm:grid-cols-2 lg:grid-cols-6 gap-3 items-end">
        <div className="lg:col-span-2">
          <label htmlFor="pm-search" className="block text-[11px] text-[#55635B] mb-1">Search catalogue</label>
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-[#55635B] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              id="pm-search"
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Name, SKU, barcode, brand, supplier"
              className="w-full h-9 pl-8 pr-2.5 rounded-lg border border-[#E0E7E2] text-xs bg-white"
            />
          </div>
        </div>
        <div>
          <label htmlFor="pm-f-cat" className="block text-[11px] text-[#55635B] mb-1">Category</label>
          <select id="pm-f-cat" value={filterCat} onChange={(e) => setFilterCat(e.target.value)} className="w-full h-9 px-2 rounded-lg border border-[#E0E7E2] text-xs bg-white">
            <option value="all">All {categories.length} aisles</option>
            {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="pm-f-branch" className="block text-[11px] text-[#55635B] mb-1">Branch / warehouse</label>
          <select id="pm-f-branch" value={filterBranch} onChange={(e) => setFilterBranch(e.target.value)} className="w-full h-9 px-2 rounded-lg border border-[#E0E7E2] text-xs bg-white">
            <option value="all">All branches</option>
            {branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="pm-f-supplier" className="block text-[11px] text-[#55635B] mb-1">Supplier</label>
          <select id="pm-f-supplier" value={filterSupplier} onChange={(e) => setFilterSupplier(e.target.value)} className="w-full h-9 px-2 rounded-lg border border-[#E0E7E2] text-xs bg-white">
            <option value="all">All suppliers</option>
            {suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="pm-f-status" className="block text-[11px] text-[#55635B] mb-1">Availability</label>
          <select id="pm-f-status" value={filterStatus} onChange={(e) => setFilterStatus(e.target.value as typeof filterStatus)} className="w-full h-9 px-2 rounded-lg border border-[#E0E7E2] text-xs bg-white">
            <option value="all">All statuses</option>
            <option value="active">Active</option>
            <option value="out_of_stock">Out of stock</option>
            <option value="draft">Draft</option>
            <option value="low_stock">Low stock alert</option>
          </select>
        </div>
      </div>

      {/* Product Table */}
      <div className="bg-white border border-[#E0E7E2] rounded-xl overflow-x-auto">
        <div className="px-4 py-2.5 border-b border-[#E0E7E2] bg-[#F8FAF8] flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#55635B]">
          <span className="tabular-nums">Showing {filteredProducts.length} of {products.length} products</span>
          <span>Click any price to edit inline · Add, price &amp; delete actions are logged and Admin-only</span>
        </div>
        <table className="w-full text-left text-xs">
          <thead className="border-b border-[#E0E7E2] bg-[#F8FAF8] text-[#55635B]">
            <tr>
              <th className="p-3 font-medium">Product</th>
              <th className="p-3 font-medium">SKU / Barcode</th>
              <th className="p-3 font-medium">Category &amp; Sub</th>
              <th className="p-3 font-medium">Supplier</th>
              <th className="p-3 font-medium text-right">Cost / Sell</th>
              <th className="p-3 font-medium text-right">Stock &amp; Hubs</th>
              <th className="p-3 font-medium">Expiry</th>
              <th className="p-3 font-medium">Status</th>
              <th className="p-3 font-medium text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E0E7E2] tabular-nums">
            {filteredProducts.length === 0 ? (
              <tr>
                <td colSpan={9} className="p-8 text-center text-[#55635B]">No products match your current filter.</td>
              </tr>
            ) : (
              filteredProducts.map((p) => (
                <tr key={p.id} className={p.status === 'draft' ? 'bg-slate-50/70' : 'hover:bg-[#F8FAF8]/60'}>
                  <td className="p-3">
                    <div className="flex items-center gap-2.5">
                      <img src={p.imageUrl} alt={p.name} className="w-9 h-9 rounded-lg object-cover border border-[#E0E7E2] shrink-0 bg-[#F2F7F4]" />
                      <div className="min-w-0">
                        <span className="font-semibold text-[#17201B] block truncate max-w-[180px]">{p.name}</span>
                        <span className="block text-[11px] text-[#55635B]">{p.brand} · {p.unit}</span>
                      </div>
                    </div>
                  </td>
                  <td className="p-3 font-mono text-[10px] text-[#55635B]">
                    <span className="block text-[#17201B]">{p.sku}</span>
                    <span>{p.barcode}</span>
                  </td>
                  <td className="p-3 text-[#55635B]">
                    <span className="block text-[#17201B] font-medium">{p.categoryName}</span>
                    <span className="text-[11px]">{p.subcategory}</span>
                  </td>
                  <td className="p-3 text-[#55635B] max-w-[140px] truncate">{p.supplierName || '—'}</td>
                  <td className="p-3 text-right whitespace-nowrap">
                    {priceEditId === p.id ? (
                      <div className="flex flex-col gap-1 items-end min-w-[145px]">
                        <label className="flex items-center gap-1 text-[10px] text-[#55635B]">
                          Sell
                          <input
                            type="number"
                            min="1"
                            step="1"
                            aria-label={`Selling price for ${p.name}`}
                            value={priceSellDraft}
                            onChange={(e) => setPriceSellDraft(e.target.value)}
                            className="w-20 h-6 px-1.5 rounded border border-[#14452F] text-[11px] text-right font-semibold bg-white"
                          />
                        </label>
                        <label className="flex items-center gap-1 text-[10px] text-[#55635B]">
                          Disc
                          <input
                            type="number"
                            min="0"
                            step="1"
                            placeholder="None"
                            aria-label={`Discount price for ${p.name}`}
                            value={priceDiscDraft}
                            onChange={(e) => setPriceDiscDraft(e.target.value)}
                            className="w-20 h-6 px-1.5 rounded border border-[#E0E7E2] text-[11px] text-right bg-white"
                          />
                        </label>
                        <label className="flex items-center gap-1 text-[10px] text-[#55635B]">
                          Cost
                          <input
                            type="number"
                            min="0"
                            step="1"
                            aria-label={`Cost price for ${p.name}`}
                            value={priceCostDraft}
                            onChange={(e) => setPriceCostDraft(e.target.value)}
                            className="w-20 h-6 px-1.5 rounded border border-[#E0E7E2] text-[11px] text-right bg-white"
                          />
                        </label>
                        <div className="flex items-center gap-1 pt-0.5">
                          <button
                            type="button"
                            disabled={savingPrice}
                            onClick={() => handleSaveQuickPrice(p)}
                            className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded bg-[#14452F] text-white text-[10px] font-bold hover:bg-[#1A563B] disabled:opacity-60 cursor-pointer"
                          >
                            <Check className="w-3 h-3" /> Save
                          </button>
                          <button
                            type="button"
                            onClick={() => setPriceEditId(null)}
                            className="px-1.5 py-0.5 rounded border border-[#E0E7E2] text-[#55635B] text-[10px] hover:text-[#17201B] cursor-pointer"
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => openQuickPriceEdit(p)}
                        title="Click to edit KES prices (Admin only)"
                        className="group text-right cursor-pointer hover:bg-[#ECFDF5] rounded px-1.5 py-0.5 -mx-1.5 transition-colors"
                      >
                        <span className="block text-[11px] text-[#55635B]">Cost: {formatKES(p.buyingPrice)}</span>
                        <span className="block font-semibold text-[#14452F] group-hover:underline">
                          {p.discountedPrice ? (
                            <>
                              {formatKES(p.discountedPrice)}{' '}
                              <span className="line-through text-[10px] font-normal text-[#55635B]">{formatKES(p.sellingPrice)}</span>
                            </>
                          ) : (
                            formatKES(p.sellingPrice)
                          )}
                        </span>
                      </button>
                    )}
                  </td>
                  <td className="p-3 text-right whitespace-nowrap">
                    <span className={`font-semibold ${p.availableQuantity <= p.minStockLevel ? 'text-[#9A3412]' : 'text-[#17201B]'}`}>
                      {p.availableQuantity} total
                    </span>
                    <span className="block text-[10px] text-[#55635B]">
                      {branches
                        .map((b) => `${b.name.split(' ')[0]}: ${p.branchStock?.[b.id] ?? 0}`)
                        .join(' · ')}
                    </span>
                  </td>
                  <td className="p-3 text-[11px] text-[#55635B] whitespace-nowrap">{p.expiryDate || 'N/A'}</td>
                  <td className="p-3 whitespace-nowrap">{statusBadge(p.status)}</td>
                  <td className="p-3 text-right whitespace-nowrap">
                    {confirmDeleteId === p.id ? (
                      <div className="inline-flex items-center gap-1 bg-rose-50 border border-rose-200 rounded-md px-1.5 py-1">
                        <span className="text-[10px] font-semibold text-rose-900">Delete?</span>
                        <button
                          type="button"
                          disabled={deletingId === p.id}
                          onClick={() => handleConfirmDelete(p)}
                          className="px-1.5 py-0.5 rounded bg-rose-600 text-white text-[10px] font-bold hover:bg-rose-700 disabled:opacity-60 cursor-pointer"
                        >
                          {deletingId === p.id ? '…' : 'Yes'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="px-1.5 py-0.5 rounded bg-white border border-rose-200 text-rose-800 text-[10px] font-semibold cursor-pointer"
                        >
                          No
                        </button>
                      </div>
                    ) : (
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEditForm(p)}
                          title="Edit product details & price"
                          aria-label={`Edit ${p.name}`}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-[#168447]/40 bg-[#E6F3EC] text-[#116A39] text-[11px] font-semibold hover:bg-[#D4EBDD] cursor-pointer"
                        >
                          <Edit3 className="w-3 h-3" />
                          <span>Edit</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleToggleDraft(p)}
                          title={p.status === 'draft' ? 'Publish product' : 'Set as draft'}
                          aria-label={p.status === 'draft' ? `Publish ${p.name}` : `Hide ${p.name} as draft`}
                          className="p-1.5 rounded-md border border-[#E0E7E2] text-[#55635B] hover:text-[#17201B] hover:bg-[#F2F7F4] cursor-pointer"
                        >
                          {p.status === 'draft' ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setConfirmDeleteId(p.id);
                            setPriceEditId(null);
                          }}
                          title="Delete product (Admin only)"
                          aria-label={`Delete ${p.name}`}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-rose-200 bg-rose-50/70 text-rose-700 text-[11px] font-semibold hover:bg-rose-100 cursor-pointer"
                        >
                          <Trash2 className="w-3 h-3" />
                          <span>Delete</span>
                        </button>
                      </div>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Bulk CSV Import */}
      <div className="bg-white border border-[#E0E7E2] rounded-xl p-5 space-y-2">
        <p className="text-xs font-semibold text-[#17201B]">Bulk CSV Import</p>
        <p className="text-[11px] text-[#55635B]">Columns: Name, Brand, SellingPrice, BuyingPrice, Stock, Unit</p>
        <textarea rows={2} value={csvText} onChange={(e) => onCsvTextChange(e.target.value)} className="w-full p-2.5 rounded-lg border border-[#E0E7E2] text-xs font-mono" />
        <button type="button" onClick={onBulkCsv} className="px-3.5 py-1.5 rounded-lg border border-[#14452F] text-[#14452F] text-xs font-semibold cursor-pointer hover:bg-[#F2F7F4]">
          Import CSV rows
        </button>
      </div>
    </div>
  );
}
