import { zodResolver } from '@hookform/resolvers/zod';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { Modal, Pressable, Text, View, StyleSheet } from 'react-native';
import { z } from 'zod';
import { request } from '../../src/api';
import { useCan } from '../../src/components/Shell';
import { Badge, Button, Card, EmptyState, ErrorNotice, Field, FilterChips, Heading, Notice, Page, SectionTitle, SelectField } from '../../src/components/UI';
import { formatDate, formatMoney, formatQuantity, theme } from '../../src/theme';
import { quantityField, textField } from '../../src/validation';

const countSchema = z.object({
  productId: z.string().min(1, 'Select a product.'),
  countedQuantity: quantityField.or(z.literal('0')),
});
const createCountSchema = z.object({
  reason: textField('Count reason', 500),
});
const adjustmentSchema = z.object({
  productId: z.string().min(1, 'Select a product.'),
  type: z.enum(['adjustment', 'loss']),
  direction: z.enum(['increase', 'decrease']),
  quantity: quantityField,
  reason: textField('Reason', 500),
});
const reviewSchema = z.object({
  decision: z.enum(['approve', 'reject']),
  note: textField('Review note', 500),
});
type Product = { id: number; code: string; name: string; unit: string; on_hand: string; average_cost: string; is_active: number };
type StockLine = { product: Product; countedQuantity: string };
type Count = { id: number; reference: string; status: string; reason: string; created_at: string; created_by: string; line_count: number; review_note?: string; items?: { product_id: number; code: string; name: string; unit: string; system_quantity: string; counted_quantity: string; variance: string }[] };
type ModalMode = 'count' | 'adjustment' | 'review' | null;

