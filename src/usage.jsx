// The Usage page, and a feature's own page.
import { useState } from 'react';
import { View } from 'react-native';

import { Button } from '@/components/ui/button';
import { Pill } from '@/components/ui/pill';
import { ProgressRing } from '@/components/ui/progress-ring';
import { Text } from '@/components/ui/text';
import { useTheme } from '@/hooks/use-theme';

import { choice, CHOICE_COLOR, DayChart, KeepMap, middle } from './charts.jsx';
import { featureIcon } from './feature-icons.js';
import { BarRow, Bars, FirstFew, Fold, Group, MissingNames, needs, P, Page, Parts, ReadAt, Row, Rows, Small, Stats } from './pieces.jsx';
import { go, partOf } from './place.js';
import { count, number, oneDecimal, shortDay } from './words.js';

const CHOICES = [['keep', 'Keep', 'Many learners, and they come back to it.', 'heart'], ['push', 'Push', 'Few learners know it, but those who do come back. Show it more.', 'announcement'], ['fix', 'Fix', 'Many learners try it, then leave it. Find out why.', 'warning'], ['rethink', 'Rethink', 'Few learners, and they rarely come back.', 'info']];
const HiddenNote = ({ data }) => (data.hidden ? <Small>Google left out some small groups to protect people’s privacy, so a few numbers may be low.</Small> : null);
const FeatureBar = ({ item }) => <BarRow icon={featureIcon(item.id)} name={item.name} words={`${item.share}%`} value={item.share} onPress={() => go(`usage/${item.id}`)} />;

function Features({ data, waiting }) {
  if (!data.features) return <Group title="What learners use"><P>{needs('feature')}</P></Group>;
  const used = data.features.filter((item) => item.learners && !item.place);
  if (!used.length) return <Group title="What learners use"><P>{`No data yet. ${waiting}`}</P></Group>;
  const few = data.features.filter((item) => !item.learners && !item.place);
  const places = data.features.filter((item) => item.place && item.learners);
  return (
    <>
      <Group title="Most used" right={<Pill label={`${data.days} days`} />} note={data.learners ? `Out of ${number(data.learners)} learners. Tap one to see more.` : waiting}>
        <FirstFew few={6} draw={(shown) => <Bars>{shown}</Bars>} items={used.map((item) => <FeatureBar key={item.id} item={item} />)} />
      </Group>
      <Rows>
        {used.length > 6 ? <Fold icon="trend" title="Least used" note="The five at the bottom."><Bars>{[...used].reverse().slice(0, 5).map((item) => <FeatureBar key={item.id} item={item} />)}</Bars></Fold> : null}
        {few.length ? <Fold icon="eyeOff" title="Hardly used at all" note="Fewer than 5 learners, or none." meta={String(few.length)}><P>{`${few.map((item) => item.name).join(', ')}.`}</P></Fold> : null}
        {places.length ? <Fold icon="home" title="Main pages" note="Pages people pass through, like the Feed."><Bars>{places.map((item) => <FeatureBar key={item.id} item={item} />)}</Bars></Fold> : null}
      </Rows>
    </>
  );
}

function Decide({ data }) {
  const colors = useTheme();
  if (!data.features) return <Group title="What to do with each feature"><P>{needs('feature')}</P></Group>;
  const list = data.features.filter((item) => item.learners && !item.place);
  if (list.length < 4) return <Group title="What to do with each feature"><P>{`This needs at least 4 features used by 5 or more learners. So far: ${list.length}.`}</P></Group>;
  const [share, days] = [middle(list.map((item) => item.share)), middle(list.map((item) => item.daysEach))];
  const dot = (id) => <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: colors[CHOICE_COLOR[id]] }} />;
  return (
    <>
      <Small>Sorted by how many learners use each feature, and how many days they come back to it.</Small>
      <Rows>{CHOICES.map(([id, name, note]) => {
        const mine = list.filter((item) => choice(item, share, days) === id);
        return <Fold key={id} icon={dot(id)} title={name} note={note} meta={String(mine.length)}>{mine.length ? <Rows>{mine.map((item) => <Row key={item.id} icon={featureIcon(item.id)} title={item.name} note={`Used on ${oneDecimal(item.daysEach)} ${oneDecimal(item.daysEach) === '1' ? 'day' : 'days'} each`} meta={`${item.share}%`} onPress={() => go(`usage/${item.id}`)} />)}</Rows> : <P tone="textSecondary">None right now.</P>}</Fold>;
      })}</Rows>
      <Rows><Fold icon="chart" title="See it as a picture" note="Each dot is a feature."><KeepMap list={list} /></Fold></Rows>
    </>
  );
}

function Quizzes({ data, waiting }) {
  const colors = useTheme();
  if (!data.quiz) return <Group title="Where learners stop in a quiz"><P>{`No data yet. ${waiting}`}</P></Group>;
  const { steps, worst, opened } = data.quiz;
  const at = steps.findIndex((step) => step.id === worst);
  return (
    <Group title="Where learners stop in a quiz" right={<Pill label={count(opened, 'quiz', 'quizzes')} />} note={at > 0 ? `The biggest drop is between “${steps[at - 1].name}” and “${steps[at].name}”.` : undefined}>
      <Bars>{steps.map((step) => <BarRow key={step.id} name={step.name} words={`${step.share}%`} value={step.share} color={step.id === worst ? colors.error : undefined} />)}</Bars>
      <Small>{`Out of ${count(opened, 'quiz', 'quizzes')} opened.`}</Small>
    </Group>
  );
}

