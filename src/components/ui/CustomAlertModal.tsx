import React, { useState, useEffect } from 'react';
import {
  Modal,
  View,
  TouchableOpacity,
  StyleSheet,
  Animated,
  Dimensions,
  TouchableWithoutFeedback,
} from 'react-native';
import { Text } from './Text';
import { useAppStore } from '../../lib/store';
import { customAlert, type AlertOptions, type AlertButton } from '../../lib/customAlert';
import { IconifyIcon, type IconifyName } from './IconifyIcon';
import { FIXED, RADII } from '../../styles/global';
import { useStyles } from '../../styles/useStyles';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

export const CustomAlertModal: React.FC = () => {
  const { colors, themeMode } = useAppStore();
  const { s } = useStyles();
  const [alertConfig, setAlertConfig] = useState<AlertOptions | null>(null);
  const [fadeAnim] = useState(new Animated.Value(0));
  const [scaleAnim] = useState(new Animated.Value(0.92));


  const primaryContrast = colors.onPrimary;

  useEffect(() => {
    const unsubscribe = customAlert.subscribe((config) => {
      if (config) {
        setAlertConfig(config);
        Animated.parallel([
          Animated.timing(fadeAnim, {
            toValue: 1,
            duration: 180,
            useNativeDriver: true,
          }),
          Animated.spring(scaleAnim, {
            toValue: 1,
            friction: 8,
            tension: 50,
            useNativeDriver: true,
          }),
        ]).start();
      } else {
        Animated.timing(fadeAnim, {
          toValue: 0,
          duration: 140,
          useNativeDriver: true,
        }).start(() => {
          setAlertConfig(null);
          scaleAnim.setValue(0.92);
        });
      }
    });

    return () => {
      unsubscribe();
    };
  }, [fadeAnim, scaleAnim]);

  if (!alertConfig) return null;

  const handleClose = () => {
    customAlert.hide();
  };

  const handleButtonPress = (btn: AlertButton) => {
    handleClose();
    if (btn.onPress) {
      setTimeout(() => {
        btn.onPress?.();
      }, 150);
    }
  };

  const { title, message, type = 'info', buttons = [], cancelable = true } = alertConfig;

  // Determine semantic icon & badge background
  let iconName: IconifyName = 'lucide:info';
  let iconColor = colors.primary;
  let iconBg = colors.primaryLight;

  const lowerTitle = (title || '').toLowerCase();

  if (type === 'danger') {
    iconName = lowerTitle.includes('delete') || lowerTitle.includes('remove') ? 'lucide:trash-2' : 'lucide:alert-circle';
    iconColor = colors.danger;
    iconBg = colors.dangerLight;
  } else if (type === 'warning') {
    iconName = 'lucide:alert-triangle';
    iconColor = colors.warning;
    iconBg = colors.warningLight;
  } else if (type === 'success') {
    iconName = 'lucide:check-circle-2';
    iconColor = colors.success;
    iconBg = colors.successLight;
  } else if (type === 'image') {
    iconName = 'lucide:camera';
    iconColor = colors.primary;
    iconBg = colors.primaryLight;
  }

  // Override if explicitly provided
  if (alertConfig.icon) {
    iconName = alertConfig.icon;
  }

  // Check if this is a multi-option action list (e.g. 3+ buttons or image picker)
  const isActionList = buttons.length >= 3;
  const cancelBtn = buttons.find((b) => b.style === 'cancel');
  const actionBtns = isActionList ? buttons.filter((b) => b.style !== 'cancel') : buttons;

  return (
    <Modal
      transparent
      visible={!!alertConfig}
      animationType="none"
      onRequestClose={() => {
        if (cancelable) handleClose();
      }}
    >
      <TouchableWithoutFeedback onPress={() => cancelable && handleClose()}>
        <Animated.View style={[styles.backdrop, { opacity: fadeAnim }]}>
          <TouchableWithoutFeedback onPress={(e) => e.stopPropagation()}>
            <Animated.View
              style={[
                styles.dialogCard,
            s.shadowDialog,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.cardBorder,
                  transform: [{ scale: scaleAnim }],
                },
              ]}
            >
              {/* Header Icon Bubble */}
              <View style={[styles.iconCircle, { backgroundColor: iconBg }]}>
                <IconifyIcon name={iconName} size={26} color={iconColor} />
              </View>

              {/* Title & Message */}
              <Text style={[styles.title, { color: colors.text }]}>{title}</Text>
              {!!message && (
                <Text style={[styles.message, { color: colors.textSecondary }]}>
                  {message}
                </Text>
              )}

              {/* Action Sheet / Multi-Button List Mode */}
              {isActionList ? (
                <View style={styles.actionListContainer}>
                  {actionBtns.map((btn, index) => {
                    const isDestructive = btn.style === 'destructive';
                    let btnIcon: IconifyName = btn.icon || 'lucide:arrow-right';
                    const lowerText = btn.text.toLowerCase();
                    if (lowerText.includes('camera') || lowerText.includes('photo')) {
                      btnIcon = 'lucide:camera';
                    } else if (lowerText.includes('gallery') || lowerText.includes('image')) {
                      btnIcon = 'lucide:image';
                    } else if (isDestructive || lowerText.includes('remove') || lowerText.includes('delete')) {
                      btnIcon = 'lucide:trash-2';
                    }

                    return (
                      <TouchableOpacity
                        key={index}
                        style={[
                          styles.actionListItem,
                          {
                            backgroundColor: isDestructive
                              ? colors.dangerLight
                              : colors.inputBg,
                            borderColor: isDestructive ? colors.danger : colors.border,
                          },
                        ]}
                        activeOpacity={0.7}
                        onPress={() => handleButtonPress(btn)}
                      >
                        <View
                          style={[
                            styles.actionListIconWrap,
                            {
                              backgroundColor: isDestructive
                                ? colors.dangerLight
                                : colors.surfaceElevated,
                            },
                          ]}
                        >
                          <IconifyIcon
                            name={btnIcon}
                            size={18}
                            color={isDestructive ? colors.danger : colors.primary}
                          />
                        </View>
                        <Text
                          style={[
                            styles.actionListText,
                            {
                              color: isDestructive ? colors.danger : colors.text,
                              fontWeight: isDestructive ? '700' : '600',
                            },
                          ]}
                        >
                          {btn.text}
                        </Text>
                        <IconifyIcon
                          name="lucide:chevron-right"
                          size={16}
                          color={isDestructive ? colors.danger : colors.textTertiary}
                        />
                      </TouchableOpacity>
                    );
                  })}

                  {/* Cancel Button */}
                  {cancelBtn && (
                    <TouchableOpacity
                      style={[
                        styles.actionListCancelBtn,
                        {
                          backgroundColor: colors.surfaceElevated,
                          borderColor: colors.border,
                        },
                      ]}
                      activeOpacity={0.7}
                      onPress={() => handleButtonPress(cancelBtn)}
                    >
                      <Text style={[styles.actionListCancelText, { color: colors.textSecondary }]}>
                        {cancelBtn.text || 'Cancel'}
                      </Text>
                    </TouchableOpacity>
                  )}
                </View>
              ) : (
                /* Standard 1 or 2 Button Dialog Mode */
                <View style={styles.buttonRow}>
                  {buttons.length === 2 ? (
                    <>
                      {/* Left / Cancel Button */}
                      {(() => {
                        const cancelItem = buttons.find((b) => b.style === 'cancel') || buttons[0];
                        const confirmItem = buttons.find((b) => b !== cancelItem) || buttons[1];
                        const isDestructive = confirmItem.style === 'destructive';

                        return (
                          <>
                            <TouchableOpacity
                              style={[
                                styles.dialogBtn,
                                styles.cancelBtn,
                                {
                                  backgroundColor: colors.inputBg,
                                  borderColor: colors.border,
                                },
                              ]}
                              activeOpacity={0.75}
                              onPress={() => handleButtonPress(cancelItem)}
                            >
                              <Text style={[styles.cancelBtnText, { color: colors.text }]}>
                                {cancelItem.text}
                              </Text>
                            </TouchableOpacity>

                            {/* Right / Confirm Button */}
                            <TouchableOpacity
                              style={[
                                styles.dialogBtn,
                                styles.confirmBtn,
                                {
                                  backgroundColor: isDestructive ? colors.danger : colors.primary,
                                },
                              ]}
                              activeOpacity={0.8}
                              onPress={() => handleButtonPress(confirmItem)}
                            >
                              <Text
                                style={[
                                  styles.confirmBtnText,
                                  { color: primaryContrast },
                                ]}
                              >
                                {confirmItem.text}
                              </Text>
                            </TouchableOpacity>
                          </>
                        );
                      })()}
                    </>
                  ) : (
                    /* Single Button (OK) */
                    <TouchableOpacity
                      style={[
                        styles.dialogBtn,
                        styles.fullBtn,
                        {
                          backgroundColor:
                            type === 'danger' ? colors.danger : colors.primary,
                        },
                      ]}
                      activeOpacity={0.8}
                      onPress={() => handleButtonPress(buttons[0] || { text: 'OK' })}
                    >
                      <Text
                        style={[
                          styles.confirmBtnText,
                          {
                            color:
                              primaryContrast,
                          },
                        ]}
                      >
                        {buttons[0]?.text || 'OK'}
                      </Text>
                    </TouchableOpacity>
                  )}
                </View>
              )}
            </Animated.View>
          </TouchableWithoutFeedback>
        </Animated.View>
      </TouchableWithoutFeedback>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: FIXED.scrim,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 20,
  },
  dialogCard: {
    width: Math.min(SCREEN_WIDTH - 40, 380),
    borderRadius: RADII.card,
    borderWidth: 1,
    paddingHorizontal: 22,
    paddingTop: 26,
    paddingBottom: 22,
    alignItems: 'center',
  },
  iconCircle: {
    width: 54,
    height: 54,
    borderRadius: 27,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  title: {
    fontSize: 18,
    fontWeight: '800',
    textAlign: 'center',
    letterSpacing: -0.3,
  },
  message: {
    fontSize: 14,
    fontWeight: '500',
    textAlign: 'center',
    lineHeight: 20,
    marginTop: 8,
    paddingHorizontal: 6,
  },
  buttonRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 24,
    width: '100%',
  },
  dialogBtn: {
    height: 48,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fullBtn: {
    flex: 1,
  },
  cancelBtn: {
    flex: 1,
    borderWidth: 1,
  },
  confirmBtn: {
    flex: 1,
  },
  cancelBtnText: {
    fontSize: 15,
    fontWeight: '700',
  },
  confirmBtnText: {
    fontSize: 15,
    fontWeight: '800',
  },
  // Multi-option Action List Styles
  actionListContainer: {
    width: '100%',
    marginTop: 18,
    gap: 8,
  },
  actionListItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 14,
    borderWidth: 1,
    gap: 12,
  },
  actionListIconWrap: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionListText: {
    flex: 1,
    fontSize: 14,
  },
  actionListCancelBtn: {
    height: 44,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
  },
  actionListCancelText: {
    fontSize: 14,
    fontWeight: '700',
  },
});
