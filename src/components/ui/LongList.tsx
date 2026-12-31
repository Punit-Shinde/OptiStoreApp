import React from 'react';
import { FlatList, View, type StyleProp, type ViewStyle } from 'react-native';
import { useStyles } from '../../styles/useStyles';

interface Props<T> {
  items: T[];
  keyOf: (item: T) => string;
  renderItem: (item: T) => React.ReactElement;
  /** Scrolls away with the list */
  header?: React.ReactElement;
  /** Under the header, and stays at the top while the list scrolls */
  sticky?: React.ReactElement;
  /** Shown when there are no items */
  empty?: React.ReactElement | null;
  /** Padding around everything. Space between items comes with the list. */
  contentStyle?: StyleProp<ViewStyle>;
  /** Around each item */
  itemStyle?: StyleProp<ViewStyle>;
}

const STICKY = Symbol('sticky');

/** A page with a long list: only the cards near the screen are drawn, so 1,000 are as quick as 10. */
export function LongList<T>({ items, keyOf, renderItem, header, sticky, empty, contentStyle, itemStyle }: Props<T>) {
  const { s } = useStyles();
  // The list can only hold one of its own rows at the top, so the sticky part is its first row
  const rows: (T | typeof STICKY)[] = sticky ? [STICKY, ...items] : items;
  return (
    <FlatList
      data={rows}
      keyExtractor={(row) => (row === STICKY ? 'sticky' : keyOf(row as T))}
      renderItem={({ item }) =>
        item === STICKY ? sticky! : <View style={[s.listItem, itemStyle]}>{renderItem(item as T)}</View>
      }
      ListHeaderComponent={header}
      ListFooterComponent={items.length || !empty ? undefined : empty}
      stickyHeaderIndices={sticky ? [header ? 1 : 0] : undefined}
      contentContainerStyle={contentStyle}
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      initialNumToRender={8}
      maxToRenderPerBatch={8}
      windowSize={7}
      removeClippedSubviews={false}
    />
  );
}
