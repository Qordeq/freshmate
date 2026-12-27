import { create } from 'zustand';

import type { ProductView } from '@/entities/product';

export type CardRect = { x: number; y: number; width: number; height: number };

/** Картка, з якої відкрили продукт: звідки розгортати й куди повертати. */
export type GrowCard = {
  id: string;
  rev: number;
  rect: CardRect;
  view: Pick<ProductView, 'glyph' | 'freshness'>;
};

type Run = { key: number; to: 'screen' | 'card'; card: GrowCard; onCovered?: () => void };

type GrowState = {
  /** Відкрита зараз картка (null — продукт відкрили не з полиці). */
  card: GrowCard | null;
  run: Run | null;
  /** Розгорнути картку; onCovered — коли вона вже на весь екран (час відкрити екран продукту). */
  open: (card: GrowCard, onCovered: () => void) => void;
  /** «Назад»: згорнути на місце. Якщо продукт змінився, картка вже могла переїхати — не згортаємо. */
  close: (id: string, rev: number) => void;
  /** Продукту на полиці вже немає або йдемо на інший екран — згортати нікуди. */
  forget: () => void;
  finish: (key: number) => void;
};

let key = 0;

/** «Картка розгортається в екран»: стан переходу між полицею й екраном продукту. */
export const useGrow = create<GrowState>((set, get) => ({
  card: null,
  run: null,
  open: (card, onCovered) => {
    // Другий дотик, поки картка ще розгортається.
    if (get().run?.to === 'screen') return;
    set({ card, run: { key: ++key, to: 'screen', card, onCovered } });
  },
  close: (id, rev) => {
    const { card } = get();
    const same = card !== null && card.id === id && card.rev === rev;
    set({ card: null, run: same ? { key: ++key, to: 'card', card } : null });
  },
  forget: () => set({ card: null }),
  finish: (k) => {
    if (get().run?.key === k) set({ run: null });
  },
}));
