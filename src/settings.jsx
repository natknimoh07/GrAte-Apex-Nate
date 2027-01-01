// Settings: how Nate looks, and signing out.
import { View } from 'react-native';

import { Button } from '@/components/ui/button';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { chooseTheme, useThemeChoice } from '@/data/settings';

import { Fold, Group, P, Page, Row, Rows, Small } from './pieces.jsx';
import { MAIN_THEMES, MORE_THEMES, ThemeGrid } from './theme.jsx';
import { openSite } from './words.js';

export function Settings({ leave }) {
  const { family, id } = useThemeChoice();
  const more = MORE_THEMES.some((entry) => entry.family === family && entry.id === id);
  const quick = family === 'newer' && ['light', 'dark', 'system'].includes(id) ? id : 'other';
  return (
    <Page title="Settings">
      <Group title="Light or dark">
        <SegmentedControl label="Light or dark" value={quick} options={[{ value: 'light', label: 'Light' }, { value: 'dark', label: 'Dark' }, { value: 'system', label: 'Same as device' }, ...(quick === 'other' ? [{ value: 'other', label: 'Theme' }] : [])]} onChange={(next) => { if (next !== 'other') chooseTheme('newer', next); }} />
      </Group>
      <Group title="Themes" note="The same ones as in GrAte Apex, all open. Your choice is kept on this device."><ThemeGrid themes={MAIN_THEMES} /></Group>
      <Rows><Fold icon="sparkle" title="More themes" note="From the original app." meta={String(MORE_THEMES.length)} start={more}><ThemeGrid themes={MORE_THEMES} /></Fold></Rows>
      <Rows>
        <Row icon="learn" outside title="Open GrAte Apex" note="The app learners use." onPress={() => openSite('https://grateapex.vercel.app')} />
        <Fold icon="lock" title="What Nate can see" note="Totals only, never one learner."><P>Every page asks the server, and the server answers only you. Groups of fewer than 5 learners are never shown.</P><Small>Nate reads GrAte Apex’s data. It can change only its own notes: the Inbox’s owner and status, and the bills under Worth.</Small></Fold>
      </Rows>
      <View><Button label="Sign out" variant="secondary" onPress={leave} style={{ alignSelf: 'flex-start' }} /></View>
    </Page>
  );
}