function Ring({ value, label, note }) {
  const colors = useTheme();
  return (
    <View style={{ flex: 1, minWidth: 0, alignItems: 'center', gap: 8 }}>
      <ProgressRing value={(value ?? 0) / 100} size={76} thickness={7} label={`${label}: ${value === undefined ? 'not known' : `${value}%`}`}><Text style={{ fontSize: 18, fontWeight: '600', color: colors.text }}>{value === undefined ? '–' : `${value}%`}</Text></ProgressRing>
      <Small style={{ textAlign: 'center' }}>{note ? `${label}: ${note}` : label}</Small>
    </View>
  );
}

function Learners({ data }) {
  return (
    <>
      <Group title="Do new people come back?" note="Of people first seen in a 30-day stretch, how many were back on exactly that day.">
        <View style={{ flexDirection: 'row', gap: 8, maxWidth: 520 }}>{data.back.map((item) => <Ring key={item.day} value={item.share} label={item.day === 1 ? 'The next day' : `On day ${item.day}`} note={item.few ? 'too few yet' : item.failed ? 'no answer' : null} />)}</View>
      </Group>
      <Rows>
        <Fold icon="search" title="Searches that found nothing" note="What learners looked for and couldn’t find." meta={data.searches ? String(data.searches.list.length) : '–'}>{data.searches ? (data.searches.list.length ? <Rows>{data.searches.list.map((item) => <Row key={item.text} title={item.text} meta={`${number(item.count)} times`} />)}</Rows> : <P>No word has been searched 3 times without a result, this month or last.</P>) : <P>No answer just now.</P>}</Fold>
        {data.ai === null ? <Fold icon="sparkle" title="AI help" note="Questions to the AI helpers." meta="–"><P>{needs('mode')}</P></Fold> : <Row icon="sparkle" title="AI help" note={`Questions to the AI helpers in ${data.days} days.`} meta={number(data.ai)} />}
      </Rows>
    </>
  );
}

export function Usage({ data, allowed }) {
  const waiting = `The app started counting on ${shortDay(Date.parse(data.since))}.`;
  const [part, setPart] = useState(partOf('usage') ?? 'features');
  return (
    <Page title="Usage" note="What learners open, over the last 30 days.">
      <Parts page="usage" onOpen={setPart} list={[['features', 'Features', () => <Features data={data} waiting={waiting} />], ['decide', 'Decide', () => <Decide data={data} />], ['quizzes', 'Quizzes', () => <Quizzes data={data} waiting={waiting} />], ['learners', 'Learners', () => <Learners data={data} />]]} />
      <MissingNames missing={data.missing} />
      {allowed.includes('worth') && part === 'features' ? <Group tone="reward" title="What each feature is worth" note="Value scores and running costs. Only you can see it."><Button label="Open Worth" variant="gold" trailing="chevronRight" onPress={() => go('worth')} style={{ alignSelf: 'flex-start' }} /></Group> : null}
      <HiddenNote data={data} />
      <ReadAt at={data.updatedAt} from="Google Analytics" stale={data.stale} late />
    </Page>
  );
}

export function Feature({ data }) {
  const foot = <ReadAt at={data.updatedAt} from="Google Analytics" stale={data.stale} late />;
  const page = (children) => <Page back="usage" above={`The last ${data.days} days`} title={data.name}>{children}</Page>;
  if (data.daily === null) return page(<><Group title="Not counted yet"><P>{needs('feature')}</P></Group><MissingNames missing={data.missing} /></>);
  if (data.few || data.none) return page(<><Group title={data.none ? 'Nobody counted yet' : 'Fewer than 5 learners so far'}><P>{`Numbers show once 5 learners use it in ${data.days} days. The app started counting on ${shortDay(Date.parse(data.since))}.`}</P></Group>{foot}</>);
  const news = data.news ?? [];
  const bars = (items) => <Bars>{items.map((item) => <BarRow key={item.name} name={item.name} words={`${item.share}%`} value={item.share} />)}</Bars>;
  return page(
    <>
      <Group><Stats items={[{ icon: 'social', value: `${data.share}%`, label: 'of learners use it' }, { icon: 'calendar', value: oneDecimal(data.daysEach), label: 'days each' }, { icon: 'play', value: oneDecimal(data.opensEach), label: 'opens each' }]} /></Group>
      <Parts page="feature" list={[
        ['days', 'By day', () => <><Group title="Learners a day" note="Dashed gold lines are days you told learners something was new."><DayChart daily={data.daily} news={news} now={data.updatedAt} days={data.days} /></Group>{news.length ? <Rows><Fold icon="announcement" title="What went live" note="The updates behind the dashed lines." meta={String(news.length)}><Rows>{news.map((item) => <Row key={item.date + item.title} title={item.title} meta={shortDay(Date.parse(item.date))} />)}</Rows></Fold></Rows> : null}</>],
        ['who', 'Who', () => <Group title="Who uses it" note="The share of each class.">{!data.classes ? <P>{needs('class_id')}</P> : data.classes.length ? bars(data.classes) : <P>No class has 5 learners here yet.</P>}</Group>],
        ['next', 'What next', () => <Group title="What they open next" note="Pages opened straight after it.">{data.next ? bars(data.next) : <P>Not enough to show, or this one has no page of its own.</P>}</Group>],
      ]} />
      <Small>For the questions most got wrong, open GrAte Apex: Settings, Help, Hardest questions.</Small>
      <HiddenNote data={data} />
      {foot}
    </>);
}
