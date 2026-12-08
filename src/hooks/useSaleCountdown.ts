import { useEffect, useState } from 'react';
import { saleMsLeft } from '@/utils/sale';

/**
 * Ticks once a second while a sale is running and returns the milliseconds left (0 = no sale / over).
 * When the countdown reaches zero `onEnded` fires once, so the caller can refetch the product at its normal price.
 */
export function useSaleCountdown(saleEndsAt: string | undefined, onEnded?: () => void): number {
  const [left, setLeft] = useState(() => saleMsLeft({ saleEndsAt }));

  useEffect(() => {
    setLeft(saleMsLeft({ saleEndsAt }));
    if (!saleEndsAt) return undefined;
    let fired = false;
    const id = window.setInterval(() => {
      const next = saleMsLeft({ saleEndsAt });
      setLeft(next);
      if (next <= 0) {
        window.clearInterval(id);
        if (!fired) {
          fired = true;
          onEnded?.();
        }
      }
    }, 1000);
    return () => window.clearInterval(id);
    // onEnded is intentionally not a dependency: a new callback identity must not restart the timer.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [saleEndsAt]);

  return left;
}
