import { zodResolver } from '@hookform/resolvers/zod';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { z } from 'zod';
import { Button, Card, EmptyState, ErrorNotice, Field, Heading, Notice, Page, SectionTitle } from '../../src/components/UI';
import { request } from '../../src/api';
import { useCan } from '../../src/components/Shell';
import { supplierSchema } from '../../src/validation';
import { Badge } from '../../src/components/UI';
import { ActivityIndicator, Modal, Pressable, Text, View, StyleSheet } from 'react-native';
import { theme } from '../../src/theme';

type SupplierValues = z.infer<typeof supplierSchema>;
type Supplier = {
  id: number;
  name: string;
  contact_name: string | null;
  phone: string | null;
  email: string | null;
  address: string | null;
  is_active: number;
};
const defaults: SupplierValues = { name: '', contactName: '', phone: '', email: '', address: '' };

export default function SuppliersScreen() {
  const canCreate = useCan('suppliers.create');
  const canUpdate = useCan('suppliers.update');
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [search, setSearch] = useState('');
  const [showInactive, setShowInactive] = useState(false);
  const [editing, setEditing] = useState<Supplier | null>(null);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [success, setSuccess] = useState('');
  const { control, handleSubmit, reset, formState: { errors } } = useForm<SupplierValues>({
    resolver: zodResolver(supplierSchema),
    defaultValues: defaults,
  });

  const load = useCallback(async () => {
    setBusy(true);
    setError(null);
    try {
      const result = await request<{ items: Supplier[] }>('/suppliers?limit=100');
      setSuppliers(result.items);
    } catch (reason) {
      setError(reason);
    } finally {
      setBusy(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const visible = useMemo(() => suppliers.filter((supplier) => {
    const searchMatches = `${supplier.name} ${supplier.contact_name ?? ''} ${supplier.phone ?? ''} ${supplier.email ?? ''}`
      .toLowerCase().includes(search.toLowerCase());
    return searchMatches && (showInactive || Boolean(supplier.is_active));
  }), [search, showInactive, suppliers]);

  function create() {
    setEditing(null);
    reset(defaults);
    setOpen(true);
  }

  function edit(supplier: Supplier) {
    setEditing(supplier);
    reset({
      name: supplier.name,
      contactName: supplier.contact_name ?? '',
      phone: supplier.phone ?? '',
      email: supplier.email ?? '',
      address: supplier.address ?? '',
    });
    setOpen(true);
  }

  async function submit(values: SupplierValues) {
    setBusy(true);
    setError(null);
    try {
      const body = {
        name: values.name,
        contactName: values.contactName || null,
        phone: values.phone || null,
        email: values.email || null,
        address: values.address || null,
      };
      if (editing) await request(`/suppliers/${editing.id}`, { method: 'PATCH', body });
      else await request('/suppliers', { method: 'POST', body });
      setOpen(false);
      setSuccess(editing ? 'Supplier updated.' : 'Supplier added.');
      await load();
    } catch (reason) {
      setError(reason);
    } finally {
      setBusy(false);
    }
  }

  async function toggleActive(supplier: Supplier) {
    setBusy(true);
    setError(null);
    try {
      await request(`/suppliers/${supplier.id}`, {
        method: 'PATCH',
        body: { isActive: !supplier.is_active },
      });
      setSuccess(supplier.is_active ? 'Supplier deactivated; historical receipts are retained.' : 'Supplier reactivated.');
      await load();
    } catch (reason) {
      setError(reason);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Page>
      <Heading
        eyebrow="Procurement"
        title="Suppliers"
        description="Keep supplier contact details current and link incoming goods to their source."
        action={canCreate ? <Button title="Add supplier" onPress={create} /> : null}
      />
      {success ? <Notice variant="success">{success}</Notice> : null}
      {error ? <ErrorNotice error={error} onRetry={() => void load()} /> : null}
      <Card>
        <SectionTitle title="Supplier directory" description={`${suppliers.length} suppliers`} />
        <Field label="Search suppliers" value={search} onChangeText={setSearch} placeholder="Name, contact person, phone or email" />
        <View style={styles.filter}>
          <Pressable onPress={() => setShowInactive(false)} style={[styles.filterChip, !showInactive ? styles.filterActive : null]}>
            <Text style={[styles.filterText, !showInactive ? styles.filterTextActive : null]}>Active</Text>
          </Pressable>
          <Pressable onPress={() => setShowInactive(true)} style={[styles.filterChip, showInactive ? styles.filterActive : null]}>
            <Text style={[styles.filterText, showInactive ? styles.filterTextActive : null]}>Include inactive</Text>
          </Pressable>
          {busy ? <ActivityIndicator color={theme.color.primary} /> : null}
        </View>
        {!busy && visible.length === 0 ? (
          <EmptyState title={search ? 'No matching suppliers' : 'No suppliers yet'} description={search ? 'Try another supplier name or contact detail.' : 'Add a supplier before recording a delivery.'} action={!search && canCreate ? <Button title="Add supplier" onPress={create} variant="secondary" /> : null} />
        ) : null}
        {visible.map((supplier) => (
          <View key={supplier.id} style={styles.row}>
            <View style={styles.avatar}><Text style={styles.avatarText}>{supplier.name.charAt(0).toUpperCase()}</Text></View>
            <View style={styles.copy}>
              <View style={styles.titleLine}>
                <Text style={styles.name}>{supplier.name}</Text>
                {!supplier.is_active ? <Badge variant="warning">Inactive</Badge> : null}
              </View>
              {supplier.contact_name ? <Text style={styles.detail}>{supplier.contact_name}</Text> : null}
              <Text style={styles.detail}>{supplier.phone || supplier.email || 'No contact information added'}</Text>
              {supplier.address ? <Text style={styles.detail}>{supplier.address}</Text> : null}
            </View>
            {canUpdate ? <View style={styles.actions}>
              <Button title="Edit" variant="secondary" onPress={() => edit(supplier)} style={styles.smallButton} />
              <Button title={supplier.is_active ? 'Deactivate' : 'Reactivate'} variant="quiet" onPress={() => void toggleActive(supplier)} style={styles.smallButton} />
            </View> : null}
          </View>
        ))}
      </Card>
      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <View style={styles.backdrop}>
          <View style={styles.modal}>
            <Text style={styles.modalTitle}>{editing ? 'Edit supplier' : 'Add a supplier'}</Text>
            <Text style={styles.modalDescription}>Supplier details are associated with goods receipts.</Text>
            <Controller control={control} name="name" render={({ field }) => <Field label="Supplier or company name" value={field.value} onChangeText={field.onChange} error={errors.name?.message} placeholder="e.g. Northern Medical Supplies" />} />
            <View style={styles.formRow}>
              <Controller control={control} name="contactName" render={({ field }) => <Field style={styles.flex} label="Contact person" value={field.value ?? ''} onChangeText={field.onChange} error={errors.contactName?.message} placeholder="Optional" />} />
              <Controller control={control} name="phone" render={({ field }) => <Field style={styles.flex} label="Phone" value={field.value ?? ''} onChangeText={field.onChange} error={errors.phone?.message} placeholder="+256…" keyboardType="phone-pad" />} />
            </View>
            <Controller control={control} name="email" render={({ field }) => <Field label="Email" value={field.value ?? ''} onChangeText={field.onChange} error={errors.email?.message} placeholder="supplier@example.com" autoCapitalize="none" keyboardType="email-address" />} />
            <Controller control={control} name="address" render={({ field }) => <Field label="Address" value={field.value ?? ''} onChangeText={field.onChange} error={errors.address?.message} placeholder="Optional" />} />
            <View style={styles.modalActions}>
              <Button title="Cancel" variant="secondary" onPress={() => setOpen(false)} />
              <Button title={editing ? 'Save changes' : 'Add supplier'} onPress={handleSubmit(submit)} loading={busy} />
            </View>
          </View>
        </View>
      </Modal>
    </Page>
  );
}

const styles = StyleSheet.create({
  filter: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 12 },
  filterChip: { borderRadius: 22, paddingVertical: 7, paddingHorizontal: 12, backgroundColor: '#EEF2EF' },
  filterActive: { backgroundColor: '#E3F0E7' },
  filterText: { color: theme.color.muted, fontSize: 12, fontWeight: '600' },
  filterTextActive: { color: theme.color.primaryDark },
  row: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 12, borderTopWidth: 1, borderTopColor: '#EEF1EF', paddingVertical: 14 },
  avatar: { width: 40, height: 40, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: '#EAF2EC' },
  avatarText: { color: theme.color.primary, fontSize: 15, fontWeight: '800' },
  copy: { flex: 1, minWidth: 210 },
  titleLine: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  name: { color: theme.color.ink, fontSize: 13, fontWeight: '700' },
  detail: { color: '#829189', fontSize: 11, marginTop: 4 },
  actions: { flexDirection: 'row', gap: 5 },
  smallButton: { minHeight: 36, paddingHorizontal: 10 },
  backdrop: { flex: 1, backgroundColor: 'rgba(11, 33, 25, 0.55)', alignItems: 'center', justifyContent: 'center', padding: 18 },
  modal: { width: '100%', maxWidth: 540, backgroundColor: '#FFF', borderRadius: 18, padding: 23 },
  modalTitle: { color: theme.color.ink, fontSize: 19, fontWeight: '800' },
  modalDescription: { color: theme.color.muted, fontSize: 12, lineHeight: 19, marginTop: 6, marginBottom: 15 },
  formRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  flex: { flex: 1, minWidth: 170 },
  modalActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 9, marginTop: 8 },
});
