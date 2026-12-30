import React, { createContext, useContext } from 'react';
import { StyleSheet, Text as RNText, TextInput as RNTextInput, type TextStyle } from 'react-native';
import { fontForWeight } from '../../styles/global';

/**
 * Text and TextInput in Public Sans. Use these instead of the react-native ones.
 * Android ignores fontWeight on a custom font, so the weight picks the font file instead.
 */

const InsideText = createContext(false);

function withFont(style: any, inherits: boolean): TextStyle | undefined {
  const flat = StyleSheet.flatten(style) as TextStyle | undefined;
  if (flat?.fontFamily) return flat;
  // Text inside other text keeps the outer weight unless it sets its own
  if (inherits && !flat?.fontWeight) return flat;
  return { ...flat, fontFamily: fontForWeight(flat?.fontWeight), fontWeight: undefined };
}

export type TextProps = React.ComponentProps<typeof RNText>;

export const Text = ({ style, children, ...rest }: TextProps) => {
  const nested = useContext(InsideText);
  const text = (
    <RNText {...rest} style={withFont(style, nested)}>
      {children}
    </RNText>
  );
  return nested ? text : <InsideText.Provider value={true}>{text}</InsideText.Provider>;
};

export type TextInputProps = React.ComponentProps<typeof RNTextInput>;

export const TextInput = ({ style, ...rest }: TextInputProps) => (
  <RNTextInput {...rest} style={withFont(style, false)} />
);
