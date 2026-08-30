import React from 'react';
import {
  TouchableOpacity,
  Text,
  StyleSheet,
  ActivityIndicator,
  type StyleProp,
  type ViewStyle,
  type TextStyle,
} from 'react-native';
import { useAppStore } from '../../lib/store';

export type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'destructive';
export type ButtonSize = 'sm' | 'md' | 'lg';

export interface ButtonProps {
  title: string;
  onPress: () => void;
  variant?: ButtonVariant;
  size?: ButtonSize;
  disabled?: boolean;
  loading?: boolean;
  style?: StyleProp<ViewStyle>;
  textStyle?: StyleProp<TextStyle>;
  icon?: React.ReactNode;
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
}: ButtonProps) => {
  const { colors } = useAppStore();

  const getVariantStyles = () => {
    switch (variant) {
      case 'secondary':
        return { bg: colors.surfaceElevated, border: colors.border, text: colors.text };
      case 'outline':
        return { bg: 'transparent', border: colors.primary, text: colors.primary };
      case 'destructive':
        return { bg: colors.danger, border: colors.danger, text: '#FFFFFF' };
      case 'primary':
      default:
        return { bg: colors.primary, border: colors.primary, text: '#FFFFFF' };
    }
  };

  const getSizePadding = () => {
    switch (size) {
      case 'sm':
        return { paddingVertical: 8, paddingHorizontal: 12, fontSize: 13 };
      case 'lg':
        return { paddingVertical: 14, paddingHorizontal: 20, fontSize: 16 };
      case 'md':
      default:
        return { paddingVertical: 11, paddingHorizontal: 16, fontSize: 14 };
    }
  };

  const vStyles = getVariantStyles();
  const sStyles = getSizePadding();

  return (
    <TouchableOpacity
      activeOpacity={0.7}
      onPress={onPress}
      disabled={disabled || loading}
      style={[
        styles.button,
        {
          backgroundColor: disabled ? colors.border : vStyles.bg,
          borderColor: disabled ? colors.border : vStyles.border,
          paddingVertical: sStyles.paddingVertical,
          paddingHorizontal: sStyles.paddingHorizontal,
        },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={vStyles.text} size="small" />
      ) : (
        <>
          {icon}
          <Text
            style={[
              styles.text,
              { color: disabled ? colors.textTertiary : vStyles.text, fontSize: sStyles.fontSize },
              icon ? { marginLeft: 8 } : null,
              textStyle,
            ]}
          >
            {title}
          </Text>
        </>
      )}
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  button: {
    borderRadius: 12,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: {
    fontWeight: '600',
    textAlign: 'center',
  },
});
