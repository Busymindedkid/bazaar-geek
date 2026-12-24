import { useState } from 'react';
import { AmbientBackground } from './components/AmbientBackground';
import { AppHeader } from './components/AppHeader';
import { ProductModal } from './components/ProductModal';
import { QuickSaleModal } from './components/QuickSaleModal';
import { ToastContainer } from './components/ToastContainer';
import { useBazaarStore, type ProductInput } from './hooks/useBazaarStore';
import { AiPricingPage } from './pages/AiPricingPage';
import { CustomersPage } from './pages/CustomersPage';
import { HomePage } from './pages/HomePage';
import { LoginPage } from './pages/LoginPage';
import { PricingSettingsPage } from './pages/PricingSettingsPage';
import { ProductsPage } from './pages/ProductsPage';
import { SalesHistoryPage } from './pages/SalesHistoryPage';
import type { PageId, Product } from './types';

export function App() {
  const store = useBazaarStore();
  const [activePage, setActivePage] = useState<PageId>('home');

  const [productModalOpen, setProductModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [saleModalOpen, setSaleModalOpen] = useState(false);
  const [saleProductId, setSaleProductId] = useState<string | null>(null);
  const [pricingProductId, setPricingProductId] = useState<string | null>(null);

  if (store.authChecking) {
    return (
      <AmbientBackground>
        <div className="flex min-h-screen items-center justify-center text-sm font-medium text-slate-600">
          در حال بررسی وضعیت ورود...
        </div>
      </AmbientBackground>
    );
  }

  if (!store.user) {
    return (
      <>
        <LoginPage onLoginSuccess={(u) => store.setUser(u)} />
        <ToastContainer toasts={store.toasts} onDismiss={store.dismissToast} />
      </>
    );
  }

  const canCreate = store.hasPermission('create');
  const canDelete = store.hasPermission('delete');
  const isAdmin = store.hasPermission('admin');

  const openAddProduct = () => {
    setEditingProduct(null);
    setProductModalOpen(true);
  };

  const openEditProduct = (product: Product) => {
    setEditingProduct(product);
    setProductModalOpen(true);
  };

  const handleSaveProduct = async (data: ProductInput, editingId?: string) => {
    if (editingId) {
      await store.updateProduct(editingId, data);
    } else {
      await store.addProduct(data);
    }
  };

  const openPricingForProduct = (productId: string) => {
    setPricingProductId(productId);
    setActivePage('ai-pricing');
  };

  const openSaleForProduct = (productId?: string) => {
    setSaleProductId(productId ?? null);
    setSaleModalOpen(true);
  };

  return (
    <AmbientBackground>
      <AppHeader
        user={store.user}
        activePage={activePage}
        onNavigate={setActivePage}
        onLogout={store.logout}
        totalProducts={store.stats.totalProducts}
        totalSales={store.stats.totalSales}
      />

      {activePage === 'home' && (
        <HomePage
          products={store.products}
          onNavigate={setActivePage}
          onAddProduct={openAddProduct}
          onEditProduct={openEditProduct}
          onOpenPricing={openPricingForProduct}
          onOpenSale={openSaleForProduct}
        />
      )}

      {activePage === 'products' && (
        <ProductsPage
          products={store.products}
          canCreate={canCreate}
          canDelete={canDelete}
          onAddProduct={openAddProduct}
          onEditProduct={openEditProduct}
          onDeleteProduct={store.deleteProduct}
          onAdjustStock={store.adjustStock}
          onOpenPricing={openPricingForProduct}
          onOpenSale={openSaleForProduct}
          onRefresh={store.refreshAllData}
          onNotify={store.notify}
        />
      )}

      {activePage === 'ai-pricing' && (
        <AiPricingPage
          products={store.products}
          pricingSettings={store.pricingSettings}
          selectedProductId={pricingProductId}
          canApply={canCreate}
          onSelectProduct={setPricingProductId}
          onApplySellingPrice={store.applyProductSellingPrice}
          onOpenSettings={() => setActivePage('settings')}
        />
      )}

      {activePage === 'customers' && (
        <CustomersPage
          customers={store.customers}
          canCreate={canCreate}
          onAddCustomer={store.addCustomer}
        />
      )}

      {activePage === 'sales' && (
        <SalesHistoryPage
          sales={store.sales}
          onOpenNewSale={() => openSaleForProduct()}
        />
      )}

      {activePage === 'settings' && (
        <PricingSettingsPage
          settings={store.pricingSettings}
          sampleProduct={
            store.products.find((p) => p.id === pricingProductId) ??
            store.products[0] ??
            null
          }
          isAdmin={isAdmin}
          onSave={store.updatePricingSettings}
          onOpenAiPricing={() => setActivePage('ai-pricing')}
          onNotify={store.notify}
        />
      )}

      <ProductModal
        open={productModalOpen}
        editingProduct={editingProduct}
        onClose={() => setProductModalOpen(false)}
        onSave={handleSaveProduct}
      />

      <QuickSaleModal
        open={saleModalOpen}
        products={store.products}
        customers={store.customers}
        initialProductId={saleProductId}
        onClose={() => setSaleModalOpen(false)}
        onConfirmSale={store.recordSale}
      />

      <ToastContainer toasts={store.toasts} onDismiss={store.dismissToast} />
    </AmbientBackground>
  );
}

export default App;
