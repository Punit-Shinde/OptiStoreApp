import React from 'react';
import { Pressable, TouchableOpacity, View, type StyleProp, type ViewStyle } from 'react-native';
import { TextInput as PaperTextInput } from 'react-native-paper';
import { Text } from './Text';
import { Input } from './Input';
import { Modal } from './Modal';
import { IconifyIcon } from './IconifyIcon';
import { useTranslate } from '../../lib/translate';
import { useStyles } from '../../styles/useStyles';
import { useFields } from '../../stores/useFields';

export interface SelectOption {
  value: string;
  label: string;
  /** Smaller line under the label */
  detail?: string;
}

export interface SelectFieldProps {
  label: string;
  value: string;
  options: readonly SelectOption[];
  onChangeText: (value: string) => void;
  error?: string;
  /** Accepted so useFieldErrors can be spread on this field too */
  errorKey?: number;
  helperText?: string;
  placeholder?: string;
  /** Shown in the list when there is nothing to choose */
  emptyText?: string;
  /** Lets the user type a value that is not in the list */
  allowNew?: boolean;
  containerStyle?: StyleProp<ViewStyle>;
}

const SEARCH_FROM = 8;

/** Looks like a form field and opens a list to choose from. */
export const SelectField: React.FC<SelectFieldProps> = ({
  label,
  value,
  options,
  onChangeText,
  error,
  helperText,
  placeholder,
  emptyText = 'Nothing to choose from yet.',
  allowNew = false,
  containerStyle,
}) => {
  const { s, colors } = useStyles();
  const tr = useTranslate();
  const [{ open, query }, { open: setOpen, query: setQuery }] = useFields(() => ({
    open: false,
    query: '',
  }));

  const shown = tr(options.find((o) => o.value === value)?.label ?? value);
  const typed = query.trim();
  const needle = typed.toLowerCase();
  const matches = needle
    ? options.filter((o) => `${o.label} ${tr(o.label)} ${o.detail ?? ''}`.toLowerCase().includes(needle))
    : options;
  const canAdd = allowNew && typed !== '' && !options.some((o) => o.label.toLowerCase() === needle);
  const title = label.replace(/\s*\*$/, '');

  const close = () => {
    setOpen(false);
    setQuery('');
  };
  const choose = (next: string) => {
    onChangeText(next);
    close();
  };

  const renderOption = (o: SelectOption) => {
    const selected = o.value === value;
    return (
      <TouchableOpacity
        style={[s.option, selected && s.optionSelected]}
        onPress={() => choose(o.value)}
        accessibilityRole="button"
        accessibilityState={{ selected }}
      >
        <View style={s.fill}>
          <Text style={s.optionText}>{o.label}</Text>
          {o.detail ? <Text style={s.optionDetail}>{o.detail}</Text> : null}
        </View>
        {selected ? <IconifyIcon name="lucide:check" size={18} color={colors.primary} /> : null}
      </TouchableOpacity>
    );
  };

  return (
    <>
      <Pressable
        onPress={() => setOpen(true)}
        style={containerStyle}
        accessibilityRole="button"
        accessibilityLabel={`${tr(title)}: ${shown || 'not chosen'}`}
      >
        <View style={s.noTouch}>
          <Input
            label={label}
            value={shown}
            error={error}
            helperText={helperText}
            placeholder={placeholder}
            editable={false}
            {...({
              textColor: colors.text,
              right: <PaperTextInput.Icon icon="lucide:chevron-down" color={colors.textSecondary} />,
            } as object)}
          />
        </View>
      </Pressable>

      <Modal
        visible={open}
        title={title}
        onClose={close}
        list={{ items: matches, keyOf: (o) => o.value, renderItem: renderOption }}
      >
        {options.length >= SEARCH_FROM || allowNew ? (
          <Input
            label={allowNew ? 'Search or type a new one' : 'Search'}
            value={query}
            onChangeText={setQuery}
            autoCorrect={false}
          />
        ) : null}
        {canAdd ? (
          <TouchableOpacity style={s.option} onPress={() => choose(typed)} accessibilityRole="button">
            <IconifyIcon name="lucide:plus" size={18} color={colors.primary} />
            <Text style={s.optionText}>Use "{typed}"</Text>
          </TouchableOpacity>
        ) : null}
        {!matches.length && !canAdd ? (
          <Text style={s.emptyLine}>{options.length ? 'No match.' : emptyText}</Text>
        ) : null}
      </Modal>
    </>
  );
};
