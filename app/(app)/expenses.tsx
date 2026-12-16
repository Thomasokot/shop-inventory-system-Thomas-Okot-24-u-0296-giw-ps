import { zodResolver } from '@hookform/resolvers/zod';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { Modal, Pressable, Text, View, StyleSheet } from 'react-native';
import { z } from 'zod';
import { request } from '../../src/api';
import { useCan } from '../../src/components/Shell';
import { Badge, Button, Card, EmptyState, ErrorNotice, Field, FilterChips, Heading, Notice, Page, SectionTitle, SelectField } from '../../src/components/UI';
import { formatDate, formatMoney, theme } from '../../src/theme';
import { expenseSchema, textField } from '../../src/validation';

type ExpenseValues = z.infer<typeof expenseSchema>;
type Expense = {
  id: number;
  reference: string;
  category: string;
  amount: string;
  expense_date: string;
  description: string;
  payment_method: string;
  status: string;
  external_reference: string | null;
  recorded_by: string;
  approved_by?: string | null;
  created_at: string;
};
type ReviewValues = { decision: 'approve' | 'reject'; note: string };
const reviewSchema = z.object({
  decision: z.enum(['approve', 'reject']),
  note: textField('Review note', 500),
});
const defaults: ExpenseValues = {
  category: '', amount: '', expenseDate: new Date().toISOString().slice(0, 10),
  description: '', paymentMethod: 'cash', externalReference: '',
};
const reviewDefaults: ReviewValues = { decision: 'approve', note: '' };

