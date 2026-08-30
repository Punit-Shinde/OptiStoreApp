import React from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity } from 'react-native';
import { useAppStore } from '../lib/store';
import { Card } from '../components/ui/Card';
import { StatCard } from '../components/ui/StatCard';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';

export interface DashboardScreenProps {
  navigation: {
    navigate: (tab: any) => void;
  };
}

export const DashboardScreen: React.FC<DashboardScreenProps> = ({ navigation }: DashboardScreenProps) => {
  const { products, suppliers, customers, invoices, colors } = useAppStore();

  const totalSalesRevenue = invoices
    .filter((i) => i.status === 'Paid')
    .reduce((sum, i) => sum + i.totalAmount, 0);

  const lowStockItems = products.filter((p) => p.stockQuantity <= p.reorderLevel);
  const outOfStockCount = products.filter((p) => p.stockQuantity === 0).length;
  const recentInvoices = invoices.slice(0, 5);

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: colors.background }]}
      contentContainerStyle={styles.contentContainer}
      showsVerticalScrollIndicator={false}
    >
      {/* Header Banner */}
      <View style={styles.header}>
        <View>
          <Text style={[styles.welcomeTitle, { color: colors.text }]}>Dashboard Overview</Text>
          <Text style={[styles.welcomeSubtitle, { color: colors.textSecondary }]}>
            Enterprise stock & sales metrics
          </Text>
        </View>
        <Button
          title="+ New Sale"
          size="sm"
          onPress={() => navigation.navigate('Billing')}
        />
      </View>

      {/* Low Stock Warning Banner */}
      {lowStockItems.length > 0 && (
        <Card style={[styles.alertCard, { backgroundColor: colors.warningLight, borderColor: colors.warning }]}>
          <View style={styles.alertHeader}>
            <Text style={[styles.alertTitle, { color: colors.warning }]}>
              ⚠️ Low Stock Alert ({lowStockItems.length} SKUs)
            </Text>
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

      {/* Stat Cards Grid */}
      <View style={styles.grid}>
        <StatCard
          title="Total Sales"
          value={`₹${totalSalesRevenue.toFixed(0)}`}
          subtitle={`${invoices.length} Invoices`}
        />
        <StatCard
          title="Catalog SKUs"
          value={products.length}
          subtitle={`${outOfStockCount} Out of stock`}
        />
      </View>

      <View style={styles.grid}>
        <StatCard
          title="Suppliers"
          value={suppliers.length}
          subtitle="Registered Vendors"
        />
        <StatCard
          title="Customers"
          value={customers.length}
          subtitle="Active Profiles"
        />
      </View>

      {/* Quick Action Buttons */}
      <Card style={styles.sectionCard}>
        <Text style={[styles.sectionTitle, { color: colors.text }]}>Quick Actions</Text>
        <View style={styles.actionRow}>
          <Button
            title="Create Sale"
            variant="outline"
            size="sm"
            style={styles.actionBtn}
            onPress={() => navigation.navigate('Billing')}
          />
          <Button
            title="Add Product"
            variant="outline"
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
            No sales recorded yet. Click "+ New Sale" to create your first bill.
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
    paddingBottom: 32,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  welcomeTitle: {
    fontSize: 22,
    fontWeight: '800',
  },
  welcomeSubtitle: {
    fontSize: 13,
    marginTop: 2,
  },
  alertCard: {
    marginBottom: 16,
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
    marginBottom: 8,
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
    marginHorizontal: 4,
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
