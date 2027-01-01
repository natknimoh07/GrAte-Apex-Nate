// A labelled box to type in, as on GrAte Apex's sign-in page (src/app/login.tsx there).
import { StyleSheet, View } from 'react-native';

import { Icon } from '@/components/ui/icon';
import { Text, TextInput } from '@/components/ui/text';
import { webStyle } from '@/components/ui/web';
import { useTheme, useThemedStyles } from '@/hooks/use-theme';

export function Field({ label, icon, children, ...input }) {
  const styles = useThemedStyles(createStyles);
  const colors = useTheme();
  return (
    <View style={{ gap: 6 }}>
      <Text style={styles.label}>{label}</Text>
      <View style={styles.shell}>
        {icon ? <Icon name={icon} size={18} color={colors.textTertiary} /> : null}
        <TextInput {...input} accessibilityLabel={label} placeholderTextColor={colors.textTertiary} style={styles.input} />
        {children}
      </View>
    </View>
  );
}
const createStyles = (colors) => StyleSheet.create({
  label: { fontSize: 14, fontWeight: '600', color: colors.text },
  shell: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 50, paddingLeft: 14, paddingRight: 6, borderRadius: 12, borderWidth: 1, borderColor: colors.borderStrong, backgroundColor: colors.surface },
  input: { flex: 1, minWidth: 0, minHeight: 46, fontSize: 16, color: colors.text, ...webStyle({ outlineStyle: 'none' }) },
});
