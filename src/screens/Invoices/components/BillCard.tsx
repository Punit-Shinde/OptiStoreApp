import { Card } from '../../../components/ui/Card';
import { invoicesStyles as styles } from '../../../styles/screens/invoices';
import { View, TouchableOpacity } from 'react-native';
import { IconifyIcon, type IconifyName } from '../../../components/ui/IconifyIcon';
import { Text } from '../../../components/ui/Text';
import { Badge } from '../../../components/ui/Badge';
import { BillStatus } from './BillStatus';
import { HIT_SLOP } from '../../../styles/global';
import { type Invoice, useAppStore } from '../../../lib/store';
import { cleanQty } from '../../../lib/sellable';
import { useStyles } from '../../../styles/useStyles';
import type { BillActions } from '../hooks/useBillActions';

const getModeIcon = (mode: string): IconifyName => {
  const m = mode.toLowerCase();
  if (m.includes('upi')) return 'lucide:qr-code';
  if (m.includes('cash')) return 'lucide:banknote';
  if (m.includes('split')) return 'lucide:layers';
  return 'lucide:users';
};

interface BillCardProps {
  bill: Invoice;
  billActions: BillActions;
}

/** One past bill with quick actions */
export function BillCard({ bill: inv, billActions }: BillCardProps) {
  const { colors } = useAppStore('colors');
  const { s } = useStyles();
  const { handleWhatsApp, handlePrint, setSelectedInvoice, setIsReceiptModalOpen } = billActions;

  const itemCount = cleanQty(inv.items.reduce((sum, item) => sum + item.quantity, 0));
  const itemsSummary = inv.items.map((i) => `${i.name} (${i.quantity})`).join(', ');

  return (
    <Card style={[styles.invoiceCard, s.fillSurface]}>
      {/* Top Row: Invoice # + Status Badge */}
      <View style={styles.cardTopRow}>
        <View style={styles.invNumberCluster}>
          <IconifyIcon name="lucide:receipt" size={18} color={colors.textSecondary} />
          <Text style={[styles.invoiceNumText, s.text]}>#{inv.invoiceNumber}</Text>
          {inv.channel && (
            <Badge
              label={inv.channel.toUpperCase()}
              variant={inv.channel === 'wholesale' ? 'primary' : 'neutral'}
              style={s.ml4}
            />
          )}
        </View>

        <BillStatus bill={inv} />
      </View>

      {/* Middle Row: Customer info, Date & Payment Mode */}
      <View style={styles.cardMidRow}>
        <View style={styles.customerCluster}>
          <IconifyIcon name="lucide:user" size={14} color={colors.textSecondary} />
          <Text asIs style={[styles.customerName, s.text]} numberOfLines={1}>
            {inv.customerName || 'Walk-in Customer'}
          </Text>
          {!!inv.customerPhone && <Text style={[styles.customerPhone, s.textMuted]}>• {inv.customerPhone}</Text>}
        </View>

        <Text style={[styles.invoiceDate, s.textMuted]}>{inv.date}</Text>
      </View>

      {/* Items preview preview snippet */}
      <Text style={[styles.itemsSummary, s.textMuted]} numberOfLines={1}>
        <Text style={[s.weight700, s.text]}>
          {itemCount} {itemCount === 1 ? 'item' : 'items'}:{' '}
        </Text>
        {itemsSummary}
      </Text>

      {/* Bottom Row: Amount & Action Buttons */}
      <View style={[styles.cardBottomRow, s.lineTop]}>
        <View>
          <View style={[s.row, s.gap4]}>
            <IconifyIcon name={getModeIcon(inv.paymentMethod)} size={12} color={colors.textSecondary} />
            <Text style={[styles.totalLabel, s.textMuted]}>{inv.paymentMethod.toUpperCase()}</Text>
          </View>
          <Text style={[styles.totalAmount, s.text]}>₹{inv.totalAmount.toFixed(2)}</Text>
        </View>

        {/* Actions Group */}
        <View style={styles.actionButtonsRow}>
          {!!inv.customerPhone && inv.status !== 'Cancelled' && (
            <TouchableOpacity
              style={[styles.miniActionBtn, s.softSuccess]}
              activeOpacity={0.7}
              onPress={() => handleWhatsApp(inv)}
              hitSlop={HIT_SLOP}
              accessibilityLabel="Share on WhatsApp"
              accessibilityRole="button"
            >
              <IconifyIcon name="lucide:message-circle" size={16} color={colors.success} />
            </TouchableOpacity>
          )}

          <TouchableOpacity
            style={[styles.miniActionBtn, s.fillButton]}
            activeOpacity={0.7}
            onPress={() => handlePrint(inv)}
            hitSlop={HIT_SLOP}
            accessibilityLabel="Print bill"
            accessibilityRole="button"
          >
            <IconifyIcon name="lucide:printer" size={16} color={colors.text} />
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.viewReceiptBtn, s.fillPrimary]}
            activeOpacity={0.8}
            onPress={() => {
              setSelectedInvoice(inv);
              setIsReceiptModalOpen(true);
            }}
            accessibilityRole="button"
          >
            <Text style={[styles.viewReceiptText, s.textOnPrimary]}>View Bill</Text>
            <IconifyIcon name="lucide:chevron-right" size={14} color={colors.onPrimary} />
          </TouchableOpacity>
        </View>
      </View>
    </Card>
  );
}
