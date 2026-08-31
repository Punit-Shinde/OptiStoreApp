import React, { createContext, useContext, useState, useEffect } from 'react';
import type { TaxSplit } from './taxEngine';
import { resolveAtomicBOM, checkProductionFeasibility } from './bomEngine';
import {
  getBusinessConfig,
  type BusinessTypeId,
  type BusinessCapabilityConfig,
} from './businessConfig';
import { SAMPLE_DATA_BY_MODEL } from './modelSampleData';
import { getStorageItem, setStorageItem, STORAGE_KEYS } from './storage';
import { getThemeColors, type ThemeMode, type ThemeColors } from './theme';

export type ItemType = 'trading_good' | 'manufactured' | 'raw_material';

export interface BOMItem {
  componentProductId: string;
  quantity: number;
}

export interface Product {
  id: string;
  name: string;
  sku: string;
  category: string;
  costPrice: number;
  sellingPrice: number;
  stockQuantity: number;
  reorderLevel: number;
  supplierId: string;
  supplierName: string;
  barcode?: string;
  description?: string;
  itemType?: ItemType;
  wholesalePrice?: number;
  wholesaleMinQty?: number;
  unit?: string;
  bom?: BOMItem[];
}

export interface Supplier {
  id: string;
  name: string;
  company: string;
  email: string;
  phone: string;
  address: string;
  category: string;
  status: 'Active' | 'Inactive';
  totalOrders: number;
}

export type CustomerTier = 'Standard' | 'VIP' | 'Wholesale_Distributor';

export interface Customer {
  id: string;
  name: string;
  email: string;
  phone: string;
  address: string;
  status: 'Active' | 'VIP' | 'Inactive';
  totalSpent: number;
  totalOrders: number;
  tier?: CustomerTier;
  gstin?: string;
  stateCode?: string;
  creditLimit?: number;
  currentBalance?: number;
}

export interface InvoiceItem {
  productId: string;
  name: string;
  sku: string;
  price: number;
  originalPrice?: number;
  quantity: number;
  returnedQuantity?: number;
  total: number;
  unit?: string;
  isWholesaleApplied?: boolean;
}

export type InvoiceStatus = 'Paid' | 'Pending' | 'Partially Returned' | 'Returned' | 'Cancelled';
export type SalesChannel = 'retail' | 'wholesale';

export interface B2BDetails {
  buyerGstin?: string;
  stateCode?: string;
  companyName?: string;
}

export interface Invoice {
  id: string;
  invoiceNumber: string;
  customerId: string;
  customerName: string;
  customerPhone?: string;
  customerEmail?: string;
  customerAddress?: string;
  date: string;
  items: InvoiceItem[];
  subtotal: number;
  tax: number;
  discount: number;
  discountType?: 'flat' | 'percentage';
  discountValue?: number;
  totalAmount: number;
  status: InvoiceStatus;
  paymentMethod: 'Cash' | 'Credit Card' | 'Bank Transfer' | 'UPI' | 'Split Payment';
  channel?: SalesChannel;
  invoiceType?: 'tax-invoice' | 'standard-bill';
  b2bDetails?: B2BDetails;
  taxSplit?: TaxSplit;
}

export interface BusinessProfile {
  legalName: string;
  tradeName: string;
  gstin: string;
  pan: string;
  stateCode: string;
  stateName: string;
  address: string;
  phone: string;
  email: string;
  businessType: string;
  logoUrl?: string;
  tagline?: string;
  website?: string;
  bankName?: string;
  bankAccountNumber?: string;
  bankIfsc?: string;
  upiId?: string;
  invoiceTerms?: string;
  invoiceFooterNotes?: string;
  authorizedSignatory?: string;
  applicableGstRates?: number[];
  defaultGstRate?: number;
}

