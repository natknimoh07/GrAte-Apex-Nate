// The drawings, in the style of "Your learning this week" on GrAte Apex's Study page: dashed guide lines, the
// theme's colour for the data, gold for now. Each says its numbers to a screen reader.
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, G, Line, LinearGradient, Path, Rect, Stop, Text as Words } from 'react-native-svg';

import { useTheme } from '@/hooks/use-theme';

import { P, Small } from './pieces.jsx';
import { oneDecimal, shortDay } from './words.js';

const FONT = '"IBM Plex Sans", system-ui, sans-serif';
const ink = (colors) => ({ fontSize: 11, fontFamily: FONT, fontWeight: '500', fill: colors.textSecondary });
/** Measures the room there is, then draws for exactly that, so words are the same size on every screen. */
function Drawing({ height, label, children, widest = 1400 }) {
  const [room, setRoom] = useState(0);
  const width = Math.min(room, widest);
  return (
    <View style={{ width: '100%', height }} onLayout={(event) => setRoom(Math.round(event.nativeEvent.layout.width))} accessibilityRole="image" accessibilityLabel={label}>{width ? <Svg width={width} height={height} viewBox={`0 0 ${width} ${height}`}>{children(width)}</Svg> : null}</View>
  );
}

/** People in each hour of today. */
export function HourChart({ hours }) {
  const colors = useTheme();
  const [h, foot] = [120, 18];
  const most = Math.max(...hours.map((item) => item.people ?? 0));
  if (!most) return <P tone="textSecondary">Too few people in any hour to show yet.</P>;
  const last = hours.at(-1).hour;
  return (
    <Drawing height={h} label={`People in each hour today. The busiest had ${most}.`}>{(w) => { const wide = w / Math.max(12, last + 1); const thick = Math.max(2, Math.min(34, wide - 3)); return <>
      {[0.25, 0.5, 0.75].map((at) => <Line key={at} x1={0} x2={w} y1={(h - foot) * at} y2={(h - foot) * at} stroke={colors.divider} strokeWidth={1} strokeDasharray="3 5" />)}
      {hours.map((item) => { const tall = ((item.people ?? 0) / most) * (h - foot - 4); return tall ? <Rect key={item.hour} x={item.hour * wide + (wide - thick) / 2} width={thick} y={h - foot - tall} height={tall} rx={3} fill={item.hour === last ? colors.accent : colors.primary} /> : null; })}
      <Words x={0} y={h - 4} {...ink(colors)}>00:00</Words>
      {last > 3 ? <Words x={Math.min(w, (last + 1) * wide)} y={h - 4} textAnchor="end" {...ink(colors)}>{`${String(last).padStart(2, '0')}:00`}</Words> : null}
    </>; }}</Drawing>
  );
}

