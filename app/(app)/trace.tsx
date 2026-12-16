import { useState } from 'react';
import { Text, View, StyleSheet } from 'react-native';
import { request } from '../../src/api';
import { Badge, Button, Card, EmptyState, ErrorNotice, Field, Heading, Notice, Page, SectionTitle } from '../../src/components/UI';
import { formatDate, formatMoney, formatQuantity, theme } from '../../src/theme';

type TraceResponse = {
  query: string;
  complete: boolean;
  completeness: string;
  message: string;
  events: Record<string, unknown>[];
  auditEvents: Record<string, unknown>[];
};

export default function TraceScreen() {
  const [reference, setReference] = useState('');
  const [trace, setTrace] = useState<TraceResponse | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);

  async function search() {
    const query = reference.trim();
    if (!query) {
      setError(new Error('Enter a transaction ID or business reference.'));
      return;
    }
    setBusy(true);
    setError(null);
    try {
      setTrace(await request<TraceResponse>(`/trace?reference=${encodeURIComponent(query)}`));
    } catch (reason) {
      setTrace(null);
      setError(reason);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Page>
      <Heading eyebrow="Transaction accountability" title="Transaction trace" description="Follow known relationships between shop sales, payments, stock movements, receipts, reversals and audit events." />
      {error ? <ErrorNotice error={error} /> : null}
      <Card>
        <SectionTitle title="Find a transaction" description="Search using a business reference or a numeric record ID." />
        <View style={styles.search}>
          <Field style={styles.searchField} label="Transaction reference or ID" value={reference} onChangeText={setReference} onSubmitEditing={() => void search()} placeholder="e.g. SALE-20261031-A1B2C3D4" autoCapitalize="characters" />
          <Button title="Search trace" onPress={() => void search()} loading={busy} style={styles.searchButton} />
        </View>
        {!trace && !error ? <EmptyState title="No trace loaded" description="Enter a transaction reference to see its known linked records and history." /> : null}
      </Card>
      {trace ? (
        <>
          <Notice variant="warning">
            <Text style={styles.warningTitle}>Relationship coverage: {trace.completeness.replaceAll('_', ' ')}</Text>
            <Text style={styles.warningText}>{trace.message}</Text>
          </Notice>
          <Card>
            <SectionTitle title={`Records for ${trace.query}`} description={`${trace.events.length} transaction record(s) found`} />
            {trace.events.length === 0 ? <EmptyState title="No matching records" description="No matching transaction records were returned." /> : null}
            {trace.events.map((event, index) => <TraceEvent key={`${String(event.type)}-${String(event.id)}-${index}`} event={event} />)}
          </Card>
          <Card>
            <SectionTitle title="Audit events" description="Relevant actions recorded against this business reference." />
            {trace.auditEvents.length === 0 ? <Text style={styles.emptyAudit}>No audit entries were indexed by this reference.</Text> : null}
            {trace.auditEvents.map((event, index) => (
              <View key={`${String(event.id)}-${index}`} style={styles.auditRow}>
                <Text style={styles.eventTitle}>{String(event.action).replaceAll('.', ' · ')}</Text>
                <Text style={styles.eventDetail}>{String(event.entity_type)} #{String(event.entity_id ?? '—')} · {formatDate(String(event.created_at))}</Text>
                {event.reason ? <Text style={styles.eventDetail}>Reason: {String(event.reason)}</Text> : null}
              </View>
            ))}
          </Card>
        </>
      ) : null}
    </Page>
  );
}

