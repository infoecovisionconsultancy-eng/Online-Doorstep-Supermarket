import { Briefcase, ShieldCheck, UserCheck } from 'lucide-react';
import type { CustomerProfile, DeliveryZone, Order, PublicProduct } from '../shared/types';
import { CustomerDashboardView } from './CustomerDashboardView';
import { SalesDashboardView } from './SalesDashboardView';
import { AdminPortalView } from './AdminPortalView';

export type DashboardRole = 'customer' | 'sales' | 'admin';

interface DashboardsHubViewProps {
  activeRole: DashboardRole;
  onSelectRole: (role: DashboardRole) => void;
  customer: CustomerProfile | null;
  products: PublicProduct[];
  zones: DeliveryZone[];
  wishlistIds: string[];
  onCustomerAuthSuccess: (customer: CustomerProfile, token: string) => void;
  onLogout: () => void;
  onAddCart: (product: PublicProduct) => void;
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
  zones,
  wishlistIds,
  onCustomerAuthSuccess,
  onLogout,
  onAddCart,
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
  }> = [
    {
      id: 'customer',
      label: 'Customer Dashboard',
      desc: 'Orders, live tracking, wishlist & rewards',
      icon: UserCheck,
      activeClass: 'bg-gradient-to-r from-[#047857] to-[#0F766E] text-white shadow-sm',
      activeIconWell: 'bg-white/20',
      activeIconColor: 'text-[#FEF08A]',
      idleHover: 'hover:bg-[#ECFDF5] border-transparent hover:border-[#A7F3D0]',
      idleIconWell: 'bg-[#ECFDF5]',
      idleIconColor: 'text-[#047857]',
    },
    {
      id: 'sales',
      label: 'Sales Person Dashboard',
      desc: 'Counter POS, prep queue & read-only stock lookup',
      icon: Briefcase,
      activeClass: 'bg-gradient-to-r from-[#1D4ED8] to-[#0284C7] text-white shadow-sm',
      activeIconWell: 'bg-white/20',
      activeIconColor: 'text-[#FDE68A]',
      idleHover: 'hover:bg-[#EFF6FF] border-transparent hover:border-[#BFDBFE]',
      idleIconWell: 'bg-[#EFF6FF]',
      idleIconColor: 'text-[#1D4ED8]',
    },
    {
      id: 'admin',
      label: 'Admin Dashboard',
      desc: 'Add/delete items & prices, finance, riders & analytics',
      icon: ShieldCheck,
      activeClass: 'bg-gradient-to-r from-[#14452F] to-[#1E3A8A] text-white shadow-sm',
      activeIconWell: 'bg-white/20',
      activeIconColor: 'text-[#FBBF24]',
      idleHover: 'hover:bg-[#F5F3FF] border-transparent hover:border-[#DDD6FE]',
      idleIconWell: 'bg-[#EEF2FF]',
      idleIconColor: 'text-[#4338CA]',
    },
  ];

  return (
    <section className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
      {/* Colour-coded Role Switcher */}
      <div className="bg-white border border-slate-200 rounded-2xl p-2 grid grid-cols-1 sm:grid-cols-3 gap-2 shadow-xs">
        {ROLE_TABS.map((role) => {
          const Icon = role.icon;
          const active = activeRole === role.id;
          return (
            <button
              key={role.id}
              type="button"
              onClick={() => onSelectRole(role.id)}
              className={`text-left px-3.5 py-3 rounded-xl border transition-all flex items-center gap-3 cursor-pointer ${
                active ? `${role.activeClass} border-transparent` : `bg-white text-[#17201B] ${role.idleHover}`
              }`}
            >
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
