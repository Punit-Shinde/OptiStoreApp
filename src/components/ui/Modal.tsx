import React, { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  Modal as RNModal,
  View,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Text } from './Text';
import { IconifyIcon } from './IconifyIcon';
import { animated, computed, HIT_SLOP } from '../../styles/global';
import { useStyles } from '../../styles/useStyles';

export interface ModalProps {
  visible: boolean;
  title: string;
  onClose: () => void;
  children: React.ReactNode;
  /** Buttons shown before the close button */
  headerActions?: React.ReactNode;
  /** Stays below the scrolling content, such as a message box */
  footer?: React.ReactNode;
  /** Fills most of the screen whatever the content height */
  tall?: boolean;
  /** Set false when the child manages its own scrolling/flex layout */
  scrollable?: boolean;
  scrollRef?: React.RefObject<React.ComponentRef<typeof ScrollView> | null>;
  onContentSizeChange?: () => void;
}

export const Modal: React.FC<ModalProps> = ({
  visible,
  title,
  onClose,
  children,
  headerActions,
  footer,
  tall = false,
  scrollable = true,
  scrollRef,
  onContentSizeChange,
}: ModalProps) => {
  const { s, colors } = useStyles();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const [rendered, setRendered] = useState(visible);
  const slideY = useRef(new Animated.Value(visible ? height : 0)).current;
  const visibleRef = useRef(visible);
  const heightRef = useRef(height);
  visibleRef.current = visible;
  heightRef.current = height;

  useEffect(() => {
    const sheetDistance = heightRef.current;
    if (visible) {
      setRendered(true);
      slideY.setValue(sheetDistance);
      Animated.timing(slideY, {
        toValue: 0,
        duration: 240,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }).start();
    } else if (rendered) {
      Animated.timing(slideY, {
        toValue: sheetDistance,
        duration: 180,
        easing: Easing.in(Easing.cubic),
        useNativeDriver: true,
      }).start(() => {
        if (!visibleRef.current) setRendered(false);
      });
    }
  }, [visible]);

  return (
    <RNModal
      visible={rendered}
      transparent
      animationType="none"
      onRequestClose={onClose}
      statusBarTranslucent={true}
      navigationBarTranslucent={true}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={s.sheetOverlay}
      >
        <TouchableOpacity style={StyleSheet.absoluteFill} activeOpacity={1} onPress={onClose} />

        <Animated.View
          style={[
            s.sheet,
            tall && s.sheetTall,
            computed.padBottom(Math.max(insets.bottom, 12)),
            animated.slideUp(slideY),
          ]}
        >
          <View style={s.sheetHeader}>
            <Text style={s.sheetTitle} numberOfLines={2}>{title}</Text>
            {headerActions && <View style={s.sheetActions}>{headerActions}</View>}
            <TouchableOpacity
              style={s.sheetCloseBtn}
              onPress={onClose}
              hitSlop={HIT_SLOP}
              accessibilityRole="button"
              accessibilityLabel="Close"
            >
              <IconifyIcon name="lucide:x" size={20} color={colors.textSecondary} />
            </TouchableOpacity>
          </View>

          {scrollable ? (
            <ScrollView
              ref={scrollRef}
              onContentSizeChange={onContentSizeChange}
              style={[s.sheetBody, tall && s.fill]}
              contentContainerStyle={s.sheetBodyContent}
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
            >
              {children}
            </ScrollView>
          ) : (
            <View style={[s.sheetBody, s.fill]}>{children}</View>
          )}
          {footer}
        </Animated.View>
      </KeyboardAvoidingView>
    </RNModal>
  );
};
