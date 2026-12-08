import type { AttributeDef } from '@/types';
import { apiClient } from './client';

/** Active attributes with all their values (the shop filter UI builds its groups from this). */
export async function fetchAttributes(signal?: AbortSignal): Promise<AttributeDef[]> {
  const { items } = await apiClient.get<{ items: AttributeDef[] }>('/api/attributes', { signal });
  return items;
}
