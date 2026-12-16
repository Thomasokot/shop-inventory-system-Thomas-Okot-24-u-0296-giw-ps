import { zodResolver } from '@hookform/resolvers/zod';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { z } from 'zod';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { ActivityIndicator, Modal, Platform, Pressable, ScrollView, Text, View, StyleSheet } from 'react-native';
import { request, ApiError } from '../../src/api';
import { useCan } from '../../src/components/Shell';
import { Badge, Button, Card, EmptyState, ErrorNotice, Field, FilterChips, Heading, Notice, Page, SectionTitle } from '../../src/components/UI';
import { formatMoney, formatQuantity, theme } from '../../src/theme';
import { productSchema } from '../../src/validation';

type ProductValues = z.infer<typeof productSchema>;
type Product = {
  id: number;
  code: string;
  barcode: string | null;
  name: string;
  category_id: number | null;
  category: string | null;
  unit: string;
  average_cost: string;
  selling_price: string;
  reorder_level: string;
  is_active: number;
  on_hand: string;
  is_low_stock: number;
};
type Category = { id: number; name: string };
const emptyValues: ProductValues = {
  name: '', barcode: '', categoryId: '', unit: 'piece',
  averageCost: '0', sellingPrice: '', reorderLevel: '0',
};

export default function ProductsScreen() {
  const canCreate = useCan('products.create');
  const canUpdate = useCan('products.update');
  const canArchive = useCan('products.archive');
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('all');
  const [modal, setModal] = useState<'product' | 'category' | 'scan' | null>(null);
  const [editing, setEditing] = useState<Product | null>(null);
  const [categoryName, setCategoryName] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [notice, setNotice] = useState('');
  const [permission, requestPermission] = useCameraPermissions();

  const { control, handleSubmit, reset, setValue, formState: { errors } } = useForm<ProductValues>({
    resolver: zodResolver(productSchema),
    defaultValues: emptyValues,
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [productResult, categoryResult] = await Promise.all([
        request<{ items: Product[] }>(`/products?limit=100&search=${encodeURIComponent(search)}`),
        request<{ items: Category[] }>('/categories'),
      ]);
      setProducts(productResult.items);
      setCategories(categoryResult.items);
    } catch (reason) {
      setError(reason);
    } finally {
      setLoading(false);
    }
  }, [search]);

  useEffect(() => {
    const timer = setTimeout(() => void loadData(), 250);
    return () => clearTimeout(timer);
  }, [loadData]);

  const visible = useMemo(() => products.filter((product) => {
    if (filter === 'low') return Boolean(product.is_low_stock);
    if (filter === 'archived') return !product.is_active;
    return product.is_active;
  }), [filter, products]);

  function openCreate() {
    setEditing(null);
    reset(emptyValues);
    setModal('product');
  }

  function openEdit(product: Product) {
    setEditing(product);
    reset({
      name: product.name,
      barcode: product.barcode ?? '',
      categoryId: product.category_id ? String(product.category_id) : '',
      unit: product.unit,
      averageCost: product.average_cost,
      sellingPrice: product.selling_price,
      reorderLevel: product.reorder_level,
    });
    setModal('product');
  }

  async function saveProduct(values: ProductValues) {
    setSaving(true);
    setError(null);
    try {
      const { averageCost, ...editableValues } = values;
      const body = {
        ...(editing ? editableValues : { ...editableValues, averageCost }),
        categoryId: values.categoryId || null,
        barcode: values.barcode || null,
      };
      if (editing) {
        await request(`/products/${editing.id}`, { method: 'PATCH', body });
      } else {
        await request('/products', { method: 'POST', body });
      }
      setModal(null);
      setNotice(editing ? 'Product details updated.' : 'Product added to the catalogue.');
      await loadData();
    } catch (reason) {
      setError(reason);
    } finally {
      setSaving(false);
    }
  }

  async function archive(product: Product) {
    setSaving(true);
    setError(null);
    try {
      await request(`/products/${product.id}/archive`, { method: 'POST', body: {} });
      setNotice(`${product.name} has been archived. Its history was retained.`);
      await loadData();
    } catch (reason) {
      setError(reason);
    } finally {
      setSaving(false);
    }
  }

  async function saveCategory() {
    setSaving(true);
    setError(null);
    try {
      await request('/categories', { method: 'POST', body: { name: categoryName } });
      setCategoryName('');
      setModal('product');
      setNotice('Product category added.');
      await loadData();
    } catch (reason) {
      setError(reason);
    } finally {
      setSaving(false);
    }
  }

  async function openScanner() {
    if (Platform.OS === 'web') {
      setNotice('Barcode scanning requires a camera-capable mobile device. You can enter the code manually.');
      return;
    }
    if (!permission?.granted) {
      const response = await requestPermission();
      if (!response.granted) {
        setError(new ApiError('Camera access was not granted. Enter the barcode manually instead.', { code: 'camera_permission_denied' }));
        return;
      }
    }
    setModal('scan');
  }

  function handleBarcode(event: { data: string }) {
    setValue('barcode', event.data, { shouldValidate: true });
    setModal('product');
  }

  return (
    <Page>
      <Heading
        eyebrow="Shop management"
        title="Products & inventory"
        description="Manage your catalogue, prices and current shop stock."
        action={canCreate ? <Button title="Add product" onPress={openCreate} /> : null}
      />
      {notice ? <Notice variant="success">{notice}</Notice> : null}
      {error ? <ErrorNotice error={error} onRetry={() => void loadData()} /> : null}
      <Card>
        <SectionTitle title="Shop catalogue" description={`${products.length} active and archived products`} />
        <Field label="Search products" value={search} onChangeText={setSearch} placeholder="Search name, product code or barcode" autoCapitalize="none" />
        <FilterChips value={filter} onChange={setFilter} options={[
          { label: 'Active', value: 'all' },
          { label: 'Low stock', value: 'low' },
          { label: 'Archived', value: 'archived' },
        ]} />
        {loading && products.length === 0 ? <ActivityIndicator color={theme.color.primary} style={styles.loading} /> : null}
        {!loading && visible.length === 0 ? (
          <EmptyState title={filter === 'low' ? 'Stock levels look good' : 'No products found'} description={filter === 'low' ? 'No active products are currently at or below their reorder level.' : 'Try a different search, or add your first product.'} action={filter !== 'archived' && canCreate ? <Button title="Add product" onPress={openCreate} variant="secondary" /> : null} />
        ) : null}
        {visible.map((product) => (
          <View key={product.id} style={styles.productRow}>
            <View style={styles.productIdentity}>
              <View style={styles.productIcon}><Text style={styles.productIconText}>{product.name.charAt(0).toUpperCase()}</Text></View>
              <View style={styles.productCopy}>
                <View style={styles.titleRow}>
                  <Text style={styles.productName}>{product.name}</Text>
                  {product.is_low_stock ? <Badge variant="warning">Reorder</Badge> : null}
                  {!product.is_active ? <Badge>Archived</Badge> : null}
                </View>
                <Text style={styles.secondaryText}>{product.code}{product.barcode ? ` · ${product.barcode}` : ''}{product.category ? ` · ${product.category}` : ''}</Text>
              </View>
            </View>
            <View style={styles.stockColumn}>
              <Text style={styles.stockValue}>{formatQuantity(product.on_hand, product.unit)}</Text>
              <Text style={styles.stockDetail}>Reorder at {formatQuantity(product.reorder_level, product.unit)}</Text>
            </View>
            <View style={styles.priceColumn}>
              <Text style={styles.priceValue}>{formatMoney(product.selling_price)}</Text>
              <Text style={styles.stockDetail}>Unit sale price</Text>
            </View>
            <View style={styles.productActions}>
              {product.is_active && canUpdate ? <Button title="Edit" variant="secondary" onPress={() => openEdit(product)} style={styles.smallButton} /> : null}
              {product.is_active && canArchive ? <Button title="Archive" variant="quiet" onPress={() => void archive(product)} style={styles.smallButton} /> : null}
            </View>
          </View>
        ))}
      </Card>

      <Modal visible={modal === 'product'} transparent animationType="fade" onRequestClose={() => setModal(null)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeading}>
              <View style={{ flex: 1 }}>
                <Text style={styles.modalTitle}>{editing ? 'Edit product' : 'Add a product'}</Text>
                <Text style={styles.modalDescription}>Set the product’s catalogue details and pricing.</Text>
              </View>
              <Pressable onPress={() => setModal(null)} accessibilityRole="button"><Text style={styles.closeText}>Close</Text></Pressable>
            </View>
            <ScrollView style={styles.productFormScroll} contentContainerStyle={styles.productFormContent} keyboardShouldPersistTaps="handled">
              {error ? <ErrorNotice error={error} /> : null}
              <View style={styles.fieldGroup}>
                <Text style={styles.generatedCodeLabel}>Product code</Text>
                <Text style={styles.generatedCode}>{editing ? editing.code : 'Assigned automatically when saved'}</Text>
              </View>
              <View style={styles.formGrid}>
                <Controller control={control} name="name" render={({ field }) => <Field label="Product name" value={field.value} onChangeText={field.onChange} error={errors.name?.message} placeholder="e.g. Disposable face masks" />} />
                <Controller control={control} name="barcode" render={({ field }) => (
                  <View style={styles.barcodeField}>
                    <Field label="Barcode (optional)" value={field.value ?? ''} onChangeText={field.onChange} error={errors.barcode?.message} placeholder="Scan or enter a barcode" autoCapitalize="none" style={styles.flexField} />
                    <Button title="Scan" variant="secondary" onPress={() => void openScanner()} style={styles.scanButton} />
                  </View>
                )} />
                <Controller control={control} name="unit" render={({ field }) => <Field label="Unit" value={field.value} onChangeText={field.onChange} error={errors.unit?.message} placeholder="piece, box, litre" />} />
                <Controller control={control} name="categoryId" render={({ field }) => (
                  <View style={styles.fieldGroup}>
                    <Field label="Category (optional)" value={categories.find((category) => String(category.id) === field.value)?.name ?? ''} editable={false} placeholder={categories.length ? 'Select category below' : 'No categories yet'} />
                    {categories.length ? (
                      <View style={styles.categoryOptions}>
                        {categories.map((category) => (
                          <Pressable key={category.id} onPress={() => field.onChange(field.value === String(category.id) ? '' : String(category.id))} style={[styles.categoryChip, field.value === String(category.id) ? styles.categoryChipActive : null]}>
                            <Text style={[styles.categoryChipText, field.value === String(category.id) ? styles.categoryChipTextActive : null]}>{category.name}</Text>
                          </Pressable>
                        ))}
                        {field.value ? <Button title="Clear" variant="quiet" onPress={() => field.onChange('')} /> : null}
                      </View>
                    ) : null}
                    <Button title="+ Add category" variant="quiet" onPress={() => setModal('category')} />
                  </View>
                )} />
                {!editing ? <Controller control={control} name="averageCost" render={({ field }) => <Field label="Initial average cost (UGX)" value={field.value} onChangeText={field.onChange} error={errors.averageCost?.message} keyboardType="decimal-pad" placeholder="0.00" />} /> : null}
                <Controller control={control} name="sellingPrice" render={({ field }) => <Field label="Selling price (UGX)" value={field.value} onChangeText={field.onChange} error={errors.sellingPrice?.message} keyboardType="decimal-pad" placeholder="0.00" />} />
                <Controller control={control} name="reorderLevel" render={({ field }) => <Field label="Reorder level" value={field.value} onChangeText={field.onChange} error={errors.reorderLevel?.message} keyboardType="decimal-pad" placeholder="0" />} />
              </View>
              <Notice variant="info">Stock changes through goods receipts, approved counts, sales and audited corrections—not product editing. Average cost is recalculated from receipts and cannot be edited here.</Notice>
            </ScrollView>
            <View style={styles.modalActions}>
              <Button title="Cancel" variant="secondary" onPress={() => setModal(null)} />
              <Button title={editing ? 'Save changes' : 'Add product'} onPress={handleSubmit(saveProduct)} loading={saving} />
            </View>
          </View>
        </View>
      </Modal>

      <Modal visible={modal === 'category'} transparent animationType="fade" onRequestClose={() => setModal('product')}>
        <View style={styles.modalBackdrop}>
          <View style={styles.smallModal}>
            <Text style={styles.modalTitle}>New category</Text>
            <Text style={styles.modalDescription}>Add a category to organize your shop products.</Text>
            <Field label="Category name" value={categoryName} onChangeText={setCategoryName} placeholder="e.g. Protective equipment" />
            <View style={styles.modalActions}>
              <Button title="Back" variant="secondary" onPress={() => setModal('product')} />
              <Button title="Add category" onPress={() => void saveCategory()} loading={saving} disabled={!categoryName.trim()} />
            </View>
          </View>
        </View>
      </Modal>

      <Modal visible={modal === 'scan'} transparent animationType="slide" onRequestClose={() => setModal('product')}>
        <View style={styles.modalBackdrop}>
          <View style={styles.scannerModal}>
            <View style={styles.modalHeading}>
              <Text style={styles.modalTitle}>Scan product barcode</Text>
              <Pressable onPress={() => setModal('product')} accessibilityRole="button"><Text style={styles.closeText}>Close</Text></Pressable>
            </View>
            <Text style={styles.modalDescription}>Point your camera at a product barcode. The code will fill in automatically.</Text>
            {Platform.OS !== 'web' ? (
              <CameraView
                style={styles.camera}
                barcodeScannerSettings={{ barcodeTypes: ['ean13', 'ean8', 'upc_a', 'upc_e', 'code128', 'code39'] }}
                onBarcodeScanned={handleBarcode}
              />
            ) : null}
          </View>
        </View>
      </Modal>
    </Page>
  );
}

