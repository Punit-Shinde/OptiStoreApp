import type { Product, Supplier, Customer, Invoice, BusinessProfile } from './store';
import type { BusinessTypeId } from './businessConfig';

export interface ModelSampleDataset {
  businessProfile: BusinessProfile;
  products: Product[];
  suppliers: Supplier[];
  customers: Customer[];
  invoices: Invoice[];
}

const AUTO_ACCESSORIES_RAW_PRODUCTS = [
  { id: 'p-01', name: 'ACTIVA IMPORTED', sku: 'ACT-IMP-001', category: 'Seat Cover Tops', costPrice: 180, sellingPrice: 299, wholesalePrice: 220, wholesaleMinQty: 10, stockQuantity: 45, reorderLevel: 15, supplierId: 'sup-auto-1', supplierName: 'National Rexine & Fabric Mills', unit: 'pcs' },
  { id: 'p-02', name: 'CHIKNA TOP', sku: 'CHK-TOP-002', category: 'Seat Cover Tops', costPrice: 140, sellingPrice: 249, wholesalePrice: 180, wholesaleMinQty: 10, stockQuantity: 50, reorderLevel: 15, supplierId: 'sup-auto-1', supplierName: 'National Rexine & Fabric Mills', unit: 'pcs' },
  { id: 'p-03', name: 'IMPORTED TOP', sku: 'IMP-TOP-003', category: 'Seat Cover Tops', costPrice: 190, sellingPrice: 320, wholesalePrice: 235, wholesaleMinQty: 10, stockQuantity: 60, reorderLevel: 15, supplierId: 'sup-auto-1', supplierName: 'National Rexine & Fabric Mills', unit: 'pcs' },
  { id: 'p-04', name: 'BAMBOO TOP', sku: 'BMB-TOP-004', category: 'Seat Cover Tops', costPrice: 160, sellingPrice: 280, wholesalePrice: 200, wholesaleMinQty: 15, stockQuantity: 566, reorderLevel: 100, supplierId: 'sup-auto-1', supplierName: 'National Rexine & Fabric Mills', unit: 'pcs' },
  { id: 'p-05', name: 'DANA TOP AND SELF DESIGN', sku: 'DNA-SLF-005', category: 'Seat Cover Tops', costPrice: 175, sellingPrice: 295, wholesalePrice: 215, wholesaleMinQty: 20, stockQuantity: 1874, reorderLevel: 250, supplierId: 'sup-auto-1', supplierName: 'National Rexine & Fabric Mills', unit: 'pcs' },
  { id: 'p-06', name: 'MACHLI', sku: 'MCH-DSG-006', category: 'Seat Cover Tops', costPrice: 165, sellingPrice: 275, wholesalePrice: 205, wholesaleMinQty: 10, stockQuantity: 31, reorderLevel: 10, supplierId: 'sup-auto-1', supplierName: 'National Rexine & Fabric Mills', unit: 'pcs' },
  { id: 'p-07', name: 'DOUBLE COLOUR', sku: 'DBL-CLR-007', category: 'Seat Cover Tops', costPrice: 195, sellingPrice: 340, wholesalePrice: 245, wholesaleMinQty: 10, stockQuantity: 40, reorderLevel: 15, supplierId: 'sup-auto-1', supplierName: 'National Rexine & Fabric Mills', unit: 'pcs' },
  { id: 'p-08', name: 'HONDA TOP', sku: 'HND-TOP-008', category: 'Seat Cover Tops', costPrice: 155, sellingPrice: 265, wholesalePrice: 195, wholesaleMinQty: 10, stockQuantity: 55, reorderLevel: 15, supplierId: 'sup-auto-1', supplierName: 'National Rexine & Fabric Mills', unit: 'pcs' },
  { id: 'p-09', name: 'JAGUAR TOP MOTA', sku: 'JGR-MOT-009', category: 'Seat Cover Tops', costPrice: 220, sellingPrice: 380, wholesalePrice: 270, wholesaleMinQty: 10, stockQuantity: 75, reorderLevel: 20, supplierId: 'sup-auto-1', supplierName: 'National Rexine & Fabric Mills', unit: 'pcs' },
  { id: 'p-10', name: 'JAGUAR TOP HALKA', sku: 'JGR-HLK-010', category: 'Seat Cover Tops', costPrice: 160, sellingPrice: 270, wholesalePrice: 195, wholesaleMinQty: 15, stockQuantity: 354, reorderLevel: 50, supplierId: 'sup-auto-1', supplierName: 'National Rexine & Fabric Mills', unit: 'pcs' },
  { id: 'p-11', name: 'SEAT JALI BIKE', sku: 'JAL-BIK-011', category: 'Rubber & Fitting Accessories', costPrice: 90, sellingPrice: 180, wholesalePrice: 120, wholesaleMinQty: 15, stockQuantity: 85, reorderLevel: 20, supplierId: 'sup-auto-2', supplierName: 'Apex Auto Fasteners & Rubber Ltd', unit: 'pcs' },
  { id: 'p-12', name: 'SEAT JALI ACTIVA', sku: 'JAL-ACT-012', category: 'Rubber & Fitting Accessories', costPrice: 95, sellingPrice: 190, wholesalePrice: 125, wholesaleMinQty: 15, stockQuantity: 90, reorderLevel: 20, supplierId: 'sup-auto-2', supplierName: 'Apex Auto Fasteners & Rubber Ltd', unit: 'pcs' },
  { id: 'p-13', name: 'TRANZO TOP', sku: 'TRZ-TOP-013', category: 'Seat Cover Tops', costPrice: 280, sellingPrice: 499, wholesalePrice: 360, wholesaleMinQty: 5, stockQuantity: 1, reorderLevel: 5, supplierId: 'sup-auto-1', supplierName: 'National Rexine & Fabric Mills', unit: 'pcs' },
  { id: 'p-14', name: 'VELVET TOP', sku: 'VLV-TOP-014', category: 'Seat Cover Tops', costPrice: 230, sellingPrice: 399, wholesalePrice: 290, wholesaleMinQty: 10, stockQuantity: 25, reorderLevel: 10, supplierId: 'sup-auto-1', supplierName: 'National Rexine & Fabric Mills', unit: 'pcs' },
  { id: 'p-15', name: '3D TOP', sku: '3D-TOP-015', category: 'Seat Cover Tops', costPrice: 210, sellingPrice: 360, wholesalePrice: 260, wholesaleMinQty: 15, stockQuantity: 320, reorderLevel: 50, supplierId: 'sup-auto-1', supplierName: 'National Rexine & Fabric Mills', unit: 'pcs' },
  { id: 'p-16', name: 'CADBURY ARAMBH', sku: 'CDB-ARM-016', category: 'Seat Cover Tops', costPrice: 185, sellingPrice: 310, wholesalePrice: 225, wholesaleMinQty: 15, stockQuantity: 226, reorderLevel: 40, supplierId: 'sup-auto-1', supplierName: 'National Rexine & Fabric Mills', unit: 'pcs' },
  { id: 'p-17', name: 'CADBURY SILAI', sku: 'CDB-SLA-017', category: 'Seat Cover Tops', costPrice: 220, sellingPrice: 375, wholesalePrice: 270, wholesaleMinQty: 10, stockQuantity: 56, reorderLevel: 15, supplierId: 'sup-auto-1', supplierName: 'National Rexine & Fabric Mills', unit: 'pcs' },
  { id: 'p-18', name: 'CADBURY PLAIN', sku: 'CDB-PLN-018', category: 'Seat Cover Tops', costPrice: 165, sellingPrice: 280, wholesalePrice: 200, wholesaleMinQty: 10, stockQuantity: 63, reorderLevel: 15, supplierId: 'sup-auto-1', supplierName: 'National Rexine & Fabric Mills', unit: 'pcs' },
  { id: 'p-19', name: 'CADBURY ACTIVA', sku: 'CDB-ACT-019', category: 'Seat Cover Tops', costPrice: 210, sellingPrice: 350, wholesalePrice: 255, wholesaleMinQty: 10, stockQuantity: 20, reorderLevel: 10, supplierId: 'sup-auto-1', supplierName: 'National Rexine & Fabric Mills', unit: 'pcs' },
  { id: 'p-20', name: 'MATTY BAG', sku: 'BAG-MTY-020', category: 'Bags & Side Box Bags', costPrice: 150, sellingPrice: 270, wholesalePrice: 190, wholesaleMinQty: 10, stockQuantity: 80, reorderLevel: 20, supplierId: 'sup-auto-3', supplierName: 'Speedline Polymer & Bag Industries', unit: 'pcs' },
];

