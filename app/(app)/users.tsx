import { zodResolver } from '@hookform/resolvers/zod';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { Modal, Pressable, Text, View, StyleSheet } from 'react-native';
import { z } from 'zod';
import { request } from '../../src/api';
import { useCan } from '../../src/components/Shell';
import { Badge, Button, Card, EmptyState, ErrorNotice, Field, Heading, Notice, Page, SelectField, SectionTitle } from '../../src/components/UI';
import { theme } from '../../src/theme';
import { textField } from '../../src/validation';

type UserRecord = {
  id: number;
  full_name: string;
  email: string;
  is_active: number;
  role_id: number;
  role: string;
};
type Role = {
  id: number;
  name: string;
  description: string;
  permissions: string[];
};
type Permission = { permission_key: string; description: string };
const createUserSchema = z.object({
  fullName: textField('Full name', 160),
  email: z.string().trim().email('Enter a valid email address.').max(190),
  password: z.string().min(12, 'Use an initial password of at least 12 characters.').max(200),
  roleId: z.string().min(1, 'Choose a role.'),
});
const createRoleSchema = z.object({
  name: z.string().trim().regex(/^[a-z][a-z0-9_]{1,39}$/, 'Use lowercase letters, numbers and underscores.'),
  description: textField('Description', 255),
});
type UserValues = z.infer<typeof createUserSchema>;
type RoleValues = z.infer<typeof createRoleSchema>;
const userDefaults: UserValues = { fullName: '', email: '', password: '', roleId: '' };
const roleDefaults: RoleValues = { name: '', description: '' };

