import React, { useState } from 'react';
import { ModelManager } from '../../components/ModelManager';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { Tabs } from '../../components/ui/Tabs';
import { Text } from '../../components/ui/Text';
import { AI_BLOCKED_REASON } from '../../lib/LiteRTLM';
import { useAppStore } from '../../lib/store';
import type { ThemeMode } from '../../styles/global';
import { useStyles } from '../../styles/useStyles';

const AI_NOTE =
  AI_BLOCKED_REASON ??
  'The Store Assistant opens once a model is downloaded here. To ask in your own words, tap + in the assistant and choose Local AI.';

export const AppSettingsPage: React.FC = () => {
  const { language, setLanguage, setThemeMode, themeMode } = useAppStore();
  const { s } = useStyles();
  const [modelsVisible, setModelsVisible] = useState(false);
  return (
    <>
      <Card>
        <Text style={s.fieldTitle}>Language</Text>
        <Tabs<'en_simple' | 'hinglish'>
          options={[
            { value: 'en_simple', label: 'English' },
            { value: 'hinglish', label: 'Hinglish' },
          ]}
          value={language === 'hinglish' ? 'hinglish' : 'en_simple'}
          onChange={setLanguage}
        />
        <Text style={[s.fieldTitle, s.mt16]}>Colours</Text>
        <Tabs<ThemeMode>
          options={[
            { value: 'light', label: 'Light', icon: 'lucide:sun' },
            { value: 'dark', label: 'Dark', icon: 'lucide:moon' },
            { value: 'system', label: 'Phone', icon: 'lucide:smartphone' },
          ]}
          value={themeMode}
          onChange={setThemeMode}
        />
      </Card>
      <Card>
        <Text style={s.fieldTitle}>Local AI</Text>
        <Text style={s.pageNote}>{AI_NOTE}</Text>
        <Button
          title="Manage Models"
          variant="outline"
          disabled={!!AI_BLOCKED_REASON}
          onPress={() => setModelsVisible(true)}
        />
      </Card>
      {modelsVisible && <ModelManager close={() => setModelsVisible(false)} />}
    </>
  );
};
