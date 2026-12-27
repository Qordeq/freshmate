import { QUANTITY_MAX, QUANTITY_MIN } from '@/entities/product';

/**
 * «Скільки купити» → кількість штук: «3», «2 шт», «4 pcs». Літри, грами й «десяток» — не штуки,
 * тож для них 1 упаковка.
 */
export function quantityOfNote(note: string | null): number {
  const m = /^(\d{1,2})\s*(?:шт\.?|штук[аи]?|pcs\.?|pc)?$/i.exec(note?.trim() ?? '');
  const n = m ? Number(m[1]) : 1;
  return n >= QUANTITY_MIN && n <= QUANTITY_MAX ? n : 1;
}
