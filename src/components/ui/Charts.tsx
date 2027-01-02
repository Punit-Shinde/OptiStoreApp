import React, { useRef } from 'react';
import { Pressable, TouchableOpacity, View, type GestureResponderEvent } from 'react-native';
import Svg, { Circle, G, Line, Path, Text as SvgText } from 'react-native-svg';
import { Text } from './Text';
import { ChartPopover } from './ChartPopover';
import { Card } from './Card';
import { FONT, computed } from '../../styles/global';
import { useStyles } from '../../styles/useStyles';
import { typed, useFields } from '../../stores/useFields';

/** Every chart takes money in paise. */

export const rupees = (paise: number) => `₹${Math.round(paise / 100).toLocaleString('en-IN')}`;

/** Short amounts for the scale: ₹950, ₹12K, ₹3.4L, ₹1.2Cr */
export function shortRupees(paise: number): string {
  const v = paise / 100;
  const trim = (n: number) => String(Number(n.toFixed(1)));
  if (v >= 1e7) return `₹${trim(v / 1e7)}Cr`;
  if (v >= 1e5) return `₹${trim(v / 1e5)}L`;
  if (v >= 1e3) return `₹${trim(v / 1e3)}K`;
  return `₹${trim(v)}`;
}

/** Round steps from zero that cover the highest value. */
export function scaleTicks(highest: number, target = 4): number[] {
  const top = Math.max(100, highest);
  const raw = top / target;
  const power = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * power).find((v) => v >= raw)!;
  return Array.from({ length: Math.ceil(top / step) + 1 }, (_, i) => i * step);
}

/** Bar with only its top corners rounded */
function barPath(x: number, y: number, w: number, h: number): string {
  const r = Math.min(4, w / 2, h);
  return `M${x},${y + h} V${y + r} Q${x},${y} ${x + r},${y} H${x + w - r} Q${x + w},${y} ${x + w},${y + r} V${y + h} Z`;
}

export interface ChartSeries {
  name: string;
  color: string;
  values: number[];
}

export interface SeriesChartProps {
  title: string;
  kind: 'line' | 'column';
  /** Short names under the chart */
  labels: string[];
  /** Full names, shown beside a chosen point */
  titles: string[];
  series: ChartSeries[];
  /** What the totals above the chart cover, such as "Last 30 days" */
  summary: string;
  emptyText: string;
}

const HEIGHT = 170;
const LEFT = 46;
const RIGHT = 10;
const TOP = 10;
const BOTTOM = 22;

