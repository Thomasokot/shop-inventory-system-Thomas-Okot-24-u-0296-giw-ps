import { useCallback, useEffect, useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { Controller, useForm } from 'react-hook-form';
import { Text, View, StyleSheet } from 'react-native';
import { z } from 'zod';
import { request } from '../../src/api';
import { Button, Card, ErrorNotice, Field, Heading, Notice, Page, SectionTitle } from '../../src/components/UI';
import { theme } from '../../src/theme';

const schema = z.object({
  taxRatePercent: z.string().regex(/^\d{1,3}(?:\.\d{1,4})?$/, 'Enter a percentage from 0 to 100.').refine((value) => Number(value) <= 100, 'Tax rate may not exceed 100%.'),
  cashSessionReminderHours: z.string().regex(/^(?:[1-9]|1\d|2[0-4])$/, 'Enter a whole number from 1 to 24 hours.'),
});
type SettingsValues = z.infer<typeof schema>;

export default function SettingsScreen() {
  const [currency, setCurrency] = useState('UGX');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [success, setSuccess] = useState('');
  const { control, handleSubmit, reset, formState: { errors } } = useForm<SettingsValues>({
    resolver: zodResolver(schema),
    defaultValues: { taxRatePercent: '0', cashSessionReminderHours: '8' },
  });

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await request<{ settings: Record<string, string> }>('/settings');
      setCurrency(result.settings.currency_code ?? 'UGX');
      reset({
        taxRatePercent: result.settings.tax_rate_percent ?? '0',
        cashSessionReminderHours: result.settings.cash_session_reminder_hours ?? '8',
      });
    } catch (reason) {
      setError(reason);
    } finally {
      setLoading(false);
    }
  }, [reset]);

  useEffect(() => { void load(); }, [load]);

  async function save(values: SettingsValues) {
    setSaving(true);
    setError(null);
    try {
      const result = await request<{ settings: Record<string, string> }>('/settings', {
        method: 'PATCH',
        body: {
          taxRatePercent: values.taxRatePercent,
          cashSessionReminderHours: values.cashSessionReminderHours,
        },
      });
      setCurrency(result.settings.currency_code ?? 'UGX');
      reset({
        taxRatePercent: result.settings.tax_rate_percent ?? '0',
        cashSessionReminderHours: result.settings.cash_session_reminder_hours ?? '8',
      });
      setSuccess('Shop settings updated and audit logged.');
    } catch (reason) {
      setError(reason);
    } finally {
      setSaving(false);
    }
  }

  return (
    <Page>
      <Heading eyebrow="System administration" title="Shop settings" description="Review the configured currency and tax policy used for new transactions." />
      {success ? <Notice variant="success">{success}</Notice> : null}
      {error ? <ErrorNotice error={error} onRetry={() => void load()} /> : null}
      <Card>
        <SectionTitle title="Financial and cash-session settings" description="Settings are saved on the backend, protected by role permissions, and included in the audit history." />
        {loading ? <Text style={styles.loading}>Loading system settings…</Text> : (
          <>
            <Field label="Reporting currency" value={currency} editable={false} />
            <Notice variant="info">Currency is currently UGX. Changing currency after transactions exist requires a documented migration and accounting review; the app does not silently convert stored amounts.</Notice>
            <Controller control={control} name="taxRatePercent" render={({ field }) => (
              <Field
                label="Tax rate for new sales (%)"
                value={field.value}
                onChangeText={field.onChange}
                onBlur={field.onBlur}
                error={errors.taxRatePercent?.message}
                keyboardType="decimal-pad"
                placeholder="0"
              />
            )} />
            <Notice variant="warning">Only set a tax rate after the applicable rates and accounting policy have been confirmed. This rate affects new sales and is not retroactively applied to old transactions.</Notice>
            <Controller control={control} name="cashSessionReminderHours" render={({ field }) => (
              <Field
                label="Remind cashier after session is open (hours)"
                value={field.value}
                onChangeText={field.onChange}
                onBlur={field.onBlur}
                error={errors.cashSessionReminderHours?.message}
                keyboardType="number-pad"
                placeholder="8"
              />
            )} />
            <Notice variant="info">A warning appears throughout the app after this many hours. The app does not close sessions automatically.</Notice>
            <View style={styles.actions}><Button title="Save settings" onPress={handleSubmit(save)} loading={saving} /></View>
          </>
        )}
      </Card>
    </Page>
  );
}

const styles = StyleSheet.create({
  loading: { color: theme.color.muted, fontSize: 13, paddingVertical: 12 },
  actions: { flexDirection: 'row', justifyContent: 'flex-end', marginTop: 5 },
});
