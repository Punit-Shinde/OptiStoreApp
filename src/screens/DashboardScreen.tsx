import React from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, TextInput } from 'react-native';
import { useAppStore } from '../lib/store';
import { Card } from '../components/ui/Card';
import { StatCard } from '../components/ui/StatCard';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { IconifyIcon } from '../components/ui/IconifyIcon';

export interface DashboardScreenProps {
  navigation: {
    navigate: (tab: any) => void;
  };
}

export const DashboardScreen: React.FC<DashboardScreenProps> = ({ navigation }: DashboardScreenProps) => {
  const { products, suppliers, customers, invoices, colors, businessProfile, themeMode } = useAppStore();

  const totalSalesRevenue = invoices
    .filter((i) => i.status === 'Paid')
    .reduce((sum, i) => sum + i.totalAmount, 0);

  const lowStockItems = products.filter((p) => p.stockQuantity <= p.reorderLevel);
  const outOfStockCount = products.filter((p) => p.stockQuantity === 0).length;
  const recentInvoices = invoices.slice(0, 5);

  const isDarkMode = colors.background === '#09090B' || colors.text === '#FAFAFA' || themeMode === 'dark';

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: colors.background }]}
      contentContainerStyle={styles.contentContainer}
      showsVerticalScrollIndicator={false}
    >
      {/* Location / Address Sub-header */}
      <View style={styles.locationContainer}>
        <IconifyIcon name="lucide:map-pin" size={13} color={colors.textSecondary} />
        <Text style={[styles.locationText, { color: colors.textSecondary }]}>
          {businessProfile.address.toUpperCase() || 'MAIN STORE, INDIA'} ∨
        </Text>
      </View>

      {/* Search Bar */}
      <View style={[styles.searchBar, { backgroundColor: colors.inputBg, borderColor: colors.inputBorder }]}>
        <IconifyIcon name="bitcoin-icons:search-outline" size={18} color={colors.textTertiary} />
        <TextInput
          placeholder="Search Product Name or Stock..."
          placeholderTextColor={colors.textTertiary}
          style={[styles.searchInput, { color: colors.text }]}
        />
      </View>

      {/* Hero Primary Card Widget */}
      <TouchableOpacity
        activeOpacity={0.9}
        style={[styles.heroCard, { backgroundColor: colors.primary }]}
        onPress={() => navigation.navigate('Billing')}
      >
        <View style={styles.heroHeader}>
          <View style={[styles.heroIconBadge, { backgroundColor: isDarkMode ? 'rgba(9, 9, 11, 0.15)' : 'rgba(255, 255, 255, 0.25)' }]}>
            <IconifyIcon name="lucide:receipt" size={18} color={isDarkMode ? '#09090B' : '#FFFFFF'} />
          </View>
          <IconifyIcon name="lucide:arrow-right" size={20} color={isDarkMode ? '#09090B' : '#FFFFFF'} />
        </View>

        <Text style={[styles.heroValue, { color: isDarkMode ? '#09090B' : '#FFFFFF' }]}>₹{totalSalesRevenue.toLocaleString('en-IN')}</Text>
        <Text style={[styles.heroSubtitle, { color: isDarkMode ? 'rgba(9, 9, 11, 0.7)' : 'rgba(255, 255, 255, 0.85)' }]}>
          Total Sales Revenue • {invoices.length} Orders
        </Text>
      </TouchableOpacity>

      {/* Grid Stat Cards */}
      <View style={styles.grid}>
        <StatCard
          title="Catalog SKUs"
          value={products.length}
          subtitle={`${outOfStockCount} Out of stock`}
          icon={<IconifyIcon name="lucide:box" size={18} color={colors.primary} />}
        />
        <StatCard
          title="Vendors"
          value={suppliers.length}
          subtitle="Registered Suppliers"
          icon={<IconifyIcon name="lucide:truck" size={18} color={colors.primary} />}
        />
      </View>

      <View style={styles.grid}>
        <StatCard
          title="CRM Customers"
          value={customers.length}
          subtitle="Active Profiles"
          icon={<IconifyIcon name="lucide:users" size={18} color={colors.primary} />}
        />
        <StatCard
          title="Low Stock"
          value={lowStockItems.length}
          subtitle="Needs Reorder"
          icon={<IconifyIcon name="lucide:alert-triangle" size={18} color={colors.danger} />}
        />
      </View>

      {/* Low Stock Warning Alert */}
      {lowStockItems.length > 0 && (
        <Card style={[styles.alertCard, { backgroundColor: colors.warningLight, borderColor: colors.warning }]}>
          <View style={styles.alertHeader}>
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <IconifyIcon name="lucide:alert-triangle" size={16} color={colors.danger} />
              <Text style={[styles.alertTitle, { color: colors.danger, marginLeft: 6 }]}>
                Low Stock Warning ({lowStockItems.length} SKUs)
              </Text>
            </View>
          </View>
          <Text style={[styles.alertText, { color: colors.text }]}>
            {outOfStockCount > 0
              ? `${outOfStockCount} items are completely out of stock!`
              : `${lowStockItems.length} items reached minimum reorder levels.`}
          </Text>
          <TouchableOpacity
            style={styles.alertAction}
            onPress={() => navigation.navigate('Inventory')}
          >
            <Text style={[styles.alertActionText, { color: colors.primary }]}>View Inventory →</Text>
          </TouchableOpacity>
        </Card>
      )}

      {/* Quick Action Buttons */}
      <Card style={styles.sectionCard}>
        <Text style={[styles.sectionTitle, { color: colors.text }]}>Quick Actions</Text>
        <View style={styles.actionRow}>
          <Button
            title="+ POS Bill"
            variant="primary"
            size="sm"
            style={styles.actionBtn}
            onPress={() => navigation.navigate('Billing')}
          />
          <Button
            title="+ Product"
            variant="secondary"
            size="sm"
            style={styles.actionBtn}
            onPress={() => navigation.navigate('Products')}
          />
          <Button
            title="Stock Check"
            variant="outline"
            size="sm"
            style={styles.actionBtn}
            onPress={() => navigation.navigate('Inventory')}
          />
        </View>
      </Card>

      {/* Recent Invoices Feed */}
      <Card style={styles.sectionCard}>
        <View style={styles.sectionHeader}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>Recent Billing Transactions</Text>
          <TouchableOpacity onPress={() => navigation.navigate('Billing')}>
            <Text style={[styles.linkText, { color: colors.primary }]}>View POS →</Text>
          </TouchableOpacity>
        </View>

        {recentInvoices.length === 0 ? (
          <Text style={[styles.emptyText, { color: colors.textTertiary }]}>
            No sales recorded yet. Click "+ POS Bill" to create your first invoice.
          </Text>
        ) : (
          recentInvoices.map((inv) => (
            <View key={inv.id} style={[styles.invoiceRow, { borderBottomColor: colors.divider }]}>
              <View>
                <Text style={[styles.invNumber, { color: colors.text }]}>{inv.invoiceNumber}</Text>
                <Text style={[styles.invCustomer, { color: colors.textSecondary }]}>
                  {inv.customerName} • {inv.date}
                </Text>
              </View>
              <View style={{ alignItems: 'flex-end' }}>
                <Text style={[styles.invAmount, { color: colors.text }]}>₹{inv.totalAmount.toFixed(2)}</Text>
                <Badge
                  label={inv.status}
                  variant={
                    inv.status === 'Paid'
                      ? 'success'
                      : inv.status === 'Pending'
                      ? 'warning'
                      : 'danger'
                  }
                />
              </View>
            </View>
          ))
        )}
      </Card>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  contentContainer: {
    padding: 16,
    paddingBottom: 80,
  },
  locationContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  locationText: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.8,
    marginLeft: 4,
  },
  searchBar: {
    height: 44,
    borderRadius: 22,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    marginBottom: 16,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    marginLeft: 8,
  },
  heroCard: {
    borderRadius: 20,
    padding: 20,
    marginBottom: 16,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.15,
    shadowRadius: 12,
    elevation: 4,
  },
  heroHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  heroIconBadge: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255, 255, 255, 0.25)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroValue: {
    color: '#FFFFFF',
    fontSize: 32,
    fontWeight: '900',
    letterSpacing: -0.5,
  },
  heroSubtitle: {
    color: 'rgba(255, 255, 255, 0.85)',
    fontSize: 13,
    fontWeight: '500',
    marginTop: 4,
  },
  alertCard: {
    marginBottom: 12,
  },
  alertHeader: {
    marginBottom: 4,
  },
  alertTitle: {
    fontSize: 14,
    fontWeight: '700',
  },
  alertText: {
    fontSize: 13,
    marginTop: 2,
  },
  alertAction: {
    marginTop: 8,
  },
  alertActionText: {
    fontSize: 13,
    fontWeight: '700',
  },
  grid: {
    flexDirection: 'row',
    marginHorizontal: -4,
    marginBottom: 4,
  },
  sectionCard: {
    marginTop: 12,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    marginBottom: 12,
  },
  linkText: {
    fontSize: 13,
    fontWeight: '600',
  },
  actionRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  actionBtn: {
    flex: 1,
    marginHorizontal: 3,
  },
  invoiceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
    borderBottomWidth: 1,
  },
  invNumber: {
    fontSize: 14,
    fontWeight: '700',
  },
  invCustomer: {
    fontSize: 12,
    marginTop: 2,
  },
  invAmount: {
    fontSize: 15,
    fontWeight: '800',
    marginBottom: 4,
  },
  emptyText: {
    fontSize: 13,
    textAlign: 'center',
    marginVertical: 16,
  },
});