/** Lines or side-by-side bars. Tap or slide to read a point beside it, tap it again to close; "Table" lists every number. */
export const SeriesChart: React.FC<SeriesChartProps> = ({
  title,
  kind,
  labels,
  titles,
  series,
  summary,
  emptyText,
}) => {
  const { s, colors } = useStyles();
  const [{ width, chosen, asTable }, { width: setWidth, chosen: setChosen, asTable: setAsTable }] = useFields(() => ({
    width: 0,
    chosen: typed<number | null>(null),
    asTable: false,
  }));

  const count = labels.length;
  const picked = chosen !== null && chosen < count ? chosen : null;
  const highest = Math.max(0, ...series.flatMap((x) => x.values));
  const ticks = scaleTicks(highest);
  const max = ticks[ticks.length - 1];
  const plotWidth = Math.max(1, width - LEFT - RIGHT);
  const plotHeight = HEIGHT - TOP - BOTTOM;
  const slot = plotWidth / Math.max(1, count);
  const centre = (i: number) => LEFT + slot * (i + 0.5);
  const y = (v: number) => TOP + plotHeight * (1 - v / max);
  const barWidth = Math.min(24, (slot * 0.7 - 2 * (series.length - 1)) / series.length);
  // About 6 per letter, so names never touch
  const labelWidth = Math.max(0, ...labels.map((name) => name.length)) * 6 + 8;
  const labelEvery = Math.max(1, Math.ceil(labelWidth / slot));

  const touched = useRef<number | null>(null);
  const pointAt = (e: GestureResponderEvent) =>
    Math.max(0, Math.min(count - 1, Math.floor((e.nativeEvent.locationX - LEFT) / slot)));
  const startReading = (e: GestureResponderEvent) => {
    touched.current = pointAt(e);
    setChosen(touched.current === picked ? null : touched.current);
  };
  const keepReading = (e: GestureResponderEvent) => {
    const point = pointAt(e);
    // A small wobble of the finger must not open the box that this tap closed
    if (point === touched.current) return;
    touched.current = point;
    setChosen(point);
  };

  return (
    <Card style={s.chartCard}>
      <View style={s.chartHeader}>
        <Text style={s.chartTitle}>{title}</Text>
        {highest > 0 ? (
          <TouchableOpacity style={s.chartToggle} onPress={() => setAsTable(!asTable)} accessibilityRole="button">
            <Text style={s.linkText}>{asTable ? 'Chart' : 'Table'}</Text>
          </TouchableOpacity>
        ) : null}
      </View>

      {highest === 0 ? (
        <Text style={s.emptyLine}>{emptyText}</Text>
      ) : asTable ? (
        <View>
          <View style={s.tableRow}>
            <Text style={s.tableHead}> </Text>
            {series.map((x) => (
              <Text key={x.name} style={[s.tableHead, s.tableNumber]}>
                {x.name}
              </Text>
            ))}
          </View>
          {titles.map((name, i) => (
            <View key={name} style={s.tableRow}>
              <Text style={s.tableCell}>{name}</Text>
              {series.map((x) => (
                <Text key={x.name} style={[s.tableCell, s.tableNumber]}>
                  {rupees(x.values[i])}
                </Text>
              ))}
            </View>
          ))}
        </View>
      ) : (
        <>
          <Text style={s.chartPoint}>{summary}</Text>
          <View style={s.legend}>
            {series.map((x) => (
              <View key={x.name} style={s.legendItem}>
                <View style={[s.legendDot, computed.fill(x.color)]} />
                <Text style={s.legendName}>{x.name}</Text>
                <Text style={s.legendValue}>{rupees(x.values.reduce((a, b) => a + b, 0))}</Text>
              </View>
            ))}
          </View>
          <View
            style={computed.height(HEIGHT)}
            onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
            onStartShouldSetResponder={() => true}
            onMoveShouldSetResponder={() => true}
            onResponderGrant={startReading}
            onResponderMove={keepReading}
            accessible
            accessibilityRole="image"
            accessibilityLabel={`${title}. ${titles
              .map((name, i) => `${name}: ${series.map((x) => `${x.name} ${rupees(x.values[i])}`).join(', ')}`)
              .join('. ')}`}
          >
            {width > 0 ? (
              <View style={s.noTouch}>
                <Svg width={width} height={HEIGHT}>
                  {ticks.map((v) => (
                    <G key={v}>
                      <Line
                        x1={LEFT}
                        x2={width - RIGHT}
                        y1={y(v)}
                        y2={y(v)}
                        stroke={v ? colors.divider : colors.fieldOutline}
                        strokeWidth={1}
                      />
                      <SvgText
                        x={LEFT - 6}
                        y={y(v) + 3.5}
                        fontFamily={FONT.regular}
                        fontSize={11}
                        fill={colors.textSecondary}
                        textAnchor="end"
                      >
                        {shortRupees(v)}
                      </SvgText>
                    </G>
                  ))}
                  {labels.map((name, i) =>
                    (count - 1 - i) % labelEvery === 0 ? (
                      <SvgText
                        key={titles[i]}
                        // The last name would run past the edge when the points are close together
                        x={Math.min(centre(i), width - labelWidth / 2)}
                        y={HEIGHT - 5}
                        fontFamily={picked === i ? FONT.bold : FONT.regular}
                        fontSize={11}
                        fill={picked === i ? colors.text : colors.textSecondary}
                        textAnchor="middle"
                      >
                        {name}
                      </SvgText>
                    ) : null,
                  )}
                  {kind === 'column'
                    ? series.map((x, si) =>
                        x.values.map((v, i) =>
                          v > 0 ? (
                            <Path
                              key={`${x.name}${i}`}
                              d={barPath(
                                centre(i) -
                                  (barWidth * series.length + 2 * (series.length - 1)) / 2 +
                                  si * (barWidth + 2),
                                y(v),
                                barWidth,
                                Math.max(1, y(0) - y(v)),
                              )}
                              fill={x.color}
                              opacity={picked === null || picked === i ? 1 : 0.4}
                            />
                          ) : null,
                        ),
                      )
                    : null}
                  {kind === 'line' ? (
                    <>
                      {picked !== null ? (
                        <Line
                          x1={centre(picked)}
                          x2={centre(picked)}
                          y1={TOP}
                          y2={y(0)}
                          stroke={colors.textSecondary}
                          strokeWidth={1}
                        />
                      ) : null}
                      {/* The first series is the one being read, so it is drawn last */}
                      {[...series].reverse().map((x) => {
                        const dot = picked ?? count - 1;
                        return (
                          <G key={x.name}>
                            <Path
                              d={x.values.map((v, i) => `${i ? 'L' : 'M'}${centre(i)},${y(v)}`).join(' ')}
                              stroke={x.color}
                              strokeWidth={2}
                              strokeLinejoin="round"
                              strokeLinecap="round"
                              fill="none"
                            />
                            <Circle
                              cx={centre(dot)}
                              cy={y(x.values[dot])}
                              r={5}
                              fill={x.color}
                              stroke={colors.card}
                              strokeWidth={2}
                            />
                          </G>
                        );
                      })}
                    </>
                  ) : null}
                </Svg>
              </View>
            ) : null}
            {width > 0 && picked !== null ? (
              <ChartPopover
                x={centre(picked)}
                chartWidth={width}
                title={titles[picked]}
                rows={series.map((x) => ({ name: x.name, color: x.color, value: rupees(x.values[picked]) }))}
              />
            ) : null}
          </View>
        </>
      )}
    </Card>
  );
};