export default function UsersScreen() {
  const canCreateUser = useCan('users.create');
  const canUpdateUser = useCan('users.update');
  const canManageRoles = useCan('roles.manage');
  const [users, setUsers] = useState<UserRecord[]>([]);
  const [roles, setRoles] = useState<Role[]>([]);
  const [permissions, setPermissions] = useState<Permission[]>([]);
  const [createUserOpen, setCreateUserOpen] = useState(false);
  const [createRoleOpen, setCreateRoleOpen] = useState(false);
  const [roleEditor, setRoleEditor] = useState<Role | null>(null);
  const [selectedPermissions, setSelectedPermissions] = useState<string[]>([]);
  const [resetCredential, setResetCredential] = useState<{ password: string; user: string } | null>(null);
  const [search, setSearch] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [success, setSuccess] = useState('');
  const { control, handleSubmit, reset, formState: { errors } } = useForm<UserValues>({
    resolver: zodResolver(createUserSchema),
    defaultValues: userDefaults,
  });
  const roleForm = useForm<RoleValues>({ resolver: zodResolver(createRoleSchema), defaultValues: roleDefaults });

  const load = useCallback(async () => {
    setBusy(true);
    setError(null);
    try {
      const [userResult, roleResult] = await Promise.all([
        request<{ items: UserRecord[] }>('/users?limit=100'),
        request<{ items: Role[] }>('/roles'),
      ]);
      setUsers(userResult.items);
      setRoles(roleResult.items);
      if (canManageRoles) {
        const permissionsResult = await request<{ items: Permission[] }>('/permissions');
        setPermissions(permissionsResult.items);
      } else {
        setPermissions([]);
      }
    } catch (reason) {
      setError(reason);
    } finally {
      setBusy(false);
    }
  }, [canManageRoles]);

  useEffect(() => { void load(); }, [load]);
  const visibleUsers = useMemo(() => users.filter((user) =>
    `${user.full_name} ${user.email} ${user.role}`.toLowerCase().includes(search.toLowerCase()),
  ), [search, users]);

  async function createUser(values: UserValues) {
    setBusy(true);
    setError(null);
    try {
      await request('/users', {
        method: 'POST',
        body: { ...values, roleId: Number(values.roleId) },
      });
      setCreateUserOpen(false);
      setSuccess(`Staff account for ${values.fullName} created.`);
      await load();
    } catch (reason) {
      setError(reason);
    } finally {
      setBusy(false);
    }
  }

  async function toggleActive(user: UserRecord) {
    setBusy(true);
    setError(null);
    try {
      await request(`/users/${user.id}`, { method: 'PATCH', body: { isActive: !user.is_active } });
      setSuccess(user.is_active ? `${user.full_name} was deactivated and their mobile tokens were revoked.` : `${user.full_name} was reactivated.`);
      await load();
    } catch (reason) {
      setError(reason);
    } finally {
      setBusy(false);
    }
  }

  async function changeRole(user: UserRecord, roleId: string) {
    setBusy(true);
    setError(null);
    try {
      await request(`/users/${user.id}`, { method: 'PATCH', body: { roleId: Number(roleId) } });
      setSuccess(`Role updated for ${user.full_name}. Their previous sessions were revoked.`);
      await load();
    } catch (reason) {
      setError(reason);
    } finally {
      setBusy(false);
    }
  }

  async function resetPassword(user: UserRecord) {
    setBusy(true);
    setError(null);
    try {
      const result = await request<{ temporaryPassword: string; user: { fullName: string } }>(`/users/${user.id}/password`, { method: 'POST', body: {} });
      setResetCredential({ password: result.temporaryPassword, user: result.user.fullName });
      setSuccess('Temporary password generated. Deliver it using an approved private channel, then close this screen.');
      await load();
    } catch (reason) {
      setError(reason);
    } finally {
      setBusy(false);
    }
  }

  async function createRole(values: RoleValues) {
    setBusy(true);
    setError(null);
    try {
      await request('/roles', {
        method: 'POST',
        body: { ...values, permissions: [] },
      });
      setCreateRoleOpen(false);
      roleForm.reset(roleDefaults);
      setSuccess('Role created with no permissions. Assign only the access it needs.');
      await load();
    } catch (reason) {
      setError(reason);
    } finally {
      setBusy(false);
    }
  }

  function openRoleEditor(role: Role) {
    setSelectedPermissions(role.permissions);
    setRoleEditor(role);
  }

  async function savePermissions() {
    if (!roleEditor) return;
    setBusy(true);
    setError(null);
    try {
      await request(`/roles/${roleEditor.id}/permissions`, {
        method: 'PATCH',
        body: { permissions: selectedPermissions },
      });
      setRoleEditor(null);
      setSuccess(`Permissions saved for ${roleEditor.name}. Existing roles and user accounts were preserved.`);
      await load();
    } catch (reason) {
      setError(reason);
    } finally {
      setBusy(false);
    }
  }

  const permissionGroups = useMemo(() => {
    const groups: Record<string, Permission[]> = {};
    for (const permission of permissions) {
      const [group] = permission.permission_key.split('.');
      (groups[group] ??= []).push(permission);
    }
    return groups;
  }, [permissions]);

  return (
    <Page>
      <Heading
        eyebrow="Access administration"
        title="Users & roles"
        description="Manage staff access with server-enforced permissions and audited role changes."
        action={<View style={styles.headingActions}>{canManageRoles ? <Button title="New role" variant="secondary" onPress={() => { roleForm.reset(roleDefaults); setCreateRoleOpen(true); }} /> : null}{canCreateUser ? <Button title="Add staff user" onPress={() => { reset(userDefaults); setCreateUserOpen(true); }} /> : null}</View>}
      />
      {success ? <Notice variant="success">{success}</Notice> : null}
      {error ? <ErrorNotice error={error} onRetry={() => void load()} /> : null}
      <Notice variant="info">Permissions are checked by the API on every action. Hiding a screen is not a security boundary. The last active administrator cannot be removed or demoted.</Notice>
      <Card>
        <SectionTitle title="Staff accounts" description={`${users.length} accounts`} />
        <Field label="Search users" value={search} onChangeText={setSearch} placeholder="Name, email or role" />
        {visibleUsers.length === 0 && !busy ? <EmptyState title="No users found" description={search ? 'Try another name, email or role.' : 'Create staff accounts from this administrator screen.'} /> : null}
        {visibleUsers.map((user) => (
          <View key={user.id} style={styles.userRow}>
            <View style={styles.avatar}><Text style={styles.avatarText}>{user.full_name.charAt(0).toUpperCase()}</Text></View>
            <View style={styles.userCopy}>
              <Text style={styles.name}>{user.full_name}</Text>
              <Text style={styles.detail}>{user.email}</Text>
              {!user.is_active ? <Badge variant="warning">Inactive</Badge> : null}
            </View>
            <View style={styles.roleColumn}>
              <Text style={styles.moneyLabel}>Assigned role</Text>
              {canUpdateUser ? <View style={styles.roleChips}>
                {roles.map((role) => (
                  <Pressable key={role.id} accessibilityRole="button" accessibilityState={{ selected: role.id === user.role_id }} disabled={busy || role.id === user.role_id} onPress={() => void changeRole(user, String(role.id))} style={[styles.roleChip, role.id === user.role_id ? styles.roleChipActive : null]}>
                    <Text style={[styles.roleChipText, role.id === user.role_id ? styles.roleChipTextActive : null]}>{role.name.replaceAll('_', ' ')}</Text>
                  </Pressable>
                ))}
              </View> : <Text style={styles.detail}>{user.role.replaceAll('_', ' ')}</Text>}
            </View>
            <View style={styles.userActions}>
              {canUpdateUser ? <Button title="Reset password" variant="quiet" onPress={() => void resetPassword(user)} loading={busy} style={styles.smallButton} /> : null}
              {canUpdateUser ? <Button title={user.is_active ? 'Deactivate' : 'Reactivate'} variant="secondary" onPress={() => void toggleActive(user)} loading={busy} style={styles.smallButton} /> : null}
            </View>
          </View>
        ))}
      </Card>
      {canManageRoles ? <Card>
        <SectionTitle title="Role permissions" description="Create least-privilege roles and explicitly select permitted actions." />
        {roles.map((role) => (
          <View key={role.id} style={styles.roleRow}>
            <View style={styles.userCopy}>
              <Text style={styles.name}>{role.name.replaceAll('_', ' ')}</Text>
              <Text style={styles.detail}>{role.description}</Text>
              <Text style={styles.detail}>{role.permissions.length} assigned permissions</Text>
            </View>
            <Button title="Configure" variant="secondary" onPress={() => openRoleEditor(role)} />
          </View>
        ))}
      </Card> : null}

      <Modal visible={createUserOpen && canCreateUser} transparent animationType="fade" onRequestClose={() => setCreateUserOpen(false)}>
        <View style={styles.backdrop}>
          <View style={styles.modal}>
            <Text style={styles.modalTitle}>Create staff account</Text>
            <Text style={styles.modalDescription}>The initial password is stored as a password hash. Share it through a separate approved private channel.</Text>
            {error ? <ErrorNotice error={error} /> : null}
            <Controller control={control} name="fullName" render={({ field }) => <Field label="Full name" value={field.value} onChangeText={field.onChange} error={errors.fullName?.message} placeholder="Staff member name" />} />
            <Controller control={control} name="email" render={({ field }) => <Field label="Email address" value={field.value} onChangeText={field.onChange} error={errors.email?.message} placeholder="name@hospital.org" autoCapitalize="none" keyboardType="email-address" />} />
            <Controller control={control} name="password" render={({ field }) => <Field label="Initial password (at least 12 characters)" value={field.value} onChangeText={field.onChange} error={errors.password?.message} secureTextEntry autoCapitalize="none" autoCorrect={false} />} />
            <Controller control={control} name="roleId" render={({ field }) => <SelectField label="Role" value={field.value} onChange={field.onChange} error={errors.roleId?.message} options={roles.map((role) => ({ value: String(role.id), label: role.name.replaceAll('_', ' ') }))} />} />
            <View style={styles.modalActions}><Button title="Cancel" variant="secondary" onPress={() => setCreateUserOpen(false)} /><Button title="Create account" onPress={handleSubmit(createUser)} loading={busy} /></View>
          </View>
        </View>
      </Modal>

      <Modal visible={createRoleOpen && canManageRoles} transparent animationType="fade" onRequestClose={() => setCreateRoleOpen(false)}>
        <View style={styles.backdrop}>
          <View style={styles.modal}>
            <Text style={styles.modalTitle}>Create a role</Text>
            <Text style={styles.modalDescription}>New roles start with no permissions. Assign only the access the role needs.</Text>
            {error ? <ErrorNotice error={error} /> : null}
            <Controller control={roleForm.control} name="name" render={({ field }) => <Field label="Role key" value={field.value} onChangeText={field.onChange} error={roleForm.formState.errors.name?.message} placeholder="e.g. inventory_auditor" autoCapitalize="none" />} />
            <Controller control={roleForm.control} name="description" render={({ field }) => <Field label="Role description" value={field.value} onChangeText={field.onChange} error={roleForm.formState.errors.description?.message} placeholder="What can this group of staff do?" />} />
            <View style={styles.modalActions}><Button title="Cancel" variant="secondary" onPress={() => setCreateRoleOpen(false)} /><Button title="Create role" onPress={roleForm.handleSubmit(createRole)} loading={busy} /></View>
          </View>
        </View>
      </Modal>

      <Modal visible={roleEditor !== null && canManageRoles} transparent animationType="fade" onRequestClose={() => setRoleEditor(null)}>
        <View style={styles.backdrop}>
          <View style={styles.permissionModal}>
            <Text style={styles.modalTitle}>Configure {roleEditor?.name.replaceAll('_', ' ')} permissions</Text>
            <Text style={styles.modalDescription}>Changes affect every user assigned to this role. The API audits permission changes and protects administrator access.</Text>
            {permissions.length === 0 ? <ErrorNotice error={new Error('Permission definitions are unavailable. Sign in with an account that can manage roles.')} /> : null}
            <View style={styles.permissionList}>
              {Object.entries(permissionGroups).map(([group, entries]) => (
                <View key={group} style={styles.permissionGroup}>
                  <Text style={styles.permissionGroupTitle}>{group.replaceAll('_', ' ')}</Text>
                  {entries.map((permission) => {
                    const checked = selectedPermissions.includes(permission.permission_key);
                    return (
                      <Pressable key={permission.permission_key} accessibilityRole="checkbox" accessibilityState={{ checked }} onPress={() => setSelectedPermissions((current) => checked
                        ? current.filter((key) => key !== permission.permission_key)
                        : [...current, permission.permission_key])} style={styles.permissionRow}>
                        <View style={[styles.checkbox, checked ? styles.checkboxActive : null]}><Text style={styles.checkmark}>{checked ? '✓' : ''}</Text></View>
                        <View style={styles.permissionCopy}>
                          <Text style={styles.permissionName}>{permission.permission_key}</Text>
                          <Text style={styles.detail}>{permission.description}</Text>
                        </View>
                      </Pressable>
                    );
                  })}
                </View>
              ))}
            </View>
            <View style={styles.modalActions}><Button title="Cancel" variant="secondary" onPress={() => setRoleEditor(null)} /><Button title="Save permissions" onPress={() => void savePermissions()} loading={busy} disabled={permissions.length === 0} /></View>
          </View>
        </View>
      </Modal>

      <Modal visible={resetCredential !== null} transparent animationType="fade" onRequestClose={() => setResetCredential(null)}>
        <View style={styles.backdrop}>
          <View style={styles.modal}>
            <Text style={styles.modalTitle}>One-time temporary password</Text>
            <Text style={styles.modalDescription}>{resetCredential?.user}. Copy this password now and deliver it using an approved private channel. It is not emailed and will not be shown again.</Text>
            {resetCredential ? <Field label="Temporary password" value={resetCredential.password} editable={false} selectTextOnFocus secureTextEntry={false} autoCapitalize="none" /> : null}
            <Notice variant="warning">The user’s existing mobile access tokens were revoked. Ask them to change this temporary password after signing in.</Notice>
            <View style={styles.modalActions}><Button title="Close" onPress={() => setResetCredential(null)} /></View>
          </View>
        </View>
      </Modal>
    </Page>
  );
}

