import React, { useEffect } from 'react';
import { View, TouchableOpacity, Modal, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Text, TextInput } from './ui/Text';
import QRCode from 'react-native-qrcode-svg';
import { useAppStore } from '../lib/store';
import { FIXED, HIT_SLOP } from '../styles/global';
import { IconifyIcon } from './ui/IconifyIcon';
import { useStyles } from '../styles/useStyles';
import { dynamicUpiModalStyles as styles } from '../styles/screens/dynamicUpiModal';
import { useFields } from '../stores/useFields';

export interface DynamicUpiModalProps {
  visible: boolean;
  onClose: () => void;
  vpa: string;
  payeeName: string;
  amountPaise: number;
  invoiceNumber: string;
  onPaymentConfirmed: (upiRef: string) => void;
  onMarkPending: () => void;
}

export const DynamicUpiModal: React.FC<DynamicUpiModalProps> = ({
  visible,
  onClose,
  vpa,
  payeeName,
  amountPaise,
  invoiceNumber,
  onPaymentConfirmed,
  onMarkPending,
}) => {
  const { colors } = useAppStore('colors');
  const { s } = useStyles();
  const [{ utrNumber }, { utrNumber: setUtrNumber }] = useFields(() => ({
    utrNumber: '',
  }));
  // The last customer's payment number must not end up on the next bill
  useEffect(() => {
    if (visible) setUtrNumber('');
  }, [setUtrNumber, visible]);

  const amountRupees = (amountPaise / 100).toFixed(2);
  const safeVpa = vpa.trim();
  const safePayee = payeeName.trim() || 'Store Counter';

  // NPCI Official UPI Intent Payload Specification
  const upiPayload = `upi://pay?pa=${safeVpa}&pn=${encodeURIComponent(
    safePayee,
  )}&am=${amountRupees}&cu=INR&tn=${encodeURIComponent(`Bill ${invoiceNumber}`)}`;

  const handleConfirm = () => {
    const finalRef = utrNumber.trim() || 'MANUAL_VERIFIED';
    onPaymentConfirmed(finalRef);
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <SafeAreaView style={styles.modalWrapper}>
          <View style={[styles.modalCard, s.fillSurface, s.line]}>
            {/* Header */}
            <View style={[styles.header, s.divided]}>
              <View style={styles.headerLeft}>
                <View style={[styles.upiIconBadge, s.softPrimary]}>
                  <IconifyIcon name="lucide:qr-code" size={20} color={colors.primary} />
                </View>
                <View>
                  <Text style={[styles.headerTitle, s.text]}>Pay by UPI</Text>
                  <Text style={[styles.headerSub, s.textMuted]}>Scan with PhonePe, GPay, Paytm or BHIM</Text>
                </View>
              </View>

              <TouchableOpacity
                style={styles.closeBtn}
                hitSlop={HIT_SLOP}
                onPress={onClose}
                activeOpacity={0.7}
                accessibilityLabel="Close"
                accessibilityRole="button"
              >
                <IconifyIcon name="lucide:x" size={20} color={colors.textSecondary} />
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
              {/* Amount Display */}
              <View style={[styles.amountCard, s.fillInput, s.line, s.border1]}>
                <Text style={[styles.amountLabel, s.textMuted]}>AMOUNT TO PAY</Text>
                <Text style={[styles.amountVal, s.text]}>₹{amountRupees}</Text>
                <Text style={[styles.vpaSub, s.textMuted]}>
                  VPA: <Text style={[s.weight800, s.text]}>{safeVpa || 'Not set'}</Text>
                </Text>
              </View>

              {/* 240x240 SVG QR Code with white padding */}
              <View style={styles.qrContainer}>
                {safeVpa ? (
                  <View style={[styles.qrWrapper, s.shadowCard]}>
                    <QRCode
                      value={upiPayload}
                      size={220}
                      color={FIXED.ink}
                      backgroundColor={FIXED.white}
                      quietZone={10}
                    />
                  </View>
                ) : (
                  <Text style={[styles.invoiceNotice, s.textWarning, s.textCentre]}>
                    Add your UPI ID in Account, under Store Details, to show a QR code here. Until then, use your own
                    shop QR.
                  </Text>
                )}
                <Text style={[styles.invoiceNotice, s.textMuted]}>
                  Bill: <Text style={[s.weight700, s.text]}>{invoiceNumber}</Text>
                </Text>
              </View>

              {/* UTR Input Field */}
              <View style={styles.inputSection}>
                <Text style={[styles.inputLabel, s.text]}>UPI payment number, UTR (optional)</Text>
                <View style={[styles.inputBox, s.fillInput, s.line]}>
                  <IconifyIcon name="lucide:hash" size={16} color={colors.textSecondary} />
                  <TextInput
                    placeholder="12 digits from the customer's phone"
                    placeholderTextColor={colors.textSecondary}
                    value={utrNumber}
                    onChangeText={setUtrNumber}
                    keyboardType="numeric"
                    maxLength={16}
                    style={[styles.textInput, s.text]}
                  />
                  {utrNumber ? (
                    <TouchableOpacity
                      onPress={() => setUtrNumber('')}
                      hitSlop={HIT_SLOP}
                      accessibilityRole="button"
                      accessibilityLabel="Clear UTR number"
                    >
                      <Text style={[s.textMuted, s.weight700]}>✕</Text>
                    </TouchableOpacity>
                  ) : null}
                </View>
              </View>

              {/* Actions */}
              <View style={styles.actionsGroup}>
                {/* 1. Payment Received (Emerald CTA) */}
                <TouchableOpacity
                  style={[styles.ctaButton, s.fillSuccess]}
                  activeOpacity={0.85}
                  onPress={handleConfirm}
                  accessibilityRole="button"
                >
                  <IconifyIcon name="lucide:check-circle-2" size={18} color={colors.onStatus} />
                  <Text style={[styles.ctaButtonText, s.textOnStatus]}>Payment Received</Text>
                </TouchableOpacity>

                {/* 2. Save as Pending (Amber Outline) */}
                <TouchableOpacity
                  style={[styles.pendingButton, s.lineWarning, s.fillNone]}
                  activeOpacity={0.85}
                  onPress={onMarkPending}
                  accessibilityRole="button"
                >
                  <IconifyIcon name="lucide:clock" size={16} color={colors.warning} />
                  <Text style={[styles.pendingButtonText, s.textWarning]}>Not Paid Yet, Check Later</Text>
                </TouchableOpacity>
              </View>
            </ScrollView>
          </View>
        </SafeAreaView>
      </View>
    </Modal>
  );
};
