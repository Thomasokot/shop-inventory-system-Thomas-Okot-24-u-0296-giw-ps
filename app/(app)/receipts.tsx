import { zodResolver } from '@hookform/resolvers/zod';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Controller, useFieldArray, useForm } from 'react-hook-form';
import { z } from 'zod';
import { ActivityIndicator, Modal, Pressable, ScrollView, Text, View, StyleSheet } from 'react-native';
import { useRouter } from 'expo-router';
import { request } from '../../src/api';
import { useCan } from '../../src/components/Shell';
import { Badge, Button, Card, EmptyState, ErrorNotice, Field, Heading, Notice, Page, SelectField, SectionTitle } from '../../src/components/UI';
import { formatDate, formatMoney, formatQuantity, theme } from '../../src/theme';
import { receiptSchema } from '../../src/validation';

type ReceiptValues = z.infer<typeof receiptSchema>;
type Product = { id: number; code: string; name: string; unit: string; on_hand: string; average_cost: string; is_active: number };
type Supplier = { id: number; name: string; is_active: number };
type Receipt = { id: number; reference: string; invoice_reference: string | null; received_at: string; status: string; supplier: string; received_by: string; items?: { product_id: number; name: string; code: string; unit: string; quantity: string; unit_cost: string }[] };

export default function ReceiptsScreen() {
  const router = useRouter();
  const canCreate = useCan('receipts.create');
  const canReverse = useCan('receipts.reverse');
  const [receipts, setReceipts] = useState<Receipt[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [filter, setFilter] = useState('all');
  const [modal, setModal] = useState(false);
  const [search, setSearch] = useState('');
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);
  const [notice, setNotice] = useState('');
  const [idempotencyKey, setIdempotencyKey] = useState(() => `receipt-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`);
  const [reversing, setReversing] = useState<Receipt | null>(null);
  const [reverseReason, setReverseReason] = useState('');
  const { control, handleSubmit, reset, setValue, watch, formState: { errors } } = useForm<ReceiptValues>({
    resolver: zodResolver(receiptSchema),
    defaultValues: { supplierId: '', invoiceReference: '', items: [{ productId: '', quantity: '1', unitCost: '' }] },
  });
  const { fields, append, remove } = useFieldArray({ control, name: 'items' });
  const receiptLines = watch('items');

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [receiptResult, productResult, supplierResult] = await Promise.all([
        request<{ items: Receipt[] }>('/receipts?limit=100'),
        request<{ items: Product[] }>('/products?limit=100'),
        request<{ items: Supplier[] }>('/suppliers?limit=100'),
      ]);
      setReceipts(receiptResult.items);
      setProducts(productResult.items);
      setSuppliers(supplierResult.items);
    } catch (reason) {
      setError(reason);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void loadData(); }, [loadData]);
  const activeSuppliers = suppliers.filter((supplier) => supplier.is_active);
  const visible = useMemo(() => receipts
    .filter((receipt) => filter === 'all' || receipt.status === filter)
    .filter((receipt) => `${receipt.reference} ${receipt.supplier} ${receipt.invoice_reference ?? ''}`.toLowerCase().includes(search.toLowerCase())),
  [filter, receipts, search]);

  async function submit(values: ReceiptValues) {
    setSaving(true);
    setError(null);
    try {
      const response = await request<{ receipt: Receipt; duplicate: boolean }>('/receipts', {
        method: 'POST',
        body: {
          idempotencyKey,
          supplierId: Number(values.supplierId),
          invoiceReference: values.invoiceReference || null,
          items: values.items.map((item) => ({
            productId: Number(item.productId),
            quantity: item.quantity,
            unitCost: item.unitCost,
          })),
        },
      });
      setModal(false);
      setIdempotencyKey(`receipt-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`);
      setNotice(`Goods receipt ${response.receipt.reference} saved; stock has been updated.`);
      await loadData();
    } catch (reason) {
      setError(reason);
    } finally {
      setSaving(false);
    }
  }

  async function reverse() {
    if (!reversing) return;
    const reason = reverseReason.trim();
    if (!reason) {
      setError(new Error('Enter a reason for reversing this receipt.'));
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const result = await request<{ reversalReference: string }>(`/receipts/${reversing.id}/reverse`, {
        method: 'POST',
        body: { reason },
      });
      setReversing(null);
      setReverseReason('');
      setNotice(`Receipt reversed as ${result.reversalReference}. The original remains in history.`);
      await loadData();
    } catch (cause) {
      setError(cause);
    } finally {
      setSaving(false);
    }
  }

  return (
    <Page>
      <Heading
        eyebrow="Procurement"
        title="Goods received"
        description="Record supplier deliveries. A receipt and its stock movements are saved together."
        action={canCreate ? <Button title="Receive goods" onPress={() => {
          reset({ supplierId: '', invoiceReference: '', items: [{ productId: '', quantity: '1', unitCost: '' }] });
          setIdempotencyKey(`receipt-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`);
          setModal(true);
        }} disabled={products.length === 0 || activeSuppliers.length === 0} /> : null}
      />
      {notice ? <Notice variant="success">{notice}</Notice> : null}
      {error ? <ErrorNotice error={error} onRetry={() => void loadData()} /> : null}
      {activeSuppliers.length === 0 ? (
        <Notice variant="warning">
          Add and activate at least one supplier before receiving goods.
          <Button title="Manage suppliers" variant="quiet" onPress={() => router.push('/suppliers')} />
        </Notice>
      ) : null}
      {products.length === 0 ? <Notice variant="warning">Add a product to your shop catalogue before recording stock.</Notice> : null}
      <Card>
        <SectionTitle title="Supplier receipts" description={`${receipts.length} recorded deliveries`} />
        <Field label="Search receipts" value={search} onChangeText={setSearch} placeholder="Receipt reference, supplier or invoice" autoCapitalize="none" />
        <View style={styles.filterRow}>
          {[
            { label: 'All', value: 'all' },
            { label: 'Posted', value: 'posted' },
            { label: 'Reversed', value: 'reversed' },
          ].map((item) => (
            <Button key={item.value} title={item.label} variant={filter === item.value ? 'secondary' : 'quiet'} onPress={() => setFilter(item.value)} style={styles.filterButton} />
          ))}
          {loading ? <Text style={styles.loading}>Loading…</Text> : null}
        </View>
        {!loading && visible.length === 0 ? (
          <EmptyState title={search ? 'No receipts found' : 'No goods received yet'} description={search ? 'Try another reference or supplier name.' : 'Record your first delivery to add stock and cost history.'} action={!search && products.length > 0 && activeSuppliers.length > 0 ? <Button title="Receive goods" onPress={() => setModal(true)} variant="secondary" /> : null} />
        ) : null}
        {visible.map((receipt) => (
          <ReceiptCard key={receipt.id} receipt={receipt} onReverse={() => {
            setReversing(receipt);
            setReverseReason('');
            setError(null);
          }} busy={saving} canReverse={canReverse} />
        ))}
      </Card>
      <Modal visible={modal} transparent animationType="fade" onRequestClose={() => setModal(false)}>
        <View style={styles.backdrop}>
          <ScrollView style={styles.modal} contentContainerStyle={styles.modalContent} keyboardShouldPersistTaps="handled">
            <Text style={styles.modalTitle}>Record a supplier delivery</Text>
            <Text style={styles.modalDescription}>Add one or more products. Receipt and inventory updates are saved atomically; retries use the same request key.</Text>
            {error ? <ErrorNotice error={error} /> : null}
            <Controller control={control} name="supplierId" render={({ field }) => (
              <SelectField
                label="Supplier"
                value={field.value}
                onChange={field.onChange}
                error={errors.supplierId?.message}
                options={activeSuppliers.map((supplier) => ({ value: String(supplier.id), label: supplier.name }))}
              />
            )} />
            <Controller control={control} name="invoiceReference" render={({ field }) => (
              <Field label="Invoice / delivery reference (optional)" value={field.value ?? ''} onChangeText={field.onChange} error={errors.invoiceReference?.message} placeholder="Supplier invoice number" />
            )} />
            {fields.map((line, index) => {
              const productId = receiptLines?.[index]?.productId ?? '';
              const alreadySelected = new Set(receiptLines?.map((item) => item.productId).filter(Boolean));
              const availableProducts = products.filter((product) =>
                Number(product.is_active ?? 1) === 1
                && (!alreadySelected.has(String(product.id)) || String(product.id) === productId),
              );
              return (
                <View key={line.id} style={styles.receiptLine}>
                  <View style={styles.lineHeading}>
                    <Text style={styles.lineTitle}>Product {index + 1}</Text>
                    {fields.length > 1 ? <Button title="Remove" variant="quiet" onPress={() => remove(index)} /> : null}
                  </View>
                  <Controller control={control} name={`items.${index}.productId`} render={({ field }) => (
                    <SelectField
                      label="Product"
                      value={field.value}
                      onChange={(value) => {
                        field.onChange(value);
                        const product = products.find((entry) => String(entry.id) === value);
                        if (product) setValue(`items.${index}.unitCost`, product.average_cost, { shouldValidate: true });
                      }}
                      error={errors.items?.[index]?.productId?.message}
                      options={availableProducts.map((product) => ({ value: String(product.id), label: `${product.name} · ${product.code} · ${product.unit}` }))}
                    />
                  )} />
                  <View style={styles.lineDetails}>
                    <Controller control={control} name={`items.${index}.quantity`} render={({ field }) => (
                      <Field style={styles.flex} label="Received quantity" value={field.value} onChangeText={field.onChange} error={errors.items?.[index]?.quantity?.message} keyboardType="decimal-pad" placeholder="0.000" />
                    )} />
                    <Controller control={control} name={`items.${index}.unitCost`} render={({ field }) => (
                      <Field style={styles.flex} label="Unit cost (UGX)" value={field.value} onChangeText={field.onChange} error={errors.items?.[index]?.unitCost?.message} keyboardType="decimal-pad" placeholder="0.00" />
                    )} />
                  </View>
                </View>
              );
            })}
            <Button title="+ Add product line" variant="secondary" onPress={() => append({ productId: '', quantity: '1', unitCost: '' })} disabled={fields.length >= 100 || fields.length >= products.filter((product) => Number(product.is_active ?? 1) === 1).length} />
            <Notice variant="info">The inventory value uses moving weighted-average cost. Each delivery keeps its original cost in the receipt history.</Notice>
            <View style={styles.actions}>
              <Button title="Cancel" variant="secondary" onPress={() => setModal(false)} />
              <Button title="Save receipt" onPress={handleSubmit(submit)} loading={saving} />
            </View>
          </ScrollView>
        </View>
      </Modal>
      <Modal visible={reversing !== null} transparent animationType="fade" onRequestClose={() => setReversing(null)}>
        <View style={styles.backdrop}>
          <View style={styles.smallModal}>
            <Text style={styles.modalTitle}>Reverse goods receipt</Text>
            <Text style={styles.modalDescription}>{reversing?.reference} will be reversed only if its stock is still available. This action is recorded in the audit history.</Text>
            {error ? <ErrorNotice error={error} /> : null}
            <Field label="Reason for reversal" value={reverseReason} onChangeText={setReverseReason} multiline placeholder="Explain why this receipt is being reversed" />
            <View style={styles.actions}>
              <Button title="Cancel" variant="secondary" onPress={() => setReversing(null)} />
              <Button title="Confirm reversal" variant="danger" onPress={() => void reverse()} loading={saving} disabled={!reverseReason.trim()} />
            </View>
          </View>
        </View>
      </Modal>
    </Page>
  );
}

