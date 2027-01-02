import React from 'react';
import { TextInput as PaperTextInput } from 'react-native-paper';
import { Input, type InputProps } from '../../components/ui/Input';
import { useFields } from '../../stores/useFields';
import { useStyles } from '../../styles/useStyles';

/** A password with an eye button to show it */
export const PasswordField: React.FC<InputProps> = (props) => {
  const { colors } = useStyles();
  const [{ isShown }, { isShown: setIsShown }] = useFields(() => ({ isShown: false }));
  return (
    <Input
      secureTextEntry={!isShown}
      autoCapitalize="none"
      autoCorrect={false}
      {...({
        right: (
          <PaperTextInput.Icon
            icon={isShown ? 'lucide:eye-off' : 'lucide:eye'}
            color={colors.textSecondary}
            onPress={() => setIsShown((v) => !v)}
            accessibilityLabel={isShown ? 'Hide password' : 'Show password'}
          />
        ),
      } as object)}
      {...props}
    />
  );
};
