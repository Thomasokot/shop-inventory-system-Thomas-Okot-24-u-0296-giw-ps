import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { ScrollView, Text, View, Pressable, useWindowDimensions, StyleSheet } from 'react-native';
import { Link, usePathname, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppUser, ApiError, logout, request } from '../api';
import { theme } from '../theme';
import { Button, ErrorNotice, Notice } from './UI';

const navigation = [
  { section: 'Workspace', label: 'Overview', href: '/(app)', symbol: '◫' },
  { section: 'Shop', label: 'Point of sale', href: '/(app)/pos', symbol: '＋', permission: 'sales.create' },
  { section: 'Shop', label: 'Products & stock', href: '/(app)/products', symbol: '▦', permission: 'products.read' },
  { section: 'Shop', label: 'Goods received', href: '/(app)/receipts', symbol: '⇩', permission: 'receipts.read' },
  { section: 'Shop', label: 'Suppliers', href: '/(app)/suppliers', symbol: '◉', permission: 'suppliers.read' },
  { section: 'Finance', label: 'Cash sessions', href: '/(app)/cash', symbol: '◷', permission: 'cash.read' },
  { section: 'Finance', label: 'Customers & credit', href: '/(app)/customers', symbol: '◎', permission: 'customers.read' },
  { section: 'Finance', label: 'Expenses', href: '/(app)/expenses', symbol: '↗', permission: 'expenses.read' },
  { section: 'Insights', label: 'Reports', href: '/(app)/reports', symbol: '▤', permission: 'reports.sales' },
  { section: 'Insights', label: 'Transaction trace', href: '/(app)/trace', symbol: '⌕', permission: 'trace.read' },
  { section: 'Insights', label: 'Audit history', href: '/(app)/audit', symbol: '⟳', permission: 'audit.read' },
  { section: 'Administration', label: 'Stock counts', href: '/(app)/stock-counts', symbol: '☷', permission: 'stock.count' },
  { section: 'Administration', label: 'User access', href: '/(app)/users', symbol: '♙', permission: 'users.read' },
  { section: 'Account', label: 'Settings', href: '/(app)/settings', symbol: '⚙', permission: 'roles.manage' },
  { section: 'Account', label: 'Password', href: '/(app)/password', symbol: '◆' },
] as const;

const groups = [...new Set(navigation.map((entry) => entry.section))];
const PermissionContext = createContext<ReadonlySet<string>>(new Set());

