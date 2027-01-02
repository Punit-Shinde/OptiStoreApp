import React from 'react';
import { ActivityIndicator, TouchableOpacity, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import { Text } from './Text';
import { useTranslate } from '../../lib/translate';
import { useStyles } from '../../styles/useStyles';
import { useMutation } from '../../stores/useMutation';

export type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'destructive' | 'ghost';
export type ButtonSize = 'sm' | 'md' | 'lg';

export interface ButtonProps {
  title: string;
  /** Return the promise of a save: the button then locks and shows a spinner until it is done */
  onPress?: () => unknown;
  variant?: ButtonVariant;
  size?: ButtonSize;
  disabled?: boolean;
  loading?: boolean;
  style?: StyleProp<ViewStyle>;
  textStyle?: StyleProp<TextStyle>;
  icon?: React.ReactNode;
  /** For titles that are only a symbol */
  accessibilityLabel?: string;
  ref?: React.Ref<React.ComponentRef<typeof TouchableOpacity>>;
}

export const Button: React.FC<ButtonProps> = ({
  title,
  onPress,
  variant = 'primary',
  size = 'md',
  disabled = false,
  loading = false,
  style,
  textStyle,
  icon,
  accessibilityLabel,
  ref,
}) => {
  const { s, colors } = useStyles();
  const tr = useTranslate();
  const { busy: saving, submit, isLocked } = useMutation();

  const handlePress = () => {
    // Two quick taps arrive before the button draws again
    if (isLocked()) return;
    const result = onPress?.() as Promise<unknown> | undefined;
    if (typeof result?.then === 'function') submit(() => result);
  };

  const busy = saving || loading;
  const box = {
    primary: s.buttonPrimary,
    secondary: s.buttonSecondary,
    outline: s.buttonOutline,
    destructive: s.buttonDestructive,
    ghost: s.buttonGhost,
  }[variant];
  const sizeBox = { sm: s.buttonSm, md: s.buttonMd, lg: s.buttonLg }[size];
  const sizeText = { sm: s.buttonTextSm, md: s.buttonTextMd, lg: s.buttonTextLg }[size];
  const solid = variant === 'primary' || variant === 'destructive';

  return (
    <TouchableOpacity
      ref={ref}
      activeOpacity={0.7}
      onPress={handlePress}
      disabled={disabled || busy}
      accessibilityRole="button"
      accessibilityLabel={tr(accessibilityLabel)}
      accessibilityState={{ disabled: disabled || busy, busy }}
      style={[s.button, sizeBox, box, disabled && !busy && s.buttonDisabled, style]}
    >
      {busy ? (
        <ActivityIndicator
          color={variant === 'primary' ? colors.onPrimary : solid ? colors.onStatus : colors.text}
          size="small"
        />
      ) : (
        icon
      )}
      <Text
        style={[
          s.buttonText,
          sizeText,
          solid && (variant === 'primary' ? s.textOnPrimary : s.textOnStatus),
          disabled && !busy && s.buttonTextDisabled,
          textStyle,
        ]}
      >
        {title}
      </Text>
    </TouchableOpacity>
  );
};
