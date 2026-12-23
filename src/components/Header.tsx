import { useState } from 'react';
import { Menu, ShoppingBag, X } from 'lucide-react';

export type AppRoute =
  | 'home'
  | 'shop'
  | 'categories'
  | 'digests'
  | 'orders'
  | 'account'
  | 'support'
  | 'checkout'
  | 'dashboards'
  | 'admin'
  | 'hire-purchase'
  | 'policy';

interface HeaderProps {
  route: AppRoute;
  cartCount: number;
  onNavigate: (
    route: AppRoute,
    opts?: { category?: string; audience?: string; tier?: string; query?: string; policyTab?: string; dashboardRole?: 'customer' | 'sales' | 'admin' }
  ) => void;
  onOpenCart: () => void;
}

const NAV_ITEMS: Array<{ route: AppRoute; label: string }> = [
  { route: 'shop', label: 'Shop' },
  { route: 'categories', label: 'Categories' },
  { route: 'hire-purchase', label: 'Lipa Mdogo Mdogo' },
  { route: 'digests', label: 'Digests' },
  { route: 'orders', label: 'Orders' },
  { route: 'dashboards', label: 'Dashboards' },
];

export function Header({ route, cartCount, onNavigate, onOpenCart }: HeaderProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleNav = (target: AppRoute) => {
    setMobileOpen(false);
    onNavigate(target);
  };

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-[#DDE7E0]">
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-6">
        {/* Zone 1: Logo + single-line brand wordmark */}
        <button
          type="button"
          onClick={() => handleNav('home')}
          className="inline-flex items-center gap-2.5 font-display text-lg font-bold tracking-tight text-[#168447] whitespace-nowrap shrink-0 cursor-pointer"
        >
          <img
            src="/assets/brand/doorstep-trolley-logo.png"
            alt="Online Doorstep Supermarket logo"
            className="w-10 h-10 rounded-full object-contain bg-white p-0.5 border border-[#DDE7E0] shrink-0"
          />
          <span>Online Doorstep</span>
        </button>

        {/* Zone 2: Concise single-line nav links */}
        <nav aria-label="Primary navigation" className="hidden md:flex items-center gap-6">
          {NAV_ITEMS.map((item) => {
            const active =
              route === item.route ||
              (item.route === 'orders' && route === 'account') ||
              (item.route === 'dashboards' && route === 'admin');
            return (
              <button
                key={item.route}
                type="button"
                onClick={() => handleNav(item.route)}
                className={`text-sm font-medium whitespace-nowrap shrink-0 pb-0.5 transition-colors cursor-pointer ${
                  active
                    ? 'text-[#168447] border-b-2 border-[#168447]'
                    : 'text-[#526158] hover:text-[#168447] border-b-2 border-transparent'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: 1 primary action */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onOpenCart}
            aria-label={`Open shopping cart with ${cartCount} items`}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#168447] text-white text-sm font-semibold hover:bg-[#116A39] transition-colors whitespace-nowrap shrink-0 cursor-pointer min-h-[40px] shadow-xs"
          >
            <ShoppingBag className="w-4 h-4 text-[#FDE08D]" />
            <span className="tabular-nums">Cart ({cartCount})</span>
          </button>
          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            className="md:hidden inline-flex items-center justify-center w-10 h-10 rounded-lg border border-[#E0E7E2] text-[#17201B] cursor-pointer"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <nav aria-label="Mobile navigation" className="md:hidden border-t border-[#E0E7E2] bg-white px-4 py-3 space-y-1">
          {NAV_ITEMS.map((item) => (
            <button
              key={item.route}
              type="button"
              onClick={() => handleNav(item.route)}
              className={`block w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium cursor-pointer ${
                route === item.route ? 'bg-[#F2F7F4] text-[#14452F]' : 'text-[#17201B]'
              }`}
            >
              {item.label}
            </button>
          ))}
          <button
            type="button"
            onClick={() => handleNav('account')}
            className="block w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium text-[#55635B] cursor-pointer"
          >
            Account & Wishlist
          </button>
          <button
            type="button"
            onClick={() => handleNav('support')}
            className="block w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium text-[#55635B] cursor-pointer"
          >
            Customer Support
          </button>
        </nav>
      )}
    </header>
  );
}
