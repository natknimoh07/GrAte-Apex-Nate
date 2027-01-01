// GrAte Apex Nate: the page itself. Everything it shows comes from api/, which checks the sign-in.
import { initializeApp } from 'firebase/app';
import { browserLocalPersistence, browserPopupRedirectResolver, GoogleAuthProvider, initializeAuth, onAuthStateChanged, signInWithEmailAndPassword, signInWithPopup, signOut } from 'firebase/auth';
import { useCallback, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { View } from 'react-native';

import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/state-views';
import { UI_CSS } from '@/components/ui/ui-css';

import { Health } from './health.jsx';
import { Inbox } from './inbox.jsx';
import { Group, P, Page, Problem } from './pieces.jsx';
import { useHash } from './place.js';
import { Settings } from './settings.jsx';
import { PAGES, Shell } from './shell.jsx';
import { Front, SignIn } from './sign-in.jsx';
import { Team } from './team.jsx';
import { Today } from './today.jsx';
import { Feature, Usage } from './usage.jsx';
import { Worth } from './worth.jsx';

// GrAte Apex's few rules that React Native styles cannot say: the glass, and how things come in.
if ('adoptedStyleSheets' in document) { const rules = new CSSStyleSheet(); rules.replaceSync(UI_CSS); document.adoptedStyleSheets = [...document.adoptedStyleSheets, rules]; }

// The main app's public Firebase settings (not secrets: every visitor's browser gets them).
const auth = initializeAuth(initializeApp({ apiKey: 'AIzaSyCy4HizcdGEYEMC45mbrq4S4U2znUM9k6I', authDomain: 'grate-apex.firebaseapp.com', projectId: 'grate-apex' }), { persistence: browserLocalPersistence, popupRedirectResolver: browserPopupRedirectResolver });

const VIEWS = {
  today: ({ data, allowed }) => <Today data={data} allowed={allowed} />,
  usage: ({ data, allowed, feature }) => (feature ? <Feature data={data} /> : <Usage data={data} allowed={allowed} />),
  team: ({ data }) => <Team data={data} />,
  health: ({ data }) => <Health data={data} />,
  inbox: ({ data }) => <Inbox data={data} save={(body) => change('inbox', body)} />,
  worth: ({ data }) => <Worth data={data} save={(bills) => change('worth', { bills })} />,
};

class Trouble extends Error { constructor(status, data) { super(data?.error || 'Something went wrong. Try again.'); this.status = status; this.data = data; } }
async function ask(path, body) {
  const token = await auth.currentUser?.getIdToken();
  let response;
  try { response = await fetch(`/api/${path}`, { method: body ? 'POST' : 'GET', headers: { authorization: `Bearer ${token}`, ...(body ? { 'content-type': 'application/json' } : {}) }, body: body ? JSON.stringify(body) : undefined }); } catch { throw new Trouble(0, { error: 'You seem to be offline. Check your connection.' }); }
  const data = await response.json().catch(() => null);
  if (!response.ok || !data) throw new Trouble(response.status, data);
  return data;
}
/** Saves something, or throws what went wrong. */
async function change(path, body) {
  const { problem } = await ask(path, body);
  if (problem) throw new Trouble(400, { error: problem });
}

/** A username signs in with a hidden email, as in the main app (src/lib/login-identifier.ts there). */
async function emailFor(typed) {
  const text = typed.trim();
  if (text.includes('@')) return text;
  const name = text.toLowerCase();
  let login = name;
  if (/^[a-z0-9_]{3,20}$/.test(name)) {
    const entry = await fetch(`https://firestore.googleapis.com/v1/projects/grate-apex/databases/(default)/documents/usernames/${name}`).then((answer) => (answer.ok ? answer.json() : null)).catch(() => null);
    login = entry?.fields?.login?.stringValue || name;
  }
  return `${login}@grateapex.app`;
}

const leave = () => void signOut(auth);

function Refused({ error }) {
  const first = error.data?.ownerSet === false;
  return (
    <Front title={first ? 'One step left' : 'Private'} note={first ? 'If you are the owner, copy this account id into Vercel as OWNER_UID, then redeploy.' : 'This account can’t open GrAte Apex Nate.'}>
      {error.data?.accountId ? <Group><P selectable>{error.data.accountId}</P></Group> : null}
      <Button label="Use another account" variant="secondary" onPress={leave} />
    </Front>
  );
}

/** The shape of a page while its numbers are on the way. */
function Waiting({ title, back }) {
  return <Page title={title} back={back}><View role="status" aria-label="Reading" style={{ gap: 16 }}><Skeleton height={112} radius={16} /><Skeleton height={44} radius={12} /><Skeleton height={220} radius={16} /></View></Page>;
}

// The last answer for each page, so going back to one shows it at once while a new one is fetched.
const seen = new Map();
const FRESH = 60_000;

function OpenPage({ page, feature, allowed, refuse }) {
  const path = feature ? `${page}?feature=${feature}` : page;
  const [answer, setAnswer] = useState(() => ({ data: seen.get(path)?.data ?? null, error: null }));
  const read = useCallback(async () => {
    try {
      const data = await ask(path);
      seen.set(path, { at: Date.now(), data });
      setAnswer({ data, error: null });
    } catch (error) {
      if (error.status === 401) leave();
      else if (error.status === 403) refuse(error);
      // An older answer stays up: each page says when it was read.
      else setAnswer((now) => (now.data ? now : { data: null, error }));
    }
  }, [path, refuse]);
  useEffect(() => { if (!(Date.now() - seen.get(path)?.at < FRESH)) void read(); }, [path, read]);

  const name = feature ? '…' : PAGES[page].name;
  useEffect(() => { document.title = `${answer.data && feature ? answer.data.name : PAGES[page].name} · GrAte Apex Nate`; }, [answer.data, feature, page]);
  const back = feature ? 'usage' : null;
  if (answer.error) {
    const { setup } = answer.error.data ?? {};
    return <Page title={name} back={back}><Group title={setup ? 'Not connected yet' : undefined}>{setup ? <P>{answer.error.message}</P> : <Problem>{answer.error.message}</Problem>}<Button label="Try again" variant="secondary" onPress={() => { setAnswer({ data: null, error: null }); void read(); }} style={{ alignSelf: 'flex-start' }} /></Group></Page>;
  }
  if (!answer.data) return <Waiting title={name} back={back} />;
  const View_ = VIEWS[page];
  return <View_ key={path} data={answer.data} allowed={allowed} feature={feature} />;
}

const START = ['today', 'team'];
function Inside({ me, refuse }) {
  const [asked, part] = useHash().split('/');
  const allowed = me.pages;
  const page = asked === 'settings' || (allowed.includes(asked) && PAGES[asked]) ? asked : START.find((name) => allowed.includes(name)) ?? allowed.find((name) => PAGES[name]);
  const feature = page === 'usage' && /^[A-Za-z]{2,30}$/.test(part ?? '') ? part : null;
  useEffect(() => { if (page === 'settings') document.title = 'Settings · GrAte Apex Nate'; }, [page]);
  return <Shell page={page} allowed={allowed} owner={me.owner}>{page === 'settings' ? <Settings leave={leave} /> : page ? <OpenPage key={`${page}/${feature}`} page={page} feature={feature} allowed={allowed} refuse={refuse} /> : null}</Shell>;
}

function App() {
  const [user, setUser] = useState(undefined);
  const [me, setMe] = useState(null);
  const [error, setError] = useState(null);
  const enter = useCallback(async () => {
    setError(null);
    try { setMe(await ask('me')); } catch (trouble) { if (trouble.status === 401) leave(); else setError(trouble); }
  }, []);
  useEffect(() => onAuthStateChanged(auth, (now) => { seen.clear(); setMe(null); setError(null); setUser(now); if (now) void enter(); }), [enter]);
  if (user === undefined || (user && !me && !error)) return <Front title="Opening…" />;
  if (!user) return <SignIn withGoogle={() => signInWithPopup(auth, new GoogleAuthProvider())} withPassword={async (who, password) => signInWithEmailAndPassword(auth, await emailFor(who), password)} />;
  if (error?.status === 403) return <Refused error={error} />;
  if (error) return <Front title="Something went wrong"><Problem>{error.message}</Problem><Button label="Try again" onPress={() => void enter()} /></Front>;
  return <Inside me={me} refuse={setError} />;
}

createRoot(document.getElementById('app')).render(<App />);
