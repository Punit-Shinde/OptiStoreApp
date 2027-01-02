import React from 'react';
import { ScrollView, TouchableOpacity, View } from 'react-native';
import { Text } from './Text';
import { IconifyIcon, type IconifyName } from './IconifyIcon';
import { useStyles } from '../../styles/useStyles';

export interface TabOption<T extends string> {
  value: T;
  label: string;
  icon?: IconifyName;
  /** Icon colour while the tab is not selected */
  iconTone?: 'danger';
  badge?: string;
  badgeTone?: 'danger' | 'warning';
  ref?: React.Ref<React.ComponentRef<typeof TouchableOpacity>>;
}

export interface TabsProps<T extends string> {
  options: readonly TabOption<T>[];
  value: T;
  onChange: (value: T) => void;
  /** Full-width bar at the top of a screen */
  bar?: boolean;
  ref?: React.Ref<React.ComponentRef<typeof View>>;
}

/** Tabs share the width evenly, and scroll sideways when they do not fit. */
export function Tabs<T extends string>({ options, value, onChange, bar = false, ref }: TabsProps<T>) {
  const { s, colors } = useStyles();
  const track = (
    <View ref={ref} collapsable={false} style={s.tabsTrack}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.tabsInner}>
        {options.map((o) => {
          const active = o.value === value;
          const tone = !active && o.badgeTone;
          return (
            <TouchableOpacity
              key={o.value}
              ref={o.ref}
              style={[s.tab, active && s.tabActive]}
              activeOpacity={0.8}
              onPress={() => onChange(o.value)}
              accessibilityRole="tab"
              accessibilityState={{ selected: active }}
            >
              {o.icon ? (
                <IconifyIcon
                  name={o.icon}
                  size={15}
                  color={active ? colors.primary : o.iconTone ? colors[o.iconTone] : colors.textSecondary}
                />
              ) : null}
              <Text style={[s.tabText, active && s.tabTextActive]} numberOfLines={1}>
                {o.label}
              </Text>
              {o.badge ? (
                <View
                  style={[
                    s.tabBadge,
                    active && s.tabBadgeActive,
                    tone === 'danger' && s.softDanger,
                    tone === 'warning' && s.softWarning,
                  ]}
                >
                  <Text
                    style={[
                      s.tabBadgeText,
                      active && s.textSelected,
                      tone === 'danger' && s.textDanger,
                      tone === 'warning' && s.textWarning,
                    ]}
                  >
                    {o.badge}
                  </Text>
                </View>
              ) : null}
            </TouchableOpacity>
          );
        })}
      </ScrollView>
    </View>
  );
  return bar ? <View style={s.tabsBar}>{track}</View> : track;
}
