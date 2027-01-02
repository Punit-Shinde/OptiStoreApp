import { View } from 'react-native';
import { customersStyles as styles } from '../../styles/screens/customers';
import { LongList } from '../../components/ui/LongList';
import { Text } from '../../components/ui/Text';
import { Button } from '../../components/ui/Button';
import { RankChart } from '../../components/ui/Charts';
import { ContactListTools } from '../../components/khata/ContactListTools';
import { LoadArea } from '../../components/ui/LoadArea';
import { Skeleton } from '../../components/ui/Skeleton';
import { EmptyState } from '../../components/ui/EmptyState';
import { StatementModal } from '../../components/khata/StatementModal';
import { type Customer, useAppStore } from '../../lib/store';
import { tourScrollRef } from '../../lib/tourTargets';
import { useStyles } from '../../styles/useStyles';
import { CustomerCard } from './components/CustomerCard';
import { CustomerFormModal } from './components/CustomerFormModal';
import { KhataEntryModal } from './components/KhataEntryModal';
import { useCustomerList } from './hooks/useCustomerList';
import { useCustomerForm } from './hooks/useCustomerForm';
import { useKhataEntry } from './hooks/useKhataEntry';
import type { CustomersScreenProps } from './types';
import { typed, useFields } from '../../stores/useFields';

export function CustomersScreen({ hero, onKhataUpdated }: CustomersScreenProps) {
  const { customers } = useAppStore('customers');
  const { s } = useStyles();

  const customerList = useCustomerList({ onKhataUpdated });
  const customerForm = useCustomerForm(customerList);
  const khataEntry = useKhataEntry();
  const { isShown, shown, status, owing, view, setView, owingCount, loadDynamicBalances } = customerList;
  const { openAddModal } = customerForm;

  const [
    { expandedCustomerId, statementModalVisible, selectedContactForStatement },
    {
      expandedCustomerId: setExpandedCustomerId,
      statementModalVisible: setStatementModalVisible,
      selectedContactForStatement: setSelectedContactForStatement,
    },
  ] = useFields(() => ({
    expandedCustomerId: typed<string | null>(null),
    // Statement Ledger Modal
    statementModalVisible: false,
    selectedContactForStatement: typed<Customer | null>(null),
  }));

  const openStatementModal = (c: Customer) => {
    setSelectedContactForStatement(c);
    setStatementModalVisible(true);
  };

  return (
    <View style={[styles.container, s.fillCanvas]}>
      <LongList
        scrollRef={tourScrollRef('khata.scroll')}
        items={isShown ? shown : []}
        keyOf={(c) => c.id}
        renderItem={(c) => (
          <CustomerCard
            customer={c}
            customerList={customerList}
            khataEntry={khataEntry}
            customerForm={customerForm}
            isExpanded={expandedCustomerId === c.id}
            setExpandedCustomerId={setExpandedCustomerId}
            openStatementModal={openStatementModal}
          />
        )}
        contentStyle={styles.scrollContent}
        header={
          <View style={styles.listHead}>
            {hero}
            <View style={styles.header}>
              <Text style={[styles.title, s.text]}>Customers ({customers.length})</Text>
              <Button title="+ Add Customer" size="sm" onPress={openAddModal} />
            </View>
            {isShown && owing.length > 1 && (
              <RankChart
                title="Who owes the most"
                items={owing.map(({ customer, due }) => ({
                  id: customer.id,
                  label: customer.name,
                  value: due,
                  onPress: () => openStatementModal(customer),
                }))}
                emptyText=""
              />
            )}
          </View>
        }
        sticky={
          isShown && customers.length > 0 ? (
            <ContactListTools
              view={view}
              onChange={setView}
              placeholder="Search name, phone or GSTIN..."
              dueLabel={`Owes Money (${owingCount})`}
            />
          ) : undefined
        }
        empty={
          <LoadArea
            state={status}
            skeleton={<Skeleton avatar cards={Math.min(customers.length, 4)} />}
            onRetry={loadDynamicBalances}
          >
            {customers.length ? (
              <EmptyState
                icon="lucide:search"
                title="No Customers Found"
                description="Try another name or number, or show everyone."
                actionLabel="Show All"
                onAction={() => setView({ ...view, query: '', filter: 'all' })}
              />
            ) : (
              <EmptyState
                icon="lucide:users"
                illustration="customers"
                title="No customers added"
                description="Add your customers to give udhar and make GST bills."
                actionLabel="+ Add Customer"
                onAction={openAddModal}
              />
            )}
          </LoadArea>
        }
      />

      {/* Add / Edit Customer Profile Modal */}
      <CustomerFormModal customerForm={customerForm} />

      {/* Khata Entry Modal: payment received or credit given */}
      <KhataEntryModal khataEntry={khataEntry} />

      {/* Chronological Statement / Ledger Modal */}
      <StatementModal
        kind="customer"
        visible={statementModalVisible}
        contact={selectedContactForStatement}
        onClose={() => setStatementModalVisible(false)}
      />
    </View>
  );
}
