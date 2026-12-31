import React from 'react';
import { View } from 'react-native';
import { Text } from './Text';
import { Button } from './Button';
import { IconifyIcon, type IconifyName } from './IconifyIcon';
import { EmptyIllustration, type EmptyIllustrationKind } from '../Illustrations';
import { useStyles } from '../../styles/useStyles';

export interface EmptyStateProps {
  icon: IconifyName;
  illustration?: EmptyIllustrationKind;
  title: string;
  description?: string;
  actionLabel?: string;
  onAction?: () => void;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  icon,
  illustration,
  title,
  description,
  actionLabel,
  onAction,
}) => {
  const { s, colors } = useStyles();
  return (
    <View style={s.empty}>
      {illustration ? (
        <EmptyIllustration kind={illustration} />
      ) : (
        <View style={s.emptyIcon}>
          <IconifyIcon name={icon} size={30} color={colors.primary} />
        </View>
      )}
      <Text style={s.emptyTitle}>{title}</Text>
      {description ? <Text style={s.emptyText}>{description}</Text> : null}
      {actionLabel && onAction ? <Button title={actionLabel} onPress={onAction} style={s.emptyAction} /> : null}
    </View>
  );
};
