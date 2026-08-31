import React, { useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, SafeAreaView, StatusBar, type TextStyle } from 'react-native';
import { useAppStore } from '../lib/store';
import { DashboardScreen } from '../screens/DashboardScreen';
import { BillingScreen } from '../screens/BillingScreen';
import { InventoryScreen } from '../screens/InventoryScreen';
import { ProductsScreen } from '../screens/ProductsScreen';
import { SuppliersScreen } from '../screens/SuppliersScreen';
import { CustomersScreen } from '../screens/CustomersScreen';
import { SettingsScreen } from '../screens/SettingsScreen';

export type TabName = 'Dashboard' | 'Billing' | 'Inventory' | 'Products' | 'Suppliers' | 'Customers' | 'Settings';

export const AppNavigator: React.FC = () => {
  const { colors, businessProfile, isLoaded } = useAppStore();
  const [activeTab, setActiveTab] = useState<TabName>('Dashboard');

  if (!isLoaded) {
    return (
      <SafeAreaView style={[styles.loadingContainer, { backgroundColor: colors.background }]}>
        <Text style={[styles.loadingText, { color: colors.text }]}>Loading OptiStore Mobile...</Text>
      </SafeAreaView>
    );
  }

  const renderScreen = () => {
    switch (activeTab) {
      case 'Billing':
        return <BillingScreen />;
      case 'Inventory':
        return <InventoryScreen />;
      case 'Products':
        return <ProductsScreen />;
      case 'Suppliers':
        return <SuppliersScreen />;
      case 'Customers':
        return <CustomersScreen />;
      case 'Settings':
        return <SettingsScreen />;
      case 'Dashboard':
      default:
        return (
          <DashboardScreen
            navigation={{
              navigate: (tab: TabName) => setActiveTab(tab),
            }}
          />
        );
    }
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
      <StatusBar barStyle={colors.statusBarStyle} backgroundColor={colors.surface} />

      {/* Top Mobile Header (Matching Design Template) */}
      <View style={[styles.topNavbar, { backgroundColor: colors.surface, borderBottomColor: colors.border }]}>
        <View style={styles.brandRow}>
          <Text style={[styles.brandLogo, { color: colors.primary }]}>OptiStore</Text>
          <Text style={[styles.storeName, { color: colors.textSecondary }]}>
            • {businessProfile.tradeName}
          </Text>
        </View>
      </View>

      {/* Main Screen Content */}
      <View style={styles.content}>{renderScreen()}</View>

      {/* Floating Bottom Pill Navigation Bar (Matching Design Template) */}
      <View style={styles.floatingNavContainer}>
        <View style={[styles.floatingPillBar, { backgroundColor: '#171717', borderColor: '#282828' }]}>
          {[
            { id: 'Dashboard', label: 'Overview', icon: '🏠' },
            { id: 'Billing', label: 'Billing', icon: '🛍️' },
            { id: 'Inventory', label: 'Stock', icon: '📦' },
            { id: 'Products', label: 'Catalog', icon: '🏷️' },
            { id: 'Suppliers', label: 'Vendors', icon: '🚚' },
            { id: 'Customers', label: 'CRM', icon: '👥' },
            { id: 'Settings', label: 'Settings', icon: '⚙️' },
          ].map((tab) => {
            const isActive = activeTab === tab.id;
            const labelWeight: TextStyle['fontWeight'] = isActive ? '700' : '500';

            return (
              <TouchableOpacity
                key={tab.id}
                style={[
                  styles.tabItem,
                  isActive && { backgroundColor: '#262626', borderRadius: 20 },
                ]}
                onPress={() => setActiveTab(tab.id as TabName)}
              >
                <Text style={{ fontSize: 16 }}>{tab.icon}</Text>
                <Text
                  style={[
                    styles.tabLabel,
                    {
                      color: isActive ? '#FFFFFF' : '#A1A1A1',
                      fontWeight: labelWeight,
                    },
                  ]}
                  numberOfLines={1}
                >
                  {tab.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadingText: {
    fontSize: 16,
    fontWeight: '700',
  },
  topNavbar: {
    height: 52,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    borderBottomWidth: 1,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  brandLogo: {
    fontSize: 18,
    fontWeight: '900',
    letterSpacing: -0.5,
  },
  storeName: {
    fontSize: 13,
    marginLeft: 6,
    fontWeight: '500',
  },
  content: {
    flex: 1,
  },
  floatingNavContainer: {
    position: 'absolute',
    bottom: 12,
    left: 12,
    right: 12,
    alignItems: 'center',
  },
  floatingPillBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    borderRadius: 32,
    borderWidth: 1,
    paddingVertical: 6,
    paddingHorizontal: 6,
    width: '100%',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 10,
    elevation: 8,
  },
  tabItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 6,
    paddingHorizontal: 2,
  },
  tabLabel: {
    fontSize: 9,
    marginTop: 2,
  },
});
