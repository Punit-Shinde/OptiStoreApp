import React from 'react';
import { Image, View } from 'react-native';
import { IconifyIcon, type IconifyName } from './IconifyIcon';
import { Text } from './Text';
import { useStyles } from '../../styles/useStyles';

/** Pictures that can be used instead of a photo. They are saved by id. */
export const AVATAR_ICONS: { id: string; label: string; icon: IconifyName }[] = [
  { id: 'icon:store', label: 'Shop', icon: 'lucide:store' },
  { id: 'icon:bag', label: 'Bag', icon: 'lucide:shopping-bag' },
  { id: 'icon:box', label: 'Stock', icon: 'lucide:box' },
  { id: 'icon:wallet', label: 'Wallet', icon: 'lucide:wallet' },
];

export const isPhoto = (value?: string): boolean => !!value && !value.startsWith('icon:');

interface Props {
  /** A photo, one of AVATAR_ICONS, or nothing for the first letters of the name */
  value?: string;
  name: string;
  size?: 'small' | 'medium' | 'large' | 'logo' | 'hero';
}

export const Avatar: React.FC<Props> = ({ value, name, size = 'medium' }) => {
  const { s, colors } = useStyles();
  const box = {
    small: s.avatarSmall,
    medium: s.avatarMedium,
    large: s.avatarLarge,
    logo: s.avatarLogo,
    hero: s.heroPicture,
  }[size];
  if (isPhoto(value))
    return <Image source={{ uri: value }} style={box} resizeMode="cover" accessibilityLabel={`Photo of ${name}`} />;

  const icon = AVATAR_ICONS.find((x) => x.id === value);
  if (icon) {
    return (
      <View style={[s.avatar, box, s.softPrimary]}>
        <IconifyIcon
          name={icon.icon}
          size={{ small: 20, medium: 28, large: 40, logo: 40, hero: 28 }[size]}
          color={colors.primary}
        />
      </View>
    );
  }
  return (
    <View style={[s.avatar, box, s.fillPrimary]}>
      <Text
        style={[
          s.avatarInitials,
          size === 'small' && s.avatarInitialsSmall,
          (size === 'large' || size === 'logo') && s.avatarInitialsLarge,
        ]}
      >
        {name.slice(0, 2).toUpperCase()}
      </Text>
    </View>
  );
};
