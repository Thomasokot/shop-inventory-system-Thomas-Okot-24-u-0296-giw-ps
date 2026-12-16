import { zodResolver } from '@hookform/resolvers/zod';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { Modal, Pressable, Text, View, StyleSheet } from 'react-native';
import { z } from 'zod';
import { request } from '../../src/api';
import { useCan } from '../../src/components/Shell';
import { Badge, Button, Card, EmptyState, ErrorNotice, Field, Heading, Notice, Page, SectionTitle, SelectField } from '../../src/components/UI';
import { formatDate, formatMoney, theme } from '../../src/theme';
import { customerSchema, moneyField, textField } from '../../src/validation';

type CustomerValues = z.infer<typeof customerSchema>;
type Customer = {
  id: number;
  name: string;
  customer_type: 'individual' | 'organization';
  organization_name: string | null;
  contact_name: string | null;
  phone: string | null;
  email: string | null;
  billing_address: string | null;
  is_active: number;
  credit_limit: string;
  outstanding_balance: string;
};
type LedgerEntry = {
  id: number;
  sale_id: number | null;
  sale_reference: string | null;
  payment_reference: string | null;
  entry_type: string;
  amount: string;
  note: string | null;
  actor: string;
  created_at: string;
};
const defaults: CustomerValues = {
  name: '',
  customerType: 'individual',
  organizationName: '',
  contactName: '',
  phone: '',
  email: '',
  billingAddress: '',
  creditLimit: '0.00',
};
const paymentSchema = z.object({
  amount: moneyField.refine((value) => Number(value) > 0, 'Enter an amount greater than zero.'),
  method: z.enum(['cash', 'mobile_money', 'card', 'bank_transfer']),
  paymentReference: z.string().trim().max(120).optional(),
});
type PaymentValues = z.infer<typeof paymentSchema>;
const paymentDefaults: PaymentValues = { amount: '', method: 'cash', paymentReference: '' };

