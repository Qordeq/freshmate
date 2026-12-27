import { useGrow, type GrowCard } from '../model/growStore';

const card: GrowCard = {
  id: 'a',
  rev: 2,
  rect: { x: 10, y: 20, width: 112, height: 140 },
  view: {
    glyph: 'milk',
    freshness: { freshness: 'fresh', tone: 'pk', icon: 'check', badge: '', label: null },
  },
};

beforeEach(() => useGrow.setState({ card: null, run: null }));

describe('розгортання картки', () => {
  it('другий дотик під час розгортання нічого не робить', () => {
    const push = jest.fn();
    useGrow.getState().open(card, push);
    const first = useGrow.getState().run;
    useGrow.getState().open({ ...card, id: 'b' }, push);
    expect(useGrow.getState().run).toBe(first);
  });

  it('«Назад» згортає на місце, якщо продукт не змінився', () => {
    useGrow.getState().open(card, jest.fn());
    useGrow.getState().finish(useGrow.getState().run!.key);
    useGrow.getState().close('a', 2);
    expect(useGrow.getState().run).toMatchObject({ to: 'card', card });
  });

  it('не згортає, якщо продукт змінили, використали або відкрили не з полиці', () => {
    useGrow.getState().open(card, jest.fn());
    useGrow.getState().close('a', 3);
    expect(useGrow.getState().run).toBeNull();
    useGrow.getState().open(card, jest.fn());
    useGrow.getState().forget();
    useGrow.getState().close('a', 2);
    expect(useGrow.getState().run).toBeNull();
    useGrow.getState().close('a', 2);
    expect(useGrow.getState().run).toBeNull();
  });
});
