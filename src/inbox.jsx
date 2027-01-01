// The Inbox: crashes and reported questions, who has each, and how far it is.
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/interactive';
import { Pill } from '@/components/ui/pill';
import { Text } from '@/components/ui/text';
import { webStyle } from '@/components/ui/web';
import { useTheme } from '@/hooks/use-theme';

import { CheckRow, Chips, FirstFew, Fold, Group, P, Page, Parts, Problem, ReadAt, Small } from './pieces.jsx';
import { clock, count, onDay, openSite, safeLink } from './words.js';

const STATUS = { new: ['New', 'error'], doing: ['Being fixed', 'warning'], fixed: ['Fixed', 'success'] };
const DEVICES = { iphone: 'iPhone', android: 'Android', computer: 'Computer', other: 'Other' };
const FILTERS = [['question', 'Questions', (item) => item.kind === 'question' && item.status !== 'fixed', 'Questions learners say are wrong or unclear.'], ['crash', 'Crashes', (item) => item.kind === 'crash' && item.status !== 'fixed', 'Errors the app hit on learners’ devices.'], ['fixed', 'Fixed', (item) => item.status === 'fixed', 'What you marked as fixed, here and in GrAte Apex.']];

const noteOf = (item) => (item.kind === 'question' ? `${count(item.count, 'report')}${item.place ? `, ${item.place}` : ''}` : `${count(item.count, 'time')} on ${item.place}`);

function Item({ item, data, save, changed }) {
  const colors = useTheme();
  const [problem, setProblem] = useState(null);
  const [saving, setSaving] = useState(false);
  const change = async (next) => {
    const before = { owner: item.owner, status: item.status, back: item.back, stillOpen: item.stillOpen };
    Object.assign(item, next, { back: false, stillOpen: false });
    setProblem(null);
    setSaving(true);
    try { await save({ id: item.id, owner: item.owner, status: item.status }); } catch (error) { Object.assign(item, before); setProblem(`Not saved. ${error.message}`); }
    setSaving(false);
    changed();
  };
  const [words, tone] = STATUS[item.status];
  const question = item.kind === 'question';
  return (
    <Fold icon={question ? 'flag' : 'warning'} title={item.title} note={noteOf(item)}
      meta={<View style={{ alignItems: 'flex-end', gap: 4 }}><Pill label={words} tone={tone} />{item.owner ? <Small>{item.owner}</Small> : null}</View>}>
      {item.back ? <P tone="error">Seen again after it was marked fixed</P> : null}
      {question ? item.reasons.map((reason) => <P key={reason.name}>{`${reason.name}${reason.count > 1 ? ` (${reason.count})` : ''}`}</P>) : <P>{`Seen on ${item.devices.map((name) => DEVICES[name] ?? name).join(', ') || 'an unknown device'}`}</P>}
      {question ? item.notes.slice(0, 5).map((note, at) => <View key={at} style={[styles.note, { borderLeftColor: colors.accent, backgroundColor: colors.surfaceMuted }]}><Text style={{ fontSize: 14, lineHeight: 20, color: colors.text }}>{note}</Text></View>) : null}
      <Small>{`${item.firstAt ? `First seen ${onDay(item.firstAt, data.updatedAt)}` : 'First seen: not known'}${item.release && item.release !== 'unknown' ? ` on version ${item.release}` : ''}.${item.lastAt ? ` Last seen ${onDay(item.lastAt, data.updatedAt)} at ${clock(item.lastAt)}.` : ''}`}</Small>
      {data.canChange ? <>
        <Chips label="Who has it" disabled={saving} value={item.owner ?? null} options={[{ value: null, label: 'Nobody yet' }, ...data.owners.map((name) => ({ value: name, label: name }))]} onChange={(owner) => void change({ owner })} />
        <Chips label="How far it is" disabled={saving} value={item.status} options={Object.entries(STATUS).map(([value, [label]]) => ({ value, label }))} onChange={(status) => void change({ status })} />
      </> : null}
      <Problem>{problem}</Problem>
      {question && data.canChange ? <Small>Fixed also closes the reports in GrAte Apex and clears “Being checked” for learners.</Small> : null}
    </Fold>
  );
}

