import React from 'react';
import { View } from 'react-native';
import { useStyles } from '../../styles/useStyles';
import { EmptyIllustration, type EmptyIllustrationKind } from '../Illustrations';
import { Card } from './Card';
import { Text } from './Text';

export interface HeroCardProps {
  picture: EmptyIllustrationKind | React.ReactElement;
  /** Anything in brackets is left out, as in the menu */
  title: string;
  /** Show the title as it is, such as a store's own name */
  wholeTitle?: boolean;
  subtitle: string;
  /** Small label under the subtitle */
  badge?: React.ReactNode;
  /** Button on the right */
  action?: React.ReactNode;
  /** Tabs or totals, below a line */
  children?: React.ReactNode;
}

/** The card at the top of each main page */
export const HeroCard: React.FC<HeroCardProps> = ({
  picture,
  title,
  wholeTitle,
  subtitle,
  badge,
  action,
  children,
}) => {
  const { s } = useStyles();
  return (
    <Card style={s.heroCard}>
      <View style={s.homeRow}>
        <View style={s.heroPicture}>
          {typeof picture === 'string' ? <EmptyIllustration kind={picture} size={54} /> : picture}
        </View>
        <View style={s.fill}>
          <Text style={s.heroTitle} accessibilityRole="header" numberOfLines={2}>
            {wholeTitle ? title : title.split(' (')[0]}
          </Text>
          <Text style={s.heroSubtitle}>{subtitle}</Text>
          {badge ? <View style={s.heroBadge}>{badge}</View> : null}
        </View>
        {action}
      </View>
      {children ? <View style={s.heroBody}>{children}</View> : null}
    </Card>
  );
};
