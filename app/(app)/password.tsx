import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { Text, View, StyleSheet } from 'react-native';
import { z } from 'zod';
import { ApiError, request, saveMobileToken } from '../../src/api';
import { Button, Card, ErrorNotice, Field, Heading, Notice, Page, SectionTitle } from '../../src/components/UI';
import { theme } from '../../src/theme';

const passwordSchema = z.object({
  currentPassword: z.string().min(1, 'Enter your current password.'),
  newPassword: z.string().min(12, 'Use at least 12 characters.').max(200, 'Password is too long.'),
  confirmPassword: z.string().min(1, 'Confirm the new password.'),
}).refine((values) => values.newPassword === values.confirmPassword, {
  message: 'The new passwords do not match.',
  path: ['confirmPassword'],
});
type PasswordValues = z.infer<typeof passwordSchema>;

export default function PasswordScreen() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [success, setSuccess] = useState('');
  const { control, handleSubmit, reset, formState: { errors } } = useForm<PasswordValues>({
    resolver: zodResolver(passwordSchema),
    defaultValues: { currentPassword: '', newPassword: '', confirmPassword: '' },
  });

  async function save(values: PasswordValues) {
    setBusy(true);
    setError(null);
    setSuccess('');
    try {
      const result = await request<{ message: string; token?: string | null }>('/auth/change-password', {
        method: 'POST',
        body: { currentPassword: values.currentPassword, newPassword: values.newPassword },
      });
      if (result.token) {
        await saveMobileToken(result.token);
        setSuccess('Your password has been changed. Other device tokens have been revoked.');
      } else {
        setSuccess('Your password has been changed. Sign in again because other sessions have been revoked.');
        reset({ currentPassword: '', newPassword: '', confirmPassword: '' });
        router.replace('/login');
        return;
      }
      reset({ currentPassword: '', newPassword: '', confirmPassword: '' });
    } catch (reason) {
      setError(reason);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Page>
      <Heading eyebrow="Account security" title="Change password" description="Update your staff password and revoke sessions from other devices." />
      {success ? <Notice variant="success">{success}</Notice> : null}
      {error ? <ErrorNotice error={error} /> : null}
      <Card style={styles.card}>
        <SectionTitle title="Password" description="Choose a password with at least 12 characters. Use a unique password for this account." />
        <Controller control={control} name="currentPassword" render={({ field }) => <Field label="Current password" value={field.value} onChangeText={field.onChange} onBlur={field.onBlur} error={errors.currentPassword?.message} secureTextEntry autoCapitalize="none" autoCorrect={false} />} />
        <Controller control={control} name="newPassword" render={({ field }) => <Field label="New password" value={field.value} onChangeText={field.onChange} onBlur={field.onBlur} error={errors.newPassword?.message} secureTextEntry autoCapitalize="none" autoCorrect={false} />} />
        <Controller control={control} name="confirmPassword" render={({ field }) => <Field label="Confirm new password" value={field.value} onChangeText={field.onChange} onBlur={field.onBlur} error={errors.confirmPassword?.message} secureTextEntry autoCapitalize="none" autoCorrect={false} />} />
        <Notice variant="info">Passwords are hashed by PHP before storage. The new password is never returned by the API.</Notice>
        <View style={styles.actions}><Button title="Change password" onPress={handleSubmit(save)} loading={busy} /></View>
      </Card>
    </Page>
  );
}

const styles = StyleSheet.create({
  card: { width: '100%', maxWidth: 620, alignSelf: 'flex-start' },
  actions: { flexDirection: 'row', justifyContent: 'flex-end', marginTop: 8 },
});
