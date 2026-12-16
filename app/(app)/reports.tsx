import { useCallback, useEffect, useMemo, useState } from 'react';
import { Platform, Share, Text, View, StyleSheet } from 'react-native';
import { request } from '../../src/api';
import { useCan } from '../../src/components/Shell';
import { Badge, Button, Card, EmptyState, ErrorNotice, Field, Heading, Notice, Page, SectionTitle } from '../../src/components/UI';
import { formatDate, formatMoney, formatQuantity, theme } from '../../src/theme';

type ReportKey = 'sales' | 'stock' | 'finance' | 'credit' | 'movements';
type Report = {
  currency?: string;
  from?: string;
  to?: string;
  summary?: Record<string, string | number | null>;
  items?: Record<string, string | number | null>[];
  byProduct?: Record<string, string | number | null>[];
  byCashier?: Record<string, string | number | null>[];
  byPaymentMethod?: Record<string, string | number | null>[];
  expensesByCategory?: Record<string, string | number | null>[];
  cashSessions?: Record<string, string | number | null>;
};
type ExportResult = { filename: string; csv: string; rowCount: number };

const reportOptions: { key: ReportKey; label: string; description: string }[] = [
  { key: 'sales', label: 'Sales', description: 'Sales by product, cashier and payment method.' },
  { key: 'stock', label: 'Stock on hand', description: 'Current quantities, reorder status and inventory valuation.' },
  { key: 'finance', label: 'Finance', description: 'Approved expenses and cash reconciliation.' },
  { key: 'credit', label: 'Customer credit', description: 'Account limits, balances and available credit.' },
  { key: 'movements', label: 'Stock movements', description: 'Receipts, sales, reversals, counts and adjustments.' },
];

