import { useCallback, useEffect, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Sparkles,
  AlertTriangle,
  BarChart3,
  Boxes,
  CalendarClock,
  CheckCircle2,
  DollarSign,
  Download,
  FileText,
  Landmark,
  Layers,
  Lock,
  MapPin,
  Package,
  Megaphone,
  Percent,
  Plus,
  RefreshCw,
  ScanBarcode,
  Shield,
  ShieldCheck,
  ShoppingCart,
  Trash2,
  TrendingUp,
  Truck,
  Users,
  Wallet,
} from 'lucide-react';
import type {
  AdminProduct,
  AuditLog,
  BankAccount,
  Branch,
  Category,
  CustomerProfile,
  DeliveryLocation,
  DeliveryZone,
  OperatingExpense,
  Order,
  OrderStatus,
  PaymentMethod,
  PaymentRecord,
  Promotion,
  Rider,
  StaffMember,
  StaffRole,
  StockMovement,
  Supplier,
  SupportTicket,
} from '../shared/types';
import { api, setAppSessionToken, type AdminSecurityStatus } from '../lib/api';
import { formatKES } from '../utils/commerce';
import { AdminAuthGate } from './AdminAuthGate';
import { AdminCatalogueDashboard } from './AdminCatalogueDashboard';
import { BarcodePhotoCatalogModal } from './BarcodePhotoCatalogModal';
import { LocationDirectoryTab } from './LocationDirectoryTab';
import { RiderGpsControlPanel } from './RiderGpsControlPanel';
import { SecurityCenterTab } from './SecurityCenterTab';
import { AdminHirePurchaseTab } from './AdminHirePurchaseTab';
import { AdminMarketingTab } from './AdminMarketingTab';
import { AdminStudioTab } from './AdminStudioTab';
import { SecurityDashboard } from './SecurityDashboard';
import { KenyaEcosystemShowcase } from './KenyaEcosystemShowcase';
import { summarizeMarketTiers } from '../utils/marketTiers';
import {
  buildSalesReportCsv,
  summarizeEcosystemUsers,
  summarizeSalesByPeriod,
  type ReportPeriod,
} from '../utils/reporting';

const LOGO_URL = '/assets/brand/doorstep-trolley-logo.png';
const CATEGORY_COLORS = ['#059669', '#2563EB', '#0D9488', '#D97706', '#7C3AED', '#E11D48', '#0284C7', '#EA580C'];

type AdminTab =
  | 'overview'
  | 'pos'
  | 'products'
  | 'inventory'
  | 'orders'
  | 'hire-purchase'
  | 'delivery'
  | 'locations'
  | 'finance'
  | 'promotions'
  | 'marketing'
  | 'studio'
  | 'staff'
  | 'support'
  | 'audit'
  | 'security'
  | 'roadmap';

const ORDER_STATUSES: OrderStatus[] = [
  'Pending',
  'Confirmed',
  'Payment processing',
  'Paid',
  'Preparing',
  'Packed',
  'Ready for dispatch',
  'Assigned to rider',
  'Out for delivery',
  'Delivered',
  'Cancelled',
  'Returned',
  'Refunded',
];

const STAFF_ROLES: StaffRole[] = [
  'Super Administrator',
  'Store Owner',
  'General Manager',
  'Inventory Manager',
  'Cashier',
  'Sales Attendant',
  'Warehouse Staff',
  'Delivery Manager',
  'Delivery Rider',
  'Customer Support Agent',
  'Accountant',
];

interface AdminPortalViewProps {
  onStorefrontChanged: () => void;
  onNotify: (msg: string) => void;
}

