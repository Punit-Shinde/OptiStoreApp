import React from 'react';
import { TouchableOpacity, View } from 'react-native';
import { KeyboardAwareContainer } from '../../components/common/KeyboardAwareContainer';
import { Avatar } from '../../components/ui/Avatar';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { IconifyIcon } from '../../components/ui/IconifyIcon';
import { MenuList } from '../../components/ui/MenuList';
import { Text } from '../../components/ui/Text';
import { BUSINESS_CONFIGS } from '../../lib/businessConfig';
import { confirmLogout } from '../../lib/confirmLogout';
import { useAppStore } from '../../lib/store';
import type { BackupHealthResult } from '../../lib/watchdog';
import { HIT_SLOP } from '../../styles/global';
import { useStyles } from '../../styles/useStyles';
import { TermsText } from '../../components/TermsText';
import { AboutPage } from './AboutPage';
import { AiActivityPage } from './AiActivityPage';
import { AiSettingsPage } from './AiSettingsPage';
import { AppSettingsPage } from './AppSettingsPage';
import { BackupPage, backupStatus } from './BackupPage';
import { HelpPage } from './HelpPage';
import type { TourId } from '../../lib/tours';
import { PasswordPage } from './PasswordPage';
import { PrinterPage } from './PrinterPage';
import { ProfilePage } from './ProfilePage';
import { StoreDetailsPage } from './StoreDetailsPage';
import { StoreFeaturesPage } from './StoreFeaturesPage';
import { TestingPage } from './TestingPage';

export type AccountPage =
  | 'account'
  | 'profile'
  | 'store'
  | 'printer'
  | 'backup'
  | 'app'
  | 'ai'
  | 'aiActivity'
  | 'features'
  | 'password'
  | 'help'
  | 'about'
  | 'terms'
  | 'testing';

const TITLES: Record<AccountPage, string> = {
  account: 'Account',
  profile: 'Your Profile',
  store: 'Store Details',
  printer: 'Printer',
  backup: 'Backup',
  app: 'App Settings',
  ai: 'AI Settings',
  aiActivity: 'AI Activity',
  features: 'Store Features',
  password: 'Password',
  help: 'Help',
  about: 'About',
  terms: 'Terms and Privacy',
  testing: 'Testing',
};

interface Props {
  page: AccountPage;
  backupHealth: BackupHealthResult;
  /** null closes the account */
  onOpen: (page: AccountPage | null) => void;
  onBackupChanged: () => void;
  onStartTour: (id: TourId) => void;
  onAskAssistant: () => void;
}

const OPENED_FROM: Partial<Record<AccountPage, AccountPage>> = { terms: 'about', ai: 'app', aiActivity: 'ai' };

/** The page that Back opens. null closes the account. */
export const pageBefore = (page: AccountPage): AccountPage | null =>
  page === 'account' ? null : (OPENED_FROM[page] ?? 'account');

/** Everything about the owner, the store and the app, one short page at a time. */
export const AccountScreen: React.FC<Props> = ({
  page,
  backupHealth,
  onOpen,
  onBackupChanged,
  onStartTour,
  onAskAssistant,
}) => {
  const { testToolsOn } = useAppStore('testToolsOn');
  const { s, colors } = useStyles();
  return (
    <View style={[s.fill, s.fillCanvas]}>
      <View style={s.pageBar}>
        <TouchableOpacity
          style={s.pageBack}
          onPress={() => onOpen(pageBefore(page))}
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
        {page === 'profile' && <ProfilePage onSaved={() => onOpen('account')} />}
        {page === 'store' && <StoreDetailsPage />}
        {page === 'printer' && <PrinterPage />}
        {page === 'backup' && <BackupPage health={backupHealth} onChanged={onBackupChanged} />}
        {page === 'app' && <AppSettingsPage onAiSettings={() => onOpen('ai')} />}
        {page === 'ai' && <AiSettingsPage onActivity={() => onOpen('aiActivity')} />}
        {page === 'aiActivity' && <AiActivityPage />}
        {page === 'features' && <StoreFeaturesPage onLeave={() => onOpen(null)} />}
        {page === 'password' && <PasswordPage />}
        {page === 'help' && <HelpPage onStartTour={onStartTour} onAskAssistant={onAskAssistant} />}
        {page === 'about' && <AboutPage onTerms={() => onOpen('terms')} />}
        {page === 'terms' && (
          <Card>
            <TermsText />
          </Card>
        )}
        {page === 'testing' && testToolsOn && <TestingPage onChanged={onBackupChanged} />}
      </KeyboardAwareContainer>
    </View>
  );
};

