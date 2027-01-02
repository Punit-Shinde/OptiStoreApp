import { Modal, StyleSheet, TouchableOpacity, View } from 'react-native';
import { CameraView } from 'expo-camera';
import { FIXED } from '../styles/global';
import { barcodeCameraStyles as styles } from '../styles/screens/barcodeCamera';
import { useStyles } from '../styles/useStyles';
import { IconifyIcon } from './ui/IconifyIcon';
import { Text } from './ui/Text';

interface BarcodeCameraProps {
  visible: boolean;
  /** False once a code is read, so one scan is not counted twice */
  scanning: boolean;
  onScanned: (result: { data: string }) => void;
  onClose: () => void;
}

/** Full screen camera that reads one product barcode */
export function BarcodeCamera({ visible, scanning, onScanned, onClose }: BarcodeCameraProps) {
  const { s } = useStyles();
  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <View style={[styles.cameraModalContainer, s.fillCamera]}>
        <View style={styles.cameraHeader}>
          <Text style={styles.cameraTitle}>Scan Barcode</Text>
          <TouchableOpacity
            style={styles.cameraCloseBtn}
            onPress={onClose}
            accessibilityRole="button"
            accessibilityLabel="Close"
          >
            <IconifyIcon name="lucide:x" size={22} color={FIXED.white} />
          </TouchableOpacity>
        </View>

        <CameraView
          style={StyleSheet.absoluteFill}
          facing="back"
          barcodeScannerSettings={{
            barcodeTypes: ['qr', 'ean13', 'ean8', 'upc_a', 'upc_e', 'code128', 'code39'],
          }}
          onBarcodeScanned={scanning ? onScanned : undefined}
        />
        <View style={styles.scannerOverlay}>
          <View style={styles.scannerTargetBox}>
            <View style={[styles.targetCorner, styles.targetTopLeft]} />
            <View style={[styles.targetCorner, styles.targetTopRight]} />
            <View style={[styles.targetCorner, styles.targetBottomLeft]} />
            <View style={[styles.targetCorner, styles.targetBottomRight]} />
          </View>
          <Text style={styles.scannerInstructionText}>Keep the barcode inside the box</Text>
        </View>
      </View>
    </Modal>
  );
}
