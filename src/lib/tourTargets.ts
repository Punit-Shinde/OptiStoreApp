import type { ScrollView, View } from 'react-native';

/** The buttons and scrolling pages that tours can point at, by name. Filled by the refs below. */
type Node = React.ComponentRef<typeof View>;
type Scroller = React.ComponentRef<typeof ScrollView>;

const targets = new Map<string, Node>();
const scrollers = new Map<string, Scroller>();

const keep =
  <T>(map: Map<string, T>) =>
  (id: string) => {
    const made = refs.get(id) as ((node: T | null) => void) | undefined;
    if (made) return made;
    let own: T | null = null;
    const ref = (node: T | null) => {
      if (node) map.set(id, node);
      // The next page may already have taken the name
      else if (map.get(id) === own) map.delete(id);
      own = node;
    };
    refs.set(id, ref as (node: never) => void);
    return ref;
  };
/** One function for each name, so React does not detach and attach it on every render */
const refs = new Map<string, (node: never) => void>();

/** Marks a button: `<View ref={tourRef('billing.search')} collapsable={false}>` */
export const tourRef = keep(targets);
/** Marks what scrolls: `<ScrollView ref={tourScrollRef('billing.scroll')}>`. Named "<the part of the target before the dot>.scroll". */
export const tourScrollRef = keep(scrollers);

export const tourTarget = (id: string) => targets.get(id);
/** What has to scroll to bring this target into view */
export const tourScroller = (id: string) => scrollers.get(`${id.split('.')[0]}.scroll`);
