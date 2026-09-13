export type BusinessTypeId =
  | 'retail'
  | 'wholesale'
  | 'cafe-restaurant'
  | 'retail-wholesale'
  | 'manufacturing'
  | 'retail-wholesale-manufacturing';

export interface BusinessCapabilityConfig {
  id: BusinessTypeId;
  title: string;
  showBOMBuilder: boolean;
  showDualPricingInputs: boolean;
  showPOSChannelToggle: boolean;
  showProductionRunButton: boolean;
  showRawMaterialFilterTabs: boolean;
  showCustomerGSTFields: boolean;
  showKDSKitchenDisplay: boolean;
  allowRawMaterials: boolean;
  allowManufacturedItems: boolean;
  deductRawMaterialsOnSale: boolean;
  requireCustomerForCheckout: boolean;
  defaultChannel: 'retail' | 'wholesale';
}

export const BUSINESS_CONFIGS: Record<BusinessTypeId, BusinessCapabilityConfig> = {
  retail: {
    id: 'retail',
    title: 'Retail Store',
    showBOMBuilder: false,
    showDualPricingInputs: false,
    showPOSChannelToggle: false,
    showProductionRunButton: false,
    showRawMaterialFilterTabs: false,
    showCustomerGSTFields: false,
    showKDSKitchenDisplay: false,
    allowRawMaterials: false,
    allowManufacturedItems: false,
    deductRawMaterialsOnSale: false,
    requireCustomerForCheckout: false,
    defaultChannel: 'retail',
  },
  wholesale: {
    id: 'wholesale',
    title: 'Wholesale & Distribution',
    showBOMBuilder: false,
    showDualPricingInputs: true,
    showPOSChannelToggle: false,
    showProductionRunButton: false,
    showRawMaterialFilterTabs: false,
    showCustomerGSTFields: true,
    showKDSKitchenDisplay: false,
    allowRawMaterials: false,
    allowManufacturedItems: false,
    deductRawMaterialsOnSale: false,
    requireCustomerForCheckout: true,
    defaultChannel: 'wholesale',
  },
  'cafe-restaurant': {
    id: 'cafe-restaurant',
    title: 'Cafe & Restaurant / Lounge',
    showBOMBuilder: true,
    showDualPricingInputs: false,
    showPOSChannelToggle: false,
    showProductionRunButton: false,
    showRawMaterialFilterTabs: true,
    showCustomerGSTFields: false,
    showKDSKitchenDisplay: true,
    allowRawMaterials: true,
    allowManufacturedItems: true,
    deductRawMaterialsOnSale: true,
    requireCustomerForCheckout: false,
    defaultChannel: 'retail',
  },
  'retail-wholesale': {
    id: 'retail-wholesale',
    title: 'Retail + Wholesale (Hybrid)',
    showBOMBuilder: false,
    showDualPricingInputs: true,
    showPOSChannelToggle: true,
    showProductionRunButton: false,
    showRawMaterialFilterTabs: false,
    showCustomerGSTFields: true,
    showKDSKitchenDisplay: false,
    allowRawMaterials: false,
    allowManufacturedItems: false,
    deductRawMaterialsOnSale: false,
    requireCustomerForCheckout: false,
    defaultChannel: 'retail',
  },
  manufacturing: {
    id: 'manufacturing',
    title: 'Manufacturing & Production',
    showBOMBuilder: true,
    showDualPricingInputs: true,
    showPOSChannelToggle: true,
    showProductionRunButton: true,
    showRawMaterialFilterTabs: true,
    showCustomerGSTFields: true,
    showKDSKitchenDisplay: false,
    allowRawMaterials: true,
    allowManufacturedItems: true,
    deductRawMaterialsOnSale: false,
    requireCustomerForCheckout: false,
    defaultChannel: 'wholesale',
  },
  'retail-wholesale-manufacturing': {
    id: 'retail-wholesale-manufacturing',
    title: 'Retail + Wholesale + Manufacturing',
    showBOMBuilder: true,
    showDualPricingInputs: true,
    showPOSChannelToggle: true,
    showProductionRunButton: true,
    showRawMaterialFilterTabs: true,
    showCustomerGSTFields: true,
    showKDSKitchenDisplay: false,
    allowRawMaterials: true,
    allowManufacturedItems: true,
    deductRawMaterialsOnSale: false,
    requireCustomerForCheckout: false,
    defaultChannel: 'retail',
  },
};

export const getBusinessConfig = (typeId?: string | null): BusinessCapabilityConfig => {
  if (typeId && typeId in BUSINESS_CONFIGS) {
    return BUSINESS_CONFIGS[typeId as BusinessTypeId];
  }
  return BUSINESS_CONFIGS.retail;
};

export interface AppFeatureFlags {
  enableCashRegister: boolean;
  enableInventoryBOM: boolean;
  enableKhataCRM: boolean;
  enableStaffPayroll: boolean;
  enableGSTEngine: boolean;
}

export const DEFAULT_FEATURE_FLAGS: AppFeatureFlags = {
  enableCashRegister: true,
  enableInventoryBOM: true,
  enableKhataCRM: true,
  enableStaffPayroll: true,
  enableGSTEngine: true,
};
