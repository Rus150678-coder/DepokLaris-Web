import { LayoutDashboard, Package, ShoppingBag, Store } from 'lucide-react';
import type { SidebarNavItem } from '../../components/ConsoleLayout';

export const SELLER_NAV_ITEMS: SidebarNavItem[] = [
  { to: '/seller', label: 'Ringkasan', icon: LayoutDashboard, end: true },
  { to: '/seller/toko', label: 'Toko Saya', icon: Store },
  { to: '/seller/produk', label: 'Produk Saya', icon: Package },
  { to: '/seller/pesanan', label: 'Pesanan Masuk', icon: ShoppingBag },
];
