// GrAte Apex Nate: the page itself. Everything it shows comes from api/, which checks the sign-in.
import { initializeApp } from 'firebase/app';
import { browserLocalPersistence, browserPopupRedirectResolver, GoogleAuthProvider, initializeAuth, onAuthStateChanged, signInWithEmailAndPassword, signInWithPopup, signOut } from 'firebase/auth';

import { h, mark } from './dom.js';
import { teamView } from './team-view.js';

// The main app's public Firebase settings (not secrets: every visitor's browser gets them).
const auth = initializeAuth(initializeApp({ apiKey: 'AIzaSyCy4HizcdGEYEMC45mbrq4S4U2znUM9k6I', authDomain: 'grate-apex.firebaseapp.com', projectId: 'grate-apex' }), { persistence: browserLocalPersistence, popupRedirectResolver: browserPopupRedirectResolver });

const app = document.getElementById('app');
const draw = (...nodes) => app.replaceChildren(...nodes);

const PAGES = {
  today: { name: 'Today', icon: 'M3 12h4l3-8 4 16 3-8h4', soon: 'What needs you now, how many learners are studying, and what went live. It comes once Health and Usage are built.' },
  usage: { name: 'Usage', icon: 'M5 20v-7M12 20V4M19 20v-11', soon: 'Which features learners open and where quizzes lose them. The main app started counting on 30 December 2026.' },
  team: { name: 'Team', icon: 'M6 7.5v9M6 12h9.5M8.500 5a2.500 2.500 0 1 1-5 0 2.500 2.500 0 0 1 5 0M8.500 19a2.500 2.500 0 1 1-5 0 2.500 2.500 0 0 1 5 0M20.500 12a2.500 2.500 0 1 1-5 0 2.500 2.500 0 0 1 5 0' },
  health: { name: 'Health', icon: 'M4 18a9 9 0 1 1 16 0M12 14l4-5', soon: 'How much of each Firebase project’s free allowance is left, and crashes after each release. This is the next stage.' },
  inbox: { name: 'Inbox', icon: 'M4 13l3-8h10l3 8v6H4zM4 13h5l1.500 3h3l1.500-3h5', soon: 'Crashes and reported questions in one list, and who is fixing each. This is the next stage.' },
};

class Problem extends Error { constructor(status, data) { super(data?.error || 'Something went wrong. Try again.'); this.status = status; this.data = data; } }
async function ask(path) {
  const token = await auth.currentUser?.getIdToken();
  let response;
  try { response = await fetch(`/api/${path}`, { headers: { authorization: `Bearer ${token}` } }); } catch { throw new Problem(0, { error: 'You seem to be offline. Check your connection.' }); }
  const data = await response.json().catch(() => null);
  if (!response.ok || !data) throw new Problem(response.status, data);
  return data;
}

// ── Sign in ─────────────────────────────────────────────────────────────────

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

const SIGN_IN_PROBLEMS = {
  'auth/unauthorized-domain': 'Google sign-in isn’t allowed on this address yet. In Firebase, open Authentication, Settings, Authorized domains, and add this address. If your account has a password, use that for now.',
  'auth/popup-blocked': 'Your browser blocked the Google window. Allow pop-ups for this page and try again.',
  'auth/too-many-requests': 'Too many tries. Wait a few minutes.',
  'auth/network-request-failed': 'You seem to be offline. Check your connection.',
};

function signInView() {
  const problem = h('p', { class: 'problem', role: 'alert' });
  const buttons = [];
  const attempt = async (work) => {
    problem.textContent = '';
    buttons.forEach((button) => { button.disabled = true; });
    try { await work(); } catch (error) {
      if (!['auth/popup-closed-by-user', 'auth/cancelled-popup-request'].includes(error?.code)) problem.textContent = SIGN_IN_PROBLEMS[error?.code] ?? 'Those sign-in details didn’t work.';
      buttons.forEach((button) => { button.disabled = false; });
    }
  };
  const who = h('input', { name: 'username', autocomplete: 'username', autocapitalize: 'none', required: true });
  const password = h('input', { name: 'password', type: 'password', autocomplete: 'current-password', required: true });
  const google = h('button', { class: 'btn main', type: 'button', onclick: () => attempt(() => signInWithPopup(auth, new GoogleAuthProvider())) }, 'Continue with Google');
  const submit = h('button', { class: 'btn', type: 'submit' }, 'Sign in');
  buttons.push(google, submit);
  draw(h('div', { class: 'sign' },
    h('img', { src: '/icons/nate-icon-192.png', alt: '' }),
    h('div', { class: 'head' }, h('h1', {}, 'GrAte Apex Nate'), h('p', { class: 'muted' }, 'Sign in with your GrAte Apex account.')),
    google,
    h('form', { onsubmit: (event) => { event.preventDefault(); void attempt(async () => signInWithEmailAndPassword(auth, await emailFor(who.value), password.value)); } },
      h('label', {}, 'Email or username', who), h('label', {}, 'Password', password), submit),
    problem));
}