export default function ReportsScreen() {
  const canSales = useCan('reports.sales');
  const canStock = useCan('reports.stock');
  const canFinance = useCan('reports.finance');
  const canCredit = useCan('reports.credit');
  const canMovements = useCan('reports.stock_movements');
  const canExportPermission = useCan('reports.export');
  const [selected, setSelected] = useState<ReportKey>('sales');
  const [dataset, setDataset] = useState('products');
  const [from, setFrom] = useState(() => new Date(Date.now() - 29 * 86400000).toISOString().slice(0, 10));
  const [to, setTo] = useState(() => new Date().toISOString().slice(0, 10));
  const [report, setReport] = useState<Report | null>(null);
  const [busy, setBusy] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [notice, setNotice] = useState('');

  const availableReports = useMemo(() => reportOptions.filter((option) => ({
    sales: canSales,
    stock: canStock,
    finance: canFinance,
    credit: canCredit,
    movements: canMovements,
  })[option.key]), [canCredit, canFinance, canMovements, canSales, canStock]);
  const options = useMemo(() => reportOptions.find((option) => option.key === selected), [selected]);

  useEffect(() => {
    if (!availableReports.some((option) => option.key === selected) && availableReports[0]) {
      setSelected(availableReports[0].key);
    }
  }, [availableReports, selected]);
  const reportPath = useMemo(() => {
    const dates = `from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`;
    if (selected === 'movements') return `/reports/stock-movements?${dates}&limit=100`;
    if (selected === 'finance' || selected === 'sales') return `/reports/${selected}?${dates}`;
    if (selected === 'stock') return '/reports/stock';
    return '/reports/credit?limit=100';
  }, [from, selected, to]);

  const loadReport = useCallback(async () => {
    setBusy(true);
    setError(null);
    setNotice('');
    try {
      const result = await request<Report>(reportPath);
      setReport(result);
    } catch (reason) {
      setReport(null);
      setError(reason);
    } finally {
      setBusy(false);
    }
  }, [reportPath]);

  useEffect(() => { void loadReport(); }, [loadReport]);

  async function exportCsv() {
    setExporting(true);
    setError(null);
    try {
      const reportName = selected === 'movements' ? 'stock-movements' : selected;
      const params = new URLSearchParams({ report: reportName, from, to });
      if (selected === 'sales') params.set('dataset', dataset);
      if (selected === 'finance') params.set('dataset', dataset);
      const result = await request<ExportResult>(`/reports/export?${params.toString()}`);
      if (Platform.OS === 'web') {
        const blob = new Blob([result.csv], { type: 'text/csv;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const anchor = document.createElement('a');
        anchor.href = url;
        anchor.download = result.filename;
        document.body.appendChild(anchor);
        anchor.click();
        anchor.remove();
        URL.revokeObjectURL(url);
      } else {
        await Share.share({ title: result.filename, message: result.csv });
      }
      setNotice(`Export ready with ${result.rowCount} rows. Report permissions and the selected date range were enforced by the server.`);
    } catch (reason) {
      setError(reason);
    } finally {
      setExporting(false);
    }
  }

  function choose(key: ReportKey) {
    setSelected(key);
    setDataset(key === 'sales' ? 'products' : key === 'finance' ? 'expenses' : 'products');
  }

  const canExport = report !== null && canExportPermission;
  return (
    <Page>
      <Heading
        eyebrow="Business intelligence"
        title="Reports"
        description="Review shop performance using server-calculated, permission-controlled data."
        action={canExport ? <Button title="Export CSV" variant="secondary" onPress={() => void exportCsv()} loading={exporting} disabled={!canExport} /> : null}
      />
      {notice ? <Notice variant="success">{notice}</Notice> : null}
      {error ? <ErrorNotice error={error} onRetry={() => void loadReport()} /> : null}
      <Card>
        <SectionTitle title="Select a report" description="Your access permissions determine which results and exports are available." />
        <View style={styles.tabs}>
          {availableReports.map((option) => (
            <Button key={option.key} title={option.label} variant={selected === option.key ? 'secondary' : 'quiet'} onPress={() => choose(option.key)} style={styles.tab} />
          ))}
        </View>
        {(selected === 'sales' || selected === 'finance' || selected === 'movements') ? (
          <View style={styles.filters}>
            <Field label="From" value={from} onChangeText={setFrom} placeholder="YYYY-MM-DD" />
            <Field label="To" value={to} onChangeText={setTo} placeholder="YYYY-MM-DD" />
            {selected === 'sales' ? <ReportDataset value={dataset} onChange={setDataset} options={[
              { label: 'By product', value: 'products' },
              { label: 'By cashier', value: 'cashiers' },
              { label: 'By payment', value: 'payments' },
            ]} /> : null}
            {selected === 'finance' ? <ReportDataset value={dataset} onChange={setDataset} options={[
              { label: 'Expenses', value: 'expenses' },
              { label: 'Cash sessions', value: 'cash' },
            ]} /> : null}
            <Button title="Run report" onPress={() => void loadReport()} loading={busy} style={styles.runButton} />
          </View>
        ) : null}
        <Text style={styles.reportDescription}>{options?.description}</Text>
      </Card>
      {busy && !report ? <Card><Text style={styles.loading}>Preparing your report…</Text></Card> : null}
      {!busy && !report && !error ? <Card><EmptyState title="Choose a report" description="Select a report above to view your data." /></Card> : null}
      {report ? <ReportResults reportKey={selected} dataset={dataset} report={report} /> : null}
      <Text style={styles.disclaimer}>
        All amounts are shown in UGX. Stock quantities include units. Exports use the same report permissions and filters as the results. Moving weighted-average costing is used for stock valuation.
      </Text>
    </Page>
  );
}

function ReportDataset({
  value,
  onChange,
  options,
}: {
  value: string;
  onChange: (value: string) => void;
  options: { label: string; value: string }[];
}) {
  return (
    <View style={styles.dataset}>
      <Text style={styles.label}>Breakdown</Text>
      <View style={styles.tabs}>
        {options.map((option) => (
          <Button key={option.value} title={option.label} variant={value === option.value ? 'secondary' : 'quiet'} onPress={() => onChange(option.value)} style={styles.datasetButton} />
        ))}
      </View>
    </View>
  );
}

function ReportResults({ reportKey, dataset, report }: { reportKey: ReportKey; dataset: string; report: Report }) {
  if (reportKey === 'sales') {
    const rows = dataset === 'cashiers' ? report.byCashier ?? []
      : dataset === 'payments' ? report.byPaymentMethod ?? []
        : report.byProduct ?? [];
    const labels = dataset === 'cashiers'
      ? [['Cashier', 'full_name'], ['Transactions', 'sale_count'], ['Sales total', 'total_sales']]
      : dataset === 'payments'
        ? [['Payment method', 'method'], ['Amount', 'amount']]
        : [['Product', 'product_name'], ['Code', 'product_code'], ['Quantity sold', 'quantity_sold'], ['Gross sales', 'gross_sales']];
    return (
      <>
        <View style={styles.summaryGrid}>
          <Summary label="Transactions" value={String(report.summary?.sale_count ?? 0)} />
          <Summary label="Net sales" value={formatMoney(report.summary?.total_sales)} />
          <Summary label="Discounts" value={formatMoney(report.summary?.total_discounts)} />
          <Summary label="Tax" value={formatMoney(report.summary?.total_tax)} />
        </View>
        <DataTable title={`Sales by ${dataset === 'cashiers' ? 'cashier' : dataset === 'payments' ? 'payment method' : 'product'}`} rows={rows} labels={labels.map(([label, key]) => ({ label, key }))} moneyKeys={['gross_sales', 'total_sales', 'amount']} />
      </>
    );
  }
  if (reportKey === 'stock') {
    return (
      <>
        <View style={styles.summaryGrid}>
          <Summary label="Products" value={String(report.summary?.productCount ?? 0)} />
          <Summary label="At reorder level" value={String(report.summary?.lowStockCount ?? 0)} />
          <Summary label="Stock valuation" value={formatMoney(report.summary?.stockValue)} />
        </View>
        <DataTable title="Current shop stock" rows={report.items ?? []} labels={[
          { label: 'Product', key: 'name' },
          { label: 'Code', key: 'code' },
          { label: 'On hand', key: 'quantity_on_hand' },
          { label: 'Unit', key: 'unit' },
          { label: 'Reorder at', key: 'reorder_level' },
          { label: 'Unit cost', key: 'average_cost' },
          { label: 'Stock value', key: 'stock_value' },
          { label: 'Status', key: 'is_low_stock' },
        ]} moneyKeys={['average_cost', 'stock_value']} quantityKeys={['quantity_on_hand', 'reorder_level']} />
      </>
    );
  }
  if (reportKey === 'finance') {
    const rows = dataset === 'cash' ? (report.cashSessions ? [report.cashSessions] : []) : report.expensesByCategory ?? [];
    const labels = dataset === 'cash'
      ? [{ label: 'Sessions', key: 'session_count' }, { label: 'Total variance', key: 'total_variance' }, { label: 'Awaiting review', key: 'pending_review_count' }]
      : [{ label: 'Expense category', key: 'category' }, { label: 'Expense count', key: 'expense_count' }, { label: 'Approved total', key: 'total' }];
    return <DataTable title={dataset === 'cash' ? 'Cash reconciliation' : 'Approved expenses by category'} rows={rows} labels={labels} moneyKeys={['total', 'total_variance']} />;
  }
  if (reportKey === 'credit') {
    return <DataTable title="Active customer credit accounts" rows={report.items ?? []} labels={[
      { label: 'Customer', key: 'name' },
      { label: 'Phone', key: 'phone' },
      { label: 'Credit limit', key: 'credit_limit' },
      { label: 'Outstanding', key: 'outstanding_balance' },
      { label: 'Available', key: 'available_credit' },
      { label: 'Latest activity', key: 'latest_activity' },
    ]} moneyKeys={['credit_limit', 'outstanding_balance', 'available_credit']} />
  }
  return <DataTable title={`Stock movements · ${report.from ?? ''} to ${report.to ?? ''}`} rows={report.items ?? []} labels={[
    { label: 'Date', key: 'created_at' },
    { label: 'Product', key: 'product' },
    { label: 'Quantity change', key: 'quantity_delta' },
    { label: 'Unit', key: 'unit' },
    { label: 'Movement', key: 'movement_type' },
    { label: 'Reference', key: 'reference_type' },
    { label: 'Unit cost', key: 'unit_cost' },
    { label: 'Reason', key: 'reason' },
    { label: 'Actor', key: 'actor' },
  ]} moneyKeys={['unit_cost']} quantityKeys={['quantity_delta']} />;
}

function DataTable({
  title,
  rows,
  labels,
  moneyKeys = [],
  quantityKeys = [],
}: {
  title: string;
  rows: Record<string, string | number | null>[];
  labels: { label: string; key: string }[];
  moneyKeys?: string[];
  quantityKeys?: string[];
}) {
  return (
    <Card>
      <SectionTitle title={title} description={`${rows.length} rows returned`} />
      {rows.length === 0 ? <EmptyState title="No data for this report" description="Try another date range or check that you have permission to view this data." /> : null}
      {rows.map((row, index) => (
        <View key={`${String(row.id ?? row.product_id ?? row.method ?? row.name ?? '')}-${index}`} style={styles.dataRow}>
          {labels.map((column) => {
            const value = row[column.key];
            const display = value === null || value === undefined ? '—'
              : moneyKeys.includes(column.key) ? formatMoney(value)
                : quantityKeys.includes(column.key) ? String(value)
                  : column.key === 'is_low_stock' ? (Number(value) ? 'Reorder' : 'In stock')
                    : column.key === 'latest_activity' || column.key === 'created_at' ? formatDate(String(value))
                      : String(value).replaceAll('_', ' ');
            return (
              <View key={column.key} style={styles.dataCell}>
                <Text style={styles.dataLabel}>{column.label}</Text>
                <Text style={styles.dataValue}>{display}</Text>
              </View>
            );
          })}
        </View>
      ))}
    </Card>
  );
}

function Summary({ label, value }: { label: string; value: string }) {
  return (
    <Card style={styles.summaryCard}>
      <Text style={styles.summaryLabel}>{label}</Text>
      <Text style={styles.summaryValue}>{value}</Text>
    </Card>
  );
}

const styles = StyleSheet.create({
  tabs: { flexDirection: 'row', flexWrap: 'wrap', gap: 5 },
  tab: { minHeight: 36, paddingHorizontal: 10 },
  filters: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-end', gap: 9, marginTop: 16 },
  dataset: { minWidth: 200, marginBottom: 16 },
  label: { color: '#30463C', fontSize: 12, fontWeight: '700', marginBottom: 6 },
  datasetButton: { minHeight: 35, paddingHorizontal: 9 },
  runButton: { marginBottom: 16 },
  reportDescription: { color: theme.color.muted, fontSize: 12, marginTop: 12 },
  loading: { color: theme.color.muted, fontSize: 13 },
  summaryGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  summaryCard: { flex: 1, flexBasis: 170, minWidth: 150, padding: 16 },
  summaryLabel: { color: theme.color.muted, fontSize: 11 },
  summaryValue: { color: theme.color.ink, fontSize: 19, fontWeight: '800', marginTop: 8 },
  dataRow: { borderTopWidth: 1, borderTopColor: '#EEF1EF', paddingVertical: 10, flexDirection: 'row', flexWrap: 'wrap', gap: 11 },
  dataCell: { minWidth: 90, flexGrow: 1 },
  dataLabel: { color: '#819189', fontSize: 9, marginBottom: 4 },
  dataValue: { color: theme.color.ink, fontSize: 11, fontWeight: '600' },
  disclaimer: { color: '#819189', fontSize: 10, lineHeight: 16, textAlign: 'center', paddingHorizontal: 18 },
});
