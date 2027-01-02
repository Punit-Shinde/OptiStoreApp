import React from 'react';
import Svg, { Circle, G, Line, Path, Rect } from 'react-native-svg';
import { useAppStore } from '../lib/store';
import { StoreHero } from './StoreHero';

export type EmptyIllustrationKind =
  | 'inventory'
  | 'invoices'
  | 'customers'
  | 'suppliers'
  | 'register'
  | 'alerts'
  | 'analytics'
  | 'staff'
  | 'accounts'
  | 'billing';

/** Theme-aware spot illustrations for empty states and zero-data screens. */
export const EmptyIllustration: React.FC<{ kind: EmptyIllustrationKind; size?: number }> = ({ kind, size = 96 }) => {
  const { colors } = useAppStore('colors');
  const { primary, primaryLight, card, border, textTertiary, success, successLight } = colors;

  switch (kind) {
    case 'inventory':
      return (
        <Svg width={size} height={size} viewBox="0 0 120 120">
          <Circle cx={60} cy={60} r={54} fill={primaryLight} />
          <Rect x={26} y={44} width={68} height={52} rx={8} fill={card} stroke={border} strokeWidth={2} />
          <Path d="M26 58H94" stroke={border} strokeWidth={2} />
          <Rect x={34} y={34} width={22} height={18} rx={4} fill={primary} />
          <Rect x={62} y={30} width={24} height={22} rx={4} fill={primary} opacity={0.45} />
          <Rect x={36} y={66} width={20} height={20} rx={4} fill={border} />
          <Rect x={64} y={66} width={20} height={20} rx={4} fill={primary} opacity={0.75} />
        </Svg>
      );

    case 'invoices':
      return (
        <Svg width={size} height={size} viewBox="0 0 120 120">
          <Circle cx={60} cy={60} r={54} fill={primaryLight} />
          <Path
            d="M34 24H86V94L77 88L68 94L60 88L52 94L43 88L34 94Z"
            fill={card}
            stroke={primary}
            strokeWidth={2.5}
            strokeLinejoin="round"
          />
          <Rect x={44} y={38} width={32} height={5} rx={2.5} fill={primary} />
          <Rect x={44} y={50} width={24} height={4} rx={2} fill={textTertiary} />
          <Rect x={44} y={60} width={28} height={4} rx={2} fill={textTertiary} />
          <Path d="M46 74H74" stroke={border} strokeWidth={2} strokeLinecap="round" />
        </Svg>
      );

    case 'customers':
      return (
        <Svg width={size} height={size} viewBox="0 0 120 120">
          <Circle cx={60} cy={60} r={54} fill={primaryLight} />
          <Circle cx={48} cy={46} r={13} fill={primary} />
          <Path d="M26 84C26 70 36 63 48 63C60 63 70 70 70 84" fill={card} stroke={primary} strokeWidth={2.5} />
          <Circle cx={78} cy={50} r={10} fill={primary} opacity={0.55} />
          <Path d="M64 84C64 73 70 67 78 67C86 67 92 73 92 84" fill={card} stroke={border} strokeWidth={2} />
        </Svg>
      );

    case 'suppliers':
      return (
        <Svg width={size} height={size} viewBox="0 0 120 120">
          <Circle cx={60} cy={60} r={54} fill={primaryLight} />
          <Rect x={22} y={42} width={48} height={34} rx={5} fill={card} stroke={primary} strokeWidth={2.5} />
          <Path d="M70 50H86L96 62V76H70Z" fill={primary} opacity={0.8} />
          <Circle cx={38} cy={80} r={8} fill={card} stroke={primary} strokeWidth={3} />
          <Circle cx={82} cy={80} r={8} fill={card} stroke={primary} strokeWidth={3} />
        </Svg>
      );

    case 'register':
      return (
        <Svg width={size} height={size} viewBox="0 0 120 120">
          <Circle cx={60} cy={60} r={54} fill={primaryLight} />
          <Rect x={24} y={36} width={72} height={50} rx={8} fill={card} stroke={primary} strokeWidth={2.5} />
          <Rect x={34} y={46} width={52} height={14} rx={4} fill={primaryLight} />
          <Rect x={48} y={70} width={24} height={6} rx={3} fill={primary} />
        </Svg>
      );

    case 'alerts':
      return (
        <Svg width={size} height={size} viewBox="0 0 120 120">
          <Circle cx={60} cy={60} r={54} fill={successLight} />
          <Circle cx={60} cy={60} r={30} fill={card} stroke={success} strokeWidth={3} />
          <Path
            d="M47 60L56 69L74 51"
            fill="none"
            stroke={success}
            strokeWidth={4.5}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </Svg>
      );

    case 'staff':
      return (
        <Svg width={size} height={size} viewBox="0 0 120 120">
          <Circle cx={60} cy={60} r={54} fill={primaryLight} />
          <Rect x={30} y={28} width={60} height={68} rx={9} fill={card} stroke={primary} strokeWidth={2.5} />
          <Rect x={50} y={22} width={20} height={11} rx={4} fill={primary} />
          <Circle cx={60} cy={52} r={9} fill={primary} opacity={0.75} />
          <Path d="M43 80C43 70 50 65 60 65C70 65 77 70 77 80Z" fill={primary} opacity={0.75} />
          <Rect x={46} y={86} width={28} height={4} rx={2} fill={textTertiary} />
        </Svg>
      );

    case 'accounts':
      return (
        <Svg width={size} height={size} viewBox="0 0 120 120">
          <Circle cx={60} cy={60} r={54} fill={primaryLight} />
          <Rect x={32} y={24} width={56} height={72} rx={9} fill={card} stroke={primary} strokeWidth={2.5} />
          <Rect x={41} y={33} width={38} height={15} rx={4} fill={primary} />
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <Rect
              key={i}
              x={41 + (i % 3) * 14}
              y={i < 3 ? 57 : 72}
              width={10}
              height={10}
              rx={3}
              fill={i === 5 ? primary : textTertiary}
              opacity={i === 5 ? 1 : 0.55}
            />
          ))}
        </Svg>
      );

    case 'billing':
      return (
        <Svg width={size} height={size} viewBox="0 0 120 120">
          <Circle cx={60} cy={60} r={54} fill={primaryLight} />
          <Path d="M47 48V40C47 32 52 27 60 27C68 27 73 32 73 40V48" fill="none" stroke={primary} strokeWidth={4} />
          <Path d="M34 46H86L91 94H29Z" fill={card} stroke={primary} strokeWidth={2.5} strokeLinejoin="round" />
          <Path
            d="M48 69L57 78L73 61"
            fill="none"
            stroke={success}
            strokeWidth={4.5}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </Svg>
      );

    case 'analytics':
      return (
        <Svg width={size} height={size} viewBox="0 0 120 120">
          <Circle cx={60} cy={60} r={54} fill={primaryLight} />
          <Rect x={26} y={66} width={14} height={24} rx={4} fill={primary} opacity={0.45} />
          <Rect x={46} y={50} width={14} height={40} rx={4} fill={primary} opacity={0.75} />
          <Rect x={66} y={36} width={14} height={54} rx={4} fill={primary} />
          <Path
            d="M26 52L48 38L66 44L88 26"
            fill="none"
            stroke={primary}
            strokeWidth={3}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <Circle cx={88} cy={26} r={4} fill={card} stroke={primary} strokeWidth={2.5} />
        </Svg>
      );
  }
};