function ReceiptCard({ receipt, onReverse, busy, canReverse }: { receipt: Receipt; onReverse: () => void; busy: boolean; canReverse: boolean }) {
  return (
    <View style={styles.receiptRow}>
      <View style={styles.receiptIcon}><Text style={styles.receiptIconText}>↓</Text></View>
      <View style={styles.receiptCopy}>
        <View style={styles.receiptTitleRow}>
          <Text style={styles.receiptReference}>{receipt.reference}</Text>
          <Badge variant={receipt.status === 'posted' ? 'success' : 'warning'}>{receipt.status}</Badge>
        </View>
        <Text style={styles.receiptDetails}>{receipt.supplier}{receipt.invoice_reference ? ` · Invoice ${receipt.invoice_reference}` : ''}</Text>
        <Text style={styles.receiptDetails}>{formatDate(receipt.received_at)} · Received by {receipt.received_by}</Text>
        {receipt.items?.map((item, index) => (
          <Text key={`${item.product_id}-${index}`} style={styles.lineDetailsText}>
            {item.name}: {formatQuantity(item.quantity, item.unit)} at {formatMoney(item.unit_cost)} per {item.unit}
          </Text>
        ))}
      </View>
      {receipt.status === 'posted' && canReverse ? <Button title="Reverse" variant="quiet" onPress={onReverse} loading={busy} style={styles.reverseButton} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  filterRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 5, marginBottom: 8 },
  filterButton: { minHeight: 34, paddingHorizontal: 10 },
  loading: { color: theme.color.muted, fontSize: 11 },
  receiptRow: { minHeight: 76, flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 11, borderTopWidth: 1, borderTopColor: '#EEF1EF', paddingVertical: 12 },
  receiptIcon: { width: 36, height: 36, borderRadius: 13, backgroundColor: '#EDF3EE', alignItems: 'center', justifyContent: 'center' },
  receiptIconText: { color: theme.color.primary, fontSize: 19, fontWeight: '700' },
  receiptCopy: { flex: 1, minWidth: 210 },
  receiptTitleRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 7 },
  receiptReference: { color: theme.color.ink, fontSize: 12, fontWeight: '700' },
  receiptDetails: { color: '#819189', fontSize: 10, marginTop: 4 },
  lineDetailsText: { color: theme.color.ink, fontSize: 11, marginTop: 6 },
  reverseButton: { minHeight: 36 },
  backdrop: { flex: 1, backgroundColor: 'rgba(11, 33, 25, 0.55)', alignItems: 'center', justifyContent: 'center', padding: 18 },
  modal: { width: '100%', maxWidth: 560, maxHeight: '93%', backgroundColor: '#FFF', borderRadius: 18 },
  modalContent: { padding: 22 },
  modalTitle: { color: theme.color.ink, fontSize: 19, fontWeight: '800' },
  modalDescription: { color: theme.color.muted, fontSize: 12, lineHeight: 19, marginTop: 6, marginBottom: 15 },
  lineDetails: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  receiptLine: { borderTopWidth: 1, borderTopColor: '#EEF1EF', paddingTop: 10, marginTop: 5 },
  lineHeading: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 },
  lineTitle: { color: theme.color.ink, fontSize: 12, fontWeight: '700' },
  flex: { flex: 1, minWidth: 180 },
  actions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 8, marginTop: 12 },
  smallModal: { width: '100%', maxWidth: 480, backgroundColor: '#FFF', borderRadius: 18, padding: 22 },
});
