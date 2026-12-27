import { ShoppingScreen } from '@/features/shopping-list';
import { StockSheet } from '@/features/stock-bought';

/** «Покласти в холодильник» додає продукти — це окрема фіча, тож список покупок отримує її тут. */
export default function ShoppingRoute() {
  return <ShoppingScreen StockSheet={StockSheet} />;
}
