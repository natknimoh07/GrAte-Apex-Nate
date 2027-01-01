// The look: which theme, the quick light and dark button, and the previews in Settings (drawn as
// GrAte Apex draws them in its own Settings, src/app/settings.tsx there).
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

import { ATMOSPHERE } from '@/components/atmosphere/palettes';
import { Icon } from '@/components/ui/icon';
import { Interactive } from '@/components/ui/interactive';
import { Text } from '@/components/ui/text';
import { webStyle } from '@/components/ui/web';
import { cssTransition, MOTION } from '@/constants/motion';
import { ORadius } from '@/constants/originate';
import { isDesktopWidth } from '@/constants/theme';
import { useLayoutWidth } from '@/components/side-panel-store';
import { luminance } from '@/data/contrast';
import { legacyThemeById } from '@/data/legacy-theme-colors';
import { chooseTheme, useThemeChoice } from '@/data/settings';
import { THEME_CATALOG, THEMES_ON_HOLD } from '@/data/theme-catalog';
import { themeColorsFor } from '@/data/theme-colors';
import { legacyAtmosphere } from '@/data/theme-portrayal';
import { useResolvedColorScheme, useTheme, useThemedStyles } from '@/hooks/use-theme';

/** The page's colour and light for a theme, as OrigiNate paints it. */
const fieldOf = (family, id) => (family === 'legacy' ? legacyAtmosphere(legacyThemeById(id)) : ATMOSPHERE[id]);
const isDark = (color) => luminance(color) < 0.4;

export function useField() {
  const { family, id } = useThemeChoice();
  const scheme = useResolvedColorScheme();
  return fieldOf(family, family === 'legacy' ? id : scheme);
}

/** The page behind everything, and the browser's own bars, in the theme's colour. */
export function PageLight() {
  const field = useField();
  useEffect(() => {
    const page = document.documentElement;
    page.style.background = field.base;
    page.style.colorScheme = isDark(field.base) ? 'dark' : 'light';
    document.querySelectorAll('meta[name="theme-color"]').forEach((tag) => tag.setAttribute('content', field.base));
    try { localStorage.setItem('nate-page', field.base); } catch { /* the next opening starts in the device's colour */ }
  }, [field]);
  // Kept to 60%, the strength GrAte Apex checks its words against (data/theme-colors.ts).
  const light = ([color, strength], at) => `radial-gradient(${at}, ${color}${Math.round(Math.min(1, strength * 0.6) * 255).toString(16).padStart(2, '0')}, transparent 70%)`;
  return <View pointerEvents="none" aria-hidden style={[StyleSheet.absoluteFill, { backgroundColor: field.base }, webStyle({ backgroundImage: `${light(field.fieldA, '90vmax 60vmax at 0% 0%')}, ${light(field.fieldB ?? field.fieldA, '70vmax 50vmax at 100% 30%')}` })]} />;
}

const LINE = { strokeWidth: 1.9, strokeLinecap: 'round', strokeLinejoin: 'round', fill: 'none' };
function SunMoon({ dark, color, size }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" aria-hidden>
      {dark ? <><Circle cx={12} cy={12} r={4} stroke={color} {...LINE} /><Path d="M12 3.2v1.9M12 18.900v1.900M3.2 12h1.900M18.9 12h1.900M5.8 5.800l1.3 1.300M16.9 16.900l1.3 1.300M5.8 18.200l1.3-1.300M16.9 7.100l1.3-1.3" stroke={color} {...LINE} /></>
        : <Path d="M19.8 14.300A8 8 0 0 1 9.7 4.200a8 8 0 1 0 10.1 10.100z" stroke={color} {...LINE} />}
    </Svg>
  );
}
/** Light and dark, one tap apart. Any other theme goes to whichever of the two it isn't. */
export function LightDarkButton({ size = 40 }) {
  const colors = useTheme();
  const dark = isDark(useField().base);
  return (
    <Interactive onPress={() => chooseTheme('newer', dark ? 'light' : 'dark')} accessibilityLabel={dark ? 'Change to light' : 'Change to dark'}
      style={({ hovered, pressed }) => [{ width: size, height: size, borderRadius: ORadius.control, alignItems: 'center', justifyContent: 'center' }, hovered && { backgroundColor: colors.surfaceMuted }, pressed && { transform: [{ scale: 0.94 }] }]}>
      <SunMoon dark={dark} color={colors.textSecondary} size={Math.round(size * 0.55)} />
    </Interactive>
  );
}