const styles = StyleSheet.create({
  loading: { padding: 28 },
  productRow: { minHeight: 75, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 12, borderTopWidth: 1, borderTopColor: '#EEF1EF', paddingVertical: 11 },
  productIdentity: { flexDirection: 'row', alignItems: 'center', gap: 10, flex: 2, minWidth: 215 },
  productIcon: { width: 38, height: 38, borderRadius: 13, backgroundColor: '#EDF3EE', alignItems: 'center', justifyContent: 'center' },
  productIconText: { color: theme.color.primary, fontWeight: '800', fontSize: 13 },
  productCopy: { flex: 1 },
  titleRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 },
  productName: { color: theme.color.ink, fontSize: 12, fontWeight: '700' },
  secondaryText: { color: '#819189', fontSize: 10, marginTop: 4 },
  stockColumn: { minWidth: 120 },
  stockValue: { color: theme.color.ink, fontSize: 12, fontWeight: '700' },
  stockDetail: { color: '#819189', fontSize: 10, marginTop: 4 },
  priceColumn: { minWidth: 110 },
  priceValue: { color: theme.color.ink, fontSize: 12, fontWeight: '700' },
  productActions: { flexDirection: 'row', gap: 3 },
  smallButton: { minHeight: 36, paddingHorizontal: 10 },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(11, 33, 25, 0.55)', justifyContent: 'center', alignItems: 'center', padding: 18 },
  modalCard: { width: '100%', maxWidth: 740, maxHeight: '93%', flexDirection: 'column', backgroundColor: '#FFFFFF', borderRadius: 18, padding: 22 },
  smallModal: { width: '100%', maxWidth: 420, backgroundColor: '#FFFFFF', borderRadius: 18, padding: 22 },
  modalHeading: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 16, marginBottom: 16 },
  modalTitle: { color: theme.color.ink, fontSize: 19, fontWeight: '800' },
  modalDescription: { color: theme.color.muted, fontSize: 12, lineHeight: 19, marginTop: 5, marginBottom: 14 },
  closeText: { color: theme.color.primary, fontWeight: '700', fontSize: 12 },
  productFormScroll: { flexShrink: 1 },
  productFormContent: { gap: 12 },
  formGrid: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 14 },
  fieldGroup: { flexGrow: 1, flexBasis: 225, marginBottom: 15 },
  generatedCodeLabel: { color: theme.color.ink, fontSize: 12, fontWeight: '700', marginBottom: 7 },
  generatedCode: { minHeight: 48, borderWidth: 1, borderColor: theme.color.border, borderRadius: theme.radius.medium, backgroundColor: '#F3F6F4', color: theme.color.muted, fontSize: 14, paddingHorizontal: 12, paddingVertical: 14 },
  categoryOptions: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: -7, marginBottom: 6 },
  categoryChip: { borderWidth: 1, borderColor: theme.color.border, borderRadius: 18, paddingHorizontal: 9, paddingVertical: 5 },
  categoryChipActive: { backgroundColor: theme.color.primary, borderColor: theme.color.primary },
  categoryChipText: { color: theme.color.ink, fontSize: 11 },
  categoryChipTextActive: { color: '#FFFFFF', fontWeight: '700' },
  barcodeField: { flexGrow: 1, flexBasis: 300, flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  flexField: { flex: 1 },
  scanButton: { marginTop: 23, minHeight: 48 },
  modalActions: { flexDirection: 'row', justifyContent: 'flex-end', flexWrap: 'wrap', gap: 9, marginTop: 16 },
  scannerModal: { width: '100%', maxWidth: 520, backgroundColor: '#FFFFFF', borderRadius: 18, padding: 20 },
  camera: { height: 370, borderRadius: 13, overflow: 'hidden', backgroundColor: '#172B27' },
});
