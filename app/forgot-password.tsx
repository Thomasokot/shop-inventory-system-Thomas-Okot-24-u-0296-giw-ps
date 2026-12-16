import { useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { request } from '../src/api';
import { Button, Card, ErrorNotice, Field, Notice } from '../src/components/UI';
import { theme } from '../src/theme';

export default function ForgotPasswordScreen() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [error, setError] = useState<unknown>(null);
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function submit() {
    setSubmitting(true);
    setError(null);
    setMessage('');
    try {
      const result = await request<{ message: string }>('/auth/password-reset/request', {
        method: 'POST',
        body: { email: email.trim() },
        authenticated: false,
      });
      setMessage(result.message);
    } catch (reason) {
      setError(reason);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar style="light" />
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.keyboard}>
        <View style={styles.hero}>
          <View style={styles.logo}><Text style={styles.logoText}>H</Text></View>
          <Text style={styles.eyebrow}>ACCOUNT RECOVERY</Text>
          <Text style={styles.title}>Forgot your password?</Text>
          <Text style={styles.description}>We’ll email a one-time reset link to your staff account.</Text>
        </View>
        <Card style={styles.card}>
          <Text style={styles.cardTitle}>Recover your account</Text>
          <Text style={styles.cardDescription}>Enter the email address registered to your staff account.</Text>
          {error ? <ErrorNotice error={error} /> : null}
          {message ? (
            <Notice variant="success">
              <Text style={styles.successText}>{message}</Text>
              <Text style={styles.successText}>Open the link from your email in a browser, set a new password, then sign in here.</Text>
            </Notice>
          ) : null}
          <Field
            label="Staff email address"
            placeholder="name@hospital.org"
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            autoComplete="email"
            keyboardType="email-address"
            editable={!submitting}
          />
          <Button title="Send reset link" onPress={() => void submit()} loading={submitting} style={styles.submit} />
          <Button title="Back to sign in" onPress={() => router.replace('/login')} variant="quiet" />
        </Card>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: theme.color.primaryDark },
  keyboard: { flex: 1, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 20, paddingVertical: 28, gap: 20 },
  hero: { width: '100%', maxWidth: 430, alignItems: 'center', marginBottom: 4 },
  logo: { width: 56, height: 56, borderRadius: 19, backgroundColor: theme.color.accent, alignItems: 'center', justifyContent: 'center', marginBottom: 18 },
  logoText: { color: theme.color.primaryDark, fontSize: 24, fontWeight: '900' },
  eyebrow: { color: '#B9D2C7', fontSize: 10, fontWeight: '800', letterSpacing: 2, marginBottom: 8 },
  title: { color: '#FFFFFF', fontSize: 26, fontWeight: '800', textAlign: 'center', letterSpacing: -0.5 },
  description: { color: '#D5E4DD', fontSize: 14, lineHeight: 21, textAlign: 'center', marginTop: 8, maxWidth: 340 },
  card: { width: '100%', maxWidth: 430, gap: 3, padding: 26 },
  cardTitle: { color: theme.color.ink, fontSize: 21, fontWeight: '800', marginBottom: 4 },
  cardDescription: { color: theme.color.muted, fontSize: 13, lineHeight: 19, marginBottom: 18 },
  successText: { color: '#33754A', fontSize: 12, lineHeight: 19 },
  submit: { marginTop: 8 },
});
