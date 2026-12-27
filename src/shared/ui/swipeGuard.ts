import { createContext, type RefObject } from 'react';

/**
 * true, поки рядок тягнуть свайпом (і мить після): кнопки всередині не повинні спрацювати як натискання.
 * Дає SwipeRow, перевіряє PressableScale.
 */
export const SwipeGuard = createContext<RefObject<boolean> | null>(null);
