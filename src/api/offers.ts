import { apiClient } from './client';

export type OfferStatus = 'pending' | 'countered' | 'accepted' | 'declined' | 'withdrawn' | 'used' | 'expired';

/** One of the signed-in buyer's offers. All amounts are USD minor units PER UNIT (the base currency). */
export interface MyOffer {
  id: string;
  status: OfferStatus;
  productId: string;
  productSlug: string;
  productName: string;
  imageUrl: string;
  variantId: string | null;
  variantLabel: string;
  quantity: number;
  amount: number;
  counterAmount: number | null;
  agreedAmount: number | null;
  message: string;
  /** The live price per unit, null when the variant no longer exists. */
  currentPrice: number | null;
  expiresAt: string;
  createdAt: string;
}

export interface CreateOfferInput {
  productId: string;
  variantId: string;
  quantity: number;
  /** USD minor units per unit. */
  amount: number;
  message?: string;
}

export async function fetchMyOffers(signal?: AbortSignal): Promise<MyOffer[]> {
  const { items } = await apiClient.get<{ items: MyOffer[] }>('/api/customer/offers', { signal });
  return items;
}
export function createOffer(input: CreateOfferInput): Promise<MyOffer> {
  return apiClient.post<MyOffer>('/api/customer/offers', input);
}
export function withdrawOffer(id: string): Promise<MyOffer> {
  return apiClient.post<MyOffer>(`/api/customer/offers/${encodeURIComponent(id)}/withdraw`, {});
}
export function acceptCounterOffer(id: string): Promise<MyOffer> {
  return apiClient.post<MyOffer>(`/api/customer/offers/${encodeURIComponent(id)}/accept-counter`, {});
}

/** "Notify me when it's back": answers 204 whatever the email or product state (no probing). */
export async function requestRestockAlert(slug: string, email: string): Promise<void> {
  await apiClient.post<void>(`/api/products/${encodeURIComponent(slug)}/restock-requests`, { email });
}