const AUTO_SUPPLIERS: Supplier[] = [
  {
    id: 'sup-auto-1',
    name: 'National Rexine & Fabric Mills',
    company: 'National Polymer Fabrics Ltd',
    email: 'orders@nationalrexine.in',
    phone: '+91 98200 44556',
    address: 'Surat, Gujarat 395006',
    category: 'Rexine, Leatherette & Mesh Sheets',
    status: 'Active',
    totalOrders: 118,
  },
  {
    id: 'sup-auto-2',
    name: 'Apex Auto Fasteners & Rubber Ltd',
    company: 'Apex Industrial Rubber Works',
    email: 'sales@apexautorubber.com',
    phone: '+91 98110 77889',
    address: 'Navi Mumbai 400705',
    category: 'Rubber Fittings, Clips & Balancers',
    status: 'Active',
    totalOrders: 94,
  },
];

const AUTO_CUSTOMERS: Customer[] = [
  {
    id: 'cust-auto-1',
    name: 'Maharashtra Two-Wheeler Seat Works',
    email: 'seatworks.mumbai@gmail.com',
    phone: '+91 98201 88992',
    address: 'Mumbai 400070',
    status: 'VIP',
    tier: 'Wholesale_Distributor',
    gstin: '27AABCM7788L1Z5',
    stateCode: '27',
    creditLimit: 150000,
    currentBalance: 24500,
    totalSpent: 184500.0,
    totalOrders: 28,
  },
  {
    id: 'cust-auto-2',
    name: 'Shree Ganesh Bike Spares & Accessories',
    email: 'ganeshbikespares@rediffmail.com',
    phone: '+91 98334 11223',
    address: 'Thane 421301',
    status: 'Active',
    tier: 'Wholesale_Distributor',
    gstin: '27AAECG4411K1ZQ',
    stateCode: '27',
    creditLimit: 100000,
    currentBalance: 0,
    totalSpent: 96800.0,
    totalOrders: 14,
  },
];