export interface Slice {
  label: string;
  value: number;
  color: string;
}

const RING = 156;
const STROKE = 20;

/** Parts of one total. Tap a row to show that part in the middle. */
export const RingChart: React.FC<{ title: string; totalLabel: string; slices: Slice[]; emptyText: string }> = ({
  title,
  totalLabel,
  slices,
  emptyText,
}) => {
  const { s } = useStyles();
  const [{ chosen }, { chosen: setChosen }] = useFields(() => ({
    chosen: typed<string | null>(null),
  }));
  const total = slices.reduce((sum, x) => sum + x.value, 0);
  const parts = slices.filter((x) => x.value > 0);
  const picked = parts.find((x) => x.label === chosen);
  const radius = (RING - STROKE) / 2;
  const around = 2 * Math.PI * radius;
  const share = (v: number) => {
    const pct = (v / total) * 100;
    return pct > 0 && pct < 1 ? 'under 1%' : `${Math.round(pct)}%`;
  };
  let used = 0;

  return (
    <Card style={s.chartCard}>
      <Text style={s.chartTitle}>{title}</Text>
      {total <= 0 ? (
        <Text style={s.emptyLine}>{emptyText}</Text>
      ) : (
        <>
          <View style={s.ring}>
            <Svg width={RING} height={RING}>
              {/* Starts at 12 o'clock */}
              <G rotation={-90} origin={`${RING / 2}, ${RING / 2}`}>
                {parts.map((x) => {
                  const length = (x.value / total) * around;
                  const offset = used;
                  used += length;
                  return (
                    <Circle
                      key={x.label}
                      cx={RING / 2}
                      cy={RING / 2}
                      r={radius}
                      stroke={x.color}
                      strokeWidth={STROKE}
                      strokeDasharray={`${Math.max(1, length - (parts.length > 1 ? 2 : 0))} ${around}`}
                      strokeDashoffset={-offset}
                      fill="none"
                      opacity={!picked || picked === x ? 1 : 0.35}
                    />
                  );
                })}
              </G>
            </Svg>
            <View style={s.ringCentre}>
              <Text style={s.ringLabel}>{picked ? picked.label : totalLabel}</Text>
              <Text style={s.ringValue}>{rupees(picked ? picked.value : total)}</Text>
            </View>
          </View>
          {slices.map((x) => (
            <Pressable
              key={x.label}
              style={[s.ringRow, picked === x && s.optionSelected]}
              disabled={x.value <= 0}
              onPress={() => setChosen(chosen === x.label ? null : x.label)}
              accessibilityRole="button"
              accessibilityLabel={`${x.label}: ${rupees(x.value)}, ${share(x.value)}`}
            >
              <View style={[s.legendDot, computed.fill(x.color)]} />
              <Text style={s.ringRowName}>{x.label}</Text>
              <Text style={s.legendName}>{share(x.value)}</Text>
              <Text style={s.legendValue}>{rupees(x.value)}</Text>
            </Pressable>
          ))}
        </>
      )}
    </Card>
  );
};

export interface RankItem {
  id: string;
  label: string;
  detail?: string;
  value: number;
  onPress?: () => void;
}

/** Longest bar first, each with its name and amount. */
export const RankChart: React.FC<{ title: string; items: RankItem[]; emptyText: string }> = ({
  title,
  items,
  emptyText,
}) => {
  const { s, colors } = useStyles();
  const highest = Math.max(1, ...items.map((x) => x.value));
  return (
    <Card style={s.chartCard}>
      <Text style={s.chartTitle}>{title}</Text>
      {items.length === 0 ? <Text style={s.emptyLine}>{emptyText}</Text> : null}
      {items.map((x) => (
        <Pressable
          key={x.id}
          style={s.rankRow}
          disabled={!x.onPress}
          onPress={x.onPress}
          accessibilityRole={x.onPress ? 'button' : 'text'}
          accessibilityLabel={`${x.label}: ${rupees(x.value)}${x.detail ? `, ${x.detail}` : ''}`}
        >
          <View style={s.rankTop}>
            <Text style={s.rankName} numberOfLines={2}>
              {x.label}
            </Text>
            <Text style={s.legendValue}>{rupees(x.value)}</Text>
          </View>
          <View
            style={[
              s.rankBar,
              computed.fill(colors.chart1),
              computed.widthPercent((Math.max(0, x.value) / highest) * 100),
            ]}
          />
          {x.detail ? <Text style={s.optionDetail}>{x.detail}</Text> : null}
        </Pressable>
      ))}
    </Card>
  );
};
