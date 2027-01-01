// Around every page: GrAte Apex's floating glass bar on phones and its side menu on laptops, with Nate's
// pages in them (from src/components/floating-tab-bar.tsx and desktop-sidebar.tsx in the main app).
import { useEffect, useRef, useState } from 'react';
import { Image, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { LogoMark } from '@/components/logo-mark';
import { setSideMenuRoom } from '@/components/side-panel-store';
import { useTabBarHidden } from '@/components/tab-bar-visibility';
import { barInks, GlassLayer } from '@/components/ui/glass';
import { Icon } from '@/components/ui/icon';
import { IconButton } from '@/components/ui/icon-button';
import { Pill } from '@/components/ui/pill';
import { Text } from '@/components/ui/text';
import { webStyle } from '@/components/ui/web';
import { CSS_EASE, cssTransition, MOTION } from '@/constants/motion';
import { elevation, isDesktopWidth, SIDEBAR_WIDTH } from '@/constants/theme';
import { useTheme, useThemedStyles } from '@/hooks/use-theme';
import { tapFeedback } from '@/lib/feedback';

import { go } from './place.js';
import { LightDarkButton, PageLight } from './theme.jsx';

export const PAGES = {
  today: { name: 'Today', icon: 'home' },
  usage: { name: 'Usage', icon: 'chart' },
  team: { name: 'Team', icon: 'social' },
  health: { name: 'Health', icon: 'heart' },
  inbox: { name: 'Inbox', icon: 'mail' },
  worth: { name: 'Worth', icon: 'star' },
};
// Today sits in the middle on phones, as Study does in GrAte Apex. Worth opens from Usage there.
const PHONE = ['usage', 'health', 'today', 'team', 'inbox'];
const BAR = { height: 60, inset: 10, radius: 30, padding: 6 };
const SLIM = 76;
const MENU_KEY = 'nate-menu';

export function Shell({ page, allowed, owner, children }) {
  const { width } = useWindowDimensions();
  const laptop = isDesktopWidth(width);
  const [open, setOpen] = useState(() => { try { return localStorage.getItem(MENU_KEY) !== 'slim'; } catch { return true; } });
  const room = laptop ? (open ? SIDEBAR_WIDTH : SLIM) : 0;
  useEffect(() => { setSideMenuRoom(room); }, [room]);
  const keep = (next) => { setOpen(next); try { localStorage.setItem(MENU_KEY, next ? 'open' : 'slim'); } catch { /* until the page closes */ } };
  return (
    <View style={styles.app}>
      <PageLight />
      {laptop ? <SideMenu page={page} allowed={allowed} owner={owner} open={open} setOpen={keep} /> : null}
      <View role="main" style={[styles.page, { paddingLeft: room }, webStyle(cssTransition('padding-left', MOTION.standard))]}>{children}</View>
      {laptop ? null : <TabBar page={page} allowed={allowed} />}
    </View>
  );
}

/** Phones: the logo, light or dark, and Settings, above each page. */
export function TopRow() {
  const { width } = useWindowDimensions();
  if (isDesktopWidth(width)) return null;
  return (
    <View style={styles.top}>
      <LogoMark height={28} />
      <Pill label="Nate" tone="gold" style={styles.tag} />
      <View style={styles.grow} />
      <LightDarkButton />
      <IconButton icon="settings" label="Settings" onPress={() => go('settings')} />
    </View>
  );
}

function TabBar({ page, allowed }) {
  const styles = useThemedStyles(barStyles);
  const colors = useTheme();
  const insets = useSafeAreaInsets();
  const hidden = useTabBarHidden();
  const duration = useReducedMotion() ? 0 : MOTION.standard;
  const pages = PHONE.filter((id) => allowed.includes(id));
  const active = page === 'worth' ? 'usage' : page;
  const at = pages.indexOf(active);
  return (
    <View pointerEvents={hidden ? 'none' : 'box-none'} style={[styles.wrap, { bottom: insets.bottom + BAR.inset, transform: [{ translateY: hidden ? BAR.height + BAR.inset + insets.bottom + 28 : 0 }] }, webStyle(cssTransition('transform', duration, CSS_EASE.emphasized))]}>
      <View style={[styles.bar, elevation(colors, 2)]} accessibilityRole="tablist" accessibilityLabel="Pages">
        <GlassLayer radius={BAR.radius} inks={barInks} />
        <View pointerEvents="none" style={styles.track}>
          <View style={[styles.slot, { width: `${100 / pages.length}%`, transform: [{ translateX: `${Math.max(0, at) * 100}%` }], opacity: at >= 0 && active !== 'today' ? 1 : 0 }, webStyle(cssTransition('transform, opacity', duration, CSS_EASE.emphasized))]}><View style={styles.pill} /></View>
        </View>
        {pages.map((id) => {
          const selected = id === active;
          const middle = id === 'today';
          const tint = selected ? colors.text : colors.textSecondary;
          return (
            <Pressable key={id} onPress={() => { tapFeedback(); go(id); }} accessibilityRole="tab" accessibilityState={{ selected }} accessibilityLabel={PAGES[id].name} style={({ pressed }) => [styles.item, middle && styles.middleItem, pressed && styles.pressed]}>
              {middle ? <View style={[styles.middle, elevation(colors, 2)]}><Icon name={PAGES[id].icon} color={colors.onPrimary} size={24} filled strokeWidth={2} /></View> : <Icon name={PAGES[id].icon} color={tint} size={22} filled={selected} strokeWidth={selected ? 2 : 1.8} />}
              <Text style={[styles.label, { color: tint }, selected && styles.labelOn]} numberOfLines={1}>{PAGES[id].name}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

function SideMenu({ page, allowed, owner, open, setOpen }) {
  const styles = useThemedStyles(menuStyles);
  const colors = useTheme();
  const [near, setNear] = useState(false);
  const [hovered, setHovered] = useState(null);
  const timer = useRef(null);
  useEffect(() => () => clearTimeout(timer.current), []);
  // Slim: it widens over the page while the pointer is on it, as in GrAte Apex.
  const wide = open || near;
  const enter = () => { clearTimeout(timer.current); setNear(true); };
  const leave = () => { clearTimeout(timer.current); timer.current = setTimeout(() => setNear(false), 200); };
  const row = (id, icon, name) => {
    const selected = id === page;
    const over = hovered === id;
    return (
      <Pressable key={id} onPress={() => { tapFeedback(); go(id); }} onHoverIn={() => setHovered(id)} onHoverOut={() => setHovered(null)} accessibilityRole="link" accessibilityLabel={name} aria-current={selected ? 'page' : undefined} style={[styles.item, over && styles.itemOver, selected && styles.itemOn]}>
        {selected ? <View style={styles.activeBar} /> : null}
        <Icon name={icon} color={selected ? colors.navActive : over ? colors.text : colors.navInactive} size={22} filled={selected} strokeWidth={selected ? 2 : 1.8} />
        {wide ? <Text style={[styles.label, (selected || over) && styles.labelOn]} numberOfLines={1}>{name}</Text> : null}
      </Pressable>
    );
  };
  return (
    <View role="navigation" aria-label="Pages" onMouseEnter={enter} onMouseLeave={leave} style={[styles.rail, { width: wide ? SIDEBAR_WIDTH : SLIM }, wide ? styles.railWide : styles.railSlim]}>
      <View style={styles.brand}>
        <Pressable onPress={() => { tapFeedback(); setNear(false); setOpen(!open); }} accessibilityRole="button" accessibilityLabel={open ? 'Make the menu slim' : 'Keep the menu open'} accessibilityState={{ expanded: open }} style={webStyle({ cursor: 'pointer' })}><View pointerEvents="none"><LogoMark height={26} /></View></Pressable>
        {wide ? <><Text style={styles.word} numberOfLines={1}>GrAte Apex</Text><Pill label="Nate" tone="gold" style={styles.tag} /></> : null}
      </View>
      <View style={styles.list}>{Object.entries(PAGES).filter(([id]) => allowed.includes(id)).map(([id, item]) => row(id, item.icon, item.name))}</View>
      {wide ? (
        <View style={styles.foot}>
          <Image source={{ uri: '/icons/nate-icon-192.png' }} style={styles.face} accessibilityLabel="" />
          <View style={styles.who}><Text style={styles.name}>Nate</Text><Text style={styles.rank}>{owner ? 'Owner' : 'Viewer'}</Text></View>
          <LightDarkButton size={36} />
          <IconButton icon="settings" label="Settings" onPress={() => go('settings')} size={36} />
        </View>
      ) : row('settings', 'settings', 'Settings')}
    </View>
  );
}

const styles = StyleSheet.create({
  app: { flex: 1, minHeight: 0 },
  page: { flex: 1, minWidth: 0, minHeight: 0 },
  top: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: -8, marginBottom: 14 },
  grow: { flex: 1 },
  tag: { alignSelf: 'center' },
});
const barStyles = (colors) => StyleSheet.create({
  wrap: { position: 'absolute', left: BAR.inset, right: BAR.inset, alignItems: 'center', zIndex: 40 },
  bar: { width: '100%', maxWidth: 520, height: BAR.height, flexDirection: 'row', paddingHorizontal: BAR.padding, borderRadius: BAR.radius },
  track: { position: 'absolute', top: BAR.padding, bottom: BAR.padding, left: BAR.padding, right: BAR.padding },
  slot: { height: '100%', alignItems: 'center' },
  pill: { width: '96%', height: '100%', borderRadius: BAR.radius - BAR.padding, backgroundColor: colors.navActiveSubtle },
  item: { flex: 1, height: '100%', alignItems: 'center', justifyContent: 'center', gap: 2, ...webStyle({ cursor: 'pointer', outlineStyle: 'none', WebkitTapHighlightColor: 'transparent', ...cssTransition('transform') }) },
  pressed: { transform: [{ scale: 0.92 }] },
  middleItem: { overflow: 'visible', justifyContent: 'flex-end', paddingBottom: 8 },
  middle: { position: 'absolute', top: -18, width: 54, height: 54, borderRadius: 27, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  label: { fontSize: 11, lineHeight: 14, fontWeight: '500' },
  labelOn: { fontWeight: '600' },
});
const menuStyles = (colors) => StyleSheet.create({
  rail: { position: 'absolute', zIndex: 30, top: 0, bottom: 0, left: 0, paddingTop: 20, paddingBottom: 14, paddingHorizontal: 12, ...webStyle(cssTransition('width, background-color, box-shadow', MOTION.standard)) },
  railSlim: { backgroundColor: 'transparent' },
  railWide: { backgroundColor: colors.navSurface, borderTopRightRadius: 20, borderBottomRightRadius: 20, ...elevation(colors, 3), ...webStyle({ backdropFilter: 'blur(20px) saturate(150%)', WebkitBackdropFilter: 'blur(20px) saturate(150%)' }) },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 9, paddingHorizontal: 8, paddingBottom: 24 },
  word: { fontSize: 16, fontWeight: '800', letterSpacing: 0.3, color: colors.logoLetters },
  tag: { alignSelf: 'center' },
  list: { flex: 1, gap: 4 },
  item: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 44, paddingHorizontal: 14, borderRadius: 12, overflow: 'hidden', ...webStyle({ cursor: 'pointer', ...cssTransition('background-color', MOTION.micro) }) },
  itemOver: { backgroundColor: colors.surfaceMuted },
  itemOn: { backgroundColor: colors.navActiveSubtle },
  activeBar: { position: 'absolute', left: 0, top: 10, bottom: 10, width: 3, borderTopRightRadius: 3, borderBottomRightRadius: 3, backgroundColor: colors.accent },
  label: { fontSize: 14, fontWeight: '600', color: colors.navInactive },
  labelOn: { color: colors.text, fontWeight: '700' },
  foot: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingTop: 12, paddingLeft: 6, borderTopWidth: 1, borderTopColor: colors.divider },
  face: { width: 34, height: 34, borderRadius: 17, borderWidth: 2, borderColor: colors.accent },
  who: { flex: 1, minWidth: 0, paddingLeft: 4 },
  name: { fontSize: 13, fontWeight: '700', color: colors.text },
  rank: { fontSize: 11, color: colors.textTertiary, marginTop: 1 },
});
