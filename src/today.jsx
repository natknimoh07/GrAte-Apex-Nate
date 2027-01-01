// The front page: the one thing that needs the owner first, then today's learners, then one tile for everything else.
import { useState } from 'react';

import { SectionHeader } from '@/components/ui/screen';
import { Pill } from '@/components/ui/pill';
import { Sheet } from '@/components/ui/sheet';
import { TileGrid } from '@/components/ui/tile-grid';

import { HourChart } from './charts.jsx';
import { featureIcon } from './feature-icons.js';
import { closest, paceWords } from './health.jsx';
import { BarRow, Bars, Group, Hero, needs, P, Page, Pair, Row, Rows, Small, Stats } from './pieces.jsx';
import { go } from './place.js';
import { clock, count, dayName, fullDay, greeting, number, openSite, shortDay, weekday } from './words.js';

const HOW_MANY = ['One thing needs', 'Two things need', 'Three things need', 'Four things need'];

/** Everything waiting for the owner, the most pressing first. */
function jobsOf({ limits, waiting, team }) {
  return [
    ...(limits.data?.warnings.map((item) => ({ id: `limit-${item.project}-${item.kind}`, icon: 'warning', tone: 'warn', title: `${item.project}: ${item.kind} ${item.percent}% used`, detail: paceWords(item, limits.data.reset), button: 'See the limits', page: 'health', part: 'limits' })) ?? []),
    waiting.data?.crashes ? { id: 'crash', icon: 'warning', tone: 'bad', title: count(waiting.data.crashes, 'new crash', 'new crashes'), detail: 'Errors the app hit on learners’ devices.', button: 'See what broke', page: 'inbox', part: 'crash' } : null,
    waiting.data?.questions ? { id: 'question', icon: 'flag', title: count(waiting.data.questions, 'reported question'), detail: 'Learners say these are wrong or unclear.', button: 'Look at them', page: 'inbox', part: 'question' } : null,
    team.data?.merges ? { id: 'merge', icon: 'forward', title: count(team.data.merges, 'change to merge', 'changes to merge'), detail: 'Finished work that isn’t in the app yet.', button: 'See the changes', page: 'team', part: 'now' } : null,
  ].filter(Boolean);
}