export function useCan(permission: string): boolean {
  return useContext(PermissionContext).has(permission);
}

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { width } = useWindowDimensions();
  const [user, setUser] = useState<AppUser | null>(null);
  const [loadError, setLoadError] = useState<unknown>(null);
  const [cashReminder, setCashReminder] = useState<{ reference: string; reminderAfterHours: number } | null>(null);
  const [cashReminderError, setCashReminderError] = useState<unknown>(null);
  const [signingOut, setSigningOut] = useState(false);
  const wide = width >= 1000;
  const permissions = useMemo(() => new Set(user?.permissions ?? []), [user?.permissions]);
  const canReadCash = permissions.has('cash.read');

  async function loadUser() {
    try {
      const currentUser = await request<AppUser>('/auth/me');
      setUser(currentUser);
      setLoadError(null);
    } catch (error) {
      if (error instanceof ApiError && error.code === 'unauthenticated') {
        router.replace('/login');
        return;
      }
      setLoadError(error);
    }
  }

  useEffect(() => {
    void loadUser();
  }, [pathname]);

  const checkCashReminder = useCallback(async () => {
    if (!user || !canReadCash) {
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
  }, [canReadCash, user?.id]);

  useEffect(() => {
    void checkCashReminder();
    const timer = setInterval(() => void checkCashReminder(), 60_000);
    return () => clearInterval(timer);
  }, [checkCashReminder]);

  async function signOut() {
    setSigningOut(true);
    try {
      await logout();
      router.replace('/login');
    } catch (error) {
      setSigningOut(false);
      setLoadError(error);
    }
  }

  function canView(entry: (typeof navigation)[number]) {
    if (!user || !('permission' in entry) || !entry.permission) return true;
    if (entry.permission === 'reports.sales') {
      return user.permissions.some((permission) => permission.startsWith('reports.'));
    }
    return user.permissions.includes(entry.permission);
  }

  function isActive(href: string) {
    return href === '/(app)' ? pathname === '/(app)' || pathname === '/(app)/' : pathname === href;
  }

  function renderLinks(vertical: boolean) {
    return groups.map((group) => {
      const items = navigation.filter((entry) => entry.section === group && canView(entry));
      if (items.length === 0) return null;
      return (
        <View key={group} style={styles.navGroup}>
          {vertical ? <Text style={styles.navSection}>{group}</Text> : null}
          <View style={vertical ? undefined : styles.horizontalLinks}>
            {items.map((entry) => (
              <Link key={entry.href} href={entry.href} asChild>
                <Pressable
                  accessibilityRole="link"
                  accessibilityState={{ selected: isActive(entry.href) }}
                  style={StyleSheet.flatten([
                  styles.navLink,
                  isActive(entry.href) ? styles.navLinkActive : null,
                  vertical ? null : styles.horizontalNavLink,
                ])}>
                  <Text style={[styles.navSymbol, isActive(entry.href) ? styles.navTextActive : null]}>
                    {entry.symbol}
                  </Text>
                  <Text style={[styles.navLabel, isActive(entry.href) ? styles.navTextActive : null]}>
                    {entry.label}
                  </Text>
                </Pressable>
              </Link>
            ))}
          </View>
        </View>
      );
    });
  }

  return (
    <PermissionContext.Provider value={permissions}>
    <SafeAreaView style={styles.safeArea}>
      <StatusBar style="dark" />
      <View style={styles.frame}>
        {wide ? (
          <View style={styles.sidebar}>
            <Link href="/(app)" style={styles.brand}>
              <View style={styles.brandMark}><Text style={styles.brandMarkText}>H</Text></View>
              <View>
                <Text style={styles.brandTitle}>Hospital Shop</Text>
                <Text style={styles.brandSubtitle}>ADMINISTRATION</Text>
              </View>
            </Link>
            <ScrollView style={styles.sidebarLinks} contentContainerStyle={styles.sidebarContent} showsVerticalScrollIndicator={false}>
              {renderLinks(true)}
            </ScrollView>
            <View style={styles.sidebarUser}>
              <View style={styles.avatar}><Text style={styles.avatarText}>{user?.fullName.charAt(0).toUpperCase() ?? '·'}</Text></View>
              <View style={styles.userCopy}>
                <Text numberOfLines={1} style={styles.userName}>{user?.fullName ?? 'Loading account…'}</Text>
                <Text style={styles.userRole}>{user?.role.replaceAll('_', ' ') ?? ''}</Text>
              </View>
              <Pressable accessibilityRole="button" accessibilityLabel="Sign out" onPress={() => void signOut()} style={styles.signOut}>
                <Text style={styles.signOutText}>{signingOut ? '…' : '⇥'}</Text>
              </Pressable>
            </View>
          </View>
        ) : null}

        <View style={styles.main}>
          <View style={styles.topbar}>
            {!wide ? (
              <Link href="/(app)" style={styles.mobileBrand}>
                <View style={styles.brandMarkSmall}><Text style={styles.brandMarkText}>H</Text></View>
                <Text style={styles.brandTitle}>Hospital Shop</Text>
              </Link>
            ) : <View style={styles.breadcrumb}><Text style={styles.breadcrumbLabel}>Hospital shop</Text><Text style={styles.breadcrumbDivider}>/</Text><Text style={styles.breadcrumbCurrent}>{navigation.find((entry) => isActive(entry.href))?.label ?? 'Workspace'}</Text></View>}
            <View style={styles.topbarActions}>
              <View style={styles.currency}><Text style={styles.currencyText}>UGX</Text></View>
              {!wide && user ? <Text style={styles.mobileUser}>{user.fullName}</Text> : null}
              {!wide ? <Pressable accessibilityRole="button" onPress={() => void signOut()}><Text style={styles.signOutText}>{signingOut ? '…' : 'Sign out'}</Text></Pressable> : null}
            </View>
          </View>

          {!wide ? (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.mobileNav} contentContainerStyle={styles.mobileNavContent}>
              {renderLinks(false)}
            </ScrollView>
          ) : null}

          <ScrollView style={styles.content} contentContainerStyle={styles.contentInner}>
            {loadError ? <ErrorNotice error={loadError} onRetry={() => void loadUser()} /> : null}
            {cashReminderError ? <ErrorNotice error={cashReminderError} onRetry={() => void checkCashReminder()} /> : null}
            {cashReminder ? (
              <Notice variant="warning">
                <Text>
                  Cash session {cashReminder.reference} has been open for at least {cashReminder.reminderAfterHours} hours. Recount and reconcile the drawer.
                </Text>
                <Button title="Review cash session" variant="secondary" onPress={() => router.push('/(app)/cash')} />
              </Notice>
            ) : null}
            {children}
          </ScrollView>
        </View>
      </View>
    </SafeAreaView>
    </PermissionContext.Provider>
  );
}

