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
import { cva, type VariantProps } from 'class-variance-authority';
import { useAppStore } from '../../lib/store';

export const buttonVariants = cva(
  'flex-row items-center justify-center rounded-xl border font-semibold transition-all',
  {
    variants: {
      variant: {
        primary: 'bg-indigo-600 border-indigo-600',
        secondary: 'bg-slate-800 border-slate-700',
        outline: 'bg-transparent border-indigo-500',
        destructive: 'bg-rose-600 border-rose-600',
        ghost: 'bg-transparent border-transparent',
      },
      size: {
        sm: 'py-2 px-3 text-xs',
        md: 'py-3 px-4 text-sm',
        lg: 'py-3.5 px-5 text-base',
      },
    },
    defaultVariants: {
      variant: 'primary',
      size: 'md',
    },
  }
);

export type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'destructive' | 'ghost';
export type ButtonSize = 'sm' | 'md' | 'lg';

export interface ButtonProps extends VariantProps<typeof buttonVariants> {
  title?: string;
  children?: React.ReactNode;
  onPress?: () => void;
  variant?: ButtonVariant;
  size?: ButtonSize;
  disabled?: boolean;
  loading?: boolean;
  style?: StyleProp<ViewStyle>;
  textStyle?: StyleProp<TextStyle>;
  icon?: React.ReactNode;
  className?: string;
}

export const Button: React.FC<ButtonProps> = ({
  title,
  children,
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

  const isDarkMode = colors.background === '#09090B' || colors.text === '#FAFAFA';

  const getVariantStyles = () => {
    switch (variant) {
      case 'secondary':
        return { bg: colors.surfaceElevated, border: colors.border, text: colors.text };
      case 'outline':
        return { bg: 'transparent', border: colors.border, text: colors.text };
      case 'destructive':
        return { bg: colors.danger, border: colors.danger, text: '#FFFFFF' };
      case 'ghost':
        return { bg: 'transparent', border: 'transparent', text: colors.text };
      case 'primary':
      default:
        return {
          bg: colors.primary,
          border: colors.primary,
          text: isDarkMode ? '#09090B' : '#FFFFFF',
        };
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
          {title ? (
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
          ) : (
            children
          )}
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
