import { useCallback, useEffect, useMemo, useState } from 'react';
import { api, ApiError, getStoredToken, setUnauthorizedHandler } from '../services/api';
import type {
  AuthUser,
  CustomerSummary,
  Permission,
  PricingSettings,
  Product,
  SaleRecord,
  ToastMessage,
} from '../types';
import { generateId } from '../utils/formatters';

export interface ProductInput {
  name: string;
  persianName: string;
  brand: string;
  model: string;
  category: string;
  sku: string;
  specifications: string;
  purchasePrice: number;
  sellingPrice: number;
  stock: number;
  lowStockThreshold: number;
}

export interface NewSaleInput {
  customerId: string;
  productId: string;
  quantity: number;
  unitSalePrice: number;
  note?: string;
}

export interface NewCustomerInput {
  name: string;
  phone: string;
  note?: string;
}

const FALLBACK_PRICING_SETTINGS: PricingSettings = {
  mode: 'manual',
  fixedMarkupPercent: 20,
  marketStrategy: 'average',
  marketAdjustmentPercent: 0,
  combinedMarkupWeight: 50,
  minMarginPercent: 10,
  roundingStep: 10000,
};

export function useBazaarStore() {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [authChecking, setAuthChecking] = useState(true);
  const [dataLoading, setDataLoading] = useState(false);

  const [products, setProducts] = useState<Product[]>([]);
  const [customers, setCustomers] = useState<CustomerSummary[]>([]);
  const [sales, setSales] = useState<SaleRecord[]>([]);
  const [pricingSettings, setPricingSettings] = useState<PricingSettings>(FALLBACK_PRICING_SETTINGS);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const notify = useCallback(
    (type: ToastMessage['type'], title: string, description?: string) => {
      const id = generateId('toast');
      setToasts((prev) => [...prev.slice(-3), { id, type, title, description }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((item) => item.id !== id));
      }, 3800);
    },
    []
  );

  const hasPermission = useCallback(
    (perm: Permission): boolean => {
      if (!user) return false;
      if (user.permissions.includes('admin')) return true;
      if (perm === 'view') {
        return (
          user.permissions.includes('view') ||
          user.permissions.includes('create') ||
          user.permissions.includes('delete')
        );
      }
      return user.permissions.includes(perm);
    },
    [user]
  );

  const logout = useCallback(() => {
    api.auth.logout();
    setUser(null);
    setProducts([]);
    setCustomers([]);
    setSales([]);
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(() => {
      setUser(null);
      notify('info', 'نشست شما منقضی شد', 'لطفاً دوباره وارد حساب کاربری شوید.');
    });
    return () => setUnauthorizedHandler(null);
  }, [notify]);

  const refreshAllData = useCallback(async () => {
    setDataLoading(true);
    try {
      const [prods, custs, saleList, rules] = await Promise.all([
        api.products.list(),
        api.customers.list(),
        api.sales.list(),
        api.pricing.getRules(),
      ]);
      setProducts(prods);
      setCustomers(custs);
      setSales(saleList);
      setPricingSettings(rules);
    } catch (err) {
      notify(
        'error',
        'خطا در دریافت اطلاعات از سرور',
        err instanceof ApiError ? err.message : undefined
      );
    } finally {
      setDataLoading(false);
    }
  }, [notify]);

  useEffect(() => {
    let active = true;
    const token = getStoredToken();
    if (!token) {
      setAuthChecking(false);
      return;
    }
    api.auth
      .me()
      .then((me) => {
        if (active) setUser(me);
      })
      .catch(() => {
        api.auth.logout();
      })
      .finally(() => {
        if (active) setAuthChecking(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (user) {
      refreshAllData();
    }
  }, [user, refreshAllData]);

  const addProduct = useCallback(
    async (input: ProductInput) => {
      try {
        const created = await api.products.create({
          name: input.name,
          persian_name: input.persianName,
          brand: input.brand || 'متفرقه',
          model: input.model || '',
          category: input.category || 'لوازم جانبی',
          sku: input.sku.trim() || null,
          specifications: input.specifications || '',
          purchase_price: Math.round(input.purchasePrice),
          selling_price: Math.round(input.sellingPrice),
          stock: Math.floor(input.stock),
          low_stock_threshold: Math.max(1, Math.floor(input.lowStockThreshold || 3)),
        });
        setProducts((prev) => [created, ...prev]);
        notify('success', 'محصول جدید اضافه شد', `${created.persianName} در دیتابیس ثبت گردید.`);
        return created;
      } catch (err) {
        notify('error', 'خطا در ثبت محصول', err instanceof ApiError ? err.message : undefined);
        return null;
      }
    },
    [notify]
  );

  const updateProduct = useCallback(
    async (id: string, updates: Partial<ProductInput>) => {
      try {
        const updated = await api.products.update(id, {
          name: updates.name,
          persian_name: updates.persianName,
          brand: updates.brand,
          model: updates.model,
          category: updates.category,
          sku: updates.sku ? updates.sku.trim() : undefined,
          specifications: updates.specifications,
          purchase_price: updates.purchasePrice !== undefined ? Math.round(updates.purchasePrice) : undefined,
          selling_price: updates.sellingPrice !== undefined ? Math.round(updates.sellingPrice) : undefined,
          stock: updates.stock !== undefined ? Math.floor(updates.stock) : undefined,
          low_stock_threshold:
            updates.lowStockThreshold !== undefined ? Math.max(1, Math.floor(updates.lowStockThreshold)) : undefined,
        });
        setProducts((prev) => prev.map((p) => (p.id === id ? updated : p)));
        notify('success', 'تغییرات ذخیره شد', `اطلاعات «${updated.persianName}» به‌روزرسانی شد.`);
      } catch (err) {
        notify('error', 'خطا در ویرایش محصول', err instanceof ApiError ? err.message : undefined);
      }
    },
    [notify]
  );

  const adjustStock = useCallback(
    async (id: string, delta: number) => {
      try {
        const updated = await api.products.adjustStock(id, delta);
        setProducts((prev) => prev.map((p) => (p.id === id ? updated : p)));
      } catch (err) {
        notify('error', 'خطا در تغییر موجودی', err instanceof ApiError ? err.message : undefined);
      }
    },
    [notify]
  );

  const deleteProduct = useCallback(
    async (id: string) => {
      const target = products.find((p) => p.id === id);
      try {
        await api.products.delete(id);
        setProducts((prev) => prev.filter((p) => p.id !== id));
        notify('success', 'محصول حذف شد', target ? `«${target.persianName}» حذف گردید.` : undefined);
      } catch (err) {
        notify('error', 'امکان حذف وجود ندارد', err instanceof ApiError ? err.message : undefined);
      }
    },
    [products, notify]
  );

  const applyProductSellingPrice = useCallback(
    async (id: string, newPrice: number, pricingResultId?: string) => {
      try {
        const updated = await api.pricing.applyPrice(id, Math.round(newPrice), pricingResultId);
        setProducts((prev) => prev.map((p) => (p.id === id ? updated : p)));
        notify('success', 'قیمت فروش تأیید و اعمال شد', `قیمت جدید «${updated.name}» در دیتابیس ذخیره شد.`);
      } catch (err) {
        notify('error', 'خطا در اعمال قیمت', err instanceof ApiError ? err.message : undefined);
      }
    },
    [notify]
  );

  const addCustomer = useCallback(
    async (input: NewCustomerInput) => {
      try {
        const created = await api.customers.create({
          full_name: input.name.trim(),
          phone: input.phone.trim(),
          note: input.note?.trim() || '',
        });
        setCustomers((prev) => [created, ...prev]);
        notify('success', 'مشتری جدید ثبت شد', `${created.name} به فهرست مشتریان اضافه گردید.`);
        return created;
      } catch (err) {
        notify('error', 'خطا در ثبت مشتری', err instanceof ApiError ? err.message : undefined);
        return null;
      }
    },
    [notify]
  );

  const recordSale = useCallback(
    async (input: NewSaleInput) => {
      try {
        const sale = await api.sales.create({
          customer_id: input.customerId,
          items: [
            {
              product_id: input.productId,
              quantity: input.quantity,
              unit_sale_price: Math.round(input.unitSalePrice),
            },
          ],
          note: input.note?.trim() || '',
        });
        notify(
          'success',
          `فاکتور ${sale.invoiceNumber} ثبت شد`,
          'موجودی انبار و سابقه خرید مشتری به‌صورت اتمیک به‌روزرسانی شدند.'
        );
        await refreshAllData();
        return true;
      } catch (err) {
        notify('error', 'خطا در ثبت فروش', err instanceof ApiError ? err.message : undefined);
        return false;
      }
    },
    [notify, refreshAllData]
  );

  const updatePricingSettings = useCallback(
    async (next: PricingSettings) => {
      try {
        const saved = await api.pricing.saveRules(next);
        setPricingSettings(saved);
        notify('success', 'تنظیمات قیمت‌گذاری ذخیره شد', 'قوانین در سرور Backend به‌روزرسانی شدند.');
      } catch (err) {
        notify('error', 'خطا در ذخیره قوانین قیمت‌گذاری', err instanceof ApiError ? err.message : undefined);
      }
    },
    [notify]
  );

  const stats = useMemo(() => {
    const totalRevenue = sales.reduce((sum, s) => sum + s.totalAmount, 0);
    const totalProfit = sales.reduce((sum, s) => sum + s.totalProfit, 0);
    return {
      totalProducts: products.length,
      totalCustomers: customers.length,
      totalSales: sales.length,
      totalRevenue,
      totalProfit,
    };
  }, [products, customers, sales]);

  return {
    user,
    setUser,
    authChecking,
    dataLoading,
    hasPermission,
    logout,
    products,
    customers,
    sales,
    pricingSettings,
    toasts,
    stats,
    notify,
    dismissToast,
    refreshAllData,
    addProduct,
    updateProduct,
    adjustStock,
    deleteProduct,
    applyProductSellingPrice,
    addCustomer,
    recordSale,
    updatePricingSettings,
  };
}
