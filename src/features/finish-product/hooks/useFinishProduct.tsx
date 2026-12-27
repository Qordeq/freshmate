import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { getProductRepository, type Product } from '@/entities/product';
import { toast } from '@/shared/ui';

import { PartSheet } from '../components/PartSheet';

export type FinishStatus = 'consumed' | 'discarded';

/**
 * «Використано» / «Викинув» з будь-якого екрана: одну штуку закриваємо одразу, про кілька питаємо,
 * скільки саме. Кожну дію можна скасувати кнопкою «Повернути» в тості.
 *
 * finish() повертає true, якщо продукт закрито одразу; false — відкрилося вікно з питанням.
 * onClosed — продукту на полиці більше немає (на відміну від «використано частину»).
 */
export function useFinishProduct(onClosed?: () => void) {
  const { t } = useTranslation();
  const [asking, setAsking] = useState<{ product: Product; status: FinishStatus } | null>(null);

  const take = (product: Product, count: number, status: FinishStatus) => {
    const repo = getProductRepository();
    const left = repo.take(product.id, count, status);
    const used = status === 'consumed';
    const name = product.name;
    toast(
      left > 0
        ? t(used ? 'finish.usedPart' : 'finish.discardedPart', { name, count, left })
        : t(used ? 'product.usedToast' : 'product.discardedToast', { name }),
      { icon: used ? 'check' : 'trash', undo: () => repo.restore([product]) },
    );
    if (left === 0) onClosed?.();
  };

  const finish = (product: Product, status: FinishStatus): boolean => {
    if (product.quantity > 1) {
      setAsking({ product, status });
      return false;
    }
    take(product, 1, status);
    return true;
  };

  const sheet = asking ? (
    <PartSheet
      total={asking.product.quantity}
      discarded={asking.status === 'discarded'}
      onClose={() => setAsking(null)}
      onConfirm={(count) => {
        setAsking(null);
        take(asking.product, count, asking.status);
      }}
    />
  ) : null;

  return { finish, sheet };
}