function TraceEvent({ event }: { event: Record<string, unknown> }) {
  const type = String(event.type ?? 'record');
  const items = Array.isArray(event.items) ? event.items as Record<string, unknown>[] : [];
  const payments = Array.isArray(event.payments) ? event.payments as Record<string, unknown>[] : [];
  const stockMovements = Array.isArray(event.stockMovements) ? event.stockMovements as Record<string, unknown>[] : [];
  const cashMovements = Array.isArray(event.cashMovements) ? event.cashMovements as Record<string, unknown>[] : [];
  const allocations = Array.isArray(event.allocations) ? event.allocations as Record<string, unknown>[] : [];
  const cashSession = typeof event.cashSession === 'object' && event.cashSession !== null ? event.cashSession as Record<string, unknown> : null;

  return (
    <View style={styles.event}>
      <View style={styles.eventHeading}>
        <View style={styles.eventIdentity}>
          <Text style={styles.eventTitle}>{String(event.reference ?? type)}</Text>
          <Badge variant={String(event.status) === 'posted' || String(event.status) === 'closed' ? 'success' : String(event.status) === 'reversed' ? 'warning' : 'neutral'}>
            {String(event.status ?? type).replaceAll('_', ' ')}
          </Badge>
        </View>
        <Text style={styles.eventDetail}>{type.replaceAll('_', ' ')} · {formatDate(String(event.created_at ?? ''))}</Text>
      </View>
      {cashSession ? (
        <View style={styles.related}>
          <Text style={styles.relatedTitle}>Cash session · {String(cashSession.reference)}</Text>
          <Text style={styles.eventDetail}>Status: {String(cashSession.status)} · Opening float: {formatMoney(cashSession.opening_float)} · Expected: {formatMoney(cashSession.expected_cash)}</Text>
          {cashSession.variance !== null ? <Text style={styles.eventDetail}>Count variance: {formatMoney(cashSession.variance)}</Text> : null}
        </View>
      ) : null}
      {items.length > 0 ? (
        <View style={styles.related}>
          <Text style={styles.relatedTitle}>Products and quantities</Text>
          {items.map((item, index) => (
            <View key={`${String(item.product_id ?? item.product_name ?? item.name)}-${index}`} style={styles.itemRow}>
              <View style={styles.itemCopy}>
                <Text style={styles.itemTitle}>{String(item.product_name ?? item.name ?? item.code ?? 'Product')}</Text>
                <Text style={styles.eventDetail}>{formatQuantity(item.quantity, String(item.unit ?? 'unit'))}</Text>
              </View>
              {item.line_total ? <Text style={styles.itemAmount}>{formatMoney(item.line_total)}</Text> : item.unit_cost ? <Text style={styles.itemAmount}>{formatMoney(item.unit_cost)} / {String(item.unit)}</Text> : null}
            </View>
          ))}
        </View>
      ) : null}
      {payments.length > 0 ? (
        <View style={styles.related}>
          <Text style={styles.relatedTitle}>Payments</Text>
          {payments.map((payment, index) => (
            <Text key={index} style={styles.eventDetail}>{String(payment.method).replaceAll('_', ' ')} · {formatMoney(payment.amount)}{payment.reference ? ` · ${String(payment.reference)}` : ''}</Text>
          ))}
        </View>
      ) : null}
      {allocations.length > 0 ? (
        <View style={styles.related}>
          <Text style={styles.relatedTitle}>Payment allocations</Text>
          {allocations.map((allocation, index) => <Text key={index} style={styles.eventDetail}>{String(allocation.sale_reference)} · {formatMoney(allocation.amount)}</Text>)}
        </View>
      ) : null}
      {stockMovements.length > 0 ? (
        <View style={styles.related}>
          <Text style={styles.relatedTitle}>Linked stock movements</Text>
          {stockMovements.map((movement, index) => (
            <Text key={index} style={styles.eventDetail}>
              {String(movement.product ?? 'Product')}: {formatQuantity(movement.quantity_delta, String(movement.unit ?? 'unit'))} · {String(movement.movement_type).replaceAll('_', ' ')}
              {movement.unit_cost ? ` · ${formatMoney(movement.unit_cost)} per unit` : ''}
            </Text>
          ))}
        </View>
      ) : null}
      {cashMovements.length > 0 ? (
        <View style={styles.related}>
          <Text style={styles.relatedTitle}>Cash movements</Text>
          {cashMovements.map((movement, index) => (
            <Text key={index} style={styles.eventDetail}>
              {String(movement.movement_type)} · {formatMoney(movement.amount)} · {String(movement.reason)}
            </Text>
          ))}
        </View>
      ) : null}
      {event.reversal_reason ? <Notice variant="warning" style={styles.reason}><Text style={styles.eventDetail}>Reversal reason: {String(event.reversal_reason)}</Text></Notice> : null}
      {event.reason ? <Text style={styles.eventDetail}>Reason: {String(event.reason)}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  search: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-start', gap: 8 },
  searchField: { flex: 1, minWidth: 220 },
  searchButton: { marginTop: 21 },
  warningTitle: { color: theme.color.warning, fontSize: 12, fontWeight: '800', textTransform: 'capitalize' },
  warningText: { color: theme.color.warning, fontSize: 11, lineHeight: 17, marginTop: 4 },
  event: { borderTopWidth: 1, borderTopColor: '#EEF1EF', paddingVertical: 14, gap: 9 },
  eventHeading: { gap: 4 },
  eventIdentity: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 },
  eventTitle: { color: theme.color.ink, fontSize: 13, fontWeight: '700' },
  eventDetail: { color: theme.color.muted, fontSize: 10, lineHeight: 16, marginTop: 3 },
  related: { backgroundColor: '#F8FAF8', borderRadius: 10, padding: 11, marginTop: 2 },
  relatedTitle: { color: '#43564C', fontSize: 10, fontWeight: '800', marginBottom: 4 },
  itemRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 9, borderTopWidth: 1, borderTopColor: '#E8EEEA', paddingVertical: 7 },
  itemCopy: { flex: 1 },
  itemTitle: { color: theme.color.ink, fontSize: 10, fontWeight: '700' },
  itemAmount: { color: theme.color.ink, fontSize: 10, fontWeight: '700' },
  reason: { padding: 8 },
  auditRow: { borderTopWidth: 1, borderTopColor: '#EEF1EF', paddingVertical: 9 },
  emptyAudit: { color: theme.color.muted, fontSize: 11, paddingVertical: 12 },
});
