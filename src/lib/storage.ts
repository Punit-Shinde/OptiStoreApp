import AsyncStorage from '@react-native-async-storage/async-storage';

const STORAGE_KEYS = {
  PRODUCTS: 'invent_products',
  SUPPLIERS: 'invent_suppliers',
  CUSTOMERS: 'invent_customers',
  INVOICES: 'invent_invoices',
  BUSINESS_PROFILE: 'invent_business_profile',
  BUSINESS_TYPE: 'invent_business_type',
  THEME: 'invent_theme',
  AUTH: 'invent_auth',
} as const;

export { STORAGE_KEYS };

export async function getStorageItem<T>(key: string): Promise<T | null> {
  try {
    const value = await AsyncStorage.getItem(key);
    if (value !== null) {
      return JSON.parse(value) as T;
    }
    return null;
  } catch (error) {
    console.warn(`Failed to read storage key "${key}":`, error);
    return null;
  }
}

export async function setStorageItem<T>(key: string, value: T): Promise<void> {
  try {
    await AsyncStorage.setItem(key, JSON.stringify(value));
  } catch (error) {
    console.warn(`Failed to write storage key "${key}":`, error);
  }
}

export async function removeStorageItem(key: string): Promise<void> {
  try {
    await AsyncStorage.removeItem(key);
  } catch (error) {
    console.warn(`Failed to remove storage key "${key}":`, error);
  }
}

export async function clearAllStorage(): Promise<void> {
  try {
    const allKeys = Object.values(STORAGE_KEYS);
    await AsyncStorage.multiRemove(allKeys);
  } catch (error) {
    console.warn('Failed to clear all storage:', error);
  }
}
