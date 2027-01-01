// What every page is made of. The cards, pills, buttons, bars and lists are GrAte Apex's own (ga/); here they
// are put together the way its Study, Progress and Settings pages do it.
import { Children, useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { useRegisterBack } from '@/components/floating-back';
import { useLayoutWidth } from '@/components/side-panel-store';
import { Button } from '@/components/ui/button';
import { Enter } from '@/components/ui/enter';
import { Icon } from '@/components/ui/icon';
import { Card, Interactive } from '@/components/ui/interactive';
import { ProgressBar } from '@/components/ui/progress-bar';
import { PageHeader, Screen } from '@/components/ui/screen';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { Text } from '@/components/ui/text';
import { webStyle } from '@/components/ui/web';
import { cssTransition, MOTION } from '@/constants/motion';
import { isDesktopWidth, TABLET_BREAKPOINT, Type } from '@/constants/theme';
import { useTheme, useThemedStyles } from '@/hooks/use-theme';

import { goBack, keepPart, partOf } from './place.js';
import { TopRow } from './shell.jsx';
import { clock } from './words.js';

/** A page: what it is called, and its parts one under another. */
export function Page({ title, note, above, right, back, children }) {
  const styles = useThemedStyles(createStyles);
  return (
    <Screen width="learning">
      {back ? <BackLink to={back} /> : <TopRow />}
      <PageHeader eyebrow={above} title={title} subtitle={note} right={right} style={styles.header} />
      <Enter style={styles.column}>{children}</Enter>
    </Screen>
  );
}

function BackLink({ to }) {
  const styles = useThemedStyles(createStyles);
  const colors = useTheme();
  useRegisterBack(() => goBack(to), 'Back');
  return <Interactive onPress={() => goBack(to)} accessibilityLabel="Back" style={({ hovered }) => [styles.back, hovered && { backgroundColor: colors.surfaceMuted }]}><Icon name="chevronLeft" size={18} color={colors.textSecondary} /><Text style={styles.backText}>Back</Text></Interactive>;
}

/** One part of a page at a time: [[id, label, draw]]. The page remembers which one was open. */
export function Parts({ page, list, onOpen, label = 'Parts of this page' }) {
  const styles = useThemedStyles(createStyles);
  const [, again] = useState(0);
  const now = list.find(([id]) => id === partOf(page)) ?? list[0];
  return (
    <View style={styles.column}>
      <SegmentedControl label={label} value={now[0]} options={list.map(([value, name]) => ({ value, label: name }))} onChange={(id) => { keepPart(page, id); again((n) => n + 1); onOpen?.(id); }} />
      <Enter key={now[0]} style={styles.column}>{now[2]()}</Enter>
    </View>
  );
}

/** Two cards side by side on a laptop, one under another on a phone. */
export function Pair({ children }) {
  const wide = isDesktopWidth(useLayoutWidth());
  return <View style={wide ? { flexDirection: 'row', alignItems: 'flex-start', gap: 16 } : { gap: 16 }}>{Children.toArray(children).map((child, at) => <View key={at} style={wide ? { flex: 1, minWidth: 0 } : null}>{child}</View>)}</View>;
}

/** A card around things that belong together. */
export function Group({ title, note, right, tone = 'surface', children }) {
  const styles = useThemedStyles(createStyles);
  return (
    <Card tone={tone} style={styles.group}>
      {title ? <View><View style={styles.groupTop}><Text style={styles.groupTitle} accessibilityRole="header">{title}</Text>{right}</View>{note ? <Text style={styles.small}>{note}</Text> : null}</View> : null}
      {children}
    </Card>
  );
}

const TONES = { good: ['success', 'successSubtle', 'successBorder'], warn: ['warning', 'warningSubtle', 'warningBorder'], bad: ['error', 'errorSubtle', 'errorBorder'] };
/**
 * The brightest card on the page, like "Up next" on Study: one thing, and the one button for it. Without a tone
 * it is the theme's own colour; good, warn and bad give the whole card that meaning.
 */
export function Hero({ kind, title, detail, icon, tone, button, onPress, children }) {
  const styles = useThemedStyles(createStyles);
  const colors = useTheme();
  const wide = useLayoutWidth() >= TABLET_BREAKPOINT;
  const [mark, soft, edge] = TONES[tone] ?? ['primary', 'primarySubtle', 'primaryBorder'];
  return (
    <Card tone="primary" style={[styles.hero, { backgroundColor: colors[soft], borderColor: colors[edge] }]}>
      <View style={[styles.heroRow, wide && styles.heroWide]}>
        <View style={styles.heroHead}>
          <View style={[styles.heroIcon, { backgroundColor: colors[mark] }]}><Icon name={icon} size={22} color={tone ? colors.surfaceElevated : colors.onPrimary} strokeWidth={2.1} /></View>
          <View style={styles.flex}>
            <Text style={[styles.heroKind, { color: tone ? colors.textSecondary : colors.primaryText }]}>{kind}</Text>
            <Text style={styles.heroTitle} accessibilityRole="header">{title}</Text>
            {detail ? <Text style={styles.heroDetail}>{detail}</Text> : null}
          </View>
        </View>
        {button ? <Button label={button} trailing="arrowRight" size="lg" fullWidth={!wide} onPress={onPress} /> : null}
      </View>
      {children}
    </Card>
  );
}

/** Small tiles with a number each: [{ icon, value, label, gold }]. */
export function Stats({ items }) {
  const styles = useThemedStyles(createStyles);
  const colors = useTheme();
  return (
    <View style={styles.stats}>
      {items.filter(Boolean).map((item) => (
        <View key={item.label} style={styles.stat}>
          <Icon name={item.icon} size={15} color={item.gold ? colors.accentText : colors.primaryText} filled={Boolean(item.gold)} />
          <Text style={styles.statValue} numberOfLines={1}>{item.value}</Text>
          <Text style={styles.statLabel}>{item.label}</Text>
        </View>
      ))}
    </View>
  );
}

/** A name, its number, and a bar. Opens something when `onPress` is given. */
export function BarRow({ name, words, value, max = 100, color, icon, onPress }) {
  const styles = useThemedStyles(createStyles);
  const colors = useTheme();
  const inside = (
    <>
      {icon ? <View style={styles.rowIcon}><Icon name={icon} size={17} color={colors.primaryText} /></View> : null}
      <View style={styles.barWords}>
        <View style={styles.barTop}><Text style={styles.barName} numberOfLines={1}>{name}</Text><Text style={styles.barValue}>{words}</Text></View>
        <ProgressBar value={max ? value / max : 0} height={6} color={color} label={`${name}: ${words}`} />
      </View>
      {onPress ? <Icon name="chevronRight" size={16} color={colors.textTertiary} /> : null}
    </>
  );
  return onPress ? <Interactive onPress={onPress} accessibilityRole="link" accessibilityLabel={`${name}: ${words}`} style={({ hovered, pressed }) => [styles.bar, styles.barPress, hovered && { backgroundColor: colors.surfaceMuted }, pressed && { opacity: 0.8 }]}>{inside}</Interactive> : <View style={styles.bar}>{inside}</View>;
}
export const Bars = ({ children }) => <View style={{ gap: 14 }}>{children}</View>;

/** Rows in one box with a line between them, like GrAte Apex's Settings. */
export function Rows({ children }) {
  const styles = useThemedStyles(createStyles);
  const rows = Children.toArray(children).filter(Boolean);
  return rows.length ? <View style={styles.box}>{rows.map((row, at) => <View key={row.key ?? at} style={at ? styles.boxLine : null}>{row}</View>)}</View> : null;
}

function RowWords({ icon, title, note, meta, lines = 2 }) {
  const styles = useThemedStyles(createStyles);
  const colors = useTheme();
  return (
    <>
      {typeof icon === 'string' ? <Icon name={icon} size={20} color={colors.textSecondary} /> : icon}
      <View style={styles.flex}><Text style={styles.rowTitle} numberOfLines={lines}>{title}</Text>{note ? <Text style={styles.rowNote}>{note}</Text> : null}</View>
      {meta === undefined || meta === null ? null : typeof meta === 'object' ? meta : <Text style={styles.rowMeta}>{meta}</Text>}
    </>
  );
}

const Outside = ({ color }) => <Svg width={17} height={17} viewBox="0 0 24 24" aria-hidden><Path d="M9 6h9v9M18 6 6.5 17.5" stroke={color} strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" fill="none" /></Svg>;

/** A row that says something, and opens something when `onPress` is given. */
export function Row({ onPress, outside, ...words }) {
  const styles = useThemedStyles(createStyles);
  const colors = useTheme();
  if (!onPress) return <View style={styles.row}><RowWords {...words} /></View>;
  return <Interactive onPress={onPress} accessibilityRole="link" accessibilityLabel={[words.title, words.note].filter(Boolean).join('. ')} style={({ hovered, pressed }) => [styles.row, hovered && { backgroundColor: colors.surfaceMuted }, pressed && { opacity: 0.8 }]}><RowWords {...words} />{outside ? <Outside color={colors.textTertiary} /> : <Icon name="chevronRight" size={18} color={colors.textTertiary} />}</Interactive>;
}

/** A row that unfolds in place: what it is, its short answer, and the detail inside. */
export function Fold({ children, start = false, ...words }) {
  const styles = useThemedStyles(createStyles);
  const colors = useTheme();
  const [open, setOpen] = useState(start);
  return (
    <View>
      <Interactive onPress={() => setOpen(!open)} accessibilityState={{ expanded: open }} accessibilityLabel={[words.title, words.note].filter(Boolean).join('. ')} style={({ hovered }) => [styles.row, hovered && { backgroundColor: colors.surfaceMuted }]}>
        <RowWords {...words} lines={open ? null : 2} />
        <View style={[open && { transform: [{ rotate: '180deg' }] }, webStyle(cssTransition('transform', MOTION.standard))]}><Icon name="chevronDown" size={18} color={colors.textTertiary} /></View>
      </Interactive>
      {open ? <Enter style={styles.inside}>{children}</Enter> : null}
    </View>
  );
}

/** A row that is ticked or not. */
export function CheckRow({ on, onPress, disabled, ...words }) {
  const styles = useThemedStyles(createStyles);
  const colors = useTheme();
  return (
    <Interactive onPress={onPress} disabled={disabled} accessibilityRole="checkbox" accessibilityState={{ checked: on }} accessibilityLabel={[words.title, words.note].filter(Boolean).join('. ')} style={({ hovered }) => [styles.row, hovered && { backgroundColor: colors.surfaceMuted }, on && { backgroundColor: colors.primarySubtle }]}>
      <RowWords {...words} icon={<View style={[styles.tick, on && { backgroundColor: colors.primary, borderColor: colors.primary }]}>{on ? <Icon name="check" size={15} color={colors.onPrimary} strokeWidth={2.6} /> : null}</View>} />
    </Interactive>
  );
}

/** The first few, and a button for the rest. `draw` wraps the ones shown. */
export function FirstFew({ items, few, what = 'all', draw = (shown) => <Rows>{shown}</Rows> }) {
  const [all, setAll] = useState(false);
  return <>{draw(all ? items : items.slice(0, few))}{!all && items.length > few ? <Button label={`Show ${what} ${items.length}`} variant="secondary" onPress={() => setAll(true)} style={{ alignSelf: 'flex-start' }} /> : null}</>;
}

/** Choices side by side, like the size choices in GrAte Apex's Settings. */
export function Chips({ label, value, options, onChange, disabled }) {
  const styles = useThemedStyles(createStyles);
  return (
    <View style={{ gap: 8 }}>
      <Text style={styles.label}>{label}</Text>
      <View style={styles.chips} accessibilityRole="radiogroup" accessibilityLabel={label}>
        {options.map((option) => { const on = option.value === value; return <Interactive key={String(option.value)} disabled={disabled} onPress={() => { if (!on) onChange(option.value); }} accessibilityRole="radio" accessibilityState={{ checked: on }} accessibilityLabel={option.label} style={[styles.chip, on && styles.chipOn]}><Text style={[styles.chipText, on && styles.chipTextOn]}>{option.label}</Text></Interactive>; })}
      </View>
    </View>
  );
}

const plain = (style) => function Words({ children, tone, style: more, ...rest }) {
  const styles = useThemedStyles(createStyles);
  const colors = useTheme();
  return <Text {...rest} style={[styles[style], tone && { color: colors[tone] }, more]}>{children}</Text>;
};
export const P = plain('p');
export const Small = plain('small');
/** Something went wrong: read out at once. */
export const Problem = ({ children }) => (children ? <P tone="error" accessibilityRole="alert">{children}</P> : null);

export function ReadAt({ at, from, stale, late }) {
  return <Small>{`${stale ? `${from} didn’t answer, so this is from` : `Read from ${from} at`} ${clock(at)}.${late ? ' Its numbers can be several hours behind.' : ''}`}</Small>;
}

/** What to do about names that Google Analytics hasn't been told about. */
export function MissingNames({ missing }) {
  if (!missing?.length) return null;
  return <Rows><Fold icon="info" title="Google Analytics needs a few names" note="Tap to see what to add." meta={String(missing.length)}><P>In Google Analytics, open Admin, Custom definitions, and create a dimension for each. The numbers start from the day you add them.</P>{missing.map((item) => <P key={item.name}>{`•  ${item.name}, with ${item.scope} scope`}</P>)}</Fold></Rows>;
}
export const needs = (name) => `This needs “${name}” in Google Analytics first.`;

export const useIsPhone = () => !isDesktopWidth(useWindowDimensions().width);

const createStyles = (colors) => StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  header: { marginBottom: 18 },
  column: { gap: 16 },
  back: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: 2, minHeight: 40, paddingRight: 12, paddingLeft: 4, marginLeft: -6, marginBottom: 8, borderRadius: 10 },
  backText: { fontSize: 14, fontWeight: '600', color: colors.textSecondary },
  group: { gap: 14 },
  groupTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  groupTitle: { ...Type.title3, fontSize: 18, color: colors.text, flexShrink: 1 },
  p: { ...Type.callout, color: colors.text },
  small: { fontSize: 13, lineHeight: 19, color: colors.textSecondary },
  label: { fontSize: 13, fontWeight: '600', color: colors.textSecondary },
  hero: { gap: 16, padding: 18 },
  heroRow: { gap: 16 },
  heroWide: { flexDirection: 'row', alignItems: 'center' },
  heroHead: { flexDirection: 'row', alignItems: 'center', gap: 14, flexGrow: 1, flexShrink: 1, minWidth: 0 },
  heroIcon: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
  heroKind: { fontSize: 12.5, lineHeight: 17, fontWeight: '600' },
  heroTitle: { ...Type.title3, fontSize: 19, letterSpacing: -0.2, color: colors.text },
  heroDetail: { fontSize: 13.5, lineHeight: 19, color: colors.textSecondary, marginTop: 1 },
  stats: { flexDirection: 'row', gap: 8 },
  stat: { flex: 1, minWidth: 0, gap: 4, paddingVertical: 10, paddingHorizontal: 10, borderRadius: 8, backgroundColor: colors.surfaceMuted },
  statValue: { ...Type.numeral, fontSize: 20, color: colors.text },
  statLabel: { fontSize: 12, lineHeight: 16, fontWeight: '500', color: colors.textSecondary },
  bar: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  barPress: { paddingVertical: 8, paddingHorizontal: 8, marginHorizontal: -8, marginVertical: -8, borderRadius: 10 },
  barWords: { flex: 1, minWidth: 0, gap: 6 },
  barTop: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 10 },
  barName: { flexShrink: 1, fontSize: 14, lineHeight: 20, fontWeight: '600', color: colors.text },
  barValue: { flexShrink: 0, fontSize: 13, color: colors.textSecondary, fontVariant: ['tabular-nums'] },
  rowIcon: { width: 34, height: 34, borderRadius: 10, backgroundColor: colors.primarySubtle, alignItems: 'center', justifyContent: 'center' },
  box: { borderRadius: 16, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, overflow: 'hidden' },
  boxLine: { borderTopWidth: 1, borderTopColor: colors.divider },
  tick: { width: 24, height: 24, borderRadius: 7, borderWidth: 2, borderColor: colors.textTertiary, alignItems: 'center', justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 60, paddingVertical: 10, paddingHorizontal: 16 },
  rowTitle: { ...Type.headline, fontSize: 15, lineHeight: 20, color: colors.text },
  rowNote: { fontSize: 13, lineHeight: 18, color: colors.textSecondary, marginTop: 1 },
  rowMeta: { fontSize: 14, fontWeight: '600', color: colors.textSecondary, fontVariant: ['tabular-nums'] },
  inside: { gap: 12, paddingHorizontal: 16, paddingTop: 4, paddingBottom: 18 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { minHeight: 40, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 14, borderRadius: 10, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface },
  chipOn: { borderColor: colors.primary, backgroundColor: colors.primarySubtle },
  chipText: { fontSize: 13, fontWeight: '600', color: colors.textSecondary },
  chipTextOn: { color: colors.primaryText },
});
