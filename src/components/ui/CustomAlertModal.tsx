import React, { useState, useEffect } from 'react';
import { Modal, View, TouchableOpacity, Animated, TouchableWithoutFeedback, type ViewStyle } from 'react-native';
import { Text } from './Text';
import { Button } from './Button';
import { alertStore, customAlert, type AlertOptions, type AlertButton } from '../../lib/customAlert';
import { IconifyIcon, type IconifyName } from './IconifyIcon';
import { animated } from '../../styles/global';
import { useStyles } from '../../styles/useStyles';
import { typed, useFields } from '../../stores/useFields';

export const CustomAlertModal: React.FC = () => {
  const { s, colors } = useStyles();
  const [{ alertConfig }, { alertConfig: setAlertConfig }] = useFields(() => ({
    alertConfig: typed<AlertOptions | null>(null),
  }));
  const [fadeAnim] = useState(new Animated.Value(0));
  const [scaleAnim] = useState(new Animated.Value(0.92));

  useEffect(() => {
    const unsubscribe = alertStore.subscribe(({ alert: config }) => {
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
        }).start(({ finished }) => {
          // A new alert opened while this one was fading out
          if (!finished) return;
          setAlertConfig(null);
          scaleAnim.setValue(0.92);
        });
      }
    });

    return () => {
      unsubscribe();
    };
  }, [fadeAnim, scaleAnim, setAlertConfig]);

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

  const { title, message, code, type = 'info', buttons = [], cancelable = true } = alertConfig;

  // Determine semantic icon & badge background
  let iconName: IconifyName = 'lucide:info';
  let iconColor = colors.primary;
  let iconBox: ViewStyle | null = null;

  const lowerTitle = (title || '').toLowerCase();

  if (type === 'danger') {
    iconName =
      lowerTitle.includes('delete') || lowerTitle.includes('remove') ? 'lucide:trash-2' : 'lucide:alert-circle';
    iconColor = colors.danger;
    iconBox = s.softDanger;
  } else if (type === 'warning') {
    iconName = 'lucide:alert-triangle';
    iconColor = colors.warning;
    iconBox = s.softWarning;
  } else if (type === 'success') {
    iconName = 'lucide:check-circle-2';
    iconColor = colors.success;
    iconBox = s.softSuccess;
  } else if (type === 'image') {
    iconName = 'lucide:camera';
  }

  // Override if explicitly provided
  if (alertConfig.icon) {
    iconName = alertConfig.icon;
  }

  // Check if this is a multi-option action list (e.g. 3+ buttons or image picker)
  const isActionList = buttons.length >= 3;
  const cancelBtn = buttons.find((b) => b.style === 'cancel');
  const actionBtns = buttons.filter((b) => b.style !== 'cancel');
  // One or two buttons: the way out on the left, the action on the right
  const cancelItem = buttons.length === 2 ? cancelBtn || buttons[0] : null;
  const confirmItem = buttons.find((b) => b !== cancelItem) || { text: 'OK' };
  const isDanger = cancelItem ? confirmItem.style === 'destructive' : type === 'danger';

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
        <Animated.View style={[s.dialogBackdrop, animated.fade(fadeAnim)]}>
          <TouchableWithoutFeedback onPress={(e) => e.stopPropagation()}>
            <Animated.View style={[s.dialog, s.shadowDialog, animated.grow(scaleAnim)]}>
              <View style={[s.dialogIcon, iconBox]}>
                <IconifyIcon name={iconName} size={26} color={iconColor} />
              </View>

              <Text style={s.dialogTitle}>{title}</Text>
              {!!code && (
                <Text style={s.dialogCode} selectable>
                  {code}
                </Text>
              )}
              {!!message && <Text style={s.dialogMessage}>{message}</Text>}

              {isActionList ? (
                <View style={s.dialogList}>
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
                    const tone = isDestructive ? colors.danger : colors.primary;

                    return (
                      <TouchableOpacity
                        key={index}
                        style={[s.dialogOption, isDestructive && s.softDanger]}
                        activeOpacity={0.7}
                        onPress={() => handleButtonPress(btn)}
                        accessibilityRole="button"
                      >
                        <IconifyIcon name={btnIcon} size={18} color={tone} />
                        <Text style={[s.dialogOptionText, isDestructive && s.textDanger]}>{btn.text}</Text>
                        <IconifyIcon
                          name="lucide:chevron-right"
                          size={16}
                          color={isDestructive ? tone : colors.textTertiary}
                        />
                      </TouchableOpacity>
                    );
                  })}
                  {cancelBtn && (
                    <Button
                      title={cancelBtn.text || 'Cancel'}
                      variant="ghost"
                      onPress={() => handleButtonPress(cancelBtn)}
                    />
                  )}
                </View>
              ) : (
                <View style={s.dialogButtons}>
                  {cancelItem && (
                    <Button
                      title={cancelItem.text}
                      variant="outline"
                      style={s.fill}
                      onPress={() => handleButtonPress(cancelItem)}
                    />
                  )}
                  <Button
                    title={confirmItem.text}
                    variant={isDanger ? 'destructive' : 'primary'}
                    style={s.fill}
                    onPress={() => handleButtonPress(confirmItem)}
                  />
                </View>
              )}
            </Animated.View>
          </TouchableWithoutFeedback>
        </Animated.View>
      </TouchableWithoutFeedback>
    </Modal>
  );
};
