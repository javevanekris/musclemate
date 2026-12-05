import { useEffect, useState } from 'react';

import { loadRoute } from '@/data';
import type { RidePoint } from '@/domain/ride';
import type { ID } from '@/domain/types';

/** De bewaarde route van een rit: 'laden' tijdens het lezen, null als hij ontbreekt of er geen id is. */
export function useRoute(id: ID | undefined): RidePoint[] | null | 'laden' {
  const [loaded, setLoaded] = useState<{ id: ID; points: RidePoint[] | null } | null>(null);

  useEffect(() => {
    if (id === undefined) return;
    let current = true;
    void loadRoute(id).then((points) => {
      // Een uitkomst na het wegklappen of voor een andere id telt niet.
      if (current) setLoaded({ id, points });
    });
    return () => {
      current = false;
    };
  }, [id]);

  if (id === undefined) return null;
  return loaded?.id === id ? loaded.points : 'laden';
}
