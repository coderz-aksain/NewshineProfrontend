import { Link } from '@/context/RouterContext';
import { useAuth } from '@/context/AuthContext';
import { DashboardShell } from '@/components/DashboardShell';
import { CategoryManagement } from '@/pages/category-management/CategoryManagement';
import { canManageCategories } from '@/pages/category-management/categoryPermissions';

export function CategoryManagementPage() {
  const { user } = useAuth();
  if (!user || !canManageCategories(user.role)) {
    return (
      <DashboardShell title="Access Denied" role={user?.role || 'customer'}>
        <p className="max-w-prose break-words text-gray-600">Category management is available to stock managers and super admins.</p>
        <Link to="/login" className="mt-2 inline-block text-blue-600 hover:underline">Sign in</Link>
      </DashboardShell>
    );
  }

  return (
    <DashboardShell title="Category Management" role={user.role}>
      <CategoryManagement />
    </DashboardShell>
  );
}
