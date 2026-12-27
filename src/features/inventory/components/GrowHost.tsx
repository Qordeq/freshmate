import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';

import { easeOutBezier, motion, radius, size, space, useTheme } from '@/shared/theme';
import { Tile } from '@/shared/ui';

import { useGrow, type GrowCard } from '../model/growStore';

type Size = { width: number; height: number };

/**
 * «Копія» картки, що розростається до екрана продукту й згортається назад на полицю.
 * Стоїть поверх навігації (у кореневому layout), тому не залежить від переходів між екранами.
 */
export function GrowHost() {
  const run = useGrow((s) => s.run);
  const [host, setHost] = useState<Size>({ width: 0, height: 0 });
  return (
    <View
      style={StyleSheet.absoluteFill}
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      onLayout={(e) => {
        const { width, height } = e.nativeEvent.layout;
        setHost({ width, height });
      }}>
      {run && host.width > 0 ? (
        <Ghost key={run.key} runKey={run.key} card={run.card} to={run.to} host={host} />
      ) : null}
    </View>
  );
}

function Ghost({
  runKey,
  card,
  to,
  host,
}: {
  runKey: number;
  card: GrowCard;
  to: 'screen' | 'card';
  host: Size;
}) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { rect, view } = card;
  /** 0 — картка на полиці, 1 — весь екран. */
  const p = useSharedValue(to === 'screen' ? 0 : 1);
  const opacity = useSharedValue(1);

  useEffect(() => {
    const finish = () => useGrow.getState().finish(runKey);
    const covered = () => {
      const { run } = useGrow.getState();
      if (run?.key === runKey) run.onCovered?.();
    };
    const move = { duration: motion.grow, easing: Easing.bezier(...easeOutBezier) };
    const fade = { duration: motion.growFade };
    if (to === 'screen') {
      p.set(
        withTiming(1, move, (ok) => {
          'worklet';
          if (!ok) return;
          scheduleOnRN(covered);
          // Екран продукту вже з'являється під копією — розчиняємо її.
          opacity.set(
            withDelay(
              40,
              withTiming(0, fade, () => {
                'worklet';
                scheduleOnRN(finish);
              }),
            ),
          );
        }),
      );
    } else {
      p.set(withTiming(0, move));
      opacity.set(
        withDelay(
          motion.grow - 40,
          withTiming(0, fade, () => {
            'worklet';
            scheduleOnRN(finish);
          }),
        ),
      );
    }
  }, [p, opacity, runKey, to]);

  const panel = useAnimatedStyle(() => ({
    opacity: opacity.value,
    left: interpolate(p.value, [0, 1], [rect.x, 0]),
    top: interpolate(p.value, [0, 1], [rect.y, 0]),
    width: interpolate(p.value, [0, 1], [rect.width, host.width]),
    height: interpolate(p.value, [0, 1], [rect.height, host.height]),
    borderWidth: interpolate(p.value, [0, 1], [2, 0]),
  }));

  // Плитка з іконкою їде туди, де на екрані продукту стоїть кільце.
  const heroTop = Math.max(space.screenTop, insets.top + 7) + size.iconButton + 10;
  const endX = (host.width - size.tile) / 2;
  const endY = heroTop + (size.heroSmall - size.tile) / 2;
  const tile = useAnimatedStyle(() => ({
    transform: [
      { translateX: interpolate(p.value, [0, 1], [CARD_PADDING, endX]) },
      { translateY: interpolate(p.value, [0, 1], [CARD_PADDING, endY]) },
    ],
  }));

  const { tone } = view.freshness;
  const borderColor = tone === 'pr' ? colors.er : tone === 'py' ? colors.wa : colors.ln;
  return (
    <Animated.View style={[styles.panel, { backgroundColor: colors.bg, borderColor }, panel]}>
      <View style={[StyleSheet.absoluteFill, { backgroundColor: colors.sf }]} />
      <Animated.View style={[styles.tile, tile]}>
        <Tile icon={view.glyph} tone={tone} solid />
      </Animated.View>
    </Animated.View>
  );
}

/** Відступ плитки від краю картки на полиці. */
const CARD_PADDING = 10;

const styles = StyleSheet.create({
  panel: { position: 'absolute', overflow: 'hidden', borderRadius: radius.glass },
  tile: { position: 'absolute', left: 0, top: 0 },
});
