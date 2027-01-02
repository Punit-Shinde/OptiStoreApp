import React, { useEffect, useRef } from 'react';
import {
  Animated,
  Easing,
  FlatList,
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
import { useKeyboardOverlap } from '../../lib/useKeyboardOverlap';
import { useStyles } from '../../styles/useStyles';
import { useFields } from '../../stores/useFields';
import { useTourRunning } from '../../lib/tours';

/** Rows below the children. Only the ones near the screen are drawn. */
export interface ModalList<T> {
  items: readonly T[];
  keyOf: (item: T) => string;
  renderItem: (item: T) => React.ReactElement;
}

export interface ModalProps<T = never> {
  visible: boolean;
  title: string;
  /** Before the title, such as the assistant button */
  headerIcon?: React.ReactNode;
  /** Makes the title a button that opens a list, such as the assistants */
  titleMenu?: {
    isOpen: boolean;
    label: string;
    onPress: () => void;
    ref?: React.Ref<React.ComponentRef<typeof View>>;
  };
  /** Small line under the title */
  status?: string;
  onClose: () => void;
  children?: React.ReactNode;
  /** Buttons shown before the close button */
  headerActions?: React.ReactNode;
  /** Stays below the scrolling content, such as a message box */
  footer?: React.ReactNode;
  /** Fills most of the screen whatever the content height */
  tall?: boolean;
  /** Fills the whole screen */
  fullScreen?: boolean;
  /** The page's own background behind the content, for content that brings its own boxes */
  pageBackground?: boolean;
  /** Set false when the child manages its own scrolling/flex layout */
  scrollable?: boolean;
  /** For lists that can grow long. The children stay above it. */
  list?: ModalList<T>;
  scrollRef?: React.Ref<React.ComponentRef<typeof ScrollView>>;
  onContentSizeChange?: () => void;
  /** Over the whole window, such as its tour */
  overlay?: React.ReactNode;
}

export function Modal<T = never>({
  visible,
  title,
  headerIcon,
  titleMenu,
  status,
  onClose,
  children,
  headerActions,
  footer,
  tall = false,
  fullScreen = false,
  pageBackground = false,
  scrollable = true,
  list,
  scrollRef,
  onContentSizeChange,
  overlay,
}: ModalProps<T>) {
  const { s, colors } = useStyles();
  const isBehindTour = useTourRunning() && !!overlay;
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  // iOS makes room for the keyboard with KeyboardAvoidingView below
  const sheet = useRef<React.ComponentRef<typeof View>>(null);
  const keyboard = useKeyboardOverlap(sheet, visible && fullScreen && Platform.OS === 'android');
  const [{ rendered }, { rendered: setRendered }] = useFields(() => ({
    rendered: visible,
  }));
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
    // eslint-disable-next-line react-hooks/exhaustive-deps -- runs once for each opening and closing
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
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={s.sheetOverlay}>
        <TouchableOpacity style={StyleSheet.absoluteFill} activeOpacity={1} onPress={onClose} accessible={false} />

        <Animated.View
          ref={sheet}
          importantForAccessibility={isBehindTour ? 'no-hide-descendants' : 'auto'}
          style={[
            s.sheet,
            tall && s.sheetTall,
            fullScreen && s.sheetFull,
            pageBackground && s.fillCanvas,
            fullScreen && computed.padTop(insets.top),
            computed.padBottom(keyboard.isOpen ? keyboard.covered + 8 : Math.max(insets.bottom, 12)),
            animated.slideUp(slideY),
          ]}
        >
          <View style={s.sheetHeader}>
            {headerIcon}
            <View style={[s.shrink, !!headerIcon && s.sheetTitleAfterIcon]}>
              {titleMenu ? (
                <TouchableOpacity
                  ref={titleMenu.ref}
                  style={s.sheetTitleMenu}
                  onPress={titleMenu.onPress}
                  hitSlop={HIT_SLOP}
                  accessibilityRole="button"
                  accessibilityLabel={titleMenu.label}
                  accessibilityState={{ expanded: titleMenu.isOpen }}
                >
                  <Text style={[s.sheetTitle, s.shrink]} numberOfLines={1}>
                    {title}
                  </Text>
                  <IconifyIcon
                    name={titleMenu.isOpen ? 'lucide:chevron-up' : 'lucide:chevron-down'}
                    size={18}
                    color={colors.textSecondary}
                  />
                </TouchableOpacity>
              ) : (
                <Text style={s.sheetTitle} numberOfLines={2}>
                  {title}
                </Text>
              )}
              {!!status && (
                <Text style={s.sheetStatus} accessibilityLiveRegion="polite">
                  {status}
                </Text>
              )}
            </View>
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

          {list ? (
            <FlatList
              data={list.items}
              keyExtractor={list.keyOf}
              renderItem={({ item }) => list.renderItem(item)}
              ListHeaderComponent={<>{children}</>}
              style={[s.sheetBody, (tall || fullScreen) && s.fill]}
              contentContainerStyle={s.sheetBodyContent}
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              initialNumToRender={12}
              windowSize={7}
              removeClippedSubviews={false}
            />
          ) : scrollable ? (
            <ScrollView
              ref={scrollRef}
              onContentSizeChange={onContentSizeChange}
              style={[s.sheetBody, (tall || fullScreen) && s.fill]}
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
        {overlay}
      </KeyboardAvoidingView>
    </RNModal>
  );
}
