import { Link, useRouter } from '@/context/RouterContext';
import { useAuth, roleLabel } from '@/context/AuthContext';
import { Home, LogOut } from 'lucide-react';
import { NotificationBell } from '@/components/NotificationBell';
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
  customer: 'bg-blue-600',
  stock_manager: 'bg-amber-600',
  admin: 'bg-green-700',
  super_admin: 'bg-green-800',
  delivery_partner: 'bg-purple-600',
};

export function DashboardShell({ title, role, navItems, activeNav, onNavChange, children }: DashboardShellProps) {
  const { user, logout } = useAuth();
  const { navigate } = useRouter();

  return (
    <div className="min-h-screen bg-[#eaeded]">
      {/* Dashboard top bar */}
      <div className="bg-[#131921] text-white">
        <div className="max-w-7xl mx-auto px-4 flex items-center justify-between h-14">
          <div className="flex items-center gap-3">
            <Link to="/" className="text-lg font-bold">
              <span className="text-white">Shine</span>
              <span className="text-[#febd69]">Pro</span>
            </Link>
            <span className={`text-xs font-medium px-2 py-0.5 rounded ${roleColors[role]}`}>
              {roleLabel(role)}
            </span>
          </div>
          <div className="flex items-center gap-3">
            <Link to="/" className="text-sm hover:text-[#febd69] flex items-center gap-1">
              <Home size={16} /> <span className="hidden sm:inline">Store</span>
            </Link>
            <NotificationBell />
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-full bg-[#febd69] text-gray-900 flex items-center justify-center text-sm font-bold">
                {user?.name?.charAt(0) || 'U'}
              </div>
              <div className="hidden sm:block leading-tight">
                <p className="text-sm font-medium">{user?.name}</p>
                <p className="text-xs text-gray-400">{user?.email}</p>
              </div>
            </div>
            <button onClick={() => { logout(); navigate('/'); }} className="hover:text-[#febd69]" title="Sign Out">
              <LogOut size={18} />
            </button>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 py-4">
        <h1 className="text-2xl font-bold text-gray-900 mb-4">{title}</h1>

        {navItems && navItems.length > 0 && (
          <div className="flex flex-wrap gap-2 mb-4 bg-white rounded-lg p-2">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeNav === item.key;
              return (
                <button
                  key={item.key}
                  onClick={() => onNavChange?.(item.key)}
                  className={`flex items-center gap-2 px-4 py-2 rounded-md text-sm font-medium transition-colors ${isActive ? 'bg-[#fff8e1] text-[#b85e00] border border-[#f08804]' : 'text-gray-600 hover:bg-gray-50'}`}
                >
                  <Icon size={16} />
                  {item.label}
                </button>
              );
            })}
          </div>
        )}

        {children}
      </div>
    </div>
  );
}
