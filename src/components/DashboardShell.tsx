import { Link, useRouter } from '@/context/RouterContext';
import { useAuth, roleLabel } from '@/context/AuthContext';
import { Home, LogOut } from 'lucide-react';
import { NotificationBell } from '@/components/NotificationBell';
import { BrandLogo } from '@/components/BrandLogo';
import type { UserRole } from '@/types';
import type { ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';

interface NavItem {
  key: string;
  label: string;
  icon: LucideIcon;
}

interface DashboardShellProps {
  title: string;
  role: UserRole;
  navItems?: NavItem[];
  activeNav?: string;
  onNavChange?: (key: string) => void;
  children: ReactNode;
}

const roleColors: Record<UserRole, string> = {
  customer: 'bg-[#d7f5f2] text-[#286b68]',
  stock_manager: 'bg-[#d7f5f2] text-[#286b68]',
  admin: 'bg-[#d7f5f2] text-[#286b68]',
  super_admin: 'bg-[#d7f5f2] text-[#286b68]',
  delivery_partner: 'bg-[#d7f5f2] text-[#286b68]',
};

export function DashboardShell({ title, role, navItems, activeNav, onNavChange, children }: DashboardShellProps) {
  const { user, logout } = useAuth();
  const { navigate } = useRouter();

  return (
    <div className="min-h-screen bg-[#edf4f4]">
      {/* Dashboard top bar */}
      <div className="bg-[#c3d5da] text-gray-900">
        <div className="mx-auto flex min-h-14 max-w-7xl flex-wrap items-center justify-between gap-x-3 gap-y-2 px-3 py-2 sm:px-4">
          <div className="flex min-w-0 items-center gap-2 sm:gap-3">
            <Link to="/" aria-label="New Shine Pro home" className="shrink-0">
              <BrandLogo className="h-10 w-10" />
            </Link>
            <span className={`text-xs font-medium px-2 py-0.5 rounded ${roleColors[role]}`}>
              {roleLabel(role)}
            </span>
          </div>
          <div className="flex items-center gap-2 sm:gap-3">
            <Link to="/" className="text-sm hover:text-[#286b68] flex items-center gap-1">
              <Home size={16} /> <span className="hidden sm:inline">Store</span>
            </Link>
            <NotificationBell tone="light" />
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-full bg-[#9de8e1] text-gray-900 flex items-center justify-center text-sm font-bold">
                {user?.name?.charAt(0) || 'U'}
              </div>
              <div className="hidden sm:block leading-tight">
                <p className="text-sm font-medium">{user?.name}</p>
                <p className="text-xs text-gray-400">{user?.email}</p>
              </div>
            </div>
            <button onClick={() => { logout(); navigate('/'); }} className="rounded p-2 hover:text-[#286b68] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#36a9a1]" title="Sign Out" aria-label="Sign Out">
              <LogOut size={18} />
            </button>
          </div>
        </div>
      </div>

      <div className="mx-auto min-w-0 max-w-7xl px-3 py-4 sm:px-4">
        <h1 className="mb-4 break-words text-xl font-bold text-gray-900 sm:text-2xl">{title}</h1>

        {navItems && navItems.length > 0 && (
          <div className="mb-4 flex gap-2 overflow-x-auto rounded-lg bg-white p-2">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeNav === item.key;
              return (
                <button
                  key={item.key}
                  onClick={() => onNavChange?.(item.key)}
                  className={`flex shrink-0 items-center gap-2 rounded-md px-3 py-2 text-sm font-medium transition-colors sm:px-4 ${isActive ? 'bg-[#d7f5f2] text-[#286b68] border border-[#36a9a1]' : 'text-gray-600 hover:bg-gray-50'}`}
                >
                  <Icon size={16} />
                  {item.label}
                </button>
              );
            })}
          </div>
        )}

        <div className="min-w-0">{children}</div>
      </div>
    </div>
  );
}
