import React, { useEffect, useRef } from 'react';
import {
  ActivityIndicator,
  Image,
  Modal,
  StyleSheet,
  TouchableOpacity,
  View,
  useWindowDimensions,
  type GestureResponderEvent,
} from 'react-native';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import {
  cropProfilePhoto,
  keepCovered,
  openPhoto,
  rotatePhoto,
  shownSize,
  type Photo,
  type Placement,
} from '../lib/photoCrop';
import { computed, HIT_SLOP } from '../styles/global';
import { useStyles } from '../styles/useStyles';
import { Button } from './ui/Button';
import { IconifyIcon } from './ui/IconifyIcon';
import { Text } from './ui/Text';
import { typed, useFields } from '../stores/useFields';
import { useMutation } from '../stores/useMutation';

interface Props {
  uri: string;
  /** A square with its clear parts kept, instead of a circle */
  logo?: boolean;
  onCancel: () => void;
  onDone: (photo: string) => void;
}

/** Full screen: move, zoom and turn a photo inside a circle, or a square for a logo. */
export const PhotoAdjuster: React.FC<Props> = (props) => (
  <Modal visible animationType="fade" onRequestClose={props.onCancel} statusBarTranslucent navigationBarTranslucent>
    <SafeAreaProvider>
      <Editor {...props} />
    </SafeAreaProvider>
  </Modal>
);

const CENTRED: Placement = { zoom: 1, x: 0, y: 0 };