const CHOUDHARY_ENTERPRISES_PROFILE: BusinessProfile = {
  tradeName: 'Choudhary Enterprises',
  legalName: 'Choudhary Enterprises Private Limited',
  tagline: 'Leading Manufacturer & Wholesaler of Two-Wheeler Accessories',
  logoUrl: '',
  address: 'Plot 42, Business Park, Chhola road, Bhopal, 400093',
  phone: '+91 (022) 6789-0123',
  email: 'billing@choudharyenterprises.io',
  website: 'www.choudharyenterprises.in',
  gstin: '23AABCC1928K1ZX',
  pan: 'AABCC1928K',
  stateCode: '23',
  stateName: 'Madhya Pradesh',
  bankName: 'HDFC Bank Ltd',
  bankAccountNumber: '50200088991122',
  bankIfsc: 'HDFC0000123',
  upiId: 'choudharyenterprises@okhdfcbank',
  invoiceTerms: '1. Goods once sold can only be returned in accordance with return policy.',
  invoiceFooterNotes: 'Thank you for your business!',
  authorizedSignatory: 'Choudhary Enterprises',
  businessType: 'retail-wholesale',
  applicableGstRates: [0, 5, 12, 18, 28],
  defaultGstRate: 18,
};

const createProducts = (): Product[] => {
  return AUTO_ACCESSORIES_RAW_PRODUCTS.map((p) => ({
    id: p.id,
    name: p.name,
    sku: p.sku,
    category: p.category,
    costPrice: p.costPrice,
    sellingPrice: p.sellingPrice,
    wholesalePrice: p.wholesalePrice,
    wholesaleMinQty: p.wholesaleMinQty,
    stockQuantity: p.stockQuantity,
    reorderLevel: p.reorderLevel,
    supplierId: p.supplierId,
    supplierName: p.supplierName,
    unit: p.unit,
    itemType: 'trading_good',
    description: `${p.name} - Premium quality two-wheeler accessory.`,
  }));
};

export const SAMPLE_DATA_BY_MODEL: Record<BusinessTypeId, ModelSampleDataset> = {
  retail: {
    businessProfile: { ...CHOUDHARY_ENTERPRISES_PROFILE, businessType: 'retail' },
    suppliers: AUTO_SUPPLIERS,
    customers: AUTO_CUSTOMERS,
    products: createProducts(),
    invoices: [],
  },
  wholesale: {
    businessProfile: { ...CHOUDHARY_ENTERPRISES_PROFILE, businessType: 'wholesale' },
    suppliers: AUTO_SUPPLIERS,
    customers: AUTO_CUSTOMERS,
    products: createProducts(),
    invoices: [],
  },
  'cafe-restaurant': {
    businessProfile: { ...CHOUDHARY_ENTERPRISES_PROFILE, businessType: 'cafe-restaurant' },
    suppliers: AUTO_SUPPLIERS,
    customers: AUTO_CUSTOMERS,
    products: createProducts(),
    invoices: [],
  },
  'retail-wholesale': {
    businessProfile: { ...CHOUDHARY_ENTERPRISES_PROFILE, businessType: 'retail-wholesale' },
    suppliers: AUTO_SUPPLIERS,
    customers: AUTO_CUSTOMERS,
    products: createProducts(),
    invoices: [],
  },
  manufacturing: {
    businessProfile: { ...CHOUDHARY_ENTERPRISES_PROFILE, businessType: 'manufacturing' },
    suppliers: AUTO_SUPPLIERS,
    customers: AUTO_CUSTOMERS,
    products: createProducts(),
    invoices: [],
  },
  'retail-wholesale-manufacturing': {
    businessProfile: { ...CHOUDHARY_ENTERPRISES_PROFILE, businessType: 'retail-wholesale-manufacturing' },
    suppliers: AUTO_SUPPLIERS,
    customers: AUTO_CUSTOMERS,
    products: createProducts(),
    invoices: [],
  },
};