const AccountHome: React.FC<Pick<Props, 'backupHealth' | 'onOpen'>> = ({ backupHealth, onOpen }) => {
  const { businessProfile, businessType, language, logout, printerConfig, testToolsOn, themeMode, userSession } =
    useAppStore(
      'businessProfile',
      'businessType',
      'language',
      'logout',
      'printerConfig',
      'testToolsOn',
      'themeMode',
      'userSession',
    );
  const { s, colors } = useStyles();
  const name = userSession?.name || businessProfile.tradeName || 'Store Owner';
  const theme = { light: 'Light', dark: 'Dark', system: 'Same as phone' }[themeMode];
  return (
    <>
      <Card style={s.homeRow}>
        <TouchableOpacity
          onPress={() => onOpen('profile')}
          activeOpacity={0.8}
          accessibilityRole="button"
          accessibilityLabel="Edit profile photo"
        >
          <Avatar value={userSession?.avatar} name={name} />
        </TouchableOpacity>
        <View style={s.fill}>
          <Text style={s.menuTitle}>{name}</Text>
          {!!userSession?.role && <Text style={s.menuDetail}>{userSession.role}</Text>}
          {!!userSession?.email && (
            <Text style={s.menuDetail} numberOfLines={1}>
              {userSession.email}
            </Text>
          )}
        </View>
        <Button title="Edit" variant="outline" size="sm" onPress={() => onOpen('profile')} />
      </Card>
      <MenuList
        title="Store"
        items={[
          {
            title: TITLES.store,
            icon: 'lucide:store',
            detail: businessProfile.tradeName || 'Name, address, GSTIN and UPI ID',
            onPress: () => onOpen('store'),
          },
          {
            title: TITLES.features,
            icon: 'lucide:layers',
            detail: BUSINESS_CONFIGS[businessType]?.title,
            onPress: () => onOpen('features'),
          },
          {
            title: TITLES.printer,
            icon: 'lucide:printer',
            detail: `${printerConfig.paperWidth} paper`,
            onPress: () => onOpen('printer'),
          },
        ]}
      />
      <MenuList
        title="App and security"
        items={[
          {
            title: TITLES.app,
            icon: 'lucide:sliders-horizontal',
            detail: `${language === 'hinglish' ? 'Hinglish' : 'English'}, ${theme.toLowerCase()}`,
            onPress: () => onOpen('app'),
          },
          {
            title: TITLES.password,
            icon: 'lucide:lock',
            detail: 'Set or change it',
            onPress: () => onOpen('password'),
          },
          {
            title: TITLES.backup,
            icon: 'lucide:cloud',
            detail: backupStatus(backupHealth),
            isWarning: !backupHealth.isHealthy,
            onPress: () => onOpen('backup'),
          },
        ]}
      />
      <MenuList
        title="Help and about"
        items={[
          {
            title: TITLES.help,
            icon: 'lucide:help-circle',
            detail: 'Tours and common questions',
            onPress: () => onOpen('help'),
          },
          {
            title: TITLES.about,
            icon: 'lucide:info',
            detail: 'Version, privacy and terms',
            onPress: () => onOpen('about'),
          },
        ]}
      />
      {testToolsOn && (
        <MenuList
          title="For testing"
          items={[
            {
              title: TITLES.testing,
              icon: 'lucide:check-square',
              detail: 'Sample store and test date',
              onPress: () => onOpen('testing'),
            },
          ]}
        />
      )}
      <Button
        title="Log Out"
        variant="outline"
        icon={<IconifyIcon name="lucide:log-out" size={16} color={colors.danger} />}
        textStyle={s.textDanger}
        onPress={() => confirmLogout(logout)}
      />
    </>
  );
};