// ── The theme picker ────────────────────────────────────────────────────────
// Every theme GrAte Apex offers a learner, none of them locked. Left out: the one for its admins, the one on
// hold, and the special-day themes, whose pictures belong to the main app.
const OPEN = THEME_CATALOG.filter((entry) => !entry.adminOnly && !entry.ach && !THEMES_ON_HOLD.has(entry.key));
export const MAIN_THEMES = [...OPEN.filter((entry) => entry.family === 'newer'), ...OPEN.filter((entry) => entry.key === 'legacy:dark')];
export const MORE_THEMES = OPEN.filter((entry) => !MAIN_THEMES.includes(entry));

function Swatch({ entry }) {
  const styles = useThemedStyles(createStyles);
  const half = (id) => {
    const field = fieldOf(entry.family, id);
    const palette = themeColorsFor('originate', entry.family === 'legacy' ? 'dark' : id, entry.family === 'legacy' ? id : 'dark', entry.family);
    return (
      <View key={id} style={[styles.half, { backgroundColor: field.base }, webStyle({ backgroundImage: `radial-gradient(120% 90% at 0% 0%, ${field.fieldA[0]}88, transparent 60%)` })]}>
        <View style={[styles.mini, { backgroundColor: palette.surface, borderColor: palette.hairline }]}>
          <View style={[styles.line, { backgroundColor: palette.text, opacity: 0.85 }]} />
          <View style={[styles.line, styles.lineShort, { backgroundColor: palette.textTertiary }]} />
          <View style={[styles.pill, { backgroundColor: palette.primary }]} />
        </View>
      </View>
    );
  };
  return <View style={styles.swatch}>{entry.id === 'system' ? [half('light'), half('dark')] : half(entry.id)}</View>;
}

export function ThemeGrid({ themes }) {
  const styles = useThemedStyles(createStyles);
  const colors = useTheme();
  const wide = isDesktopWidth(useLayoutWidth());
  const now = useThemeChoice();
  return (
    <View style={styles.grid} accessibilityRole="radiogroup" accessibilityLabel="Themes">
      {themes.map((entry) => {
        const selected = entry.family === now.family && entry.id === now.id;
        return (
          <Interactive key={entry.key} onPress={() => chooseTheme(entry.family, entry.id)} accessibilityRole="radio" accessibilityState={{ checked: selected }} accessibilityLabel={`${entry.name} theme. ${entry.description}`}
            style={({ hovered, pressed }) => [styles.card, wide ? styles.cardWide : styles.cardPhone, hovered && { borderColor: colors.primaryBorder }, selected && { borderColor: colors.primary }, pressed && { transform: [{ scale: 0.98 }] }]}>
            <Swatch entry={entry} />
            <View style={styles.words}>
              <View style={styles.nameRow}>
                <Text style={[styles.name, selected && { color: colors.primaryText }]}>{entry.name}</Text>
                {selected ? <View style={styles.check}><Icon name="check" size={11} color={colors.onPrimary} strokeWidth={3} /></View> : null}
              </View>
              <Text style={styles.about}>{entry.description}</Text>
            </View>
          </Interactive>
        );
      })}
      {/* An unfinished last row keeps its cards the same size. */}
      {themes.length % (wide ? 3 : 2) ? Array.from({ length: (wide ? 3 : 2) - (themes.length % (wide ? 3 : 2)) }, (_, at) => <View key={`gap${at}`} style={[styles.gap, wide ? styles.cardWide : styles.cardPhone]} />) : null}
    </View>
  );
}

const createStyles = (colors) => StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  card: { borderRadius: 16, borderWidth: 2, borderColor: colors.hairline, backgroundColor: colors.surfaceMuted, padding: 8, gap: 10, ...webStyle(cssTransition('border-color, transform', MOTION.micro)) },
  cardPhone: { width: '46%', flexGrow: 1 },
  cardWide: { width: '30%', flexGrow: 1 },
  gap: { height: 0, padding: 0 },
  swatch: { height: 74, borderRadius: 11, overflow: 'hidden', flexDirection: 'row' },
  half: { flex: 1, padding: 10, justifyContent: 'flex-end' },
  mini: { borderRadius: 7, padding: 7, gap: 4, borderWidth: 1 },
  line: { height: 4, borderRadius: 2, width: '70%' },
  lineShort: { width: '45%' },
  pill: { height: 8, width: 26, borderRadius: 4, marginTop: 2 },
  words: { paddingHorizontal: 4, paddingBottom: 4 },
  nameRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  name: { fontSize: 14, fontWeight: '800', color: colors.text },
  check: { width: 18, height: 18, borderRadius: 9, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  about: { fontSize: 12, lineHeight: 16, color: colors.textSecondary, marginTop: 2 },
});
