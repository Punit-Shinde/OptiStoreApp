import { View, TouchableOpacity, ScrollView } from 'react-native';
import { invoicesStyles as styles } from '../../../styles/screens/invoices';
import { IconifyIcon } from '../../../components/ui/IconifyIcon';
import { TextInput, Text } from '../../../components/ui/Text';
import { HIT_SLOP } from '../../../styles/global';
import { useAppStore } from '../../../lib/store';
import { useStyles } from '../../../styles/useStyles';
import type { BillList } from '../hooks/useBillList';

interface BillFiltersProps {
  billList: BillList;
}

/** Search and filters. Stays at the top while the list scrolls */
export function BillFilters({ billList }: BillFiltersProps) {
  const { colors } = useAppStore('colors');
  const { s } = useStyles();
  const {
    searchQuery,
    setSearchQuery,
    statusFilter,
    setStatusFilter,
    totalCount,
    todayCount,
    paidCount,
    pendingCount,
  } = billList;

  return (
    <View style={[styles.filterBar, s.fillCanvas]}>
      {/* Search Input Box */}
      <View style={[styles.searchBox, s.fillCard, s.lineInput]}>
        <IconifyIcon name="lucide:search" size={16} color={colors.textSecondary} />
        <TextInput
          placeholder="Search bill number, name or phone..."
          placeholderTextColor={colors.textSecondary}
          value={searchQuery}
          onChangeText={setSearchQuery}
          style={[styles.searchInput, s.text]}
        />
        {searchQuery.length > 0 && (
          <TouchableOpacity
            onPress={() => setSearchQuery('')}
            hitSlop={HIT_SLOP}
            accessibilityRole="button"
            accessibilityLabel="Clear search"
          >
            <IconifyIcon name="lucide:x" size={16} color={colors.textSecondary} />
          </TouchableOpacity>
        )}
      </View>

      {/* Filter Pills Scroll */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.pillsScroll}>
        <TouchableOpacity
          style={[styles.pillBtn, statusFilter === 'ALL' && s.fillSelected]}
          onPress={() => setStatusFilter('ALL')}
          activeOpacity={0.8}
          accessibilityRole="button"
          accessibilityState={{ selected: statusFilter === 'ALL' }}
        >
          <Text style={[styles.pillText, statusFilter === 'ALL' ? s.textSelected : s.text]}>
            All Bills ({totalCount})
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.pillBtn, statusFilter === 'TODAY' && s.fillSelected]}
          onPress={() => setStatusFilter('TODAY')}
          activeOpacity={0.8}
          accessibilityRole="button"
          accessibilityState={{ selected: statusFilter === 'TODAY' }}
        >
          <Text style={[styles.pillText, statusFilter === 'TODAY' ? s.textSelected : s.text]}>
            Today ({todayCount})
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.pillBtn, statusFilter === 'PAID' && s.noticeSuccess]}
          onPress={() => setStatusFilter('PAID')}
          activeOpacity={0.8}
          accessibilityRole="button"
          accessibilityState={{ selected: statusFilter === 'PAID' }}
        >
          <Text style={[styles.pillText, statusFilter === 'PAID' ? s.textSuccess : s.text]}>Paid ({paidCount})</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.pillBtn, statusFilter === 'PENDING' && s.noticeDanger]}
          onPress={() => setStatusFilter('PENDING')}
          activeOpacity={0.8}
          accessibilityRole="button"
          accessibilityState={{ selected: statusFilter === 'PENDING' }}
        >
          <Text style={[styles.pillText, statusFilter === 'PENDING' ? s.textDanger : s.text]}>
            Not Paid / Udhar ({pendingCount})
          </Text>
        </TouchableOpacity>
      </ScrollView>
    </View>
  );
}
