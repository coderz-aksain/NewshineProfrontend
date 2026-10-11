import type { UserRole } from '@/types';

export function canManageCategories(role: UserRole | null | undefined): boolean {
  return role === 'stock_manager' || role === 'super_admin';
}