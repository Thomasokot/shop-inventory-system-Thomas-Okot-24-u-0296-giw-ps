import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'expo-router';
import { Platform, Pressable, Text, View, StyleSheet } from 'react-native';
import { AppUser, ApiError, request } from '../../src/api';
import { Badge, Button, Card, EmptyState, ErrorNotice, Heading, Notice, Page, SectionTitle } from '../../src/components/UI';
import { formatDate, formatMoney, formatQuantity, theme } from '../../src/theme';

type DashboardData = {
  currency: string;
  todaySalesCount: number;
  todaySalesTotal: string;
  lowStockProducts: number;
  openCashSession: { id: number; reference: string; opening_float: string; opened_at: string } | null;
};

type Product = {
  id: number;
  code: string;
  name: string;
  unit: string;
  on_hand: string;
  reorder_level: string;
  is_low_stock: number;
  selling_price: string;
};

type Receipt = { id: number; reference: string; supplier: string; received_at: string; status: string };
type Sale = { id: number; reference: string; total: string; created_at: string; status: string; cashier: string };

function greeting() {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

export default function DashboardScreen() {
  const router = useRouter();
  const [dashboard, setDashboard] = useState<DashboardData | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [receipts, setReceipts] = useState<Receipt[]>([]);
  const [sales, setSales] = useState<Sale[]>([]);
  const [user, setUser] = useState<AppUser | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [loading, setLoading] = useState(true);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [dashboardResult, userResult] = await Promise.all([
        request<DashboardData>('/dashboard'),
        request<{ user: AppUser }>('/auth/me'),
      ]);
      const permissions = new Set(userResult.user.permissions);
      const tasks: Promise<unknown>[] = [
        permissions.has('products.read') ? request<{ items: Product[] }>('/products?limit=5') : Promise.resolve({ items: [] }),
        permissions.has('sales.read') ? request<{ items: Sale[] }>('/sales?limit=5') : Promise.resolve({ items: [] }),
        permissions.has('receipts.read') ? request<{ items: Receipt[] }>('/receipts?limit=5') : Promise.resolve({ items: [] }),
      ];
      const results = await Promise.allSettled(tasks);
      setDashboard(dashboardResult);
      setUser(userResult.user);
      setProducts(results[0].status === 'fulfilled' ? (results[0].value as { items: Product[] }).items : []);
      setSales(results[1].status === 'fulfilled' ? (results[1].value as { items: Sale[] }).items : []);
      setReceipts(results[2].status === 'fulfilled' ? (results[2].value as { items: Receipt[] }).items : []);
      const rejected = results.find((result): result is PromiseRejectedResult => result.status === 'rejected');
      if (rejected) setError(rejected.reason);
    } catch (reason) {
      setError(reason);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const can = (permission: string) => user?.permissions.includes(permission) ?? false;
  const overviewLink = Platform.OS === 'web' ? '/reports' : '/reports';

  return (
    <Page>
      <Heading
        eyebrow={formatDate(new Date().toISOString())}
        title={`${greeting()}${user?.fullName ? `, ${user.fullName.split(' ')[0]}` : ''}`}
        description="Here is the latest activity across your shop."
        action={<Button title="Refresh overview" onPress={() => void loadData()} variant="secondary" loading={loading} />}
      />
      {error ? <ErrorNotice error={error} onRetry={() => void loadData()} /> : null}

      <View style={styles.metricGrid}>
        <MetricCard label="Today's sales" value={formatMoney(dashboard?.todaySalesTotal)} detail={`${dashboard?.todaySalesCount ?? 0} completed transactions`} tone="green" />
        <MetricCard label="Low stock items" value={String(dashboard?.lowStockProducts ?? '—')} detail="Review products at reorder level" tone="orange" />
        <MetricCard label="Open cash session" value={dashboard?.openCashSession ? 'Active' : 'Not started'} detail={dashboard?.openCashSession?.reference ?? 'Open a session to record cash'} tone={dashboard?.openCashSession ? 'green' : 'slate'} />
      </View>
      {dashboard && !dashboard.openCashSession && can('sales.create') ? (
        <Notice variant="warning">
          <Text style={styles.noticeText}>
            {can('cash.open')
              ? 'Open a cash session before recording sales.'
              : 'No cash session is open. Ask a supervisor to open one before recording sales.'}
          </Text>
          {can('cash.open') ? <Button title="Open cash session" variant="secondary" onPress={() => router.push('/cash')} /> : null}
        </Notice>
      ) : null}

      <View style={styles.actionGrid}>
        {can('sales.create') ? <ActionCard symbol="＋" title="New sale" detail="Start a point-of-sale transaction" onPress={() => router.push('/pos')} /> : null}
        {can('receipts.create') ? <ActionCard symbol="⇩" title="Receive goods" detail="Record an incoming supplier delivery" onPress={() => router.push('/receipts')} /> : null}
        {can('stock.count') ? <ActionCard symbol="☷" title="Stock count" detail="Record a physical stock check" onPress={() => router.push('/stock-counts')} /> : null}
        {can('expenses.create') ? <ActionCard symbol="↗" title="Record expense" detail="Submit an operating expense" onPress={() => router.push('/expenses')} /> : null}
      </View>

      <View style={styles.columns}>
        <Card style={styles.panel}>
          <SectionTitle
            title="Shop inventory"
            description="Current on-hand quantity and reorder level"
            action={can('products.read') ? <Button title="View all" variant="quiet" onPress={() => router.push('/products')} /> : null}
          />
          {can('products.read') && loading && products.length === 0 ? <Text style={styles.placeholder}>Loading products…</Text> : null}
          {can('products.read') && !loading && products.length === 0 ? (
            <EmptyState title="No products yet" description="Create your shop catalogue and record a goods receipt to see stock here." action={
              can('products.create') ? <Button title="Add a product" onPress={() => router.push('/products')} variant="secondary" /> : null
            } />
          ) : null}
          {products.map((product) => (
            <View key={product.id} style={styles.inventoryRow}>
              <View style={styles.productIcon}><Text style={styles.productIconText}>{product.name.charAt(0).toUpperCase()}</Text></View>
              <View style={styles.inventoryCopy}>
                <Text numberOfLines={1} style={styles.productName}>{product.name}</Text>
                <Text style={styles.productCode}>{product.code} · {formatMoney(product.selling_price)}</Text>
              </View>
              <View style={styles.quantityCopy}>
                <Text style={styles.quantityText}>{formatQuantity(product.on_hand, product.unit)}</Text>
                <Badge variant={product.is_low_stock ? 'warning' : 'success'}>
                  {product.is_low_stock ? 'Reorder' : 'In stock'}
                </Badge>
              </View>
            </View>
          ))}
        </Card>

        <View style={styles.activityColumn}>
          <Card style={styles.panel}>
            <SectionTitle title="Recent sales" action={
              can('sales.read') ? <Button title="All sales" variant="quiet" onPress={() => router.push('/pos')} /> : null
            } />
            {can('sales.read') && sales.length === 0 ? <Text style={styles.placeholder}>{loading ? 'Loading sales…' : 'No sales recorded yet.'}</Text> : null}
            {sales.slice(0, 4).map((sale) => (
              <View key={sale.id} style={styles.activityRow}>
                <View style={[styles.activityIcon, { backgroundColor: '#E8F4EB' }]}><Text style={{ color: '#34704C', fontWeight: '700' }}>↗</Text></View>
                <View style={styles.activityCopy}>
                  <Text style={styles.activityTitle}>{sale.reference}</Text>
                  <Text style={styles.activityDetail}>{sale.cashier} · {formatDate(sale.created_at)}</Text>
                </View>
                <Text style={styles.activityAmount}>{formatMoney(sale.total)}</Text>
              </View>
            ))}
          </Card>
          <Card style={styles.panel}>
            <SectionTitle title="Recent receipts" action={
              can('receipts.read') ? <Button title="All receipts" variant="quiet" onPress={() => router.push('/receipts')} /> : null
            } />
            {can('receipts.read') && receipts.length === 0 ? <Text style={styles.placeholder}>{loading ? 'Loading receipts…' : 'No goods received yet.'}</Text> : null}
            {receipts.slice(0, 4).map((receipt) => (
              <View key={receipt.id} style={styles.activityRow}>
                <View style={[styles.activityIcon, { backgroundColor: '#EBF2FA' }]}><Text style={{ color: '#3F6E9A', fontWeight: '700' }}>↓</Text></View>
                <View style={styles.activityCopy}>
                  <Text style={styles.activityTitle}>{receipt.supplier}</Text>
                  <Text style={styles.activityDetail}>{receipt.reference} · {formatDate(receipt.received_at)}</Text>
                </View>
                <Badge variant={receipt.status === 'posted' ? 'success' : 'warning'}>{receipt.status}</Badge>
              </View>
            ))}
          </Card>
        </View>
      </View>
      {can('reports.sales') || can('reports.stock') ? (
        <Pressable onPress={() => router.push(overviewLink)}>
          <Text style={styles.reportHint}>Reports are calculated from completed transactions and audited stock movements.</Text>
        </Pressable>
      ) : null}
    </Page>
  );
}

function MetricCard({
  label,
  value,
  detail,
  tone,
}: {
  label: string;
  value: string;
  detail: string;
  tone: 'green' | 'orange' | 'slate';
}) {
  const palette = {
    green: ['#EAF5EE', '#26724F'],
    orange: ['#FFF5E7', '#A86C15'],
    slate: ['#EEF3F0', '#60736A'],
  }[tone];
  return (
    <Card style={styles.metricCard}>
      <View style={[styles.metricAccent, { backgroundColor: palette[0] }]}><Text style={[styles.metricDot, { color: palette[1] }]}>●</Text></View>
      <Text style={styles.metricLabel}>{label}</Text>
      <Text style={styles.metricValue}>{value}</Text>
      <Text style={styles.metricDetail}>{detail}</Text>
    </Card>
  );
}

function ActionCard({ symbol, title, detail, onPress }: { symbol: string; title: string; detail: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [styles.actionCard, pressed ? { opacity: 0.78, transform: [{ scale: 0.99 }] } : null]}>
      <View style={styles.actionIcon}><Text style={styles.actionIconText}>{symbol}</Text></View>
      <View style={styles.actionCopy}>
        <Text style={styles.actionTitle}>{title}</Text>
        <Text style={styles.actionDetail}>{detail}</Text>
      </View>
      <Text style={styles.actionArrow}>→</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  metricGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 14 },
  metricCard: { flexGrow: 1, flexBasis: 185, minWidth: 170, minHeight: 150, padding: 19 },
  metricAccent: { width: 32, height: 32, borderRadius: 11, alignItems: 'center', justifyContent: 'center', marginBottom: 14 },
  metricDot: { fontSize: 10 },
  metricLabel: { color: theme.color.muted, fontSize: 11, fontWeight: '700' },
  metricValue: { color: theme.color.ink, fontSize: 25, fontWeight: '800', marginTop: 6 },
  metricDetail: { color: theme.color.muted, fontSize: 10, lineHeight: 15, marginTop: 6 },
  actionGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  actionCard: { flex: 1, minWidth: 210, minHeight: 78, flexDirection: 'row', alignItems: 'center', gap: 12, padding: 15, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: theme.color.border, borderRadius: 15, ...theme.shadow },
  actionIcon: { width: 40, height: 40, borderRadius: 13, backgroundColor: theme.color.accentSoft, justifyContent: 'center', alignItems: 'center' },
  actionIconText: { color: theme.color.primary, fontSize: 19, fontWeight: '700' },
  actionCopy: { flex: 1 },
  actionTitle: { color: theme.color.ink, fontSize: 13, fontWeight: '700' },
  actionDetail: { color: theme.color.muted, fontSize: 10, lineHeight: 15, marginTop: 4 },
  actionArrow: { color: '#86988F', fontSize: 17 },
  columns: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-start', gap: 16 },
  panel: { flex: 1, minWidth: 300, padding: 20 },
  activityColumn: { flex: 1, minWidth: 300, gap: 14 },
  inventoryRow: { minHeight: 64, flexDirection: 'row', alignItems: 'center', gap: 11, borderTopWidth: 1, borderTopColor: theme.color.border, paddingVertical: 10 },
  productIcon: { width: 36, height: 36, borderRadius: 12, backgroundColor: '#EEF4EF', alignItems: 'center', justifyContent: 'center' },
  productIconText: { color: theme.color.primary, fontWeight: '700', fontSize: 13 },
  inventoryCopy: { flex: 1, minWidth: 0 },
  productName: { color: theme.color.ink, fontSize: 12, fontWeight: '700' },
  productCode: { color: '#829188', fontSize: 10, marginTop: 4 },
  quantityCopy: { alignItems: 'flex-end', gap: 6 },
  quantityText: { color: theme.color.ink, fontSize: 11, fontWeight: '700' },
  activityRow: { minHeight: 60, flexDirection: 'row', alignItems: 'center', gap: 10, borderTopWidth: 1, borderTopColor: theme.color.border, paddingVertical: 9 },
  activityIcon: { width: 32, height: 32, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  activityCopy: { flex: 1, minWidth: 0 },
  activityTitle: { color: theme.color.ink, fontSize: 11, fontWeight: '700' },
  activityDetail: { color: '#829188', fontSize: 10, marginTop: 4 },
  activityAmount: { color: theme.color.ink, fontSize: 11, fontWeight: '700' },
  placeholder: { color: theme.color.muted, fontSize: 12, paddingVertical: 12 },
  noticeText: { color: theme.color.warning, fontSize: 12, lineHeight: 19 },
  reportHint: { color: '#809087', fontSize: 11, textAlign: 'center' },
});
