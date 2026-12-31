import React from 'react';
import { View, TouchableOpacity } from 'react-native';
import { Text, TextInput } from './Text';
import { useStyles } from '../../styles/useStyles';

interface Props {
  value: string;
  onChange: (value: string) => void;
  /** Extra one-tap amounts, for example [10, 50]. */
  quickAdds?: number[];
}

/** Large − value + control. The number can still be typed for big quantities. */
export const QtyStepper: React.FC<Props> = ({ value, onChange, quickAdds = [] }) => {
  const { s } = useStyles();
  const bump = (delta: number) => onChange(String(Math.max(1, (parseInt(value, 10) || 0) + delta)));

  return (
    <View style={s.stepper}>
      <View style={s.stepperRow}>
        <TouchableOpacity
          style={s.stepperButton}
          onPress={() => bump(-1)}
          accessibilityRole="button"
          accessibilityLabel="Decrease quantity"
        >
          <Text style={s.stepperSign}>−</Text>
        </TouchableOpacity>
        <TextInput
          style={s.stepperValue}
          value={value}
          onChangeText={(v) => onChange(v.replace(/\D/g, ''))}
          keyboardType="number-pad"
          selectTextOnFocus
          accessibilityLabel="Quantity"
        />
        <TouchableOpacity
          style={s.stepperButton}
          onPress={() => bump(1)}
          accessibilityRole="button"
          accessibilityLabel="Increase quantity"
        >
          <Text style={s.stepperSign}>+</Text>
        </TouchableOpacity>
      </View>
      {quickAdds.length > 0 && (
        <View style={s.stepperQuickRow}>
          {quickAdds.map((n) => (
            <TouchableOpacity key={n} style={s.stepperQuick} onPress={() => bump(n)} accessibilityRole="button">
              <Text style={s.stepperQuickText}>+{n}</Text>
            </TouchableOpacity>
          ))}
        </View>
      )}
    </View>
  );
};
