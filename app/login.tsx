import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { KeyboardAvoidingView, Platform, Pressable, Text, View, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { z } from 'zod';
import { ApiError, login } from '../src/api';
import { Button, Card, ErrorNotice, Field, Notice } from '../src/components/UI';
import { loginSchema } from '../src/validation';
import { theme } from '../src/theme';

type LoginValues = z.infer<typeof loginSchema>;

export default function LoginScreen() {
  const router = useRouter();
  const [serverError, setServerError] = useState<unknown>(null);
  const [submitting, setSubmitting] = useState(false);
  const { control, handleSubmit, formState: { errors } } = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  });

  async function onSubmit(values: LoginValues) {
    setSubmitting(true);
    setServerError(null);
    try {
      await login(values.email.trim(), values.password);
      router.replace('/(app)');
    } catch (error) {
      setServerError(error);
    } finally {
      setSubmitting(false);
    }
  }

  const configMissing = serverError instanceof ApiError && serverError.code === 'api_not_configured';

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar style="light" />
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.keyboard}>
        <View style={styles.hero}>
          <View style={styles.logo}><Text style={styles.logoText}>H</Text></View>
          <Text style={styles.eyebrow}>HOSPITAL OPERATIONS</Text>
          <Text style={styles.title}>Hospital Shop</Text>
          <Text style={styles.description}>A clear view of your shop, stock and day-to-day operations.</Text>
        </View>
        <Card style={styles.card}>
          <Text style={styles.cardTitle}>Welcome back</Text>
          <Text style={styles.cardDescription}>Sign in with your staff account to continue.</Text>
          {serverError ? <ErrorNotice error={serverError} /> : null}
          {configMissing ? (
            <Notice variant="warning">
              <Text style={styles.noticeText}>
                The API address could not be determined. Start Expo with --lan on the same Wi-Fi as your
                computer, or set EXPO_PUBLIC_API_URL. For Android emulators, use http://10.0.2.2:8000.
              </Text>
            </Notice>
          ) : null}
          <Controller
            control={control}
            name="email"
            render={({ field }) => (
              <Field
                label="Email address"
                placeholder="name@hospital.org"
                value={field.value}
                onChangeText={field.onChange}
                onBlur={field.onBlur}
                autoCapitalize="none"
                autoComplete="email"
                keyboardType="email-address"
                error={errors.email?.message}
              />
            )}
          />
          <Controller
            control={control}
            name="password"
            render={({ field }) => (
              <Field
                label="Password"
                placeholder="Enter your password"
                value={field.value}
                onChangeText={field.onChange}
                onBlur={field.onBlur}
                secureTextEntry
                autoComplete="current-password"
                error={errors.password?.message}
              />
            )}
          />
          <Button title="Sign in" onPress={handleSubmit(onSubmit)} loading={submitting} style={styles.submit} />
          <Pressable accessibilityRole="link" onPress={() => router.push('/forgot-password')} style={styles.forgotLink}>
            <Text style={styles.forgotText}>Forgot your password?</Text>
          </Pressable>
          <Text style={styles.privacy}>
            Staff access only. Your sign-in is protected by secure session or device token authentication.
          </Text>
        </Card>
        <Text style={styles.footer}>Non-clinical administration • Inventory • Point of sale</Text>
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
  title: { color: '#FFFFFF', fontSize: 30, fontWeight: '800', letterSpacing: -0.5 },
  description: { color: '#D5E4DD', fontSize: 14, lineHeight: 21, textAlign: 'center', marginTop: 8, maxWidth: 340 },
  card: { width: '100%', maxWidth: 430, gap: 3, padding: 26 },
  cardTitle: { color: theme.color.ink, fontSize: 21, fontWeight: '800', marginBottom: 4 },
  cardDescription: { color: theme.color.muted, fontSize: 13, lineHeight: 19, marginBottom: 18 },
  noticeText: { color: theme.color.warning, fontSize: 12, lineHeight: 19 },
  submit: { marginTop: 3 },
  forgotLink: { alignSelf: 'flex-end', paddingVertical: 10, paddingHorizontal: 2 },
  forgotText: { color: theme.color.primary, fontSize: 12, fontWeight: '700' },
  privacy: { color: '#72837B', fontSize: 11, lineHeight: 17, textAlign: 'center', marginTop: 12 },
  footer: { color: '#AFC7BB', fontSize: 11, textAlign: 'center' },
});
