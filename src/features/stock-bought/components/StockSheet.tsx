import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';

import { useShelves } from '@/entities/fridge';
import { useInventoryUi } from '@/features/inventory';
import { afterProductAdded } from '@/features/notifications';
import type { ShoppingItem } from '@/features/shopping-list';
import { DateValue } from '@/features/smart-add';
import { isoDateInDays, useToday } from '@/shared/lib';
import { fontSize, radius, useTheme } from '@/shared/theme';
import { AppText, Button, Glass, Icon, PressableScale, Sheet, toast } from '@/shared/ui';

import { stockBought } from '../model/stockBought';

/** Вибір для пункту: готовий термін або дата з упаковки. */
type Term = { kind: 'days3' | 'week' | 'date'; expiresOn: string };

const DAYS = { days3: 3, week: 7 } as const;

/**
 * «Покласти в холодильник»: куплене зі списку покупок стає продуктами на полицях.
 * Термін вибирає людина — застосунок його не вигадує. Пункт без галочки (не їжа) просто зникає зі списку.
 */
export function StockSheet({ items, onClose }: { items: ShoppingItem[]; onClose: () => void }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const today = useToday();
  const shelves = useShelves();
  const { height } = useWindowDimensions();
  const showAdded = useInventoryUi((s) => s.showAdded);
  const [skipped, setSkipped] = useState<Record<string, boolean>>({});
  const [terms, setTerms] = useState<Record<string, Term>>({});

  const food = items.filter((i) => !skipped[i.id]);
  const ready = items.length > 0 && food.every((i) => terms[i.id]);

  const put = () => {
    const chosen = food.map((item) => ({ item, expiresOn: terms[item.id]!.expiresOn }));
    const { added, undo } = stockBought(items, chosen, shelves);
    onClose();
    // Найтерміновіший продукт: його підсвічуємо, і про нього ж, якщо треба, сповіщаємо.
    const [first] = [...added].sort((a, b) => (a.expiresOn ?? '').localeCompare(b.expiresOn ?? ''));
    if (!first) {
      toast(t('shopping.cleared'), { icon: 'trash', undo });
      return;
    }
    toast(t('stock.added', { count: added.length }), { icon: 'fridge', undo });
    showAdded(first.id, first.zone);
    router.dismissTo('/');
    void afterProductAdded(first).catch((e: unknown) => console.error('[notifications] after stock', e));
  };

  return (
    <Sheet visible onClose={onClose} title={t('stock.title')} icon="cal" testID="stock-sheet">
      <AppText variant="muted">{t('stock.hint')}</AppText>
      <ScrollView
        style={{ maxHeight: height * 0.5 }}
        contentContainerStyle={styles.list}
        showsVerticalScrollIndicator={false}>
        {items.map((item) => {
          const on = !skipped[item.id];
          const term = terms[item.id];
          const set = (value: Term) => setTerms((x) => ({ ...x, [item.id]: value }));
          return (
            <Glass key={item.id} style={styles.item}>
              <PressableScale
                onPress={() => setSkipped((x) => ({ ...x, [item.id]: on }))}
                accessibilityRole="checkbox"
                accessibilityLabel={item.name}
                accessibilityState={{ checked: on }}
                scaleTo={0.97}
                style={styles.head}
                testID={`stock-item-${item.name}`}>
                <View
                  style={[
                    styles.box,
                    on ? { backgroundColor: colors.ac, borderColor: colors.ac } : { borderColor: colors.ln },
                  ]}>
                  {on ? <Icon name="check" size={16} color={colors.bg} /> : null}
                </View>
                <AppText
                  weight="bold"
                  color={on ? colors.t : colors.tm}
                  style={styles.flex}
                  numberOfLines={1}>
                  {item.name}
                </AppText>
                {item.note ? <AppText variant="muted">{item.note}</AppText> : null}
              </PressableScale>
              {on ? (
                <View style={styles.terms}>
                  {(['days3', 'week'] as const).map((kind) => {
                    const active = term?.kind === kind;
                    return (
                      <PressableScale
                        key={kind}
                        onPress={() => set({ kind, expiresOn: isoDateInDays(DAYS[kind], today) })}
                        accessibilityLabel={`${item.name}: ${t(`stock.${kind}`)}`}
                        accessibilityState={{ selected: active }}
                        style={[styles.chip, { backgroundColor: active ? colors.ac : colors.sf }]}
                        testID={`stock-${kind}-${item.name}`}>
                        <AppText weight="bold" size={fontSize.muted} color={active ? colors.bg : colors.t}>
                          {t(`stock.${kind}`)}
                        </AppText>
                      </PressableScale>
                    );
                  })}
                  <DateValue
                    value={term?.kind === 'date' ? term.expiresOn : null}
                    label={item.name}
                    placeholder={t('stock.date')}
                    onChange={(expiresOn) => set({ kind: 'date', expiresOn })}
                    style={[
                      styles.chip,
                      styles.flex,
                      { backgroundColor: term?.kind === 'date' ? colors.ac : colors.sf },
                    ]}
                    color={term?.kind === 'date' ? colors.bg : colors.t}
                    testID={`stock-date-${item.name}`}
                  />
                </View>
              ) : null}
            </Glass>
          );
        })}
      </ScrollView>
      <View style={styles.btns}>
        <Button ghost height={48} textSize={15} label={t('stock.cancel')} onPress={onClose} />
        <Button
          height={48}
          textSize={15}
          label={t(food.length > 0 ? 'stock.put' : 'stock.clear')}
          disabled={!ready}
          onPress={put}
          testID="stock-put"
        />
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  list: { gap: 8 },
  item: { paddingHorizontal: 12, paddingBottom: 10 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 48 },
  box: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  terms: { flexDirection: 'row', gap: 6 },
  chip: {
    minHeight: 40,
    paddingHorizontal: 12,
    borderRadius: radius.chip,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btns: { flexDirection: 'row', gap: 8 },
});
