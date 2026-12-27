import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { fontSize, radius, size, useTheme } from '@/shared/theme';
import { AppText, Button, Icon, PressableScale, Sheet, type IconName } from '@/shared/ui';

/** «Скільки використали?» — коли в продукту кілька штук. Одразу стоїть 1. */
export function PartSheet({
  total,
  discarded,
  onConfirm,
  onClose,
}: {
  total: number;
  discarded: boolean;
  onConfirm: (count: number) => void;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const [count, setCount] = useState(1);
  return (
    <Sheet
      visible
      onClose={onClose}
      title={t(discarded ? 'finish.discardedTitle' : 'finish.usedTitle')}
      icon={discarded ? 'trash' : 'check'}
      testID="part-sheet">
      <View style={styles.row}>
        <Round
          icon="minus"
          label={t('finish.less')}
          onPress={() => setCount((n) => Math.max(1, n - 1))}
          testID="part-minus"
        />
        <AppText weight="extrabold" size={fontSize.stat} style={styles.count} testID="part-count">
          {count}
        </AppText>
        <Round
          icon="plus"
          label={t('finish.more')}
          onPress={() => setCount((n) => Math.min(total, n + 1))}
          testID="part-plus"
        />
      </View>
      <AppText variant="muted" style={styles.left}>
        {t('finish.left', { count: total - count })}
      </AppText>
      <View style={styles.btns}>
        <Button
          ghost
          height={48}
          textSize={15}
          label={t('finish.all', { count: total })}
          onPress={() => onConfirm(total)}
          testID="part-all"
        />
        <Button
          height={48}
          textSize={15}
          label={t('finish.done')}
          onPress={() => onConfirm(count)}
          testID="part-done"
        />
      </View>
    </Sheet>
  );
}

function Round({
  icon,
  label,
  onPress,
  testID,
}: {
  icon: IconName;
  label: string;
  onPress: () => void;
  testID: string;
}) {
  const { colors } = useTheme();
  return (
    <PressableScale
      onPress={onPress}
      accessibilityLabel={label}
      style={[styles.round, { borderColor: colors.ln, backgroundColor: colors.sf }]}
      testID={testID}>
      <Icon name={icon} color={colors.t} />
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 24 },
  count: { minWidth: 48, textAlign: 'center' },
  left: { textAlign: 'center' },
  round: {
    width: size.iconButton,
    height: size.iconButton,
    borderRadius: radius.iconButton,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btns: { flexDirection: 'row', gap: 8 },
});
