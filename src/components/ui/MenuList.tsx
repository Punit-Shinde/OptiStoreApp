import React from 'react';
import { TouchableOpacity, View } from 'react-native';
import { Card } from './Card';
import { IconifyIcon, type IconifyName } from './IconifyIcon';
import { Text } from './Text';
import { useStyles } from '../../styles/useStyles';

export interface MenuItem {
  title: string;
  icon: IconifyName;
  /** A short line under the title, best kept to the current value */
  detail?: string;
  isWarning?: boolean;
  onPress: () => void;
}

/** One card of plain rows, each opening another page. The title names the group. */
export const MenuList: React.FC<{ title?: string; items: MenuItem[] }> = ({ title, items }) => {
  const { s, colors } = useStyles();
  const list = (
    <Card style={s.menu}>
      {items.map((item, i) => (
        <TouchableOpacity
          key={item.title}
          style={[s.menuRow, i > 0 && s.menuDivider]}
          activeOpacity={0.7}
          onPress={item.onPress}
          accessibilityRole="button"
        >
          <View style={s.menuIcon}>
            <IconifyIcon name={item.icon} size={20} color={colors.primary} />
          </View>
          <View style={s.fill}>
            <Text style={s.menuTitle}>{item.title}</Text>
            {!!item.detail && (
              <Text style={[s.menuDetail, item.isWarning && s.textDanger]} numberOfLines={1}>
                {item.detail}
              </Text>
            )}
          </View>
          <IconifyIcon name="lucide:chevron-right" size={18} color={colors.textSecondary} />
        </TouchableOpacity>
      ))}
    </Card>
  );
  if (!title) return list;
  return (
    <View>
      <Text style={s.menuGroup} accessibilityRole="header">
        {title}
      </Text>
      {list}
    </View>
  );
};