export default function CustomersScreen() {
  const canCreate = useCan('customers.create');
  const canUpdate = useCan('customers.update');
  const canPayCredit = useCan('credit.payment');
  const canReadCredit = useCan('credit.read');
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState<Customer | null>(null);
  const [open, setOpen] = useState(false);
  const [statementCustomer, setStatementCustomer] = useState<Customer | null>(null);
  const [statement, setStatement] = useState<LedgerEntry[]>([]);
  const [paymentCustomer, setPaymentCustomer] = useState<Customer | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [success, setSuccess] = useState('');
  const { control, handleSubmit, reset, watch, formState: { errors } } = useForm<CustomerValues>({
    resolver: zodResolver(customerSchema),
    defaultValues: defaults,
  });
  const customerType = watch('customerType');
  const paymentForm = useForm<PaymentValues>({
    resolver: zodResolver(paymentSchema),
    defaultValues: paymentDefaults,
  });

  const load = useCallback(async () => {
    setBusy(true);
    setError(null);
    try {
      const result = await request<{ items: Customer[] }>('/customers?limit=100');
      setCustomers(result.items);
    } catch (reason) {
      setError(reason);
    } finally {
      setBusy(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);
  const visible = useMemo(() => customers.filter((customer) =>
    `${customer.name} ${customer.phone ?? ''} ${customer.email ?? ''}`.toLowerCase().includes(search.toLowerCase()),
  ), [customers, search]);

  function showCreate() {
    setEditing(null);
    reset(defaults);
    setOpen(true);
  }

  function showEdit(customer: Customer) {
    setEditing(customer);
    reset({
      name: customer.name,
      customerType: customer.customer_type,
      organizationName: customer.organization_name ?? '',
      contactName: customer.contact_name ?? '',
      phone: customer.phone ?? '',
      email: customer.email ?? '',
      billingAddress: customer.billing_address ?? '',
      creditLimit: customer.credit_limit,
    });
    setOpen(true);
  }

  async function saveCustomer(values: CustomerValues) {
    setBusy(true);
    setError(null);
    try {
      const body = {
        name: values.name,
        customerType: values.customerType,
        organizationName: values.organizationName || null,
        contactName: values.contactName || null,
        phone: values.phone || null,
        email: values.email || null,
        billingAddress: values.billingAddress || null,
        creditLimit: values.creditLimit,
      };
      if (editing) await request(`/customers/${editing.id}`, { method: 'PATCH', body });
      else await request('/customers', { method: 'POST', body });
      setOpen(false);
      setSuccess(editing ? 'Customer details updated.' : 'Customer and credit account added.');
      await load();
    } catch (reason) {
      setError(reason);
    } finally {
      setBusy(false);
    }
  }

  async function toggleActive(customer: Customer) {
    setBusy(true);
    setError(null);
    try {
      await request(`/customers/${customer.id}`, { method: 'PATCH', body: { isActive: !customer.is_active } });
      setSuccess(customer.is_active ? 'Customer account deactivated; its credit history was retained.' : 'Customer account reactivated.');
      await load();
    } catch (reason) {
      setError(reason);
    } finally {
      setBusy(false);
    }
  }

  async function viewStatement(customer: Customer) {
    setBusy(true);
    setError(null);
    try {
      const result = await request<{ items: LedgerEntry[] }>('/customers/' + customer.id + '/statement?limit=100');
      setStatementCustomer(customer);
      setStatement(result.items);
    } catch (reason) {
      setError(reason);
    } finally {
      setBusy(false);
    }
  }

  function showPayment(customer: Customer) {
    setPaymentCustomer(customer);
    paymentForm.reset(paymentDefaults);
    setStatementCustomer(customer);
    setError(null);
    void viewStatement(customer);
  }

  async function recordPayment(values: PaymentValues) {
    if (!paymentCustomer) return;
    setBusy(true);
    setError(null);
    try {
      const openBalances = new Map<number, number>();
      for (const entry of [...statement].reverse()) {
        if (entry.sale_id === null) continue;
        const balance = (openBalances.get(entry.sale_id) ?? 0) + Math.round(Number(entry.amount) * 100);
        openBalances.set(entry.sale_id, balance);
      }
      let remaining = Math.round(Number(values.amount) * 100);
      const allocations: { saleId: number; amount: string }[] = [];
      for (const [saleId, balance] of openBalances) {
        if (remaining <= 0) break;
        if (balance <= 0) continue;
        const allocation = Math.min(balance, remaining);
        allocations.push({ saleId, amount: (allocation / 100).toFixed(2) });
        remaining -= allocation;
      }
      if (remaining > 0) {
        throw new Error('The payment is greater than the customer’s open sale balances. Refresh the statement and try again.');
      }
      const idempotencyKey = `credit-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
      const result = await request<{ payment: { reference: string } }>(`/customers/${paymentCustomer.id}/credit-payments`, {
        method: 'POST',
        body: {
          idempotencyKey,
          amount: values.amount,
          method: values.method,
          paymentReference: values.paymentReference || null,
          allocations,
        },
      });
      setPaymentCustomer(null);
      setStatementCustomer(null);
      setSuccess(`Payment ${result.payment.reference} recorded and allocated to outstanding sales.`);
      await load();
    } catch (reason) {
      setError(reason);
    } finally {
      setBusy(false);
    }
  }

  const paymentAmount = Number(paymentForm.watch('amount') || '0');
  const payCustomer = customers.find((customer) => customer.id === paymentCustomer?.id) ?? paymentCustomer;
  const exceedsBalance = payCustomer !== null && paymentAmount > Number(payCustomer?.outstanding_balance ?? 0);

  return (
    <Page>
      <Heading
        eyebrow="Customer accounts"
        title="Customers & credit"
        description="Manage customer accounts, credit limits and allocated account payments."
        action={canCreate ? <Button title="Add customer" onPress={showCreate} /> : null}
      />
      {success ? <Notice variant="success">{success}</Notice> : null}
      {error ? <ErrorNotice error={error} onRetry={() => void load()} /> : null}
      <Card>
        <SectionTitle title="Customer directory" description={`${customers.length} customer accounts`} />
        <Field label="Search customers" value={search} onChangeText={setSearch} placeholder="Name, phone or email" />
        {!busy && visible.length === 0 ? <EmptyState title={search ? 'No matching customers' : 'No customers yet'} description={search ? 'Try another customer name or contact detail.' : 'Add a customer to configure a credit account.'} action={!search && canCreate ? <Button title="Add customer" onPress={showCreate} variant="secondary" /> : null} /> : null}
        {visible.map((customer) => (
          <View key={customer.id} style={styles.customerRow}>
            <View style={styles.avatar}><Text style={styles.avatarText}>{customer.name.charAt(0).toUpperCase()}</Text></View>
            <View style={styles.customerCopy}>
              <Text style={styles.customerName}>{customer.name}{!customer.is_active ? ' · Inactive' : ''}</Text>
              <Text style={styles.detail}>{customer.customer_type === 'organization' ? customer.organization_name : customer.phone || customer.email || 'No contact information added'}</Text>
              {customer.contact_name ? <Text style={styles.detail}>Contact: {customer.contact_name}{customer.phone ? ` · ${customer.phone}` : ''}</Text> : null}
            </View>
            <View style={styles.balanceColumn}>
              <Text style={styles.moneyLabel}>Outstanding balance</Text>
              <Text style={[styles.balance, Number(customer.outstanding_balance) > 0 ? styles.balanceOutstanding : null]}>{formatMoney(customer.outstanding_balance)}</Text>
            </View>
            <View style={styles.balanceColumn}>
              <Text style={styles.moneyLabel}>Available credit</Text>
              <Text style={styles.balance}>{formatMoney(Math.max(0, Number(customer.credit_limit) - Number(customer.outstanding_balance)))}</Text>
            </View>
            <View style={styles.customerActions}>
              {canReadCredit ? <Button title="Statement" variant="secondary" onPress={() => void viewStatement(customer)} style={styles.smallButton} /> : null}
              {canPayCredit && customer.is_active && Number(customer.outstanding_balance) > 0 ? <Button title="Payment" onPress={() => showPayment(customer)} style={styles.smallButton} /> : null}
              {canUpdate ? <Button title="Edit" variant="quiet" onPress={() => showEdit(customer)} style={styles.smallButton} /> : null}
              {canUpdate ? <Button title={customer.is_active ? 'Deactivate' : 'Reactivate'} variant="quiet" onPress={() => void toggleActive(customer)} style={styles.smallButton} /> : null}
            </View>
          </View>
        ))}
      </Card>

      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <View style={styles.backdrop}>
          <View style={styles.modal}>
            <Text style={styles.modalTitle}>{editing ? 'Edit customer' : 'Add a customer'}</Text>
            <Text style={styles.modalDescription}>Store billing and contact details for receipts, invoices and quotations. An account is created even when its initial credit limit is zero.</Text>
            <Controller control={control} name="customerType" render={({ field }) => (
              <SelectField
                label="Customer type"
                value={field.value}
                onChange={field.onChange}
                error={errors.customerType?.message}
                options={[
                  { value: 'individual', label: 'Individual' },
                  { value: 'organization', label: 'Organization' },
                ]}
              />
            )} />
            <Controller control={control} name="name" render={({ field }) => <Field label={customerType === 'organization' ? 'Account display name' : 'Customer name'} value={field.value} onChangeText={field.onChange} error={errors.name?.message} placeholder={customerType === 'organization' ? 'Organization account name' : 'Full name'} />} />
            {customerType === 'organization' ? <Controller control={control} name="organizationName" render={({ field }) => <Field label="Organization / company name" value={field.value ?? ''} onChangeText={field.onChange} error={errors.organizationName?.message} placeholder="Registered organization name" />} /> : null}
            <Controller control={control} name="contactName" render={({ field }) => <Field label="Contact person (optional)" value={field.value ?? ''} onChangeText={field.onChange} error={errors.contactName?.message} placeholder="Name of the person to contact" />} />
            <View style={styles.formRow}>
              <Controller control={control} name="phone" render={({ field }) => <Field style={styles.flex} label="Phone" value={field.value ?? ''} onChangeText={field.onChange} error={errors.phone?.message} placeholder="+256…" keyboardType="phone-pad" />} />
              <Controller control={control} name="email" render={({ field }) => <Field style={styles.flex} label="Email (optional)" value={field.value ?? ''} onChangeText={field.onChange} error={errors.email?.message} placeholder="customer@example.com" autoCapitalize="none" keyboardType="email-address" />} />
            </View>
            <Controller control={control} name="billingAddress" render={({ field }) => <Field label="Billing address (optional)" value={field.value ?? ''} onChangeText={field.onChange} error={errors.billingAddress?.message} placeholder="Street, town, district" multiline />} />
            <Controller control={control} name="creditLimit" render={({ field }) => <Field label="Credit limit (UGX)" value={field.value} onChangeText={field.onChange} error={errors.creditLimit?.message} keyboardType="decimal-pad" placeholder="0.00" />} />
            <Notice variant="info">The server enforces the limit when a credit sale is recorded. This screen does not grant credit authorization by itself.</Notice>
            <View style={styles.actions}>
              <Button title="Cancel" variant="secondary" onPress={() => setOpen(false)} />
              <Button title={editing ? 'Save changes' : 'Add customer'} onPress={handleSubmit(saveCustomer)} loading={busy} />
            </View>
          </View>
        </View>
      </Modal>

      <Modal visible={statementCustomer !== null && paymentCustomer === null} transparent animationType="fade" onRequestClose={() => setStatementCustomer(null)}>
        <View style={styles.backdrop}>
          <View style={styles.modal}>
            <Text style={styles.modalTitle}>{statementCustomer?.name} · Statement</Text>
            <Text style={styles.modalDescription}>Chronological account activity, including credit sales, payments and audited reversals.</Text>
            <View style={styles.statementHeader}>
              <Text style={styles.moneyLabel}>Current balance</Text>
              <Text style={styles.balance}>{formatMoney(statementCustomer?.outstanding_balance)}</Text>
            </View>
            {statement.length === 0 ? <EmptyState title="No account activity" description="Credit transactions and allocated payments will appear here." /> : null}
            {statement.map((entry) => (
              <View key={entry.id} style={styles.statementRow}>
                <View style={styles.customerCopy}>
                  <Text style={styles.customerName}>{entry.entry_type.replace('_', ' ').toUpperCase()}</Text>
                  <Text style={styles.detail}>{entry.sale_reference ?? entry.payment_reference ?? 'Account adjustment'} · {formatDate(entry.created_at)}</Text>
                  {entry.note ? <Text style={styles.detail}>{entry.note}</Text> : null}
                </View>
                <Text style={[styles.statementAmount, Number(entry.amount) < 0 ? styles.creditPaymentAmount : null]}>
                  {Number(entry.amount) < 0 ? '−' : ''}{formatMoney(Math.abs(Number(entry.amount)))}
                </Text>
              </View>
            ))}
            <View style={styles.actions}><Button title="Close" variant="secondary" onPress={() => setStatementCustomer(null)} /></View>
          </View>
        </View>
      </Modal>

      <Modal visible={paymentCustomer !== null} transparent animationType="fade" onRequestClose={() => setPaymentCustomer(null)}>
        <View style={styles.backdrop}>
          <View style={styles.modal}>
            <Text style={styles.modalTitle}>Record account payment</Text>
            <Text style={styles.modalDescription}>{paymentCustomer?.name} · Outstanding {formatMoney(payCustomer?.outstanding_balance)}. Payments are allocated oldest outstanding sale first.</Text>
            {error ? <ErrorNotice error={error} /> : null}
            <Controller control={paymentForm.control} name="amount" render={({ field }) => <Field label="Payment amount (UGX)" value={field.value} onChangeText={field.onChange} error={paymentForm.formState.errors.amount?.message} keyboardType="decimal-pad" placeholder="0.00" />} />
            {exceedsBalance ? <Notice variant="warning">Payment cannot exceed the current outstanding balance.</Notice> : null}
            <Controller control={paymentForm.control} name="method" render={({ field }) => (
              <SelectField label="Payment method" value={field.value} onChange={field.onChange} options={[
                { label: 'Cash', value: 'cash' },
                { label: 'Mobile money', value: 'mobile_money' },
                { label: 'Card', value: 'card' },
                { label: 'Bank transfer', value: 'bank_transfer' },
              ]} />
            )} />
            <Controller control={paymentForm.control} name="paymentReference" render={({ field }) => <Field label="Payment reference (optional)" value={field.value ?? ''} onChangeText={field.onChange} error={paymentForm.formState.errors.paymentReference?.message} placeholder="Mobile money or bank reference" />} />
            <View style={styles.actions}>
              <Button title="Cancel" variant="secondary" onPress={() => setPaymentCustomer(null)} />
              <Button title="Record payment" onPress={paymentForm.handleSubmit(recordPayment)} loading={busy} disabled={exceedsBalance || statement.length === 0} />
            </View>
          </View>
        </View>
      </Modal>
    </Page>
  );
}

const styles = StyleSheet.create({
  customerRow: { minHeight: 76, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 12, paddingVertical: 13, borderTopWidth: 1, borderTopColor: '#EEF1EF' },
  avatar: { width: 40, height: 40, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: '#E8F2ED' },
  avatarText: { color: theme.color.primary, fontSize: 15, fontWeight: '800' },
  customerCopy: { flex: 1, minWidth: 170 },
  customerName: { color: theme.color.ink, fontSize: 12, fontWeight: '700' },
  detail: { color: '#819189', fontSize: 10, lineHeight: 15, marginTop: 4 },
  balanceColumn: { minWidth: 105 },
  moneyLabel: { color: '#85958D', fontSize: 9, marginBottom: 4 },
  balance: { color: theme.color.ink, fontSize: 11, fontWeight: '700' },
  balanceOutstanding: { color: theme.color.warning },
  customerActions: { flexDirection: 'row', flexWrap: 'wrap', gap: 4 },
  smallButton: { minHeight: 34, paddingHorizontal: 9 },
  backdrop: { flex: 1, backgroundColor: 'rgba(11,33,25,0.55)', alignItems: 'center', justifyContent: 'center', padding: 18 },
  modal: { width: '100%', maxWidth: 610, maxHeight: '93%', backgroundColor: '#FFFFFF', borderRadius: 18, padding: 22 },
  modalTitle: { color: theme.color.ink, fontSize: 19, fontWeight: '800' },
  modalDescription: { color: theme.color.muted, fontSize: 12, lineHeight: 19, marginTop: 5, marginBottom: 15 },
  formRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  flex: { flex: 1, minWidth: 180 },
  actions: { flexDirection: 'row', justifyContent: 'flex-end', flexWrap: 'wrap', gap: 8, marginTop: 15 },
  statementHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 11, borderTopWidth: 1, borderBottomWidth: 1, borderColor: '#EEF1EF' },
  statementRow: { flexDirection: 'row', alignItems: 'center', gap: 12, borderBottomWidth: 1, borderBottomColor: '#EEF1EF', paddingVertical: 10 },
  statementAmount: { color: theme.color.warning, fontSize: 11, fontWeight: '700' },
  creditPaymentAmount: { color: theme.color.primary },
});
