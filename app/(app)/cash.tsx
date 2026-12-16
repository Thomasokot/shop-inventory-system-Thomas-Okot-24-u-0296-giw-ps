import { zodResolver } from '@hookform/resolvers/zod';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { z } from 'zod';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { request } from '../../src/api';
import { useCan } from '../../src/components/Shell';
import { Badge, Button, Card, EmptyState, ErrorNotice, Field, FilterChips, Heading, Notice, Page, SectionTitle, SelectField } from '../../src/components/UI';
import { formatDate, formatMoney, theme } from '../../src/theme';
import { moneyField, textField } from '../../src/validation';

const moneySchema = z.object({ amount: moneyField });
const closeSchema = z.object({ countedCash: moneyField });
const movementSchema = z.object({
  type: z.enum(['in', 'out']),
  amount: moneyField,
  reason: textField('Reason', 500),
});
const reviewSchema = z.object({
  decision: z.literal('reject'),
  note: textField('Review note', 500),
});
type CashSession = {
  id: number;
  reference: string;
  user_id: number;
  cashier: string;
  opened_at: string;
  closed_at: string | null;
  opening_float: string;
  expected_cash: string | null;
  counted_cash: string | null;
  variance: string | null;
  status: 'open' | 'pending_review' | 'closed';
  reminder_due: boolean;
  reminder_after_hours: number;
  reviewed_by?: number | null;
  review_note?: string | null;
};
type CashMovement = {
  id: number;
  movement_type: string;
  amount: string;
  source_type: string;
  reason: string;
  created_at: string;
};
type FormMode = 'open' | 'close' | 'movement' | 'review' | null;

