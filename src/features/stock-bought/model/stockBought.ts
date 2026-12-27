import {
  bestShelf,
  defaultZone,
  getProductRepository,
  guessCategory,
  productProfile,
  type Product,
  type Shelf,
  type Zone,
} from '@/entities/product';
import { getShoppingRepository, type ShoppingItem } from '@/features/shopping-list';

import { quantityOfNote } from './quantityOfNote';

export type StockChoice = { item: ShoppingItem; expiresOn: string };

/**
 * Куплене → на полиці: назва й кількість зі списку, термін вибрав користувач, категорію й полицю
 * підбираємо так само, як під час ручного додавання. Усі пункти items зникають зі списку покупок.
 */
export function stockBought(
  items: readonly ShoppingItem[],
  chosen: readonly StockChoice[],
  shelves: Record<Zone, readonly Shelf[]>,
): { added: Product[]; undo: () => void } {
  const products = getProductRepository();
  const shopping = getShoppingRepository();
  const added = chosen.map(({ item, expiresOn }) => {
    const category = guessCategory(item.name) ?? 'other';
    const profile = productProfile(item.name, category);
    const zone = defaultZone(profile);
    return products.add({
      name: item.name,
      category,
      expiresOn,
      expiryKind: 'manual',
      quantity: quantityOfNote(item.note),
      source: 'manual',
      zone,
      shelf: bestShelf(profile, zone, shelves[zone]),
    });
  });
  for (const i of items) shopping.remove(i.id);
  return {
    added,
    undo: () => {
      for (const p of added) products.remove(p.id);
      shopping.restore(items);
    },
  };
}
