import { useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'expo-router';
import { z } from 'zod';
import { ApiError, request } from '../../src/api';
import { useCan } from '../../src/components/Shell';
import { Badge, Button, Card, EmptyState, ErrorNotice, Field, Heading, Notice, Page, SectionTitle, SelectField } from '../../src/components/UI';
import { formatMoney, formatQuantity, theme } from '../../src/theme';
import { saleSchema } from '../../src/validation';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { Modal, Platform, Pressable, ScrollView, Text, View, StyleSheet } from 'react-native';
import { zodResolver } from '@hookform/resolvers/zod';
import { Controller, useForm } from 'react-hook-form';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';

type SaleValues = z.infer<typeof saleSchema>;
type Product = { id: number; code: string; barcode: string | null; name: string; unit: string; on_hand: string; selling_price: string; is_low_stock: number };
type Customer = { id: number; name: string; customer_type: string; organization_name: string | null; contact_name: string | null; billing_address: string | null; phone: string | null; email: string | null; credit_limit: string; outstanding_balance: string; is_active: number };
type Sale = { id: number; reference: string; document_type: string; invoice_reference: string | null; billing_name: string | null; billing_organization: string | null; billing_contact_name: string | null; billing_address: string | null; billing_phone: string | null; billing_email: string | null; created_at: string; total: string; subtotal: string; tax: string; discount: string; items: { product_name: string; unit: string; quantity: string; unit_price: string; line_total: string }[]; payments: { method: string; amount: string }[] };
type CartLine = { product: Product; quantity: string };
type QuoteLine = { productId: number; product_name?: string; name?: string; unit?: string; quantity?: string; lineTotal?: string; unitPrice?: string; line_total?: string; unit_price?: string };
type SaleQuote = {
  items: QuoteLine[];
  subtotal: string;
  discount: string;
  taxRatePercent: string;
  tax: string;
  total: string;
};
type SavedQuote = { id: number; reference: string; customer_id: number | null; customer_name: string; customer_type?: string; organization_name?: string | null; contact_name?: string | null; phone?: string | null; email?: string | null; billing_address?: string | null; status: string; valid_until: string; subtotal?: string; discount?: string; taxRatePercent?: string; tax_rate_percent?: string; tax?: string; total: string; created_at?: string; items?: QuoteLine[] };

function newIdempotencyKey(): string {
  return `sale-${Date.now()}-${Math.random().toString(36).slice(2, 14)}`;
}

export default function PosScreen() {
  const router = useRouter();
  const canSell = useCan('sales.create');
  const canDiscount = useCan('sales.discount');
  const canReadSales = useCan('sales.read');
  const canCreateCustomers = useCan('customers.create');
  const [products, setProducts] = useState<Product[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [cart, setCart] = useState<CartLine[]>([]);
  const [search, setSearch] = useState('');
  const [cartQuantity, setCartQuantity] = useState('1');
  const [filter, setFilter] = useState('');
  const [discount, setDiscount] = useState('');
  const [sale, setSale] = useState<Sale | null>(null);
  const [quote, setQuote] = useState<SaleQuote | null>(null);
  const [savedQuotes, setSavedQuotes] = useState<SavedQuote[]>([]);
  const [conversionQuote, setConversionQuote] = useState<SavedQuote | null>(null);
  const [documentType, setDocumentType] = useState<'receipt' | 'invoice' | 'quotation'>('receipt');
  const [clientMode, setClientMode] = useState<'walk-in' | 'existing' | 'new'>('walk-in');
  const [clientDetails, setClientDetails] = useState({
    customerType: 'individual',
    name: '',
    organizationName: '',
    contactName: '',
    phone: '',
    email: '',
    billingAddress: '',
  });
  const [saveCustomer, setSaveCustomer] = useState(false);
  const [quotedFingerprint, setQuotedFingerprint] = useState('');
  const [quoting, setQuoting] = useState(false);
  const [cashSession, setCashSession] = useState<{ id: number; reference: string } | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [reviewOpen, setReviewOpen] = useState(false);
  const [retryReview, setRetryReview] = useState(false);
  const [permission, requestPermission] = useCameraPermissions();
  const [scannerOpen, setScannerOpen] = useState(false);
  const [idempotencyKey, setIdempotencyKey] = useState(newIdempotencyKey);
  const { control, handleSubmit, reset, watch, setValue, formState: { errors } } = useForm<SaleValues>({
    resolver: zodResolver(saleSchema),
    defaultValues: { paymentMethod: 'cash', customerId: '' },
  });
  const selectedMethod = watch('paymentMethod');
  const selectedCustomer = watch('customerId');

  const loadData = useCallback(async () => {
    setBusy(true);
    setError(null);
    try {
      const [productResult, customerResult, cashResult, quoteResult] = await Promise.all([
        request<{ items: Product[] }>('/products?limit=100'),
        request<{ items: Customer[] }>('/customers?limit=100'),
        request<{ items: { id: number; reference: string; status: string }[] }>('/cash/sessions?limit=10'),
        canReadSales ? request<{ items: SavedQuote[] }>('/quotes?limit=100') : Promise.resolve({ items: [] }),
      ]);
      setProducts(productResult.items.filter((product) => Number(product.on_hand) > 0));
      setCustomers(customerResult.items.filter((customer) => customer.is_active));
      const current = cashResult.items.find((session) => session.status === 'open');
      setCashSession(current ? { id: current.id, reference: current.reference } : null);
      setSavedQuotes(quoteResult.items);
    } catch (reason) {
      setError(reason);
    } finally {
      setBusy(false);
    }
  }, [canReadSales]);

  useEffect(() => { void loadData(); }, [loadData]);

  const visibleProducts = useMemo(() => products.filter((product) =>
    `${product.name} ${product.code} ${product.barcode ?? ''}`.toLowerCase().includes(search.toLowerCase()),
  ), [products, search]);

  const selected = products.find((product) => String(product.id) === filter) ?? null;
  const selectedCustomerRecord = customers.find((customer) => String(customer.id) === selectedCustomer);
  const customerRequired = documentType === 'invoice' || documentType === 'quotation' || selectedMethod === 'credit';
  const hasClientDetails = Boolean(clientDetails.name.trim())
    && (clientDetails.customerType !== 'organization' || Boolean(clientDetails.organizationName.trim()));
  const clientDetailsIssue = clientMode !== 'new' ? null
    : !clientDetails.name.trim() ? 'Enter a client or account name to continue.'
      : clientDetails.customerType === 'organization' && !clientDetails.organizationName.trim()
        ? 'Enter the company or organization name to continue.'
        : null;
  const reviewClient = conversionQuote
    ? `${conversionQuote.organization_name || conversionQuote.customer_name}${conversionQuote.contact_name ? ` · ${conversionQuote.contact_name}` : ''}`
    : clientMode === 'existing'
      ? selectedCustomerRecord
        ? `${selectedCustomerRecord.organization_name || selectedCustomerRecord.name}${selectedCustomerRecord.contact_name ? ` · ${selectedCustomerRecord.contact_name}` : ''}`
        : 'Choose a customer'
      : clientMode === 'new'
        ? `${clientDetails.organizationName || clientDetails.name}${clientDetails.contactName ? ` · ${clientDetails.contactName}` : ''}`
        : 'Walk-in';
  const clientSelectionValid = conversionQuote
    ? !(selectedMethod === 'credit' && conversionQuote.customer_id === null)
    : customerRequired
      ? (clientMode === 'existing' && Boolean(selectedCustomer)) || (clientMode === 'new' && hasClientDetails)
      : clientMode === 'walk-in' || (clientMode === 'existing' && Boolean(selectedCustomer)) || (clientMode === 'new' && hasClientDetails);
  const quoteBody = useMemo(() => ({
    discount: canDiscount ? discount || '0.00' : '0.00',
    items: cart.map((line) => ({ productId: line.product.id, quantity: line.quantity })),
  }), [canDiscount, cart, discount]);
  const quoteFingerprint = JSON.stringify(quoteBody);
  const quoteReady = quote !== null && quoteFingerprint === quotedFingerprint && !quoting;
  const total = conversionQuote?.total ?? (quoteReady ? quote.total : '0.00');
  const cashierPayment = selectedMethod === 'credit' ? '0.00' : total;
  const creditPayment = selectedMethod === 'credit' ? total : '0.00';
  const remainingCredit = selectedCustomerRecord
    ? Number(selectedCustomerRecord.credit_limit) - Number(selectedCustomerRecord.outstanding_balance)
    : 0;
  const pendingCredit = Number(creditPayment);
  const exceedsCreditLimit = selectedMethod === 'credit' && pendingCredit > remainingCredit;

  useEffect(() => {
    let active = true;
    setQuote(null);
    setQuotedFingerprint('');
    if (cart.length === 0 || !canSell) {
      setQuote(null);
      setQuoting(false);
      return () => { active = false; };
    }

    setQuoting(true);
    setError(null);
    const timer = setTimeout(() => {
      void request<SaleQuote>('/sales/quote', {
        method: 'POST',
        body: quoteBody,
      }).then((result) => {
        if (active) {
          setQuote(result);
          setQuotedFingerprint(quoteFingerprint);
        }
      }).catch((reason: unknown) => {
        if (active) {
          setQuote(null);
          setError(reason);
        }
      }).finally(() => {
        if (active) setQuoting(false);
      });
    }, 250);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [canSell, quoteBody, quoteFingerprint, cart.length]);

  function addProduct(product: Product, quantity: string) {
    setConversionQuote(null);
    const value = Number(quantity);
    if (!Number.isFinite(value) || value <= 0) {
      setError(new Error('Enter a quantity greater than zero.'));
      return;
    }
    if (value > Number(product.on_hand)) {
      setError(new Error(`Only ${formatQuantity(product.on_hand, product.unit)} is available.`));
      return;
    }
    setCart((current) => {
      const existing = current.find((line) => line.product.id === product.id);
      if (existing) {
        const nextQuantity = Number(existing.quantity) + value;
        if (nextQuantity > Number(product.on_hand)) {
          setError(new Error(`Only ${formatQuantity(product.on_hand, product.unit)} is available.`));
          return current;
        }
        return current.map((line) => line.product.id === product.id
          ? { ...line, quantity: nextQuantity.toString() }
          : line);
      }
      return [...current, { product, quantity: value.toString() }];
    });
    setFilter('');
    setCartQuantity('1');
    setError(null);
  }

  function changeQuantity(productId: number, quantity: string) {
    if (quantity.trim() === '' || quantity === '0') {
      setCart((current) => current.filter((line) => line.product.id !== productId));
      return;
    }
    const product = products.find((entry) => entry.id === productId);
    const next = Number(quantity);
    if (product && next > Number(product.on_hand)) {
      setError(new Error(`Only ${formatQuantity(product.on_hand, product.unit)} is available.`));
      return;
    }
    if (Number.isFinite(next) && next > 0) {
      setCart((current) => current.map((line) => line.product.id === productId ? { ...line, quantity } : line));
      setError(null);
    }
  }

  async function openBarcodeScanner() {
    if (Platform.OS === 'web') {
      setNotice('Barcode scanning is available on camera-capable mobile devices. Search for the code manually on web.');
      return;
    }
    if (!permission?.granted) {
      const response = await requestPermission();
      if (!response.granted) {
        setError(new Error('Camera permission is needed to scan. Enter the product name or code instead.'));
        return;
      }
    }
    setScannerOpen(true);
  }

  function onBarcode(event: { data: string }) {
    const matching = products.find((product) => product.barcode === event.data || product.code === event.data);
    setSearch(event.data);
    setScannerOpen(false);
    if (matching) addProduct(matching, cartQuantity);
    else setNotice(`No product matches barcode ${event.data}. Add or verify its product record first.`);
  }

  function openReview() {
    if (cart.length === 0 && !conversionQuote) {
      setError(new Error('Add at least one product to the sale.'));
      return;
    }
    if (documentType !== 'quotation' && !cashSession) {
      setError(new Error('Open a cash session before completing a sale.'));
      return;
    }
    if (!conversionQuote && !quoteReady) {
      setError(new Error('Wait for the current sale total to finish calculating.'));
      return;
    }
    if (!clientSelectionValid) {
      setError(new Error(selectedMethod === 'credit'
        ? 'Choose an existing customer for a credit sale.'
        : 'Enter client details or choose a customer for this document.'));
      return;
    }
    if (documentType !== 'quotation' && selectedMethod === 'credit' && exceedsCreditLimit) {
      setError(new Error('This sale exceeds the customer’s available credit.'));
      return;
    }
    setError(null);
    setRetryReview(false);
    setReviewOpen(true);
  }

  async function submit(values: SaleValues) {
    if (cart.length === 0 && !conversionQuote) {
      setError(new Error('Add at least one product to the sale.'));
      return;
    }
    if (documentType !== 'quotation' && !cashSession) {
      setError(new Error('Open a cash session before completing a sale.'));
      return;
    }
    if (!conversionQuote && !quoteReady) {
      setError(new Error('Wait for the current sale total to finish calculating.'));
      return;
    }
    if (!clientSelectionValid) {
      setError(new Error(selectedMethod === 'credit'
        ? 'Choose an existing customer for a credit sale.'
        : 'Enter client details or choose a customer for this document.'));
      return;
    }
    if (documentType !== 'quotation' && selectedMethod === 'credit' && exceedsCreditLimit) {
      setError(new Error('This sale exceeds the customer’s available credit.'));
      return;
    }
    setReviewOpen(false);
    setRetryReview(false);
    setBusy(true);
    setError(null);
    try {
      if (documentType === 'quotation') {
        const response = await request<{ quote: SavedQuote }>('/quotes', {
          method: 'POST',
          body: {
            idempotencyKey,
            customerId: clientMode === 'existing' ? Number(values.customerId) : null,
            ...(clientMode === 'new' ? { customerDetails: clientDetails, saveCustomer } : {}),
            discount: canDiscount ? discount || '0.00' : '0.00',
            items: cart.map((line) => ({ productId: line.product.id, quantity: line.quantity })),
          },
        });
        setNotice(`Quotation ${response.quote.reference} saved. Stock was not reserved.`);
        setIdempotencyKey(newIdempotencyKey());
        setCart([]);
        setQuote(null);
        setValue('customerId', '');
        setClientMode('walk-in');
        setClientDetails({ customerType: 'individual', name: '', organizationName: '', contactName: '', phone: '', email: '', billingAddress: '' });
        setSaveCustomer(false);
        await loadData();
        return;
      }

      const path = conversionQuote ? `/quotes/${conversionQuote.id}/convert` : '/sales';
      const body = conversionQuote
        ? {
          idempotencyKey,
          documentType,
          payments: [
            ...(selectedMethod !== 'credit' ? [{ method: selectedMethod, amount: cashierPayment }] : []),
            ...(selectedMethod === 'credit' ? [{ method: 'credit', amount: creditPayment }] : []),
          ],
        }
        : {
          idempotencyKey,
          documentType,
          customerId: clientMode === 'existing' && values.customerId ? Number(values.customerId) : null,
          ...(clientMode === 'new' ? { customerDetails: clientDetails, saveCustomer } : {}),
          discount: canDiscount ? discount || '0.00' : '0.00',
          items: cart.map((line) => ({ productId: line.product.id, quantity: line.quantity })),
          payments: [
            ...(selectedMethod !== 'credit' ? [{ method: selectedMethod, amount: cashierPayment }] : []),
            ...(selectedMethod === 'credit' ? [{ method: 'credit', amount: creditPayment }] : []),
          ],
        };
      const response = await request<{ sale: Sale }>(path, { method: 'POST', body });
      setSale(response.sale);
      setConversionQuote(null);
      setIdempotencyKey(newIdempotencyKey());
      setValue('customerId', '');
      setClientMode('walk-in');
      setClientDetails({ customerType: 'individual', name: '', organizationName: '', contactName: '', phone: '', email: '', billingAddress: '' });
      setSaveCustomer(false);
      await loadData();
    } catch (reason) {
      setError(reason);
      setRetryReview(reason instanceof ApiError && ['network_error', 'invalid_server_response'].includes(reason.code));
    } finally {
      setBusy(false);
    }
  }

  function startNewSale() {
    setSale(null);
    setConversionQuote(null);
    setDocumentType('receipt');
    setCart([]);
    setDiscount('');
    setSearch('');
    setIdempotencyKey(newIdempotencyKey());
    reset({ paymentMethod: 'cash', customerId: '' });
    setClientMode('walk-in');
    setClientDetails({ customerType: 'individual', name: '', organizationName: '', contactName: '', phone: '', email: '', billingAddress: '' });
    setSaveCustomer(false);
  }

  async function loadQuotation(quoteId: number) {
    setBusy(true);
    setError(null);
    try {
      const result = await request<{ quote: SavedQuote }>(`/quotes/${quoteId}`);
      setConversionQuote(result.quote);
      setDocumentType('receipt');
      setValue('customerId', result.quote.customer_id === null ? '' : String(result.quote.customer_id));
      setValue('paymentMethod', 'cash');
      setCart([]);
      setQuote(null);
      setDiscount(result.quote.discount ?? '0.00');
      setNotice(`Review ${result.quote.reference}; prices and available stock are checked again on conversion.`);
    } catch (reason) {
      setError(reason);
    } finally {
      setBusy(false);
    }
  }

  async function printQuotation(quoteId: number) {
    try {
      const result = await request<{ quote: SavedQuote }>(`/quotes/${quoteId}`);
      await Print.printAsync({ html: quotationDocumentHtml(result.quote) });
    } catch (reason) {
      setError(reason);
    }
  }

  async function cancelQuotation(quoteId: number) {
    setBusy(true);
    setError(null);
    try {
      await request(`/quotes/${quoteId}/cancel`, { method: 'POST', body: {} });
      setNotice('Quotation cancelled.');
      await loadData();
    } catch (reason) {
      setError(reason);
    } finally {
      setBusy(false);
    }
  }

  async function printDocument(document: Sale) {
    try {
      if (Platform.OS === 'web') {
        window.print();
        return;
      }
      const html = saleDocumentHtml(document);
      await Print.printAsync({ html });
    } catch (reason) {
      setError(reason);
    }
  }

  async function shareDocument(document: Sale) {
    try {
      if (!(await Sharing.isAvailableAsync())) {
        throw new Error('PDF sharing is not available on this device.');
      }
      const file = await Print.printToFileAsync({ html: saleDocumentHtml(document) });
      await Sharing.shareAsync(file.uri, { mimeType: 'application/pdf', dialogTitle: document.document_type === 'invoice' ? 'Share invoice' : 'Share receipt' });
    } catch (reason) {
      setError(reason);
    }
  }

  if (sale) {
    return (
      <Page>
        <Heading eyebrow="Point of sale" title={sale.document_type === 'invoice' ? 'Invoice issued' : 'Sale complete'} description="The server recorded the transaction and updated shop stock." />
        <Card style={styles.receiptCard}>
          <View style={styles.successCircle}><Text style={styles.successCheck}>✓</Text></View>
          <Text style={styles.successTitle}>{sale.document_type === 'invoice' ? 'Invoice' : 'Receipt'}</Text>
          <Text style={styles.saleReference}>{sale.invoice_reference ?? sale.reference}</Text>
          {sale.billing_organization || sale.billing_name ? <Text style={styles.receiptDetail}>{sale.billing_organization || sale.billing_name}{sale.billing_contact_name ? ` · ${sale.billing_contact_name}` : ''}</Text> : null}
          <Text style={styles.receiptDetail}>{sale.created_at}</Text>
          <View style={styles.receiptLines}>
            {sale.items.map((item, index) => (
              <View key={`${item.product_name}-${index}`} style={styles.receiptRow}>
                <View style={styles.receiptCopy}>
                  <Text style={styles.receiptName}>{item.product_name}</Text>
                  <Text style={styles.receiptDetail}>{formatQuantity(item.quantity, item.unit)} × {formatMoney(item.unit_price)}</Text>
                </View>
                <Text style={styles.receiptAmount}>{formatMoney(item.line_total)}</Text>
              </View>
            ))}
          </View>
          {Number(sale.discount) > 0 ? <SummaryRow label="Discount" value={`−${formatMoney(sale.discount)}`} /> : null}
          {Number(sale.tax) > 0 ? <SummaryRow label="Tax" value={formatMoney(sale.tax)} /> : null}
          <SummaryRow label="Total" value={formatMoney(sale.total)} strong />
          {sale.payments.map((payment, index) => <SummaryRow key={index} label={payment.method.replace('_', ' ')} value={formatMoney(payment.amount)} />)}
          <View style={styles.receiptActions}>
            <Button title="Print document" variant="secondary" onPress={() => void printDocument(sale)} />
            {Platform.OS !== 'web' ? <Button title="Share PDF" variant="secondary" onPress={() => void shareDocument(sale)} /> : null}
            <Button title="Start another sale" onPress={startNewSale} />
            <Button title="Back to overview" variant="secondary" onPress={() => router.replace('/')} />
          </View>
        </Card>
        {error ? <ErrorNotice error={error} /> : null}
      </Page>
    );
  }

  return (
    <Page>
      <Heading eyebrow="Shop counter" title="Point of sale" description="Build a sale with live stock availability and server-calculated totals." />
      {error ? <ErrorNotice error={error} onRetry={retryReview ? openReview : undefined} /> : null}
      {retryReview ? <Notice variant="info">Your transaction details are still on screen. Review them and try again; the same request key helps prevent a duplicate if the server already recorded it.</Notice> : null}
      {notice ? <Notice variant="info">{notice}</Notice> : null}
      {!canSell ? <Notice variant="warning">Your account is read-only for sales. Ask an administrator to grant the sales permission.</Notice> : null}
      {documentType === 'quotation' ? null : cashSession ? (
        <Notice variant="success">Cash session open: {cashSession.reference}. Sales are linked to your active session.</Notice>
      ) : (
        <Notice variant="warning">
          <Text style={styles.noticeText}>Open a cash session before recording sales.</Text>
          <Button title="Open cash session" variant="secondary" onPress={() => router.push('/cash')} />
        </Notice>
      )}
      <View style={styles.columns}>
        <View style={styles.catalog}>
          <Card>
            <SectionTitle title="Product catalogue" description={`${products.length} items with stock available`} />
            <View style={styles.searchRow}>
              <Field style={styles.searchField} label="Find a product" value={search} onChangeText={setSearch} placeholder="Search name, code or barcode" autoCapitalize="none" />
              <Button title="Scan" variant="secondary" onPress={() => void openBarcodeScanner()} style={styles.scanButton} />
            </View>
            {visibleProducts.length === 0 ? <EmptyState title={products.length ? 'No matching products' : 'No stock available'} description={products.length ? 'Try another product name or code.' : 'Add products and receive stock before making a sale.'} /> : null}
            <View style={styles.productGrid}>
              {visibleProducts.slice(0, 60).map((product) => (
                <Pressable key={product.id} onPress={() => addProduct(product, cartQuantity)} style={({ pressed }) => [styles.productTile, pressed ? { opacity: 0.77 } : null]}>
                  <View style={styles.productTileHead}>
                    <View style={styles.productTileIcon}><Text style={styles.productTileIconText}>{product.name.charAt(0).toUpperCase()}</Text></View>
                    {product.is_low_stock ? <Badge variant="warning">Low stock</Badge> : null}
                  </View>
                  <Text numberOfLines={2} style={styles.productTileName}>{product.name}</Text>
                  <Text style={styles.productCode}>{product.code}</Text>
                  <View style={styles.productTileFoot}>
                    <Text style={styles.productPrice}>{formatMoney(product.selling_price)}</Text>
                    <Text style={styles.productQuantity}>{formatQuantity(product.on_hand, product.unit)}</Text>
                  </View>
                </Pressable>
              ))}
            </View>
          </Card>
        </View>
        <View style={styles.cartColumn}>
          <Card>
            <SectionTitle title={conversionQuote ? `Convert ${conversionQuote.reference}` : 'Current sale'} description={`${conversionQuote?.items?.length ?? cart.length} product lines`} />
            <SelectField
              label="Document"
              value={documentType}
              onChange={(value) => {
                const nextDocument = value as 'receipt' | 'invoice' | 'quotation';
                setDocumentType(nextDocument);
                if (value === 'quotation') setConversionQuote(null);
                if (nextDocument !== 'receipt' && clientMode === 'walk-in') setClientMode('new');
              }}
              options={conversionQuote
                ? [{ value: 'receipt', label: 'Receipt' }, { value: 'invoice', label: 'Invoice' }]
                : [{ value: 'receipt', label: 'Receipt' }, { value: 'invoice', label: 'Invoice' }, { value: 'quotation', label: 'Quotation' }]}
            />
            {conversionQuote ? <Notice variant="info">Prices and stock will be checked again when this quotation is converted. Quote total: {formatMoney(conversionQuote.total)}</Notice> : null}
            {conversionQuote?.items?.map((item, index) => (
              <View key={`${item.productId}-${index}`} style={styles.cartRow}>
                <View style={styles.cartCopy}><Text style={styles.cartName}>{item.product_name ?? item.name ?? 'Product'}</Text><Text style={styles.cartUnit}>{item.quantity} {item.unit} × {formatMoney(item.unitPrice ?? item.unit_price)}</Text></View>
                <Text style={styles.cartTotal}>{formatMoney(item.lineTotal ?? item.line_total)}</Text>
              </View>
            ))}
            {cart.length === 0 && !conversionQuote ? <EmptyState title="Your cart is empty" description="Tap a product to add it to this sale." /> : null}
            {cart.map((line) => (
              <View key={line.product.id} style={styles.cartRow}>
                <View style={styles.cartCopy}>
                  <Text style={styles.cartName}>{line.product.name}</Text>
                  <Text style={styles.cartUnit}>{formatMoney(quoteReady ? quote.items.find((item) => item.productId === line.product.id)?.unitPrice ?? line.product.selling_price : line.product.selling_price)} per {line.product.unit}</Text>
                </View>
                <Field label="Qty" value={line.quantity} onChangeText={(value) => changeQuantity(line.product.id, value)} keyboardType="decimal-pad" style={styles.quantityInput} />
                <View style={styles.cartLineTotal}>
                  <Text style={styles.cartTotal}>{formatMoney(quoteReady ? quote.items.find((item) => item.productId === line.product.id)?.lineTotal ?? 0 : 0)}</Text>
                  <Pressable accessibilityRole="button" onPress={() => setCart((current) => current.filter((item) => item.product.id !== line.product.id))}><Text style={styles.remove}>Remove</Text></Pressable>
                </View>
              </View>
            ))}
            {documentType !== 'quotation' ? <Controller control={control} name="paymentMethod" render={({ field }) => (
              <SelectField
                label="Payment method"
                value={field.value}
                onChange={(value) => {
                  field.onChange(value);
                  if (value === 'credit') setClientMode('existing');
                }}
                error={errors.paymentMethod?.message}
                options={[
                  { value: 'cash', label: 'Cash' },
                  { value: 'mobile_money', label: 'Mobile money' },
                  { value: 'card', label: 'Card' },
                  { value: 'bank_transfer', label: 'Bank transfer' },
                  ...(conversionQuote?.customer_id === null ? [] : [{ value: 'credit', label: 'Customer credit' }]),
                ]}
              />
            )} /> : null}
            {conversionQuote ? <Text style={styles.creditHint}>Customer: {conversionQuote.customer_name}{conversionQuote.organization_name ? ` · ${conversionQuote.organization_name}` : ''}</Text> : <>
              <SelectField
                label="Client"
                value={clientMode}
                onChange={(value) => setClientMode(value as 'walk-in' | 'existing' | 'new')}
                options={[
                  ...(selectedMethod === 'credit' ? [] : documentType === 'receipt' ? [{ value: 'walk-in', label: 'Walk-in' }] : []),
                  { value: 'existing', label: 'Existing customer' },
                  ...(selectedMethod === 'credit' ? [] : [{ value: 'new', label: 'Enter new client details' }]),
                ]}
              />
              {clientMode === 'existing' ? (
              <Controller control={control} name="customerId" render={({ field }) => (
                <SelectField
                  label={documentType === 'quotation' ? 'Quotation customer' : 'Customer'}
                  value={field.value ?? ''}
                  onChange={field.onChange}
                  error={errors.customerId?.message}
                  options={customers.map((customer) => ({
                    value: String(customer.id),
                    label: `${customer.name}${customer.organization_name ? ` · ${customer.organization_name}` : ''}${selectedMethod === 'credit' ? ` · ${formatMoney(Math.max(0, Number(customer.credit_limit) - Number(customer.outstanding_balance)))} available` : ''}`,
                  }))}
                />
              )} />
              ) : null}
              {clientMode === 'existing' && !selectedCustomer ? <Notice variant="warning">
                {customers.length
                  ? 'Choose a customer, or change Client to Walk-in or Enter new client details.'
                  : 'No saved customers are available. Choose Enter new client details, or use Walk-in for a receipt.'}
              </Notice> : null}
              {selectedCustomerRecord && clientMode === 'existing' ? <Text style={styles.creditHint}>{selectedCustomerRecord.customer_type === 'organization' ? selectedCustomerRecord.organization_name : selectedCustomerRecord.name}{selectedCustomerRecord.contact_name ? ` · Contact: ${selectedCustomerRecord.contact_name}` : ''}</Text> : null}
              {clientMode === 'new' ? <>
                <SelectField
                  label="Client type"
                  value={clientDetails.customerType}
                  onChange={(customerType) => setClientDetails((current) => ({ ...current, customerType }))}
                  options={[{ value: 'individual', label: 'Individual' }, { value: 'organization', label: 'Company or organization' }]}
                />
                <Field
                  label={clientDetails.customerType === 'organization' ? 'Account / client name' : 'Client name'}
                  value={clientDetails.name}
                  onChangeText={(name) => setClientDetails((current) => ({ ...current, name }))}
                />
                {clientDetails.customerType === 'organization' ? <Field label="Company or organization name" value={clientDetails.organizationName} onChangeText={(organizationName) => setClientDetails((current) => ({ ...current, organizationName }))} /> : null}
                <Field label="Contact person (optional)" value={clientDetails.contactName} onChangeText={(contactName) => setClientDetails((current) => ({ ...current, contactName }))} />
                <Field label="Phone (optional)" value={clientDetails.phone} onChangeText={(phone) => setClientDetails((current) => ({ ...current, phone }))} keyboardType="phone-pad" />
                <Field label="Email (optional)" value={clientDetails.email} onChangeText={(email) => setClientDetails((current) => ({ ...current, email }))} keyboardType="email-address" autoCapitalize="none" />
                <Field label="Billing address (optional)" value={clientDetails.billingAddress} onChangeText={(billingAddress) => setClientDetails((current) => ({ ...current, billingAddress }))} />
                {canCreateCustomers ? <Pressable
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: saveCustomer }}
                  onPress={() => setSaveCustomer((current) => !current)}
                  style={styles.saveCustomerOption}
                >
                  <Text style={styles.saveCustomerMark}>{saveCustomer ? '✓' : ''}</Text>
                  <Text style={styles.saveCustomerText}>Save this client to the customer list</Text>
                </Pressable> : null}
                {clientDetailsIssue ? <Notice variant="warning">{clientDetailsIssue}</Notice> : null}
              </> : null}
            </>}
            {selectedMethod === 'credit' && documentType !== 'quotation' ? (
              <>
                {selectedCustomerRecord ? <Text style={styles.creditHint}>Available credit: {formatMoney(Math.max(0, remainingCredit))}</Text> : null}
                {exceedsCreditLimit ? <Notice variant="danger">This amount exceeds the customer's configured credit limit.</Notice> : null}
              </>
            ) : null}
            {canDiscount && documentType !== 'quotation' ? (
              <View style={styles.discountRow}>
                <Field label="Discount (UGX)" value={discount} onChangeText={setDiscount} keyboardType="decimal-pad" placeholder="0.00" style={styles.discountField} editable={!conversionQuote} />
                <Button title="Clear" variant="quiet" onPress={() => setDiscount('')} style={styles.clearButton} />
              </View>
            ) : null}
            {canDiscount && documentType === 'quotation' ? <Field label="Discount (UGX)" value={discount} onChangeText={setDiscount} keyboardType="decimal-pad" placeholder="0.00" /> : null}
            <View style={styles.totals}>
              <SummaryRow label="Subtotal" value={formatMoney(conversionQuote?.subtotal ?? (quoteReady ? quote.subtotal : '0.00'))} />
              {Number(conversionQuote?.discount ?? (quoteReady ? quote.discount : 0)) > 0 ? <SummaryRow label="Discount" value={`−${formatMoney(conversionQuote?.discount ?? quote?.discount)}`} /> : null}
              <SummaryRow label={Number(conversionQuote?.taxRatePercent ?? (quoteReady ? quote.taxRatePercent : 0)) > 0 ? `Tax (${Number(conversionQuote?.taxRatePercent ?? quote?.taxRatePercent)}%)` : 'Tax'} value={formatMoney(conversionQuote?.tax ?? (quoteReady ? quote.tax : '0.00'))} />
              <View style={styles.totalRow}><Text style={styles.grandTotalLabel}>Total</Text><Text style={styles.grandTotalValue}>{formatMoney(total)}</Text></View>
            </View>
            {quoting ? <Notice variant="info">Updating the server-calculated total…</Notice> : null}
            {quoteReady && Number(quote.taxRatePercent) === 0 ? <Notice variant="info">No tax rate is configured. Final totals, stock checks and transaction references are calculated and validated by the server.</Notice> : null}
            <Button
              title={documentType === 'quotation' ? 'Review quotation' : 'Review sale'}
              onPress={handleSubmit(openReview)}
              loading={busy}
              disabled={(cart.length === 0 && !conversionQuote) || (documentType !== 'quotation' && !cashSession) || !clientSelectionValid || (documentType !== 'quotation' && selectedMethod === 'credit' && exceedsCreditLimit) || !canSell || (!conversionQuote && !quoteReady)}
              style={styles.completeButton}
            />
            {cart.length > 0 || conversionQuote ? <Button title="Clear cart" variant="quiet" onPress={startNewSale} /> : null}
          </Card>
        </View>
      </View>
      {canReadSales ? <Card>
        <SectionTitle title="Saved quotations" description="No stock is reserved. Conversion rechecks prices and stock." />
        {savedQuotes.length === 0 ? <EmptyState title="No saved quotations" description="Saved quotations will appear here until converted, cancelled or expired." /> : savedQuotes.map((item) => (
          <View key={item.id} style={styles.quoteRow}>
            <View style={styles.cartCopy}><Text style={styles.cartName}>{item.reference} · {item.customer_name}</Text><Text style={styles.cartUnit}>Valid through {item.valid_until} · {formatMoney(item.total)}</Text></View>
            <View style={styles.quoteActions}><Button title="Print" variant="quiet" onPress={() => void printQuotation(item.id)} />{item.status === 'open' ? <><Button title="Convert" variant="secondary" onPress={() => void loadQuotation(item.id)} /><Button title="Cancel" variant="quiet" onPress={() => void cancelQuotation(item.id)} /></> : <Badge variant="warning">{item.status}</Badge>}</View>
          </View>
        ))}
      </Card> : null}
      <Modal visible={reviewOpen} animationType="fade" transparent onRequestClose={() => setReviewOpen(false)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.reviewCard}>
            <ScrollView style={styles.reviewScroll} contentContainerStyle={styles.reviewScrollContent}>
              <Text accessibilityRole="header" style={styles.scannerTitle}>{documentType === 'quotation' ? 'Review quotation' : 'Review sale'}</Text>
              <Text style={styles.scannerDescription}>Check the client, items, and total before saving.</Text>
              <View style={styles.reviewInfo}>
                <Text style={styles.reviewLabel}>Client</Text>
                <Text style={styles.reviewValue}>{reviewClient}</Text>
                <Text style={styles.reviewLabel}>{documentType === 'quotation' ? 'Valid through' : 'Payment'}</Text>
                <Text style={styles.reviewValue}>{documentType === 'quotation' ? '30 days from today' : selectedMethod.replaceAll('_', ' ')}</Text>
              </View>
              {conversionQuote ? conversionQuote.items?.map((item, index) => (
                <View key={`review-${item.productId}-${index}`} style={styles.reviewLine}>
                  <Text style={styles.reviewLineName}>{item.product_name ?? item.name ?? 'Product'} · {item.quantity} {item.unit}</Text>
                  <Text style={styles.reviewLineAmount}>{formatMoney(item.lineTotal ?? item.line_total)}</Text>
                </View>
              )) : cart.map((line) => {
                const quotedLine = quote?.items.find((item) => item.productId === line.product.id);
                return <View key={`review-${line.product.id}`} style={styles.reviewLine}>
                  <Text style={styles.reviewLineName}>{line.product.name} · {line.quantity} {line.product.unit}</Text>
                  <Text style={styles.reviewLineAmount}>{formatMoney(quotedLine?.lineTotal ?? 0)}</Text>
                </View>;
              })}
              <View style={styles.reviewTotal}>
                <Text style={styles.reviewTotalLabel}>{documentType === 'quotation' ? 'Quoted total' : 'Amount due'}</Text>
                <Text style={styles.reviewTotalValue}>{formatMoney(total)}</Text>
              </View>
              <View style={styles.reviewActions}>
                <Button title="Back to sale" variant="secondary" onPress={() => setReviewOpen(false)} />
                <Button
                  title={documentType === 'quotation' ? 'Save quotation' : conversionQuote ? 'Complete sale from quotation' : 'Complete sale'}
                  onPress={() => void handleSubmit(submit)()}
                  loading={busy}
                />
              </View>
            </ScrollView>
          </View>
        </View>
      </Modal>
      <Modal visible={scannerOpen} animationType="slide" transparent onRequestClose={() => setScannerOpen(false)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.scannerCard}>
            <View style={styles.scannerHeading}><Text style={styles.scannerTitle}>Scan a barcode</Text><Pressable onPress={() => setScannerOpen(false)}><Text style={styles.scannerClose}>Close</Text></Pressable></View>
            <Text style={styles.scannerDescription}>Point your camera at a product barcode.</Text>
            {Platform.OS !== 'web' ? (
              <CameraView
                style={styles.camera}
                barcodeScannerSettings={{ barcodeTypes: ['ean13', 'ean8', 'upc_a', 'upc_e', 'code128', 'code39'] }}
                onBarcodeScanned={onBarcode}
              />
            ) : null}
          </View>
        </View>
      </Modal>
      {selected ? <Text style={styles.selectedHidden}>{selected.name}</Text> : null}
    </Page>
  );
}

function SummaryRow({ label, value, strong = false }: { label: string; value: string; strong?: boolean }) {
  return (
    <View style={styles.summaryRow}>
      <Text style={[styles.summaryLabel, strong ? styles.grandTotalLabel : null]}>{label}</Text>
      <Text style={[styles.summaryValue, strong ? styles.grandTotalValue : null]}>{value}</Text>
    </View>
  );
}

function escapeHtml(value: unknown): string {
  const entities: Record<string, string> = {
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  };
  return String(value ?? '').replace(/[&<>"']/g, (character) => entities[character] ?? character);
}

function saleDocumentHtml(sale: Sale): string {
  const title = sale.document_type === 'invoice' ? 'Invoice' : 'Sales receipt';
  const items = sale.items.map((item) => `
    <tr>
      <td>${escapeHtml(item.product_name)}</td>
      <td>${escapeHtml(item.quantity)} ${escapeHtml(item.unit)}</td>
      <td>${escapeHtml(formatMoney(item.unit_price))}</td>
      <td>${escapeHtml(formatMoney(item.line_total))}</td>
    </tr>`).join('');
  const customer = sale.billing_organization || sale.billing_name
    ? `<section><strong>Bill to</strong><p>${escapeHtml(sale.billing_organization || sale.billing_name)}</p>
        ${sale.billing_organization && sale.billing_name ? `<p>${escapeHtml(sale.billing_name)}</p>` : ''}
        ${sale.billing_contact_name ? `<p>Attn: ${escapeHtml(sale.billing_contact_name)}</p>` : ''}
        ${sale.billing_address ? `<p>${escapeHtml(sale.billing_address)}</p>` : ''}
        ${sale.billing_phone ? `<p>${escapeHtml(sale.billing_phone)}</p>` : ''}
        ${sale.billing_email ? `<p>${escapeHtml(sale.billing_email)}</p>` : ''}</section>`
    : '';
  const payments = sale.payments.map((payment) => `
    <div><span>${escapeHtml(payment.method.replaceAll('_', ' '))}</span><strong>${escapeHtml(formatMoney(payment.amount))}</strong></div>`).join('');
  return `<!doctype html><html><head><meta charset="utf-8"><title>${title}</title><style>
    body{font:14px Arial,sans-serif;color:#20372d;margin:32px}h1{font-size:23px;margin:6px 0 18px;color:#17684f}
    .brand{font-size:20px;font-weight:bold;color:#17684f;border-bottom:2px solid #17684f;padding-bottom:12px}
    .meta{display:grid;grid-template-columns:100px 1fr;gap:7px;margin:14px 0;color:#52635a}
    section{margin:18px 0;color:#52635a}section strong{color:#20372d}section p{margin:4px 0}
    table{width:100%;border-collapse:collapse;margin:18px 0;text-align:left}th,td{padding:9px 5px;border-bottom:1px solid #dfe7e2;font-size:12px}
    .totals{margin-left:auto;width:min(320px,100%)}.totals div{display:flex;justify-content:space-between;padding:6px 0}
    .payments>div{display:flex;justify-content:space-between;padding:4px 0}
    .grand{border-top:1px solid #dfe7e2;margin-top:5px;padding-top:10px;font-size:16px;font-weight:bold}
    footer{text-align:center;margin-top:26px;color:#718078;font-size:11px}
    @media print{body{margin:0}}
  </style></head><body><div class="brand">Hospital Shop</div><h1>${title}</h1>
    <div class="meta"><span>Reference</span><strong>${escapeHtml(sale.invoice_reference ?? sale.reference)}</strong><span>Date</span><strong>${escapeHtml(sale.created_at)}</strong></div>
    ${customer}
    <table><thead><tr><th>Item</th><th>Quantity</th><th>Unit price</th><th>Amount</th></tr></thead><tbody>${items}</tbody></table>
    <div class="totals"><div><span>Subtotal</span><strong>${escapeHtml(formatMoney(sale.subtotal))}</strong></div>
    <div><span>Discount</span><strong>${escapeHtml(formatMoney(sale.discount))}</strong></div>
    <div><span>Tax</span><strong>${escapeHtml(formatMoney(sale.tax))}</strong></div>
    <div class="grand"><span>Total</span><strong>${escapeHtml(formatMoney(sale.total))}</strong></div></div>
    ${payments ? `<section class="payments"><strong>Payment</strong>${payments}</section>` : ''}
    <footer>${sale.document_type === 'invoice' ? 'Please retain this invoice for your records.' : 'Thank you for shopping with us.'}</footer>
  </body></html>`;
}

function quotationDocumentHtml(quote: SavedQuote): string {
  const items = (quote.items ?? []).map((item) => `
    <tr>
      <td>${escapeHtml(item.product_name ?? item.name ?? 'Product')}</td>
      <td>${escapeHtml(item.quantity ?? '')} ${escapeHtml(item.unit ?? '')}</td>
      <td>${escapeHtml(formatMoney(item.unitPrice ?? item.unit_price))}</td>
      <td>${escapeHtml(formatMoney(item.lineTotal ?? item.line_total))}</td>
    </tr>`).join('');
  const billTo = quote.organization_name || quote.customer_name;
  const customer = `<section><strong>Prepared for</strong><p>${escapeHtml(billTo)}</p>
    ${quote.organization_name && quote.customer_name ? `<p>${escapeHtml(quote.customer_name)}</p>` : ''}
    ${quote.contact_name ? `<p>Attn: ${escapeHtml(quote.contact_name)}</p>` : ''}
    ${quote.billing_address ? `<p>${escapeHtml(quote.billing_address)}</p>` : ''}
    ${quote.phone ? `<p>${escapeHtml(quote.phone)}</p>` : ''}
    ${quote.email ? `<p>${escapeHtml(quote.email)}</p>` : ''}</section>`;
  return `<!doctype html><html><head><meta charset="utf-8"><title>Quotation</title><style>
    body{font:14px Arial,sans-serif;color:#20372d;margin:32px}h1{font-size:23px;margin:6px 0 18px;color:#17684f}
    .brand{font-size:20px;font-weight:bold;color:#17684f;border-bottom:2px solid #17684f;padding-bottom:12px}
    .meta{display:grid;grid-template-columns:100px 1fr;gap:7px;margin:14px 0;color:#52635a}
    section{margin:18px 0;color:#52635a}section strong{color:#20372d}section p{margin:4px 0}
    table{width:100%;border-collapse:collapse;margin:18px 0;text-align:left}th,td{padding:9px 5px;border-bottom:1px solid #dfe7e2;font-size:12px}
    .totals{margin-left:auto;width:min(320px,100%)}.totals div{display:flex;justify-content:space-between;padding:6px 0}
    .grand{border-top:1px solid #dfe7e2;margin-top:5px;padding-top:10px;font-size:16px;font-weight:bold}
    footer{text-align:center;margin-top:26px;color:#718078;font-size:11px}@media print{body{margin:0}}
  </style></head><body><div class="brand">Hospital Shop</div><h1>Quotation</h1>
    <div class="meta"><span>Reference</span><strong>${escapeHtml(quote.reference)}</strong><span>Valid through</span><strong>${escapeHtml(quote.valid_until)}</strong><span>Prepared</span><strong>${escapeHtml(quote.created_at ?? '')}</strong></div>
    ${customer}<table><thead><tr><th>Item</th><th>Quantity</th><th>Unit price</th><th>Amount</th></tr></thead><tbody>${items}</tbody></table>
    <div class="totals"><div><span>Subtotal</span><strong>${escapeHtml(formatMoney(quote.subtotal))}</strong></div>
    <div><span>Discount</span><strong>${escapeHtml(formatMoney(quote.discount))}</strong></div>
    <div><span>Tax (${escapeHtml(quote.tax_rate_percent ?? quote.taxRatePercent ?? 0)}%)</span><strong>${escapeHtml(formatMoney(quote.tax))}</strong></div>
    <div class="grand"><span>Quoted total</span><strong>${escapeHtml(formatMoney(quote.total))}</strong></div></div>
    <footer>This quotation does not reserve stock. Prices and availability are confirmed when converted to a sale.</footer>
  </body></html>`;
}

const styles = StyleSheet.create({
  columns: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-start', gap: 16 },
  catalog: { flex: 1.65, minWidth: 320 },
  cartColumn: { flex: 1, minWidth: 310 },
  searchRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 7 },
  searchField: { flex: 1 },
  scanButton: { minHeight: 48, marginTop: 21 },
  productGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  productTile: { flexGrow: 1, flexBasis: 140, maxWidth: 210, minHeight: 148, backgroundColor: '#FCFDFD', borderWidth: 1, borderColor: '#E4EBE6', borderRadius: 14, padding: 12 },
  productTileHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 11, gap: 6 },
  productTileIcon: { width: 31, height: 31, borderRadius: 11, backgroundColor: '#EAF2EC', justifyContent: 'center', alignItems: 'center' },
  productTileIconText: { color: theme.color.primary, fontWeight: '800', fontSize: 12 },
  productTileName: { color: theme.color.ink, fontSize: 12, fontWeight: '700', minHeight: 32 },
  productCode: { color: '#8A9B93', fontSize: 10, marginTop: 4 },
  productTileFoot: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: 4, marginTop: 12 },
  productPrice: { color: theme.color.primary, fontSize: 11, fontWeight: '800' },
  productQuantity: { color: '#7C8C84', fontSize: 9 },
  cartRow: { flexDirection: 'row', alignItems: 'center', gap: 7, borderTopWidth: 1, borderTopColor: '#EEF1EF', paddingVertical: 10 },
  cartCopy: { flex: 1, minWidth: 80 },
  cartName: { color: theme.color.ink, fontSize: 11, fontWeight: '700' },
  cartUnit: { color: '#819189', fontSize: 9, marginTop: 4 },
  quantityInput: { minWidth: 63, width: 64, marginBottom: 0 },
  cartLineTotal: { alignItems: 'flex-end', minWidth: 68 },
  cartTotal: { color: theme.color.ink, fontSize: 10, fontWeight: '700' },
  remove: { color: theme.color.danger, fontSize: 9, marginTop: 4 },
  discountRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  discountField: { flex: 1, marginBottom: 6 },
  clearButton: { marginTop: 22 },
  totals: { borderTopWidth: 1, borderTopColor: '#E5EBE7', paddingTop: 9, marginTop: 3, marginBottom: 12 },
  summaryRow: { minHeight: 32, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  summaryLabel: { color: theme.color.muted, fontSize: 11 },
  summaryValue: { color: theme.color.ink, fontSize: 11, fontWeight: '600' },
  totalRow: { minHeight: 44, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', borderTopWidth: 1, borderTopColor: '#E5EBE7', marginTop: 5 },
  grandTotalLabel: { color: theme.color.ink, fontSize: 14, fontWeight: '800' },
  grandTotalValue: { color: theme.color.primary, fontSize: 16, fontWeight: '800' },
  completeButton: { marginTop: 13 },
  creditHint: { color: theme.color.primary, fontSize: 11, marginTop: -7, marginBottom: 12 },
  saveCustomerOption: { flexDirection: 'row', alignItems: 'center', gap: 9, paddingVertical: 8 },
  saveCustomerMark: { width: 20, height: 20, borderWidth: 1, borderColor: theme.color.border, borderRadius: 5, textAlign: 'center', textAlignVertical: 'center', color: theme.color.primary, fontSize: 14, fontWeight: '800' },
  saveCustomerText: { color: theme.color.ink, fontSize: 12 },
  noticeText: { color: theme.color.warning, fontSize: 12, lineHeight: 19 },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(11,33,25,0.6)', alignItems: 'center', justifyContent: 'center', padding: 20 },
  scannerCard: { width: '100%', maxWidth: 520, backgroundColor: '#FFFFFF', borderRadius: 18, padding: 20 },
  reviewCard: { width: '100%', maxWidth: 520, maxHeight: '90%', backgroundColor: '#FFFFFF', borderRadius: 18, padding: 20 },
  reviewScroll: { flexGrow: 0 },
  reviewScrollContent: { paddingBottom: 4 },
  reviewInfo: { paddingVertical: 11, borderTopWidth: 1, borderTopColor: theme.color.border },
  reviewLabel: { color: theme.color.muted, fontSize: 10, marginTop: 6 },
  reviewValue: { color: theme.color.ink, fontSize: 12, fontWeight: '700', marginTop: 2 },
  reviewLine: { flexDirection: 'row', justifyContent: 'space-between', gap: 10, paddingVertical: 10, borderTopWidth: 1, borderTopColor: theme.color.border },
  reviewLineName: { flex: 1, color: theme.color.ink, fontSize: 11 },
  reviewLineAmount: { color: theme.color.ink, fontSize: 11, fontWeight: '700' },
  reviewTotal: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 13, borderTopWidth: 1, borderTopColor: theme.color.border },
  reviewTotalLabel: { color: theme.color.ink, fontSize: 13, fontWeight: '800' },
  reviewTotalValue: { color: theme.color.primary, fontSize: 16, fontWeight: '800' },
  reviewActions: { gap: 8, marginTop: 10 },
  scannerHeading: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  scannerTitle: { color: theme.color.ink, fontSize: 17, fontWeight: '800' },
  scannerClose: { color: theme.color.primary, fontWeight: '700', fontSize: 12 },
  scannerDescription: { color: theme.color.muted, fontSize: 12, marginTop: 7, marginBottom: 13 },
  camera: { height: 340, borderRadius: 13, overflow: 'hidden', backgroundColor: '#172B27' },
  receiptCard: { width: '100%', maxWidth: 520, alignSelf: 'center', alignItems: 'center', padding: 25 },
  successCircle: { width: 54, height: 54, borderRadius: 27, backgroundColor: '#E4F3E8', alignItems: 'center', justifyContent: 'center' },
  successCheck: { color: '#287149', fontSize: 27, fontWeight: '800' },
  successTitle: { color: theme.color.ink, fontSize: 22, fontWeight: '800', marginTop: 14 },
  saleReference: { color: theme.color.primary, fontSize: 12, fontWeight: '700', marginTop: 5 },
  receiptLines: { width: '100%', borderTopWidth: 1, borderTopColor: '#E9EEEA', marginTop: 18 },
  receiptRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 9, paddingVertical: 11, borderBottomWidth: 1, borderBottomColor: '#EDF1EE' },
  receiptCopy: { flex: 1 },
  receiptName: { color: theme.color.ink, fontSize: 12, fontWeight: '700' },
  receiptDetail: { color: theme.color.muted, fontSize: 10, marginTop: 4 },
  receiptAmount: { color: theme.color.ink, fontSize: 11, fontWeight: '600' },
  receiptActions: { width: '100%', gap: 8, marginTop: 18 },
  quoteRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 10, paddingVertical: 11, borderTopWidth: 1, borderTopColor: '#EEF1EF' },
  quoteActions: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  selectedHidden: { display: 'none' },
});
