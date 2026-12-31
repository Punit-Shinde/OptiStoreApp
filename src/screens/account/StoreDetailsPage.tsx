import React, { useState } from 'react';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { Input } from '../../components/ui/Input';
import { MoreOptions } from '../../components/ui/MoreOptions';
import { SelectField } from '../../components/ui/SelectField';
import { Text } from '../../components/ui/Text';
import { customAlert as Alert } from '../../lib/customAlert';
import { useAppStore } from '../../lib/store';
import { INDIAN_STATES } from '../../lib/taxEngine';
import { useFieldErrors } from '../../lib/useFieldErrors';
import { useStyles } from '../../styles/useStyles';

const STATES = INDIAN_STATES.map((state) => ({ value: state.code, label: state.name, detail: `Code ${state.code}` }));

export const StoreDetailsPage: React.FC = () => {
  const { businessProfile, updateBusinessProfile } = useAppStore();
  const { s } = useStyles();
  const { fail, field } = useFieldErrors();
  const [form, setForm] = useState({
    tradeName: businessProfile.tradeName || '',
    phone: businessProfile.phone || '',
    address: businessProfile.address || '',
    stateCode: businessProfile.stateCode || '',
    gstin: businessProfile.gstin || '',
    upiId: businessProfile.upiId || '',
    legalName: businessProfile.legalName || '',
    pan: businessProfile.pan || '',
    email: businessProfile.email || '',
    bankName: businessProfile.bankName || '',
    bankAccountNumber: businessProfile.bankAccountNumber || '',
    bankIfsc: businessProfile.bankIfsc || '',
  });
  const set = (key: keyof typeof form) => (value: string) => setForm((prev) => ({ ...prev, [key]: value }));

  const save = async () => {
    if (!form.tradeName.trim()) return fail('tradeName', 'Enter your store name.');
    const trimmed = Object.fromEntries(Object.entries(form).map(([key, value]) => [key, value.trim()])) as typeof form;
    try {
      await updateBusinessProfile({
        ...trimmed,
        gstin: trimmed.gstin.toUpperCase(),
        pan: trimmed.pan.toUpperCase(),
        bankIfsc: trimmed.bankIfsc.toUpperCase(),
        stateName: INDIAN_STATES.find((state) => state.code === trimmed.stateCode)?.name || 'State',
      });
      Alert.alert('Store Details Saved', 'New bills will use these details. Old bills stay as they were.');
    } catch (err: any) {
      Alert.alert('Store Details Not Saved', err?.message || 'Please try again.');
    }
  };

  return (
    <Card>
      <Text style={s.pageNote}>These details are used on your bills.</Text>
      <Input label="Store Name *" value={form.tradeName} {...field('tradeName', set('tradeName'))} />
      <Input label="Phone Number" value={form.phone} onChangeText={set('phone')} keyboardType="phone-pad" />
      <Input label="Address" value={form.address} onChangeText={set('address')} multiline numberOfLines={2} />
      <SelectField
        label="State"
        value={form.stateCode}
        options={STATES}
        onChangeText={set('stateCode')}
        helperText="Decides which GST your bills charge"
      />
      <Input
        label="GSTIN"
        value={form.gstin}
        onChangeText={set('gstin')}
        autoCapitalize="characters"
        placeholder="27AAAAA0000A1Z5"
      />
      <Input
        label="UPI ID"
        value={form.upiId}
        onChangeText={set('upiId')}
        autoCapitalize="none"
        placeholder="store@upi"
        helperText="Shows a payment QR code when you bill"
      />
      <MoreOptions title="Company and bank details">
        <Input label="Legal Company Name" value={form.legalName} onChangeText={set('legalName')} />
        <Input
          label="PAN"
          value={form.pan}
          onChangeText={set('pan')}
          autoCapitalize="characters"
          placeholder="AAAAA0000A"
        />
        <Input
          label="Store Email"
          value={form.email}
          onChangeText={set('email')}
          keyboardType="email-address"
          autoCapitalize="none"
        />
        <Input label="Bank Name" value={form.bankName} onChangeText={set('bankName')} />
        <Input
          label="Account Number"
          value={form.bankAccountNumber}
          onChangeText={set('bankAccountNumber')}
          keyboardType="numeric"
        />
        <Input label="IFSC Code" value={form.bankIfsc} onChangeText={set('bankIfsc')} autoCapitalize="characters" />
      </MoreOptions>
      <Button title="Save" onPress={save} style={s.mt8} />
    </Card>
  );
};