const AT_ONCE = 200;
/** One list. “Select” turns its rows into ticks, so many can be marked at once. */
function List({ items, id, data, save, changed, undo, setUndo }) {
  const [picked, setPicked] = useState(null); // null: not choosing. Otherwise the ids ticked.
  const [saving, setSaving] = useState(false);
  const [problem, setProblem] = useState(null);
  const some = items.filter((item) => picked?.has(item.id));
  const all = items.length > 0 && some.length === items.length;
  const run = async (job) => {
    setProblem(null);
    setSaving(true);
    try { await job(); } catch (error) { setProblem(`Not saved. ${error.message}`); }
    setSaving(false);
    changed();
  };
  const put = async (list, status) => {
    for (let at = 0; at < list.length; at += AT_ONCE) {
      const lot = list.slice(at, at + AT_ONCE);
      await save({ ids: lot.map((item) => item.id), status });
      for (const item of lot) Object.assign(item, { status, back: false, stillOpen: false });
    }
  };
  const left = id === 'fixed' ? items.filter((item) => item.stillOpen) : [];
  const markAll = (status) => run(async () => {
    const before = some.map((item) => [item, item.status]);
    await put(some, status);
    setPicked(null);
    setUndo({ words: `${count(some.length, 'item')} marked ${STATUS[status][0].toLowerCase()}.`, before });
  });
  const putBack = () => run(async () => {
    for (const status of Object.keys(STATUS)) { const list = undo.before.filter(([, was]) => was === status).map(([item]) => item); if (list.length) await put(list, status); }
    setUndo(null);
  });
  const tick = (item) => setPicked((now) => { const next = new Set(now); if (!next.delete(item.id)) next.add(item.id); return next; });
  return (
    <>
      {undo ? <Card tone="muted" style={styles.bar}><P accessibilityRole="status" style={styles.grow}>{undo.words}</P><Button label="Undo" size="sm" variant="secondary" loading={saving} onPress={() => void putBack()} /></Card> : null}
      {data.canChange && left.length && !picked ? <Group tone="primary" title={`${count(left.length, 'question')} still open in GrAte Apex`} note="You marked them fixed here before Nate could close them there too."><Button label="Close them there too" size="sm" loading={saving} onPress={() => void run(() => put(left, 'fixed'))} style={{ alignSelf: 'flex-start' }} /></Group> : null}
      {data.canChange && items.length ? (picked ? (
        <View style={webStyle({ position: 'sticky', top: 8, zIndex: 5 })}>
          <Card style={styles.picker}>
            <View style={styles.bar}><P accessibilityRole="status" style={[styles.grow, { fontWeight: '600' }]}>{`${some.length} of ${items.length} selected`}</P><Button label="Cancel" size="sm" variant="ghost" disabled={saving} onPress={() => { setProblem(null); setPicked(null); }} /></View>
            <View style={styles.buttons}>
              <Button label={all ? 'Select none' : `Select all ${items.length}`} size="sm" variant="secondary" disabled={saving} onPress={() => setPicked(new Set(all ? [] : items.map((item) => item.id)))} />
              {id === 'fixed' ? <Button label="Not fixed yet" size="sm" disabled={!some.length} loading={saving} onPress={() => void markAll('new')} /> : <>
                <Button label="Mark fixed" size="sm" disabled={!some.length} loading={saving} onPress={() => void markAll('fixed')} />
                <Button label="Being fixed" size="sm" variant="secondary" disabled={!some.length || saving} onPress={() => void markAll('doing')} />
              </>}
            </View>
            <Problem>{problem}</Problem>
          </Card>
        </View>
      ) : <Button label="Select" size="sm" variant="secondary" disabled={saving} onPress={() => { setUndo(null); setPicked(new Set()); }} style={{ alignSelf: 'flex-start' }} />) : null}
      {picked ? null : <Problem>{problem}</Problem>}
      {items.length ? <FirstFew few={10} items={items.map((item) => (picked
        ? <CheckRow key={item.id} on={picked.has(item.id)} disabled={saving} title={item.title} note={noteOf(item)} onPress={() => tick(item)} />
        : <Item key={item.id} item={item} data={data} save={save} changed={changed} />))} /> : <Group><P tone="textSecondary">{id === 'fixed' ? 'Nothing is marked fixed yet.' : 'Nothing is waiting.'}</P></Group>}
    </>
  );
}

export function Inbox({ data, save }) {
  const [, again] = useState(0);
  const [undo, setUndo] = useState(null);
  const changed = () => again((n) => n + 1);
  const reviews = data.reviews.filter((pull) => safeLink(pull.url));
  return (
    <Page title="Inbox" note="Problems learners ran into.">
      <Parts page="inbox" list={FILTERS.map(([id, name, test, note]) => {
        const shown = data.items.filter(test);
        return [id, `${name} ${shown.length}`, () => <><Small>{note}</Small><List id={id} items={shown} data={data} save={save} changed={changed} undo={undo} setUndo={setUndo} /></>];
      })} />
      {reviews.length ? <Group tone="primary" title="From the nightly review" note="Fixes waiting to be merged. They may cover some of these."><View style={styles.buttons}>{reviews.map((pull) => <Button key={pull.number} label={`Open number ${pull.number}`} variant="secondary" trailing="arrowRight" onPress={() => openSite(pull.url)} />)}</View></Group> : null}
      {data.complete ? null : <Small>Only the first 300 open reports are shown.</Small>}
      <ReadAt at={data.updatedAt} from="project 8" stale={data.stale} />
    </Page>
  );
}
const styles = StyleSheet.create({ bar: { flexDirection: 'row', alignItems: 'center', gap: 10 }, grow: { flex: 1, minWidth: 0 }, picker: { gap: 10 }, note: { borderLeftWidth: 3, borderRadius: 8, paddingVertical: 8, paddingHorizontal: 12 }, buttons: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 } });