export function SessionGate({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<unknown>(null);

  useEffect(() => {
    let active = true;
    void import('../api').then(({ restoreAuthentication }) =>
      restoreAuthentication().then(() => active && setReady(true)).catch((reason: unknown) => {
        if (active) {
          setError(reason);
          setReady(true);
        }
      }),
    );
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (ready && !error) {
      void request<AppUser>('/auth/me')
        .then(() => router.replace('/(app)'))
        .catch((reason) => {
          if (reason instanceof ApiError && reason.code === 'unauthenticated') return;
          setError(reason);
        });
    } else if (ready && error instanceof ApiError && error.code === 'unauthenticated') {
      setError(null);
    }
  }, [ready]);

  if (ready) return <>{children}</>;
  return (
    <SafeAreaView style={styles.loginLoading}>
      <Text style={styles.brandTitle}>Hospital Shop</Text>
      <Text style={styles.description}>Connecting securely…</Text>
      {error ? <ErrorNotice error={error} onRetry={() => router.replace('/login')} /> : null}
      {error ? <Button title="Continue to sign in" onPress={() => router.replace('/login')} /> : null}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: theme.color.canvas },
  frame: { flex: 1, flexDirection: 'row' },
  sidebar: { width: 256, backgroundColor: theme.color.primaryDark, paddingHorizontal: 14, paddingTop: 20, paddingBottom: 14 },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 11, paddingHorizontal: 9, paddingVertical: 9, marginBottom: 24 },
  brandMark: { width: 42, height: 42, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.color.accent },
  brandMarkSmall: { width: 34, height: 34, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.color.accent },
  brandMarkText: { color: theme.color.primaryDark, fontSize: 18, fontWeight: '900' },
  brandTitle: { color: theme.color.ink, fontSize: 15, fontWeight: '800' },
  brandSubtitle: { color: '#BED5CC', fontSize: 9, letterSpacing: 1.4, marginTop: 3, fontWeight: '700' },
  sidebarLinks: { flex: 1 },
  sidebarContent: { paddingBottom: 16 },
  navGroup: { marginBottom: 15 },
  navSection: { color: '#91B3A5', fontSize: 9, fontWeight: '800', textTransform: 'uppercase', letterSpacing: 1.15, paddingHorizontal: 11, marginBottom: 7 },
  navLink: { minHeight: 40, flexDirection: 'row', alignItems: 'center', gap: 11, paddingHorizontal: 11, borderRadius: 10, marginBottom: 3, borderLeftWidth: 2, borderLeftColor: 'transparent' },
  navLinkActive: { backgroundColor: '#1D5949', borderLeftColor: theme.color.accent },
  navSymbol: { width: 18, color: '#B5D1C6', textAlign: 'center', fontSize: 16 },
  navLabel: { color: '#D8E6E0', fontSize: 12, fontWeight: '600' },
  navTextActive: { color: '#FFFFFF', fontWeight: '700' },
  sidebarUser: { flexDirection: 'row', alignItems: 'center', gap: 10, borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.12)', paddingTop: 14 },
  avatar: { width: 34, height: 34, borderRadius: 12, backgroundColor: '#D3E5D7', alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: theme.color.primaryDark, fontWeight: '800' },
  userCopy: { flex: 1 },
  userName: { color: '#FFFFFF', fontSize: 11, fontWeight: '700' },
  userRole: { color: '#AAC5B9', fontSize: 10, textTransform: 'capitalize', marginTop: 3 },
  signOut: { padding: 7 },
  signOutText: { color: theme.color.primary, fontSize: 12, fontWeight: '700' },
  main: { flex: 1, minWidth: 0 },
  topbar: { height: 66, backgroundColor: '#FFFFFF', borderBottomWidth: 1, borderBottomColor: theme.color.border, paddingHorizontal: 28, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  breadcrumb: { flexDirection: 'row', gap: 9, alignItems: 'center' },
  breadcrumbLabel: { color: theme.color.muted, fontSize: 12 },
  breadcrumbDivider: { color: '#A8B5AF' },
  breadcrumbCurrent: { color: theme.color.ink, fontSize: 12, fontWeight: '700' },
  topbarActions: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  currency: { backgroundColor: theme.color.accentSoft, borderRadius: 20, paddingHorizontal: 11, paddingVertical: 6 },
  currencyText: { color: theme.color.primaryDark, fontSize: 10, fontWeight: '800', letterSpacing: 0.7 },
  mobileBrand: { flexDirection: 'row', gap: 9, alignItems: 'center' },
  mobileUser: { color: theme.color.muted, fontSize: 11, maxWidth: 95 },
  mobileNav: { maxHeight: 52, backgroundColor: '#FFFFFF', borderBottomWidth: 1, borderBottomColor: theme.color.border, flexGrow: 0 },
  mobileNavContent: { alignItems: 'center', paddingHorizontal: 14 },
  horizontalLinks: { flexDirection: 'row', gap: 4 },
  horizontalNavLink: { minHeight: 36, gap: 6, paddingHorizontal: 10, marginBottom: 0 },
  content: { flex: 1 },
  contentInner: { flexGrow: 1, paddingBottom: 14 },
  loginLoading: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 26, gap: 12 },
  description: { color: theme.color.muted, fontSize: 14 },
});