const DEFAULT_BUSINESS_PROFILE: BusinessProfile = {
  tradeName: 'My Store',
  legalName: 'My Store Private Limited',
  tagline: 'Inventory & Billing Management',
  logoUrl: '',
  address: 'Main Street',
  phone: '+91 98000 00000',
  email: 'store@example.com',
  website: '',
  gstin: '27AAAAA0000A1Z5',
  pan: 'AAAAA0000A',
  stateCode: '27',
  stateName: 'Maharashtra',
  bankName: '',
  bankAccountNumber: '',
  bankIfsc: '',
  upiId: '',
  invoiceTerms: '1. Goods once sold are non-refundable.\n2. Subject to local jurisdiction.',
  invoiceFooterNotes: 'Thank you for shopping with us!',
  authorizedSignatory: 'Authorized Signatory',
  businessType: 'retail-wholesale',
  applicableGstRates: [0, 5, 12, 18, 28],
  defaultGstRate: 18,
};

interface AppContextType {
  products: Product[];
  suppliers: Supplier[];
  customers: Customer[];
  invoices: Invoice[];
  businessProfile: BusinessProfile;
  businessType: BusinessTypeId;
  businessConfig: BusinessCapabilityConfig;
  themeMode: ThemeMode;
  colors: ThemeColors;
  isLoaded: boolean;
  
  // Auth State & Handlers
  isAuthenticated: boolean;
  userSession: { name: string; email: string; role: string } | null;
  login: (email: string, name?: string) => void;
  logout: () => void;
  signup: (email: string, name: string, storeName?: string) => void;
  
  // Theme & Model
  setThemeMode: (mode: ThemeMode) => void;
  setBusinessType: (type: BusinessTypeId) => void;
  loadSampleDataForModel: (modelId: BusinessTypeId) => void;
  clearAllData: () => void;

  // Actions
  addProduct: (product: Omit<Product, 'id'>) => Product;
  updateProduct: (id: string, product: Partial<Product>) => void;
  deleteProduct: (id: string) => void;
  
  addSupplier: (supplier: Omit<Supplier, 'id' | 'totalOrders'>) => Supplier;
  updateSupplier: (id: string, supplier: Partial<Supplier>) => void;
  deleteSupplier: (id: string) => void;
  
  addCustomer: (customer: Omit<Customer, 'id' | 'totalSpent' | 'totalOrders'>) => Customer;
  updateCustomer: (id: string, customer: Partial<Customer>) => void;
  deleteCustomer: (id: string) => void;
  
  adjustStock: (productId: string, delta: number) => void;
  executeProductionRun: (finishedProductId: string, batchQty: number) => { success: boolean; message: string };
  
  createInvoice: (invoiceData: Omit<Invoice, 'id' | 'invoiceNumber' | 'date'> & { date?: string }) => Invoice;
  updateInvoiceStatus: (id: string, status: InvoiceStatus) => void;
  returnInvoiceItems: (invoiceId: string, returns: { productId: string; returnQty: number }[]) => void;
  
