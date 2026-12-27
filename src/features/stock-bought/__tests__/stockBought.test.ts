import type { ShoppingItem } from '@/features/shopping-list';

import { quantityOfNote } from '../model/quantityOfNote';
import { stockBought } from '../model/stockBought';

const mockProducts = { add: jest.fn((p: object) => ({ id: 'p1', ...p })), remove: jest.fn() };
const mockShopping = { remove: jest.fn(), restore: jest.fn() };
jest.mock('@/entities/product/repository/productRepository', () => ({
  getProductRepository: () => mockProducts,
}));
jest.mock('@/features/shopping-list', () => ({ getShoppingRepository: () => mockShopping }));

const item = (id: string, name: string, note: string | null = null) => ({ id, name, note }) as ShoppingItem;
const shelves = { fridge: ['top', 'mid', 'low', 'door'], freezer: ['ftop', 'flow'] } as const;

describe('«Покласти в холодильник»', () => {
  it('кількість зі «скільки купити» — лише коли це штуки', () => {
    expect([null, '', '3', '2 шт', '4шт.', '2 pcs'].map(quantityOfNote)).toEqual([1, 1, 3, 2, 4, 2]);
    expect(['2 л', '500 г', 'десяток', '0', '12', '12 шт'].map(quantityOfNote)).toEqual([1, 1, 1, 1, 1, 1]);
  });

  it('вибране — на полиці, усе куплене — зі списку; «Повернути» скасовує обидва', () => {
    const milk = item('1', 'Молоко', '2 шт');
    const napkins = item('2', 'Серветки');
    const { added, undo } = stockBought([milk, napkins], [{ item: milk, expiresOn: '2026-12-30' }], shelves);
    expect(added).toHaveLength(1);
    expect(mockProducts.add).toHaveBeenCalledWith(
      expect.objectContaining({
        name: 'Молоко',
        category: 'dairy',
        quantity: 2,
        expiresOn: '2026-12-30',
        zone: 'fridge',
        shelf: 'mid',
      }),
    );
    expect(mockShopping.remove.mock.calls).toEqual([['1'], ['2']]);
    undo();
    expect(mockProducts.remove).toHaveBeenCalledWith('p1');
    expect(mockShopping.restore).toHaveBeenCalledWith([milk, napkins]);
  });

  it('заморожене їде в морозилку', () => {
    stockBought([], [{ item: item('3', 'Пельмені'), expiresOn: '2027-01-30' }], shelves);
    expect(mockProducts.add).toHaveBeenLastCalledWith(
      expect.objectContaining({ zone: 'freezer', shelf: 'ftop', category: 'frozen' }),
    );
  });
});
