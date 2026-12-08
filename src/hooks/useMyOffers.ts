import { API_MODE, offersApi } from '@/api';
import { useAuth } from '@/store/session';
import { useAsync } from './useAsync';

/** The signed-in buyer's offers (empty for guests / mock mode). Cached; invalidate with `offers:mine`. */
export function useMyOffers() {
  const user = useAuth((s) => s.user);
  const key = API_MODE && user ? `offers:mine:${user.id}` : null;
  const result = useAsync(key, () => offersApi.fetchMyOffers(), { keepPrevious: true });
  return { offers: result.data, isLoading: result.isLoading, reload: result.reload, user };
}
