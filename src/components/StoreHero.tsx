import React from 'react';
import Svg, { Circle, G, Path, Rect } from 'react-native-svg';
import { useAppStore } from '../lib/store';

/** Flat shopfront drawn from the theme colours, so it matches the app in light and dark mode. */
export const StoreHero: React.FC<{ size: number }> = ({ size }) => {
  const { colors } = useAppStore('colors');
  const { primary, primaryLight, card, border, textTertiary, background } = colors;
  return (
    <Svg width={size} height={size} viewBox="0 0 280 280">
      <Circle cx={140} cy={140} r={136} fill={primaryLight} />
      {/* Shop */}
      <Rect x={62} y={112} width={156} height={104} fill={card} />
      <Rect x={52} y={216} width={176} height={8} rx={4} fill={textTertiary} />
      {/* Awning */}
      <Path d="M66 74H214L230 112H50Z" fill={primary} />
      {[0, 1, 2, 3, 4].map((i) => (
        <Path key={i} d={`M${50 + i * 36} 112h36v6a18 18 0 0 1-36 0Z`} fill={i % 2 ? background : primary} />
      ))}
      {/* Shelves */}
      <Rect x={74} y={164} width={76} height={4} fill={border} />
      <Rect x={74} y={204} width={76} height={4} fill={border} />
      <Rect x={80} y={148} width={16} height={16} rx={2} fill={primary} />
      <Rect x={101} y={142} width={14} height={22} rx={2} fill={textTertiary} />
      <Rect x={120} y={150} width={22} height={14} rx={2} fill={primary} opacity={0.55} />
      <Rect x={80} y={184} width={24} height={20} rx={2} fill={textTertiary} />
      <Rect x={109} y={190} width={14} height={14} rx={2} fill={primary} />
      <Rect x={128} y={182} width={14} height={22} rx={2} fill={primary} opacity={0.55} />
      {/* Door */}
      <Rect x={164} y={146} width={40} height={70} rx={3} fill={border} />
      <Circle cx={196} cy={183} r={2.5} fill={primary} />
      {/* Bill */}
      <G>
        <Path
          d="M190 162h52v74l-8.7-6-8.7 6-8.6-6-8.7 6-8.6-6-8.7 6Z"
          fill={background}
          stroke={primary}
          strokeWidth={3}
          strokeLinejoin="round"
        />
        <Rect x={200} y={174} width={32} height={4} rx={2} fill={primary} />
        <Rect x={200} y={185} width={22} height={4} rx={2} fill={textTertiary} />
        <Rect x={200} y={196} width={28} height={4} rx={2} fill={textTertiary} />
        <Path
          d="M203 212l6 6 12-12"
          fill="none"
          stroke={primary}
          strokeWidth={4}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </G>
    </Svg>
  );
};
