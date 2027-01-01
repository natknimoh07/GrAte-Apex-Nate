// Signing in, with a GrAte Apex account. Drawn like the main app's own sign-in page.
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { LogoMark } from '@/components/logo-mark';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { Interactive } from '@/components/ui/interactive';
import { Pill } from '@/components/ui/pill';
import { Text } from '@/components/ui/text';
import { Type } from '@/constants/theme';
import { useTheme, useThemedStyles } from '@/hooks/use-theme';

import { Field } from './field.jsx';
import { Problem } from './pieces.jsx';
import { LightDarkButton, PageLight } from './theme.jsx';

const PROBLEMS = {
  'auth/unauthorized-domain': 'Google sign-in isn’t allowed on this address yet. In Firebase, open Authentication, Settings, Authorized domains, and add this address. If your account has a password, use that for now.',
  'auth/popup-blocked': 'Your browser blocked the Google window. Allow pop-ups for this page and try again.',
  'auth/too-many-requests': 'Too many tries. Wait a few minutes.',
  'auth/network-request-failed': 'You seem to be offline. Check your connection.',
};

/** The middle of an empty page: the logo, a title, and what to do. */
export function Front({ title, note, children }) {
  const styles = useThemedStyles(createStyles);
  return (
    <View style={{ flex: 1 }}>
      <PageLight />
      <View style={styles.corner}><LightDarkButton /></View>
      <ScrollView contentContainerStyle={styles.middle} keyboardShouldPersistTaps="handled">
        <View role="main" style={styles.column}>
          <View style={styles.brand}><LogoMark height={42} plain /><Pill label="Nate" tone="gold" style={{ alignSelf: 'center' }} /></View>
          <View><Text style={styles.title} accessibilityRole="header">{title}</Text>{note ? <Text style={styles.note}>{note}</Text> : null}</View>
          {children}
        </View>
      </ScrollView>
    </View>
  );
}

export function SignIn({ withGoogle, withPassword }) {
  const styles = useThemedStyles(createStyles);
  const colors = useTheme();
  const [who, setWho] = useState('');
  const [password, setPassword] = useState('');
  const [shown, setShown] = useState(false);
  const [busy, setBusy] = useState(null);
  const [problem, setProblem] = useState(null);
  const attempt = async (name, work) => {
    setProblem(null);
    setBusy(name);
    try { await work(); } catch (error) {
      if (!['auth/popup-closed-by-user', 'auth/cancelled-popup-request'].includes(error?.code)) setProblem(PROBLEMS[error?.code] ?? 'Those sign-in details didn’t work.');
      setBusy(null);
    }
  };
  const submit = () => (who.trim() && password ? void attempt('password', () => withPassword(who, password)) : setProblem('Type your username or email, and your password.'));
  return (
    <Front title="GrAte Apex Nate" note="Sign in with your GrAte Apex account.">
      <Interactive disabled={Boolean(busy)} onPress={() => void attempt('google', withGoogle)} accessibilityLabel="Continue with Google" style={({ pressed }) => [styles.google, pressed && { transform: [{ scale: 0.98 }] }]}>
        <Svg width={18} height={18} viewBox="0 0 48 48" aria-hidden>
          <Path fill="#FFC107" d="M43.6 20.1H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 8 3l5.7-5.700C34 6.1 29.3 4 24 4 13 4 4 13 4 24s9 20 20 20 20-9 20-20c0-1.3-.1-2.7-.4-3.900z" />
          <Path fill="#FF3D00" d="m6.3 14.7 6.6 4.800C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 8 3l5.7-5.700C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.700z" />
          <Path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.200l-6.2-5.200C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.900l-6.5 5C9.5 39.6 16.2 44 24 44z" />
          <Path fill="#1976D2" d="M43.6 20.100H42V20H24v8h11.300c-.8 2.2-2.2 4.2-4.1 5.600l6.2 5.200C37 39.2 44 34 44 24c0-1.3-.1-2.7-.4-3.900z" />
        </Svg>
        <Text style={styles.googleText}>{busy === 'google' ? 'Opening Google…' : 'Continue with Google'}</Text>
      </Interactive>
      <View style={styles.or} aria-hidden><View style={styles.line} /><Text style={styles.orText}>or</Text><View style={styles.line} /></View>
      <Field label="Username or email" icon="profile" value={who} onChangeText={setWho} autoCapitalize="none" autoCorrect={false} autoComplete="username" placeholder="Username or email" />
      <Field label="Password" icon="key" value={password} onChangeText={setPassword} secureTextEntry={!shown} autoCapitalize="none" autoCorrect={false} autoComplete="current-password" placeholder="Password" onSubmitEditing={submit}>
        <Interactive onPress={() => setShown(!shown)} accessibilityLabel={shown ? 'Hide password' : 'Show password'} style={styles.reveal}><Icon name={shown ? 'eyeOff' : 'eye'} size={18} color={colors.textSecondary} /></Interactive>
      </Field>
      <Problem>{problem}</Problem>
      <Button label="Sign in" size="lg" fullWidth loading={busy === 'password'} disabled={busy === 'google'} onPress={submit} />
    </Front>
  );
}

const createStyles = (colors) => StyleSheet.create({
  corner: { position: 'absolute', top: 12, right: 12, zIndex: 2 },
  middle: { flexGrow: 1, justifyContent: 'center', alignItems: 'center', padding: 24 },
  column: { width: '100%', maxWidth: 400, gap: 16 },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  title: { ...Type.title1, fontSize: 28, lineHeight: 34, letterSpacing: -0.5, color: colors.text },
  note: { ...Type.body, color: colors.textSecondary, marginTop: 4 },
  // Google's own button: white in every theme.
  google: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, minHeight: 52, borderRadius: 10, borderWidth: 1, borderColor: '#DADCE0', backgroundColor: '#FFFFFF' },
  googleText: { fontSize: 15, fontWeight: '600', color: '#1F1F1F' },
  or: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  line: { flex: 1, height: 1, backgroundColor: colors.border },
  orText: { fontSize: 13, color: colors.textSecondary },
  reveal: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 10 },
});
