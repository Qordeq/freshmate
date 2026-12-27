import { fireEvent, render, screen } from '@testing-library/react-native';
import { Pressable } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import type { Product } from '@/entities/product';
import { initI18n } from '@/shared/i18n';
import { ThemeProvider } from '@/shared/theme';
import { ToastHost, useToastStore } from '@/shared/ui';

import { useFinishProduct, type FinishStatus } from '../hooks/useFinishProduct';

const mockRepo = { take: jest.fn(), restore: jest.fn() };
jest.mock('@/entities/product', () => ({ getProductRepository: () => mockRepo }));

initI18n('uk');

const product = (quantity: number) => ({ id: 'y', name: 'Йогурт', quantity }) as Product;
const closed = jest.fn();

function Probe({ item, status }: { item: Product; status: FinishStatus }) {
  const { finish, sheet } = useFinishProduct(closed);
  return (
    <>
      <Pressable testID="go" onPress={() => finish(item, status)} />
      {sheet}
      <ToastHost />
    </>
  );
}

const show = (item: Product, status: FinishStatus = 'consumed') =>
  render(
    <SafeAreaProvider
      initialMetrics={{
        frame: { x: 0, y: 0, width: 390, height: 844 },
        insets: { top: 0, left: 0, right: 0, bottom: 0 },
      }}>
      <ThemeProvider name="chrome">
        <Probe item={item} status={status} />
      </ThemeProvider>
    </SafeAreaProvider>,
  );

beforeEach(() => {
  jest.clearAllMocks();
  useToastStore.setState({ message: null, undo: null });
});

describe('useFinishProduct', () => {
  it('одна штука — без питань, із кнопкою «Повернути»', async () => {
    mockRepo.take.mockReturnValue(0);
    const item = product(1);
    await show(item);
    await fireEvent.press(screen.getByTestId('go'));
    expect(mockRepo.take).toHaveBeenCalledWith('y', 1, 'consumed');
    expect(closed).toHaveBeenCalled();
    expect(screen.getByText('Використано: Йогурт')).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId('toast-undo'));
    expect(mockRepo.restore).toHaveBeenCalledWith([item]);
    expect(screen.queryByText('Використано: Йогурт')).toBeNull();
  });

  it('кілька штук — питає, скільки; продукт лишається', async () => {
    mockRepo.take.mockReturnValue(1);
    await show(product(3));
    await fireEvent.press(screen.getByTestId('go'));
    expect(mockRepo.take).not.toHaveBeenCalled();
    expect(screen.getByText('Скільки використали?')).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId('part-minus'));
    expect(screen.getByTestId('part-count')).toHaveTextContent('1');
    await fireEvent.press(screen.getByTestId('part-plus'));
    expect(screen.getByText('Лишиться: 1 шт.')).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId('part-done'));
    expect(mockRepo.take).toHaveBeenCalledWith('y', 2, 'consumed');
    expect(closed).not.toHaveBeenCalled();
    expect(screen.getByText('Йогурт: використано 2, лишилося 1')).toBeOnTheScreen();
  });

  it('«Усі» закриває продукт; для «Викинув» — свій текст', async () => {
    mockRepo.take.mockReturnValue(0);
    await show(product(3), 'discarded');
    await fireEvent.press(screen.getByTestId('go'));
    expect(screen.getByText('Скільки викинули?')).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId('part-all'));
    expect(mockRepo.take).toHaveBeenCalledWith('y', 3, 'discarded');
    expect(closed).toHaveBeenCalled();
    expect(screen.getByText('Викинуто: Йогурт')).toBeOnTheScreen();
  });
});
