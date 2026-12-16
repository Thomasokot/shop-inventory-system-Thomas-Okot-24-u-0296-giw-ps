import { FormEvent, createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Link, Navigate, Outlet, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { AppUser, request, signIn } from './api';
import { Button, Card, ErrorMessage, Field, Notice, PageTitle } from './components';
import Screens from './screens';

type AuthState = {
  user: AppUser;
  refreshUser: () => Promise<void>;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthState | null>(null);

export function useAuth() {
  const value = useContext(AuthContext);
  if (!value) throw new Error('Authentication context is unavailable.');
  return value;
}

const navigation = [
  { section: 'Workspace', label: 'Overview', path: '/', permission: '' },
  { section: 'Shop', label: 'Point of sale', path: '/pos', permission: 'sales.create' },
  { section: 'Shop', label: 'Products & stock', path: '/products', permission: 'products.read' },
  { section: 'Shop', label: 'Goods received', path: '/receipts', permission: 'receipts.read' },
  { section: 'Shop', label: 'Suppliers', path: '/suppliers', permission: 'suppliers.read' },
  { section: 'Finance', label: 'Cash sessions', path: '/cash', permission: 'cash.read' },
  { section: 'Finance', label: 'Customers & credit', path: '/customers', permission: 'customers.read' },
  { section: 'Finance', label: 'Expenses', path: '/expenses', permission: 'expenses.read' },
  { section: 'Insights', label: 'Reports', path: '/reports', permission: 'reports.sales' },
  { section: 'Insights', label: 'Transaction trace', path: '/trace', permission: 'trace.read' },
  { section: 'Insights', label: 'Audit history', path: '/audit', permission: 'audit.read' },
  { section: 'Administration', label: 'Stock counts', path: '/stock-counts', permission: 'stock.count' },
  { section: 'Administration', label: 'User access', path: '/users', permission: 'users.read' },
  { section: 'Administration', label: 'Settings', path: '/settings', permission: 'roles.manage' },
  { section: 'Account', label: 'Change password', path: '/password', permission: '' },
];

export default function App() {
  const [user, setUser] = useState<AppUser | null>(null);
  const [checking, setChecking] = useState(true);
  const [authError, setAuthError] = useState<unknown>(null);
  const location = useLocation();

  async function refreshUser() {
    try {
      const current = await request<AppUser>('/auth/me');
      setUser(current);
      setAuthError(null);
    } catch (error) {
      setUser(null);
      setAuthError(error);
    }
  }

  useEffect(() => {
    void refreshUser().finally(() => setChecking(false));
  }, []);

  async function signOut() {
    await request('/auth/logout', { method: 'POST' });
    setUser(null);
  }

  const authValue = useMemo(() => user ? { user, refreshUser, signOut } : null, [user]);
  if (checking) return <div className="boot-screen"><div className="brand-mark">H</div><strong>Hospital Shop</strong><span>Checking your account…</span></div>;
  const recoveryRoute = location.pathname === '/forgot-password' || location.pathname === '/reset-password';
  if (!user || recoveryRoute) {
    return <LoginScreen onSignedIn={setUser} onPasswordReset={() => setUser(null)} initialError={authError} />;
  }

  return (
    <AuthContext.Provider value={authValue}>
      <Routes>
        <Route element={<AppLayout />}>
          <Route path="/" element={<Screens page="dashboard" />} />
          <Route path="/pos" element={<Screens page="pos" />} />
          <Route path="/products" element={<Screens page="products" />} />
          <Route path="/receipts" element={<Screens page="receipts" />} />
          <Route path="/suppliers" element={<Screens page="suppliers" />} />
          <Route path="/cash" element={<Screens page="cash" />} />
          <Route path="/customers" element={<Screens page="customers" />} />
          <Route path="/expenses" element={<Screens page="expenses" />} />
          <Route path="/reports" element={<Screens page="reports" />} />
          <Route path="/stock-counts" element={<Screens page="stock-counts" />} />
          <Route path="/users" element={<Screens page="users" />} />
          <Route path="/settings" element={<Screens page="settings" />} />
          <Route path="/audit" element={<Screens page="audit" />} />
          <Route path="/trace" element={<Screens page="trace" />} />
          <Route path="/password" element={<Screens page="password" />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </AuthContext.Provider>
  );
}

function LoginScreen({
  onSignedIn,
  onPasswordReset,
  initialError,
}: {
  onSignedIn: (user: AppUser) => void;
  onPasswordReset: () => void;
  initialError: unknown;
}) {
  const location = useLocation();
  const navigate = useNavigate();
  const tokenProcessed = useRef(false);
  const [mode, setMode] = useState<'login' | 'forgot' | 'reset'>(() => {
    if (window.location.pathname === '/reset-password') return 'reset';
    if (window.location.pathname === '/forgot-password') return 'forgot';
    return 'login';
  });
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [resetToken, setResetToken] = useState(() => new URLSearchParams(window.location.hash.slice(1)).get('token') ?? '');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState<unknown>(null);
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (location.pathname === '/reset-password') {
      setMode('reset');
      if (!tokenProcessed.current) {
        const token = new URLSearchParams(window.location.hash.slice(1)).get('token') ?? '';
        if (token) setResetToken(token);
        tokenProcessed.current = true;
        if (window.location.hash) {
          navigate(`${location.pathname}${location.search}`, { replace: true, state: location.state });
        }
      }
    } else if (location.pathname === '/forgot-password') {
      setMode('forgot');
    } else {
      setMode('login');
    }
    setError(null);
  }, [location.pathname, location.search, location.state, navigate]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      onSignedIn(await signIn(email, password));
      navigate('/', { replace: true });
    } catch (reason) {
      setError(reason);
    } finally {
      setBusy(false);
    }
  }

  async function requestReset(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    setNotice('');
    try {
      const result = await request<{ message: string }>('/auth/password-reset/request', {
        method: 'POST',
        body: { email },
      });
      setNotice(result.message);
    } catch (reason) {
      setError(reason);
    } finally {
      setBusy(false);
    }
  }

  async function confirmReset(event: FormEvent) {
    event.preventDefault();
    if (!resetToken) {
      setError(new Error('This reset link is invalid or missing. Request a new password reset link.'));
      return;
    }
    if (newPassword !== confirmPassword) {
      setError(new Error('The new passwords do not match.'));
      return;
    }
    setBusy(true);
    setError(null);
    setNotice('');
    try {
      const result = await request<{ message: string }>('/auth/password-reset/confirm', {
        method: 'POST',
        body: { token: resetToken, newPassword },
      });
      setNotice(result.message);
      setResetToken('');
      setNewPassword('');
      setConfirmPassword('');
      onPasswordReset();
      navigate('/login', { replace: true });
    } catch (reason) {
      setError(reason);
    } finally {
      setBusy(false);
    }
  }

  const title = mode === 'forgot' ? 'Forgot your password?' : mode === 'reset' ? 'Choose a new password' : 'Welcome back';
  const subtitle = mode === 'forgot'
    ? 'Enter your staff email address and we’ll send a reset link if it matches an active account.'
    : mode === 'reset'
      ? 'Choose a new password to regain access to your account.'
      : 'Sign in with your staff account to continue.';

  return (
    <main className="login-page">
      <div className="login-brand">
        <div className="brand-mark">H</div>
        <div className="eyebrow">HOSPITAL OPERATIONS</div>
        <h1>Hospital Shop</h1>
        <p>Stock, sales and shop operations in one clear workspace.</p>
      </div>
      <Card className="login-card">
        <h2>{title}</h2>
        <p className="muted">{subtitle}</p>
        <ErrorMessage error={error ?? (initialError instanceof Error && !('code' in initialError) ? initialError : null)} />
        {notice ? <Notice tone="success">{notice}</Notice> : null}
        {mode === 'login' ? <form className="stack-form" onSubmit={(event) => void submit(event)}>
          <Field label="Email address" value={email} onChange={setEmail} type="email" placeholder="name@hospital.org" required />
          <Field label="Password" value={password} onChange={setPassword} type="password" placeholder="Enter your password" required />
          <Button type="submit" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</Button>
          <Link className="login-link" to="/forgot-password">Forgot your password?</Link>
        </form> : null}
        {mode === 'forgot' ? <form className="stack-form" onSubmit={(event) => void requestReset(event)}>
          <Field label="Staff email address" value={email} onChange={setEmail} type="email" placeholder="name@hospital.org" required />
          <Button type="submit" disabled={busy}>{busy ? 'Sending…' : 'Send reset link'}</Button>
          <Link className="login-link" to="/login">Back to sign in</Link>
        </form> : null}
        {mode === 'reset' ? <form className="stack-form" onSubmit={(event) => void confirmReset(event)}>
          <Field label="New password (at least 12 characters)" value={newPassword} onChange={setNewPassword} type="password" required />
          <Field label="Confirm new password" value={confirmPassword} onChange={setConfirmPassword} type="password" required />
          <Button type="submit" disabled={busy || !resetToken}>{busy ? 'Updating password…' : 'Reset password'}</Button>
          {!resetToken ? <Notice tone="warning">This link may be invalid or already used. Request a new one.</Notice> : null}
          <Link className="login-link" to="/login">Back to sign in</Link>
        </form> : null}
        <p className="login-footnote">Staff access only. Sign-in and recovery are protected by the server.</p>
      </Card>
    </main>
  );
}