export default function CashScreen() {
  const canOpen = useCan('cash.open');
  const canMove = useCan('cash.move');
  const canClose = useCan('cash.close');
  const canReview = useCan('cash.approve');
  const [sessions, setSessions] = useState<CashSession[]>([]);
  const [movementSession, setMovementSession] = useState<CashSession | null>(null);
  const [movements, setMovements] = useState<CashMovement[]>([]);
  const [expected, setExpected] = useState<string | null>(null);
  const [formMode, setFormMode] = useState<FormMode>(null);
  const [selected, setSelected] = useState<CashSession | null>(null);
  const [filter, setFilter] = useState('all');
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);
  const [notice, setNotice] = useState('');
  const { control, handleSubmit, reset, formState: { errors } } = useForm<{
    amount: string; countedCash: string; type: 'in' | 'out'; reason: string; decision: 'reject'; note: string;
  }>({
    defaultValues: { amount: '0.00', countedCash: '', type: 'in', reason: '', decision: 'reject', note: '' },
  });

  const loadSessions = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await request<{ items: CashSession[] }>('/cash/sessions?limit=100');
      setSessions(result.items);
    } catch (reason) {
      setError(reason);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void loadSessions(); }, [loadSessions]);

  const openSession = sessions.find((session) => session.status === 'open');
  const visible = useMemo(() => sessions.filter((session) => filter === 'all' || session.status === filter), [filter, sessions]);
  function showForm(mode: FormMode, session?: CashSession) {
    setSelected(session ?? null);
    setExpected(null);
    reset({ amount: '0.00', countedCash: '', type: 'in', reason: '', decision: 'reject', note: '' });
    setError(null);
    setFormMode(mode);
  }

  async function submitOpen(values: z.infer<typeof moneySchema>) {
    setBusy(true);
    setError(null);
    try {
      const result = await request<{ session: CashSession }>('/cash/sessions/open', {
        method: 'POST',
        body: { openingFloat: values.amount },
      });
      setFormMode(null);
      setNotice(`Cash session ${result.session.reference} opened.`);
      await loadSessions();
    } catch (reason) {
      setError(reason);
    } finally {
      setBusy(false);
    }
  }

  async function submitClose(values: z.infer<typeof closeSchema>) {
    if (!selected) return;
    setBusy(true);
    setError(null);
    try {
      const result = await request<{ session: CashSession }>(`/cash/sessions/${selected.id}/close`, {
        method: 'POST',
        body: { countedCash: values.countedCash },
      });
      setFormMode(null);
      setNotice(`Cash session ${result.session.reference} closed with an exact cash match.`);
      await loadSessions();
    } catch (reason) {
      setError(reason);
    } finally {
      setBusy(false);
    }
  }

  async function submitMovement(values: z.infer<typeof movementSchema>) {
    setBusy(true);
    setError(null);
    try {
      const key = `cash-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
      await request('/cash/movements', {
        method: 'POST',
        body: { idempotencyKey: key, type: values.type, amount: values.amount, reason: values.reason },
      });
      setFormMode(null);
      setNotice('Cash movement recorded in the open session.');
      await loadSessions();
    } catch (reason) {
      setError(reason);
    } finally {
      setBusy(false);
    }
  }

  async function submitReview(values: z.infer<typeof reviewSchema>) {
    if (!selected) return;
    setBusy(true);
    setError(null);
    try {
      const result = await request<{ session: CashSession }>(`/cash/sessions/${selected.id}/review`, {
        method: 'POST',
        body: values,
      });
      setFormMode(null);
      setNotice(`Session ${result.session.reference} returned for recounting.`);
      await loadSessions();
    } catch (reason) {
      setError(reason);
    } finally {
      setBusy(false);
    }
  }

  async function loadMovements(session: CashSession) {
    setError(null);
    setMovementSession(session);
    try {
      const result = await request<{ expectedCash: string; movements: CashMovement[] }>(`/cash/sessions/${session.id}`);
      setMovements(result.movements);
      setExpected(result.expectedCash);
    } catch (reason) {
      setError(reason);
      setMovementSession(null);
    }
  }

  const statusOptions = [
    { label: 'All sessions', value: 'all' },
    { label: 'Open', value: 'open' },
    { label: 'Legacy needs recount', value: 'pending_review' },
    { label: 'Closed', value: 'closed' },
  ];

  return (
    <Page>
      <Heading
        eyebrow="Cash control"
        title="Cash sessions"
        description="Track opening float, recorded cash transactions, count and variance."
        action={openSession
          ? canMove ? <Button title="Record cash movement" variant="secondary" onPress={() => showForm('movement')} /> : null
          : canOpen ? <Button title="Open a session" onPress={() => showForm('open')} /> : null}
      />
      {notice ? <Notice variant="success">{notice}</Notice> : null}
      {error ? <ErrorNotice error={error} onRetry={() => void loadSessions()} /> : null}
      {openSession ? (
        <Notice variant="info">
          Your session <Text style={{ fontWeight: '700' }}>{openSession.reference}</Text> is open. System-expected cash: {formatMoney(openSession.expected_cash)}. Close is allowed only when the physical count matches exactly.
          {canClose ? <Button title="Close session" variant="secondary" onPress={() => showForm('close', openSession)} /> : null}
        </Notice>
      ) : (
        <Notice variant="warning">
          <Text style={styles.noticeText}>No open session. Cash sales and movements need an active session.</Text>
          {canOpen ? <Button title="Open a session" variant="secondary" onPress={() => showForm('open')} /> : null}
        </Notice>
      )}
      <Card>
        <SectionTitle title="Session history" description={`${sessions.length} recorded sessions`} />
        <FilterChips value={filter} onChange={setFilter} options={statusOptions} />
        {loading ? <Text style={styles.loading}>Loading sessions…</Text> : null}
        {!loading && visible.length === 0 ? <EmptyState title="No sessions found" description={filter === 'pending_review' ? 'There are no legacy variance sessions awaiting recount.' : 'Open a cash session to start recording transactions.'} /> : null}
        {visible.map((session) => (
          <SessionCard
            key={session.id}
            session={session}
            canReview={canReview && session.status === 'pending_review'}
            onReview={() => showForm('review', session)}
            onView={() => void loadMovements(session)}
          />
        ))}
      </Card>

      <Modal visible={formMode !== null} transparent animationType="fade" onRequestClose={() => setFormMode(null)}>
        <View style={styles.backdrop}>
          <View style={styles.modal}>
            {error ? <ErrorNotice error={error} /> : null}
            {formMode === 'open' ? (
              <>
                <Text style={styles.modalTitle}>Open cash session</Text>
                <Text style={styles.modalDescription}>Count and record the cash float in your drawer before trading starts.</Text>
                <Controller control={control} name="amount" render={({ field }) => (
                  <Field label="Opening cash float (UGX)" value={field.value} onChangeText={field.onChange} error={errors.amount?.message} keyboardType="decimal-pad" placeholder="0.00" />
                )} />
                <ModalActions onCancel={() => setFormMode(null)} onSubmit={handleSubmit(submitOpen)} submitLabel="Open session" busy={busy} />
              </>
            ) : null}
            {formMode === 'close' ? (
              <>
                <Text style={styles.modalTitle}>Close cash session</Text>
                <Text style={styles.modalDescription}>{selected?.reference}. The session remains open unless your physical count exactly matches system-expected cash. Supervisor variance approval is disabled.</Text>
                {expected ? <Notice variant="info">System-expected cash: {formatMoney(expected)}. Enter your physical count below.</Notice> : null}
                <Controller control={control} name="countedCash" render={({ field }) => (
                  <Field label="Physical cash count (UGX)" value={field.value} onChangeText={field.onChange} error={errors.countedCash?.message} keyboardType="decimal-pad" placeholder="0.00" />
                )} />
                <ModalActions onCancel={() => setFormMode(null)} onSubmit={async () => {
                  if (selected) {
                    try {
                      const result = await request<{ expectedCash: string }>(`/cash/sessions/${selected.id}`);
                      setExpected(result.expectedCash);
                    } catch (reason) {
                      setError(reason);
                    }
                  }
                  await handleSubmit(submitClose)();
                }} submitLabel="Submit cash count" busy={busy} />
              </>
            ) : null}
            {formMode === 'movement' ? (
              <>
                <Text style={styles.modalTitle}>Record a cash movement</Text>
                <Text style={styles.modalDescription}>Use this for an authorized cash-in or cash-out with a clear business reason.</Text>
                <Controller control={control} name="type" render={({ field }) => (
                  <SelectField label="Movement" value={field.value} onChange={field.onChange} options={[{ value: 'in', label: 'Cash in' }, { value: 'out', label: 'Cash out' }]} />
                )} />
                <Controller control={control} name="amount" render={({ field }) => (
                  <Field label="Amount (UGX)" value={field.value} onChangeText={field.onChange} error={errors.amount?.message} keyboardType="decimal-pad" placeholder="0.00" />
                )} />
                <Controller control={control} name="reason" render={({ field }) => (
                  <Field label="Reason" value={field.value} onChangeText={field.onChange} error={errors.reason?.message} placeholder="Why is cash being moved?" multiline />
                )} />
                <ModalActions onCancel={() => setFormMode(null)} onSubmit={handleSubmit(submitMovement)} submitLabel="Record movement" busy={busy} />
              </>
            ) : null}
            {formMode === 'review' ? (
              <>
                <Text style={styles.modalTitle}>Return legacy variance session</Text>
                <Text style={styles.modalDescription}>{selected?.reference} · Reported variance: {formatMoney(selected?.variance)}. Supervisor closure overrides are disabled; add a note to return it to the cashier for recounting.</Text>
                <Controller control={control} name="note" render={({ field }) => (
                  <Field label="Review note" value={field.value} onChangeText={field.onChange} error={errors.note?.message} placeholder="Document your review" multiline />
                )} />
                <ModalActions onCancel={() => setFormMode(null)} onSubmit={handleSubmit(submitReview)} submitLabel="Return for recount" busy={busy} />
              </>
            ) : null}
          </View>
        </View>
      </Modal>

      <Modal visible={movementSession !== null} transparent animationType="fade" onRequestClose={() => setMovementSession(null)}>
        <View style={styles.backdrop}>
          <View style={styles.modal}>
            <Text style={styles.modalTitle}>Session activity</Text>
            <Text style={styles.modalDescription}>{movementSession?.reference} · Actual source transactions, cash movements and expected cash.</Text>
            {expected ? <Notice variant="info">Expected drawer cash: {formatMoney(expected)}</Notice> : null}
            {!movements.length ? <EmptyState title="No cash movements" description="Opening float and cash sales still appear in the session reconciliation." /> : movements.map((movement) => (
              <View key={movement.id} style={styles.movementRow}>
                <View style={styles.movementCopy}>
                  <Text style={styles.movementType}>{movement.movement_type.replace('_', ' ')}</Text>
                  <Text style={styles.movementReason}>{movement.reason}</Text>
                  <Text style={styles.movementReason}>{formatDate(movement.created_at)}</Text>
                </View>
                <Text style={[styles.movementAmount, movement.movement_type === 'out' ? styles.amountOut : null]}>
                  {movement.movement_type === 'out' ? '−' : '+'}{formatMoney(movement.amount)}
                </Text>
              </View>
            ))}
            <View style={styles.modalActions}><Button title="Close" variant="secondary" onPress={() => setMovementSession(null)} /></View>
          </View>
        </View>
      </Modal>
    </Page>
  );
}

function SessionCard({ session, canReview, onReview, onView }: { session: CashSession; canReview: boolean; onReview: () => void; onView: () => void }) {
  const statusVariant = session.status === 'closed' ? 'success' : session.status === 'pending_review' ? 'warning' : 'neutral';
  return (
    <View style={styles.sessionRow}>
      <View style={styles.sessionCopy}>
        <View style={styles.sessionTitle}>
          <Text style={styles.sessionReference}>{session.reference}</Text>
          <Badge variant={statusVariant}>{session.status.replace('_', ' ')}</Badge>
        </View>
        <Text style={styles.sessionDetail}>{session.cashier} · Opened {formatDate(session.opened_at)}</Text>
        {session.closed_at ? <Text style={styles.sessionDetail}>Closed {formatDate(session.closed_at)}</Text> : null}
        {session.review_note ? <Text style={styles.sessionDetail}>Review: {session.review_note}</Text> : null}
      </View>
      <View style={styles.moneyColumns}>
        <Text style={styles.moneyLabel}>Opening float</Text>
        <Text style={styles.moneyValue}>{formatMoney(session.opening_float)}</Text>
      </View>
      {session.expected_cash !== null ? (
        <View style={styles.moneyColumns}>
          <Text style={styles.moneyLabel}>Expected / counted</Text>
          <Text style={styles.moneyValue}>{formatMoney(session.expected_cash)} / {formatMoney(session.counted_cash)}</Text>
        </View>
      ) : null}
      {session.variance !== null ? (
        <View style={styles.moneyColumns}>
          <Text style={styles.moneyLabel}>Variance</Text>
          <Text style={[styles.moneyValue, Number(session.variance) !== 0 ? styles.variance : null]}>{formatMoney(session.variance)}</Text>
        </View>
      ) : null}
      <View style={styles.actions}>
        <Button title="Activity" variant="secondary" onPress={onView} style={styles.smallButton} />
        {canReview ? <Button title="Return for recount" onPress={onReview} style={styles.smallButton} /> : null}
      </View>
    </View>
  );
}

function ModalActions({ onCancel, onSubmit, submitLabel, busy }: { onCancel: () => void; onSubmit: () => void; submitLabel: string; busy: boolean }) {
  return (
    <View style={styles.modalActions}>
      <Button title="Cancel" variant="secondary" onPress={onCancel} />
      <Button title={submitLabel} onPress={onSubmit} loading={busy} />
    </View>
  );
}

const styles = StyleSheet.create({
  noticeText: { color: theme.color.warning, fontSize: 12, lineHeight: 19 },
  loading: { color: theme.color.muted, fontSize: 12, paddingVertical: 13 },
  sessionRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 15, paddingVertical: 15, borderTopWidth: 1, borderTopColor: '#EEF1EF' },
  sessionCopy: { flex: 1.3, minWidth: 210 },
  sessionTitle: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  sessionReference: { color: theme.color.ink, fontSize: 12, fontWeight: '700' },
  sessionDetail: { color: '#809087', fontSize: 10, lineHeight: 15, marginTop: 4 },
  moneyColumns: { minWidth: 105 },
  moneyLabel: { color: '#85958D', fontSize: 9, marginBottom: 4 },
  moneyValue: { color: theme.color.ink, fontSize: 11, fontWeight: '700' },
  variance: { color: theme.color.danger },
  actions: { flexDirection: 'row', gap: 5 },
  smallButton: { minHeight: 36, paddingHorizontal: 10 },
  backdrop: { flex: 1, backgroundColor: 'rgba(11,33,25,0.55)', alignItems: 'center', justifyContent: 'center', padding: 18 },
  modal: { width: '100%', maxWidth: 560, maxHeight: '92%', backgroundColor: '#FFFFFF', borderRadius: 18, padding: 22 },
  modalTitle: { color: theme.color.ink, fontSize: 19, fontWeight: '800' },
  modalDescription: { color: theme.color.muted, fontSize: 12, lineHeight: 19, marginTop: 5, marginBottom: 14 },
  modalActions: { flexDirection: 'row', justifyContent: 'flex-end', flexWrap: 'wrap', gap: 8, marginTop: 15 },
  movementRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12, borderTopWidth: 1, borderTopColor: '#EEF1EF', paddingVertical: 10 },
  movementCopy: { flex: 1 },
  movementType: { color: theme.color.ink, fontSize: 12, fontWeight: '700', textTransform: 'capitalize' },
  movementReason: { color: theme.color.muted, fontSize: 10, marginTop: 4 },
  movementAmount: { color: theme.color.primary, fontSize: 12, fontWeight: '700' },
  amountOut: { color: theme.color.danger },
});
