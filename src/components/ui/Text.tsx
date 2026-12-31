import React, { createContext, useContext } from 'react';
import { StyleSheet, Text as RNText, TextInput as RNTextInput, type TextStyle } from 'react-native';
import { useTranslate } from '../../lib/translate';
import { fontForWeight } from '../../styles/global';

/**
 * Text and TextInput in Public Sans and in the chosen language. Use these instead of the react-native ones.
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

type Translate = ReturnType<typeof useTranslate>;

/** "Low (", 3 and ")" are three children but one sentence, so they are joined before they are translated */
function translateChildren(children: React.ReactNode, tr: Translate): React.ReactNode {
  if (typeof children === 'string') return tr(children);
  if (!Array.isArray(children)) return children;
  const result: React.ReactNode[] = [];
  let sentence = '';
  const endSentence = () => {
    if (sentence) result.push(tr(sentence));
    sentence = '';
  };
  for (const child of children) {
    if (typeof child === 'string' || typeof child === 'number') sentence += child;
    else if (child !== null && child !== undefined && typeof child !== 'boolean') {
      endSentence();
      result.push(child);
    }
  }
  endSentence();
  return result.length === 1 ? result[0] : React.Children.toArray(result);
}

export type TextProps = React.ComponentProps<typeof RNText> & {
  /** For names and words people typed: never translated */
  asIs?: boolean;
};

export const Text = ({ style, children, asIs, ...rest }: TextProps) => {
  const tr = useTranslate();
  const nested = useContext(InsideText);
  const text = (
    <RNText {...rest} style={withFont(style, nested)}>
      {asIs ? children : translateChildren(children, tr)}
    </RNText>
  );
  return nested ? text : <InsideText.Provider value={true}>{text}</InsideText.Provider>;
};

export type TextInputProps = React.ComponentProps<typeof RNTextInput>;

export const TextInput = ({ style, placeholder, ...rest }: TextInputProps) => {
  const tr = useTranslate();
  return <RNTextInput {...rest} placeholder={tr(placeholder)} style={withFont(style, false)} />;
};
