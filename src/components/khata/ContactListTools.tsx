import React from 'react';
import { ScrollView, TouchableOpacity, View } from 'react-native';
import type { ContactListView } from '../../lib/contactList';
import { HIT_SLOP } from '../../styles/global';
import { useStyles } from '../../styles/useStyles';
import { Chip } from '../ui/Chip';
import { IconifyIcon } from '../ui/IconifyIcon';
import { Text, TextInput } from '../ui/Text';

interface Props {
  view: ContactListView;
  onChange: (view: ContactListView) => void;
  placeholder: string;
  /** Name of the filter for people with money due, with their number */
  dueLabel: string;
}

/** Search, filter and sort for customers or suppliers. Stays at the top while the list scrolls. */
export const ContactListTools: React.FC<Props> = ({ view, onChange, placeholder, dueLabel }) => {
  const { s, colors } = useStyles();
  const set = (change: Partial<ContactListView>) => onChange({ ...view, ...change });
  return (
    <View style={s.listTools}>
      <View style={s.searchField}>
        <IconifyIcon name="lucide:search" size={16} color={colors.textSecondary} />
        <TextInput
          style={s.searchFieldText}
          placeholder={placeholder}
          placeholderTextColor={colors.textSecondary}
          value={view.query}
          onChangeText={(query) => set({ query })}
          autoCorrect={false}
          returnKeyType="search"
        />
        {view.query ? (
          <TouchableOpacity
            onPress={() => set({ query: '' })}
            hitSlop={HIT_SLOP}
            accessibilityRole="button"
            accessibilityLabel="Clear search"
          >
            <IconifyIcon name="lucide:x" size={16} color={colors.textSecondary} />
          </TouchableOpacity>
        ) : null}
      </View>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={s.chipRow}
      >
        <Chip label="All" selected={view.filter === 'all'} onPress={() => set({ filter: 'all' })} />
        <Chip label={dueLabel} selected={view.filter === 'due'} onPress={() => set({ filter: 'due' })} />
        <Text style={s.chipGroup}>Sort:</Text>
        <Chip label="Newest" selected={view.sort === 'newest'} onPress={() => set({ sort: 'newest' })} />
        <Chip label="Most Due" selected={view.sort === 'due'} onPress={() => set({ sort: 'due' })} />
        <Chip label="A to Z" selected={view.sort === 'name'} onPress={() => set({ sort: 'name' })} />
      </ScrollView>
    </View>
  );
};
