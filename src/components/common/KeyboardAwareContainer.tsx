import React from 'react';
import {
  KeyboardAvoidingView,
  ScrollView,
  Platform,
  TouchableWithoutFeedback,
  Keyboard,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { keyboardAwareContainerStyles as styles } from '../../styles/screens/keyboardAwareContainer';

interface Props {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  contentContainerStyle?: StyleProp<ViewStyle>;
  scrollEnabled?: boolean;
  keyboardVerticalOffset?: number;
}

export const KeyboardAwareContainer: React.FC<Props> = ({
  children,
  style,
  contentContainerStyle,
  scrollEnabled = true,
  keyboardVerticalOffset = Platform.OS === 'ios' ? 88 : 0,
}) => {
  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={keyboardVerticalOffset}
      style={[styles.flex, style]}
    >
      <TouchableWithoutFeedback accessible={false} onPress={Keyboard.dismiss}>
        {scrollEnabled ? (
          <ScrollView
            bounces={false}
            contentContainerStyle={[styles.defaultScrollContent, contentContainerStyle]}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
            style={styles.flex}
          >
            {children}
          </ScrollView>
        ) : (
          <>{children}</>
        )}
      </TouchableWithoutFeedback>
    </KeyboardAvoidingView>
  );
};
