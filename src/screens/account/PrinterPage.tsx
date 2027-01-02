import React from 'react';
import { ScrollView } from 'react-native';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { IconifyIcon } from '../../components/ui/IconifyIcon';
import { Modal } from '../../components/ui/Modal';
import { MoreOptions } from '../../components/ui/MoreOptions';
import { Tabs } from '../../components/ui/Tabs';
import { Text } from '../../components/ui/Text';
import {
  executePrintOrSpool,
  generateTestReceipt,
  type PaperWidth,
  type RupeeSymbolMode,
} from '../../lib/printerEngine';
import { useAppStore } from '../../lib/store';
import { accountStyles as styles } from '../../styles/screens/account';
import { useStyles } from '../../styles/useStyles';
import { useFields } from '../../stores/useFields';

/** Each choice is saved as soon as it is tapped. */
export const PrinterPage: React.FC = () => {
  const { businessProfile, printerConfig, updatePrinterConfig } = useAppStore(
    'businessProfile',
    'printerConfig',
    'updatePrinterConfig',
  );
  const { s, colors } = useStyles();
  const [{ receipt }, { receipt: setReceipt }] = useFields(() => ({
    receipt: '',
  }));

  return (
    <Card>
      <Text style={s.pageNote}>Bills are sent to the thermal printer app on your phone.</Text>
      <Text style={s.fieldTitle}>Paper size</Text>
      <Tabs<PaperWidth>
        options={[
          { value: '58mm', label: '58mm (small)' },
          { value: '80mm', label: '80mm (wide)' },
        ]}
        value={printerConfig.paperWidth}
        onChange={(paperWidth) => updatePrinterConfig({ paperWidth, columnWidth: paperWidth === '58mm' ? 32 : 48 })}
      />
      <MoreOptions title="More printer options">
        <Text style={s.fieldTitle}>Rupee sign</Text>
        <Tabs<RupeeSymbolMode>
          options={[
            { value: 'fallback_rs', label: 'Rs. (safe)' },
            { value: 'wpc1252', label: '₹' },
          ]}
          value={printerConfig.rupeeSymbolMode}
          onChange={(rupeeSymbolMode) => updatePrinterConfig({ rupeeSymbolMode })}
        />
        <Text style={[s.fieldTitle, s.mt14]}>Blank lines at the end</Text>
        <Tabs
          options={['1', '2', '3', '4', '5', '6'].map((n) => ({ value: n, label: n }))}
          value={String(printerConfig.feedLines)}
          onChange={(lines) => updatePrinterConfig({ feedLines: Number(lines) })}
        />
      </MoreOptions>
      <Button
        title="Print Test Bill"
        variant="outline"
        icon={<IconifyIcon name="lucide:printer" size={16} color={colors.text} />}
        onPress={() => setReceipt(generateTestReceipt(businessProfile, printerConfig))}
        style={s.mt12}
      />

      <Modal visible={!!receipt} title="Test Bill" onClose={() => setReceipt('')}>
        <ScrollView horizontal style={s.receiptPaper} contentContainerStyle={styles.receipt}>
          <Text style={styles.receiptText}>{receipt}</Text>
        </ScrollView>
        <Button
          title="Send to Printer App"
          style={s.mt14}
          onPress={async () => {
            setReceipt('');
            await executePrintOrSpool(receipt, printerConfig);
          }}
        />
      </Modal>
    </Card>
  );
};
