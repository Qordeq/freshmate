import { useCallback, useEffect, useRef, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { fixed, radius, useTheme } from '@/shared/theme';

import { AppText } from './AppText';
import { Icon, type IconName } from './Icon';
import { SwipeGuard } from './swipeGuard';

export type SwipeAction = {
  label: string;
  icon: IconName;
  tone: 'ok' | 'er';
  /** false — рядок лишається (напр., спершу треба відповісти на питання) і повертається на місце. */
  onSwipe: () => boolean | void;
};

/** Відпустили раніше, ніж на третині рядка, — він повертається на місце. */
const PART = 1 / 3;
/** Проміжок між рядком і кольоровою підкладкою. */
const GAP = 6;

/**
 * Рядок зі свайпом: вправо й уліво — дві дії. Поки тягнете, з-за рядка видно колір і напис дії.
 * Вертикальне гортання списку не чіпаємо: жест починається лише з горизонтального руху.
 */
export function SwipeRow({
  right,
  left,
  children,
  testID,
}: {
  right: SwipeAction;
  left: SwipeAction;
  children: ReactNode;
  testID?: string;
}) {
  const x = useSharedValue(0);
  const width = useSharedValue(0);
  const swiping = useRef(false);
  // Список може перемалюватися посеред свайпу (синхронізація). Щоб жест при цьому не обривався,
  // його налаштування не залежать від пропсів: свіжі дії беремо з actions.
  const actions = useRef({ right, left });
  useEffect(() => {
    actions.current = { right, left };
  });

  const start = useCallback(() => {
    swiping.current = true;
  }, []);
  const stop = useCallback(() => {
    setTimeout(() => {
      swiping.current = false;
    }, 50);
  }, []);

  const done = useCallback(
    (toRight: boolean) => {
      const { right: r, left: l } = actions.current;
      if ((toRight ? r : l).onSwipe() === false) x.set(withTiming(0, { duration: 200 }));
    },
    [x],
  );

  const pan = usePanGesture({
    activeOffsetX: [-14, 14],
    failOffsetY: [-12, 12],
    onActivate: () => {
      'worklet';
      scheduleOnRN(start);
    },
    onUpdate: (e) => {
      'worklet';
      x.set(e.translationX);
    },
    onDeactivate: (e) => {
      'worklet';
      scheduleOnRN(stop);
      const toRight = x.value > 0;
      if (e.canceled || width.value === 0 || Math.abs(x.value) < width.value * PART) {
        x.set(withTiming(0, { duration: 200 }));
        return;
      }
      x.set(
        withTiming(toRight ? width.value : -width.value, { duration: 160 }, (finished) => {
          if (finished) scheduleOnRN(done, toRight);
        }),
      );
    },
  });

  const row = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));

  return (
    <View onLayout={(e) => width.set(e.nativeEvent.layout.width)} testID={testID}>
      <Under side="left" action={right} x={x} width={width} />
      <Under side="right" action={left} x={x} width={width} />
      <GestureDetector gesture={pan} touchAction="pan-y">
        <Animated.View style={row}>
          <SwipeGuard value={swiping}>{children}</SwipeGuard>
        </Animated.View>
      </GestureDetector>
    </View>
  );
}

/** Кольорова підкладка, що виїжджає разом із рядком. Лише transform: ширина не перераховується щокадру. */
function Under({
  side,
  action,
  x,
  width,
}: {
  side: 'left' | 'right';
  action: SwipeAction;
  x: SharedValue<number>;
  width: SharedValue<number>;
}) {
  const { colors } = useTheme();
  const dir = side === 'left' ? 1 : -1;
  const slide = useAnimatedStyle(() => {
    const open = Math.max(0, x.value * dir - GAP);
    return { opacity: open > 0 ? 1 : 0, transform: [{ translateX: dir * (open - width.value) }] };
  });
  // Напис стоїть на місці біля краю рядка, поки підкладка виїжджає.
  const still = useAnimatedStyle(() => {
    const open = Math.max(0, x.value * dir - GAP);
    return { transform: [{ translateX: dir * (width.value - open) }] };
  });
  const bg = action.tone === 'er' ? colors.er : colors.ok;
  const fg = action.tone === 'er' ? fixed.white : fixed.onFab;
  return (
    <View
      style={[StyleSheet.absoluteFill, styles.clip]}
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants">
      <Animated.View style={[styles.under, { backgroundColor: bg }, slide]}>
        <Animated.View style={[styles.label, side === 'right' && styles.end, still]}>
          <Icon name={action.icon} color={fg} />
          <AppText weight="bold" color={fg}>
            {action.label}
          </AppText>
        </Animated.View>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  clip: { overflow: 'hidden', borderRadius: radius.glass },
  under: { flex: 1, borderRadius: radius.glass, overflow: 'hidden' },
  label: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 16 },
  end: { justifyContent: 'flex-end' },
});
