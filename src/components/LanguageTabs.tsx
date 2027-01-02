import React from 'react';
import { customAlert as Alert } from '../lib/customAlert';
import { useAppStore } from '../lib/store';
import { Tabs } from './ui/Tabs';

/** English or Hinglish, for the whole app */
export const LanguageTabs: React.FC = () => {
  const { language, setLanguage } = useAppStore('language', 'setLanguage');
  return (
    <Tabs<'en_simple' | 'hinglish'>
      options={[
        { value: 'en_simple', label: 'English' },
        { value: 'hinglish', label: 'Hinglish' },
      ]}
      value={language === 'hinglish' ? 'hinglish' : 'en_simple'}
      onChange={(next) =>
        setLanguage(next).catch((err) => Alert.alert('Not Changed', err?.message || 'Please try again.'))
      }
    />
  );
};