const DAY = 86_400_000;
/** Learners a day. A day with fewer than 5 is a gap, and the gold marks are What's new notes. */
export function DayChart({ daily, news, now, days }) {
  const colors = useTheme();
  const [h, top, foot] = [190, 24, 20];
  const start = Date.parse(new Date(now - (days - 1) * DAY).toISOString().slice(0, 10));
  const known = daily.filter((row) => row.learners).map((row) => ({ at: Date.parse(row.date), learners: row.learners })).filter((row) => row.at >= start);
  if (!known.length) return <P tone="textSecondary">No day has had 5 or more learners yet.</P>;
  const most = Math.max(...known.map((row) => row.learners));
  const y = (value) => top + (1 - value / most) * (h - top - foot);
  const floor = h - foot;
  const runs = [];
  for (const row of known) { const last = runs.at(-1); if (last && row.at - last.at(-1).at <= DAY) last.push(row); else runs.push([row]); }
  const marks = [...new Set(news.map((item) => item.date))].map(Date.parse).filter((at) => at >= start);
  return (
    <Drawing height={h} label={`Learners a day. The most was ${most}, and the latest day shows ${known.at(-1).learners}.`}>{(w) => {
      const x = (at) => 6 + ((at - start) / ((days - 1) * DAY)) * (w - 12);
      const line = (run) => run.map((row, at) => `${at ? 'L' : 'M'}${x(row.at)} ${y(row.learners)}`).join(' ');
      return <>
      <Defs><LinearGradient id="dayFill" x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor={colors.primary} stopOpacity="0.22" /><Stop offset="1" stopColor={colors.primary} stopOpacity="0.01" /></LinearGradient></Defs>
      {[0, 1 / 3, 2 / 3, 1].map((at) => <Line key={at} x1={0} x2={w} y1={top + (floor - top) * at} y2={top + (floor - top) * at} stroke={colors.divider} strokeWidth={1} strokeDasharray={at === 1 ? undefined : '3 5'} />)}
      {marks.map((at) => <Line key={at} x1={x(at)} x2={x(at)} y1={top} y2={floor} stroke={colors.accentText} strokeWidth={1.5} strokeDasharray="2 4" />)}
      <Words x={2} y={13} {...ink(colors)}>{`Most: ${most}`}</Words><Words x={2} y={h - 4} {...ink(colors)}>{shortDay(start)}</Words><Words x={w - 2} y={h - 4} textAnchor="end" {...ink(colors)}>Today</Words>
      {runs.map((run) => (run.length > 1 ? <G key={run[0].at}><Path d={`${line(run)} L${x(run.at(-1).at)} ${floor} L${x(run[0].at)} ${floor} Z`} fill="url(#dayFill)" /><Path d={line(run)} fill="none" stroke={colors.primary} strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" /></G> : null))}
      {runs.filter((run) => run.length === 1).map(([row]) => <Circle key={row.at} cx={x(row.at)} cy={y(row.learners)} r={4} fill={colors.primary} />)}
      <Circle cx={x(known.at(-1).at)} cy={y(known.at(-1).learners)} r={5} fill={colors.accent} stroke={colors.surface} strokeWidth={2} />
    </>; }}</Drawing>
  );
}

export const middle = (values) => { const list = [...values].sort((a, b) => a - b); return list[Math.floor(list.length / 2)]; };
/** Many or few learners, against many or few days each: what that suggests doing. */
export const choice = (item, middleShare, middleDays) => (item.share >= middleShare ? (item.daysEach >= middleDays ? 'keep' : 'fix') : item.daysEach >= middleDays ? 'push' : 'rethink');
export const CHOICE_COLOR = { keep: 'primary', push: 'success', fix: 'error', rethink: 'textTertiary' };

/** The same as the groups, as a picture. Right: more learners. Up: used on more days by each. The lines are the middle feature. */
export function KeepMap({ list }) {
  const colors = useTheme();
  const [h, pad] = [300, 26];
  const [shares, days] = [list.map((item) => item.share), list.map((item) => item.daysEach)];
  const scale = (values, size) => { const [low, high] = [Math.min(...values), Math.max(...values)]; return (value) => (high === low ? size / 2 : pad + ((value - low) / (high - low)) * (size - 2 * pad)); };
  const draw = (w) => {
    const x = scale(shares, w); const up = scale(days, h); const y = (value) => h - up(value);
    const [mx, my] = [middle(shares), middle(days)];
    const taken = [{ a: 0, b: 40, y: 11 }, { a: w - 40, b: w, y: 11 }, { a: 0, b: 70, y: h - 11 }, { a: w - 30, b: w, y: h - 11 }, ...list.map((item) => ({ a: x(item.share) - 6, b: x(item.share) + 6, y: y(item.daysEach) }))];
    const dots = [...list].sort((a, b) => b.learners - a.learners).map((item) => {
      const [cx, cy] = [x(item.share), y(item.daysEach)];
      const wide = item.name.length * 5.9;
      const left = cx + 9 + wide > w;
      const box = { a: left ? cx - 9 - wide : cx + 9, b: left ? cx - 9 : cx + 9 + wide, y: cy };
      const clear = box.a >= 0 && !taken.some((other) => Math.abs(other.y - box.y) < 13 && other.a < box.b && box.a < other.b);
    if (clear) taken.push(box);
    return <G key={item.id}><Circle cx={cx} cy={cy} r={5.5} fill={colors[CHOICE_COLOR[choice(item, mx, my)]]} stroke={colors.surfaceMuted} strokeWidth={1.5} />{clear ? <Words x={left ? cx - 9 : cx + 9} y={cy + 4} textAnchor={left ? 'end' : 'start'} {...ink(colors)} fill={colors.text}>{item.name}</Words> : null}</G>;
  });
    const corner = (cx, cy, anchor, text) => <Words x={cx} y={cy} textAnchor={anchor} {...ink(colors)} fontWeight="600">{text}</Words>;
    return <>
        <Rect width={w} height={h} rx={12} fill={colors.surfaceMuted} />
        <Line x1={x(mx)} x2={x(mx)} y1={0} y2={h} stroke={colors.borderStrong} strokeDasharray="3 5" /><Line x1={0} x2={w} y1={y(my)} y2={y(my)} stroke={colors.borderStrong} strokeDasharray="3 5" />
        {corner(8, 15, 'start', 'Push')}{corner(w - 8, 15, 'end', 'Keep')}{corner(8, h - 7, 'start', 'Rethink')}{corner(w - 8, h - 7, 'end', 'Fix')}{dots}
    </>;
  };
  return (
    <View style={{ gap: 8 }}>
      <Drawing height={h} widest={640} label={`${list.length} features by how many learners use them and how many days each uses them. The same numbers are in the lists above. ${list.map((item) => `${item.name}: ${item.share}%, ${oneDecimal(item.daysEach)} days`).join('. ')}.`}>{draw}</Drawing>
      <View style={styles.axes}><Small>Up: used on more days</Small><Small>Right: more learners</Small></View>
    </View>
  );
}
const styles = StyleSheet.create({ axes: { flexDirection: 'row', justifyContent: 'space-between', maxWidth: 640 } });
