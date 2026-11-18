import { useState } from 'react';
import { AuthProvider } from '@/context/AuthContext';
import { CartProvider } from '@/context/CartContext';
import { StoreProvider } from '@/context/StoreContext';
import { NotificationProvider } from '@/context/NotificationContext';
import { SocketProvider } from '@/context/SocketContext';
import { RouterProvider, useRouter } from '@/context/RouterContext';
import { Header } from '@/components/Header';
import { Footer } from '@/components/Footer';
import { DeveloperDrawer } from '@/components/DeveloperDrawer';
import { ProductAssistant } from '@/components/ProductAssistant';
import { HomePage } from '@/pages/customer/HomePage';
import { ProductDetailPage } from '@/pages/customer/ProductDetailPage';
import { SearchPage } from '@/pages/customer/SearchPage';
import { CartPage } from '@/pages/customer/CartPage';
import { CheckoutPage } from '@/pages/customer/CheckoutPage';
import { OrdersPage } from '@/pages/customer/OrdersPage';
import { AccountPage } from '@/pages/customer/AccountPage';
import { InformationPage } from '@/pages/customer/InformationPage';
import { LoginPage } from '@/pages/auth/LoginPage';
import { StockManagerDashboard } from '@/pages/stock-manager/StockManagerDashboard';
import { AdminDashboard } from '@/pages/admin/AdminDashboard';
import { DeliveryPartnerDashboard } from '@/pages/delivery-partner/DeliveryPartnerDashboard';
import { CategoryManagementPage } from '@/pages/category-management/CategoryManagementPage';
import { useAuth } from '@/context/AuthContext';
import { useStore } from '@/context/StoreContext';
import { BrandLogo } from '@/components/BrandLogo';

function BrandIntro() {
  const [visible, setVisible] = useState(true);

  if (!visible) return null;

  return (
    <div
      className="brand-intro-overlay fixed inset-0 z-[200] flex flex-col items-center justify-center bg-[#c3d5da]"
      onAnimationEnd={(event) => {
        if (event.target === event.currentTarget) setVisible(false);
      }}
      role="status"
      aria-label="Loading New Shine Pro"
    >
      <BrandLogo className="brand-intro-logo h-32 w-32 sm:h-40 sm:w-40" />
      <span className="sr-only">Loading New Shine Pro</span>
    </div>
  );
}

function AppRoutes() {
  const { route } = useRouter();
  const path = route.path;

  // Login page — no header/footer
  if (path === '/login') {
    return <LoginPage />;
  }

  // Dashboard pages — standalone (no store header/footer)
  if (path === '/stock_manager') {
    return <StockManagerDashboard />;
  }
  if (path === '/admin' || path === '/super_admin') {
    return <AdminDashboard />;
  }
  if (path === '/delivery_partner') {
    return <DeliveryPartnerDashboard />;
  }
  if (path === '/categories') {
    return <CategoryManagementPage />;
  }

  // Customer-facing pages — with header & footer
  let content;
  if (path === '/' || path === '') {
    content = <HomePage />;
  } else if (path.startsWith('/product/')) {
    const productId = path.replace('/product/', '');
    content = <ProductDetailPage productId={productId} />;
  } else if (path === '/search') {
    content = <SearchPage initialQuery={route.params.q} initialCategory={route.params.category} />;
  } else if (path === '/cart') {
    content = <CartPage />;
  } else if (path === '/checkout') {
    content = <CheckoutPage />;
  } else if (path === '/orders') {
    content = <OrdersPage />;
  } else if (path === '/account') {
    content = <AccountPage />;
  } else if (
    [
      '/about',
      '/careers',
      '/press',
      '/blog',
      '/help',
      '/shipping',
      '/returns',
      '/contact',
      '/terms',
      '/privacy',
    ].includes(path)
  ) {
    content = <InformationPage path={path} />;
  } else {
    content = (
      <div className="bg-[#edf4f4] min-h-screen flex items-center justify-center">
        <div className="text-center">
          <h1 className="text-3xl font-bold text-gray-800">404</h1>
          <p className="text-gray-500 mt-2">Page not found</p>
          <a href="#/" className="text-blue-600 hover:underline mt-4 inline-block">← Back to home</a>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col">
      <Header />
      <main className="flex-1">{content}</main>
      <ProductAssistant />
      <Footer />
    </div>
  );
}

function ApiStatusNotice() {
  const { error: authError, clearError } = useAuth();
  const { error: storeError, clearError: clearStoreError, refresh } = useStore();
  const message = storeError || authError;
  if (!message) return null;

  return (
    <div role="alert" className="fixed top-3 left-1/2 -translate-x-1/2 z-[100] w-[min(92vw,48rem)] rounded-md border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-800 shadow-lg">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span>{message}</span>
        <div className="flex items-center gap-3 shrink-0">
          {storeError && <button onClick={() => { clearStoreError(); refresh(); }} className="font-semibold underline">Retry</button>}
          <button onClick={() => { clearStoreError(); clearError(); }} aria-label="Dismiss API error" className="font-semibold">Dismiss</button>
        </div>
      </div>
    </div>
  );
}

function App() {
  return (
    <AuthProvider>
      <SocketProvider>
        <NotificationProvider>
          <StoreProvider>
            <CartProvider>
              <RouterProvider>
                <ApiStatusNotice />
                <AppRoutes />
                <DeveloperDrawer />
                <BrandIntro />
              </RouterProvider>
            </CartProvider>
          </StoreProvider>
        </NotificationProvider>
      </SocketProvider>
    </AuthProvider>
  );
}

export default App;