const styles = StyleSheet.create({
  headingActions: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  userRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 11, paddingVertical: 13, borderTopWidth: 1, borderTopColor: '#EEF1EF' },
  avatar: { width: 39, height: 39, borderRadius: 13, alignItems: 'center', justifyContent: 'center', backgroundColor: '#E8F2ED' },
  avatarText: { color: theme.color.primary, fontWeight: '800', fontSize: 14 },
  userCopy: { flex: 1, minWidth: 170 },
  name: { color: theme.color.ink, fontSize: 12, fontWeight: '700' },
  detail: { color: '#819189', fontSize: 10, lineHeight: 15, marginTop: 4 },
  roleColumn: { flex: 1.2, minWidth: 200 },
  moneyLabel: { color: '#819189', fontSize: 9, marginBottom: 5 },
  roleChips: { flexDirection: 'row', flexWrap: 'wrap', gap: 4 },
  roleChip: { borderWidth: 1, borderColor: '#E1E9E3', borderRadius: 16, paddingHorizontal: 8, paddingVertical: 5 },
  roleChipActive: { backgroundColor: '#E5F0E8', borderColor: '#BFD6C5' },
  roleChipText: { color: '#52665B', fontSize: 9 },
  roleChipTextActive: { color: theme.color.primaryDark, fontWeight: '700' },
  userActions: { flexDirection: 'row', flexWrap: 'wrap', gap: 3 },
  smallButton: { minHeight: 34, paddingHorizontal: 8 },
  roleRow: { minHeight: 65, flexDirection: 'row', alignItems: 'center', gap: 10, borderTopWidth: 1, borderTopColor: '#EEF1EF', paddingVertical: 10 },
  backdrop: { flex: 1, backgroundColor: 'rgba(11,33,25,0.55)', alignItems: 'center', justifyContent: 'center', padding: 18 },
  modal: { width: '100%', maxWidth: 560, maxHeight: '93%', backgroundColor: '#FFFFFF', borderRadius: 18, padding: 22 },
  permissionModal: { width: '100%', maxWidth: 730, maxHeight: '95%', backgroundColor: '#FFFFFF', borderRadius: 18, padding: 22 },
  modalTitle: { color: theme.color.ink, fontSize: 19, fontWeight: '800' },
  modalDescription: { color: theme.color.muted, fontSize: 12, lineHeight: 19, marginTop: 5, marginBottom: 14 },
  modalActions: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-end', gap: 8, marginTop: 14 },
  permissionList: { maxHeight: '65%' },
  permissionGroup: { marginBottom: 10 },
  permissionGroupTitle: { color: theme.color.primary, fontSize: 10, fontWeight: '800', textTransform: 'uppercase', letterSpacing: 0.8, marginTop: 6, marginBottom: 4 },
  permissionRow: { flexDirection: 'row', alignItems: 'center', gap: 9, paddingVertical: 8, borderTopWidth: 1, borderTopColor: '#F0F3F0' },
  checkbox: { width: 18, height: 18, borderRadius: 5, borderWidth: 1, borderColor: '#BBC9C0', alignItems: 'center', justifyContent: 'center' },
  checkboxActive: { backgroundColor: theme.color.primary, borderColor: theme.color.primary },
  checkmark: { color: '#FFFFFF', fontSize: 12, fontWeight: '800' },
  permissionCopy: { flex: 1 },
  permissionName: { color: theme.color.ink, fontSize: 10, fontWeight: '700' },
});