function AppLayout() {
  const { user, signOut } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [cashReminder, setCashReminder] = useState<{ reference: string; reminderAfterHours: number } | null>(null);
  const [cashReminderError, setCashReminderError] = useState<unknown>(null);
  const sections = [...new Set(navigation.map((entry) => entry.section))];
  const canSee = (entry: typeof navigation[number]) => !entry.permission
    || user.permissions.includes(entry.permission)
    || (entry.permission === 'reports.sales' && user.permissions.some((permission) => permission.startsWith('reports.')));

  const checkCashReminder = useCallback(async () => {
    if (!user.permissions.includes('cash.read')) {
      setCashReminder(null);
      setCashReminderError(null);
      return;
    }
    try {
      const result = await request<{
        items: { user_id: number; reference: string; status: string; reminder_due: boolean; reminder_after_hours: number }[];
      }>('/cash/sessions?mine=1&limit=1');
      const ownSession = result.items.find((session) =>
        Number(session.user_id) === user.id && session.status === 'open' && session.reminder_due,
      );
      setCashReminder(ownSession
        ? { reference: ownSession.reference, reminderAfterHours: ownSession.reminder_after_hours }
        : null);
      setCashReminderError(null);
    } catch (error) {
      setCashReminderError(error);
    }
  }, [user.id, user.permissions]);

  useEffect(() => {
    void checkCashReminder();
    const timer = window.setInterval(() => void checkCashReminder(), 60_000);
    return () => window.clearInterval(timer);
  }, [checkCashReminder]);

  async function logout() {
    try {
      await signOut();
    } finally {
      navigate('/login', { replace: true });
    }
  }

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <Link className="brand" to="/"><span className="brand-mark">H</span><span><strong>Hospital Shop</strong><small>ADMINISTRATION</small></span></Link>
        <nav className="sidebar-nav" aria-label="Main navigation">
          {sections.map((section) => {
            const entries = navigation.filter((entry) => entry.section === section && canSee(entry));
            if (!entries.length) return null;
            return <div className="nav-section" key={section}><div className="nav-heading">{section}</div>{entries.map((entry) => (
              <Link key={entry.path} to={entry.path} className={`nav-link ${location.pathname === entry.path ? 'active' : ''}`}>
                <span className="nav-dot" aria-hidden="true" />{entry.label}
              </Link>
            ))}</div>;
          })}
        </nav>
        <div className="sidebar-user">
          <div className="avatar">{user.fullName.charAt(0).toUpperCase()}</div>
          <div className="sidebar-user-copy"><strong>{user.fullName}</strong><span>{user.role.replaceAll('_', ' ')}</span></div>
          <button className="icon-button" onClick={() => void logout()} aria-label="Sign out" title="Sign out">↗</button>
        </div>
      </aside>
      <main className="main-area">
        <header className="topbar">
          <div><span className="topbar-label">Hospital shop</span><span className="topbar-divider">/</span><strong>{navigation.find((entry) => entry.path === location.pathname)?.label ?? 'Workspace'}</strong></div>
          <div className="topbar-user"><span className="currency-pill">UGX</span><span>{user.fullName}</span><Button variant="quiet" onClick={() => void logout()}>Sign out</Button></div>
        </header>
        <div className="mobile-nav">
          {navigation.filter(canSee).map((entry) => <Link key={entry.path} to={entry.path} className={location.pathname === entry.path ? 'active' : ''}>{entry.label}</Link>)}
        </div>
        <div className="content">
          {cashReminderError ? <ErrorMessage error={cashReminderError} retry={() => void checkCashReminder()} /> : null}
          {cashReminder ? (
            <Notice tone="warning">
              Cash session {cashReminder.reference} has been open for at least {cashReminder.reminderAfterHours} hours. Recount and reconcile the drawer.{' '}
              <Link to="/cash">Review cash session</Link>
            </Notice>
          ) : null}
          <Outlet />
        </div>
      </main>
    </div>
  );
}