export default function ExpensesScreen() {
  const canCreate = useCan('expenses.create');
  const canReview = useCan('expenses.approve');
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [filter, setFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [createOpen, setCreateOpen] = useState(false);
  const [selected, setSelected] = useState<Expense | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [success, setSuccess] = useState('');
  const { control, handleSubmit, reset, formState: { errors } } = useForm<ExpenseValues>({
    resolver: zodResolver(expenseSchema),
    defaultValues: defaults,
  });
  const review = useForm<ReviewValues>({ resolver: zodResolver(reviewSchema), defaultValues: reviewDefaults });

  const load = useCallback(async () => {
    setBusy(true);
    setError(null);
    try {
      const result = await request<{ items: Expense[] }>('/expenses?limit=100');
      setExpenses(result.items);
    } catch (reason) {
      setError(reason);
    } finally {
      setBusy(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);
  const visible = useMemo(() => expenses
    .filter((expense) => filter === 'all' || expense.status === filter)
    .filter((expense) => `${expense.reference} ${expense.category} ${expense.description} ${expense.recorded_by}`.toLowerCase().includes(search.toLowerCase())),
  [expenses, filter, search]);

  async function create(values: ExpenseValues) {
    setBusy(true);
    setError(null);
    try {
      const idempotencyKey = `expense-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
      const result = await request<{ expense: Expense }>('/expenses', {
        method: 'POST',
        body: { ...values, idempotencyKey, externalReference: values.externalReference || null },
      });
      setCreateOpen(false);
      setSuccess(`Expense ${result.expense.reference} submitted for review.`);
      await load();
    } catch (reason) {
      setError(reason);
    } finally {
      setBusy(false);
    }
  }

  function startReview(expense: Expense) {
    setSelected(expense);
    review.reset(reviewDefaults);
    setError(null);
  }

  async function saveReview(values: ReviewValues) {
    if (!selected) return;
    setBusy(true);
    setError(null);
    try {
      const result = await request<{ expense: Expense }>(`/expenses/${selected.id}/review`, { method: 'POST', body: values });
      setSelected(null);
      setSuccess(values.decision === 'approve'
        ? `Expense ${result.expense.reference} approved.`
        : `Expense ${result.expense.reference} returned as rejected.`);
      await load();
    } catch (reason) {
      setError(reason);
    } finally {
      setBusy(false);
    }
  }

  const filters = [
    { label: 'All', value: 'all' },
    { label: 'Needs review', value: 'pending' },
    { label: 'Approved', value: 'approved' },
    { label: 'Rejected', value: 'rejected' },
    { label: 'Reversed', value: 'reversed' },
  ];

  return (
    <Page>
      <Heading
        eyebrow="Financial operations"
        title="Expenses"
        description="Record business expenses and preserve an approval and correction history."
        action={canCreate ? <Button title="Record expense" onPress={() => { reset(defaults); setCreateOpen(true); }} /> : null}
      />
      {success ? <Notice variant="success">{success}</Notice> : null}
      {error ? <ErrorNotice error={error} onRetry={() => void load()} /> : null}
      <Card>
        <SectionTitle title="Expense register" description={`${expenses.length} expense records`} />
        <Field label="Search expenses" value={search} onChangeText={setSearch} placeholder="Reference, category or description" />
        <FilterChips value={filter} onChange={setFilter} options={filters} />
        {busy && expenses.length === 0 ? <Text style={styles.loading}>Loading expenses…</Text> : null}
        {!busy && visible.length === 0 ? <EmptyState title={search ? 'No matching expenses' : 'No expenses recorded'} description={search ? 'Try another reference or category.' : 'Record an expense to start an auditable financial register.'} action={!search && canCreate ? <Button title="Record expense" onPress={() => setCreateOpen(true)} variant="secondary" /> : null} /> : null}
        {visible.map((expense) => (
          <View key={expense.id} style={styles.row}>
            <View style={styles.expenseIcon}><Text style={styles.expenseIconText}>↗</Text></View>
            <View style={styles.copy}>
              <View style={styles.titleRow}>
                <Text style={styles.name}>{expense.category}</Text>
                <Badge variant={expense.status === 'approved' ? 'success' : expense.status === 'pending' ? 'warning' : expense.status === 'reversed' ? 'danger' : 'neutral'}>
                  {expense.status}
                </Badge>
              </View>
              <Text style={styles.detail}>{expense.reference} · {expense.description}</Text>
              <Text style={styles.detail}>{formatDate(expense.expense_date)} · {expense.payment_method.replace('_', ' ')} · Recorded by {expense.recorded_by}</Text>
              {expense.external_reference ? <Text style={styles.detail}>Reference: {expense.external_reference}</Text> : null}
              {expense.approved_by ? <Text style={styles.detail}>Reviewed by {expense.approved_by}</Text> : null}
            </View>
            <View style={styles.amountColumn}>
              <Text style={styles.amount}>{formatMoney(expense.amount)}</Text>
              {expense.status === 'pending' && canReview ? <Button title="Review" onPress={() => startReview(expense)} style={styles.smallButton} /> : null}
            </View>
          </View>
        ))}
      </Card>

      <Modal visible={createOpen} transparent animationType="fade" onRequestClose={() => setCreateOpen(false)}>
        <View style={styles.backdrop}>
          <View style={styles.modal}>
            <Text style={styles.modalTitle}>Record an expense</Text>
            <Text style={styles.modalDescription}>Expenses need an approval decision. Approval is auditable; approved records are corrected through reversal, not deletion.</Text>
            {error ? <ErrorNotice error={error} /> : null}
            <View style={styles.formRow}>
              <Controller control={control} name="category" render={({ field }) => <Field style={styles.flex} label="Category" value={field.value} onChangeText={field.onChange} error={errors.category?.message} placeholder="e.g. Office supplies" />} />
              <Controller control={control} name="amount" render={({ field }) => <Field style={styles.flex} label="Amount (UGX)" value={field.value} onChangeText={field.onChange} error={errors.amount?.message} keyboardType="decimal-pad" placeholder="0.00" />} />
            </View>
            <View style={styles.formRow}>
              <Controller control={control} name="expenseDate" render={({ field }) => <Field style={styles.flex} label="Expense date" value={field.value} onChangeText={field.onChange} error={errors.expenseDate?.message} placeholder="YYYY-MM-DD" />} />
              <Controller control={control} name="paymentMethod" render={({ field }) => (
                <SelectField style={styles.flex} label="Payment method" value={field.value} onChange={field.onChange} error={errors.paymentMethod?.message} options={[
                  { label: 'Cash', value: 'cash' }, { label: 'Mobile money', value: 'mobile_money' },
                  { label: 'Card', value: 'card' }, { label: 'Bank transfer', value: 'bank_transfer' },
                ]} />
              )} />
            </View>
            <Controller control={control} name="description" render={({ field }) => <Field label="Description" value={field.value} onChangeText={field.onChange} error={errors.description?.message} placeholder="Business reason for this expense" multiline />} />
            <Controller control={control} name="externalReference" render={({ field }) => <Field label="Payment / receipt reference (optional)" value={field.value ?? ''} onChangeText={field.onChange} error={errors.externalReference?.message} placeholder="Bank or supplier reference" />} />
            <View style={styles.actions}>
              <Button title="Cancel" variant="secondary" onPress={() => setCreateOpen(false)} />
              <Button title="Submit for review" onPress={handleSubmit(create)} loading={busy} />
            </View>
          </View>
        </View>
      </Modal>

      <Modal visible={selected !== null} transparent animationType="fade" onRequestClose={() => setSelected(null)}>
        <View style={styles.backdrop}>
          <View style={styles.modal}>
            <Text style={styles.modalTitle}>Review expense</Text>
            <Text style={styles.modalDescription}>{selected?.reference} · {selected?.category} · {formatMoney(selected?.amount)}. Add a note explaining your decision.</Text>
            {selected?.payment_method === 'cash' ? (
              <Notice variant="warning">
                Approval of a cash expense requires the reviewer to have an open cash session. The approved expense is recorded once as an auditable cash movement.
              </Notice>
            ) : null}
            {error ? <ErrorNotice error={error} /> : null}
            <Controller control={review.control} name="decision" render={({ field }) => (
              <SelectField label="Decision" value={field.value} onChange={field.onChange} options={[
                { label: 'Approve', value: 'approve' }, { label: 'Reject', value: 'reject' },
              ]} />
            )} />
            <Controller control={review.control} name="note" render={({ field }) => <Field label="Review note" value={field.value} onChangeText={field.onChange} error={review.formState.errors.note?.message} placeholder="Explain the approval or rejection" multiline />} />
            <View style={styles.actions}>
              <Button title="Cancel" variant="secondary" onPress={() => setSelected(null)} />
              <Button title="Save decision" onPress={review.handleSubmit(saveReview)} loading={busy} />
            </View>
          </View>
        </View>
      </Modal>
    </Page>
  );
}

const styles = StyleSheet.create({
  loading: { color: theme.color.muted, fontSize: 12, paddingVertical: 13 },
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 12, paddingVertical: 14, borderTopWidth: 1, borderTopColor: '#EEF1EF' },
  expenseIcon: { width: 36, height: 36, borderRadius: 13, backgroundColor: '#EEF3ED', alignItems: 'center', justifyContent: 'center' },
  expenseIconText: { color: theme.color.primary, fontSize: 17, fontWeight: '700' },
  copy: { flex: 1, minWidth: 210 },
  titleRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 7 },
  name: { color: theme.color.ink, fontSize: 12, fontWeight: '700' },
  detail: { color: '#819189', fontSize: 10, lineHeight: 15, marginTop: 4 },
  amountColumn: { minWidth: 100, alignItems: 'flex-end', gap: 7 },
  amount: { color: theme.color.ink, fontSize: 12, fontWeight: '800' },
  smallButton: { minHeight: 34, paddingHorizontal: 10 },
  backdrop: { flex: 1, backgroundColor: 'rgba(11,33,25,0.55)', alignItems: 'center', justifyContent: 'center', padding: 18 },
  modal: { width: '100%', maxWidth: 610, maxHeight: '93%', backgroundColor: '#FFF', borderRadius: 18, padding: 22 },
  modalTitle: { color: theme.color.ink, fontSize: 19, fontWeight: '800' },
  modalDescription: { color: theme.color.muted, fontSize: 12, lineHeight: 19, marginTop: 5, marginBottom: 15 },
  formRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  flex: { flex: 1, minWidth: 180 },
  actions: { flexDirection: 'row', justifyContent: 'flex-end', flexWrap: 'wrap', gap: 8, marginTop: 14 },
});
