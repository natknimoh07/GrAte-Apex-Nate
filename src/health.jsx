// The Health page: is the app up, is anything about to run out, and did an update break something.
import { View } from 'react-native';

import { Button } from '@/components/ui/button';
import { Pill } from '@/components/ui/pill';
import { ProgressBar } from '@/components/ui/progress-bar';
import { Text } from '@/components/ui/text';
import { useTheme } from '@/hooks/use-theme';

import { BarRow, FirstFew, Fold, Group, Hero, P, Page, Parts, ReadAt, Row, Rows, Small } from './pieces.jsx';
import { clock, count, number, onDay, openSite } from './words.js';

const ROLLBACK = 'https://vercel.com/grateapex/the-grate-apex-hub-1/deployments';
export const paceWords = (item, reset) => (item.percent >= 100 ? `It is used up. It starts again at ${clock(reset)}.` : item.runsOutAt ? `At this pace it runs out around ${clock(item.runsOutAt)}. It starts again at ${clock(reset)}.` : `It starts again at ${clock(reset)}.`);
const worst = (project) => (project.error ? null : project.reads.percent >= project.writes.percent ? { kind: 'reads', ...project.reads } : { kind: 'writes', ...project.writes });
/** The project closest to its limit. */
export const closest = (data) => data.projects.filter((project) => !project.error).map((project) => ({ name: project.name, ...worst(project) })).sort((a, b) => b.percent - a.percent)[0];

function Meter({ percent }) {
  const colors = useTheme();
  const high = percent >= 80;
  return <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}><View style={{ width: 56 }}><ProgressBar value={percent / 100} height={6} color={high ? colors.warning : undefined} /></View><Text style={{ width: 40, textAlign: 'right', fontSize: 13, fontWeight: '600', color: high ? colors.warningText : colors.textSecondary }}>{`${percent}%`}</Text></View>;
}

function Limits({ limits }) {
  const colors = useTheme();
  if (!limits.data) return <Group title="Not connected yet"><P>{limits.error}</P></Group>;
  const data = limits.data;
  if (data.byHand) return (
    <>
      <Group title="Firebase limits today" right={<Pill label="Free plan" />}>
        <P>Google lets other apps read these only when a project has billing on. Tap a project to see its usage in Firebase.</P>
        <Small>{`Free each day for each project: 50,000 reads and 20,000 writes. All start again at ${clock(data.reset)}.`}</Small>
      </Group>
      <Rows>{data.projects.map((project) => <Row key={project.name} outside title={project.name} note={project.job} onPress={() => openSite(project.url)} />)}</Rows>
    </>
  );
  const meter = (name, item, limit) => <View style={{ gap: 6 }}><BarRow name={name} words={`${number(item.used)} of ${number(limit)}`} value={Math.min(100, item.percent)} color={item.percent >= 80 ? colors.warning : undefined} />{item.runsOutAt ? <Small tone="warningText">{paceWords(item, data.reset)}</Small> : null}</View>;
  const sorted = [...data.projects].sort((a, b) => (worst(b)?.percent ?? -1) - (worst(a)?.percent ?? -1));
  return (
    <>
      <Small>{`How much of each project’s free limit is used. Tap one for reads and writes. All start again at ${clock(data.reset)}.`}</Small>
      <Rows>{sorted.map((project) => { const top = worst(project); return <Fold key={project.name} title={project.name} note={project.job} meta={top ? <Meter percent={top.percent} /> : '–'}>{top ? <>{meter('Reads', project.reads, data.limits.reads)}{meter('Writes', project.writes, data.limits.writes)}</> : <P>{project.error}</P>}</Fold>; })}</Rows>
      <ReadAt at={data.updatedAt} from="Google Cloud" stale={data.stale} />
    </>
  );
}

function GoBack({ now, before }) {
  return (
    <Rows><Fold icon="reinforce" title="Go back to the version before" note="If the newest update broke something.">
      <P>{`This swaps “${now.title}” for “${before.title}” from ${clock(before.at)} ${onDay(before.at, now.at)}.`}</P>
      <P>•  Learners’ data stays as it is.</P>
      <P>•  After it, new pushes won’t go live until you undo it in Vercel.</P>
      <Small>{`Vercel does the swap. On the page that opens, find ${before.sha}, open its menu and pick Instant Rollback.`}</Small>
      <Button label={`Open Vercel to go back to ${before.sha}`} variant="danger" onPress={() => openSite(ROLLBACK)} style={{ alignSelf: 'flex-start' }} />
    </Fold></Rows>
  );
}

function Updates({ live }) {
  if (!live.data) return <Group title="Updates"><P>{live.error}</P></Group>;
  return (
    <>
      <Small>{live.crashError ? `Crash counts: ${live.crashError}` : 'Crashes counted on each version, however long it was live.'}</Small>
      <FirstFew few={4} items={live.data.map((release, at) => (
        <Row key={release.sha} title={release.title} note={`${at === 0 ? 'Live now. ' : ''}${release.who}, ${clock(release.at)} ${onDay(release.at, Date.now())}`}
          meta={live.counted ? <View style={{ alignItems: 'flex-end', gap: 4 }}><Pill label={release.crashes ? count(release.crashes, 'crash', 'crashes') : 'No crashes'} tone={release.crashes ? 'error' : 'success'} />{release.begun ? <Small tone="error">{count(release.begun, 'new error')}</Small> : null}</View> : null} />))} />
      {live.data.length > 1 ? <GoBack now={live.data[0]} before={live.data[1]} /> : null}
    </>
  );
}

export function Health({ data }) {
  const { up, limits } = data;
  const high = limits.data && !limits.data.byHand ? limits.data.projects.filter((project) => (worst(project)?.percent ?? 0) >= 80) : [];
  const answered = `It answered in ${(up.ms / 1000).toFixed(1)} seconds at ${clock(up.at)}.`;
  return (
    <Page title="Health" note="Is the app up, and will anything run out?">
      {!up.up ? <Hero kind="Needs you now" title="The app isn’t answering" detail={`Tried at ${clock(up.at)}. Open it yourself to check.`} icon="warning" tone="bad" button="Open GrAte Apex" onPress={() => openSite('https://grateapex.vercel.app')} />
        : high.length ? <Hero kind="The app is up" title={high.length === 1 ? `${high[0].name} is close to its limit` : `${high.length} projects are close to their limits`} detail={answered} icon="warning" tone="warn" />
          : <Hero kind="Right now" title={limits.data && !limits.data.byHand ? 'The app is up, with room to spare' : 'The app is up'} detail={answered} icon="check" tone="good" />}
      <Parts page="health" list={[['limits', 'Limits', () => <Limits limits={limits} />], ['releases', 'Updates', () => <Updates live={data.releases} />]]} />
    </Page>
  );
}
