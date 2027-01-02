import React from 'react';
import { View } from 'react-native';
import { useStyles } from '../../styles/useStyles';
import { ActionPill } from './ActionPill';
import { Text } from './Text';

/** Says what was just done, with a button to take it back. */
export const UndoNote: React.FC<{ text: string; onUndo: () => void }> = ({ text, onUndo }) => {
  const { s } = useStyles();
  return (
    <View style={s.undoNote} accessibilityLiveRegion="polite">
      <Text style={s.undoText} numberOfLines={2}>
        {text}
      </Text>
      <ActionPill label="Undo" primary onPress={onUndo} />
    </View>
  );
};
