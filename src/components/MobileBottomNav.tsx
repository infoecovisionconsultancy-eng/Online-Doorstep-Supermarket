import { Home, Package, ShoppingCart, Store, User } from 'lucide-react';
import type { AppRoute } from './Header';

interface MobileBottomNavProps {
  route: AppRoute;
  cartCount: number;
  onNavigate: (
    route: AppRoute,
    opts?: { dashboardRole?: 'customer' | 'sales' | 'admin' }
  ) => void;
  onOpenCart: () => void;
}

export function MobileBottomNav({ route, cartCount, onNavigate, onOpenCart }: MobileBottomNavProps) {
  const items: Array<{
    id: 'home' | 'shop' | 'cart' | 'orders' | 'account';
    label: string;
    icon: typeof Home;
    active: boolean;
    onClick: () => void;
  }> = [
    {
      id: 'home',
      label: 'Home',
      icon: Home,
      active: route === 'home',
      onClick: () => onNavigate('home'),
    },
    {
      id: 'shop',
      label: 'Shop',
      icon: Store,
      active: route === 'shop' || route === 'categories' || route === 'hire-purchase',
      onClick: () => onNavigate('shop'),
    },
    {
      id: 'cart',
      label: 'Cart',
      icon: ShoppingCart,
      active: route === 'checkout',
      onClick: onOpenCart,
    },
    {
      id: 'orders',
      label: 'Orders',
      icon: Package,
      active: route === 'orders',
      onClick: () => onNavigate('orders'),
    },
    {
      id: 'account',
      label: 'Account',
      icon: User,
      active: route === 'account' || route === 'dashboards' || route === 'admin',
      onClick: () => onNavigate('dashboards', { dashboardRole: 'customer' }),
    },
  ];

  return (
    <nav
      aria-label="Mobile bottom navigation"
      className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur-md border-t border-[#DDE7E0] shadow-[0_-4px_16px_-8px_rgba(32,42,36,0.12)]"
      style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
    >
      <div className="grid grid-cols-5 h-16 max-w-lg mx-auto">
        {items.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              onClick={item.onClick}
              aria-current={item.active ? 'page' : undefined}
              className={`relative flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold transition-colors cursor-pointer ${
                item.active ? 'text-[#168447]' : 'text-[#526158] hover:text-[#168447]'
              }`}
            >
              {item.active && (
                <span className="absolute top-0 inset-x-4 h-0.5 rounded-b-full bg-[#168447]" aria-hidden="true" />
              )}
              <span className="relative inline-flex">
                <Icon className="w-5 h-5" />
                {item.id === 'cart' && cartCount > 0 && (
                  <span className="absolute -top-1.5 -right-2.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#F3A712] text-[#202A24] text-[10px] font-bold flex items-center justify-center tabular-nums leading-none shadow-xs">
                    {cartCount > 99 ? '99+' : cartCount}
                  </span>
                )}
              </span>
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
