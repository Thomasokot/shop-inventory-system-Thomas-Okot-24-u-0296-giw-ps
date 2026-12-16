import { Slot } from 'expo-router';
import { AppShell } from '../../src/components/Shell';

export default function AppLayout() {
  return (
    <AppShell>
      <Slot />
    </AppShell>
  );
}