const Editor: React.FC<Props> = ({ uri, logo = false, onCancel, onDone }) => {
  const { s, colors } = useStyles();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const frame = Math.max(200, Math.min(320, width - 48, Math.round(height * 0.45)));
  const [{ photo, placement, problem }, { photo: setPhoto, placement: setPlacement, problem: setProblem }] = useFields(
    () => ({
      photo: typed<Photo | null>(null),
      placement: typed<Placement>(CENTRED),
      problem: '',
    }),
  );
  const isOpen = useRef(true);
  // Where the fingers and the photo were when this touch started
  const grip = useRef({ fingers: 0, x: 0, y: 0, spread: 0, from: CENTRED });

  useEffect(() => {
    isOpen.current = true;
    openPhoto(uri, logo)
      .then((opened) => isOpen.current && setPhoto(opened))
      .catch((err) => {
        console.warn('[PhotoAdjuster] Could not open the photo:', err);
        if (isOpen.current) setProblem('This photo could not be opened. Please try another one.');
      });
    return () => {
      isOpen.current = false;
    };
  }, [uri, logo, setPhoto, setProblem]);

  const place = (next: Placement) => photo && setPlacement(keepCovered(photo, frame, next));

  const readTouch = ({ nativeEvent }: GestureResponderEvent) => {
    const touches = nativeEvent.touches?.length ? nativeEvent.touches : [nativeEvent];
    const [a, b] = touches;
    return b
      ? {
          fingers: 2,
          x: (a.pageX + b.pageX) / 2,
          y: (a.pageY + b.pageY) / 2,
          spread: Math.hypot(a.pageX - b.pageX, a.pageY - b.pageY),
        }
      : { fingers: 1, x: a.pageX, y: a.pageY, spread: 0 };
  };
  const onTouch = (event: GestureResponderEvent) => {
    grip.current = { ...readTouch(event), from: placement };
  };
  const onMove = (event: GestureResponderEvent) => {
    const now = readTouch(event);
    // A finger was added or lifted: go on from here, so the photo does not jump
    if (now.fingers !== grip.current.fingers) return onTouch(event);
    const { x, y, spread, from } = grip.current;
    const zoomBy = spread > 0 ? now.spread / spread : 1;
    place({ zoom: from.zoom * zoomBy, x: from.x * zoomBy + now.x - x, y: from.y * zoomBy + now.y - y });
  };
  const zoomTo = (zoom: number) => {
    const by = zoom / placement.zoom;
    place({ zoom, x: placement.x * by, y: placement.y * by });
  };

  const { busy: isBusy, submit } = useMutation();
  const run = (failText: string, job: () => Promise<void>) =>
    submit(
      () => {
        setProblem('');
        return job();
      },
      () => setProblem(failText),
    );
  const rotate = () =>
    run('The photo could not be turned. Please try again.', async () => {
      const turned = await rotatePhoto(photo!);
      if (!isOpen.current) return;
      setPhoto(turned);
      setPlacement(CENTRED);
    });
  const done = () =>
    run('The photo could not be saved. Please try again.', async () => {
      const cropped = await cropProfilePhoto(photo!, frame, placement);
      if (isOpen.current) onDone(cropped);
    });

  const shown = photo && shownSize(photo, frame, placement.zoom);
  const half = frame / 2;
  const r = half - 1;
  const outsideCircle = `M0 0H${frame}V${frame}H0Z M${half} ${half - r}A${r} ${r} 0 1 0 ${half} ${half + r}A${r} ${r} 0 1 0 ${half} ${half - r}Z`;
  const locked = !photo || isBusy;

  return (
    <View style={[s.fill, s.fillCanvas, computed.padTop(insets.top), computed.padBottom(Math.max(insets.bottom, 16))]}>
      <View style={s.pageBar}>
        <TouchableOpacity
          style={s.pageBack}
          onPress={onCancel}
          hitSlop={HIT_SLOP}
          accessibilityRole="button"
          accessibilityLabel="Cancel"
        >
          <IconifyIcon name="lucide:x" size={18} color={colors.text} />
        </TouchableOpacity>
        <Text style={s.pageTitle}>{logo ? 'Adjust Logo' : 'Adjust Photo'}</Text>
      </View>

      <View style={s.cropStage}>
        <View
          style={[s.cropFrame, computed.width(frame), computed.height(frame)]}
          onStartShouldSetResponder={() => !locked}
          onMoveShouldSetResponder={() => !locked}
          onResponderGrant={onTouch}
          onResponderMove={onMove}
          accessibilityLabel="Photo, drag to move"
        >
          {photo && shown ? (
            <Image
              source={{ uri: photo.uri }}
              style={computed.box(
                (frame - shown.width) / 2 + placement.x,
                (frame - shown.height) / 2 + placement.y,
                shown.width,
                shown.height,
              )}
            />
          ) : (
            !problem && <ActivityIndicator color={colors.primary} />
          )}
          <View style={[StyleSheet.absoluteFill, s.noTouch]}>
            <Svg width={frame} height={frame}>
              {logo ? (
                <Rect
                  x={1}
                  y={1}
                  width={frame - 2}
                  height={frame - 2}
                  fill="none"
                  stroke={colors.primary}
                  strokeWidth={2}
                />
              ) : (
                <>
                  <Path d={outsideCircle} fill={colors.background} fillOpacity={0.72} fillRule="evenodd" />
                  <Circle cx={half} cy={half} r={r} fill="none" stroke={colors.primary} strokeWidth={2} />
                </>
              )}
            </Svg>
          </View>
        </View>
        <Text style={[s.pageNote, s.textCentre, !!problem && s.textDanger]}>
          {problem || 'Drag to move. Pinch, or use the buttons, to zoom.'}
        </Text>
        <View style={s.cropTools}>
          <Button
            title="−"
            variant="outline"
            size="sm"
            disabled={locked}
            onPress={() => zoomTo(placement.zoom - 0.25)}
            accessibilityLabel="Zoom out"
          />
          <Text style={s.cropZoom}>{placement.zoom.toFixed(1)}×</Text>
          <Button
            title="+"
            variant="outline"
            size="sm"
            disabled={locked}
            onPress={() => zoomTo(placement.zoom + 0.25)}
            accessibilityLabel="Zoom in"
          />
          <Button title="Rotate" variant="outline" size="sm" disabled={locked} onPress={rotate} />
          <Button title="Reset" variant="outline" size="sm" disabled={locked} onPress={() => setPlacement(CENTRED)} />
        </View>
      </View>
      <View style={s.cropFooter}>
        <Button title={isBusy ? 'Please wait...' : logo ? 'Use Logo' : 'Use Photo'} disabled={locked} onPress={done} />
      </View>
    </View>
  );
};
