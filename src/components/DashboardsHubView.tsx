import { Briefcase, Flame, ShieldCheck, UserCheck } from 'lucide-react';
import type { Category, CustomerProfile, DeliveryZone, Order, PublicProduct } from '../shared/types';
import { CustomerDashboardView } from './CustomerDashboardView';
import { SalesDashboardView } from './SalesDashboardView';
import { AdminPortalView } from './AdminPortalView';
import { KenyaTrending2027Board } from './KenyaTrending2027Board';

export type DashboardRole = 'trending' | 'customer' | 'sales' | 'admin';

interface DashboardsHubViewProps {
  activeRole: DashboardRole;
  onSelectRole: (role: DashboardRole) => void;
  customer: CustomerProfile | null;
  products: PublicProduct[];
  categories: Category[];
  zones: DeliveryZone[];
  wishlistIds: string[];
  onCustomerAuthSuccess: (customer: CustomerProfile, token: string) => void;
  onLogout: () => void;
  onAddCart: (product: PublicProduct) => void;
  onOpenDetail?: (product: PublicProduct) => void;
  onOpenCategory?: (categoryId: string) => void;
  onReorder: (order: Order) => void;
  onToggleWishlist: (productId: string) => void;
  onGoShop: () => void;
  onTrackOrder: (orderNumber: string) => void;
  onStorefrontChanged: () => void;
  onNotify: (msg: string) => void;
}

export function DashboardsHubView({
  activeRole,
  onSelectRole,
  customer,
  products,
  categories,
  zones,
  wishlistIds,
  onCustomerAuthSuccess,
  onLogout,
  onAddCart,
  onOpenDetail,
  onOpenCategory,
  onReorder,
  onToggleWishlist,
  onGoShop,
  onTrackOrder,
  onStorefrontChanged,
  onNotify,
}: DashboardsHubViewProps) {
  const ROLE_TABS: Array<{
    id: DashboardRole;
    label: string;
    desc: string;
    icon: typeof UserCheck;
    activeClass: string;
    activeIconWell: string;
    activeIconColor: string;
    idleHover: string;
    idleIconWell: string;
    idleIconColor: string;
    topBar: string;
  }> = [
    {
      id: 'trending',
      label: 'Kenya 2027 Trending',
      desc: 'Live trends, charts & Jan 2027 items',
      icon: Flame,
      activeClass: 'bg-gradient-to-r from-[#D97706] via-[#EA580C] to-[#DB2777] text-white shadow-sm',
      activeIconWell: 'bg-white/20',
      activeIconColor: 'text-[#FEF08A]',
      idleHover: 'hover:bg-[#FFFBEB] border-slate-200/70 hover:border-[#F59E0B]',
      idleIconWell: 'bg-[#FEF3C7]',
      idleIconColor: 'text-[#D97706]',
      topBar: 'bg-[#F59E0B]',
    },
    {
      id: 'customer',
      label: 'Customer Dashboard',
      desc: 'Orders, live tracking & rewards',
      icon: UserCheck,
      activeClass: 'bg-gradient-to-r from-[#047857] to-[#0D9488] text-white shadow-sm',
      activeIconWell: 'bg-white/20',
      activeIconColor: 'text-[#A7F3D0]',
      idleHover: 'hover:bg-[#ECFDF5] border-slate-200/70 hover:border-[#10B981]',
      idleIconWell: 'bg-[#D1FAE5]',
      idleIconColor: 'text-[#059669]',
      topBar: 'bg-[#059669]',
    },
    {
      id: 'sales',
      label: 'Sales Dashboard',
      desc: 'Counter POS, prep & stock lookup',
      icon: Briefcase,
      activeClass: 'bg-gradient-to-r from-[#1D4ED8] to-[#0284C7] text-white shadow-sm',
      activeIconWell: 'bg-white/20',
      activeIconColor: 'text-[#BAE6FD]',
      idleHover: 'hover:bg-[#EFF6FF] border-slate-200/70 hover:border-[#3B82F6]',
      idleIconWell: 'bg-[#DBEAFE]',
      idleIconColor: 'text-[#2563EB]',
      topBar: 'bg-[#2563EB]',
    },
    {
      id: 'admin',
      label: 'Admin Dashboard',
      desc: 'Pricing, profit, riders & analytics',
      icon: ShieldCheck,
      activeClass: 'bg-gradient-to-r from-[#1E293B] to-[#0F3D2E] text-white shadow-sm',
      activeIconWell: 'bg-[#F59E0B]/25',
      activeIconColor: 'text-[#FDE047]',
      idleHover: 'hover:bg-[#F5F3FF] border-slate-200/70 hover:border-[#7C3AED]',
      idleIconWell: 'bg-[#EDE9FE]',
      idleIconColor: 'text-[#7C3AED]',
      topBar: 'bg-[#7C3AED]',
    },
  ];

  return (
    <section className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
      {/* Colour-coded Workspace Switcher */}
      <div className="bg-white border border-slate-200 rounded-2xl p-2 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 shadow-xs">
        {ROLE_TABS.map((role) => {
          const Icon = role.icon;
          const active = activeRole === role.id;
          return (
            <button
              key={role.id}
              type="button"
              onClick={() => onSelectRole(role.id)}
              aria-pressed={active}
              className={`relative overflow-hidden text-left px-3.5 py-3 rounded-xl border transition-all flex items-center gap-3 cursor-pointer ${
                active ? `${role.activeClass} border-transparent` : `bg-white text-[#0F172A] ${role.idleHover}`
              }`}
            >
              {!active && <span className={`absolute top-0 left-0 right-0 h-0.5 ${role.topBar}`} />}
              <div
                className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 transition-colors ${
                  active ? role.activeIconWell : role.idleIconWell
                }`}
              >
                <Icon className={`w-5 h-5 ${active ? role.activeIconColor : role.idleIconColor}`} />
              </div>
              <div className="min-w-0">
                <p className="font-display text-sm font-bold truncate">{role.label}</p>
                <p className={`text-xs truncate ${active ? 'text-white/85' : 'text-[#475569]'}`}>
                  {role.desc}
                </p>
              </div>
            </button>
          );
        })}
      </div>

      {/* Render selected dashboard */}
      {activeRole === 'trending' && (
        <KenyaTrending2027Board
          products={products}
          categories={categories}
          onAddCart={onAddCart}
          onOpenDetail={onOpenDetail}
          onOpenCategory={onOpenCategory}
          onGoShop={onGoShop}
        />
      )}

      {activeRole === 'customer' && (
        <CustomerDashboardView
          customer={customer}
          products={products}
          zones={zones}
          wishlistIds={wishlistIds}
          onAuthSuccess={onCustomerAuthSuccess}
          onLogout={onLogout}
          onAddCart={onAddCart}
          onReorder={onReorder}
          onToggleWishlist={onToggleWishlist}
          onGoShop={onGoShop}
          onTrackOrder={onTrackOrder}
          onNotify={onNotify}
        />
      )}

      {activeRole === 'sales' && (
        <SalesDashboardView
          onStorefrontChanged={onStorefrontChanged}
          onNotify={onNotify}
        />
      )}

      {activeRole === 'admin' && (
        <AdminPortalView
          onStorefrontChanged={onStorefrontChanged}
          onNotify={onNotify}
        />
      )}
    </section>
  );
}
