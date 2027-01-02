import React, { useEffect, useRef } from 'react';
import {
  AccessibilityInfo,
  Animated,
  Easing,
  Pressable,
  TouchableOpacity,
  useWindowDimensions,
  Vibration,
  View,
} from 'react-native';
import { Text } from './ui/Text';
import { IconifyIcon, type IconifyName } from './ui/IconifyIcon';
import { VoiceOverlay } from './VoiceOverlay';
import { tourRef } from '../lib/tourTargets';
import { useVoiceInput } from '../lib/voiceInput';
import { animated, computed, CORNER_BUTTON, outerFanAngle } from '../styles/global';
import { GradientRing } from './ui/GradientRing';
import { useStyles } from '../styles/useStyles';
import { useFields } from '../stores/useFields';

export interface FanMenuItem {
  id: string;
  label: string;
  icon: IconifyName;
  active: boolean;
  onPress: () => void;
}

interface Props {
  /** In order of use: the first ones go on the inner ring, nearest the thumb */
  items: FanMenuItem[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSearch: () => void;
  /** `spoken` is what was said while the button was held */
  onAssistant: (spoken?: string) => void;
  /** Space below the buttons */
  bottom: number;
  /** A tour shows the buttons without letting them be tapped */
  locked?: boolean;
}

/** From the left edge over the top to the right edge. The outer ring starts higher, so it stays on a narrow screen. */
const angleOf = (ring: number, place: number, count: number, outerStart: number) => {
  if (count === 1) return 90;
  const start = ring ? outerStart : count === 2 ? 40 : 18;
  return start + ((180 - 2 * start) * place) / (count - 1);
};

/** The three bottom buttons: search on the left, the menu that opens in two rings in the centre, and the assistant on the right. */
export const FanMenu: React.FC<Props> = ({
  items,
  open,
  onOpenChange,
  onSearch,
  onAssistant,
  bottom,
  locked = false,
}) => {
  const { s, colors } = useStyles();
  const progress = useRef(new Animated.Value(0)).current;
  const [{ rendered }, { rendered: setRendered }] = useFields(() => ({
    rendered: false,
  }));
  const reduceMotion = useRef(false);

  const [{ held, heard, nothingHeard }, { held: setHeld, heard: setHeard, nothingHeard: setNothingHeard }] = useFields(
    () => ({
      // Hold the assistant button to speak
      held: false,
      heard: '',
      nothingHeard: false,
    }),
  );
  const words = useRef('');
  const voice = useVoiceInput(
    (text) => {
      words.current = text;
      setHeard(text);
    },
    () => (words.current ? onAssistant(words.current) : setNothingHeard(true)),
  );
  const voiceError = voice.error || (nothingHeard ? 'I did not hear anything. Please try again.' : '');
  const speaking = voice.listening || !!voiceError;
  const startSpeaking = () => {
    if (voice.listening) return;
    words.current = '';
    setHeard('');
    setNothingHeard(false);
    setHeld(true);
    Vibration.vibrate(25);
    voice.toggle('');
  };
  const stopSpeaking = () => {
    if (!held) return;
    setHeld(false);
    voice.finish();
  };
  const closeVoice = () => {
    setHeld(false);
    setNothingHeard(false);
    voice.cancel();
    voice.clearError();
  };

  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled()
      .then((reduce) => {
        reduceMotion.current = reduce;
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (open) setRendered(true);
    const animation = Animated.timing(progress, {
      toValue: open ? 1 : 0,
      duration: reduceMotion.current ? 0 : open ? 320 : 180,
      easing: open ? Easing.out(Easing.cubic) : Easing.in(Easing.cubic),
      useNativeDriver: true,
    });
    animation.start(({ finished }) => {
      if (finished && !open) setRendered(false);
    });
    return () => animation.stop();
  }, [open, progress, setRendered]);

  const { width } = useWindowDimensions();
  const outerStart = outerFanAngle(width);
  const innerCount = items.length > 5 ? 3 : 2;
  const rings = [items.slice(0, innerCount), items.slice(innerCount)];

  return (
    <View
      style={[s.cornerLayer, locked && s.noTouch]}
      importantForAccessibility={locked ? 'no-hide-descendants' : 'auto'}
    >
      {rendered && (
        <Animated.View style={[s.fanScrim, animated.fade(progress)]}>
          <Pressable
            style={s.fill}
            onPress={() => onOpenChange(false)}
            accessibilityRole="button"
            accessibilityLabel="Close menu"
          />
        </Animated.View>
      )}

      {rendered &&
        [1, 0].map((ring) => (
          <Animated.View
            key={ring}
            style={[
              s.fanDisc,
              ring ? s.fanDiscOuter : s.fanDiscInner,
              computed.fanDisc(ring, bottom),
              animated.fanDiscOut(progress, ring),
            ]}
          />
        ))}

      {rendered &&
        rings.map((ringItems, ring) =>
          ringItems.map((item, i) => (
            <Animated.View
              key={item.id}
              style={[
                s.fanItem,
                computed.fanItem(bottom),
                animated.fanOut(
                  progress,
                  ring,
                  angleOf(ring, i, ringItems.length, outerStart),
                  ringItems.length > 1 && (i === 0 || i === ringItems.length - 1),
                ),
              ]}
            >
              <TouchableOpacity
                style={s.fanItemTouch}
                activeOpacity={0.7}
                disabled={!open}
                onPress={() => {
                  onOpenChange(false);
                  item.onPress();
                }}
                accessibilityRole="menuitem"
                accessibilityLabel={item.label}
                accessibilityState={{ selected: item.active }}
              >
                <View style={[s.fanIcon, item.active && s.fanIconActive]}>
                  <IconifyIcon name={item.icon} size={21} color={item.active ? colors.onPrimary : colors.primary} />
                </View>
                <Text style={[s.fanLabel, item.active && s.fanLabelActive]} numberOfLines={1}>
                  {item.label}
                </Text>
              </TouchableOpacity>
            </Animated.View>
          )),
        )}

      {speaking && (
        <VoiceOverlay
          listening={voice.listening}
          held={held}
          heard={heard}
          error={voiceError}
          bottom={bottom}
          onCancel={closeVoice}
          onType={() => {
            closeVoice();
            onAssistant();
          }}
        />
      )}

      {!open && !speaking && (
        <TouchableOpacity
          ref={tourRef('corner.search')}
          style={[s.searchButton, computed.bottom(bottom)]}
          activeOpacity={0.85}
          onPress={onSearch}
          accessibilityRole="button"
          accessibilityLabel="Search app"
        >
          <IconifyIcon name="lucide:search" size={22} color={colors.primary} />
        </TouchableOpacity>
      )}

      {!open && (
        <TouchableOpacity
          ref={tourRef('corner.assistant')}
          style={[s.assistantButton, voice.listening && s.assistantButtonOn, computed.bottom(bottom)]}
          activeOpacity={0.85}
          onPress={() => {
            // A tap while listening means "I am done"
            if (voice.listening) return voice.finish();
            closeVoice();
            onAssistant();
          }}
          onLongPress={startSpeaking}
          delayLongPress={300}
          onPressOut={stopSpeaking}
          pressRetentionOffset={400}
          accessibilityRole="button"
          accessibilityLabel="Store Assistant"
          accessibilityHint="Hold to speak"
        >
          <GradientRing size={CORNER_BUTTON} colors={colors.ringAssistant} />
          <IconifyIcon
            name={voice.listening ? 'lucide:mic' : 'lucide:sparkles'}
            size={24}
            color={voice.listening ? colors.onPrimary : colors.assistantIcon}
          />
        </TouchableOpacity>
      )}

      {!speaking && (
        <TouchableOpacity
          ref={tourRef('corner.menu')}
          style={[s.menuButton, computed.bottom(bottom)]}
          activeOpacity={0.85}
          onPress={() => onOpenChange(!open)}
          accessibilityRole="button"
          accessibilityLabel={open ? 'Close menu' : 'Menu'}
          accessibilityState={{ expanded: open }}
        >
          <IconifyIcon name={open ? 'lucide:x' : 'lucide:menu'} size={24} color={colors.onPrimary} />
        </TouchableOpacity>
      )}
    </View>
  );
};