/** 4 slide-specific theme-aware illustrations for LoginScreen onboarding. */
export const OnboardingSlideHero: React.FC<{ slide: number; size: number }> = ({ slide, size }) => {
  const { colors } = useAppStore('colors');
  const { primary, primaryLight, card, border, textTertiary, background, success } = colors;

  if (slide === 0) {
    return <StoreHero size={size} />;
  }

  if (slide === 1) {
    // Fast POS & GST Invoices + QR
    return (
      <Svg width={size} height={size} viewBox="0 0 280 280">
        <Circle cx={140} cy={140} r={136} fill={primaryLight} />
        <Path
          d="M74 56H206V218L192 208L178 218L164 208L150 218L136 208L122 218L108 208L94 218L74 206Z"
          fill={card}
          stroke={primary}
          strokeWidth={4}
          strokeLinejoin="round"
        />
        <Rect x={94} y={78} width={64} height={9} rx={4.5} fill={primary} />
        <Rect x={94} y={98} width={92} height={6} rx={3} fill={border} />
        <Rect x={94} y={114} width={76} height={6} rx={3} fill={border} />
        <Rect x={94} y={136} width={54} height={54} rx={8} fill={background} stroke={primary} strokeWidth={3} />
        <Rect x={104} y={146} width={14} height={14} rx={2} fill={primary} />
        <Rect x={124} y={146} width={14} height={14} rx={2} fill={primary} />
        <Rect x={104} y={166} width={14} height={14} rx={2} fill={primary} />
        <Rect x={126} y={168} width={10} height={10} rx={2} fill={textTertiary} />
        <Circle cx={196} cy={176} r={26} fill={success} />
        <Path
          d="M184 176L193 185L209 167"
          fill="none"
          stroke={card}
          strokeWidth={5}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </Svg>
    );
  }

  if (slide === 2) {
    // Retail, Wholesale & Khata Ledger
    return (
      <Svg width={size} height={size} viewBox="0 0 280 280">
        <Circle cx={140} cy={140} r={136} fill={primaryLight} />
        <Rect x={62} y={70} width={156} height={140} rx={16} fill={card} stroke={primary} strokeWidth={4} />
        <Line x1={92} y1={70} x2={92} y2={210} stroke={primary} strokeWidth={3} />
        <Rect x={108} y={94} width={88} height={24} rx={6} fill={primaryLight} />
        <Rect x={116} y={102} width={44} height={8} rx={4} fill={primary} />
        <Rect x={108} y={132} width={88} height={24} rx={6} fill={background} stroke={border} strokeWidth={2} />
        <Rect x={116} y={140} width={56} height={8} rx={4} fill={textTertiary} />
        <Rect x={108} y={170} width={88} height={22} rx={6} fill={background} stroke={border} strokeWidth={2} />
        <Circle cx={206} cy={88} r={24} fill={primary} />
        <Path d="M196 88H216M206 78V98" stroke={card} strokeWidth={4} strokeLinecap="round" />
      </Svg>
    );
  }

  // Slide 3: Production & Recipes (BOM)
  return (
    <Svg width={size} height={size} viewBox="0 0 280 280">
      <Circle cx={140} cy={140} r={136} fill={primaryLight} />
      <G>
        <Rect x={52} y={78} width={54} height={54} rx={10} fill={card} stroke={primary} strokeWidth={3} />
        <Circle cx={79} cy={105} r={12} fill={primary} opacity={0.75} />
        <Rect x={52} y={150} width={54} height={54} rx={10} fill={card} stroke={border} strokeWidth={3} />
        <Rect x={66} y={164} width={26} height={26} rx={4} fill={textTertiary} />
      </G>
      <Path
        d="M118 105H144M118 175H144M144 105V175M144 140H168"
        fill="none"
        stroke={primary}
        strokeWidth={4}
        strokeLinecap="round"
      />
      <Rect x={170} y={100} width={66} height={80} rx={12} fill={primary} />
      <Path
        d="M188 136L199 147L219 126"
        fill="none"
        stroke={card}
        strokeWidth={5}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
};
