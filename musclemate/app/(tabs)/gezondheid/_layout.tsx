import { Slot } from '@/features/gezondheid/Slot';
import { TabStack } from '@/ui/TabStack';

// anchor: het overzicht ligt altijd onder een vervolgscherm, ook bij openen via een link.
export const unstable_settings = { anchor: 'index' };

export default function GezondheidLayout() {
  return (
    <Slot>
      <TabStack />
    </Slot>
  );
}
