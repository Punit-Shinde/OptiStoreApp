import React, { useEffect, useRef } from 'react';
import { View, type StyleProp, type TextInputProps, type TextStyle, type ViewStyle } from 'react-native';
import { TextInput as PaperTextInput } from 'react-native-paper';
import { Text } from './Text';
import { useTranslate } from '../../lib/translate';
import { useStyles } from '../../styles/useStyles';

export interface InputProps extends TextInputProps {
  label: string;
  error?: string;
  /** Changes each time a save fails on this field, so the cursor goes back to it */
  errorKey?: number;
  helperText?: string;
  containerStyle?: StyleProp<ViewStyle>;
  style?: StyleProp<TextStyle>;
}

/** Outlined form field. The label moves onto the border, and an error shows underneath. */
export const Input: React.FC<InputProps> = ({ label, error, errorKey, helperText, containerStyle, style, ...rest }) => {
  const { s, colors } = useStyles();
  const tr = useTranslate();
  const inputRef = useRef<any>(null);

  useEffect(() => {
    if (errorKey) inputRef.current?.focus();
  }, [errorKey]);

  return (
    <View style={[s.field, containerStyle]}>
      <PaperTextInput
        ref={inputRef}
        mode="outlined"
        label={tr(label)}
        error={Boolean(error)}
        textColor={rest.editable === false ? colors.textSecondary : colors.text}
        placeholderTextColor={colors.textTertiary}
        outlineStyle={s.fieldOutline}
        accessibilityLabel={tr(label)}
        {...(rest as any)}
        placeholder={tr(rest.placeholder)}
        style={[s.fieldInput, style]}
      />
      {error ? (
        <Text style={s.fieldError} accessibilityLiveRegion="polite">
          {error}
        </Text>
      ) : helperText ? (
        <Text style={s.fieldHelper}>{helperText}</Text>
      ) : null}
    </View>
  );
};
