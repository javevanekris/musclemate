import { EmptyState, Header, Screen } from '@/ui';

export default function ScanRoute() {
  return (
    <Screen>
      <Header close="/voeding/toevoegen" title="Barcode scannen" />
      <EmptyState title="Barcode scannen" hint="Nog niet gebouwd" />
    </Screen>
  );
}
