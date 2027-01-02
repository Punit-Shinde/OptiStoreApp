import { Card } from '../../../components/ui/Card';
import { accountingStyles as styles } from '../../../styles/screens/accounting';
import { View } from 'react-native';
import { Text } from '../../../components/ui/Text';
import { Button } from '../../../components/ui/Button';
import { formatPaise } from '../../../lib/utils';
import { computed } from '../../../styles/global';
import { SeriesChart } from '../../../components/ui/Charts';
import { Modal } from '../../../components/ui/Modal';
import { useAppStore } from '../../../lib/store';
import { useStyles } from '../../../styles/useStyles';
import type { AccountsSummary } from '../hooks/useAccountsSummary';
import type { Accounts } from '../hooks/useAccounts';
import { useFields } from '../../../stores/useFields';

interface GstSectionProps {
  summary: AccountsSummary;
  accounts: Accounts;
}

/** GST collected and paid, by HSN and by month */
export function GstSection({ summary, accounts }: GstSectionProps) {
  const { t, colors } = useAppStore('t', 'colors');
  const { s } = useStyles();
  const { hasGst, totalOutputGstPaise, gstCompareMax, claimablePaise, netGstLiabilityPaise } = summary;
  const { monthly, gstSummary } = accounts;

  const [{ gstModalVisible }, { gstModalVisible: setGstModalVisible }] = useFields(() => ({
    gstModalVisible: false,
  }));

  return (
    <>
      {/* 3. GST COMPLIANCE & INPUT TAX CREDIT (ITC) */}
      <Card style={[styles.sectionCard, s.fillCard]}>
        <View style={styles.sectionHeader}>
          <View style={s.fill}>
            <Text style={[styles.sectionTitle, s.text]}>GST Summary</Text>
            <Text style={[styles.sectionSub, s.textMuted]}>
              {hasGst
                ? 'GST you collected, less GST you paid on purchases'
                : 'Your store has no GSTIN, so new bills charge no GST and GST you paid cannot be claimed.'}
            </Text>
          </View>
          <Button title="See by HSN" variant="outline" size="sm" onPress={() => setGstModalVisible(true)} />
        </View>

        <View style={[s.gap10, s.mt6]}>
          <View style={s.gap4}>
            <View style={s.metricRowClean}>
              <Text style={s.metricRowLabel}>GST on sales</Text>
              <Text style={s.metricRowVal}>{formatPaise(totalOutputGstPaise)}</Text>
            </View>
            <View style={s.progressTrack}>
              <View
                style={[
                  s.progressFill,
                  s.fillPrimary,
                  computed.widthPercent(Math.round((totalOutputGstPaise / gstCompareMax) * 100)),
                ]}
              />
            </View>
          </View>

          <View style={s.gap4}>
            <View style={s.metricRowClean}>
              <Text style={s.metricRowLabel}>Less: GST paid on purchases</Text>
              <Text style={[s.metricRowVal, s.textSuccess]}>-{formatPaise(claimablePaise)}</Text>
            </View>
            <View style={s.progressTrack}>
              <View
                style={[
                  s.progressFill,
                  s.fillSuccess,
                  computed.widthPercent(Math.round((claimablePaise / gstCompareMax) * 100)),
                ]}
              />
            </View>
          </View>

          <View style={[styles.divider, s.fillBorder]} />

          <View style={s.metricRowClean}>
            <Text style={s.metricRowLabelStrong}>
              {netGstLiabilityPaise >= 0 ? t.accounting.gstPayable : 'Extra GST paid, use it next time'}
            </Text>
            <Text style={[styles.metricVal, s.weight800, s.size19, netGstLiabilityPaise >= 0 ? s.text : s.textSuccess]}>
              {formatPaise(Math.abs(netGstLiabilityPaise))}
            </Text>
          </View>
        </View>
      </Card>

      {monthly && (
        <SeriesChart
          title="GST by month"
          kind="column"
          labels={monthly.labels}
          titles={monthly.titles}
          series={[
            { name: 'Collected', color: colors.chart1, values: monthly.gstCollected },
            { name: 'Paid', color: colors.chart2, values: monthly.gstPaid },
          ]}
          summary="Last 6 months"
          emptyText="No GST in the last 6 months."
        />
      )}

      <Modal visible={gstModalVisible} title="GST by HSN (GSTR-1 Table 12)" onClose={() => setGstModalVisible(false)}>
        <View>
          {gstSummary.length === 0 ? (
            <Text style={[s.textCentre, s.p20, s.textMuted]}>No sales with GST in this period.</Text>
          ) : (
            gstSummary.map((hsn) => (
              <View key={hsn.hsn_code} style={[styles.hsnCard, s.fillElevated, s.line, s.border1]}>
                <View style={styles.hsnTopRow}>
                  <Text style={[styles.hsnCode, s.text]}>HSN: {hsn.hsn_code}</Text>
                  <Text style={[styles.hsnTaxable, s.textMuted]}>
                    Amount without GST: {formatPaise(hsn.taxable_amount)}
                  </Text>
                </View>
                <View style={styles.hsnTaxRow}>
                  <Text style={[styles.hsnTaxItem, s.textMuted]}>CGST: {formatPaise(hsn.cgst_total)}</Text>
                  <Text style={[styles.hsnTaxItem, s.textMuted]}>SGST: {formatPaise(hsn.sgst_total)}</Text>
                  {hsn.igst_total > 0 && (
                    <Text style={[styles.hsnTaxItem, s.textMuted]}>IGST: {formatPaise(hsn.igst_total)}</Text>
                  )}
                </View>
                <View style={[styles.hsnTotalRow, s.lineTop]}>
                  <Text style={[s.weight800, s.size12, s.text]}>Total GST:</Text>
                  <Text style={[s.weight800, s.size13, s.text, s.mono]}>{formatPaise(hsn.tax_total)}</Text>
                </View>
              </View>
            ))
          )}
        </View>
      </Modal>
    </>
  );
}