function refusedView(error) {
  const first = error.data?.ownerSet === false;
  draw(h('div', { class: 'sign' },
    h('img', { src: '/icons/nate-icon-192.png', alt: '' }),
    h('div', { class: 'head' }, h('h1', {}, first ? 'One step left' : 'Private'),
      h('p', { class: 'muted' }, first ? 'If you are the owner, copy this account id into Vercel as OWNER_UID, then redeploy.' : 'This account can’t open GrAte Apex Nate.')),
    error.data?.accountId ? h('code', {}, error.data.accountId) : null,
    h('button', { class: 'btn', type: 'button', onclick: () => signOut(auth) }, 'Use another account')));
}

// ── Pages ───────────────────────────────────────────────────────────────────

let allowed = [];
let turn = 0;

const pageNow = () => { const page = location.hash.slice(1); return allowed.includes(page) && PAGES[page] ? page : allowed.includes('team') ? 'team' : allowed.find((name) => PAGES[name]); };

function shell(page, content) {
  const out = () => signOut(auth);
  draw(h('div', { class: 'shell' },
    h('nav', { 'aria-label': 'Pages' },
      h('div', { class: 'brand' }, h('img', { class: 'tile', src: '/icons/nate-icon-192.png', alt: '' }), h('span', {}, 'GrAte Apex', h('br'), 'Nate')),
      Object.entries(PAGES).filter(([id]) => allowed.includes(id)).map(([id, item]) => h('a', { href: `#${id}`, 'aria-current': id === page ? 'page' : null }, mark(item.icon), item.name)),
      h('div', { class: 'nav-foot' }, h('button', { class: 'btn quiet', type: 'button', onclick: out }, 'Sign out'))),
    h('main', {},
      h('div', { class: 'top' }, h('img', { class: 'tile', src: '/icons/nate-icon-192.png', alt: '' }), h('h1', {}, PAGES[page].name), h('button', { class: 'btn quiet signout', type: 'button', onclick: out }, 'Sign out')),
      content)));
}

async function open() {
  const mine = ++turn;
  const page = pageNow();
  if (!page) return;
  document.title = `${PAGES[page].name} · GrAte Apex Nate`;
  if (page !== 'team') { shell(page, h('div', { class: 'card' }, h('h2', {}, 'Not built yet'), h('p', { class: 'muted' }, PAGES[page].soon))); return; }
  shell(page, h('p', { class: 'muted' }, 'Reading GitHub…'));
  try {
    const data = await ask('team');
    if (mine === turn) shell(page, teamView(data));
  } catch (error) {
    if (mine !== turn) return;
    if (error.status === 401) { await signOut(auth); return; }
    if (error.status === 403) { refusedView(error); return; }
    shell(page, h('div', { class: 'card' }, h('p', { class: 'problem', role: 'alert' }, error.message), h('div', {}, h('button', { class: 'btn', type: 'button', onclick: () => void open() }, 'Try again'))));
  }
}

window.addEventListener('hashchange', () => { if (allowed.length) void open(); });

async function enter() {
  try {
    allowed = (await ask('me')).pages;
    await open();
  } catch (error) {
    if (error.status === 403) refusedView(error);
    else if (error.status === 401) await signOut(auth);
    else draw(h('div', { class: 'sign' }, h('p', { class: 'problem', role: 'alert' }, error.message), h('button', { class: 'btn', type: 'button', onclick: () => void enter() }, 'Try again')));
  }
}

onAuthStateChanged(auth, (user) => {
  allowed = [];
  turn += 1;
  if (user) void enter();
  else signInView();
});
