import { useCallback, useEffect, useMemo, useState } from 'react';
import { Share, Text, View, StyleSheet, Platform } from 'react-native';
import { request } from '../../src/api';
import { Button, Card, EmptyState, ErrorNotice, Field, Heading, Notice, Page, SectionTitle } from '../../src/components/UI';
import { formatDate, theme } from '../../src/theme';

type AuditEntry = {
  id: number;
  user_id: number | null;
  user_name: string | null;
  action: string;
  entity_type: string;
  entity_id: number | null;
  reference: string | null;
  reason: string | null;
  request_id: string;
  changes: Record<string, unknown> | null;
  created_at: string;
};

function csvCell(value: unknown): string {
  const text = value === null || value === undefined ? '' : String(value);
  const safe = !Number.isNaN(Number(text)) || !/^[\s]*[=+\-@]/.test(text) ? text : `'${text}`;
  return `"${safe.replaceAll('"', '""')}"`;
}

export default function AuditScreen() {
  const [entries, setEntries] = useState<AuditEntry[]>([]);
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [actor, setActor] = useState('');
  const [action, setAction] = useState('');
  const [reference, setReference] = useState('');
  const [busy, setBusy] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [notice, setNotice] = useState('');

  const query = useMemo(() => {
    const params = new URLSearchParams({ limit: '100' });
    if (from) params.set('from', from);
    if (to) params.set('to', to);
    if (actor) params.set('userId', actor);
    if (action) params.set('action', action);
    if (reference) params.set('reference', reference);
    return params.toString();
  }, [action, actor, from, reference, to]);

  const load = useCallback(async () => {
    setBusy(true);
    setError(null);
    setNotice('');
    try {
      const result = await request<{ items: AuditEntry[] }>(`/audit?${query}`);
      setEntries(result.items);
    } catch (reason) {
      setError(reason);
    } finally {
      setBusy(false);
    }
  }, [query]);

  useEffect(() => { void load(); }, [load]);

  async function exportCsv() {
    setExporting(true);
    setError(null);
    try {
      const result = await request<{ csv: string; filename: string; rowCount: number }>(`/reports/export?report=audit&${query}`);
      if (Platform.OS === 'web') {
        const url = URL.createObjectURL(new Blob([result.csv], { type: 'text/csv;charset=utf-8' }));
        const anchor = document.createElement('a');
        anchor.href = url;
        anchor.download = result.filename;
        anchor.click();
        URL.revokeObjectURL(url);
      } else {
        await Share.share({ title: result.filename, message: result.csv });
      }
      setNotice(`Audit export ready with ${result.rowCount} entries.`);
    } catch (reason) {
      setError(reason);
    } finally {
      setExporting(false);
    }
  }

  return (
    <Page>
      <Heading
        eyebrow="Accountability"
        title="Audit history"
        description="Review append-only records of sensitive financial, access and inventory activity."
        action={<Button title="Export CSV" variant="secondary" onPress={() => void exportCsv()} loading={exporting} />}
      />
      {notice ? <Notice variant="success">{notice}</Notice> : null}
      {error ? <ErrorNotice error={error} onRetry={() => void load()} /> : null}
      <Notice variant="info">Audit entries are append-only and cannot be changed through the application. Search and export actions use the same permission-controlled filters.</Notice>
      <Card>
        <SectionTitle title="Filter audit entries" description={`${entries.length} latest matching events`} />
        <View style={styles.filters}>
          <Field style={styles.filterField} label="From date" value={from} onChangeText={setFrom} placeholder="YYYY-MM-DD" />
          <Field style={styles.filterField} label="To date" value={to} onChangeText={setTo} placeholder="YYYY-MM-DD" />
          <Field style={styles.filterField} label="User ID" value={actor} onChangeText={setActor} placeholder="Optional" keyboardType="number-pad" />
          <Field style={styles.filterField} label="Action" value={action} onChangeText={setAction} placeholder="e.g. sales.create" autoCapitalize="none" />
          <Field style={styles.filterField} label="Reference" value={reference} onChangeText={setReference} placeholder="Business reference" autoCapitalize="characters" />
          <Button title="Apply filters" onPress={() => void load()} loading={busy} style={styles.filterButton} />
        </View>
        {entries.length === 0 && !busy ? <EmptyState title="No audit events found" description="Try a wider date range or a different action/reference." /> : null}
        {entries.map((entry) => (
          <View key={entry.id} style={styles.entry}>
            <View style={styles.timeline}><View style={styles.timelineDot} /><View style={styles.timelineLine} /></View>
            <View style={styles.entryCopy}>
              <View style={styles.entryHeading}>
                <Text style={styles.action}>{entry.action.replaceAll('.', ' · ')}</Text>
                <Text style={styles.timestamp}>{formatDate(entry.created_at)}</Text>
              </View>
              <Text style={styles.detail}>
                {entry.user_name ?? 'System'} · {entry.entity_type}{entry.entity_id ? ` #${entry.entity_id}` : ''}
                {entry.reference ? ` · ${entry.reference}` : ''}
              </Text>
              {entry.reason ? <Text style={styles.detail}>Reason: {entry.reason}</Text> : null}
              {entry.changes ? <Text selectable style={styles.changes}>{JSON.stringify(entry.changes)}</Text> : null}
              <Text style={styles.requestId}>Request ID: {entry.request_id}</Text>
            </View>
          </View>
        ))}
        {entries.length >= 100 ? <Text style={styles.paginationHint}>Showing the latest 100 matching events. Narrow the date range or reference to review older history.</Text> : null}
      </Card>
    </Page>
  );
}

const styles = StyleSheet.create({
  filters: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-end', gap: 8 },
  filterField: { flexGrow: 1, flexBasis: 140 },
  filterButton: { marginBottom: 16 },
  entry: { flexDirection: 'row', gap: 12, borderTopWidth: 1, borderTopColor: '#EEF1EF', paddingTop: 13, minHeight: 75 },
  timeline: { width: 14, alignItems: 'center' },
  timelineDot: { width: 9, height: 9, borderRadius: 5, marginTop: 5, backgroundColor: theme.color.primary },
  timelineLine: { width: 1, flex: 1, backgroundColor: '#DFE8E2', marginTop: 5 },
  entryCopy: { flex: 1, paddingBottom: 11 },
  entryHeading: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: 7 },
  action: { color: theme.color.ink, fontSize: 12, fontWeight: '700' },
  timestamp: { color: '#819189', fontSize: 10 },
  detail: { color: '#64756D', fontSize: 10, lineHeight: 15, marginTop: 5 },
  changes: { color: '#52665C', fontSize: 9, lineHeight: 14, marginTop: 5 },
  requestId: { color: '#92A098', fontSize: 9, marginTop: 5 },
  paginationHint: { color: '#819189', fontSize: 10, textAlign: 'center', paddingVertical: 11 },
});
