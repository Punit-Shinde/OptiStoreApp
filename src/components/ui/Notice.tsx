import React from 'react';
import { View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import { Text } from './Text';
import { IconifyIcon, type IconifyName } from './IconifyIcon';
import { useStyles } from '../../styles/useStyles';

export interface NoticeProps {
  text: string;
  tone?: 'info' | 'success' | 'warning' | 'danger';
}

const ICONS: Record<string, IconifyName> = {
  info: 'lucide:info',
  success: 'lucide:check-circle-2',
  warning: 'lucide:alert-triangle',
  danger: 'lucide:alert-circle',
};

/** A tinted box for something the user should read before going on. */
export const Notice: React.FC<NoticeProps> = ({ text, tone = 'info' }) => {
  const { s, colors } = useStyles();
  const [box, color] = {
    info: [s.badgeInfo, s.textInfo],
    success: [s.softSuccess, s.textSuccess],
    warning: [s.softWarning, s.textWarning],
    danger: [s.softDanger, s.textDanger],
  }[tone] as [StyleProp<ViewStyle>, StyleProp<TextStyle>];
  return (
    <View style={[s.notice, box]} accessibilityLiveRegion="polite">
      <IconifyIcon name={ICONS[tone]} size={18} color={colors[tone]} />
      <Text style={[s.noticeText, color]}>{text}</Text>
    </View>
  );
};
