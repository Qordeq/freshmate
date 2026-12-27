/**
 * CRUD на справжній SQLite (better-sqlite3 у пам'яті) з тими самими міграціями,
 * що й у застосунку — перевіряє і репозиторій, і схему з CHECK-обмеженнями.
 */
import Database from 'better-sqlite3';
import { drizzle } from 'drizzle-orm/better-sqlite3';
import { migrate } from 'drizzle-orm/better-sqlite3/migrator';
import path from 'path';

import { products, schema } from '@/services/db/schema';

import { createProductRepository, ProductValidationError } from '../createProductRepository';

const MIGRATIONS = path.join(__dirname, '../../../../services/db/migrations');

function setup() {
  const sqlite = new Database(':memory:');
  const db = drizzle(sqlite, { schema });
  migrate(db, { migrationsFolder: MIGRATIONS });
  let n = 0;
  let clock = Date.UTC(2026, 11, 6, 9, 0);
  const repo = createProductRepository(db, {
    uuid: () => `id-${++n}`,
    now: () => new Date((clock += 1000)),
  });
  return { db, repo };
}

describe('productRepository', () => {
  it('додає продукт зі значеннями за замовчуванням', () => {
    const { repo } = setup();
    const p = repo.add({ name: '  Молоко ', expiresOn: '2026-12-09', category: 'dairy' });
    expect(p).toMatchObject({
      id: 'id-1',
      name: 'Молоко',
      category: 'dairy',
      quantity: 1,
      status: 'active',
      zone: 'fridge',
      shelf: 'mid',
      isForeign: false,
      owner: null,
      closedAt: null,
    });
    expect(repo.getById('id-1')).toEqual(p);
  });

  it('список активних — за терміном, без старих «чужих»', () => {
    const { db, repo } = setup();
    repo.add({ name: 'Сир', expiresOn: '2026-12-11' });
    // «Чужий» продукт зі старої версії застосунку — більше не показується.
    db.insert(products)
      .values({
        id: 'legacy',
        name: 'Чужий',
        expiresOn: null,
        isForeign: true,
        owner: 1,
        addedAt: '2026-12-01T00:00:00Z',
      })
      .run();
    repo.add({ name: 'Салат', expiresOn: '2026-12-05' });
    const eaten = repo.add({ name: 'Кефір', expiresOn: '2026-12-07' });
    repo.markConsumed(eaten.id);
    expect(repo.listActive().map((p) => p.name)).toEqual(['Салат', 'Сир']);
  });

  it('оновлює поля; переміщення в морозилку змінює зону', () => {
    const { repo } = setup();
    const p = repo.add({ name: 'Курка', expiresOn: '2026-12-07', category: 'meat' });
    const moved = repo.move(p.id, 'ftop');
    expect(moved).toMatchObject({ shelf: 'ftop', zone: 'freezer' });
    const edited = repo.update(p.id, { name: 'Куряче філе', quantity: 3, expiresOn: '2027-03-01' });
    expect(edited).toMatchObject({
      name: 'Куряче філе',
      quantity: 3,
      expiresOn: '2027-03-01',
      shelf: 'ftop',
    });
    expect(repo.update('nope', { name: 'x' })).toBeNull();
  });

  it('«Використано» / «Викинув» закривають продукт з часом', () => {
    const { repo } = setup();
    const a = repo.add({ name: 'Томати', expiresOn: '2026-12-08' });
    const b = repo.add({ name: 'Огірки', expiresOn: '2026-12-10' });
    const c = repo.add({ name: 'Ягоди', expiresOn: '2027-05-01', zone: 'freezer' });
    expect(repo.markConsumed([a.id, b.id])).toBe(2);
    expect(repo.markConsumed(a.id)).toBe(0); // повторно — без змін
    expect(repo.markDiscarded(c.id)).toBe(1);
    expect(repo.getById(a.id)).toMatchObject({ status: 'consumed', closedAt: expect.any(String) });
    expect(repo.getById(c.id)).toMatchObject({ status: 'discarded', shelf: 'ftop' });
    expect(repo.listActive()).toHaveLength(0);
  });

  it('«Видалити (додано помилково)» прибирає рядок повністю', () => {
    const { repo } = setup();
    const p = repo.add({ name: 'Сік', expiresOn: '2026-12-08' });
    expect(repo.remove(p.id)).toBe(true);
    expect(repo.getById(p.id)).toBeNull();
    expect(repo.remove(p.id)).toBe(false);
  });

  it('локальна історія за штрихкодом (UPC-A нормалізується)', () => {
    const { repo } = setup();
    repo.add({ name: 'Молоко 2,5%', expiresOn: '2026-12-01', barcode: '4820063500912' });
    repo.add({ name: 'Молоко 3,2%', expiresOn: '2026-12-09', barcode: '4820063500912' });
    repo.add({ name: 'Кола', expiresOn: '2027-06-01', barcode: '036000291452' });
    expect(repo.findLatestByBarcode('4820063500912')?.name).toBe('Молоко 3,2%');
    expect(repo.findLatestByBarcode('0036000291452')?.name).toBe('Кола');
    expect(repo.findLatestByBarcode('123')).toBeNull();
  });

  it('підказки назв з історії: спершу «починається з», без дублів і чужих', () => {
    const { db, repo } = setup();
    repo.add({ name: 'Йогурт полуничний', expiresOn: '2026-12-09', category: 'dairy' });
    repo.add({ name: 'Молоко', expiresOn: '2026-12-09', category: 'dairy' });
    repo.add({ name: 'Козяче молоко', expiresOn: '2026-12-09', category: 'dairy' });
    repo.add({ name: 'молоко', expiresOn: '2026-12-10', category: 'dairy' });
    // «Чужий» продукт зі старої версії застосунку — більше не показується.
    db.insert(products)
      .values({
        id: 'legacy',
        name: 'Молоко сусіда',
        expiresOn: null,
        isForeign: true,
        owner: 1,
        addedAt: '2026-12-01T00:00:00Z',
      })
      .run();
    expect(repo.suggestNames('мол').map((s) => s.name)).toEqual(['молоко', 'Козяче молоко']);
    expect(repo.suggestNames('мол')[0]).toEqual({ name: 'молоко', category: 'dairy', barcode: null });
    expect(repo.suggestNames('  ')).toEqual([]);
    // Точний збіг не підказуємо — назва вже введена.
    expect(repo.suggestNames('йогурт полуничний')).toEqual([]);
  });

  it.each([
    [{ name: '   ', expiresOn: '2026-12-08' }, 'name'],
    [{ name: 'Молоко', expiresOn: null }, 'expiresOn'],
    [{ name: 'Молоко', expiresOn: '2026-13-01' }, 'expiresOn'],
    [{ name: 'Молоко', expiresOn: '2026-12-08', quantity: 10 }, 'quantity'],
    [{ name: 'Молоко', expiresOn: '2026-12-08', quantity: 0 }, 'quantity'],
    [{ name: 'Молоко', expiresOn: '2026-12-08', barcode: '4820063500913' }, 'barcode'],
    [{ name: 'Молоко', expiresOn: '2026-12-08', zone: 'freezer', shelf: 'top' }, 'shelf'],
  ] as const)('відхиляє невалідні дані %#', (input, issue) => {
    const { repo } = setup();
    expect(() => repo.add(input)).toThrow(ProductValidationError);
    try {
      repo.add(input);
    } catch (e) {
      expect((e as ProductValidationError).issue).toBe(issue);
    }
  });

  it('CHECK у SQLite не пускає свій продукт без дати навіть в обхід репозиторію', () => {
    const { db } = setup();
    expect(() =>
      db
        .insert(products)
        .values({ id: 'x', name: 'Молоко', expiresOn: null, addedAt: '2026-12-06T09:00:00Z' })
        .run(),
    ).toThrow(/CHECK constraint/);
  });

  it('задовгу назву обрізає до 80 символів: довшу сервер не прийме, і синхронізація стане', () => {
    const { repo } = setup();
    const p = repo.add({ name: `${'я'.repeat(79)}🧀🧀`, expiresOn: '2026-12-09' });
    expect([...p.name]).toHaveLength(80);
    expect(p.name.endsWith('я🧀')).toBe(true);
  });

  it('використати частину: решта лишається з тим самим терміном; усі — продукт закрито', () => {
    const { repo } = setup();
    const p = repo.add({ name: 'Йогурт', expiresOn: '2026-12-09', quantity: 3 });
    expect(repo.take(p.id, 1, 'consumed')).toBe(2);
    expect(repo.getById(p.id)).toMatchObject({
      quantity: 2,
      status: 'active',
      expiresOn: '2026-12-09',
      dirty: true,
    });
    expect(repo.take(p.id, 0, 'consumed')).toBe(2);
    expect(repo.take(p.id, 2, 'discarded')).toBe(0);
    expect(repo.getById(p.id)?.status).toBe('discarded');
    expect(repo.take(p.id, 1, 'consumed')).toBe(0);
    expect(repo.getById(p.id)?.status).toBe('discarded');
  });

  it('«Повернути» після «Використано», частини й «Видалити»', () => {
    const { repo } = setup();
    const p = repo.add({ name: 'Йогурт', expiresOn: '2026-12-09', quantity: 3 });
    const same = { quantity: 3, status: 'active', closedAt: null, deleted: false, dirty: true };
    repo.take(p.id, 1, 'consumed');
    repo.restore([p]);
    expect(repo.getById(p.id)).toMatchObject(same);
    repo.take(p.id, 3, 'consumed');
    repo.restore([p]);
    expect(repo.getById(p.id)).toMatchObject(same);
    repo.remove(p.id);
    expect(repo.getById(p.id)).toBeNull();
    repo.restore([p]);
    expect(repo.getById(p.id)).toMatchObject(same);
    expect(repo.listActive()).toHaveLength(1);
  });

  it('«Повернути» працює, навіть якщо синхронізація вже стерла видалений рядок', () => {
    const { db, repo } = setup();
    const p = repo.add({ name: 'Сир', expiresOn: '2026-12-09' });
    repo.remove(p.id);
    db.delete(products).run();
    repo.restore([p]);
    expect(repo.getById(p.id)).toMatchObject({
      name: 'Сир',
      status: 'active',
      dirty: true,
      addedAt: p.addedAt,
    });
  });
});
