import React from 'react';
import { View, TouchableOpacity, StyleSheet } from 'react-native';
import { Text, TextInput } from './Text';
import { useAppStore } from '../../lib/store';

interface Props {
  value: string;
  onChange: (value: string) => void;
  /** Extra one-tap amounts, for example [10, 50]. */
  quickAdds?: number[];
}

/** Large − value + control. The number can still be typed for big quantities. */
export const QtyStepper: React.FC<Props> = ({ value, onChange, quickAdds = [] }) => {
  const { colors } = useAppStore();
  const bump = (delta: number) => onChange(String(Math.max(1, (parseInt(value, 10) || 0) + delta)));
  const btn = [styles.btn, { backgroundColor: colors.border }];

  return (
    <View style={styles.container}>
      <View style={styles.row}>
        <TouchableOpacity style={btn} onPress={() => bump(-1)} accessibilityRole="button" accessibilityLabel="Decrease quantity">
          <Text style={[styles.sign, { color: colors.text }]}>−</Text>
        </TouchableOpacity>
        <TextInput
          style={[styles.value, { color: colors.text }]}
          value={value}
          onChangeText={(v) => onChange(v.replace(/\D/g, ''))}
          keyboardType="number-pad"
          selectTextOnFocus
          accessibilityLabel="Quantity"
        />
        <TouchableOpacity style={btn} onPress={() => bump(1)} accessibilityRole="button" accessibilityLabel="Increase quantity">
          <Text style={[styles.sign, { color: colors.text }]}>+</Text>
        </TouchableOpacity>
      </View>
      {quickAdds.length > 0 && (
        <View style={styles.quickRow}>
          {quickAdds.map((n) => (
            <TouchableOpacity key={n} style={[styles.quick, { backgroundColor: colors.border }]} onPress={() => bump(n)} accessibilityRole="button">
              <Text style={[styles.quickText, { color: colors.text }]}>+{n}</Text>
            </TouchableOpacity>
          ))}
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: { gap: 10, marginBottom: 14 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 16 },
  btn: { width: 52, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center' },
  sign: { fontSize: 24, fontWeight: '700', lineHeight: 28 },
  value: { width: 96, fontSize: 28, fontWeight: '800', textAlign: 'center', paddingVertical: 4 },
  quickRow: { flexDirection: 'row', justifyContent: 'center', gap: 8 },
  quick: { minWidth: 56, minHeight: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  quickText: { fontSize: 13, fontWeight: '700' },
});
