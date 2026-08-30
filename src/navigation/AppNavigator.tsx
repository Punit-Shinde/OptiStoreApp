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

      {/* Top Mobile Navbar */}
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

      {/* Bottom Navigation Bar */}
      <View style={[styles.bottomBar, { backgroundColor: colors.tabBarBg, borderTopColor: colors.tabBarBorder }]}>
        {[
          { id: 'Dashboard', label: 'Overview', icon: '📊' },
          { id: 'Billing', label: 'POS Billing', icon: '🛍️' },
          { id: 'Inventory', label: 'Inventory', icon: '📦' },
          { id: 'Products', label: 'Products', icon: '🏷️' },
          { id: 'Suppliers', label: 'Vendors', icon: '🚚' },
          { id: 'Customers', label: 'CRM', icon: '👥' },
          { id: 'Settings', label: 'Settings', icon: '⚙️' },
        ].map((tab) => {
          const isActive = activeTab === tab.id;
          const labelWeight: TextStyle['fontWeight'] = isActive ? '700' : '500';

          return (
            <TouchableOpacity
              key={tab.id}
              style={styles.tabItem}
              onPress={() => setActiveTab(tab.id as TabName)}
            >
              <Text style={{ fontSize: 16 }}>{tab.icon}</Text>
              <Text
                style={[
                  styles.tabLabel,
                  {
                    color: isActive ? colors.primary : colors.textTertiary,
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
  bottomBar: {
    height: 60,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    borderTopWidth: 1,
    paddingHorizontal: 4,
  },
  tabItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 4,
  },
  tabLabel: {
    fontSize: 10,
    marginTop: 2,
  },
});
