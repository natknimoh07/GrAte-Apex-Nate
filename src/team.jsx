// The Team page: who changed what, and what is live.
import { Fragment, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { Interactive } from '@/components/ui/interactive';
import { Pill } from '@/components/ui/pill';
import { Text } from '@/components/ui/text';
import { useTheme } from '@/hooks/use-theme';

import { BarRow, Bars, FirstFew, Group, Hero, P, Page, Parts, ReadAt, Row, Small } from './pieces.jsx';
import { clock, count, dayName, onDay, openSite, safeLink } from './words.js';

const CHECKS = { passed: ['success', 'Checks passed'], failed: ['error', 'Checks failed'], running: ['warning', 'Checks running'], none: ['neutral', 'No checks'], unknown: ['neutral', 'Checks unknown'] };
const colourOf = (who) => ({ OrigiNAte: 'primary', Claude: 'accent', Pernell: 'success' })[who] ?? 'textTertiary';
const AT_FIRST = 12;

/** A person: their first letter on their own colour. Always beside their name. */
function Face({ who, size = 30 }) {
  const colors = useTheme();
  return <View aria-hidden style={{ width: size, height: size, borderRadius: size / 2, borderWidth: 2, borderColor: colors[colourOf(who)], backgroundColor: colors.surfaceMuted, alignItems: 'center', justifyContent: 'center' }}><Text style={{ fontSize: size * 0.42, fontWeight: '600', color: colors.text }}>{who[0]?.toUpperCase()}</Text></View>;
}

function History({ data }) {
  const colors = useTheme();
  const [all, setAll] = useState(false);
  const days = new Map();
  for (const event of all ? data.events : data.events.slice(0, AT_FIRST)) { const day = dayName(event.at, data.updatedAt); days.set(day, [...(days.get(day) ?? []), event]); }
  const words = (event) => (
    <>
      <Face who={event.who} />
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={{ fontSize: 14, lineHeight: 20, fontWeight: '500', color: colors.text }}>{event.title}</Text>
        <Small>{`${event.who} ${event.kind} it${event.live === false ? ' · not live yet' : ''}`}</Small>
      </View>
      <Small style={{ fontVariant: ['tabular-nums'] }}>{clock(event.at)}</Small>
    </>
  );
  return (
    <>
      <Small>{`The last ${data.days} days, newest first.`}</Small>
      {data.events.length ? [...days].map(([day, items]) => (
        <Fragment key={day}>
          <Group title={day} right={<Pill label={count(items.length, 'change')} />}><View>{items.map((event) => (safeLink(event.url)
            ? <Interactive key={event.at + event.title} onPress={() => openSite(event.url)} accessibilityRole="link" accessibilityLabel={`${event.title}. ${event.who}, ${clock(event.at)}. Opens GitHub`} style={({ hovered }) => [styles.event, hovered && { backgroundColor: colors.surfaceMuted }]}>{words(event)}</Interactive>
            : <View key={event.at + event.title} style={styles.event}>{words(event)}</View>))}</View></Group>
        </Fragment>)) : <Group><P tone="textSecondary">Nothing in the last 7 days.</P></Group>}
      {!all && data.events.length > AT_FIRST ? <Button label={`Show all ${data.events.length}`} variant="secondary" onPress={() => setAll(true)} style={{ alignSelf: 'flex-start' }} /> : null}
    </>
  );
}

function Now({ data }) {
  return (
    <>
      {data.waiting.length ? <Group title="Waiting to be merged" note="Finished work that isn’t in the app yet.">{data.waiting.map((pull) => {
        const [tone, words] = CHECKS[pull.checks] ?? CHECKS.unknown;
        return <View key={pull.number} style={styles.pull}><Face who={pull.who} size={36} /><View style={{ flex: 1, minWidth: 180, gap: 3 }}><P style={{ fontWeight: '600' }}>{pull.title}</P><Small>{`${pull.who}, ${onDay(pull.at, data.updatedAt)}`}</Small><Pill label={pull.draft ? `Draft. ${words}` : words} tone={tone} /></View>{safeLink(pull.url) ? <Button label="Open" size="sm" variant="secondary" trailing="arrowRight" accessibilityLabel={`Open number ${pull.number} on GitHub`} onPress={() => openSite(pull.url)} /> : null}</View>;
      })}</Group> : <Group title="Waiting to be merged"><P tone="textSecondary">Nothing is waiting.</P></Group>}
      <Group title="New for learners this week" note="From the What’s new notes they see.">{data.plainWords.length ? <FirstFew few={3} items={data.plainWords.map((item) => <Row key={item.title} icon="announcement" title={item.title} note={item.detail} />)} /> : <P tone="textSecondary">No notes in the last 7 days.</P>}</Group>
    </>
  );
}

function People({ data }) {
  const colors = useTheme();
  const most = Math.max(1, ...data.people.map((item) => item.pushed));
  return (
    <Group title="Who did what" note={`${data.complete ? '' : 'At least '}${count(data.pushed, 'change')} and ${count(data.merged, 'merge')} in ${data.days} days.`}>
      {data.people.length ? <Bars>{data.people.map((item) => <View key={item.who} style={styles.person}><Face who={item.who} size={38} /><View style={{ flex: 1, minWidth: 0 }}><BarRow name={item.who} words={[item.pushed ? count(item.pushed, 'change') : null, item.merged ? count(item.merged, 'merge') : null].filter(Boolean).join(', ')} value={item.pushed} max={most} color={colors[colourOf(item.who)]} /></View></View>)}</Bars> : <P tone="textSecondary">Nothing was pushed in the last 7 days.</P>}
    </Group>
  );
}

export function Team({ data }) {
  const notLive = data.events.filter((event) => event.live === false).length;
  const updated = data.live ? `The app was last updated ${onDay(data.live.at, data.updatedAt)} at ${clock(data.live.at)}.` : 'GitHub has no finished release to compare with.';
  return (
    <Page title="Team" note="Who changed what, and what is live.">
      {!data.live ? <Hero kind="Right now" title="Live version unknown" detail={updated} icon="info" /> : notLive ? <Hero kind="On its way" title={`${count(notLive, 'change')} not live yet`} detail={updated} icon="upload" tone="warn" /> : <Hero kind="Right now" title="Everything pushed is live" detail={updated} icon="check" tone="good" />}
      <Parts page="team" list={[['now', 'Now', () => <Now data={data} />], ['people', 'People', () => <People data={data} />], ['history', 'History', () => <History data={data} />]]} />
      <ReadAt at={data.updatedAt} from="GitHub" stale={data.stale} />
    </Page>
  );
}
const styles = StyleSheet.create({
  event: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, paddingVertical: 9, paddingHorizontal: 8, marginHorizontal: -8, borderRadius: 10 },
  pull: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 12 },
  person: { flexDirection: 'row', alignItems: 'center', gap: 12 },
});
