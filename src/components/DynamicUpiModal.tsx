import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  Modal,
  SafeAreaView,
  ScrollView,
} from 'react-native';
import QRCode from 'react-native-qrcode-svg';
import { useAppStore } from '../lib/store';
import { eyebrow } from '../lib/theme';
import { IconifyIcon } from './ui/IconifyIcon';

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
  const { colors } = useAppStore();
  const [utrNumber, setUtrNumber] = useState('');

  const amountRupees = (amountPaise / 100).toFixed(2);
  const safeVpa = vpa.trim();
  const safePayee = payeeName.trim() || 'Store Counter';

  // NPCI Official UPI Intent Payload Specification
  const upiPayload = `upi://pay?pa=${safeVpa}&pn=${encodeURIComponent(
    safePayee
  )}&am=${amountRupees}&cu=INR&tn=${encodeURIComponent(`Bill ${invoiceNumber}`)}`;

  const handleConfirm = () => {
    const finalRef = utrNumber.trim() || 'MANUAL_VERIFIED';
    onPaymentConfirmed(finalRef);
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <SafeAreaView style={styles.modalWrapper}>
          <View style={[styles.modalCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            {/* Header */}
            <View style={styles.header}>
              <View style={styles.headerLeft}>
                <View style={[styles.upiIconBadge, { backgroundColor: colors.primaryLight }]}>
                  <IconifyIcon name="lucide:qr-code" size={20} color={colors.primary} />
                </View>
                <View>
                  <Text style={[styles.headerTitle, { color: colors.text }]}>Dynamic UPI QR</Text>
                  <Text style={[styles.headerSub, { color: colors.textSecondary }]}>
                    Scan via PhonePe, GPay, Paytm or BHIM
                  </Text>
                </View>
              </View>

              <TouchableOpacity style={styles.closeBtn} onPress={onClose} activeOpacity={0.7}>
                <Text style={[styles.closeBtnText, { color: colors.textSecondary }]}>✕</Text>
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
              {/* Amount Display */}
              <View style={[styles.amountCard, { backgroundColor: colors.inputBg, borderColor: colors.border, borderWidth: 1 }]}>
                <Text style={[styles.amountLabel, { color: colors.textSecondary }]}>TOTAL AMOUNT PAYABLE</Text>
                <Text style={[styles.amountVal, { color: colors.text }]}>₹{amountRupees}</Text>
                <Text style={[styles.vpaSub, { color: colors.textSecondary }]}>
                  VPA: <Text style={{ fontWeight: '800', color: colors.text }}>{safeVpa || 'Not set'}</Text>
                </Text>
              </View>

              {/* 240x240 SVG QR Code with white padding */}
              <View style={styles.qrContainer}>
                {safeVpa ? (
                  <View style={[styles.qrWrapper, { borderColor: colors.border, borderWidth: 1 }]}>
                    <QRCode
                      value={upiPayload}
                      size={220}
                      color="#09090B"
                      backgroundColor="#FFFFFF"
                      quietZone={10}
                    />
                  </View>
                ) : (
                  <Text style={[styles.invoiceNotice, { color: colors.warning, textAlign: 'center' }]}>
                    Add your UPI ID in Store Settings to show a QR code here. Until then, use your own shop QR.
                  </Text>
                )}
                <Text style={[styles.invoiceNotice, { color: colors.textSecondary }]}>
                  Invoice: <Text style={{ fontWeight: '700', color: colors.text }}>{invoiceNumber}</Text>
                </Text>
              </View>

              {/* UTR Input Field */}
              <View style={styles.inputSection}>
                <Text style={[styles.inputLabel, { color: colors.text }]}>
                  UPI Transaction ID / UTR Number (Optional)
                </Text>
                <View style={[styles.inputBox, { backgroundColor: colors.inputBg, borderColor: colors.border }]}>
                  <IconifyIcon name="lucide:hash" size={16} color={colors.textSecondary} />
                  <TextInput
                    placeholder="Enter 12-digit UTR from customer phone"
                    placeholderTextColor={colors.textSecondary}
                    value={utrNumber}
                    onChangeText={setUtrNumber}
                    keyboardType="numeric"
                    maxLength={16}
                    style={[styles.textInput, { color: colors.text }]}
                  />
                  {utrNumber ? (
                    <TouchableOpacity onPress={() => setUtrNumber('')}>
                      <Text style={{ color: colors.textSecondary, fontWeight: '700' }}>✕</Text>
                    </TouchableOpacity>
                  ) : null}
                </View>
              </View>

              {/* Actions */}
              <View style={styles.actionsGroup}>
                {/* 1. Payment Received (Emerald CTA) */}
                <TouchableOpacity
                  style={[styles.ctaButton, { backgroundColor: colors.success }]}
                  activeOpacity={0.85}
                  onPress={handleConfirm}
                >
                  <IconifyIcon name="lucide:check-circle-2" size={18} color="#FFFFFF" />
                  <Text style={styles.ctaButtonText}>✓ Payment Received</Text>
                </TouchableOpacity>

                {/* 2. Network Lag: Mark Pending (Amber Outline) */}
                <TouchableOpacity
                  style={[styles.pendingButton, { borderColor: colors.warning, backgroundColor: 'transparent' }]}
                  activeOpacity={0.85}
                  onPress={onMarkPending}
                >
                  <IconifyIcon name="lucide:clock" size={16} color={colors.warning} />
                  <Text style={[styles.pendingButtonText, { color: colors.warning }]}>
                    ⏳ Network Lag: Mark Pending
                  </Text>
                </TouchableOpacity>
              </View>
            </ScrollView>
          </View>
        </SafeAreaView>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.65)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  modalWrapper: {
    width: '100%',
    maxWidth: 420,
  },
  modalCard: {
    borderRadius: 20,
    borderWidth: 1,
    overflow: 'hidden',
    maxHeight: '90%',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(150, 150, 150, 0.15)',
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  upiIconBadge: {
    width: 38,
    height: 38,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: '800',
  },
  headerSub: {
    fontSize: 11,
    marginTop: 1,
  },
  closeBtn: {
    padding: 6,
  },
  closeBtnText: {
    fontSize: 18,
    fontWeight: '800',
  },
  content: {
    padding: 18,
    alignItems: 'center',
  },
  amountCard: {
    width: '100%',
    padding: 12,
    borderRadius: 12,
    alignItems: 'center',
    marginBottom: 16,
  },
  amountLabel: {
    ...eyebrow,
  },
  amountVal: {
    fontSize: 26,
    fontWeight: '900',
    marginTop: 2,
  },
  vpaSub: {
    fontSize: 12,
    marginTop: 3,
  },
  qrContainer: {
    alignItems: 'center',
    marginBottom: 16,
  },
  qrWrapper: {
    padding: 12,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    shadowColor: '#000',
    shadowOpacity: 0.1,
    shadowRadius: 10,
    elevation: 4,
  },
  invoiceNotice: {
    fontSize: 12,
    marginTop: 8,
  },
  inputSection: {
    width: '100%',
    marginBottom: 16,
  },
  inputLabel: {
    fontSize: 12,
    fontWeight: '700',
    marginBottom: 6,
  },
  inputBox: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    height: 44,
  },
  textInput: {
    flex: 1,
    marginLeft: 8,
    fontSize: 13,
  },
  actionsGroup: {
    width: '100%',
    gap: 10,
  },
  ctaButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 13,
    borderRadius: 12,
    gap: 8,
  },
  ctaButtonText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '800',
  },
  pendingButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1.5,
    gap: 8,
  },
  pendingButtonText: {
    fontSize: 13.5,
    fontWeight: '800',
  },
});
