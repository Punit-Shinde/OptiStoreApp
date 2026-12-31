import React from 'react';
import { TouchableOpacity, View } from 'react-native';
import { KeyboardAwareContainer } from '../../components/common/KeyboardAwareContainer';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { IconifyIcon } from '../../components/ui/IconifyIcon';
import { MenuList } from '../../components/ui/MenuList';
import { Text } from '../../components/ui/Text';
import { BUSINESS_CONFIGS } from '../../lib/businessConfig';
import { useAppStore } from '../../lib/store';
import type { BackupHealthResult } from '../../lib/watchdog';
import { HIT_SLOP } from '../../styles/global';
import { useStyles } from '../../styles/useStyles';
import { AppSettingsPage } from './AppSettingsPage';
import { BackupPage, backupStatus } from './BackupPage';
import { PasswordPage } from './PasswordPage';
import { PrinterPage } from './PrinterPage';
import { ProfilePage } from './ProfilePage';
import { StoreDetailsPage } from './StoreDetailsPage';
import { StoreFeaturesPage } from './StoreFeaturesPage';

export type AccountPage = 'account' | 'profile' | 'store' | 'printer' | 'backup' | 'app' | 'features' | 'password';

const TITLES: Record<AccountPage, string> = {
  account: 'Account',
  profile: 'Your Profile',
  store: 'Store Details',
  printer: 'Printer',
  backup: 'Backup',
  app: 'App Settings',
  features: 'Store Features',
  password: 'Password',
};

interface Props {
  page: AccountPage;
  backupHealth: BackupHealthResult;
  /** null closes the account */
  onOpen: (page: AccountPage | null) => void;
  onBackupChanged: () => void;
}

/** Everything about the owner, the store and the app, one short page at a time. */
export const AccountScreen: React.FC<Props> = ({ page, backupHealth, onOpen, onBackupChanged }) => {
  const { s, colors } = useStyles();
  return (
    <View style={[s.fill, s.fillCanvas]}>
      <View style={s.pageBar}>
        <TouchableOpacity
          style={s.pageBack}
          onPress={() => onOpen(page === 'account' ? null : 'account')}
          hitSlop={HIT_SLOP}
          accessibilityRole="button"
          accessibilityLabel="Back"
        >
          <IconifyIcon name="lucide:arrow-left" size={18} color={colors.text} />
        </TouchableOpacity>
        <Text style={s.pageTitle}>{TITLES[page]}</Text>
      </View>
      <KeyboardAwareContainer key={page} style={s.fill} contentContainerStyle={s.screenContent}>
        {page === 'account' && <AccountHome backupHealth={backupHealth} onOpen={onOpen} />}
        {page === 'profile' && <ProfilePage />}
        {page === 'store' && <StoreDetailsPage />}
        {page === 'printer' && <PrinterPage />}
        {page === 'backup' && <BackupPage health={backupHealth} onChanged={onBackupChanged} />}
        {page === 'app' && <AppSettingsPage />}
        {page === 'features' && <StoreFeaturesPage />}
        {page === 'password' && <PasswordPage />}
      </KeyboardAwareContainer>
    </View>
  );
};

const AccountHome: React.FC<Pick<Props, 'backupHealth' | 'onOpen'>> = ({ backupHealth, onOpen }) => {
  const { businessProfile, businessType, language, logout, printerConfig, themeMode, userSession } = useAppStore();
  const { s, colors } = useStyles();
  const name = userSession?.name || businessProfile.tradeName || 'Store Owner';
  const theme = { light: 'Light', dark: 'Dark', system: 'Same as phone' }[themeMode];
  return (
    <>
      <Card style={s.homeRow}>
        <View style={s.profilePhoto}>
          <Text style={s.profileInitials}>{name.slice(0, 2).toUpperCase()}</Text>
        </View>
        <View style={s.fill}>
          <Text style={s.menuTitle}>{name}</Text>
          {!!userSession?.role && <Text style={s.menuDetail}>{userSession.role}</Text>}
          {!!userSession?.email && <Text style={s.menuDetail} numberOfLines={1}>{userSession.email}</Text>}
        </View>
        <Button title="Edit" variant="outline" size="sm" onPress={() => onOpen('profile')} />
      </Card>
      <MenuList
        items={[
          { title: TITLES.store, icon: 'lucide:store', detail: businessProfile.tradeName || 'Name, address, GSTIN and UPI ID', onPress: () => onOpen('store') },
          { title: TITLES.printer, icon: 'lucide:printer', detail: `${printerConfig.paperWidth} paper`, onPress: () => onOpen('printer') },
          { title: TITLES.backup, icon: 'lucide:cloud', detail: backupStatus(backupHealth), isWarning: !backupHealth.isHealthy, onPress: () => onOpen('backup') },
          { title: TITLES.app, icon: 'lucide:sliders-horizontal', detail: `${language === 'hinglish' ? 'Hinglish' : 'English'}, ${theme.toLowerCase()}`, onPress: () => onOpen('app') },
          { title: TITLES.features, icon: 'lucide:layers', detail: BUSINESS_CONFIGS[businessType]?.title, onPress: () => onOpen('features') },
          { title: TITLES.password, icon: 'lucide:lock', detail: 'Set or change it', onPress: () => onOpen('password') },
        ]}
      />
      <Button
        title="Log Out"
        variant="outline"
        icon={<IconifyIcon name="lucide:log-out" size={16} color={colors.danger} />}
        textStyle={s.textDanger}
        onPress={logout}
      />
    </>
  );
};
