import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  DEFAULT_PRICING_SETTINGS,
  INITIAL_CUSTOMERS,
  INITIAL_PRODUCTS,
  INITIAL_SALES,
  STORAGE_KEYS,
} from '../data/mockData';
import type {
  Customer,
  CustomerCategory,
  CustomerSummary,
  PricingSettings,
  Product,
  SaleRecord,
  ToastMessage,
} from '../types';
import { generateId } from '../utils/formatters';
import { clearKeys, loadFromStorage, saveToStorage } from '../utils/storage';

export interface ProductInput {
  name: string;
  persianName: string;
  brand: string;
  category: string;
  sku: string;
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
  category: CustomerCategory;
  note?: string;
}

export function useBazaarStore() {
  const [products, setProducts] = useState<Product[]>(() =>
    loadFromStorage<Product[]>(STORAGE_KEYS.products, INITIAL_PRODUCTS)
  );
  const [customers, setCustomers] = useState<Customer[]>(() =>
    loadFromStorage<Customer[]>(STORAGE_KEYS.customers, INITIAL_CUSTOMERS)
  );
  const [sales, setSales] = useState<SaleRecord[]>(() =>
    loadFromStorage<SaleRecord[]>(STORAGE_KEYS.sales, INITIAL_SALES)
  );
  const [pricingSettings, setPricingSettings] = useState<PricingSettings>(() =>
    loadFromStorage<PricingSettings>(STORAGE_KEYS.settings, DEFAULT_PRICING_SETTINGS)
  );
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  useEffect(() => {
    saveToStorage(STORAGE_KEYS.products, products);
  }, [products]);

  useEffect(() => {
    saveToStorage(STORAGE_KEYS.customers, customers);
  }, [customers]);

  useEffect(() => {
    saveToStorage(STORAGE_KEYS.sales, sales);
  }, [sales]);

  useEffect(() => {
    saveToStorage(STORAGE_KEYS.settings, pricingSettings);
  }, [pricingSettings]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const notify = useCallback(
    (type: ToastMessage['type'], title: string, description?: string) => {
      const id = generateId('toast');
      setToasts((prev) => [...prev.slice(-3), { id, type, title, description }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((item) => item.id !== id));
      }, 3600);
    },
    []
  );

  const addProduct = useCallback(
    (input: ProductInput) => {
      const trimmedName = input.name.trim();
      const trimmedPersian = input.persianName.trim();
      if (!trimmedName || !trimmedPersian) {
        notify('error', 'نام محصول الزامی است', 'لطفاً نام فنی و نام فارسی محصول را وارد کنید.');
        return null;
      }
      if (input.purchasePrice < 0 || input.sellingPrice < 0 || input.stock < 0) {
        notify('error', 'مقادیر نامعتبر است', 'قیمت و موجودی نمی‌تواند منفی باشد.');
        return null;
      }

      const estimatedBase = input.sellingPrice > 0 ? input.sellingPrice : Math.round(input.purchasePrice * 1.2);
      const newProduct: Product = {
        id: generateId('prod'),
        name: trimmedName,
        persianName: trimmedPersian,
        brand: input.brand.trim() || 'متفرقه',
        category: input.category.trim() || 'لوازم جانبی',
        sku: input.sku.trim() || `BG-${Math.floor(1000 + Math.random() * 9000)}`,
        purchasePrice: Math.round(input.purchasePrice),
        sellingPrice: Math.round(input.sellingPrice),
        stock: Math.floor(input.stock),
        lowStockThreshold: Math.max(1, Math.floor(input.lowStockThreshold || 3)),
        marketSamples: [
          {
            id: generateId('ms'),
            sourceLabel: 'فروشگاه نمونه آلفا (دمو)',
            price: Math.round((estimatedBase * 1.03) / 10000) * 10000,
            note: 'تولیدشده به‌صورت نمایشی',
          },
          {
            id: generateId('ms'),
            sourceLabel: 'مرجع نمایشی بتا (دمو)',
            price: Math.round((estimatedBase * 0.97) / 10000) * 10000,
            note: 'تولیدشده به‌صورت نمایشی',
          },
          {
            id: generateId('ms'),
            sourceLabel: 'فروشگاه دمو گاما (دمو)',
            price: Math.round((estimatedBase * 1.06) / 10000) * 10000,
          },
        ],
        updatedAt: new Date().toISOString(),
      };

      setProducts((prev) => [newProduct, ...prev]);
      notify('success', 'محصول جدید اضافه شد', `${newProduct.persianName} در فهرست محصولات ثبت گردید.`);
      return newProduct;
    },
    [notify]
  );

  const updateProduct = useCallback(
    (id: string, updates: Partial<ProductInput>) => {
      let updatedName = '';
      setProducts((prev) =>
        prev.map((product) => {
          if (product.id !== id) return product;
          updatedName = updates.persianName?.trim() || product.persianName;
          return {
            ...product,
            ...updates,
            name: updates.name !== undefined ? updates.name.trim() : product.name,
            persianName: updates.persianName !== undefined ? updates.persianName.trim() : product.persianName,
            brand: updates.brand !== undefined ? updates.brand.trim() : product.brand,
            category: updates.category !== undefined ? updates.category.trim() : product.category,
            sku: updates.sku !== undefined ? updates.sku.trim() : product.sku,
            purchasePrice:
              updates.purchasePrice !== undefined ? Math.max(0, Math.round(updates.purchasePrice)) : product.purchasePrice,
            sellingPrice:
              updates.sellingPrice !== undefined ? Math.max(0, Math.round(updates.sellingPrice)) : product.sellingPrice,
            stock: updates.stock !== undefined ? Math.max(0, Math.floor(updates.stock)) : product.stock,
            lowStockThreshold:
              updates.lowStockThreshold !== undefined
                ? Math.max(1, Math.floor(updates.lowStockThreshold))
                : product.lowStockThreshold,
            updatedAt: new Date().toISOString(),
          };
        })
      );
      if (updatedName) {
        notify('success', 'تغییرات ذخیره شد', `اطلاعات «${updatedName}» به‌روزرسانی شد.`);
      }
    },
    [notify]
  );

  const adjustStock = useCallback(
    (id: string, delta: number) => {
      const target = products.find((p) => p.id === id);
      if (!target) return;
      const nextStock = target.stock + delta;
      if (nextStock < 0) {
        notify('error', 'موجودی کافی نیست', `موجودی «${target.persianName}» نمی‌تواند کمتر از صفر باشد.`);
        return;
      }
      setProducts((prev) =>
        prev.map((p) =>
          p.id === id ? { ...p, stock: nextStock, updatedAt: new Date().toISOString() } : p
        )
      );
    },
    [products, notify]
  );

  const deleteProduct = useCallback(
    (id: string) => {
      const target = products.find((p) => p.id === id);
      if (!target) return;
      setProducts((prev) => prev.filter((p) => p.id !== id));
      notify('success', 'محصول حذف شد', `«${target.persianName}» از انبار حذف گردید.`);
    },
    [products, notify]
  );

  const updateProductSellingPrice = useCallback(
    (id: string, newPrice: number) => {
      const target = products.find((p) => p.id === id);
      if (!target) return;
      const sanitized = Math.max(0, Math.round(newPrice));
      if (sanitized <= 0) {
        notify('error', 'قیمت نامعتبر است', 'قیمت فروش باید بیشتر از صفر باشد.');
        return;
      }
      setProducts((prev) =>
        prev.map((p) =>
          p.id === id ? { ...p, sellingPrice: sanitized, updatedAt: new Date().toISOString() } : p
        )
      );
      notify('success', 'قیمت فروش به‌روزرسانی شد', `قیمت جدید «${target.name}» با موفقیت اعمال شد.`);
    },
    [products, notify]
  );

  const addCustomer = useCallback(
    (input: NewCustomerInput) => {
      if (!input.name.trim() || !input.phone.trim()) {
        notify('error', 'اطلاعات ناقص است', 'نام و شماره تماس مشتری را وارد کنید.');
        return null;
      }
      const customer: Customer = {
        id: generateId('cust'),
        name: input.name.trim(),
        phone: input.phone.trim(),
        category: input.category,
        note: input.note?.trim(),
        joinedAt: new Date().toISOString(),
      };
      setCustomers((prev) => [customer, ...prev]);
      notify('success', 'مشتری جدید ثبت شد', `${customer.name} به فهرست مشتریان اضافه گردید.`);
      return customer;
    },
    [notify]
  );

  const recordSale = useCallback(
    (input: NewSaleInput) => {
      const product = products.find((p) => p.id === input.productId);
      const customer = customers.find((c) => c.id === input.customerId);
      if (!product) {
        notify('error', 'محصول پیدا نشد', 'لطفاً یک محصول معتبر انتخاب کنید.');
        return false;
      }
      if (!customer) {
        notify('error', 'مشتری پیدا نشد', 'لطفاً یک مشتری را انتخاب کنید.');
        return false;
      }
      if (input.quantity <= 0) {
        notify('error', 'تعداد نامعتبر است', 'تعداد فروش باید حداقل ۱ عدد باشد.');
        return false;
      }
      if (product.stock < input.quantity) {
        notify(
          'error',
          'موجودی انبار کافی نیست',
          `موجودی فعلی «${product.persianName}» تنها ${product.stock} عدد است.`
        );
        return false;
      }
      if (input.unitSalePrice <= 0) {
        notify('error', 'قیمت فروش نامعتبر است', 'قیمت واحد فروش باید بیشتر از صفر باشد.');
        return false;
      }

      const unitPrice = Math.round(input.unitSalePrice);
      const totalAmount = unitPrice * input.quantity;
      const totalProfit = (unitPrice - product.purchasePrice) * input.quantity;
      const nextNum = 1001 + sales.length;

      const saleRecord: SaleRecord = {
        id: generateId('sale'),
        invoiceNumber: `BG-1405-${nextNum}`,
        customerId: customer.id,
        customerName: customer.name,
        date: new Date().toISOString(),
        items: [
          {
            productId: product.id,
            productName: product.name,
            quantity: input.quantity,
            unitPurchasePrice: product.purchasePrice,
            unitSalePrice: unitPrice,
          },
        ],
        totalAmount,
        totalProfit,
        note: input.note?.trim() || 'ثبت فروش نمایشی از داشبورد',
      };

      setSales((prev) => [saleRecord, ...prev]);
      setProducts((prev) =>
        prev.map((p) =>
          p.id === product.id
            ? { ...p, stock: Math.max(0, p.stock - input.quantity), updatedAt: new Date().toISOString() }
            : p
        )
      );

      notify(
        'success',
        `فاکتور ${saleRecord.invoiceNumber} ثبت شد`,
        `موجودی «${product.name}» کاهش یافت و سابقه خرید مشتری به‌روزرسانی شد.`
      );
      return true;
    },
    [products, customers, sales.length, notify]
  );

  const updatePricingSettings = useCallback(
    (next: PricingSettings) => {
      setPricingSettings(next);
      notify('success', 'تنظیمات قیمت‌گذاری ذخیره شد', 'فرمول محاسبه در دستیار هوشمند فوراً به‌روزرسانی شد.');
    },
    [notify]
  );

  const resetDemoData = useCallback(() => {
    clearKeys(Object.values(STORAGE_KEYS));
    setProducts(INITIAL_PRODUCTS);
    setCustomers(INITIAL_CUSTOMERS);
    setSales(INITIAL_SALES);
    setPricingSettings(DEFAULT_PRICING_SETTINGS);
    notify('info', 'داده‌های نمایشی بازنشانی شد', 'تمامی محصولات، مشتریان، فروش‌ها و تنظیمات به حالت اولیه برگشتند.');
  }, [notify]);

  const customerSummaries = useMemo<CustomerSummary[]>(() => {
    return customers.map((customer) => {
      const customerSales = sales
        .filter((s) => s.customerId === customer.id)
        .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

      const totalSpent = customerSales.reduce((sum, s) => sum + s.totalAmount, 0);
      const totalProfit = customerSales.reduce((sum, s) => sum + s.totalProfit, 0);
      const lastPurchaseDate = customerSales[0]?.date ?? null;

      return {
        ...customer,
        purchaseCount: customerSales.length,
        totalSpent,
        totalProfit,
        lastPurchaseDate,
        sales: customerSales,
      };
    });
  }, [customers, sales]);

  const stats = useMemo(() => {
    const totalRevenue = sales.reduce((sum, s) => sum + s.totalAmount, 0);
    const totalProfit = sales.reduce((sum, s) => sum + s.totalProfit, 0);
    const lowStockCount = products.filter((p) => p.stock > 0 && p.stock <= p.lowStockThreshold).length;
    const outOfStockCount = products.filter((p) => p.stock === 0).length;
    const totalInventoryUnits = products.reduce((sum, p) => sum + p.stock, 0);

    return {
      totalProducts: products.length,
      totalCustomers: customers.length,
      totalSales: sales.length,
      totalRevenue,
      totalProfit,
      lowStockCount,
      outOfStockCount,
      totalInventoryUnits,
    };
  }, [products, customers, sales]);

  return {
    products,
    customers,
    customerSummaries,
    sales,
    pricingSettings,
    toasts,
    stats,
    notify,
    dismissToast,
    addProduct,
    updateProduct,
    adjustStock,
    deleteProduct,
    updateProductSellingPrice,
    addCustomer,
    recordSale,
    updatePricingSettings,
    resetDemoData,
  };
}