export default function StockCountsScreen() {
  const canCount = useCan('stock.count');
  const canAdjust = useCan('stock.adjust');
  const canApprove = useCan('stock.approve');
  const [products, setProducts] = useState<Product[]>([]);
  const [counts, setCounts] = useState<Count[]>([]);
  const [cart, setCart] = useState<StockLine[]>([]);
  const [mode, setMode] = useState<ModalMode>(null);
  const [selected, setSelected] = useState<Count | null>(null);
  const [filter, setFilter] = useState('all');
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);
  const [success, setSuccess] = useState('');
  const { control, handleSubmit, reset, setValue, watch, formState: { errors } } = useForm<{
    productId: string; countedQuantity: string; reason: string; type: 'adjustment' | 'loss';
    direction: 'increase' | 'decrease'; quantity: string; decision: 'approve' | 'reject'; note: string;
  }>({
    defaultValues: {
      productId: '', countedQuantity: '', reason: '', type: 'adjustment',
      direction: 'increase', quantity: '', decision: 'approve', note: '',
    },
  });
  const selectedProductId = watch('productId');
  const adjustmentType = watch('type');

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [productResult, countResult] = await Promise.all([
        request<{ items: Product[] }>('/products?limit=100'),
        request<{ items: Count[] }>('/stock-counts?limit=100'),
      ]);
      setProducts(productResult.items.filter((product) => Number(product.is_active ?? 1) === 1));
      setCounts(countResult.items);
    } catch (reason) {
      setError(reason);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);
  const activeProducts = products;
  const visible = useMemo(() => counts.filter((count) => filter === 'all' || count.status === filter), [counts, filter]);

  function showCount() {
    setCart([]);
    setSelected(null);
    reset({ productId: '', countedQuantity: '', reason: '', type: 'adjustment', direction: 'increase', quantity: '', decision: 'approve', note: '' });
    setMode('count');
  }

  function addCountLine(values: z.infer<typeof countSchema>) {
    const validated = countSchema.safeParse(values);
    if (!validated.success) {
      setError(new Error(validated.error.issues[0]?.message ?? 'Enter a product and physical count.'));
      return;
    }
    const product = activeProducts.find((entry) => String(entry.id) === values.productId);
    if (!product) {
      setError(new Error('Choose an active product for the stock count.'));
      return;
    }
    if (cart.some((line) => line.product.id === product.id)) {
      setError(new Error('This product is already in the count. Enter the physical quantity in its existing row.'));
      return;
    }
    setCart((current) => [...current, { product, countedQuantity: values.countedQuantity }]);
    setValue('productId', '');
    setValue('countedQuantity', '');
    setError(null);
  }

  async function saveCount() {
    if (cart.length === 0) {
      setError(new Error('Add at least one product to this physical count.'));
      return;
    }
    const reason = watch('reason').trim();
    const validation = createCountSchema.safeParse({ reason });
    if (!validation.success) {
      setError(new Error(validation.error.issues[0]?.message ?? 'Enter a reason for this count.'));
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const idempotencyKey = `count-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
      const result = await request<{ stockCount: Count }>('/stock-counts', {
        method: 'POST',
        body: {
          idempotencyKey,
          reason,
          items: cart.map((line) => ({
            productId: line.product.id,
            countedQuantity: line.countedQuantity,
          })),
        },
      });
      setMode(null);
      setSuccess(`Stock count ${result.stockCount.reference} submitted for approval. Inventory will not change until approved.`);
      await load();
    } catch (reason) {
      setError(reason);
    } finally {
      setBusy(false);
    }
  }

  function showAdjustment() {
    reset({ productId: '', countedQuantity: '', reason: '', type: 'adjustment', direction: 'increase', quantity: '', decision: 'approve', note: '' });
    setError(null);
    setMode('adjustment');
  }

  async function submitAdjustment(values: z.infer<typeof adjustmentSchema>) {
    setBusy(true);
    setError(null);
    try {
      const result = await request<{ reference: string; product: Product }>('/stock-adjustments', {
        method: 'POST',
        body: {
          productId: Number(values.productId),
          type: values.type,
          direction: values.direction,
          quantity: values.quantity,
          reason: values.reason,
        },
      });
      setMode(null);
      setSuccess(`${values.type === 'loss' ? 'Loss' : 'Adjustment'} recorded as ${result.reference}.`);
      await load();
    } catch (reason) {
      setError(reason);
    } finally {
      setBusy(false);
    }
  }

  async function openReview(count: Count) {
    setBusy(true);
    setError(null);
    try {
      const response = await request<{ stockCount: Count }>(`/stock-counts/${count.id}`);
      setSelected(response.stockCount);
      reset({ ...watch(), decision: 'approve', note: '' });
      setMode('review');
    } catch (reason) {
      setError(reason);
    } finally {
      setBusy(false);
    }
  }

  async function saveReview(values: z.infer<typeof reviewSchema>) {
    if (!selected) return;
    setBusy(true);
    setError(null);
    try {
      await request(`/stock-counts/${selected.id}/review`, { method: 'POST', body: values });
      setMode(null);
      setSuccess(values.decision === 'approve' ? `Stock count ${selected.reference} approved and adjusted.` : `Stock count ${selected.reference} rejected; inventory is unchanged.`);
      await load();
    } catch (reason) {
      setError(reason);
    } finally {
      setBusy(false);
    }
  }

  const canSubmitAdjustment = activeProducts.length > 0;
  return (
    <Page>
      <Heading
        eyebrow="Inventory control"
        title="Stock counts & adjustments"
        description="Record physical counts, review discrepancies, and make reasoned corrections without overwriting movement history."
        action={<View style={styles.headingActions}>{canAdjust ? <Button title="Record adjustment / loss" variant="secondary" onPress={showAdjustment} disabled={!canSubmitAdjustment} /> : null}{canCount ? <Button title="New stock count" onPress={showCount} disabled={!canSubmitAdjustment} /> : null}</View>}
      />
      {success ? <Notice variant="success">{success}</Notice> : null}
      {error ? <ErrorNotice error={error} onRetry={() => void load()} /> : null}
      <Notice variant="info">Submitted stock counts do not change balances until approved. Approval is blocked if a product’s on-hand quantity changed after the count was created.</Notice>
      <Card>
        <SectionTitle title="Count and adjustment history" description={`${counts.length} physical counts`} />
        <FilterChips value={filter} onChange={setFilter} options={[
          { label: 'All', value: 'all' },
          { label: 'Waiting review', value: 'pending' },
          { label: 'Approved', value: 'approved' },
          { label: 'Rejected', value: 'rejected' },
        ]} />
        {loading ? <Text style={styles.loading}>Loading inventory history…</Text> : null}
        {!loading && visible.length === 0 ? <EmptyState title="No stock counts recorded" description="Start a physical count to reconcile your shop inventory." action={canCount ? <Button title="New stock count" onPress={showCount} variant="secondary" /> : null} /> : null}
        {visible.map((count) => (
          <View key={count.id} style={styles.countRow}>
            <View style={styles.countIcon}><Text style={styles.countIconText}>☷</Text></View>
            <View style={styles.countCopy}>
              <View style={styles.countTitle}>
                <Text style={styles.countReference}>{count.reference}</Text>
                <Badge variant={count.status === 'approved' ? 'success' : count.status === 'pending' ? 'warning' : 'neutral'}>{count.status}</Badge>
              </View>
              <Text style={styles.detail}>{count.line_count} products · {formatDate(count.created_at)} · {count.created_by}</Text>
              <Text style={styles.detail}>{count.reason}</Text>
              {count.review_note ? <Text style={styles.detail}>Review: {count.review_note}</Text> : null}
            </View>
            {count.status === 'pending' && canApprove ? <Button title="Review" onPress={() => void openReview(count)} loading={busy} style={styles.smallButton} /> : null}
          </View>
        ))}
      </Card>

      <Modal visible={mode === 'count'} transparent animationType="fade" onRequestClose={() => setMode(null)}>
        <View style={styles.backdrop}>
          <View style={styles.modal}>
            <Text style={styles.modalTitle}>New physical stock count</Text>
            <Text style={styles.modalDescription}>Enter the actual quantities counted. The system records its current quantity as the baseline for review.</Text>
            {error ? <ErrorNotice error={error} /> : null}
            <View style={styles.formRow}>
              <Controller control={control} name="productId" render={({ field }) => (
                <SelectField style={styles.flex} label="Product" value={field.value} onChange={field.onChange} error={errors.productId?.message} options={activeProducts.map((product) => ({ value: String(product.id), label: `${product.name} · current ${formatQuantity(product.on_hand, product.unit)}` }))} />
              )} />
              <Controller control={control} name="countedQuantity" render={({ field }) => (
                <Field style={styles.flex} label={`Physical count${selectedProductId ? ` (${activeProducts.find((product) => String(product.id) === selectedProductId)?.unit ?? ''})` : ''}`} value={field.value} onChangeText={field.onChange} error={errors.countedQuantity?.message} keyboardType="decimal-pad" placeholder="0.000" />
              )} />
            </View>
            <Button title="Add product count" onPress={handleSubmit(addCountLine)} variant="secondary" style={styles.addButton} />
            {cart.map((line) => {
              const variance = Number(line.countedQuantity) - Number(line.product.on_hand);
              return (
                <View key={line.product.id} style={styles.lineRow}>
                  <View style={styles.countCopy}>
                    <Text style={styles.countReference}>{line.product.name}</Text>
                    <Text style={styles.detail}>System {formatQuantity(line.product.on_hand, line.product.unit)} · Counted {formatQuantity(line.countedQuantity, line.product.unit)}</Text>
                  </View>
                  <Text style={[styles.variance, variance !== 0 ? styles.varianceFlag : null]}>{variance > 0 ? '+' : ''}{formatQuantity(variance, line.product.unit)}</Text>
                  <Pressable onPress={() => setCart((current) => current.filter((entry) => entry.product.id !== line.product.id))}><Text style={styles.remove}>Remove</Text></Pressable>
                </View>
              );
            })}
            <Controller control={control} name="reason" render={({ field }) => <Field label="Reason for count" value={field.value} onChangeText={field.onChange} error={errors.reason?.message} placeholder="Routine count, variance investigation, etc." multiline />} />
            <View style={styles.modalActions}>
              <Button title="Cancel" variant="secondary" onPress={() => setMode(null)} />
              <Button title="Submit for review" onPress={() => void saveCount()} loading={busy} disabled={cart.length === 0} />
            </View>
          </View>
        </View>
      </Modal>

      <Modal visible={mode === 'adjustment'} transparent animationType="fade" onRequestClose={() => setMode(null)}>
        <View style={styles.backdrop}>
          <View style={styles.modal}>
            <Text style={styles.modalTitle}>Stock adjustment or loss</Text>
            <Text style={styles.modalDescription}>Each adjustment requires a reason and is added to the immutable movement history.</Text>
            {error ? <ErrorNotice error={error} /> : null}
            <Controller control={control} name="productId" render={({ field }) => <SelectField label="Product" value={field.value} onChange={field.onChange} error={errors.productId?.message} options={activeProducts.map((product) => ({ value: String(product.id), label: `${product.name} · ${formatQuantity(product.on_hand, product.unit)}` }))} />} />
            <Controller control={control} name="type" render={({ field }) => <SelectField label="Movement" value={field.value} onChange={(value) => {
              field.onChange(value);
              if (value === 'loss') setValue('direction', 'decrease');
            }} options={[{ label: 'Manual adjustment', value: 'adjustment' }, { label: 'Stock loss', value: 'loss' }]} />} />
            <Controller control={control} name="direction" render={({ field }) => <SelectField label="Stock direction" value={adjustmentType === 'loss' ? 'decrease' : field.value} onChange={field.onChange} options={[{ label: 'Increase stock', value: 'increase' }, { label: 'Decrease stock', value: 'decrease' }]} />} />
            <Controller control={control} name="quantity" render={({ field }) => <Field label="Quantity" value={field.value} onChangeText={field.onChange} error={errors.quantity?.message} keyboardType="decimal-pad" placeholder="0.000" />} />
            <Controller control={control} name="reason" render={({ field }) => <Field label="Reason (required)" value={field.value} onChangeText={field.onChange} error={errors.reason?.message} placeholder="Explain the stock discrepancy or loss" multiline />} />
            <View style={styles.modalActions}>
              <Button title="Cancel" variant="secondary" onPress={() => setMode(null)} />
              <Button title="Record movement" onPress={handleSubmit(submitAdjustment)} loading={busy} />
            </View>
          </View>
        </View>
      </Modal>

      <Modal visible={mode === 'review'} transparent animationType="fade" onRequestClose={() => setMode(null)}>
        <View style={styles.backdrop}>
          <View style={styles.modal}>
            <Text style={styles.modalTitle}>Review {selected?.reference}</Text>
            <Text style={styles.modalDescription}>Approving applies quantity differences in one transaction. Rejection leaves system stock unchanged.</Text>
            {error ? <ErrorNotice error={error} /> : null}
            {selected?.items?.map((line) => {
              const isVariance = Number(line.variance) !== 0;
              return (
                <View key={line.product_id} style={styles.lineRow}>
                  <View style={styles.countCopy}>
                    <Text style={styles.countReference}>{line.name}</Text>
                    <Text style={styles.detail}>System {formatQuantity(line.system_quantity, line.unit)} · Physical {formatQuantity(line.counted_quantity, line.unit)}</Text>
                  </View>
                  <Text style={[styles.variance, isVariance ? styles.varianceFlag : null]}>{Number(line.variance) > 0 ? '+' : ''}{formatQuantity(line.variance, line.unit)}</Text>
                </View>
              );
            })}
            <Controller control={control} name="decision" render={({ field }) => <SelectField label="Decision" value={field.value} onChange={field.onChange} options={[{ label: 'Approve adjustments', value: 'approve' }, { label: 'Reject count', value: 'reject' }]} />} />
            <Controller control={control} name="note" render={({ field }) => <Field label="Review note" value={field.value} onChangeText={field.onChange} error={errors.note?.message} placeholder="Document your review" multiline />} />
            <View style={styles.modalActions}>
              <Button title="Cancel" variant="secondary" onPress={() => setMode(null)} />
              <Button title="Save review" onPress={handleSubmit(saveReview)} loading={busy} />
            </View>
          </View>
        </View>
      </Modal>
    </Page>
  );
}

const styles = StyleSheet.create({
  headingActions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  loading: { color: theme.color.muted, fontSize: 12, paddingVertical: 13 },
  countRow: { minHeight: 72, flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 11, paddingVertical: 13, borderTopWidth: 1, borderTopColor: '#EEF1EF' },
  countIcon: { width: 37, height: 37, borderRadius: 13, backgroundColor: '#E8F2ED', alignItems: 'center', justifyContent: 'center' },
  countIconText: { color: theme.color.primary, fontSize: 16 },
  countCopy: { flex: 1, minWidth: 170 },
  countTitle: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  countReference: { color: theme.color.ink, fontSize: 12, fontWeight: '700' },
  detail: { color: '#819189', fontSize: 10, lineHeight: 15, marginTop: 4 },
  smallButton: { minHeight: 36 },
  backdrop: { flex: 1, backgroundColor: 'rgba(11,33,25,0.55)', alignItems: 'center', justifyContent: 'center', padding: 18 },
  modal: { width: '100%', maxWidth: 660, maxHeight: '94%', overflow: 'scroll', backgroundColor: '#FFF', borderRadius: 18, padding: 22 },
  modalTitle: { color: theme.color.ink, fontSize: 19, fontWeight: '800' },
  modalDescription: { color: theme.color.muted, fontSize: 12, lineHeight: 19, marginTop: 5, marginBottom: 15 },
  formRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  flex: { flex: 1, minWidth: 210 },
  addButton: { alignSelf: 'flex-start', marginBottom: 8 },
  lineRow: { flexDirection: 'row', alignItems: 'center', gap: 10, borderTopWidth: 1, borderTopColor: '#EEF1EF', paddingVertical: 9 },
  variance: { color: theme.color.primary, fontSize: 11, fontWeight: '700' },
  varianceFlag: { color: theme.color.warning },
  remove: { color: theme.color.danger, fontSize: 11 },
  modalActions: { flexDirection: 'row', justifyContent: 'flex-end', flexWrap: 'wrap', gap: 8, marginTop: 14 },
});
