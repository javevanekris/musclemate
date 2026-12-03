import { EmptyState, Header, Screen } from '@/ui';

export default function RustRoute() {
  return (
    <Screen>
      <Header close="/training" title="Rust" />
      <EmptyState title="Rust" hint="Nog niet gebouwd" />
    </Screen>
  );
}
