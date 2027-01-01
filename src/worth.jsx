// Worth: what learners value and what it costs. Owner only.
import { useState } from 'react';

import { Button } from '@/components/ui/button';
import { Pill } from '@/components/ui/pill';
import { ProgressBar } from '@/components/ui/progress-bar';
import { ProgressRing } from '@/components/ui/progress-ring';

import { featureIcon } from './feature-icons.js';
import { Field } from './field.jsx';
import { BarRow, Bars, FirstFew, Fold, Group, P, Page, Parts, Problem, ReadAt, Row, Rows, Small, Stats, useIsPhone } from './pieces.jsx';
import { count, money, number, shortDay } from './words.js';

function Value({ data }) {
  const left = data.wait - data.counted;
  if (data.scores?.length) return (
    <>
      <Small>Out of 100, against your best feature. Tap one to see why.</Small>
      <FirstFew few={8} items={data.scores.map((item) => <Fold key={item.id ?? item.name} icon={item.id ? featureIcon(item.id) : undefined} title={item.name} meta={<ProgressRing value={item.score / 100} size={44} thickness={4} label={`${item.score} of 100`}><P style={{ fontSize: 14, fontWeight: '600' }}>{String(item.score)}</P></ProgressRing>}><Bars><BarRow name="How many use it" words={`${item.reach} of 40`} value={item.reach} max={40} /><BarRow name="How often" words={`${item.often} of 30`} value={item.often} max={30} /><BarRow name="Coming back on other days" words={`${item.back} of 30`} value={item.back} max={30} /></Bars></Fold>)} />
    </>
  );
  if (left > 0) return <Group title={`Ready on ${shortDay(data.readyOn)}`} right={<Pill label={`${data.counted} of ${data.wait} days`} tone="gold" />}><P>A score from only a few days would mislead you.</P><ProgressBar value={data.counted / data.wait} label={`${data.counted} of ${data.wait} days counted`} /></Group>;
  return <Group title="Value score"><P>{data.scores ? 'No feature has 5 learners yet.' : data.scoreError}</P></Group>;
}

function Costs({ data, bills, store, problem }) {
  const [name, setName] = useState('');
  const [amount, setAmount] = useState('');
  const [wrong, setWrong] = useState(null);
  const [saving, setSaving] = useState(false);
  if (data.bills.error) return <Group title="Your bills"><P>{data.bills.error}</P></Group>;
  const total = bills.reduce((sum, item) => sum + item.amount, 0);
  const keep = async (next) => { setSaving(true); const kept = await store(next); setSaving(false); return kept; };
  const add = async () => {
    const cedis = Math.round(Number(amount.replace(',', '.')) * 100) / 100;
    if (!name.trim()) return setWrong('Say what it is for.');
    if (!amount.trim() || !Number.isFinite(cedis) || cedis < 0) return setWrong('Type the amount as a number, such as 15.50.');
    setWrong(null);
    if (await keep([...bills, { name: name.trim(), amount: cedis }])) { setName(''); setAmount(''); }
  };
  return (
    <>
      <Small>For one month, in cedis. Nate can’t read these by itself.</Small>
      {bills.length ? <Rows>{[...bills].sort((a, b) => b.amount - a.amount).map((item) => <Fold key={item.name + item.amount} title={item.name} note={`${Math.round((item.amount / (total || 1)) * 100)}% of what you spend`} meta={money(item.amount)}><Button label={`Remove ${item.name}`} variant="secondary" disabled={saving} onPress={() => void keep(bills.filter((other) => other !== item))} style={{ alignSelf: 'flex-start' }} /></Fold>)}</Rows> : <Group><P tone="textSecondary">No bills yet.</P></Group>}
      <Problem>{problem}</Problem>
      <Rows><Fold icon="plus" title="Add a bill">
        <Field label="What is it for?" value={name} onChangeText={setName} maxLength={60} placeholder="e.g. Domain name" />
        <Field label="Amount each month (GH₵)" value={amount} onChangeText={setAmount} inputMode="decimal" placeholder="0.00" onSubmitEditing={() => void add()} />
        <Problem>{wrong}</Problem>
        <Button label="Add bill" loading={saving} onPress={() => void add()} style={{ alignSelf: 'flex-start' }} />
      </Fold></Rows>
    </>
  );
}

function Classes({ data }) {
  const who = data.people.data;
  if (!who) return <Group title="Learners by class"><P>{data.people.error}</P></Group>;
  return (
    <Group title="Learners by class" note={`Active in the last ${who.days} days, by the class they chose.`}>
      {who.classes === null ? <P>This needs “class_id” in Google Analytics first.</P> : who.classes.length ? <Bars>{who.classes.map((item) => <BarRow key={item.name} name={item.name} words={count(item.learners, 'learner')} value={item.learners} max={Math.max(...who.classes.map((other) => other.learners))} />)}</Bars> : <P>No class has 5 learners counted yet.</P>}
      <Stats items={[{ icon: 'social', value: who.people ? number(who.people) : '–', label: 'people in all' }, { icon: 'clock', value: who.minutesEach ? `${Math.round(who.minutesEach)} min` : '–', label: 'in the app each' }]} />
    </Group>
  );
}

export function Worth({ data, save }) {
  const phone = useIsPhone();
  const [bills, setBills] = useState(() => (data.bills.data ?? []).map((item) => ({ ...item })));
  const [problem, setProblem] = useState(null);
  const store = async (next) => { setProblem(null); try { await save(next); data.bills.data = next; setBills(next); return true; } catch (error) { setProblem(`Not saved. ${error.message}`); return false; } };
  const who = data.people.data;
  const total = bills.reduce((sum, item) => sum + item.amount, 0);
  return (
    <Page back={phone ? 'usage' : null} title="Worth" note="What features are worth and what the app costs. Only you can open this.">
      <Group><Stats items={[{ icon: 'star', gold: true, value: bills.length ? money(total) : '–', label: bills.length ? 'a month to run' : 'add your bills under Costs' }, { icon: 'profile', value: bills.length && who?.people ? money(total / who.people) : '–', label: 'for each person a month' }]} /></Group>
      <Parts page="worth" list={[['value', 'Value', () => <Value data={data} />], ['costs', 'Costs', () => <Costs data={data} bills={bills} store={store} problem={problem} />], ['classes', 'Classes', () => <Classes data={data} />]]} />
      {who ? <ReadAt at={who.updatedAt} from="Google Analytics" stale={who.stale} late /> : null}
    </Page>
  );
}
