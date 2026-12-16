import { FormEvent, useCallback, useEffect, useMemo, useState } from 'react';
import { useAuth } from './App';
import { ApiError, request } from './api';
import { Button, Card, DataTable, ErrorMessage, Field, Form, Modal, Notice, PageTitle, Select } from './components';

type PageKey = 'dashboard' | 'pos' | 'products' | 'receipts' | 'suppliers' | 'cash' | 'customers' | 'expenses' | 'reports' | 'stock-counts' | 'users' | 'settings' | 'audit' | 'trace' | 'password';
type Row = Record<string, unknown> & { id?: number; status?: string };
type PosQuote = Row & { items?: Row[] };
type FieldSpec = { name: string; label: string; type?: string; required?: boolean; options?: { label: string; value: string }[]; initial?: string };
type ResourceConfig = {
  title: string;
  eyebrow: string;
  description: string;
  path: string;
  permission: string;
  createPermission?: string;
  createPath?: string;
  patchPath?: (id: number) => string;
  fields: FieldSpec[];
  payload?: (values: Record<string, string>) => Record<string, unknown>;
  success: string;
  actions?: { label: string; permission: string; when?: (row: Row) => boolean; run: (row: Row) => Promise<boolean | void> }[];
};

const money = (value: unknown) => `UGX ${new Intl.NumberFormat('en-UG', { maximumFractionDigits: 2 }).format(Number(value) || 0)}`;
const newKey = (prefix: string) => `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
const dateToday = () => new Date().toISOString().slice(0, 10);
const standard = (limit = 100) => `?limit=${limit}`;

const reports = [
  { key: 'sales', title: 'Sales', path: '/reports/sales', permission: 'reports.sales' },
  { key: 'stock', title: 'Stock on hand', path: '/reports/stock', permission: 'reports.stock' },
  { key: 'finance', title: 'Finance', path: '/reports/finance', permission: 'reports.finance' },
  { key: 'credit', title: 'Customer credit', path: '/reports/credit?limit=100', permission: 'reports.credit' },
  { key: 'stock-movements', title: 'Stock movements', path: '/reports/stock-movements', permission: 'reports.stock_movements' },
];

export default function Screens({ page }: { page: PageKey }) {
  switch (page) {
    case 'dashboard': return <Dashboard />;
    case 'pos': return <Pos />;
    case 'products': return <Products />;
    case 'receipts': return <Receipts />;
    case 'suppliers': return <Suppliers />;
    case 'cash': return <Cash />;
    case 'customers': return <Customers />;
    case 'expenses': return <Expenses />;
    case 'reports': return <Reports />;
    case 'stock-counts': return <StockCounts />;
    case 'users': return <Users />;
    case 'settings': return <Settings />;
    case 'audit': return <LogPage kind="audit" />;
    case 'trace': return <Trace />;
    case 'password': return <Password />;
  }
}

function Dashboard() {
  const { user } = useAuth();
  const [data, setData] = useState<Record<string, unknown> | null>(null);
  const [products, setProducts] = useState<Row[]>([]);
  const [sales, setSales] = useState<Row[]>([]);
  const [error, setError] = useState<unknown>(null);
  const [busy, setBusy] = useState(false);
  const load = useCallback(async () => {
    setBusy(true);
    setError(null);
    try {
      const [summary, inventory, recentSales] = await Promise.all([
        request<Record<string, unknown>>('/dashboard'),
        user.permissions.includes('products.read') ? request<{ items: Row[] }>(`/products${standard(5)}`) : Promise.resolve({ items: [] }),
        user.permissions.includes('sales.read') ? request<{ items: Row[] }>(`/sales${standard(5)}`) : Promise.resolve({ items: [] }),
      ]);
      setData(summary);
      setProducts(inventory.items);
      setSales(recentSales.items);
    } catch (reason) { setError(reason); } finally { setBusy(false); }
  }, [user.permissions]);
  useEffect(() => { void load(); }, [load]);
  return (
    <>
      <PageTitle eyebrow="OVERVIEW" title={`Good ${new Date().getHours() < 12 ? 'morning' : new Date().getHours() < 17 ? 'afternoon' : 'evening'}, ${user.fullName.split(' ')[0]}`} description="A clear snapshot of today’s shop activity." action={<Button variant="secondary" onClick={() => void load()} disabled={busy}>{busy ? 'Refreshing…' : 'Refresh overview'}</Button>} />
      <ErrorMessage error={error} retry={() => void load()} />
      <div className="metric-grid">
        <Metric label="Sales today" value={money(data?.todaySalesTotal)} detail={`${data?.todaySalesCount ?? 0} completed transactions`} />
        <Metric label="Low stock items" value={String(data?.lowStockProducts ?? '—')} detail="Review products at reorder level" tone="orange" />
        <Metric label="Cash session" value={data?.openCashSession ? 'Active' : 'Not started'} detail={String((data?.openCashSession as Row | null)?.reference ?? 'Open a session to record cash')} tone={data?.openCashSession ? 'green' : 'slate'} />
      </div>
      {data && !data.openCashSession && user.permissions.includes('sales.create') ? <Notice tone="warning">
        <span>{user.permissions.includes('cash.open') ? 'Open a cash session before recording sales.' : 'No cash session is open. Ask a supervisor to open one before recording sales.'}</span>
        {user.permissions.includes('cash.open') ? <a className="button button-secondary" href="/cash">Open cash session</a> : null}
      </Notice> : null}
      <div className="quick-actions">
        {user.permissions.includes('sales.create') ? <QuickLink href="/pos" title="New sale" detail="Start a point-of-sale transaction" /> : null}
        {user.permissions.includes('receipts.create') ? <QuickLink href="/receipts" title="Receive goods" detail="Record an incoming supplier delivery" /> : null}
        {user.permissions.includes('stock.count') ? <QuickLink href="/stock-counts" title="Stock count" detail="Record a physical stock check" /> : null}
        {user.permissions.includes('expenses.create') ? <QuickLink href="/expenses" title="Record expense" detail="Submit an operating expense" /> : null}
      </div>
      {!busy && user.permissions.includes('products.read') && products.length === 0 && (user.permissions.includes('products.create') || user.permissions.includes('receipts.create')) ? <Card className="getting-started">
        <div className="section-heading"><div><h2>Getting started</h2><p>Set up the catalogue and receive stock before making your first sale.</p></div></div>
        <div className="quick-actions">
          {user.permissions.includes('products.create') ? <QuickLink href="/products" title="1. Add products" detail="Create the items your shop sells" /> : null}
          {user.permissions.includes('receipts.create') ? <QuickLink href="/receipts" title="2. Receive stock" detail="Record the first supplier delivery" /> : null}
          {!data?.openCashSession && user.permissions.includes('cash.open') ? <QuickLink href="/cash" title="3. Open a cash session" detail="Prepare the drawer before sales" /> : null}
        </div>
      </Card> : null}
      <div className="dashboard-columns">
        <Card><div className="section-heading"><div><h2>Shop inventory</h2><p>Current on-hand quantity and reorder level</p></div>{user.permissions.includes('products.read') ? <a className="text-link" href="/products">View products →</a> : null}</div><DataTable rows={products} /></Card>
        <Card><div className="section-heading"><div><h2>Recent sales</h2><p>Latest completed transactions</p></div></div><DataTable rows={sales} /></Card>
      </div>
    </>
  );
}

function Metric({ label, value, detail, tone = 'green' }: { label: string; value: string; detail: string; tone?: string }) {
  return <Card className="metric-card"><span className={`metric-icon ${tone}`} aria-hidden="true">●</span><span className="metric-label">{label}</span><strong className="metric-value">{value}</strong><span className="metric-detail">{detail}</span></Card>;
}

function QuickLink({ href, title, detail }: { href: string; title: string; detail: string }) {
  return <a className="quick-link" href={href}><span><strong>{title}</strong><small>{detail}</small></span><b>→</b></a>;
}

function ResourcePage({ config, lookup }: { config: ResourceConfig; lookup?: (values: Record<string, string>) => Promise<void> }) {
  const { user } = useAuth();
  const [rows, setRows] = useState<Row[]>([]);
  const [values, setValues] = useState<Record<string, string>>({});
  const [modal, setModal] = useState(false);
  const [editing, setEditing] = useState<Row | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const can = (permission: string) => user.permissions.includes(permission);

  const load = useCallback(async () => {
    setBusy(true);
    setError(null);
    try {
      const result = await request<{ items: Row[] }>(config.path);
      setRows(result.items ?? []);
    } catch (reason) { setError(reason); } finally { setBusy(false); }
  }, [config.path]);
  useEffect(() => { void load(); }, [load]);

  function openForm(row: Row | null = null) {
    setEditing(row);
    const initial: Record<string, string> = {};
    for (const field of config.fields) {
      const snakeName = field.name.replace(/[A-Z]/g, (letter) => `_${letter.toLowerCase()}`);
      const value = row?.[field.name] ?? row?.[snakeName];
      initial[field.name] = value === undefined || value === null
        ? field.initial ?? ''
        : String(value);
    }
    if (row?.is_active !== undefined && config.fields.some((field) => field.name === 'isActive')) initial.isActive = String(Boolean(row.is_active));
    if (row?.role_id !== undefined && config.fields.some((field) => field.name === 'roleId')) initial.roleId = String(row.role_id);
    setValues(initial);
    setError(null);
    setModal(true);
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      if (lookup) await lookup(values);
      const body = config.payload ? config.payload(values) : values;
      if (editing && config.patchPath) await request(config.patchPath(Number(editing.id)), { method: 'PATCH', body });
      else await request(config.createPath ?? config.path, { method: 'POST', body });
      setModal(false);
      setNotice(editing ? 'Changes saved.' : config.success);
      await load();
    } catch (reason) { setError(reason); } finally { setBusy(false); }
  }

  async function runAction(action: NonNullable<ResourceConfig['actions']>[number], row: Row) {
    if (!window.confirm(`${action.label} ${String(row.reference ?? row.name ?? 'this record')}?`)) return;
    try {
      setError(null);
      if (await action.run(row) === false) return;
      setNotice(`${action.label} complete.`);
      await load();
    } catch (reason) { setError(reason); }
  }

  const fields = editing
    ? config.fields.filter((field) => field.name !== 'password' && field.name !== 'averageCost')
    : config.fields;

  return (
    <>
      <PageTitle eyebrow={config.eyebrow} title={config.title} description={config.description}
        action={can(config.createPermission ?? `${config.permission.split('.')[0]}.create`) ? <Button onClick={() => openForm()}>{`Add ${config.title.replace(/s$/, '').toLowerCase()}`}</Button> : undefined} />
      {notice ? <Notice tone="success">{notice}</Notice> : null}
      <ErrorMessage error={error} retry={() => void load()} />
      <Card>
        <div className="section-heading"><div><h2>{config.title} register</h2><p>{rows.length} records</p></div><Button variant="secondary" onClick={() => void load()} disabled={busy}>{busy ? 'Loading…' : 'Refresh'}</Button></div>
        {config.actions?.length ? <div className="table-scroll"><table><thead><tr>{[...new Set(rows.flatMap((row) => Object.keys(row)))].filter((key) => !['permissions'].includes(key)).map((key) => <th key={key}>{key.replaceAll('_', ' ')}</th>)}<th>Actions</th></tr></thead><tbody>
          {rows.map((row) => {
            const columns = [...new Set(rows.flatMap((item) => Object.keys(item)))].filter((key) => !['permissions'].includes(key));
            return <tr key={String(row.id)}>{columns.map((key) => <td key={key}>{Array.isArray(row[key]) ? (row[key] as unknown[]).join(', ') : String(row[key] ?? '—')}</td>)}<td><div className="row-actions">
              {config.patchPath && can(`${config.permission.split('.')[0]}.update`) ? <Button variant="quiet" onClick={() => openForm(row)}>Edit</Button> : null}
              {config.actions?.filter((action) => can(action.permission) && (action.when?.(row) ?? true)).map((action) => <Button key={action.label} variant="quiet" onClick={() => void runAction(action, row)}>{action.label}</Button>)}
            </div></td></tr>;
          })}
        </tbody></table></div> : <DataTable rows={rows} empty={busy ? 'Loading records…' : `No ${config.title.toLowerCase()} found.`} />}
      </Card>
      {modal ? <Modal title={editing ? `Edit ${config.title.replace(/s$/, '').toLowerCase()}` : `Add ${config.title.replace(/s$/, '').toLowerCase()}`} onClose={() => setModal(false)}>
        <Form className="stack-form" onSubmit={(event) => void submit(event)}>
          <div className="form-grid">{fields.map((field) => field.options
            ? <Select key={field.name} label={field.label} value={values[field.name] ?? ''} options={field.options} onChange={(value) => setValues((old) => ({ ...old, [field.name]: value }))} required={field.required} />
            : <Field key={field.name} label={field.label} type={field.type} value={values[field.name] ?? ''} onChange={(value) => setValues((old) => ({ ...old, [field.name]: value }))} required={field.required} />)}
          </div>
          <ErrorMessage error={error} />
          <div className="form-actions"><Button type="button" variant="secondary" onClick={() => setModal(false)}>Cancel</Button><Button type="submit" disabled={busy}>{busy ? 'Saving…' : editing ? 'Save changes' : 'Save'}</Button></div>
        </Form>
      </Modal> : null}
    </>
  );
}

function Products() {
  const [categories, setCategories] = useState<{ label: string; value: string }[]>([]);
  const [lookupError, setLookupError] = useState<unknown>(null);
  useEffect(() => {
    void request<{ items: { id: number; name: string }[] }>('/categories')
      .then((result) => setCategories(result.items.map((entry) => ({ label: entry.name, value: String(entry.id) }))))
      .catch(setLookupError);
  }, []);
  const config: ResourceConfig = {
    title: 'Products', eyebrow: 'SHOP MANAGEMENT', description: 'Manage the catalogue, pricing and current stock.',
    path: `/products${standard()}`, permission: 'products.read', createPermission: 'products.create', createPath: '/products', patchPath: (id) => `/products/${id}`,
    fields: [
      { name: 'name', label: 'Product name', required: true },
      { name: 'barcode', label: 'Barcode (optional)' },
      { name: 'categoryId', label: 'Category', options: categories },
      { name: 'unit', label: 'Unit', initial: 'piece', required: true },
      { name: 'averageCost', label: 'Initial average cost (UGX)', type: 'number', initial: '0' },
      { name: 'sellingPrice', label: 'Selling price (UGX)', type: 'number', required: true },
      { name: 'reorderLevel', label: 'Reorder level', type: 'number', initial: '0' },
    ],
    payload: (v) => ({ ...v, categoryId: v.categoryId || null, barcode: v.barcode || null }),
    success: 'Product added to the catalogue.',
    actions: [{
      label: 'Archive', permission: 'products.archive',
      run: (row) => request(`/products/${row.id}/archive`, { method: 'POST', body: {} }),
    }],
  };
  return <><ErrorMessage error={lookupError} retry={() => {
    void request<{ items: { id: number; name: string }[] }>('/categories')
      .then((result) => { setCategories(result.items.map((entry) => ({ label: entry.name, value: String(entry.id) }))); setLookupError(null); })
      .catch(setLookupError);
  }} /><ResourcePage config={config} /></>;
}

function Suppliers() {
  return <ResourcePage config={{
    title: 'Suppliers', eyebrow: 'SHOP MANAGEMENT', description: 'Keep supplier contacts current for incoming deliveries.',
    path: `/suppliers${standard()}`, permission: 'suppliers.read', createPermission: 'suppliers.create', createPath: '/suppliers', patchPath: (id) => `/suppliers/${id}`,
    fields: [
      { name: 'name', label: 'Supplier name', required: true }, { name: 'contactName', label: 'Contact person' },
      { name: 'phone', label: 'Phone' }, { name: 'email', label: 'Email', type: 'email' }, { name: 'address', label: 'Address' },
      { name: 'isActive', label: 'Active (true or false)', initial: 'true' },
    ], payload: (v) => ({ ...v, isActive: v.isActive === 'true' }), success: 'Supplier added.',
  }} />;
}

function Customers() {
  const { user } = useAuth();
  return <>
  <ResourcePage config={{
    title: 'Customers', eyebrow: 'CUSTOMERS & CREDIT', description: 'Manage customer and organization billing details, account limits and outstanding balances.',
    path: `/customers${standard()}`, permission: 'customers.read', createPermission: 'customers.create', createPath: '/customers', patchPath: (id) => `/customers/${id}`,
    fields: [
      { name: 'customerType', label: 'Customer type', required: true, initial: 'individual', options: [{ value: 'individual', label: 'Individual' }, { value: 'organization', label: 'Organization' }] },
      { name: 'name', label: 'Customer / account display name', required: true },
      { name: 'organizationName', label: 'Organization / company name' }, { name: 'contactName', label: 'Contact person' },
      { name: 'phone', label: 'Phone' }, { name: 'email', label: 'Email', type: 'email' }, { name: 'billingAddress', label: 'Billing address' },
      { name: 'creditLimit', label: 'Credit limit (UGX)', type: 'number', initial: '0' },
    ], payload: (v) => ({ ...v, creditLimit: v.creditLimit || '0' }), success: 'Customer added.',
  }} />
  {user.permissions.includes('credit.read') ? <CreditPayments /> : null}
  </>;
}

function CreditPayments() {
  const { user } = useAuth();
  const [customers, setCustomers] = useState<Row[]>([]);
  const [customerId, setCustomerId] = useState('');
  const [ledger, setLedger] = useState<Row[]>([]);
  const [amount, setAmount] = useState('');
  const [method, setMethod] = useState('cash');
  const [reference, setReference] = useState('');
  const [error, setError] = useState<unknown>(null);
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    void request<{ items: Row[] }>(`/customers${standard()}`)
      .then((result) => setCustomers(result.items))
      .catch(setError);
  }, []);
  async function loadStatement() {
    if (!customerId) return;
    setError(null);
    try {
      const result = await request<{ items: Row[] }>(`/customers/${customerId}/statement`);
      setLedger(result.items);
    } catch (reason) { setError(reason); }
  }
  const balances = useMemo(() => {
    const bySale = new Map<number, { saleId: number; saleReference: string; balance: number }>();
    for (const item of ledger) {
      if (!item.sale_id) continue;
      const saleId = Number(item.sale_id);
      const entry = bySale.get(saleId) ?? { saleId, saleReference: String(item.sale_reference ?? saleId), balance: 0 };
      entry.balance += Number(item.amount);
      bySale.set(saleId, entry);
    }
    return [...bySale.values()].filter((item) => item.balance > 0).sort((a, b) => a.saleId - b.saleId);
  }, [ledger]);
  async function recordPayment(event: FormEvent) {
    event.preventDefault();
    const requestedAmount = Number(amount);
    if (requestedAmount <= 0) { setError(new Error('Enter a payment amount greater than zero.')); return; }
    let remaining = Math.round(requestedAmount * 100);
    const allocations: { saleId: number; amount: string }[] = [];
    for (const balance of balances) {
      if (!remaining) break;
      const balanceMinor = Math.round(balance.balance * 100);
      const allocation = Math.min(remaining, balanceMinor);
      allocations.push({ saleId: balance.saleId, amount: (allocation / 100).toFixed(2) });
      remaining -= allocation;
    }
    if (remaining > 0) { setError(new Error('The payment is greater than the customer’s outstanding balance.')); return; }
    setBusy(true); setError(null);
    try {
      await request(`/customers/${customerId}/credit-payments`, {
        method: 'POST',
        body: { idempotencyKey: newKey('credit-payment'), amount: requestedAmount.toFixed(2), method, paymentReference: reference || null, allocations },
      });
      setAmount(''); setReference(''); setNotice('Credit payment recorded and allocated to the oldest outstanding sales.'); await loadStatement();
    } catch (reason) { setError(reason); } finally { setBusy(false); }
  }
  return <Card className="credit-card">
    <div className="section-heading"><div><h2>Customer credit</h2><p>Review account activity and apply payments to the oldest balances first.</p></div></div>
    <div className="inline-form"><Select label="Customer" value={customerId} onChange={(value) => { setCustomerId(value); setLedger([]); setNotice(''); }} options={customers.map((customer) => ({ value: String(customer.id), label: String(customer.name) }))} /><Button variant="secondary" disabled={!customerId} onClick={() => void loadStatement()}>Load account</Button></div>
    {notice ? <Notice tone="success">{notice}</Notice> : null}<ErrorMessage error={error} />
    {ledger.length ? <>
      <div className="credit-summary"><strong>Outstanding: {money(balances.reduce((total, item) => total + item.balance, 0))}</strong><span>{balances.length} open sale balances</span></div>
      <DataTable rows={balances.map((item) => ({ sale_id: item.saleId, sale_reference: item.saleReference, balance: money(item.balance) }))} empty="No outstanding credit." />
    </> : customerId ? <div className="empty">Load the account statement to see current balances.</div> : null}
    {user.permissions.includes('credit.payment') && ledger.length ? <Form className="credit-payment-form" onSubmit={(event) => void recordPayment(event)}>
      <Field label="Payment amount (UGX)" type="number" value={amount} onChange={setAmount} required />
      <Select label="Payment method" value={method} onChange={setMethod} options={['cash','mobile_money','card','bank_transfer'].map((value) => ({ value, label: value.replaceAll('_',' ') }))} />
      <Field label="Payment reference (optional)" value={reference} onChange={setReference} />
      <Button type="submit" disabled={busy || balances.length === 0}>{busy ? 'Recording…' : 'Record credit payment'}</Button>
    </Form> : null}
  </Card>;
}

function Expenses() {
  return <ResourcePage config={{
    title: 'Expenses', eyebrow: 'FINANCE', description: 'Submit operating expenses and review pending requests.',
    path: `/expenses${standard()}`, permission: 'expenses.read', createPermission: 'expenses.create', createPath: '/expenses',
    fields: [
      { name: 'category', label: 'Category', required: true }, { name: 'amount', label: 'Amount (UGX)', type: 'number', required: true },
      { name: 'expenseDate', label: 'Expense date', type: 'date', initial: dateToday() }, { name: 'description', label: 'Description', required: true },
      { name: 'paymentMethod', label: 'Payment method', required: true, options: ['cash', 'mobile_money', 'card', 'bank_transfer'].map((value) => ({ value, label: value.replace('_', ' ') })) },
      { name: 'externalReference', label: 'External reference' },
    ],
    payload: (v) => ({ ...v, idempotencyKey: newKey('expense') }),
    success: 'Expense submitted for review.',
    actions: [{
      label: 'Review', permission: 'expenses.approve', when: (row) => row.status === 'pending',
      run: async (row) => {
        const decision = window.prompt('Decision: approve or reject', 'approve');
        if (decision === null) return false;
        if (decision !== 'approve' && decision !== 'reject') throw new Error('Choose approve or reject.');
        const note = window.prompt('Review note');
        if (note === null) return false;
        if (!note.trim()) throw new Error('A review note is required.');
        await request(`/expenses/${row.id}/review`, { method: 'POST', body: { decision, note } });
      },
    }, {
      label: 'Reverse', permission: 'expenses.reverse', when: (row) => row.status === 'approved',
      run: async (row) => {
        const reason = window.prompt('Reason for reversal');
        if (reason === null) return false;
        if (!reason.trim()) throw new Error('A reason for reversal is required.');
        await request(`/expenses/${row.id}/reverse`, { method: 'POST', body: { reason } });
      },
    }],
  }} />;
}

function Users() {
  const [roles, setRoles] = useState<{ label: string; value: string }[]>([]);
  useEffect(() => {
    void request<{ items: { id: number; name: string }[] }>('/roles').then((result) => setRoles(result.items.map((role) => ({ label: role.name.replaceAll('_', ' '), value: String(role.id) })))).catch(() => setRoles([]));
  }, []);
  const [tab, setTab] = useState<'users' | 'roles'>('users');
  if (tab === 'roles') return <Roles onBack={() => setTab('users')} />;
  return <>
    <ResourcePage config={{
      title: 'User access', eyebrow: 'ADMINISTRATION', description: 'Create staff accounts and manage assigned roles.',
      path: `/users${standard()}`, permission: 'users.read', createPermission: 'users.create', createPath: '/users', patchPath: (id) => `/users/${id}`,
      fields: [
        { name: 'fullName', label: 'Full name', required: true }, { name: 'email', label: 'Email', type: 'email', required: true },
        { name: 'password', label: 'Initial password (at least 12 characters)', type: 'password', required: true },
        { name: 'roleId', label: 'Role', options: roles, required: true }, { name: 'isActive', label: 'Active (true or false)', initial: 'true' },
      ], payload: (v) => ({ fullName: v.fullName, email: v.email, ...(v.password ? { password: v.password } : {}), roleId: Number(v.roleId), isActive: v.isActive === 'true' }), success: 'Staff account created.',
      actions: [{
        label: 'Reset password', permission: 'users.update',
        run: async (row) => {
          const result = await request<{ temporaryPassword: string }>(`/users/${row.id}/password`, { method: 'POST', body: {} });
          window.alert(`Temporary password (share privately): ${result.temporaryPassword}`);
        },
      }],
    }} />
    <div className="section-spacer"><Button variant="secondary" onClick={() => setTab('roles')}>Manage roles and permissions</Button></div>
  </>;
}

function Roles({ onBack }: { onBack: () => void }) {
  const [roles, setRoles] = useState<Row[]>([]);
  const [permissions, setPermissions] = useState<Row[]>([]);
  const [selected, setSelected] = useState<Row | null>(null);
  const [keys, setKeys] = useState<string[]>([]);
  const [error, setError] = useState<unknown>(null);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [notice, setNotice] = useState('');
  const load = useCallback(async () => {
    try {
      const [r, p] = await Promise.all([request<{ items: Row[] }>('/roles'), request<{ items: Row[] }>('/permissions')]);
      setRoles(r.items); setPermissions(p.items);
    } catch (reason) { setError(reason); }
  }, []);
  useEffect(() => { void load(); }, [load]);
  async function savePermissions() {
    if (!selected) return;
    try {
      await request(`/roles/${selected.id}/permissions`, { method: 'PATCH', body: { permissions: keys } });
      setNotice('Role permissions saved.'); setSelected(null); await load();
    } catch (reason) { setError(reason); }
  }
  async function createRole(event: FormEvent) {
    event.preventDefault();
    try {
      await request('/roles', { method: 'POST', body: { name, description, permissions: [] } });
      setName(''); setDescription(''); setNotice('Role created.'); await load();
    } catch (reason) { setError(reason); }
  }
  return <>
    <PageTitle eyebrow="ADMINISTRATION" title="Roles & permissions" description="Control which system actions are available to each staff role." action={<Button variant="secondary" onClick={onBack}>Back to staff</Button>} />
    {notice ? <Notice tone="success">{notice}</Notice> : null}<ErrorMessage error={error} />
    <div className="dashboard-columns"><Card><h2>Roles</h2><div className="role-list">{roles.map((role) => <button className="role-row" key={String(role.id)} onClick={() => { setSelected(role); setKeys((role.permissions as string[]) ?? []); }}><span><strong>{String(role.name)}</strong><small>{String(role.description ?? '')}</small></span><b>→</b></button>)}</div></Card>
      <Card><h2>Create a role</h2><Form className="stack-form" onSubmit={(event) => void createRole(event)}><Field label="Role name (lowercase, underscores)" value={name} onChange={setName} required /><Field label="Description" value={description} onChange={setDescription} required /><Button type="submit">Create role</Button></Form></Card></div>
    {selected ? <Modal title={`Permissions: ${String(selected.name)}`} onClose={() => setSelected(null)}><div className="permission-list">{permissions.map((permission) => {
      const key = String(permission.permission_key);
      return <label key={key} className="permission-item"><input type="checkbox" checked={keys.includes(key)} onChange={(event) => setKeys((current) => event.target.checked ? [...current, key] : current.filter((entry) => entry !== key))} /><span><strong>{key}</strong><small>{String(permission.description ?? '')}</small></span></label>;
    })}</div><div className="form-actions"><Button variant="secondary" onClick={() => setSelected(null)}>Cancel</Button><Button onClick={() => void savePermissions()}>Save permissions</Button></div></Modal> : null}
  </>;
}

function Receipts() {
  const { user } = useAuth();
  const [rows, setRows] = useState<Row[]>([]);
  const [suppliers, setSuppliers] = useState<Row[]>([]);
  const [products, setProducts] = useState<Row[]>([]);
  const [open, setOpen] = useState(false);
  const [supplierId, setSupplierId] = useState('');
  const [invoice, setInvoice] = useState('');
  const [lines, setLines] = useState([{ productId: '', quantity: '1', unitCost: '0.00' }]);
  const [error, setError] = useState<unknown>(null);
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const can = (permission: string) => user.permissions.includes(permission);
  const load = useCallback(async () => {
    try {
      const [r, s, p] = await Promise.all([
        request<{ items: Row[] }>(`/receipts${standard()}`),
        request<{ items: Row[] }>(`/suppliers${standard()}`),
        request<{ items: Row[] }>(`/products${standard()}`),
      ]);
      setRows(r.items); setSuppliers(s.items.filter((item) => Boolean(item.is_active))); setProducts(p.items);
    } catch (reason) { setError(reason); }
  }, []);
  useEffect(() => { void load(); }, [load]);
  async function submit(event: FormEvent) {
    event.preventDefault(); setBusy(true); setError(null);
    try {
      const result = await request<{ receipt: Row }>('/receipts', { method: 'POST', body: {
        idempotencyKey: newKey('receipt'), supplierId: Number(supplierId), invoiceReference: invoice || null,
        items: lines.map((line) => ({ ...line, productId: Number(line.productId) })),
      } });
      setOpen(false); setNotice(`Goods receipt ${String(result.receipt.reference)} posted.`); await load();
    } catch (reason) { setError(reason); } finally { setBusy(false); }
  }
  async function reverse(row: Row) {
    const reason = window.prompt('Reason for reversing this goods receipt');
    if (!reason) return;
    try {
      await request(`/receipts/${row.id}/reverse`, { method: 'POST', body: { reason } }); setNotice('Receipt reversed.'); await load();
    } catch (cause) { setError(cause); }
  }
  return <>
    <PageTitle eyebrow="SHOP MANAGEMENT" title="Goods received" description="Record supplier deliveries and review posted receipts." action={can('receipts.create') ? <Button onClick={() => setOpen(true)}>Receive goods</Button> : undefined} />
    {notice ? <Notice tone="success">{notice}</Notice> : null}<ErrorMessage error={error} retry={() => void load()} />
    <Card><div className="section-heading"><div><h2>Receipt register</h2><p>{rows.length} deliveries</p></div><Button variant="secondary" onClick={() => void load()}>Refresh</Button></div>
      <div className="table-scroll"><table><thead><tr>{['reference','supplier','invoice_reference','received_at','line_count','status','received_by'].map((key) => <th key={key}>{key.replaceAll('_',' ')}</th>)}<th>Actions</th></tr></thead><tbody>{rows.map((row) => <tr key={String(row.id)}>{['reference','supplier','invoice_reference','received_at','line_count','status','received_by'].map((key) => <td key={key}>{String(row[key] ?? '—')}</td>)}<td>{can('receipts.reverse') && row.status === 'posted' ? <Button variant="quiet" onClick={() => void reverse(row)}>Reverse</Button> : '—'}</td></tr>)}</tbody></table></div>
    </Card>
    {open ? <Modal title="Record goods received" onClose={() => setOpen(false)}><Form className="stack-form" onSubmit={(event) => void submit(event)}>
      <Select label="Supplier" value={supplierId} onChange={setSupplierId} required options={suppliers.map((s) => ({ value: String(s.id), label: String(s.name) }))} />
      <Field label="Invoice / delivery reference (optional)" value={invoice} onChange={setInvoice} />
      {lines.map((line, index) => <div className="line-form" key={index}><Select label="Product" value={line.productId} onChange={(productId) => setLines((items) => items.map((item, i) => i === index ? { ...item, productId } : item))} required options={products.map((p) => ({ value: String(p.id), label: `${p.name} · ${p.code}` }))} /><Field label="Quantity" type="number" value={line.quantity} onChange={(quantity) => setLines((items) => items.map((item, i) => i === index ? { ...item, quantity } : item))} required /><Field label="Unit cost (UGX)" type="number" value={line.unitCost} onChange={(unitCost) => setLines((items) => items.map((item, i) => i === index ? { ...item, unitCost } : item))} required /></div>)}
      <Button type="button" variant="secondary" onClick={() => setLines((items) => [...items, { productId: '', quantity: '1', unitCost: '0.00' }])}>Add another product</Button>
      <ErrorMessage error={error} /><div className="form-actions"><Button type="button" variant="secondary" onClick={() => setOpen(false)}>Cancel</Button><Button type="submit" disabled={busy}>{busy ? 'Posting…' : 'Post receipt'}</Button></div>
    </Form></Modal> : null}
  </>;
}

function Pos() {
  const { user } = useAuth();
  const [products, setProducts] = useState<Row[]>([]);
  const [customers, setCustomers] = useState<Row[]>([]);
  const [quotes, setQuotes] = useState<Row[]>([]);
  const [cashSession, setCashSession] = useState<Row | null>(null);
  const [search, setSearch] = useState('');
  const [cart, setCart] = useState<{ product: Row; quantity: string }[]>([]);
  const [quote, setQuote] = useState<PosQuote | null>(null);
  const [method, setMethod] = useState('cash');
  const [documentType, setDocumentType] = useState('receipt');
  const [customerId, setCustomerId] = useState('');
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
  const [validUntil, setValidUntil] = useState(() => new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10));
  const [conversionQuote, setConversionQuote] = useState<DocumentQuote | null>(null);
  const [idempotencyKey, setIdempotencyKey] = useState(() => newKey('sale'));
  const [discount, setDiscount] = useState('0.00');
  const [error, setError] = useState<unknown>(null);
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [reviewOpen, setReviewOpen] = useState(false);
  const [retryReview, setRetryReview] = useState(false);
  const [receipt, setReceipt] = useState<SaleDocument | null>(null);
  const [printQuote, setPrintQuote] = useState<DocumentQuote | null>(null);
  const needsCustomer = documentType === 'invoice' || documentType === 'quotation' || method === 'credit';
  const customer = customers.find((entry) => String(entry.id) === customerId);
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
      ? customer ? `${String(customer.organization_name || customer.name)}${customer.contact_name ? ` · ${String(customer.contact_name)}` : ''}` : 'Choose a customer'
      : clientMode === 'new'
        ? `${clientDetails.organizationName || clientDetails.name}${clientDetails.contactName ? ` · ${clientDetails.contactName}` : ''}`
        : 'Walk-in';
  const clientSelectionValid = conversionQuote
    ? !(method === 'credit' && conversionQuote.customer_id === null)
    : needsCustomer
      ? (clientMode === 'existing' && Boolean(customerId)) || (clientMode === 'new' && hasClientDetails)
      : clientMode === 'walk-in' || (clientMode === 'existing' && Boolean(customerId)) || (clientMode === 'new' && hasClientDetails);
  const load = useCallback(async () => {
    try {
      const [p, c, sessions, quoteResult] = await Promise.all([
        request<{ items: Row[] }>(`/products${standard()}`),
        request<{ items: Row[] }>(`/customers${standard()}`),
        request<{ items: Row[] }>(`/cash/sessions${standard(10)}`),
        user.permissions.includes('sales.read') ? request<{ items: Row[] }>(`/quotes${standard()}`) : Promise.resolve({ items: [] }),
      ]);
      setProducts(p.items.filter((product) => Number(product.on_hand) > 0));
      setCustomers(c.items.filter((customer) => Boolean(customer.is_active)));
      setCashSession(sessions.items.find((session) => session.status === 'open') ?? null);
      setQuotes(quoteResult.items);
    } catch (reason) { setError(reason); }
  }, [user.permissions]);
  useEffect(() => { void load(); }, [load]);
  useEffect(() => {
    if (!printQuote) return;
    const clear = () => setPrintQuote(null);
    window.addEventListener('afterprint', clear, { once: true });
    window.print();
    return () => window.removeEventListener('afterprint', clear);
  }, [printQuote]);
  const quoteBody = useMemo(() => ({ discount: user.permissions.includes('sales.discount') ? discount : '0.00', items: cart.map((line) => ({ productId: Number(line.product.id), quantity: line.quantity })) }), [cart, discount, user.permissions]);
  useEffect(() => {
    let active = true;
    setQuote(null);
    setError(null);
    if (!cart.length) { setQuote(null); return () => { active = false; }; }
    const timer = window.setTimeout(() => {
      void request<PosQuote>('/sales/quote', { method: 'POST', body: quoteBody }).then((result) => active && setQuote(result)).catch((reason) => active && setError(reason));
    }, 250);
    return () => { active = false; window.clearTimeout(timer); };
  }, [cart.length, quoteBody]);
  function addProduct(product: Row) {
    setConversionQuote(null);
    setCart((items) => {
      const existing = items.find((item) => item.product.id === product.id);
      if (existing) return items.map((item) => item.product.id === product.id ? { ...item, quantity: String(Number(item.quantity) + 1) } : item);
      return [...items, { product, quantity: '1' }];
    });
  }
  function reviewSale() {
    if (documentType === 'quotation') {
      if (!clientSelectionValid) { setError(new Error('Select a customer or enter complete client details before saving a quotation.')); return; }
      if (!quote || !cart.length) return;
    } else {
      if (!cashSession) { setError(new Error('Open a cash session before completing a sale.')); return; }
      if (!conversionQuote && (!quote || !cart.length)) return;
      if (!clientSelectionValid) {
        setError(new Error(method === 'credit'
          ? 'Choose an existing customer for a credit sale.'
          : 'Enter client details or choose a customer for this document.'));
        return;
      }
    }
    setError(null);
    setRetryReview(false);
    setReviewOpen(true);
  }
  async function confirmSale() {
    setReviewOpen(false);
    setRetryReview(false);
    setBusy(true); setError(null);
    try {
      if (documentType === 'quotation') {
        const result = await request<{ quote: Row }>('/quotes', { method: 'POST', body: {
          idempotencyKey,
          customerId: clientMode === 'existing' ? Number(customerId) : null,
          ...(clientMode === 'new' ? {
            customerDetails: clientDetails,
            saveCustomer,
          } : {}),
          validUntil,
          discount: user.permissions.includes('sales.discount') ? discount : '0.00',
          items: cart.map((line) => ({ productId: Number(line.product.id), quantity: line.quantity })),
        } });
        setNotice(`Quotation ${String(result.quote.reference)} saved. Stock was not reserved.`);
        setIdempotencyKey(newKey('sale'));
        setCart([]); setQuote(null); setCustomerId(''); setClientMode('walk-in');
        setClientDetails({ customerType: 'individual', name: '', organizationName: '', contactName: '', phone: '', email: '', billingAddress: '' });
        setSaveCustomer(false); await load();
        return;
      }
      const total = String(conversionQuote?.total ?? quote?.total);
      const path = conversionQuote ? `/quotes/${conversionQuote.id}/convert` : '/sales';
      const body = conversionQuote
        ? {
            idempotencyKey,
            documentType,
            payments: [{ method, amount: total }],
          }
        : {
            idempotencyKey,
            documentType,
          customerId: clientMode === 'existing' && customerId ? Number(customerId) : null,
          ...(clientMode === 'new' ? {
            customerDetails: clientDetails,
            saveCustomer,
          } : {}),
            discount: user.permissions.includes('sales.discount') ? discount : '0.00',
            items: cart.map((line) => ({ productId: Number(line.product.id), quantity: line.quantity })),
            payments: [{ method, amount: total }],
          };
      const result = await request<{ sale: SaleDocument }>(path, { method: 'POST', body });
      setReceipt(result.sale); setCart([]); setConversionQuote(null); setIdempotencyKey(newKey('sale'));
      setClientMode('walk-in'); setCustomerId('');
      setClientDetails({ customerType: 'individual', name: '', organizationName: '', contactName: '', phone: '', email: '', billingAddress: '' });
      setSaveCustomer(false); await load();
    } catch (reason) {
      setError(reason);
      setRetryReview(reason instanceof ApiError && ['network_error', 'invalid_server_response'].includes(reason.code));
    } finally { setBusy(false); }
  }
  if (receipt) return <>
    <PageTitle eyebrow="POINT OF SALE" title={receipt.document_type === 'invoice' ? 'Invoice issued' : 'Sale complete'} description="The server recorded the transaction and updated shop stock." />
    <Card className="receipt print-document">
      <div className="success-check no-print">✓</div>
      <DocumentPrint sale={receipt} />
      <div className="receipt-actions no-print">
        <Button onClick={() => window.print()}>Print document</Button>
        <Button variant="secondary" onClick={() => setReceipt(null)}>Start another sale</Button>
      </div>
    </Card>
  </>;
  const visible = products.filter((p) => `${p.name} ${p.code} ${p.barcode ?? ''}`.toLowerCase().includes(search.toLowerCase()));
  const total = conversionQuote?.total ?? quote?.total;
  return <>
    <PageTitle eyebrow="SHOP COUNTER" title="Point of sale" description="Build a sale with live stock availability and server-calculated totals." />
    {notice ? <Notice tone="success">{notice}</Notice> : null}
    {documentType !== 'quotation' && !conversionQuote ? (cashSession ? <Notice tone="success">Cash session open: <strong>{String(cashSession.reference)}</strong></Notice> : <Notice tone="warning">Open a cash session before recording sales.</Notice>) : null}
    <ErrorMessage error={error} retry={retryReview ? reviewSale : undefined} />
    {retryReview ? <Notice tone="info">Your sale details are still on screen. Review them and try again; the same request key helps prevent a duplicate if the server already recorded it.</Notice> : null}
    <div className="pos-grid"><Card><div className="section-heading"><div><h2>Product catalogue</h2><p>{products.length} items in stock</p></div></div><Field label="Search products" value={search} onChange={setSearch} placeholder="Search name or product code" /><div className="product-grid">{visible.map((product) => <button key={String(product.id)} className="product-tile" onClick={() => addProduct(product)}><strong>{String(product.name)}</strong><small>{String(product.code)}</small><span>{money(product.selling_price)} · {String(product.on_hand)} {String(product.unit)}</span></button>)}</div></Card>
      <Card><div className="section-heading"><div><h2>Current sale</h2><p>{conversionQuote ? `${conversionQuote.items.length} quoted product lines` : `${cart.length} product lines`}</p></div>{cart.length || conversionQuote ? <Button variant="quiet" onClick={() => { setCart([]); setQuote(null); setConversionQuote(null); }}>Clear</Button> : null}</div>
        <Select label="Document" value={documentType} onChange={(value) => {
          setDocumentType(value);
          if (value === 'quotation') setConversionQuote(null);
          if (value !== 'receipt' && clientMode === 'walk-in') setClientMode('new');
        }} options={[{ value: 'receipt', label: 'Receipt' }, { value: 'invoice', label: 'Invoice' }, { value: 'quotation', label: 'Quotation' }]} />
        {conversionQuote ? <Notice tone="info">Converting {conversionQuote.reference} for {conversionQuote.customer_name}. Current prices and stock will be checked again when completed.</Notice> : null}
        {conversionQuote?.items.map((line, index) => <div className="cart-line" key={`${String(line.product_id ?? index)}-${index}`}><div><strong>{String(line.product_name ?? line.name ?? 'Item')}</strong><small>{String(line.quantity ?? '')} {String(line.unit ?? '')} × {money(line.unit_price ?? line.unitPrice)}</small></div><strong>{money(line.line_total ?? line.lineTotal)}</strong></div>)}
        {!cart.length && !conversionQuote ? <div className="empty">Select a product to get started.</div> : null}
        {cart.map((line) => <div className="cart-line" key={String(line.product.id)}><div><strong>{String(line.product.name)}</strong><small>{money(line.product.selling_price)} per {String(line.product.unit)}</small></div><input aria-label={`Quantity of ${String(line.product.name)}`} type="number" min="0.001" step="0.001" value={line.quantity} onChange={(event) => setCart((items) => items.map((item) => item.product.id === line.product.id ? { ...item, quantity: event.target.value } : item))} /><Button variant="quiet" onClick={() => setCart((items) => items.filter((item) => item.product.id !== line.product.id))}>Remove</Button></div>)}
        {!conversionQuote ? <>
          <Select
            label="Client"
            value={clientMode}
            onChange={(value) => setClientMode(value as 'walk-in' | 'existing' | 'new')}
            options={[
              ...(method === 'credit' ? [] : (documentType === 'receipt' ? [{ value: 'walk-in', label: 'Walk-in' }] : [])),
              { value: 'existing', label: 'Existing customer' },
              ...(method === 'credit' ? [] : [{ value: 'new', label: 'Enter new client details' }]),
            ]}
          />
          {clientMode === 'existing' ? <Select
            label="Customer"
            value={customerId}
            onChange={setCustomerId}
            options={customers.map((c) => ({ value: String(c.id), label: `${String(c.name)}${c.organization_name ? ` · ${String(c.organization_name)}` : ''}` }))}
            required
          /> : null}
          {clientMode === 'existing' && !customerId ? <Notice tone="warning">{customers.length ? 'Choose a customer, or change Client to Walk-in or Enter new client details.' : 'No saved customers are available. Choose Enter new client details, or use Walk-in for a receipt.'}</Notice> : null}
          {customer && clientMode === 'existing' ? <p className="muted">{String(customer.customer_type) === 'organization' ? String(customer.organization_name ?? customer.name) : String(customer.name)}{customer.contact_name ? ` · Contact: ${String(customer.contact_name)}` : ''}</p> : null}
          {clientMode === 'new' ? <div className="stack-form">
            <Select label="Client type" value={clientDetails.customerType} onChange={(customerType) => setClientDetails((current) => ({ ...current, customerType }))} options={[{ value: 'individual', label: 'Individual' }, { value: 'organization', label: 'Company or organization' }]} />
            <Field label={clientDetails.customerType === 'organization' ? 'Account / client name' : 'Client name'} value={clientDetails.name} onChange={(name) => setClientDetails((current) => ({ ...current, name }))} required />
            {clientDetails.customerType === 'organization' ? <Field label="Company or organization name" value={clientDetails.organizationName} onChange={(organizationName) => setClientDetails((current) => ({ ...current, organizationName }))} required /> : null}
            <Field label="Contact person (optional)" value={clientDetails.contactName} onChange={(contactName) => setClientDetails((current) => ({ ...current, contactName }))} />
            <Field label="Phone (optional)" value={clientDetails.phone} onChange={(phone) => setClientDetails((current) => ({ ...current, phone }))} />
            <Field label="Email (optional)" type="email" value={clientDetails.email} onChange={(email) => setClientDetails((current) => ({ ...current, email }))} />
            <Field label="Billing address (optional)" value={clientDetails.billingAddress} onChange={(billingAddress) => setClientDetails((current) => ({ ...current, billingAddress }))} />
            {user.permissions.includes('customers.create') ? <label className="inline-form">
              <input type="checkbox" checked={saveCustomer} onChange={(event) => setSaveCustomer(event.target.checked)} />
              <span>Save this client to the customer list</span>
            </label> : null}
            {clientDetailsIssue ? <Notice tone="warning">{clientDetailsIssue}</Notice> : null}
          </div> : null}
        </> : null}
        {documentType !== 'quotation' ? <Select label="Payment method" value={method} onChange={(value) => { setMethod(value); if (value === 'credit') setClientMode('existing'); }} options={['cash','mobile_money','card','bank_transfer',...(conversionQuote?.customer_id === null ? [] : ['credit'])].map((m) => ({ value: m, label: m.replaceAll('_', ' ') }))} /> : null}
        {documentType === 'quotation' ? <Field label="Quotation valid through" type="date" value={validUntil} onChange={setValidUntil} required /> : null}
        {user.permissions.includes('sales.discount') ? <Field label="Discount (UGX)" type="number" value={discount} onChange={setDiscount} disabled={Boolean(conversionQuote)} /> : null}
        <div className="sale-total"><span>Total</span><strong>{money(total)}</strong></div>
        <Button onClick={reviewSale} disabled={busy || (!conversionQuote && (!quote || !cart.length)) || (documentType !== 'quotation' && !cashSession) || !clientSelectionValid || !user.permissions.includes('sales.create')}>{documentType === 'quotation' ? 'Review quotation' : 'Review sale'}</Button>
      </Card>
    </div>
    {reviewOpen ? <Modal title={documentType === 'quotation' ? 'Review quotation' : 'Review sale'} onClose={() => setReviewOpen(false)}>
      <p className="muted">Check the client, items, and total before saving.</p>
      <div className="review-summary">
        <p><strong>Client</strong><span>{reviewClient}</span></p>
        {documentType === 'quotation'
          ? <p><strong>Valid through</strong><span>{validUntil}</span></p>
          : <p><strong>Payment</strong><span>{method.replaceAll('_', ' ')}</span></p>}
      </div>
      {conversionQuote ? conversionQuote.items.map((line, index) => <div className="cart-line" key={`review-${index}`}>
        <span>{String(line.product_name ?? line.name ?? 'Item')} · {String(line.quantity ?? '')} {String(line.unit ?? '')}</span>
        <strong>{money(line.line_total ?? line.lineTotal)}</strong>
      </div>) : cart.map((line) => <div className="cart-line" key={`review-${String(line.product.id)}`}>
        <span>{String(line.product.name)} · {line.quantity} {String(line.product.unit)}</span>
        <strong>{money(quote?.items?.find((item) => Number(item.productId) === Number(line.product.id))?.lineTotal)}</strong>
      </div>)}
      <div className="sale-total"><span>{documentType === 'quotation' ? 'Quoted total' : 'Amount due'}</span><strong>{money(total)}</strong></div>
      <div className="form-actions">
        <Button variant="secondary" onClick={() => setReviewOpen(false)}>Back to sale</Button>
        <Button onClick={() => void confirmSale()} disabled={busy}>{busy ? 'Saving…' : documentType === 'quotation' ? 'Save quotation' : conversionQuote ? 'Complete sale from quotation' : 'Complete sale'}</Button>
      </div>
    </Modal> : null}
    {user.permissions.includes('sales.read') ? <Card className="sales-history"><div className="section-heading"><div><h2>Saved quotations</h2><p>Quotes do not reserve stock; conversion rechecks current price and stock.</p></div><Button variant="secondary" onClick={() => void load()}>Refresh</Button></div>
      {quotes.length ? <div className="table-scroll"><table><thead><tr>{['reference','customer_name','organization_name','total','valid_until','status'].map((key) => <th key={key}>{key.replaceAll('_',' ')}</th>)}<th>Actions</th></tr></thead><tbody>{quotes.map((row) => <tr key={String(row.id)}>{['reference','customer_name','organization_name','total','valid_until','status'].map((key) => <td key={key}>{key === 'total' ? money(row[key]) : String(row[key] ?? '—')}</td>)}<td className="row-actions"><Button variant="quiet" onClick={() => void request<{ quote: DocumentQuote }>(`/quotes/${row.id}`).then((result) => setPrintQuote(result.quote)).catch(setError)}>Print</Button>{row.status === 'open' ? <><Button variant="quiet" onClick={() => void request<{ quote: DocumentQuote }>(`/quotes/${row.id}`).then((result) => { setConversionQuote(result.quote); setDocumentType('receipt'); setCustomerId(result.quote.customer_id === null ? '' : String(result.quote.customer_id)); setCart([]); setQuote(null); setMethod('cash'); setNotice('Choose receipt or invoice and payment method to convert this quotation.'); }).catch(setError)}>Convert</Button><Button variant="quiet" onClick={() => void request(`/quotes/${row.id}/cancel`, { method: 'POST', body: {} }).then(load).catch(setError)}>Cancel</Button></> : '—'}</td></tr>)}</tbody></table></div> : <div className="empty">No saved quotations yet.</div>}
    </Card> : null}
    {printQuote ? <div className="print-document receipt"><QuotationPrint quote={printQuote} /></div> : null}
    {user.permissions.includes('sales.read') ? <SalesHistory /> : null}
  </>;
}

type DocumentQuote = Row & {
  id: number;
  reference: string;
  customer_id: number | null;
  customer_name: string;
  customer_type: string;
  organization_name: string | null;
  contact_name: string | null;
  phone: string | null;
  email: string | null;
  billing_address: string | null;
  valid_until: string;
  subtotal: string;
  discount: string;
  tax_rate_percent: string;
  tax: string;
  total: string;
  items: Row[];
};
type SaleDocument = Row & {
  id: number;
  reference: string;
  document_type: string;
  invoice_reference: string | null;
  billing_name: string | null;
  billing_organization: string | null;
  billing_contact_name: string | null;
  billing_address: string | null;
  billing_phone: string | null;
  billing_email: string | null;
  items: Row[];
  payments: Row[];
};

function DocumentPrint({ sale }: { sale: SaleDocument }) {
  const title = sale.document_type === 'invoice' ? 'INVOICE' : 'SALES RECEIPT';
  const lines = sale.items ?? [];
  return <div className="document-content">
    <div className="document-business"><strong>Hospital Shop</strong><small>Sales document</small></div>
    <h2>{title}</h2>
    <div className="document-meta"><span>Reference</span><strong>{String(sale.invoice_reference ?? sale.reference)}</strong><span>Date</span><strong>{String(sale.created_at ?? '')}</strong></div>
    {sale.billing_name || sale.customer ? <div className="document-customer">
      <strong>Bill to</strong>
      <span>{String(sale.billing_organization || sale.billing_name || sale.customer)}</span>
      {sale.billing_organization && sale.billing_name ? <span>{String(sale.billing_name)}</span> : null}
      {sale.billing_contact_name ? <span>Attn: {String(sale.billing_contact_name)}</span> : null}
      {sale.billing_address ? <span>{String(sale.billing_address)}</span> : null}
      {sale.billing_phone ? <span>{String(sale.billing_phone)}</span> : null}
      {sale.billing_email ? <span>{String(sale.billing_email)}</span> : null}
    </div> : null}
    <table className="document-lines"><thead><tr><th>Item</th><th>Qty</th><th>Unit price</th><th>Amount</th></tr></thead><tbody>{lines.map((line, index) => <tr key={`${String(line.product_id ?? index)}-${index}`}><td>{String(line.product_name ?? 'Item')}</td><td>{String(line.quantity ?? '')} {String(line.unit ?? '')}</td><td>{money(line.unit_price)}</td><td>{money(line.line_total)}</td></tr>)}</tbody></table>
    <div className="document-totals"><span>Subtotal <strong>{money(sale.subtotal)}</strong></span><span>Discount <strong>{money(sale.discount)}</strong></span><span>Tax <strong>{money(sale.tax)}</strong></span><span className="document-grand-total">Total <strong>{money(sale.total)}</strong></span></div>
    {sale.payments?.length ? <div className="document-payments"><strong>Payment</strong>{sale.payments.map((payment, index) => <span key={index}>{String(payment.method ?? 'Payment').replaceAll('_', ' ')} <b>{money(payment.amount)}</b></span>)}</div> : null}
    <p className="document-footer">{sale.document_type === 'invoice' ? 'Thank you. Please retain this invoice for your records.' : 'Thank you for shopping with us.'}</p>
  </div>;
}

function QuotationPrint({ quote }: { quote: DocumentQuote }) {
  const billTo = quote.organization_name || quote.customer_name;
  return <div className="document-content">
    <div className="document-business"><strong>Hospital Shop</strong><small>Sales quotation</small></div>
    <h2>QUOTATION</h2>
    <div className="document-meta"><span>Reference</span><strong>{String(quote.reference)}</strong><span>Valid through</span><strong>{String(quote.valid_until)}</strong><span>Prepared</span><strong>{String(quote.created_at ?? '')}</strong></div>
    <div className="document-customer"><strong>Prepared for</strong><span>{String(billTo)}</span>
      {quote.organization_name && quote.customer_name ? <span>{String(quote.customer_name)}</span> : null}
      {quote.contact_name ? <span>Attn: {String(quote.contact_name)}</span> : null}
      {quote.billing_address ? <span>{String(quote.billing_address)}</span> : null}
      {quote.phone ? <span>{String(quote.phone)}</span> : null}{quote.email ? <span>{String(quote.email)}</span> : null}
    </div>
    <table className="document-lines"><thead><tr><th>Item</th><th>Qty</th><th>Unit price</th><th>Amount</th></tr></thead><tbody>{quote.items.map((line, index) => <tr key={`${String(line.product_id ?? index)}-${index}`}><td>{String(line.product_name ?? line.name ?? 'Item')}</td><td>{String(line.quantity ?? '')} {String(line.unit ?? '')}</td><td>{money(line.unit_price ?? line.unitPrice)}</td><td>{money(line.line_total ?? line.lineTotal)}</td></tr>)}</tbody></table>
    <div className="document-totals"><span>Subtotal <strong>{money(quote.subtotal)}</strong></span><span>Discount <strong>{money(quote.discount)}</strong></span><span>Tax <strong>{money(quote.tax)}</strong></span><span className="document-grand-total">Quoted total <strong>{money(quote.total)}</strong></span></div>
    <p className="document-footer">This quotation does not reserve stock. Prices and availability are confirmed when converted to a sale.</p>
  </div>;
}

function SalesHistory() {
  const { user } = useAuth();
  const [rows, setRows] = useState<Row[]>([]);
  const [error, setError] = useState<unknown>(null);
  const [notice, setNotice] = useState('');
  const [printSale, setPrintSale] = useState<SaleDocument | null>(null);
  const load = useCallback(async () => {
    try { setRows((await request<{ items: Row[] }>(`/sales${standard()}`)).items); setError(null); }
    catch (reason) { setError(reason); }
  }, []);
  useEffect(() => { void load(); }, [load]);
  useEffect(() => {
    if (!printSale) return;
    const clear = () => setPrintSale(null);
    window.addEventListener('afterprint', clear, { once: true });
    window.print();
    return () => window.removeEventListener('afterprint', clear);
  }, [printSale]);
  async function print(row: Row) {
    try {
      const result = await request<{ sale: SaleDocument }>(`/sales/${row.id}`);
      setPrintSale(result.sale);
    } catch (cause) { setError(cause); }
  }
  async function reverse(row: Row) {
    const reason = window.prompt(`Reason for reversing ${String(row.reference)}`);
    if (!reason?.trim()) return;
    try {
      await request(`/sales/${row.id}/reverse`, { method: 'POST', body: { reason } });
      setNotice(`Sale ${String(row.reference)} reversed.`); await load();
    } catch (cause) { setError(cause); }
  }
  return <Card className="sales-history"><div className="section-heading"><div><h2>Recent sales</h2><p>Completed transactions and reversals</p></div><Button variant="secondary" onClick={() => void load()}>Refresh</Button></div>
    {notice ? <Notice tone="success">{notice}</Notice> : null}<ErrorMessage error={error} retry={() => void load()} />
    <div className="table-scroll"><table><thead><tr>{['reference','document_type','invoice_reference','total','status','created_at','cashier','customer'].map((key) => <th key={key}>{key.replaceAll('_',' ')}</th>)}<th>Action</th></tr></thead><tbody>{rows.map((row) => <tr key={String(row.id)}>{['reference','document_type','invoice_reference','total','status','created_at','cashier','customer'].map((key) => <td key={key}>{key === 'total' ? money(row[key]) : String(row[key] ?? '—')}</td>)}<td className="row-actions"><Button variant="quiet" onClick={() => void print(row)}>Print</Button>{row.status === 'posted' && user.permissions.includes('sales.reverse') ? <Button variant="quiet" onClick={() => void reverse(row)}>Reverse</Button> : null}</td></tr>)}</tbody></table></div>
    {printSale ? <div className="print-document receipt"><DocumentPrint sale={printSale} /></div> : null}
  </Card>;
}

function Cash() {
  const { user } = useAuth();
  const [rows, setRows] = useState<Row[]>([]);
  const [error, setError] = useState<unknown>(null);
  const [notice, setNotice] = useState('');
  const [amount, setAmount] = useState('');
  const [counted, setCounted] = useState('');
  const [movementAmount, setMovementAmount] = useState('');
  const [movementType, setMovementType] = useState('in');
  const [reason, setReason] = useState('');
  const load = useCallback(async () => {
    try { setRows((await request<{ items: Row[] }>(`/cash/sessions${standard()}`)).items); } catch (cause) { setError(cause); }
  }, []);
  useEffect(() => { void load(); }, [load]);
  const open = rows.find((row) => Number(row.user_id) === user.id && row.status === 'open');
  async function run(path: string, body: unknown, success: string) {
    try { await request(path, { method: 'POST', body }); setNotice(success); setError(null); await load(); }
    catch (cause) { setError(cause); }
  }
  return <>
    <PageTitle eyebrow="FINANCE" title="Cash sessions" description="Track opening float, cash activity, closing counts and variances." />
    {notice ? <Notice tone="success">{notice}</Notice> : null}<ErrorMessage error={error} retry={() => void load()} />
    {!open && user.permissions.includes('cash.open') ? <Card className="inline-form"><Field label="Opening float (UGX)" value={amount} onChange={setAmount} type="number" /><Button onClick={() => void run('/cash/sessions/open', { openingFloat: amount }, 'Cash session opened.')}>Open cash session</Button></Card> : null}
    {open ? <Card><div className="section-heading"><div><h2>Active session · {String(open.reference)}</h2><p>Opened by {String(open.cashier)} at {String(open.opened_at)}</p></div></div>
      <div className="inline-form"><Field label="Cash movement amount (UGX)" value={movementAmount} onChange={setMovementAmount} type="number" /><Select label="Movement" value={movementType} onChange={setMovementType} options={[{ value: 'in', label: 'Cash in' },{ value: 'out', label: 'Cash out' }]} /><Field label="Reason" value={reason} onChange={setReason} /><Button variant="secondary" onClick={() => void run('/cash/movements', { idempotencyKey: newKey('cash'), type: movementType, amount: movementAmount, reason }, 'Cash movement recorded.')}>Record movement</Button></div>
      <Notice tone="info">System-expected cash: {money(open.expected_cash)}. The session closes only when the physical count matches exactly; mismatches leave it open.</Notice>
      {user.permissions.includes('cash.close') ? <div className="inline-form"><Field label="Counted cash (UGX)" value={counted} onChange={setCounted} type="number" /><Button variant="secondary" onClick={() => void run(`/cash/sessions/${open.id}/close`, { countedCash: counted }, 'Cash session closed with an exact cash match.')}>Close session</Button></div> : null}</Card> : null}
    <Card><div className="section-heading"><div><h2>Session register</h2><p>{rows.length} sessions</p></div><Button variant="secondary" onClick={() => void load()}>Refresh</Button></div><DataTable rows={rows} /></Card>
    {user.permissions.includes('cash.approve') ? rows.filter((row) => row.status === 'pending_review').map((row) => <Card key={String(row.id)}><h2>Return legacy variance session {String(row.reference)}</h2><p>Variance: {money(row.variance)}. Variance overrides are disabled; return it for recounting.</p><Field label="Review note" value={reason} onChange={setReason} required /><div className="form-actions"><Button variant="secondary" onClick={() => void run(`/cash/sessions/${row.id}/review`, { decision: 'reject', note: reason }, 'Session returned for recounting.')}>Return for recount</Button></div></Card>) : null}
  </>;
}

function StockCounts() {
  const [rows, setRows] = useState<Row[]>([]);
  const [products, setProducts] = useState<Row[]>([]);
  const [reason, setReason] = useState('');
  const [items, setItems] = useState([{ productId: '', countedQuantity: '' }]);
  const [error, setError] = useState<unknown>(null);
  const [notice, setNotice] = useState('');
  const load = useCallback(async () => {
    try {
      const [c,p] = await Promise.all([request<{ items: Row[] }>(`/stock-counts${standard()}`),request<{ items: Row[] }>(`/products${standard()}`)]);
      setRows(c.items); setProducts(p.items);
    } catch (cause) { setError(cause); }
  }, []);
  useEffect(() => { void load(); }, [load]);
  async function create(event: FormEvent) {
    event.preventDefault();
    try { await request('/stock-counts',{method:'POST',body:{idempotencyKey:newKey('count'),reason,items:items.map((item)=>({productId:Number(item.productId),countedQuantity:item.countedQuantity}))}});setNotice('Stock count submitted for review.');setReason('');await load(); }
    catch(cause){setError(cause);}
  }
  async function review(row: Row, decision: string) {
    const note = window.prompt(`Review note for ${String(row.reference)}`); if (!note) return;
    try { await request(`/stock-counts/${row.id}/review`,{method:'POST',body:{decision,note}});setNotice('Stock count review saved.');await load(); } catch(cause){setError(cause);}
  }
  return <>
    <PageTitle eyebrow="INVENTORY CONTROL" title="Stock counts" description="Compare physical quantities with recorded stock before applying adjustments." />
    {notice ? <Notice tone="success">{notice}</Notice> : null}<ErrorMessage error={error} retry={() => void load()} />
    <Card><h2>Start a stock count</h2><Form className="stack-form" onSubmit={(event)=>void create(event)}><Field label="Count reason" value={reason} onChange={setReason} required />
      {items.map((item,index)=><div className="line-form" key={index}><Select label="Product" value={item.productId} onChange={(productId)=>setItems((current)=>current.map((line,i)=>i===index?{...line,productId}:line))} options={products.map((product)=>({value:String(product.id),label:`${product.name} · ${product.on_hand} ${product.unit}`}))} required /><Field label="Counted quantity" type="number" value={item.countedQuantity} onChange={(countedQuantity)=>setItems((current)=>current.map((line,i)=>i===index?{...line,countedQuantity}:line))} required /></div>)}
      <Button type="button" variant="secondary" onClick={()=>setItems((current)=>[...current,{productId:'',countedQuantity:''}])}>Add product</Button><Button type="submit">Submit count</Button></Form></Card>
    <Card><div className="section-heading"><div><h2>Count register</h2><p>{rows.length} counts</p></div><Button variant="secondary" onClick={()=>void load()}>Refresh</Button></div><DataTable rows={rows} /></Card>
    {rows.filter((row)=>row.status==='pending').map((row)=><Card key={String(row.id)}><h2>Review {String(row.reference)}</h2><div className="form-actions"><Button onClick={()=>void review(row,'approve')}>Approve</Button><Button variant="secondary" onClick={()=>void review(row,'reject')}>Reject</Button></div></Card>)}
  </>;
}

function Reports() {
  const { user } = useAuth();
  const available = reports.filter((report) => user.permissions.includes(report.permission));
  const [selected, setSelected] = useState(available[0]?.key ?? 'sales');
  const [from, setFrom] = useState(() => new Date(Date.now() - 29 * 86400000).toISOString().slice(0,10));
  const [to, setTo] = useState(dateToday());
  const [data, setData] = useState<Row | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [busy, setBusy] = useState(false);
  const current = available.find((item) => item.key === selected) ?? available[0];
  const reportPath = current?.path;
  const path = reportPath ? `${reportPath}${reportPath.includes('?') ? '&' : '?'}from=${from}&to=${to}` : '';
  const load = useCallback(async () => {
    if (!reportPath) return;
    setBusy(true); setError(null);
    try { setData(await request<Row>(path)); } catch (cause) { setError(cause); } finally { setBusy(false); }
  }, [path, reportPath]);
  useEffect(()=>{void load();},[load]);
  async function exportCsv() {
    try {
      const result = await request<{filename:string;csv:string}>(`/reports/export?${new URLSearchParams({report:selected,from,to})}`);
      const url=URL.createObjectURL(new Blob([result.csv],{type:'text/csv;charset=utf-8'}));
      const anchor=document.createElement('a');anchor.href=url;anchor.download=result.filename;anchor.click();URL.revokeObjectURL(url);
    } catch(cause){setError(cause);}
  }
  return <>
    <PageTitle eyebrow="BUSINESS INTELLIGENCE" title="Reports" description="Review permission-controlled shop performance and export results." action={user.permissions.includes('reports.export')&&data?<Button variant="secondary" onClick={()=>void exportCsv()}>Export CSV</Button>:undefined} />
    <ErrorMessage error={error} retry={()=>void load()} />
    <Card><div className="report-tabs">{available.map((report)=><Button key={report.key} variant={selected===report.key?'secondary':'quiet'} onClick={()=>setSelected(report.key)}>{report.title}</Button>)}</div>
      {selected!=='stock'&&selected!=='credit'?<div className="inline-form"><Field label="From" type="date" value={from} onChange={setFrom}/><Field label="To" type="date" value={to} onChange={setTo}/><Button onClick={()=>void load()} disabled={busy}>{busy?'Preparing…':'Run report'}</Button></div>:null}
      {data?.summary ? <div className="metric-grid report-summary">{Object.entries(data.summary as Row).map(([label,value]) => <Metric key={label} label={label.replaceAll('_',' ')} value={typeof value === 'number' && label.toLowerCase().includes('total') ? money(value) : String(value)} detail="Selected period" />)}</div> : null}
      <DataTable rows={(data?.items as Row[]) ?? (data?.expensesByCategory as Row[]) ?? (data?.byProduct as Row[]) ?? []} empty={busy?'Preparing report…':'No rows for this report.'}/>
      {data?.byCashier?<div className="report-table"><h3>By cashier</h3><DataTable rows={data.byCashier as Row[]}/></div>:null}
      {data?.cashSessions?<div className="report-table"><h3>Cash sessions</h3><DataTable rows={[data.cashSessions as Row]}/></div>:null}
      {data?.byPaymentMethod?<div className="report-table"><h3>By payment method</h3><DataTable rows={data.byPaymentMethod as Row[]}/></div>:null}
    </Card>
  </>;
}

function Settings() {
  const [currency, setCurrency] = useState('UGX');
  const [tax, setTax] = useState('0');
  const [cashSessionReminderHours, setCashSessionReminderHours] = useState('8');
  const [error, setError] = useState<unknown>(null);
  const [notice, setNotice] = useState('');
  useEffect(()=>{void request<{settings:Record<string,string>}>('/settings').then((result)=>{setCurrency(result.settings.currency_code??'UGX');setTax(result.settings.tax_rate_percent??'0');setCashSessionReminderHours(result.settings.cash_session_reminder_hours??'8');}).catch(setError);},[]);
  async function save(event:FormEvent){event.preventDefault();try{await request('/settings',{method:'PATCH',body:{currencyCode:currency,taxRatePercent:tax,cashSessionReminderHours}});setNotice('Shop settings saved.');setError(null);}catch(cause){setError(cause);}}
  return <><PageTitle eyebrow="ADMINISTRATION" title="Shop settings" description="Configure currency, tax, and cash-session reminders."/>{notice?<Notice tone="success">{notice}</Notice>:null}<ErrorMessage error={error}/><Card className="narrow-card"><Form className="stack-form" onSubmit={(event)=>void save(event)}><Field label="Currency code" value={currency} onChange={setCurrency} required/><Field label="Tax rate (%)" type="number" value={tax} onChange={setTax} required/><Field label="Remind cashier after session is open (hours)" type="number" value={cashSessionReminderHours} onChange={setCashSessionReminderHours} required/><p className="muted">Enter a whole number from 1 to 24. A warning appears in the app; sessions are never closed automatically.</p><Button type="submit">Save settings</Button></Form></Card></>;
}

function LogPage({kind}:{kind:'audit'|'trace'}) {
  const [rows,setRows]=useState<Row[]>([]);
  const [error,setError]=useState<unknown>(null);
  const load=useCallback(async()=>{try{const result=await request<{items?:Row[];events?:Row[]}>(`/${kind}${standard()}`);setRows(result.items??result.events??[]);}catch(cause){setError(cause);}},[kind]);
  useEffect(()=>{void load();},[load]);
  return <><PageTitle eyebrow="GOVERNANCE" title={kind==='audit'?'Audit history':'Transaction trace'} description={kind==='audit'?'Review changes and administrative activity.':'Follow a transaction through related stock and cash records.'}/><ErrorMessage error={error} retry={()=>void load()}/><Card><div className="section-heading"><div><h2>{kind==='audit'?'Recent audit events':'Recent transaction events'}</h2><p>{rows.length} records</p></div><Button variant="secondary" onClick={()=>void load()}>Refresh</Button></div><DataTable rows={rows}/></Card></>;
}

function Trace() {
  const [reference,setReference]=useState('');
  const [data,setData]=useState<Row|null>(null);
  const [error,setError]=useState<unknown>(null);
  async function search(event:FormEvent){event.preventDefault();try{setData(await request<Row>(`/trace?reference=${encodeURIComponent(reference)}`));setError(null);}catch(cause){setError(cause);setData(null);}}
  return <><PageTitle eyebrow="GOVERNANCE" title="Transaction trace" description="Search a sale, receipt, cash session or reference to see related activity."/><Card><Form className="inline-form" onSubmit={(event)=>void search(event)}><Field label="Reference" value={reference} onChange={setReference} required placeholder="e.g. SALE-…"/><Button type="submit">Search trace</Button></Form><ErrorMessage error={error}/>{data?<DataTable rows={Array.isArray(data.items)?data.items as Row[]:[data]}/>:null}</Card></>;
}

function Password() {
  const [currentPassword,setCurrent]=useState('');
  const [newPassword,setNext]=useState('');
  const [confirm,setConfirm]=useState('');
  const [error,setError]=useState<unknown>(null);
  const [notice,setNotice]=useState('');
  async function save(event:FormEvent){event.preventDefault();if(newPassword!==confirm){setError(new Error('The new passwords do not match.'));return;}try{await request('/auth/change-password',{method:'POST',body:{currentPassword,newPassword}});setCurrent('');setNext('');setConfirm('');setNotice('Password changed successfully.');setError(null);}catch(cause){setError(cause);}}
  return <><PageTitle eyebrow="ACCOUNT" title="Change password" description="Use a strong password that is unique to your account."/><ErrorMessage error={error}/>{notice?<Notice tone="success">{notice}</Notice>:null}<Card className="narrow-card"><Form className="stack-form" onSubmit={(event)=>void save(event)}><Field label="Current password" type="password" value={currentPassword} onChange={setCurrent} required/><Field label="New password" type="password" value={newPassword} onChange={setNext} required/><Field label="Confirm new password" type="password" value={confirm} onChange={setConfirm} required/><Button type="submit">Update password</Button></Form></Card></>;
}