export function AdminPortalView({ onStorefrontChanged, onNotify }: AdminPortalViewProps) {
  const [tab, setTab] = useState<AdminTab>('overview');
  const [dateDays, setDateDays] = useState(0);
  const [reportPeriod, setReportPeriod] = useState<ReportPeriod>('weekly');
  const [loading, setLoading] = useState(true);
  const [securityStatus, setSecurityStatus] = useState<AdminSecurityStatus | null>(null);
  const [authChecking, setAuthChecking] = useState(true);

  const [overview, setOverview] = useState<Awaited<ReturnType<typeof api.getAdminOverview>> | null>(null);
  const [data, setData] = useState<{
    categories: Category[];
    products: AdminProduct[];
    orders: Order[];
    payments: PaymentRecord[];
    suppliers: Supplier[];
    stockMovements: StockMovement[];
    branches: Branch[];
    zones: DeliveryZone[];
    locations: DeliveryLocation[];
    riders: Rider[];
    promotions: Promotion[];
    staff: StaffMember[];
    customers: CustomerProfile[];
    supportTickets: SupportTicket[];
    expenses: OperatingExpense[];
    bankAccounts: BankAccount[];
    auditLogs: AuditLog[];
    mpesaConfigured: boolean;
    mpesaStatus?: {
      configured: boolean;
      liveReady: boolean;
      environment: 'sandbox' | 'production';
      transactionType: 'CustomerPayBillOnline' | 'CustomerBuyGoodsOnline';
      shortcodeConfigured: boolean;
      callbackConfigured: boolean;
      callbackTokenProtected: boolean;
      missingEnvVars: string[];
    };
    emailStatus?: {
      mode: 'resend' | 'smtp' | 'preview' | 'unconfigured';
      liveDeliveryReady: boolean;
      signupMode: 'otp' | 'preview' | 'direct' | 'blocked';
      emailRequired: boolean;
      fromAddressConfigured: boolean;
      smtpHostResolved: string | null;
      missingEnvVars: string[];
    };
  } | null>(null);

  // POS state
  const [posQuery, setPosQuery] = useState('');
  const [posCart, setPosCart] = useState<Array<{ productId: string; quantity: number }>>([]);
  const [posMethod, setPosMethod] = useState<PaymentMethod>('mpesa');
  const [posBranch, setPosBranch] = useState('br-nbo-kil');
  const [posCustomer, setPosCustomer] = useState('Walk-in POS Customer');

  // Bulk CSV template state (used inside AdminProductManager)
  const [csvText, setCsvText] = useState('Name,Brand,SellingPrice,BuyingPrice,Stock,Unit\nFresh Passion Fruit,Tana Farms,220,140,30,1 kg');

  // Inventory adjust state
  const [invProdId, setInvProdId] = useState('');
  const [invBranchId, setInvBranchId] = useState('br-nbo-kil');
  const [invType, setInvType] = useState<'receive' | 'adjustment' | 'damage' | 'expired' | 'return'>('receive');
  const [invQty, setInvQty] = useState('10');
  const [invNote, setInvNote] = useState('');

  // Rider Portal toggle
  const [riderFilterId, setRiderFilterId] = useState<string>('all');

  // Expense form
  const [expCat, setExpCat] = useState('Delivery & Fuel');
  const [expDesc, setExpDesc] = useState('');
  const [expAmt, setExpAmt] = useState('');

  // Promo form
  const [prCode, setPrCode] = useState('');
  const [prTitle, setPrTitle] = useState('');
  const [prType, setPrType] = useState<'percentage' | 'fixed' | 'free_delivery'>('percentage');
  const [prVal, setPrVal] = useState('10');
  const [prMin, setPrMin] = useState('1000');

  // Staff form
  const [stName, setStName] = useState('');
  const [stEmail, setStEmail] = useState('');
  const [stRole, setStRole] = useState<StaffRole>('Cashier');

  // Support reply draft
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});

  // Barcode + Photo scanner modal
  const [scannerOpen, setScannerOpen] = useState(false);
  const [createProductTick, setCreateProductTick] = useState(0);

  // Bank Account form
  const [bkBankName, setBkBankName] = useState('');
  const [bkAcctName, setBkAcctName] = useState('');
  const [bkAcctNum, setBkAcctNum] = useState('');
  const [bkBranch, setBkBranch] = useState('');
  const [bkPaybill, setBkPaybill] = useState('');
  const [bkSwift, setBkSwift] = useState('');
  const [bkInstructions, setBkInstructions] = useState('');
  const [bkDefault, setBkDefault] = useState(true);
  const [payFilter, setPayFilter] = useState<'all' | 'bank_transfer' | 'pending'>('all');

  const checkAuth = useCallback(async () => {
    setAuthChecking(true);
    try {
      const st = await api.getAdminSecurityStatus();
      setSecurityStatus(st);
    } catch {
      setSecurityStatus(null);
    } finally {
      setAuthChecking(false);
    }
  }, []);

  useEffect(() => {
    checkAuth();
  }, [checkAuth]);

  const handleLockDashboard = useCallback(async () => {
    try {
      await api.logoutAdminDashboard();
    } catch {
      // ignore if already expired
    }
    setAppSessionToken(null);
    setData(null);
    setOverview(null);
    onNotify('Admin Dashboard locked.');
    checkAuth();
  }, [checkAuth, onNotify]);

  // Listen for 401 session-expired/revoked events
  useEffect(() => {
    const onAuthRequired = () => {
      setData(null);
      setOverview(null);
      setSecurityStatus((prev) => (prev ? { ...prev, authenticated: false, user: null } : prev));
    };
    window.addEventListener('ods-admin-auth-required', onAuthRequired);
    return () => window.removeEventListener('ods-admin-auth-required', onAuthRequired);
  }, []);

  // Idle auto-lock timer
  useEffect(() => {
    if (!securityStatus?.authenticated) return;
    const timeoutMs = (securityStatus.sessionTimeoutMinutes || 60) * 60_000;
    let timer = window.setTimeout(() => {
      handleLockDashboard();
    }, timeoutMs);
    const resetTimer = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        handleLockDashboard();
      }, timeoutMs);
    };
    const events: Array<keyof WindowEventMap> = ['pointerdown', 'keydown', 'scroll'];
    events.forEach((ev) => window.addEventListener(ev, resetTimer, { passive: true }));
    return () => {
      window.clearTimeout(timer);
      events.forEach((ev) => window.removeEventListener(ev, resetTimer));
    };
  }, [securityStatus?.authenticated, securityStatus?.sessionTimeoutMinutes, handleLockDashboard]);

  const refresh = useCallback(async () => {
    if (!securityStatus?.authenticated) return;
    setLoading(true);
    try {
      const [ov, boot] = await Promise.all([api.getAdminOverview(dateDays), api.getAdminBootstrap()]);
      setOverview(ov);
      setData(boot);
      if (!invProdId && boot.products[0]) setInvProdId(boot.products[0].id);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to load admin portal.');
    } finally {
      setLoading(false);
    }
  }, [dateDays, invProdId, onNotify, securityStatus?.authenticated]);

  useEffect(() => {
    if (securityStatus?.authenticated) {
      refresh();
    }
  }, [securityStatus?.authenticated, refresh]);

  const TABS: Array<{ id: AdminTab; label: string; icon: typeof BarChart3 }> = [
    { id: 'overview', label: 'Overview', icon: BarChart3 },
    { id: 'pos', label: 'POS & Barcode', icon: ScanBarcode },
    { id: 'products', label: 'Catalogue Editor', icon: Package },
    { id: 'inventory', label: 'Inventory', icon: Boxes },
    { id: 'orders', label: 'Orders', icon: ShoppingCart },
    { id: 'hire-purchase', label: 'Lipa Mdogo Mdogo', icon: CalendarClock },
    { id: 'delivery', label: 'Delivery & Riders', icon: Truck },
    { id: 'locations', label: 'Location Directory', icon: MapPin },
    { id: 'finance', label: 'Payments & P&L', icon: Wallet },
    { id: 'promotions', label: 'Promotions', icon: Percent },
    { id: 'marketing', label: 'Marketing', icon: Megaphone },
    { id: 'studio', label: 'Image Studio', icon: Sparkles },
    { id: 'staff', label: 'Staff & Roles', icon: Users },
    { id: 'support', label: 'Support', icon: FileText },
    { id: 'audit', label: 'Audit Logs', icon: Shield },
    { id: 'security', label: 'Security & Password', icon: ShieldCheck },
    { id: 'roadmap', label: 'Roadmap & PWA', icon: Layers },
  ];

  const handlePosAdd = (product: AdminProduct) => {
    if (product.availableQuantity <= 0) {
      onNotify(`${product.name} is out of stock.`);
      return;
    }
    setPosCart((prev) => {
      const existing = prev.find((i) => i.productId === product.id);
      if (existing) {
        if (existing.quantity >= product.availableQuantity) return prev;
        return prev.map((i) => (i.productId === product.id ? { ...i, quantity: i.quantity + 1 } : i));
      }
      return [...prev, { productId: product.id, quantity: 1 }];
    });
  };

  const handlePosSubmit = async () => {
    try {
      const res = await api.posCheckout({
        branchId: posBranch,
        customerName: posCustomer,
        paymentMethod: posMethod,
        items: posCart,
      });
      setPosCart([]);
      onNotify(`POS receipt ${res.order.orderNumber} completed (${formatKES(res.order.totalAmount)}).`);
      refresh();
      onStorefrontChanged();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'POS checkout failed.');
    }
  };

  const handleBulkCsv = async () => {
    try {
      const res = await api.bulkImportCsv(csvText);
      onNotify(
        `CSV applied: ${res.updated ?? 0} updated, ${res.added} added, ${res.skipped ?? 0} skipped.`
      );
      refresh();
      onStorefrontChanged();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'CSV import failed.');
    }
  };

  const handleInventoryAdjust = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.adjustInventory({
        productId: invProdId,
        branchId: invBranchId,
        type: invType,
        quantity: Number(invQty),
        note: invNote || `${invType} update`,
      });
      setInvNote('');
      onNotify('Inventory updated and logged to audit trail.');
      refresh();
      onStorefrontChanged();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Stock adjustment failed.');
    }
  };

  const handleAddExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.createExpense({ category: expCat, description: expDesc, amount: Number(expAmt) });
      setExpDesc('');
      setExpAmt('');
      onNotify('Operating expense recorded.');
      refresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to add expense.');
    }
  };

  const handleAddBankAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.createBankAccount({
        bankName: bkBankName,
        accountName: bkAcctName,
        accountNumber: bkAcctNum,
        branchName: bkBranch,
        paybillOrTill: bkPaybill,
        swiftCode: bkSwift,
        currency: 'KES',
        instructions: bkInstructions,
        isDefault: bkDefault,
      });
      setBkBankName('');
      setBkAcctName('');
      setBkAcctNum('');
      setBkBranch('');
      setBkPaybill('');
      setBkSwift('');
      setBkInstructions('');
      setBkDefault(false);
      onNotify('Bank account added for checkout & settlements.');
      refresh();
      onStorefrontChanged();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to add bank account.');
    }
  };

  const handleAddPromo = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.createPromo({ code: prCode, title: prTitle || prCode, type: prType, value: Number(prVal), minSpend: Number(prMin) });
      setPrCode('');
      setPrTitle('');
      onNotify('Promotion created.');
      refresh();
      onStorefrontChanged();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to create promo.');
    }
  };

  const handleAddStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await api.createStaff({ fullName: stName, email: stEmail, phone: '+254700000000', role: stRole, branchId: 'br-nbo-kil' });
      setStName('');
      setStEmail('');
      onNotify(
        res.temporaryPassword
          ? `Staff account created. One-time password: ${res.temporaryPassword}`
          : 'Staff account created.'
      );
      refresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to add staff.');
    }
  };

  if (authChecking) {
    return (
      <section className="max-w-[540px] mx-auto px-4 py-16 text-center text-sm text-[#55635B]">
        Verifying Admin Dashboard security…
      </section>
    );
  }

  if (!securityStatus) {
    return (
      <section className="max-w-[540px] mx-auto px-4 py-16 text-center text-sm text-rose-700">
        Unable to reach security service. Please reload and try again.
      </section>
    );
  }

  if (!securityStatus.authenticated) {
    return (
      <AdminAuthGate
        status={securityStatus}
        onAuthenticated={(nextStatus) => {
          setSecurityStatus(nextStatus);
          onNotify('Admin Dashboard unlocked.');
        }}
      />
    );
  }

  if (loading && !data) {
    return (
      <section className="max-w-[1280px] mx-auto px-4 py-16 text-sm text-[#55635B]">
        Loading Online Doorstep Operations Portal…
      </section>
    );
  }

  const posResults = (data?.products ?? []).filter((p) => {
    const q = posQuery.trim().toLowerCase();
    if (!q) return true;
    return p.name.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q) || p.barcode.toLowerCase().includes(q);
  }).slice(0, 12);

  const posTotal = posCart.reduce((sum, line) => {
    const p = data?.products.find((x) => x.id === line.productId);
    return sum + (p ? (p.discountedPrice ?? p.sellingPrice) * line.quantity : 0);
  }, 0);

  const paymentTotals = (data?.payments ?? []).reduce<Record<string, number>>((acc, p) => {
    if (p.status !== 'Refunded' && p.status !== 'Failed') {
      acc[p.method] = (acc[p.method] ?? 0) + p.amount;
    }
    return acc;
  }, {});

  return (
    <section className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 py-2">
      {/* Branded Admin Header Banner */}
      <div className="rounded-2xl bg-gradient-to-r from-[#168447] via-[#116A39] to-[#202A24] text-white p-6 flex flex-wrap items-center justify-between gap-4 shadow-sm">
        <div className="flex items-center gap-4">
          <img
            src={LOGO_URL}
            alt="Online Doorstep Supermarket logo"
            className="w-16 h-16 rounded-full object-contain bg-white p-0.5 shrink-0 shadow-xs"
          />
          <div>
            <p className="text-xs font-semibold text-[#FDE08D]">
              Your Needs, Our Priority — Delivered to Your Doorstep.
            </p>
            <h1 className="font-display text-2xl sm:text-3xl font-bold">Admin, POS &amp; Logistics</h1>
            <p className="text-xs text-white/85 mt-0.5">
              Kilimani Flagship · Westlands Hub · Karen &amp; Lang’ata Hub · 10 Kenyan Counties
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setTab('products');
              setCreateProductTick((n) => n + 1);
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white text-[#14452F] text-xs font-bold hover:bg-[#E6F3EC] cursor-pointer shadow-xs"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add New Item</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('products')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/15 border border-white/25 text-xs font-semibold text-white hover:bg-white/25 cursor-pointer"
          >
            <Package className="w-3.5 h-3.5" />
            <span>Edit / Delete Catalogue</span>
          </button>
          <button
            type="button"
            onClick={() => setScannerOpen(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#F3A712] text-[#202A24] text-xs font-bold hover:bg-[#DD940B] cursor-pointer"
          >
            <ScanBarcode className="w-3.5 h-3.5" />
            <span>Pro Barcode Scanner</span>
          </button>
          <button
            type="button"
            onClick={async () => {
              try {
                await api.downloadOrdersCsv();
                onNotify('Orders CSV exported safely.');
              } catch (err) {
                onNotify(err instanceof Error ? err.message : 'CSV export failed.');
              }
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/15 border border-white/25 text-xs font-semibold text-white hover:bg-white/25 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export CSV</span>
          </button>
          <button
            type="button"
            onClick={handleLockDashboard}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#0F172A] text-white text-xs font-semibold hover:bg-[#1E293B] cursor-pointer"
          >
            <Lock className="w-3.5 h-3.5" />
            <span>Lock</span>
          </button>
          <button
            type="button"
            onClick={async () => {
              await api.resetDemoData();
              onNotify('Demonstration dataset restored.');
              refresh();
              onStorefrontChanged();
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/15 border border-white/25 text-xs font-semibold text-white hover:bg-white/25 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Reset Demo</span>
          </button>
          <button
            type="button"
            onClick={async () => {
              await api.clearDemoData();
              onNotify('Demo orders and payment records cleared.');
              refresh();
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#BE123C] text-white text-xs font-semibold hover:bg-[#9F1239] cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Clear Orders</span>
          </button>
        </div>
      </div>

      <div className="mt-6 grid lg:grid-cols-12 gap-6 items-start">
        {/* Sidebar nav */}
        <aside className="lg:col-span-2 bg-white border border-slate-200 rounded-2xl p-2 flex lg:flex-col gap-1 overflow-x-auto shadow-xs">
          {TABS.map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`inline-flex items-center gap-2 px-3 py-2.5 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer text-left transition-colors ${
                  tab === t.id
                    ? 'bg-gradient-to-r from-[#14452F] to-[#0F766E] text-white shadow-xs'
                    : 'text-[#475569] hover:bg-[#F1F5F9] hover:text-[#0F172A]'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </aside>

        {/* Main Workspace */}
        <div className="lg:col-span-10 min-w-0 space-y-6">
          {tab === 'overview' && overview && (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="font-display text-xl font-bold text-[#0F172A]">Performance Summary</h2>
                <select
                  value={dateDays}
                  onChange={(e) => setDateDays(Number(e.target.value))}
                  aria-label="Filter dashboard range"
                  className="h-9 px-3 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-[#0F172A]"
                >
                  <option value={0}>All records</option>
                  <option value={1}>Last 24 hours</option>
                  <option value={7}>Last 7 days</option>
                  <option value={30}>Last 30 days</option>
                </select>
              </div>

              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                {[
                  {
                    label: 'Total Sales (KSh)',
                    value: formatKES(overview.finance.netSalesRevenue),
                    sub: `${overview.finance.orderCount} valid orders`,
                    bar: 'bg-[#168447]',
                    well: 'bg-[#E6F3EC]',
                    iconColor: 'text-[#168447]',
                    valueColor: 'text-[#116A39]',
                    icon: DollarSign,
                  },
                  {
                    label: 'Total Orders',
                    value: overview.counts.totalOrders.toLocaleString('en-KE'),
                    sub: `${overview.counts.pendingOrders} pending · ${overview.counts.completedOrders} completed`,
                    bar: 'bg-[#F3A712]',
                    well: 'bg-[#FEF3C7]',
                    iconColor: 'text-[#B45309]',
                    valueColor: 'text-[#202A24]',
                    icon: ShoppingCart,
                  },
                  {
                    label: 'Customers',
                    value: overview.counts.totalCustomers.toLocaleString('en-KE'),
                    sub: 'Registered shopper accounts',
                    bar: 'bg-[#0F766E]',
                    well: 'bg-[#F0FDFA]',
                    iconColor: 'text-[#0F766E]',
                    valueColor: 'text-[#115E59]',
                    icon: Users,
                  },
                  {
                    label: 'Products',
                    value: overview.counts.totalProducts.toLocaleString('en-KE'),
                    sub: `${overview.counts.lowStockCount} low-stock · Click to edit`,
                    bar: 'bg-[#202A24]',
                    well: 'bg-[#F1F5F3]',
                    iconColor: 'text-[#202A24]',
                    valueColor: 'text-[#202A24]',
                    icon: Package,
                    onClick: () => setTab('products'),
                  },
                ].map((kpi) => {
                  const Icon = kpi.icon;
                  const interactive = Boolean('onClick' in kpi && kpi.onClick);
                  return (
                    <div
                      key={kpi.label}
                      onClick={interactive ? (kpi as { onClick: () => void }).onClick : undefined}
                      role={interactive ? 'button' : undefined}
                      tabIndex={interactive ? 0 : undefined}
                      onKeyDown={
                        interactive
                          ? (e) => {
                              if (e.key === 'Enter' || e.key === ' ') {
                                e.preventDefault();
                                (kpi as { onClick: () => void }).onClick();
                              }
                            }
                          : undefined
                      }
                      className={`bg-white border border-[#DDE7E0] rounded-xl overflow-hidden shadow-xs ${
                        interactive ? 'cursor-pointer hover:border-[#168447] hover:shadow-sm transition-all' : ''
                      }`}
                    >
                      <div className={`h-1 ${kpi.bar}`} />
                      <div className="p-5">
                        <div className="flex items-start justify-between gap-2">
                          <p className="text-xs font-semibold text-[#526158]">{kpi.label}</p>
                          <div className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${kpi.well}`}>
                            <Icon className={`w-4 h-4 ${kpi.iconColor}`} />
                          </div>
                        </div>
                        <p className={`mt-2 font-display text-2xl sm:text-3xl font-bold tabular-nums ${kpi.valueColor}`}>
                          {kpi.value}
                        </p>
                        <p className="mt-1 text-xs text-[#526158] tabular-nums">{kpi.sub}</p>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Financial Health Snapshot */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                {[
                  { label: 'Gross Profit', value: formatKES(overview.finance.grossProfit), sub: `${overview.finance.grossMarginPct}% margin`, icon: TrendingUp },
                  { label: 'Est. Net Operating Profit', value: formatKES(overview.finance.netOperatingProfit), sub: `After ${formatKES(overview.finance.operatingExpenses)} opex`, icon: CheckCircle2 },
                  { label: 'Inventory Value', value: formatKES(overview.counts.inventoryValue), sub: `${overview.counts.lowStockCount} below min stock`, icon: AlertTriangle },
                  { label: 'Avg Order Value', value: formatKES(overview.finance.averageOrderValue), sub: `${overview.counts.cancelledOrders} cancelled`, icon: Wallet },
                ].map((item) => {
                  const Icon = item.icon;
                  return (
                    <div key={item.label} className="bg-[#F8FAF8] border border-[#DDE7E0] rounded-xl p-4 flex items-start justify-between gap-2">
                      <div>
                        <p className="text-[11px] font-semibold text-[#526158]">{item.label}</p>
                        <p className="mt-1 font-display text-lg font-bold text-[#202A24] tabular-nums">{item.value}</p>
                        <p className="text-[11px] text-[#526158] tabular-nums">{item.sub}</p>
                      </div>
                      <Icon className="w-4 h-4 text-[#168447] shrink-0 mt-0.5" />
                    </div>
                  );
                })}
              </div>

              {/* 4-User Ecosystem & M-Pesa Daraja Readiness */}
              {data && (() => {
                const eco = summarizeEcosystemUsers({
                  customersCount: overview.counts.totalCustomers,
                  staff: data.staff,
                  riders: data.riders,
                });
                const periodReport = summarizeSalesByPeriod(data.orders, reportPeriod);
                const handleDownloadPeriodCsv = () => {
                  const csv = buildSalesReportCsv(data.orders, reportPeriod);
                  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
                  const url = URL.createObjectURL(blob);
                  const a = document.createElement('a');
                  a.href = url;
                  a.download = `online-doorstep-sales-${reportPeriod}.csv`;
                  document.body.appendChild(a);
                  a.click();
                  document.body.removeChild(a);
                  URL.revokeObjectURL(url);
                  onNotify(`Downloaded ${periodReport.label} CSV report.`);
                };
                return (
                  <div className="space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                      {[
                        { label: 'Customers', count: eco.customers, sub: 'Shop, pay & track orders', action: () => setTab('orders'), cta: 'View orders' },
                        { label: 'Administrators', count: eco.admins, sub: 'Pricing, stock & finance', action: () => setTab('staff'), cta: 'Manage staff' },
                        { label: 'Store Attendants', count: eco.attendants, sub: 'POS, prep & packaging', action: () => setTab('pos'), cta: 'Open POS' },
                        { label: 'Delivery Personnel', count: eco.riders, sub: `${eco.ridersAvailable} free · ${eco.ridersOnDelivery} on route`, action: () => setTab('delivery'), cta: 'Dispatch' },
                      ].map((roleCard) => (
                        <button
                          key={roleCard.label}
                          type="button"
                          onClick={roleCard.action}
                          className="text-left bg-white border border-[#DDE7E0] hover:border-[#168447] rounded-xl p-4 transition-colors cursor-pointer"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <p className="text-xs font-semibold text-[#526158]">{roleCard.label}</p>
                            <span className="font-display text-xl font-bold text-[#168447] tabular-nums">{roleCard.count}</span>
                          </div>
                          <p className="mt-1 text-[11px] text-[#526158]">{roleCard.sub}</p>
                          <p className="mt-2 text-[11px] font-semibold text-[#168447]">{roleCard.cta} →</p>
                        </button>
                      ))}
                    </div>

                    {/* Daily / Weekly / Monthly Sales Report */}
                    <div className="bg-white border border-[#DDE7E0] rounded-2xl p-5 shadow-xs space-y-4">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div>
                          <h3 className="font-display text-sm font-bold text-[#202A24]">
                            Daily, Weekly &amp; Monthly Sales Reports
                          </h3>
                          <p className="text-xs text-[#526158]">
                            {periodReport.label} · excludes cancelled, returned, and refunded orders.
                          </p>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <div className="inline-flex rounded-lg border border-[#DDE7E0] bg-[#F8FAF8] p-0.5">
                            {(['daily', 'weekly', 'monthly'] as const).map((p) => (
                              <button
                                key={p}
                                type="button"
                                onClick={() => setReportPeriod(p)}
                                className={`px-3 py-1.5 rounded-md text-xs font-semibold capitalize cursor-pointer transition-colors ${
                                  reportPeriod === p ? 'bg-[#168447] text-white' : 'text-[#526158] hover:text-[#168447]'
                                }`}
                              >
                                {p}
                              </button>
                            ))}
                          </div>
                          <button
                            type="button"
                            onClick={handleDownloadPeriodCsv}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#202A24] text-white text-xs font-semibold hover:bg-[#314037] cursor-pointer"
                          >
                            <Download className="w-3.5 h-3.5" />
                            <span>Download CSV</span>
                          </button>
                        </div>
                      </div>
                      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 text-xs tabular-nums">
                        <div className="rounded-xl bg-[#F8FAF8] border border-[#DDE7E0] p-3">
                          <p className="text-[#526158]">Valid Orders</p>
                          <p className="mt-1 font-display text-lg font-bold text-[#202A24]">{periodReport.orderCount}</p>
                          <p className="text-[11px] text-[#526158]">{periodReport.onlineCount} online · {periodReport.posCount} POS</p>
                        </div>
                        <div className="rounded-xl bg-[#F8FAF8] border border-[#DDE7E0] p-3">
                          <p className="text-[#526158]">Gross Sales</p>
                          <p className="mt-1 font-display text-lg font-bold text-[#168447]">{formatKES(periodReport.grossSalesKES)}</p>
                          <p className="text-[11px] text-[#526158]">{periodReport.paidOrderCount} paid/settled</p>
                        </div>
                        <div className="rounded-xl bg-[#F8FAF8] border border-[#DDE7E0] p-3">
                          <p className="text-[#526158]">Gross Profit</p>
                          <p className="mt-1 font-display text-lg font-bold text-[#202A24]">{formatKES(periodReport.grossProfitKES)}</p>
                          <p className="text-[11px] text-[#526158]">{periodReport.grossMarginPct}% margin</p>
                        </div>
                        <div className="rounded-xl bg-[#F8FAF8] border border-[#DDE7E0] p-3">
                          <p className="text-[#526158]">Avg Order Value</p>
                          <p className="mt-1 font-display text-lg font-bold text-[#202A24]">{formatKES(periodReport.avgOrderValueKES)}</p>
                          <p className="text-[11px] text-[#526158]">Delivery: {formatKES(periodReport.deliveryFeesKES)}</p>
                        </div>
                        <div className="rounded-xl bg-[#F8FAF8] border border-[#DDE7E0] p-3 col-span-2 lg:col-span-1">
                          <p className="text-[#526158]">By Payment</p>
                          <p className="mt-1 text-[11px] text-[#202A24]">M-Pesa: <strong>{formatKES(periodReport.paymentBreakdown.mpesa)}</strong></p>
                          <p className="text-[11px] text-[#526158]">COD: {formatKES(periodReport.paymentBreakdown.cod)} · Bank: {formatKES(periodReport.paymentBreakdown.bank_transfer)}</p>
                        </div>
                      </div>
                    </div>

                    {/* M-Pesa Daraja Readiness Callout */}
                    <div className={`rounded-xl border p-4 flex flex-wrap items-center justify-between gap-3 text-xs ${
                      data.mpesaStatus?.liveReady
                        ? 'bg-[#E6F3EC] border-[#A7D7BA] text-[#116A39]'
                        : data.mpesaConfigured
                          ? 'bg-[#EFF6FF] border-[#BFDBFE] text-[#1E3A8A]'
                          : 'bg-[#FFFBEB] border-[#FDE68A] text-[#92400E]'
                    }`}>
                      <div className="space-y-1">
                        <p className="font-bold">
                          {data.mpesaStatus?.liveReady
                            ? `M-Pesa Daraja LIVE (${data.mpesaStatus.transactionType === 'CustomerBuyGoodsOnline' ? 'Buy Goods Till' : 'Paybill'}) — ready to receive cash`
                            : data.mpesaConfigured
                              ? 'M-Pesa Daraja configured in SANDBOX — switch MPESA_ENV=production for live funds'
                              : 'M-Pesa Daraja running in sandbox mode (live secrets not yet configured)'}
                        </p>
                        <p className="opacity-90">
                          {data.mpesaStatus?.missingEnvVars && data.mpesaStatus.missingEnvVars.length > 0
                            ? `Set server secrets to activate live STK Push: ${data.mpesaStatus.missingEnvVars.join(', ')}. Optional: MPESA_TRANSACTION_TYPE, MPESA_TILL_NUMBER, MPESA_CALLBACK_TOKEN.`
                            : 'Daraja credentials stay strictly server-side. Real STK Push prompts and idempotent callback verification are active.'}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setTab('finance')}
                        className="px-3 py-1.5 rounded-lg bg-white border border-current/20 font-semibold cursor-pointer shrink-0"
                      >
                        Review Payments
                      </button>
                    </div>

                    {/* Email Verification & Delivery Readiness Callout */}
                    {data.emailStatus && (
                      <div className={`rounded-xl border p-4 flex flex-wrap items-center justify-between gap-3 text-xs ${
                        data.emailStatus.liveDeliveryReady
                          ? 'bg-[#E6F3EC] border-[#A7D7BA] text-[#116A39]'
                          : data.emailStatus.mode === 'preview'
                            ? 'bg-[#EFF6FF] border-[#BFDBFE] text-[#1E3A8A]'
                            : 'bg-[#FFFBEB] border-[#FDE68A] text-[#92400E]'
                      }`}>
                        <div className="space-y-1">
                          <p className="font-bold">
                            {data.emailStatus.liveDeliveryReady
                              ? `Email OTP & Notifications LIVE (${data.emailStatus.mode === 'resend' ? 'Resend' : `SMTP ${data.emailStatus.smtpHostResolved || ''}`})`
                              : data.emailStatus.mode === 'preview'
                                ? 'Email OTP running in preview mode (development environment)'
                                : data.emailStatus.signupMode === 'direct'
                                  ? 'Email verification not configured — direct customer signup fallback active'
                                  : 'Email verification required, but no mail provider is configured'}
                          </p>
                          <p className="opacity-90">
                            {data.emailStatus.liveDeliveryReady
                              ? 'Every new customer account is verified with a real 6-digit email OTP before activation.'
                              : 'To send live inbox codes, set server secrets: RESEND_API_KEY + EMAIL_FROM, or SMTP_USER + SMTP_PASS (Gmail defaults to smtp.gmail.com automatically).'}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => setTab('security')}
                          className="px-3 py-1.5 rounded-lg bg-white border border-current/20 font-semibold cursor-pointer shrink-0"
                        >
                          Security & Auth
                        </button>
                      </div>
                    )}
                  </div>
                );
              })()}

              {data && data.products.length > 0 && (() => {
                const tierRows = summarizeMarketTiers(data.products);
                return (
                  <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h3 className="font-display text-sm font-bold text-[#0F172A]">
                          Demand Tier Balance &amp; Stock Health (Low, Middle &amp; High Class)
                        </h3>
                        <p className="text-xs text-[#64748B]">
                          Live inventory distribution across Value / Everyday, Middle Class, and Premium commodities including Power Cables &amp; Music Gear.
                        </p>
                      </div>
                    </div>
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
                      <div className="lg:col-span-5 h-52">
                        <ResponsiveContainer width="100%" height="100%">
                          <BarChart data={tierRows} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                            <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                            <XAxis dataKey="shortLabel" tick={{ fontSize: 12, fill: '#475569' }} />
                            <YAxis tick={{ fontSize: 11, fill: '#64748B' }} allowDecimals={false} />
                            <Tooltip
                              formatter={(value: unknown) => [`${value ?? 0} products`, 'Catalogue']}
                            />
                            <Bar dataKey="productCount" radius={[6, 6, 0, 0]}>
                              {tierRows.map((row) => (
                                <Cell key={row.tier} fill={row.colorHex} />
                              ))}
                            </Bar>
                          </BarChart>
                        </ResponsiveContainer>
                      </div>
                      <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-3 gap-3 tabular-nums">
                        {tierRows.map((row) => (
                          <div key={row.tier} className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-1.5">
                            <p className="text-xs font-bold" style={{ color: row.colorHex }}>{row.label}</p>
                            <p className="font-display text-2xl font-bold text-[#0F172A]">
                              {row.productCount} <span className="text-xs font-medium text-[#64748B]">({row.sharePct}%)</span>
                            </p>
                            <p className="text-[11px] text-[#475569]">Avg price: <strong>{formatKES(row.avgPriceKES)}</strong></p>
                            <p className="text-[11px] text-[#475569]">Stock value: <strong>{formatKES(row.inventoryValueKES)}</strong></p>
                            <p className={`text-[11px] font-semibold ${row.lowStockCount + row.outOfStockCount > 0 ? 'text-[#B45309]' : 'text-[#047857]'}`}>
                              {row.lowStockCount} low · {row.outOfStockCount} out
                            </p>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                );
              })()}

              <div className="grid lg:grid-cols-2 gap-6">
                <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs">
                  <h3 className="font-display text-sm font-bold text-[#0F172A] mb-4">7-Day Revenue Trend (KES)</h3>
                  <div className="h-64">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={overview.revenueTrend}>
                        <defs>
                          <linearGradient id="adminRevGrad" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#059669" stopOpacity={0.35} />
                            <stop offset="95%" stopColor="#0D9488" stopOpacity={0.04} />
                          </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                        <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#475569' }} />
                        <YAxis tick={{ fontSize: 11, fill: '#475569' }} />
                        <Tooltip formatter={(val: unknown) => formatKES(Number(val))} />
                        <Area type="monotone" dataKey="revenue" stroke="#059669" fill="url(#adminRevGrad)" strokeWidth={2.5} />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                </div>
                <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs">
                  <h3 className="font-display text-sm font-bold text-[#0F172A] mb-4">Top-Performing Categories (KES)</h3>
                  <div className="h-64">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={overview.topCategories} layout="vertical" margin={{ left: 24 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                        <XAxis type="number" tick={{ fontSize: 11, fill: '#475569' }} />
                        <YAxis type="category" dataKey="name" width={115} tick={{ fontSize: 11, fill: '#0F172A' }} />
                        <Tooltip formatter={(val: unknown) => formatKES(Number(val))} />
                        <Bar dataKey="revenue" radius={[0, 6, 6, 0]}>
                          {overview.topCategories.map((entry, idx) => (
                            <Cell key={entry.name} fill={CATEGORY_COLORS[idx % CATEGORY_COLORS.length]} />
                          ))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </div>

              {/* Payment Channels Snapshot */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                {[
                  { label: 'M-Pesa Collections', val: paymentTotals.mpesa ?? 0, bar: 'bg-[#059669]', text: 'text-[#065F46]', bg: 'bg-[#ECFDF5]' },
                  { label: 'Cash on Delivery', val: paymentTotals.cod ?? 0, bar: 'bg-[#D97706]', text: 'text-[#92400E]', bg: 'bg-[#FFFBEB]' },
                  { label: 'Bank Transfers', val: paymentTotals.bank_transfer ?? 0, bar: 'bg-[#2563EB]', text: 'text-[#1E3A8A]', bg: 'bg-[#EFF6FF]' },
                  { label: 'Card Payments', val: paymentTotals.card ?? 0, bar: 'bg-[#7C3AED]', text: 'text-[#5B21B6]', bg: 'bg-[#F5F3FF]' },
                ].map((ch) => (
                  <div key={ch.label} className={`${ch.bg} border border-slate-200 rounded-xl overflow-hidden`}>
                    <div className={`h-1 ${ch.bar}`} />
                    <div className="p-4">
                      <p className="text-xs font-semibold text-[#334155]">{ch.label}</p>
                      <p className={`mt-1 font-display text-xl font-bold tabular-nums ${ch.text}`}>{formatKES(ch.val)}</p>
                    </div>
                  </div>
                ))}
              </div>

              {/* Sales by County (Nationwide Coverage) */}
              {data && (() => {
                const zoneCountyMap = new Map(data.zones.map((z) => [z.id, z.county]));
                const countyTotals = new Map<string, { county: string; orders: number; revenue: number }>();
                for (const o of data.orders) {
                  if (o.orderStatus === 'Cancelled' || o.orderStatus === 'Refunded' || o.orderStatus === 'Returned') continue;
                  const c = o.county || zoneCountyMap.get(o.zoneId) || 'Nairobi';
                  const row = countyTotals.get(c) ?? { county: c, orders: 0, revenue: 0 };
                  row.orders += 1;
                  row.revenue += o.totalAmount;
                  countyTotals.set(c, row);
                }
                const countyRows = Array.from(countyTotals.values()).sort((a, b) => b.revenue - a.revenue);
                const maxRev = Math.max(1, ...countyRows.map((r) => r.revenue));
                return (
                  <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                      <div>
                        <h3 className="font-display text-sm font-bold text-[#0F172A]">Sales by County (Nationwide Kenya)</h3>
                        <p className="text-xs text-[#64748B]">Groceries, Furniture &amp; Electronics across {countyRows.length} active revenue counties</p>
                      </div>
                    </div>
                    <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
                      {countyRows.map((row, idx) => (
                        <div key={row.county} className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-bold text-[#0F172A]">{row.county}</span>
                            <span className="text-[11px] font-medium text-[#64748B] tabular-nums">{row.orders} order{row.orders === 1 ? '' : 's'}</span>
                          </div>
                          <p className="mt-1 font-display text-base font-bold text-[#14452F] tabular-nums">{formatKES(row.revenue)}</p>
                          <div className="mt-2 h-1.5 rounded-full bg-slate-200 overflow-hidden">
                            <div
                              className="h-full rounded-full"
                              style={{
                                width: `${Math.max(8, Math.round((row.revenue / maxRev) * 100))}%`,
                                backgroundColor: CATEGORY_COLORS[idx % CATEGORY_COLORS.length],
                              }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })()}
            </>
          )}

          {tab === 'pos' && data && (
            <div className="grid lg:grid-cols-12 gap-6 items-start">
              <div className="lg:col-span-7 bg-white border border-[#E0E7E2] rounded-xl p-5 space-y-4">
                <div className="flex flex-wrap gap-3 items-center justify-between">
                  <h2 className="font-display text-lg font-bold text-[#14452F]">Point of Sale & Barcode Lookup</h2>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setScannerOpen(true)}
                      className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg bg-[#14452F] text-white text-xs font-semibold hover:bg-[#1A563B] cursor-pointer whitespace-nowrap"
                    >
                      <ScanBarcode className="w-3.5 h-3.5" /> Pro Barcode Scanner
                    </button>
                    <select value={posBranch} onChange={(e) => setPosBranch(e.target.value)} className="h-9 px-2 rounded-lg border border-[#E0E7E2] text-xs bg-white">
                      {data.branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
                    </select>
                  </div>
                </div>
                <input
                  type="search"
                  value={posQuery}
                  onChange={(e) => setPosQuery(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && posResults.length === 1) {
                      handlePosAdd(posResults[0]);
                      setPosQuery('');
                    }
                  }}
                  placeholder="Scan barcode, enter SKU, or search product name…"
                  aria-label="POS barcode and product search"
                  className="w-full h-11 px-3 rounded-lg border border-[#E0E7E2] text-sm font-mono"
                />
                <div className="grid sm:grid-cols-2 gap-2.5 max-h-96 overflow-y-auto">
                  {posResults.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      disabled={p.availableQuantity <= 0}
                      onClick={() => handlePosAdd(p)}
                      className="text-left p-3 rounded-lg border border-[#E0E7E2] hover:border-[#14452F] disabled:opacity-50 cursor-pointer flex justify-between items-center gap-2"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-[#17201B] truncate">{p.name}</p>
                        <p className="text-[11px] font-mono text-[#55635B]">{p.barcode} · Qty {p.availableQuantity}</p>
                      </div>
                      <span className="text-xs font-bold text-[#14452F] tabular-nums shrink-0">{formatKES(p.discountedPrice ?? p.sellingPrice)}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="lg:col-span-5 bg-white border border-[#E0E7E2] rounded-xl p-5 space-y-4">
                <h3 className="font-display text-lg font-bold text-[#17201B]">Current Receipt</h3>
                <input value={posCustomer} onChange={(e) => setPosCustomer(e.target.value)} placeholder="Customer name" className="w-full h-9 px-3 rounded-lg border border-[#E0E7E2] text-xs" />
                {posCart.length === 0 ? (
                  <p className="text-xs text-[#55635B] py-6 text-center">Scan or tap items on the left to add them to the counter sale.</p>
                ) : (
                  <ul className="space-y-2 text-sm tabular-nums">
                    {posCart.map((line) => {
                      const p = data.products.find((x) => x.id === line.productId);
                      if (!p) return null;
                      return (
                        <li key={line.productId} className="flex justify-between items-center gap-2 border-b border-[#E0E7E2] pb-2">
                          <span className="truncate">{line.quantity}× {p.name}</span>
                          <div className="flex items-center gap-2 shrink-0">
                            <span className="font-semibold">{formatKES((p.discountedPrice ?? p.sellingPrice) * line.quantity)}</span>
                            <button type="button" onClick={() => setPosCart((prev) => prev.filter((x) => x.productId !== line.productId))} className="text-xs text-[#9A3412] cursor-pointer">×</button>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                )}
                <div className="flex justify-between font-display text-lg font-bold text-[#14452F] pt-2 border-t border-[#E0E7E2] tabular-nums">
                  <span>Total</span>
                  <span>{formatKES(posTotal)}</span>
                </div>
                <select value={posMethod} onChange={(e) => setPosMethod(e.target.value as PaymentMethod)} className="w-full h-10 px-3 rounded-lg border border-[#E0E7E2] text-xs bg-white">
                  <option value="mpesa">M-Pesa Till / STK</option>
                  <option value="cod">Cash</option>
                  <option value="card">Card Terminal</option>
                  <option value="bank_transfer">Bank Transfer</option>
                </select>
                <button
                  type="button"
                  disabled={posCart.length === 0}
                  onClick={handlePosSubmit}
                  className="w-full h-11 rounded-lg bg-[#14452F] text-white text-sm font-semibold disabled:opacity-50 cursor-pointer"
                >
                  Complete POS Sale
                </button>
              </div>
            </div>
          )}

          {tab === 'products' && data && (
            <AdminCatalogueDashboard
              products={data.products}
              categories={data.categories}
              branches={data.branches}
              suppliers={data.suppliers}
              csvText={csvText}
              onCsvTextChange={setCsvText}
              onBulkCsv={handleBulkCsv}
              onOpenScanner={() => setScannerOpen(true)}
              onRefresh={refresh}
              onStorefrontChanged={onStorefrontChanged}
              onNotify={onNotify}
              autoOpenCreateTick={createProductTick}
            />
          )}

          {tab === 'inventory' && data && (
            <div className="space-y-6">
              <form onSubmit={handleInventoryAdjust} className="bg-white border border-[#E0E7E2] rounded-xl p-5 grid sm:grid-cols-6 gap-3 items-end">
                <div className="sm:col-span-2">
                  <label htmlFor="inv-product" className="block text-[11px] text-[#55635B] mb-1">Product</label>
                  <select id="inv-product" value={invProdId} onChange={(e) => setInvProdId(e.target.value)} className="w-full h-9 px-2 rounded-lg border border-[#E0E7E2] text-xs bg-white">
                    {data.products.map((p) => <option key={p.id} value={p.id}>{p.name} (Stock: {p.availableQuantity})</option>)}
                  </select>
                </div>
                <div>
                  <label htmlFor="inv-branch" className="block text-[11px] text-[#55635B] mb-1">Branch / warehouse</label>
                  <select id="inv-branch" value={invBranchId} onChange={(e) => setInvBranchId(e.target.value)} className="w-full h-9 px-2 rounded-lg border border-[#E0E7E2] text-xs bg-white">
                    {data.branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
                  </select>
                </div>
                <div>
                  <label htmlFor="inv-type" className="block text-[11px] text-[#55635B] mb-1">Movement</label>
                  <select id="inv-type" value={invType} onChange={(e) => setInvType(e.target.value as typeof invType)} className="w-full h-9 px-2 rounded-lg border border-[#E0E7E2] text-xs bg-white">
                    <option value="receive">Receive stock (+)</option>
                    <option value="return">Customer return (+)</option>
                    <option value="damage">Damaged (−)</option>
                    <option value="expired">Expired (−)</option>
                    <option value="adjustment">Adjustment</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="inv-qty" className="block text-[11px] text-[#55635B] mb-1">Quantity</label>
                  <input id="inv-qty" type="number" value={invQty} onChange={(e) => setInvQty(e.target.value)} className="w-full h-9 px-2.5 rounded-lg border border-[#E0E7E2] text-xs tabular-nums" />
                </div>
                <button type="submit" className="h-9 px-3 rounded-lg bg-[#14452F] text-white text-xs font-semibold cursor-pointer">Record</button>
                <input value={invNote} onChange={(e) => setInvNote(e.target.value)} placeholder="Supplier invoice / reason note" className="sm:col-span-6 h-9 px-3 rounded-lg border border-[#E0E7E2] text-xs" />
              </form>

              <div className="grid md:grid-cols-2 gap-6">
                <div className="bg-white border border-[#E0E7E2] rounded-xl p-5">
                  <h3 className="font-display text-sm font-bold text-[#17201B] mb-3">Stock Movement History</h3>
                  <div className="space-y-2 max-h-72 overflow-y-auto text-xs">
                    {data.stockMovements.map((m) => {
                      const brName = data.branches.find((b) => b.id === m.branchId)?.name ?? m.branchId;
                      return (
                        <div key={m.id} className="flex justify-between border-b border-[#E0E7E2] pb-2">
                          <div>
                            <p className="font-medium text-[#17201B]">{m.productName} · {m.type}</p>
                            <p className="text-[#55635B]">{brName} · {m.note} · {m.actor}</p>
                          </div>
                          <span className={`font-mono font-semibold tabular-nums ${m.quantityDelta >= 0 ? 'text-[#1F6E4A]' : 'text-[#9A3412]'}`}>
                            {m.quantityDelta > 0 ? `+${m.quantityDelta}` : m.quantityDelta}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
                <div className="bg-white border border-[#E0E7E2] rounded-xl p-5">
                  <h3 className="font-display text-sm font-bold text-[#17201B] mb-3">Suppliers ({data.suppliers.length})</h3>
                  <div className="space-y-2.5 text-xs">
                    {data.suppliers.map((s) => (
                      <div key={s.id} className="border-b border-[#E0E7E2] pb-2 flex justify-between">
                        <div>
                          <p className="font-semibold text-[#17201B]">{s.name}</p>
                          <p className="text-[#55635B]">{s.contactName} · {s.phone} · {s.leadTimeDays}d lead</p>
                        </div>
                        <span className="tabular-nums font-medium text-[#14452F]">{formatKES(s.balanceKES)}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {tab === 'orders' && data && (
            <div className="bg-white border border-[#E0E7E2] rounded-xl overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[#E0E7E2] bg-[#F8FAF8] text-[#55635B]">
                  <tr>
                    <th className="p-3 font-medium">Order</th>
                    <th className="p-3 font-medium">Customer</th>
                    <th className="p-3 font-medium text-right">Total</th>
                    <th className="p-3 font-medium">Payment</th>
                    <th className="p-3 font-medium">Status</th>
                    <th className="p-3 font-medium">Assign Rider</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E0E7E2]">
                  {data.orders.map((o) => (
                    <tr key={o.id}>
                      <td className="p-3 font-mono font-semibold text-[#14452F]">{o.orderNumber}<span className="block text-[10px] font-sans text-[#55635B]">{o.source.toUpperCase()} · {o.createdAt.slice(0, 10)}</span></td>
                      <td className="p-3">{o.customerName}<span className="block text-[#55635B]">{o.zoneName}</span></td>
                      <td className="p-3 text-right font-semibold tabular-nums">{formatKES(o.totalAmount)}</td>
                      <td className="p-3">{o.paymentMethod} · {o.paymentStatus}</td>
                      <td className="p-3">
                        <select
                          value={o.orderStatus}
                          onChange={async (e) => {
                            await api.updateOrderStatus(o.id, e.target.value as OrderStatus);
                            onNotify(`Updated ${o.orderNumber} to ${e.target.value}`);
                            refresh();
                          }}
                          aria-label={`Status for ${o.orderNumber}`}
                          className="h-8 px-2 rounded border border-[#E0E7E2] bg-white text-xs"
                        >
                          {ORDER_STATUSES.map((st) => <option key={st} value={st}>{st}</option>)}
                        </select>
                      </td>
                      <td className="p-3">
                        <select
                          value={o.riderId || ''}
                          onChange={async (e) => {
                            if (!e.target.value) return;
                            await api.assignRider(o.id, e.target.value);
                            onNotify(`Rider assigned to ${o.orderNumber}`);
                            refresh();
                          }}
                          aria-label={`Assign rider for ${o.orderNumber}`}
                          className="h-8 px-2 rounded border border-[#E0E7E2] bg-white text-xs"
                        >
                          <option value="">Unassigned</option>
                          {data.riders.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
                        </select>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {tab === 'delivery' && data && (
            <div className="space-y-6">
              <RiderGpsControlPanel
                orders={data.orders}
                branches={data.branches}
                onUpdated={() => refresh()}
                onNotify={onNotify}
              />

              <div className="bg-white border border-[#E0E7E2] rounded-xl p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="font-display text-lg font-bold text-[#14452F] flex items-center gap-2"><MapPin className="w-5 h-5" /> Delivery Zones & Pricing</h2>
                </div>
                <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {data.zones.map((z) => (
                    <div key={z.id} className="border border-[#E0E7E2] rounded-xl p-4 flex flex-col justify-between gap-3">
                      <div>
                        <p className="text-xs text-[#55635B]">{z.county} · {z.etaWindow}</p>
                        <p className="font-semibold text-sm text-[#17201B]">{z.name}</p>
                        <p className="text-xs text-[#55635B] mt-1 tabular-nums">
                          Fee: {formatKES(z.fee)} · Free over {formatKES(z.freeDeliveryThreshold)}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={async () => {
                          await api.updateZone(z.id, { active: !z.active });
                          onNotify(`${z.name} ${z.active ? 'paused' : 'activated'}.`);
                          refresh();
                          onStorefrontChanged();
                        }}
                        className={`px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer ${
                          z.active ? 'bg-[#E6F0EA] text-[#14452F]' : 'bg-[#F8FAF8] border border-[#E0E7E2] text-[#55635B]'
                        }`}
                      >
                        {z.active ? 'Active — click to pause' : 'Inactive — click to activate'}
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              <div className="bg-white border border-[#E0E7E2] rounded-xl p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-display text-lg font-bold text-[#17201B]">Rider Dispatch Portal</h3>
                  <select value={riderFilterId} onChange={(e) => setRiderFilterId(e.target.value)} className="h-9 px-3 rounded-lg border border-[#E0E7E2] text-xs bg-white">
                    <option value="all">All riders</option>
                    {data.riders.map((r) => <option key={r.id} value={r.id}>{r.name} ({r.status})</option>)}
                  </select>
                </div>
                <div className="space-y-3">
                  {data.orders
                    .filter((o) => o.riderId && (riderFilterId === 'all' || o.riderId === riderFilterId))
                    .map((o) => (
                      <div key={o.id} className="border border-[#E0E7E2] rounded-lg p-4 flex flex-wrap items-center justify-between gap-4 text-xs">
                        <div>
                          <p className="font-mono font-semibold text-[#14452F]">{o.orderNumber} · {o.orderStatus}</p>
                          <p className="text-[#17201B] mt-0.5">{o.customerName} ({o.customerPhone}) — {o.deliveryAddress}</p>
                          <p className="text-[#55635B]">Rider: {o.riderName} · Confirmation PIN: <span className="font-mono font-semibold">{o.deliveryConfirmationCode}</span></p>
                        </div>
                        {o.orderStatus !== 'Delivered' && (
                          <button
                            type="button"
                            onClick={async () => {
                              await api.updateOrderStatus(o.id, 'Delivered', 'Confirmed delivered by rider', `PIN ${o.deliveryConfirmationCode} verified`);
                              onNotify(`Marked ${o.orderNumber} delivered.`);
                              refresh();
                            }}
                            className="px-3.5 py-2 rounded-lg bg-[#14452F] text-white font-semibold cursor-pointer"
                          >
                            Confirm Delivered
                          </button>
                        )}
                      </div>
                    ))}
                </div>
              </div>
            </div>
          )}

          {tab === 'locations' && data && (
            <LocationDirectoryTab
              locations={data.locations}
              zones={data.zones}
              branches={data.branches}
              orders={data.orders}
              onRefresh={refresh}
              onStorefrontChanged={onStorefrontChanged}
              onNotify={onNotify}
            />
          )}

          {tab === 'finance' && data && overview && (
            <div className="space-y-6">
              <div className="bg-[#F2F7F4] border border-[#E0E7E2] rounded-xl p-4 text-xs text-[#17201B]">
                <strong>M-Pesa Daraja Integration:</strong> {data.mpesaConfigured ? 'Credentials detected.' : 'Sandbox mode active. Set MPESA_CONSUMER_KEY, MPESA_CONSUMER_SECRET, MPESA_SHORTCODE, and MPESA_PASSKEY in server environment variables to enable live STK Push callbacks.'}
              </div>

              <div className="grid md:grid-cols-2 gap-6">
                <div className="bg-white border border-[#E0E7E2] rounded-xl p-5 space-y-2 text-sm tabular-nums">
                  <h3 className="font-display text-base font-bold text-[#14452F]">Profit & Loss Statement</h3>
                  <div className="flex justify-between"><span>Gross Sales Revenue</span><span>{formatKES(overview.finance.grossSalesRevenue)}</span></div>
                  <div className="flex justify-between text-[#55635B]"><span>Less: Discounts</span><span>−{formatKES(overview.finance.totalDiscounts)}</span></div>
                  <div className="flex justify-between font-semibold border-t border-[#E0E7E2] pt-1"><span>Net Sales Revenue</span><span>{formatKES(overview.finance.netSalesRevenue)}</span></div>
                  <div className="flex justify-between text-[#55635B]"><span>Less: Cost of Goods Sold (COGS)</span><span>−{formatKES(overview.finance.costOfGoodsSold)}</span></div>
                  <div className="flex justify-between font-semibold text-[#1F6E4A]"><span>Gross Profit</span><span>{formatKES(overview.finance.grossProfit)}</span></div>
                  <div className="flex justify-between text-[#55635B]"><span>Less: Operating Expenses</span><span>−{formatKES(overview.finance.operatingExpenses)}</span></div>
                  <div className="flex justify-between font-display text-base font-bold text-[#14452F] border-t border-[#E0E7E2] pt-2">
                    <span>Estimated Net Operating Profit</span><span>{formatKES(overview.finance.netOperatingProfit)}</span>
                  </div>
                </div>

                <form onSubmit={handleAddExpense} className="bg-white border border-[#E0E7E2] rounded-xl p-5 space-y-3">
                  <h3 className="font-display text-base font-bold text-[#17201B]">Record Operating Expense</h3>
                  <select value={expCat} onChange={(e) => setExpCat(e.target.value)} className="w-full h-9 px-3 rounded-lg border border-[#E0E7E2] text-xs bg-white">
                    <option>Delivery & Fuel</option>
                    <option>Salaries</option>
                    <option>Utilities & Rent</option>
                    <option>Payment Fees</option>
                    <option>Packaging</option>
                    <option>Marketing</option>
                    <option>Other</option>
                  </select>
                  <input required value={expDesc} onChange={(e) => setExpDesc(e.target.value)} placeholder="Description" className="w-full h-9 px-3 rounded-lg border border-[#E0E7E2] text-xs" />
                  <input required type="number" value={expAmt} onChange={(e) => setExpAmt(e.target.value)} placeholder="Amount in KES" className="w-full h-9 px-3 rounded-lg border border-[#E0E7E2] text-xs" />
                  <button type="submit" className="w-full h-9 rounded-lg bg-[#14452F] text-white text-xs font-semibold cursor-pointer">Save expense</button>
                </form>
              </div>

              {/* Bank Accounts Management */}
              <div className="bg-white border border-[#E0E7E2] rounded-xl p-5 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="font-display text-base font-bold text-[#14452F] flex items-center gap-2">
                      <Landmark className="w-4 h-4" /> Store Bank Accounts
                    </h3>
                    <p className="text-xs text-[#55635B] mt-0.5">
                      Active bank accounts are displayed automatically to customers selecting Bank Transfer at checkout.
                    </p>
                  </div>
                </div>

                <form onSubmit={handleAddBankAccount} className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3 bg-[#F8FAF8] border border-[#E0E7E2] rounded-xl p-4 items-end">
                  <div>
                    <label htmlFor="bk-bank" className="block text-[11px] text-[#55635B] mb-1">Bank name *</label>
                    <input id="bk-bank" required value={bkBankName} onChange={(e) => setBkBankName(e.target.value)} placeholder="e.g. Equity Bank" className="w-full h-9 px-2.5 rounded-lg border border-[#E0E7E2] bg-white text-xs" />
                  </div>
                  <div>
                    <label htmlFor="bk-acct-name" className="block text-[11px] text-[#55635B] mb-1">Account name *</label>
                    <input id="bk-acct-name" required value={bkAcctName} onChange={(e) => setBkAcctName(e.target.value)} placeholder="Online Doorstep Ltd" className="w-full h-9 px-2.5 rounded-lg border border-[#E0E7E2] bg-white text-xs" />
                  </div>
                  <div>
                    <label htmlFor="bk-acct-num" className="block text-[11px] text-[#55635B] mb-1">Account number *</label>
                    <input id="bk-acct-num" required value={bkAcctNum} onChange={(e) => setBkAcctNum(e.target.value)} placeholder="0120 2938 4410" className="w-full h-9 px-2.5 rounded-lg border border-[#E0E7E2] bg-white text-xs font-mono" />
                  </div>
                  <div>
                    <label htmlFor="bk-branch" className="block text-[11px] text-[#55635B] mb-1">Branch</label>
                    <input id="bk-branch" value={bkBranch} onChange={(e) => setBkBranch(e.target.value)} placeholder="e.g. Kilimani" className="w-full h-9 px-2.5 rounded-lg border border-[#E0E7E2] bg-white text-xs" />
                  </div>
                  <div>
                    <label htmlFor="bk-paybill" className="block text-[11px] text-[#55635B] mb-1">Paybill / Till (optional)</label>
                    <input id="bk-paybill" value={bkPaybill} onChange={(e) => setBkPaybill(e.target.value)} placeholder="e.g. 247247" className="w-full h-9 px-2.5 rounded-lg border border-[#E0E7E2] bg-white text-xs font-mono" />
                  </div>
                  <div>
                    <label htmlFor="bk-swift" className="block text-[11px] text-[#55635B] mb-1">SWIFT code (optional)</label>
                    <input id="bk-swift" value={bkSwift} onChange={(e) => setBkSwift(e.target.value)} placeholder="e.g. EQBLKENA" className="w-full h-9 px-2.5 rounded-lg border border-[#E0E7E2] bg-white text-xs font-mono uppercase" />
                  </div>
                  <div className="sm:col-span-2">
                    <label htmlFor="bk-notes" className="block text-[11px] text-[#55635B] mb-1">Customer transfer instructions</label>
                    <input id="bk-notes" value={bkInstructions} onChange={(e) => setBkInstructions(e.target.value)} placeholder="Use your order number as reference" className="w-full h-9 px-2.5 rounded-lg border border-[#E0E7E2] bg-white text-xs" />
                  </div>
                  <div className="sm:col-span-2 lg:col-span-3 flex items-center gap-2 text-xs text-[#17201B]">
                    <input id="bk-default" type="checkbox" checked={bkDefault} onChange={(e) => setBkDefault(e.target.checked)} className="accent-[#14452F]" />
                    <label htmlFor="bk-default" className="cursor-pointer">Set as default bank account at checkout</label>
                  </div>
                  <button type="submit" className="h-9 px-4 rounded-lg bg-[#14452F] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer">
                    <Plus className="w-3.5 h-3.5" /> Add Bank Account
                  </button>
                </form>

                <div className="grid sm:grid-cols-2 gap-3">
                  {data.bankAccounts.map((acct) => (
                    <div key={acct.id} className="border border-[#E0E7E2] rounded-xl p-4 flex flex-col justify-between gap-3 text-xs">
                      <div className="space-y-1">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <p className="font-display text-sm font-bold text-[#14452F]">{acct.bankName}</p>
                            <p className="text-[#17201B] font-medium">{acct.accountName}</p>
                          </div>
                          <span className="text-[11px] font-medium text-[#55635B] whitespace-nowrap">
                            {acct.isDefault ? 'Default' : acct.active ? 'Active' : 'Paused'}
                          </span>
                        </div>
                        <p className="font-mono text-[#17201B] pt-1">
                          Acct: <span className="font-semibold">{acct.accountNumber}</span> ({acct.currency})
                        </p>
                        <p className="text-[#55635B]">
                          {acct.branchName || 'Main Branch'}
                          {acct.paybillOrTill ? ` · Paybill ${acct.paybillOrTill}` : ''}
                          {acct.swiftCode ? ` · SWIFT ${acct.swiftCode}` : ''}
                        </p>
                        {acct.instructions && <p className="text-[#55635B] italic">{acct.instructions}</p>}
                      </div>
                      <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#E0E7E2]">
                        {!acct.isDefault && (
                          <button
                            type="button"
                            onClick={async () => {
                              await api.updateBankAccount(acct.id, { isDefault: true });
                              onNotify(`${acct.bankName} set as default account.`);
                              refresh();
                              onStorefrontChanged();
                            }}
                            className="text-[#14452F] font-semibold hover:underline cursor-pointer"
                          >
                            Set default
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={async () => {
                            await api.updateBankAccount(acct.id, { active: !acct.active });
                            onNotify(`${acct.bankName} ${acct.active ? 'paused' : 'activated'}.`);
                            refresh();
                            onStorefrontChanged();
                          }}
                          className="text-[#55635B] hover:text-[#14452F] cursor-pointer"
                        >
                          {acct.active ? 'Pause' : 'Activate'}
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            await api.deleteBankAccount(acct.id);
                            onNotify(`Removed ${acct.bankName} account.`);
                            refresh();
                            onStorefrontChanged();
                          }}
                          className="ml-auto text-[#9A3412] inline-flex items-center gap-1 hover:underline cursor-pointer"
                        >
                          <Trash2 className="w-3 h-3" /> Delete
                        </button>
                      </div>
                    </div>
                  ))}
                  {data.bankAccounts.length === 0 && (
                    <p className="text-xs text-[#55635B]">No bank accounts configured yet. Add one above to accept bank transfers.</p>
                  )}
                </div>
              </div>

              <div className="bg-white border border-[#E0E7E2] rounded-xl overflow-x-auto">
                <div className="px-4 py-3 border-b border-[#E0E7E2] flex flex-wrap items-center justify-between gap-2 bg-[#F8FAF8]">
                  <p className="text-xs font-semibold text-[#17201B]">Payments &amp; Bank Transfer Verification</p>
                  <div className="flex items-center gap-1.5 text-[11px]">
                    {([
                      { id: 'all', label: `All (${data.payments.length})` },
                      { id: 'bank_transfer', label: `Bank Transfers (${data.payments.filter((p) => p.method === 'bank_transfer').length})` },
                      { id: 'pending', label: `Awaiting Verification (${data.payments.filter((p) => p.status === 'Pending' || p.status === 'Processing').length})` },
                    ] as const).map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => setPayFilter(f.id)}
                        className={`px-2.5 py-1 rounded-md font-medium cursor-pointer transition-colors ${
                          payFilter === f.id
                            ? 'bg-[#14452F] text-white'
                            : 'bg-white border border-[#E0E7E2] text-[#55635B] hover:text-[#14452F]'
                        }`}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>
                </div>
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[#E0E7E2] bg-[#F8FAF8] text-[#55635B]">
                    <tr>
                      <th className="p-3 font-medium">Reference</th>
                      <th className="p-3 font-medium">Order / Customer</th>
                      <th className="p-3 font-medium">Method &amp; Account</th>
                      <th className="p-3 font-medium text-right">Amount</th>
                      <th className="p-3 font-medium">Status</th>
                      <th className="p-3 font-medium">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E0E7E2] tabular-nums">
                    {data.payments
                      .filter((p) => {
                        if (payFilter === 'bank_transfer') return p.method === 'bank_transfer';
                        if (payFilter === 'pending') return p.status === 'Pending' || p.status === 'Processing';
                        return true;
                      })
                      .map((p) => (
                        <tr key={p.id}>
                          <td className="p-3 font-mono text-[11px]">{p.reference}</td>
                          <td className="p-3">
                            <span className="font-medium text-[#17201B] block">{p.orderNumber}</span>
                            <span className="text-[11px] text-[#55635B]">{p.customerName}</span>
                          </td>
                          <td className="p-3">
                            <span className="font-medium text-[#17201B] block">
                              {p.method === 'bank_transfer' ? 'Bank Transfer' : p.method === 'mpesa' ? 'M-Pesa' : p.method === 'cod' ? 'Cash on Delivery' : 'Card'}
                            </span>
                            {p.bankName && (
                              <span className="block text-[11px] text-[#1E3A8A] font-mono">
                                {p.bankName}{p.bankAccountNumber ? ` · ${p.bankAccountNumber}` : ''}
                              </span>
                            )}
                          </td>
                          <td className="p-3 text-right font-semibold">{formatKES(p.amount)}</td>
                          <td className="p-3">
                            <span className={`inline-block px-2 py-0.5 rounded text-[10px] font-semibold ${
                              p.status === 'Successful'
                                ? 'bg-emerald-100 text-emerald-800'
                                : p.status === 'Failed' || p.status === 'Refunded'
                                ? 'bg-red-100 text-red-800'
                                : 'bg-amber-100 text-amber-800'
                            }`}>
                              {p.status}
                            </span>
                          </td>
                          <td className="p-3 flex flex-wrap gap-2">
                            {p.status !== 'Successful' && (
                              <button
                                type="button"
                                onClick={async () => {
                                  await api.verifyPayment(p.id, 'Successful');
                                  onNotify(`Verified payment ${p.reference}.`);
                                  refresh();
                                }}
                                className="text-[#1F6E4A] font-semibold hover:underline cursor-pointer"
                              >
                                Verify Paid
                              </button>
                            )}
                            {(p.status === 'Pending' || p.status === 'Processing') && (
                              <button
                                type="button"
                                onClick={async () => {
                                  await api.verifyPayment(p.id, 'Failed');
                                  onNotify(`Marked ${p.reference} failed.`);
                                  refresh();
                                }}
                                className="text-[#9A3412] hover:underline cursor-pointer"
                              >
                                Reject
                              </button>
                            )}
                            {p.status === 'Successful' && (
                              <button
                                type="button"
                                onClick={async () => {
                                  await api.verifyPayment(p.id, 'Refunded');
                                  onNotify(`Marked ${p.reference} refunded.`);
                                  refresh();
                                }}
                                className="text-[#9A3412] hover:underline cursor-pointer"
                              >
                                Refund
                              </button>
                            )}
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {tab === 'promotions' && data && (
            <div className="space-y-6">
              <form onSubmit={handleAddPromo} className="bg-white border border-[#E0E7E2] rounded-xl p-5 grid sm:grid-cols-6 gap-3 items-end">
                <input required value={prCode} onChange={(e) => setPrCode(e.target.value)} placeholder="CODE" className="h-9 px-3 rounded-lg border border-[#E0E7E2] text-xs font-mono uppercase" />
                <input value={prTitle} onChange={(e) => setPrTitle(e.target.value)} placeholder="Title" className="sm:col-span-2 h-9 px-3 rounded-lg border border-[#E0E7E2] text-xs" />
                <select value={prType} onChange={(e) => setPrType(e.target.value as typeof prType)} className="h-9 px-2 rounded-lg border border-[#E0E7E2] text-xs bg-white">
                  <option value="percentage">% off</option>
                  <option value="fixed">Fixed KES</option>
                  <option value="free_delivery">Free delivery</option>
                </select>
                <input type="number" value={prVal} onChange={(e) => setPrVal(e.target.value)} placeholder="Value" className="h-9 px-2 rounded-lg border border-[#E0E7E2] text-xs" />
                <input type="number" value={prMin} onChange={(e) => setPrMin(e.target.value)} placeholder="Min KES" className="hidden" />
                <button type="submit" className="h-9 px-3 rounded-lg bg-[#14452F] text-white text-xs font-semibold cursor-pointer">Create</button>
              </form>
              <div className="grid sm:grid-cols-2 gap-4">
                {data.promotions.map((pr) => (
                  <div key={pr.id} className="bg-white border border-[#E0E7E2] rounded-xl p-4">
                    <p className="font-mono font-bold text-[#14452F]">{pr.code}</p>
                    <p className="text-sm font-semibold text-[#17201B] mt-0.5">{pr.title}</p>
                    <p className="text-xs text-[#55635B] mt-1 tabular-nums">Min spend {formatKES(pr.minSpend)} · Used {pr.usedCount}/{pr.maxUses}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 'studio' && data && (
            <AdminStudioTab products={data.products} onProductImageChanged={refresh} />
          )}

          {tab === 'marketing' && data && (
            <AdminMarketingTab promotions={data.promotions} onNotify={onNotify} />
          )}

          {tab === 'staff' && data && (
            <div className="space-y-6">
              <form onSubmit={handleAddStaff} className="bg-white border border-[#E0E7E2] rounded-xl p-5 grid sm:grid-cols-4 gap-3 items-end">
                <input required value={stName} onChange={(e) => setStName(e.target.value)} placeholder="Full name" className="h-9 px-3 rounded-lg border border-[#E0E7E2] text-xs" />
                <input required type="email" value={stEmail} onChange={(e) => setStEmail(e.target.value)} placeholder="Email" className="h-9 px-3 rounded-lg border border-[#E0E7E2] text-xs" />
                <select value={stRole} onChange={(e) => setStRole(e.target.value as StaffRole)} className="h-9 px-2 rounded-lg border border-[#E0E7E2] text-xs bg-white">
                  {STAFF_ROLES.map((r) => <option key={r} value={r}>{r}</option>)}
                </select>
                <button type="submit" className="h-9 px-3 rounded-lg bg-[#14452F] text-white text-xs font-semibold cursor-pointer">Add staff</button>
              </form>
              <div className="bg-white border border-[#E0E7E2] rounded-xl overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[#E0E7E2] bg-[#F8FAF8] text-[#55635B]">
                    <tr><th className="p-3">Staff Member</th><th className="p-3">Role</th><th className="p-3">Status</th><th className="p-3">Action</th></tr>
                  </thead>
                  <tbody className="divide-y divide-[#E0E7E2]">
                    {data.staff.map((m) => (
                      <tr key={m.id}>
                        <td className="p-3 font-medium text-[#17201B]">{m.fullName}<span className="block text-[#55635B]">{m.email}</span></td>
                        <td className="p-3">{m.role}</td>
                        <td className="p-3">{m.active ? 'Active' : 'Suspended'}</td>
                        <td className="p-3">
                          <button
                            type="button"
                            onClick={async () => {
                              await api.updateStaff(m.id, { active: !m.active });
                              refresh();
                            }}
                            className="text-[#14452F] font-medium hover:underline cursor-pointer"
                          >
                            {m.active ? 'Suspend' : 'Reactivate'}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {tab === 'support' && data && (
            <div className="space-y-4">
              {data.supportTickets.map((t) => (
                <div key={t.id} className="bg-white border border-[#E0E7E2] rounded-xl p-5 space-y-2 text-xs">
                  <div className="flex justify-between">
                    <span className="font-mono font-semibold text-[#14452F]">{t.ticketNumber} · {t.status}</span>
                    <span className="text-[#55635B]">{t.category}</span>
                  </div>
                  <p className="text-sm font-semibold text-[#17201B]">{t.subject}</p>
                  <p className="text-[#55635B]">{t.message}</p>
                  {t.adminReply && <p className="bg-[#F2F7F4] rounded-lg p-2.5 text-[#14452F]">Reply: {t.adminReply}</p>}
                  <div className="flex gap-2 pt-1">
                    <input
                      value={replyDrafts[t.id] || ''}
                      onChange={(e) => setReplyDrafts((prev) => ({ ...prev, [t.id]: e.target.value }))}
                      placeholder="Write admin response…"
                      className="flex-1 h-9 px-3 rounded-lg border border-[#E0E7E2]"
                    />
                    <button
                      type="button"
                      onClick={async () => {
                        if (!replyDrafts[t.id]?.trim()) return;
                        await api.replyTicket(t.id, replyDrafts[t.id], 'Resolved');
                        setReplyDrafts((prev) => ({ ...prev, [t.id]: '' }));
                        onNotify(`Resolved ${t.ticketNumber}`);
                        refresh();
                      }}
                      className="px-3.5 h-9 rounded-lg bg-[#14452F] text-white font-semibold cursor-pointer"
                    >
                      Send & Resolve
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {tab === 'audit' && data && (
            <div className="bg-white border border-[#E0E7E2] rounded-xl p-5 space-y-2 text-xs">
              {data.auditLogs.map((log) => (
                <div key={log.id} className="border-b border-[#E0E7E2] pb-2 flex justify-between gap-4">
                  <div>
                    <p className="font-semibold text-[#17201B]">{log.action} · {log.entity}</p>
                    <p className="text-[#55635B]">{log.details}</p>
                  </div>
                  <div className="text-right text-[#55635B] shrink-0">
                    <p>{log.actor} ({log.role})</p>
                    <p>{new Date(log.createdAt).toLocaleString()}</p>
                  </div>
                </div>
              ))}
            </div>
          )}

          {tab === 'hire-purchase' && <AdminHirePurchaseTab onNotify={onNotify} />}

          {tab === 'security' && data && securityStatus && (
            <>
            <SecurityDashboard />
            <SecurityCenterTab
              securityStatus={securityStatus}
              auditLogs={data.auditLogs}
              onStatusChanged={(next) => setSecurityStatus(next)}
              onLockNow={handleLockDashboard}
              onRefresh={refresh}
              onNotify={onNotify}
            />
            </>
          )}

          {tab === 'roadmap' && (
            <div className="space-y-8">
              <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {[
                  { n: '01', title: 'Customer website & branding', status: 'Live', desc: 'Fresh green #168447 & gold #F3A712 identity, packed trolley logo, 30 aisles (incl. school kits, Smart TVs, woofers, cyber café, solar, fashion, auto/office & wellness), offers & festive 2027 showcase.' },
                  { n: '02', title: 'Accounts & backend store', status: 'Live (JSON store)', desc: 'Email OTP signup, wishlist, orders, and server-side store active. Supabase/PostgreSQL migration remains an external next phase.' },
                  { n: '03', title: 'Orders, Lipa Mdogo Mdogo & M-Pesa', status: 'Sandbox ready', desc: 'Checkout, 4/5-month Lipa Mdogo Mdogo quotes/receipts, bank & COD live. Production Safaricom Daraja callback pending Cloud Run deployment.' },
                  { n: '04', title: 'Pro Barcode, Inventory & POS', status: 'Live', desc: 'Multi-format ZXing barcode scanner, stock movements, low-stock alerts, demand tiers & Sales Dashboard counter POS.' },
                  { n: '05', title: 'Delivery management', status: 'Live', desc: '24 zones across 10 Kenyan counties, distance transport fees, rider assignment, GPS tracking & PIN confirmation.' },
                  { n: '06', title: 'Admin KPIs & Sales Reports', status: 'Live', desc: '11-role RBAC, Daily/Weekly/Monthly reports, formula-safe CSV export, 4-user ecosystem view & P&L analytics.' },
                  { n: '07', title: 'Android mobile experience', status: 'PWA + Bottom Nav', desc: 'Persistent mobile bottom nav (Home/Shop/Cart/Orders/Account), manifest & service worker ready. Native Capacitor APK pending build.' },
                  { n: '08', title: 'Testing & Security Hardening', status: 'Verified', desc: 'Automated unit tests, TypeScript check, audit logs, protected admin APIs & production Vite bundle.' },
                ].map((phase) => (
                  <div key={phase.n} className="bg-white border border-[#DDE7E0] rounded-xl p-5">
                    <p className="font-mono text-xs text-[#168447] font-semibold">{phase.n} · {phase.status}</p>
                    <h3 className="mt-1 font-display text-base font-bold text-[#202A24]">{phase.title}</h3>
                    <p className="mt-1.5 text-xs text-[#526158] leading-relaxed">{phase.desc}</p>
                  </div>
                ))}
              </div>
              <div className="bg-white border border-[#DDE7E0] rounded-2xl p-6">
                <KenyaEcosystemShowcase compact />
              </div>
            </div>
          )}
        </div>
      </div>
      {data && (
        <BarcodePhotoCatalogModal
          open={scannerOpen}
          categories={data.categories}
          existingProducts={data.products}
          onClose={() => setScannerOpen(false)}
          onProductAdded={(product, mode) => {
            onNotify(
              mode === 'updated'
                ? `Updated ${product.name} (${product.barcode}) details.`
                : `Added ${product.name} (${product.barcode}) to catalogue.`
            );
            refresh();
            onStorefrontChanged();
          }}
        />
      )}
    </section>
  );
}
