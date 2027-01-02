import type { View } from 'react-native';
import { NAV_CLEARANCE } from '../styles/global';
import { scrollFor, type Box } from './tourLayout';
import { tourScroller, tourTarget } from './tourTargets';

type Node = React.ComponentRef<typeof View>;

const inWindow = (node: Pick<Node, 'measureInWindow'>) =>
  new Promise<Box>((done) =>
    node.measureInWindow((x, y, width, height) =>
      done({ x: x || 0, y: y || 0, width: width || 0, height: height || 0 }),
    ),
  );

/** Where the target is, counted from the tour layer, as a window does not always start at the top of the phone */
export async function findTarget(id: string, layer: Node): Promise<Box | null> {
  const node = tourTarget(id);
  if (!node) return null;
  const [box, from] = await Promise.all([inWindow(node), inWindow(layer)]);
  if (!box.width || !box.height) return null;
  return { ...box, x: box.x - from.x, y: box.y - from.y };
}

/** Scrolls the target's page so the target is in view. Does nothing for a target that does not scroll. */
export async function scrollToTarget(id: string): Promise<void> {
  const node = tourTarget(id);
  const scroller = tourScroller(id);
  const content = scroller?.getInnerViewRef?.();
  const frame = scroller?.getNativeScrollRef?.();
  if (!node || !scroller || !content || !frame) return;
  const place = await new Promise<number | null>((done) =>
    node.measureLayout(
      content,
      (_x, y) => done(y),
      () => done(null),
    ),
  );
  if (place === null) return;
  const [box, view] = await Promise.all([inWindow(node), inWindow(frame)]);
  const y = scrollFor(box, view, place, NAV_CLEARANCE);
  if (y !== null) scroller.scrollTo({ y, animated: false });
}
