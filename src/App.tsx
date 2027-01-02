import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ProtectedRoute } from './components/ProtectedRoute';
import { AuthProvider } from './contexts/AuthContext';
import { CartProvider } from './contexts/CartContext';
import { SellerAlertsProvider } from './contexts/SellerAlertsContext';
import { ToastProvider } from './contexts/ToastContext';
import { CartPage } from './pages/CartPage';
import { CheckoutSuccessPage } from './pages/CheckoutSuccessPage';
import { ForgotPasswordPage } from './pages/ForgotPasswordPage';
import { LoginPage } from './pages/LoginPage';
import { MyOrdersPage } from './pages/MyOrdersPage';
import { ProductDetailPage } from './pages/ProductDetailPage';
import { QrConfirmPage } from './pages/QrConfirmPage';
import { RegisterPage } from './pages/RegisterPage';
import { ResetPasswordPage } from './pages/ResetPasswordPage';
import { SellerRegisterPage } from './pages/SellerRegisterPage';
import { ShopPage } from './pages/ShopPage';
import { AdminCommissionsPage } from './pages/admin/AdminCommissionsPage';
import { AdminDashboard } from './pages/admin/AdminDashboard';
import { AdminOrdersPage } from './pages/admin/AdminOrdersPage';
import { AdminProductsPage } from './pages/admin/AdminProductsPage';
import { AdminStoresPage } from './pages/admin/AdminStoresPage';
import { AdminUsersPage } from './pages/admin/AdminUsersPage';
import { SellerDashboard } from './pages/seller/SellerDashboard';
import { SellerOrdersPage } from './pages/seller/SellerOrdersPage';
import { SellerProductsPage } from './pages/seller/SellerProductsPage';
import { SellerStorePage } from './pages/seller/SellerStorePage';

export default function App() {
  return (
    <ToastProvider>
      <AuthProvider>
        <SellerAlertsProvider>
          <CartProvider>
            <BrowserRouter>
            <Routes>
              {/* Auth */}
              <Route path="/login" element={<LoginPage />} />
              <Route path="/daftar" element={<RegisterPage />} />
              <Route path="/daftar-seller" element={<SellerRegisterPage />} />
              <Route path="/lupa-password" element={<ForgotPasswordPage />} />
              <Route path="/reset-password" element={<ResetPasswordPage />} />
              <Route path="/qr-konfirmasi" element={<QrConfirmPage />} />

              {/* Buyer Shop — accessible for all (including penjual & admin) */}
              <Route path="/" element={<ShopPage />} />
              <Route path="/produk/:id" element={<ProductDetailPage />} />
              <Route path="/keranjang" element={<CartPage />} />
              <Route
                path="/checkout-sukses"
                element={
                  <ProtectedRoute>
                    <CheckoutSuccessPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/pesanan"
                element={
                  <ProtectedRoute>
                    <MyOrdersPage />
                  </ProtectedRoute>
                }
              />

              {/* Seller Console — allowed for role 'penjual' OR store owner */}
              <Route
                path="/seller"
                element={
                  <ProtectedRoute allowedRoles={['penjual']} allowStoreOwner>
                    <SellerDashboard />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/seller/toko"
                element={
                  <ProtectedRoute allowedRoles={['penjual']} allowStoreOwner>
                    <SellerStorePage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/seller/produk"
                element={
                  <ProtectedRoute allowedRoles={['penjual']} allowStoreOwner>
                    <SellerProductsPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/seller/pesanan"
                element={
                  <ProtectedRoute allowedRoles={['penjual']} allowStoreOwner>
                    <SellerOrdersPage />
                  </ProtectedRoute>
                }
              />

              {/* Admin Console — strictly role 'admin' */}
              <Route
                path="/admin"
                element={
                  <ProtectedRoute allowedRoles={['admin']}>
                    <AdminDashboard />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin/pengguna"
                element={
                  <ProtectedRoute allowedRoles={['admin']}>
                    <AdminUsersPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin/toko"
                element={
                  <ProtectedRoute allowedRoles={['admin']}>
                    <AdminStoresPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin/produk"
                element={
                  <ProtectedRoute allowedRoles={['admin']}>
                    <AdminProductsPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin/pesanan"
                element={
                  <ProtectedRoute allowedRoles={['admin']}>
                    <AdminOrdersPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin/komisi"
                element={
                  <ProtectedRoute allowedRoles={['admin']}>
                    <AdminCommissionsPage />
                  </ProtectedRoute>
                }
              />

              {/* Fallback */}
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
            </BrowserRouter>
          </CartProvider>
        </SellerAlertsProvider>
      </AuthProvider>
    </ToastProvider>
  );
}
