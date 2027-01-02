import React, { useEffect, useRef } from 'react';
import { AccessibilityInfo, Platform, ScrollView, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useStore } from 'zustand';
import { Text } from './ui/Text';
import { Button } from './ui/Button';
import { holeFor, placeTour, type Box } from '../lib/tourLayout';
import { findTarget, scrollToTarget } from '../lib/tourMeasure';
import { endTour } from '../lib/tourProgress';
import { goToTourStep, runningTour, type Tour, type TourStep } from '../lib/tours';
import { typed, useFields } from '../stores/useFields';
import { HIT_SLOP } from '../styles/global';
import { pageTourStyles as styles, tourBox } from '../styles/screens/pageTour';
import { useStyles } from '../styles/useStyles';

/** How long a button may take to show before the card goes to the centre */
const WAIT_MS = 800;
const LOOK_EVERY_MS = 80;

interface Props {
  /** The window this one is drawn in. Without it, it is for the pages. */
  window?: TourStep['window'];
}

/**
 * The running tour: points at one real button at a time and says what it does. Drawn once over the pages, and once
 * inside each window that has steps, as a window covers everything below it.
 */
export const PageTour: React.FC<Props> = ({ window: place }) => {
  const tour = useStore(runningTour, (state) => state.tour);
  const index = useStore(runningTour, (state) => state.index);
  return tour ? <TourLayer tour={tour} index={index} place={place} /> : null;
};

const near = (a: Box, b: Box) =>
  (['x', 'y', 'width', 'height'] as const).every((side) => Math.abs(a[side] - b[side]) <= 1);

const TourLayer: React.FC<{ tour: Tour; index: number; place: Props['window'] }> = ({ tour, index, place }) => {
  const { s } = useStyles();
  const insets = useSafeAreaInsets();
  const layer = useRef<React.ComponentRef<typeof View>>(null);
  const heading = useRef<React.ComponentRef<typeof View>>(null);
  const [{ size, shown }, { size: setSize, shown: setShown }] = useFields(() => ({
    size: { width: 0, height: 0 },
    /** What was found for a step. A box of null puts the card in the centre. */
    shown: typed<{ step: TourStep; box: Box | null } | null>(null),
  }));

  const step = tour.steps[index];
  const isHere = !!step && step.window === place;
  const isReady = isHere && shown?.step === step;

  useEffect(() => {
    if (!isHere || !size.width) return;
    const { target } = step;
    let isOver = false;
    let last: Box | null = null;
    let seenAt = Date.now();
    const show = (box: Box | null) =>
      setShown((old) =>
        old?.step === step && (box && old.box ? near(box, old.box) : box === old.box) ? old : { step, box },
      );

    const look = async () => {
      if (!target || Date.now() - seenAt >= WAIT_MS) show(null);
      if (!target || !layer.current) return;
      const box = await findTarget(target, layer.current);
      if (isOver) return;
      // Ready after two looks in the same place, as a page or window can still move
      const isStill = !!box && !!last && near(box, last);
      last = box;
      if (box && !isStill) await scrollToTarget(target);
      else if (box && holeFor(box, size)) {
        seenAt = Date.now();
        show(box);
      }
    };
    const lookSafely = () => void look().catch((err) => console.warn('[PageTour] Could not find the button:', err));

    lookSafely();
    // Keeps looking, as a page can still load or move while its card is open
    const timer = setInterval(lookSafely, LOOK_EVERY_MS);
    return () => {
      isOver = true;
      clearInterval(timer);
    };
  }, [step, isHere, size, setShown]);

  useEffect(() => {
    if (isReady && Platform.OS !== 'web' && heading.current)
      AccessibilityInfo.sendAccessibilityEvent(heading.current, 'focus');
  }, [isReady, step]);

  const { hole, shade, card, align } = placeTour(isReady && shown ? shown.box : null, size, insets);
  const stepNumber = index + 1;
  const isLast = stepNumber === tour.steps.length;

  return (
    <View
      ref={layer}
      style={styles.layer}
      collapsable={false}
      // Every touch stops here, also on the highlighted button: a tour must never press anything
      onStartShouldSetResponder={() => true}
      accessibilityViewIsModal={isHere}
      onLayout={({ nativeEvent: { layout } }) =>
        setSize((old) =>
          old.width === layout.width && old.height === layout.height
            ? old
            : { width: layout.width, height: layout.height },
        )
      }
    >
      {isHere && shade.map((box, i) => <View key={i} style={[styles.shade, tourBox(box)]} />)}
      {hole && <View style={[styles.hole, s.linePrimary, tourBox(hole)]} />}
      {isReady && (
        <View style={tourBox(card, align)}>
          <View style={[styles.card, s.fillCard]}>
            <ScrollView key={index} style={styles.words}>
              <View ref={heading} accessible accessibilityRole="header" collapsable={false}>
                <Text style={[styles.count, s.textMuted]}>
                  Step {stepNumber} of {tour.steps.length}
                </Text>
                <Text style={[styles.title, s.text]}>{step.title}</Text>
              </View>
              <Text style={[styles.text, s.textMuted]}>{step.text}</Text>
            </ScrollView>
            <View style={styles.actions}>
              {isLast ? (
                <View />
              ) : (
                <TouchableOpacity style={styles.skip} hitSlop={HIT_SLOP} onPress={endTour} accessibilityRole="button">
                  <Text style={[styles.skipText, s.textMuted]}>Skip</Text>
                </TouchableOpacity>
              )}
              <View style={[s.row, s.gap10]}>
                {index > 0 && (
                  <Button title="Back" variant="outline" size="sm" onPress={() => goToTourStep(index - 1)} />
                )}
                <Button
                  title={isLast ? 'Done' : 'Next'}
                  size="sm"
                  onPress={() => (isLast ? endTour() : goToTourStep(index + 1))}
                />
              </View>
            </View>
          </View>
        </View>
      )}
    </View>
  );
};
