import React from 'react';
import { View } from 'react-native';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { MoreOptions } from '../../components/ui/MoreOptions';
import { Text } from '../../components/ui/Text';
import type { AppFeatureFlags } from '../../lib/businessConfig';
import { useAppStore } from '../../lib/store';
import { useStyles } from '../../styles/useStyles';

const QUESTIONS: { title: string; text: string; needs?: keyof AppFeatureFlags }[] = [
  {
    title: 'How do I make a bill?',
    text: 'Open Billing and tap an item, search for it or scan its barcode. Then tap Take Payment, choose how the customer pays, and tap Finish Bill.',
  },
  {
    title: 'Why can I not take cash?',
    text: 'The cash drawer must be open first. Choose Cash from the menu, tap Open Cash Drawer and enter the cash you have in it.',
    needs: 'enableCashRegister',
  },
  {
    title: 'How do I sell on udhar?',
    text: 'In Billing, tap Select Khata and choose the customer. Then choose Khata when you take payment. When they pay you back, open Khata and tap Got Payment.',
    needs: 'enableKhataCRM',
  },
  {
    title: 'How do I take back an item?',
    text: 'Open Billing, then Past Bills. Open the bill and tap Return Items. The refund, stock and GST are updated for you.',
  },
  {
    title: 'How do I add stock?',
    text: 'Open Stock and tap Add Product. For a supplier bill, tap Scan Supplier Bill and check the items it reads. To correct a count, tap Change on the product.',
  },
  {
    title: 'How do I print a bill?',
    text: 'OptiStore sends bills to the printer app on your phone. Choose your paper size in Account > Printer and print a test bill first.',
  },
  {
    title: 'What if I lose this phone?',
    text: 'You can bring your records back only from a backup. Open Account > Backup and tap Back Up Now, then do it often.',
  },
  {
    title: 'I forgot my password',
    text: 'On the login page, tap Log In, then Forgot Password. You need the recovery code you were shown when you signed up.',
  },
];

interface Props {
  onShowGuide: () => void;
  onAskAssistant: () => void;
}

export const HelpPage: React.FC<Props> = ({ onShowGuide, onAskAssistant }) => {
  const { featureFlags } = useAppStore('featureFlags');
  const { s } = useStyles();
  return (
    <>
      <Card>
        <Text style={s.menuTitle}>New to OptiStore?</Text>
        <Text style={s.bodyText}>A short guide shows you how to add a product and make your first bill.</Text>
        <Button title="Show the Guide" variant="outline" onPress={onShowGuide} style={s.mt12} />
      </Card>
      <Card style={s.menu}>
        {QUESTIONS.filter(({ needs }) => !needs || featureFlags[needs]).map(({ title, text }, i) => (
          <View key={title} style={[s.helpRow, i > 0 && s.menuDivider]}>
            <MoreOptions title={title}>
              <Text style={[s.bodyText, s.mb10]}>{text}</Text>
            </MoreOptions>
          </View>
        ))}
      </Card>
      <Card>
        <Text style={s.menuTitle}>Ask about your store</Text>
        <Text style={s.bodyText}>
          The Store Assistant answers questions like &quot;today&apos;s sales&quot; or &quot;who owes me money&quot;.
        </Text>
        <Button title="Ask the Store Assistant" onPress={onAskAssistant} style={s.mt12} />
      </Card>
    </>
  );
};
