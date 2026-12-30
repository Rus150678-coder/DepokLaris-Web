import { LayoutDashboard, Package, Percent, ShoppingBag, Store, Users } from 'lucide-react';
import type { SidebarNavItem } from '../../components/ConsoleLayout';

export const ADMIN_NAV_ITEMS: SidebarNavItem[] = [
  { to: '/admin', label: 'Ringkasan', icon: LayoutDashboard, end: true },
  { to: '/admin/pengguna', label: 'Pengguna', icon: Users },
  { to: '/admin/toko', label: 'Toko', icon: Store },
  { to: '/admin/produk', label: 'Produk', icon: Package },
  { to: '/admin/pesanan', label: 'Pesanan', icon: ShoppingBag },
  { to: '/admin/komisi', label: 'Komisi', icon: Percent },
];