export function Today({ data, allowed }) {
  const { limits, use, waiting, team, live } = data;
  const [sheet, setSheet] = useState(null);
  const jobs = jobsOf(data);
  const people = use.data;
  // Nothing from Google yet: say it once, not in every part.
  const apart = limits.error && limits.error === use.error;
  const blind = limits.error || waiting.error || team.error;
  const open = (job) => (allowed.includes(job.page) ? () => go(job.page, job.part) : undefined);
  const [first, ...rest] = jobs;

  const released = live.data?.list ?? [];
  const today = released.filter((item) => dayName(item.at, data.now) === 'Today');
  const near = limits.data && !limits.data.byHand ? closest(limits.data) : null;
  const events = team.data?.events ?? [];
  const tiles = [
    { id: 'used', icon: 'trend', title: 'Most used today', detail: people?.features?.[0]?.name ?? 'Nothing to show yet', onPress: () => setSheet('used'), hidden: Boolean(apart) },
    { id: 'limits', icon: 'chart', title: 'Firebase limits', detail: near ? `Closest: ${near.name}, ${near.percent}%` : limits.data ? 'See each project’s usage' : 'Not answering', onPress: () => go('health', 'limits'), hidden: Boolean(apart) || !allowed.includes('health') },
    { id: 'live', icon: 'upload', title: today.length ? 'Went live today' : 'Last went live', badge: today.length ? String(today.length) : undefined, detail: today[0]?.title ?? (released[0] ? `${shortDay(released[0].at)}: ${released[0].title}` : 'Not answering'), onPress: () => setSheet('live') },
    { id: 'team', icon: 'social', title: 'Latest from the team', detail: events[0] ? `${events[0].who}: ${events[0].title}` : team.error ? 'Not answering' : 'Nothing this week', onPress: () => setSheet('team') },
    { id: 'worth', icon: 'star', title: 'Worth', detail: 'What each feature is worth, and what the app costs', onPress: () => go('worth'), hidden: !allowed.includes('worth') },
    { id: 'app', icon: 'learn', title: 'Open GrAte Apex', detail: 'See it as learners do', onPress: () => openSite('https://grateapex.vercel.app') },
  ];
  const close = () => setSheet(null);
  const known = people?.features;

  return (
    <Page above={fullDay(data.now)} title={greeting(data.now)}>
      {!data.up.up ? <Hero kind="Needs you now" title="The app isn’t answering" detail="Open it yourself to check." icon="warning" tone="bad" button="Open GrAte Apex" onPress={() => openSite('https://grateapex.vercel.app')} />
        : first ? <Hero kind={`The app is up. ${HOW_MANY[jobs.length - 1] ?? `${jobs.length} things need`} you`} title={first.title} detail={first.detail} icon={first.icon} tone={first.tone} button={open(first) ? first.button : null} onPress={open(first)} />
          : <Hero kind={blind ? 'The app is up' : 'All clear'} title={blind ? 'The rest isn’t all answering' : 'The app is up'} detail={blind ? 'What it can’t see is marked below.' : 'Nothing needs you right now.'} icon="check" tone={blind ? undefined : 'good'} />}
      <Pair>
      {(data.up.up ? rest : jobs).length ? <Rows>{(data.up.up ? rest : jobs).map((job) => <Row key={job.id} icon={job.icon} title={job.title} note={job.detail} onPress={open(job)} />)}</Rows> : null}
      {apart ? <Group title="Google isn’t connected" note="Learners, features, limits and the Inbox show here once it is."><P>{limits.error}</P></Group> : (
        <Group title="Learners today" right={people ? <Pill label="Real activity" tone="success" /> : null}>
          {people ? <>
            <Stats items={[
              { icon: 'social', value: people.people ? number(people.people) : 'Under 5', label: 'so far today' },
              people.asked ? { icon: 'clock', value: people.now ? number(people.now) : 'Under 5', label: 'last 30 minutes' } : null,
              people.weekAgo ? { icon: 'calendar', value: number(people.weekAgo), label: `all of last ${weekday(data.now - 7 * 86_400_000)}` } : null]} />
            {people.hours.length ? <HourChart hours={people.hours} /> : null}
            <Small>Google can be several hours behind.</Small>
          </> : <P tone="textSecondary">{use.error}</P>}
        </Group>)}
      </Pair>
      {waiting.error && waiting.error !== limits.error ? <Small>{`Inbox: ${waiting.error}`}</Small> : null}

      <SectionHeader title="Look closer" style={{ marginTop: 6, marginBottom: -4 }} />
      <TileGrid tiles={tiles} columns={3} />

      <Sheet visible={sheet === 'used'} onClose={close} title="Most used today" subtitle={people?.people ? `Out of ${number(people.people)} learners` : undefined}>
        {!people ? <P>{use.error}</P> : known === null ? <P>{needs('feature')}</P> : known.length ? <Bars>{known.map((item) => <BarRow key={item.id} icon={featureIcon(item.id)} name={item.name} words={count(item.learners, 'learner')} value={item.learners} max={Math.max(people.people ?? 0, known[0].learners)} onPress={allowed.includes('usage') ? () => { close(); setTimeout(() => go(`usage/${item.id}`), 450); } : undefined} />)}</Bars> : <P>No feature has 5 learners yet today.</P>}
      </Sheet>
      <Sheet visible={sheet === 'live'} onClose={close} title={today.length ? 'Went live today' : 'Last went live'}>
        {live.error ? <P>{live.error}</P> : released.length ? <Rows>{(today.length ? today : released.slice(0, 1)).map((item) => <Row key={item.at} title={item.title} note={item.who} meta={today.length ? clock(item.at) : shortDay(item.at)} />)}</Rows> : <P>GitHub has no finished release yet.</P>}
      </Sheet>
      <Sheet visible={sheet === 'team'} onClose={close} title="Latest from the team">
        {team.error ? <P>{team.error}</P> : events.length ? <Rows>{events.map((event) => <Row key={`${event.at}${event.title}`} title={event.title} note={`${event.who}, ${dayName(event.at, data.now).toLowerCase()} at ${clock(event.at)}`} />)}</Rows> : <P>Nothing in the last 7 days.</P>}
      </Sheet>
    </Page>
  );
}
