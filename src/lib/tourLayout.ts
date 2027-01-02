export interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface TourPlace {
  /** The bright part round the button. Null when the card stands alone in the centre. */
  hole: Box | null;
  /** The dim parts, which fill everything else */
  shade: Box[];
  /** The room the card may use. It never grows out of it: its text scrolls instead. */
  card: Box;
  align: 'flex-start' | 'center' | 'flex-end';
}

const EDGE = 12;
const GAP = 12;
/** Space between the button and its highlight */
const AROUND = 6;
/** The least room for a title, two lines of text and the buttons */
const MIN_CARD = 180;

/** The part of the target that is on the screen, in whole pixels so no line shows between the dim parts */
export function holeFor(target: Box, screen: { width: number; height: number }): Box | null {
  const x = Math.max(0, Math.floor(target.x - AROUND));
  const y = Math.max(0, Math.floor(target.y - AROUND));
  const width = Math.min(screen.width, Math.ceil(target.x + target.width + AROUND)) - x;
  const height = Math.min(screen.height, Math.ceil(target.y + target.height + AROUND)) - y;
  return width > 2 * AROUND && height > 2 * AROUND ? { x, y, width, height } : null;
}

/** Where the highlight, the dim parts and the card go. All boxes count from the top left of the tour layer. */
export function placeTour(
  target: Box | null,
  screen: { width: number; height: number },
  safe: { top: number; bottom: number },
): TourPlace {
  const top = safe.top + EDGE;
  const bottom = screen.height - safe.bottom - EDGE;
  const slot = (from: number, to: number): Box => ({
    x: EDGE,
    y: from,
    width: Math.max(0, screen.width - 2 * EDGE),
    height: Math.max(0, to - from),
  });
  const hole = target && holeFor(target, screen);
  if (!hole) {
    return { hole: null, shade: [{ x: 0, y: 0, ...screen }], card: slot(top, bottom), align: 'center' };
  }

  const holeEnd = hole.y + hole.height;
  const right = hole.x + hole.width;
  const shade = [
    { x: 0, y: 0, width: screen.width, height: hole.y },
    { x: 0, y: holeEnd, width: screen.width, height: screen.height - holeEnd },
    { x: 0, y: hole.y, width: hole.x, height: hole.height },
    { x: right, y: hole.y, width: screen.width - right, height: hole.height },
  ];
  const above = slot(top, hole.y - GAP);
  const below = slot(holeEnd + GAP, bottom);
  // A target that fills the screen leaves no room beside it, so the card covers its end
  if (Math.max(above.height, below.height) < MIN_CARD) {
    return { hole, shade, card: slot(top, bottom), align: 'flex-end' };
  }
  return below.height >= above.height
    ? { hole, shade, card: below, align: 'flex-start' }
    : { hole, shade, card: above, align: 'flex-end' };
}

/**
 * How far to scroll so the target is in view, or null when it already is. `place` is the target's top inside the
 * scrolled content, and `covered` is what the corner buttons hide at the bottom.
 */
export function scrollFor(target: Box, view: Box, place: number, covered: number): number | null {
  const top = target.y - view.y;
  const end = view.height - covered;
  if (top >= 0 && top + target.height <= end) return null;
  // Above the scrolled content, such as a button in a fixed header
  if (place < 0) return null;
  return Math.max(0, place - Math.max(EDGE, (end - target.height) / 3));
}