  updateBusinessProfile: (profile: Partial<BusinessProfile>) => void;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [isLoaded, setIsLoaded] = useState(false);
  const [products, setProducts] = useState<Product[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [businessProfile, setBusinessProfile] = useState<BusinessProfile>(DEFAULT_BUSINESS_PROFILE);
  const [businessType, setBusinessTypeState] = useState<BusinessTypeId>('retail-wholesale');
  const [themeMode, setThemeModeState] = useState<ThemeMode>('system');
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(false);
  const [userSession, setUserSession] = useState<{ name: string; email: string; role: string } | null>(null);

  // Load local state from AsyncStorage on initial mount
  useEffect(() => {
    async function loadInitialData() {
      try {
        const savedProducts = await getStorageItem<Product[]>(STORAGE_KEYS.PRODUCTS);
        const savedSuppliers = await getStorageItem<Supplier[]>(STORAGE_KEYS.SUPPLIERS);
        const savedCustomers = await getStorageItem<Customer[]>(STORAGE_KEYS.CUSTOMERS);
        const savedInvoices = await getStorageItem<Invoice[]>(STORAGE_KEYS.INVOICES);
        const savedProfile = await getStorageItem<BusinessProfile>(STORAGE_KEYS.BUSINESS_PROFILE);
        const savedType = await getStorageItem<BusinessTypeId>(STORAGE_KEYS.BUSINESS_TYPE);
        const savedTheme = await getStorageItem<ThemeMode>(STORAGE_KEYS.THEME);
        const savedAuth = await getStorageItem<{ isAuth: boolean; session: { name: string; email: string; role: string } | null }>(STORAGE_KEYS.AUTH);

        if (savedProducts) setProducts(savedProducts);
        if (savedSuppliers) setSuppliers(savedSuppliers);
        if (savedCustomers) setCustomers(savedCustomers);
        if (savedInvoices) setInvoices(savedInvoices);
        if (savedProfile) setBusinessProfile(savedProfile);
        if (savedType) setBusinessTypeState(savedType);
        if (savedTheme) setThemeModeState(savedTheme);
        if (savedAuth !== null) {
          setIsAuthenticated(savedAuth.isAuth);
          setUserSession(savedAuth.session);
        }
      } catch (err) {
        console.warn('Failed loading data from AsyncStorage:', err);
      } finally {
        setIsLoaded(true);
      }
    }
    loadInitialData();
  }, []);

  // Sync state changes to AsyncStorage after initial load completes
  useEffect(() => {
    if (!isLoaded) return;
    setStorageItem(STORAGE_KEYS.PRODUCTS, products);
  }, [products, isLoaded]);

  useEffect(() => {
    if (!isLoaded) return;
    setStorageItem(STORAGE_KEYS.SUPPLIERS, suppliers);
  }, [suppliers, isLoaded]);

  useEffect(() => {
    if (!isLoaded) return;
    setStorageItem(STORAGE_KEYS.CUSTOMERS, customers);
  }, [customers, isLoaded]);

  useEffect(() => {
    if (!isLoaded) return;
    setStorageItem(STORAGE_KEYS.INVOICES, invoices);
  }, [invoices, isLoaded]);

  useEffect(() => {
    if (!isLoaded) return;
    setStorageItem(STORAGE_KEYS.BUSINESS_PROFILE, businessProfile);
  }, [businessProfile, isLoaded]);

  useEffect(() => {
    if (!isLoaded) return;
    setStorageItem(STORAGE_KEYS.BUSINESS_TYPE, businessType);
  }, [businessType, isLoaded]);

  useEffect(() => {
    if (!isLoaded) return;
    setStorageItem(STORAGE_KEYS.THEME, themeMode);
  }, [themeMode, isLoaded]);

  useEffect(() => {
    if (!isLoaded) return;
    setStorageItem(STORAGE_KEYS.AUTH, { isAuth: isAuthenticated, session: userSession });
  }, [isAuthenticated, userSession, isLoaded]);

  const login = (email: string, name?: string) => {
    const session = {
      name: name || email.split('@')[0] || 'Store Manager',
      email: email.trim(),
      role: 'Store Owner & Administrator',
    };
    setUserSession(session);
    setIsAuthenticated(true);
  };

  const logout = () => {
    setIsAuthenticated(false);
    setUserSession(null);
    setStorageItem(STORAGE_KEYS.AUTH, { isAuth: false, session: null });
  };

  const signup = (email: string, name: string, storeName?: string) => {
    const session = {
      name: name.trim(),
      email: email.trim(),
      role: 'Store Owner & Administrator',
    };
    setUserSession(session);
    setIsAuthenticated(true);
    if (storeName) {
      updateBusinessProfile({ tradeName: storeName });
    }
  };

  const businessConfig = getBusinessConfig(businessType);
  const colors = getThemeColors(themeMode);

  const setThemeMode = (mode: ThemeMode) => {
    setThemeModeState(mode);
  };

  const setBusinessType = (type: BusinessTypeId) => {
    setBusinessTypeState(type);
  };

  const loadSampleDataForModel = (modelId: BusinessTypeId) => {
    const dataset = SAMPLE_DATA_BY_MODEL[modelId];
    if (!dataset) return;

    setBusinessTypeState(modelId);
    setProducts(dataset.products);
    setSuppliers(dataset.suppliers);
    setCustomers(dataset.customers);
    setInvoices(dataset.invoices);
    setBusinessProfile(dataset.businessProfile);
  };

  const clearAllData = () => {
    setProducts([]);
    setSuppliers([]);
    setCustomers([]);
    setInvoices([]);
    setBusinessProfile(DEFAULT_BUSINESS_PROFILE);
  };

  const updateBusinessProfile = (profileUpdate: Partial<BusinessProfile>) => {
    setBusinessProfile((prev) => {
      const updated = { ...prev, ...profileUpdate };
      if (profileUpdate.businessType) {
        setBusinessTypeState(profileUpdate.businessType as BusinessTypeId);
      }
      return updated;
    });
  };

  const addProduct = (productData: Omit<Product, 'id'>): Product => {
    const newProduct: Product = {
      ...productData,
      id: `prod-${Date.now()}`,
      itemType: productData.itemType || 'trading_good',
      unit: productData.unit || 'pcs',
      wholesalePrice:
        typeof productData.wholesalePrice === 'number'
          ? productData.wholesalePrice
          : productData.sellingPrice,
      wholesaleMinQty: productData.wholesaleMinQty || 1,
      bom: productData.bom || [],
    };
    setProducts((prev) => [newProduct, ...prev]);
    return newProduct;
  };

  const updateProduct = (id: string, productData: Partial<Product>) => {
    setProducts((prev) =>
      prev.map((p) => (p.id === id ? { ...p, ...productData } : p))
    );
  };

  const deleteProduct = (id: string) => {
    setProducts((prev) => prev.filter((p) => p.id !== id));
  };

  const addSupplier = (supplierData: Omit<Supplier, 'id' | 'totalOrders'>): Supplier => {
    const newSupplier: Supplier = {
      ...supplierData,
      id: `sup-${Date.now()}`,
      totalOrders: 0,
    };
    setSuppliers((prev) => [newSupplier, ...prev]);
    return newSupplier;
  };

  const updateSupplier = (id: string, supplierData: Partial<Supplier>) => {
    setSuppliers((prev) =>
      prev.map((s) => (s.id === id ? { ...s, ...supplierData } : s))
    );
  };

  const deleteSupplier = (id: string) => {
    setSuppliers((prev) => prev.filter((s) => s.id !== id));
  };

  const addCustomer = (customerData: Omit<Customer, 'id' | 'totalSpent' | 'totalOrders'>): Customer => {
    const newCustomer: Customer = {
      ...customerData,
      id: `cust-${Date.now()}`,
      tier: customerData.tier || (customerData.status === 'VIP' ? 'VIP' : 'Standard'),
      gstin: customerData.gstin || '',
      stateCode: customerData.stateCode || '27',
      creditLimit: customerData.creditLimit || (customerData.status === 'VIP' ? 50000 : 20000),
      currentBalance: customerData.currentBalance || 0,
      totalSpent: 0,
      totalOrders: 0,
    };
    setCustomers((prev) => [newCustomer, ...prev]);
    return newCustomer;
  };

  const updateCustomer = (id: string, customerData: Partial<Customer>) => {
    setCustomers((prev) =>
      prev.map((c) => (c.id === id ? { ...c, ...customerData } : c))
    );
  };

  const deleteCustomer = (id: string) => {
    setCustomers((prev) => prev.filter((c) => c.id !== id));
  };

  const adjustStock = (productId: string, delta: number) => {
    setProducts((prev) =>
      prev.map((p) => {
        if (p.id === productId) {
          const newQty = Math.max(0, p.stockQuantity + delta);
          return { ...p, stockQuantity: newQty };
        }
        return p;
      })
    );
  };

  const executeProductionRun = (
    finishedProductId: string,
    batchQty: number
  ): { success: boolean; message: string } => {
    if (batchQty <= 0) {
      return { success: false, message: 'Production batch quantity must be at least 1 unit.' };
    }

    const feasibility = checkProductionFeasibility(products, finishedProductId, batchQty);
    const targetProduct = products.find((p) => p.id === finishedProductId);

    if (!targetProduct) {
      return { success: false, message: 'Target manufactured product not found in catalog.' };
    }

    if (!feasibility.possible) {
      const shortages = feasibility.requirements
        .filter((r) => !r.sufficient)
        .map((r) => `${r.componentName} (needs ${r.requiredQty} ${r.unit}, has ${r.availableQty})`)
        .join(', ');

      return {
        success: false,
        message: `Insufficient component inventory for batch run: ${shortages}. Max possible run: ${feasibility.maxPossible} units.`,
      };
    }

    setProducts((prev) => {
      const requirementMap = new Map<string, number>();
      feasibility.requirements.forEach((r) => {
        requirementMap.set(r.componentProductId, r.requiredQty);
      });

      return prev.map((p) => {
        if (p.id === finishedProductId) {
          return { ...p, stockQuantity: p.stockQuantity + batchQty };
        }
        if (requirementMap.has(p.id)) {
          const required = requirementMap.get(p.id)!;
          return { ...p, stockQuantity: Math.max(0, p.stockQuantity - required) };
        }
        return p;
      });
    });

    return {
      success: true,
      message: `Production run completed: +${batchQty} ${targetProduct.name} manufactured.`,
    };
  };

  const createInvoice = (
    invoiceData: Omit<Invoice, 'id' | 'invoiceNumber' | 'date'> & { date?: string }
  ): Invoice => {
    const invCount = invoices.length + 1;
    const dateStr = invoiceData.date || new Date().toISOString().split('T')[0];
    const newInvoice: Invoice = {
      ...invoiceData,
      id: `inv-${Date.now()}`,
      invoiceNumber: `INV-2026-${String(invCount).padStart(3, '0')}`,
      date: dateStr,
    };

    const activeBizConfig = getBusinessConfig(businessType);

    setProducts((prev) => {
      const updatedProducts = [...prev];

      invoiceData.items.forEach((item) => {
        const prod = updatedProducts.find((p) => p.id === item.productId);
        if (!prod) return;

        prod.stockQuantity = Math.max(0, prod.stockQuantity - item.quantity);

        if (activeBizConfig.deductRawMaterialsOnSale && prod.bom && prod.bom.length > 0) {
          const bomReqs = resolveAtomicBOM(updatedProducts, prod.id, item.quantity);
          bomReqs.forEach((req) => {
            const rawItem = updatedProducts.find((p) => p.id === req.componentProductId);
            if (rawItem) {
              rawItem.stockQuantity = Math.max(0, rawItem.stockQuantity - req.requiredQty);
            }
          });
        }
      });

      return updatedProducts;
    });

    setCustomers((prev) =>
      prev.map((c) => {
        if (c.id === invoiceData.customerId) {
          const isPending = invoiceData.status === 'Pending';
          const addedBalance = isPending ? invoiceData.totalAmount : 0;
          return {
            ...c,
            totalOrders: c.totalOrders + 1,
            totalSpent: c.totalSpent + (invoiceData.status === 'Paid' ? invoiceData.totalAmount : 0),
            currentBalance: (c.currentBalance || 0) + addedBalance,
          };
        }
        return c;
      })
    );

    setInvoices((prev) => [newInvoice, ...prev]);
    return newInvoice;
  };

  const updateInvoiceStatus = (id: string, status: InvoiceStatus) => {
    setInvoices((prev) =>
      prev.map((inv) => {
        if (inv.id === id) {
          const oldStatus = inv.status;
          if (oldStatus === status) return inv;

          if (status === 'Paid' && oldStatus !== 'Paid') {
            setCustomers((cPrev) =>
              cPrev.map((cust) =>
                cust.id === inv.customerId
                  ? {
                      ...cust,
                      totalSpent: cust.totalSpent + inv.totalAmount,
                      currentBalance: Math.max(0, (cust.currentBalance || 0) - inv.totalAmount),
                    }
                  : cust
              )
            );
          } else if (oldStatus === 'Paid' && status !== 'Paid') {
            setCustomers((cPrev) =>
              cPrev.map((cust) =>
                cust.id === inv.customerId
                  ? {
                      ...cust,
                      totalSpent: Math.max(0, cust.totalSpent - inv.totalAmount),
                      currentBalance: (cust.currentBalance || 0) + (status === 'Pending' ? inv.totalAmount : 0),
                    }
                  : cust
              )
            );
          }

          if ((status === 'Returned' || status === 'Cancelled') && (oldStatus === 'Paid' || oldStatus === 'Pending')) {
            setProducts((pPrev) =>
              pPrev.map((p) => {
                const item = inv.items.find((i) => i.productId === p.id);
                if (item) {
                  return { ...p, stockQuantity: p.stockQuantity + item.quantity };
                }
                return p;
              })
            );
          } else if ((oldStatus === 'Returned' || oldStatus === 'Cancelled') && (status === 'Paid' || status === 'Pending')) {
            setProducts((pPrev) =>
              pPrev.map((p) => {
                const item = inv.items.find((i) => i.productId === p.id);
                if (item) {
                  return { ...p, stockQuantity: Math.max(0, p.stockQuantity - item.quantity) };
                }
                return p;
              })
            );
          }

          return { ...inv, status };
        }
        return inv;
      })
    );
  };

  const returnInvoiceItems = (
    invoiceId: string,
    returns: { productId: string; returnQty: number }[]
  ) => {
    setInvoices((prev) =>
      prev.map((inv) => {
        if (inv.id === invoiceId) {
          let refundTotal = 0;

          const updatedItems = inv.items.map((item) => {
            const ret = returns.find((r) => r.productId === item.productId);
            if (ret && ret.returnQty > 0) {
              const currentReturned = item.returnedQuantity || 0;
              const maxReturnable = item.quantity - currentReturned;
              const actualReturn = Math.min(ret.returnQty, maxReturnable);

              if (actualReturn > 0) {
                setProducts((pPrev) =>
                  pPrev.map((p) =>
                    p.id === item.productId
                      ? { ...p, stockQuantity: p.stockQuantity + actualReturn }
                      : p
                  )
                );

                refundTotal += actualReturn * item.price;

                return {
                  ...item,
                  returnedQuantity: currentReturned + actualReturn,
                };
              }
            }
            return item;
          });

          const isFullyReturned = updatedItems.every(
            (i) => (i.returnedQuantity || 0) >= i.quantity
          );
          const hasAnyReturn = updatedItems.some((i) => (i.returnedQuantity || 0) > 0);

          let newStatus: InvoiceStatus = inv.status;
          if (isFullyReturned) {
            newStatus = 'Returned';
          } else if (hasAnyReturn && inv.status !== 'Cancelled') {
            newStatus = 'Partially Returned';
          }

          if (refundTotal > 0 && inv.status === 'Paid') {
            setCustomers((cPrev) =>
              cPrev.map((cust) =>
                cust.id === inv.customerId
                  ? { ...cust, totalSpent: Math.max(0, cust.totalSpent - refundTotal) }
                  : cust
              )
            );
          }

          return {
            ...inv,
            items: updatedItems,
            status: newStatus,
          };
        }
        return inv;
      })
    );
  };

  return (
    <AppContext.Provider
      value={{
        products,
        suppliers,
        customers,
        invoices,
        businessProfile,
        businessType,
        businessConfig,
        themeMode,
        colors,
        isLoaded,
        isAuthenticated,
        userSession,
        login,
        logout,
        signup,
        setThemeMode,
        setBusinessType,
        loadSampleDataForModel,
        clearAllData,
        addProduct,
        updateProduct,
        deleteProduct,
        addSupplier,
        updateSupplier,
        deleteSupplier,
        addCustomer,
        updateCustomer,
        deleteCustomer,
        adjustStock,
        executeProductionRun,
        createInvoice,
        updateInvoiceStatus,
        returnInvoiceItems,
        updateBusinessProfile,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export const useAppStore = () => {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error('useAppStore must be used within an AppProvider');
  }
  return context;
};
