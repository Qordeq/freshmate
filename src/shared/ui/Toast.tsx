import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet } from 'react-native';
import Animated, {
  Easing,
  FadeOut,
  Keyframe,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { create } from 'zustand';

import { fontSize, motion, radius, useTheme } from '@/shared/theme';

import { AppText } from './AppText';
import { PressableScale } from './controls';
import { Glass } from './Glass';
import { Icon, type IconName } from './Icon';

type ToastOptions = {
  icon?: IconName;
  tone?: 'ok' | 'wa' | 'er';
  /** Скасувати дію: у тості з'являється кнопка «Повернути». */
  undo?: () => void;
};

type ToastState = {
  message: string | null;
  icon: IconName;
  tone: 'ok' | 'wa' | 'er';
  undo: (() => void) | null;
  id: number;
  show: (message: string, opts?: ToastOptions) => void;
  hide: () => void;
};

export const useToastStore = create<ToastState>((set) => ({
  message: null,
  icon: 'check',
  tone: 'ok',
  undo: null,
  id: 0,
  show: (message, opts) =>
    set((s) => ({
      message,
      icon: opts?.icon ?? 'check',
      tone: opts?.tone ?? 'ok',
      undo: opts?.undo ?? null,
      id: s.id + 1,
    })),
  hide: () => set({ message: null, undo: null }),
}));

/** Показати тост (як this.say() у прототипі: 2.2 с; з кнопкою «Повернути» — 3 с). */
export const toast = (message: string, opts?: ToastOptions) => useToastStore.getState().show(message, opts);

// @keyframes in: opacity 0, translateY 14, scale .98 → норма; .4s
const enter = new Keyframe({
  0: { opacity: 0, transform: [{ translateY: 14 }, { scale: 0.98 }] },
  100: { opacity: 1, transform: [{ translateY: 0 }, { scale: 1 }] },
}).duration(400);

/** .toast — скляна плашка вгорі (top 50, left/right 18) з іконкою --ok. */
export function ToastHost() {
  const { t } = useTranslation();
  const { message, icon, tone, undo, id, hide } = useToastStore();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();

  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(hide, undo ? motion.toastUndo : motion.toast);
    return () => clearTimeout(timer);
  }, [message, undo, id, hide]);

  if (!message) return null;
  const iconColor = tone === 'er' ? colors.er : tone === 'wa' ? colors.wa : colors.ok;
  return (
    <Animated.View
      key={id}
      entering={enter}
      exiting={FadeOut.duration(200)}
      style={[
        styles.wrap,
        { top: Math.max(50, insets.top + 6) },
        // Під кнопкою не повинен просвічувати заголовок екрана.
        undo && { backgroundColor: colors.bg },
      ]}
      accessibilityLiveRegion="polite"
      accessibilityRole="alert">
      <Glass blur background={colors.bar} style={[styles.toast, undo && styles.withUndo]}>
        <Icon name={icon} color={iconColor} />
        <AppText weight="bold" style={styles.text}>
          {message}
        </AppText>
        {undo ? (
          <>
            <PressableScale
              onPress={() => {
                hide();
                undo();
              }}
              accessibilityLabel={t('toast.undo')}
              hitSlop={8}
              style={[styles.undo, { backgroundColor: colors.tint }]}
              testID="toast-undo">
              <AppText weight="bold" size={fontSize.tip} color={colors.tt}>
                {t('toast.undo')}
              </AppText>
            </PressableScale>
            <TimeLeft color={colors.ac} />
          </>
        ) : null}
      </Glass>
    </Animated.View>
  );
}

/** Смужка внизу тосту: скільки ще є часу, щоб повернути. */
function TimeLeft({ color }: { color: string }) {
  const p = useSharedValue(1);
  useEffect(() => {
    p.set(withTiming(0, { duration: motion.toastUndo, easing: Easing.linear }));
  }, [p]);
  const st = useAnimatedStyle(() => ({ transform: [{ scaleX: p.value }] }));
  return <Animated.View pointerEvents="none" style={[styles.left, { backgroundColor: color }, st]} />;
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 18, right: 18, zIndex: 5, borderRadius: radius.glass },
  toast: { paddingVertical: 12, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', gap: 10 },
  withUndo: { paddingVertical: 7, paddingRight: 7 },
  text: { flex: 1 },
  undo: { minHeight: 40, paddingHorizontal: 14, borderRadius: radius.stepper, justifyContent: 'center' },
  left: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: 3,
    transformOrigin: 'left',
  },
});
