import { EmptyState, Header, Screen } from '@/ui';

export default function OefeningKiezenRoute() {
  return (
    <Screen>
      <Header close="/training" title="Oefening kiezen" />
      <EmptyState title="Oefening kiezen" hint="Nog niet gebouwd" />
    </Screen>
  );
}
