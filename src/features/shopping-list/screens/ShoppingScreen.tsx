import { router } from 'expo-router';
import { useState, type ComponentType } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, View } from 'react-native';

import { useAccount } from '@/features/account';
import { FridgeSwitcher } from '@/features/fridges';
import { useActiveFridge, useFridgeMembers } from '@/entities/fridge';
import { useTheme } from '@/shared/theme';
import {
  AppText,
  Button,
  EmptyState,
  Glass,
  HeaderRow,
  HeaderSpacer,
  Icon,
  IconButton,
  PressableScale,
  Screen,
  ScreenTitle,
  SearchField,
  SectionHeader,
  SwipeRow,
  toast,
} from '@/shared/ui';

import { EditItemSheet } from '../components/EditItemSheet';
import { useShoppingItems } from '../hooks/useShoppingItems';
import type { ShoppingItem } from '../model/createShoppingRepository';
import { getShoppingRepository } from '../model/shoppingRepository';

export type StockSheetProps = { items: ShoppingItem[]; onClose: () => void };

const goBack = () => (router.canGoBack() ? router.back() : router.replace('/settings'));

/**
 * Список покупок (SPEC §6, рішення 16) — доповнення в стилі дизайну:
 * пункти з чекбоксами, додавання вручну, відсутні інгредієнти з рецептів.
 * Свайп: вправо — «Купив», вліво — «Видалити».
 * StockSheet — «Покласти в холодильник»; його дає маршрут (app/shopping), бо це окрема фіча.
 */
export function ShoppingScreen({ StockSheet }: { StockSheet?: ComponentType<StockSheetProps> }) {
  const { t } = useTranslation();
  const { items, loaded } = useShoppingItems();
  const [name, setName] = useState('');
  const [editing, setEditing] = useState<ShoppingItem | null>(null);
  const [stocking, setStocking] = useState(false);
  const repo = getShoppingRepository();
  const fridge = useActiveFridge();
  const members = useFridgeMembers(fridge?.id ?? '');
  const me = useAccount()?.id;
  /** У спільному списку — хто додав пункт (якщо не я). */
  const authorOf = (item: ShoppingItem): string | null => {
    if (!fridge || fridge.isPersonal || !item.addedBy || item.addedBy === me) return null;
    return members.find((m) => m.userId === item.addedBy)?.displayName ?? null;
  };

  const save = (patch: { name: string; note: string }) => {
    if (editing && repo.update(editing.id, patch)) setEditing(null);
  };
  const remove = (item: ShoppingItem) => {
    repo.remove(item.id);
    toast(t('shopping.removed', { name: item.name }), { icon: 'trash', undo: () => repo.restore([item]) });
  };
  const removeEditing = () => {
    if (!editing) return;
    remove(editing);
    setEditing(null);
  };
  const swipeDone = (item: ShoppingItem) => {
    repo.setDone(item.id, !item.done);
    if (!item.done)
      toast(t('shopping.boughtToast', { name: item.name }), { undo: () => repo.restore([item]) });
  };
  const clearDone = () => {
    repo.clearDone();
    toast(t('shopping.cleared'), { icon: 'trash', undo: () => repo.restore(done) });
  };

  // Текст із події Enter: стан поля може ще не встигнути оновитися.
  const add = (text: string = name) => {
    if (repo.add(text)) setName('');
  };
  const open = items.filter((i) => !i.done);
  const done = items.filter((i) => i.done);
  const row = (i: ShoppingItem) => (
    <Row
      key={i.id}
      item={i}
      author={authorOf(i)}
      onEdit={() => setEditing(i)}
      onRemove={() => remove(i)}
      onSwipeDone={() => swipeDone(i)}
    />
  );

  return (
    <Screen noBar bottom={20} testID="shopping-screen">
      <HeaderRow>
        <IconButton icon="back" label={t('shopping.back')} onPress={goBack} testID="shopping-back" />
        <HeaderSpacer />
      </HeaderRow>
      <ScreenTitle icon="cart" title={t('shopping.title')} />
      {/* Список належить відкритому холодильнику: у спільному його бачать і редагують усі учасники. */}
      <View style={styles.switcher}>
        <FridgeSwitcher />
      </View>
      <View style={styles.addRow}>
        <View style={styles.flex}>
          <SearchField
            value={name}
            onChangeText={setName}
            placeholder={t('shopping.placeholder')}
            icon="plus"
            onSubmit={add}
            testID="shopping-input"
          />
        </View>
        <IconButton icon="plus" label={t('shopping.add')} onPress={() => add()} testID="shopping-add" />
      </View>

      {loaded && items.length === 0 ? (
        <EmptyState icon="cart" title={t('shopping.empty')} text={t('shopping.emptyHint')} />
      ) : (
        <ScrollView
          style={styles.flex}
          contentContainerStyle={styles.list}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}>
          {open.map(row)}
          {done.length > 0 ? (
            <>
              <View style={styles.doneHead}>
                <SectionHeader icon="check">{t('shopping.bought', { count: done.length })}</SectionHeader>
              </View>
              {done.map(row)}
              {StockSheet ? (
                <View style={styles.btns}>
                  <Button
                    icon="fridge"
                    height={48}
                    textSize={15}
                    label={t('shopping.toFridge')}
                    onPress={() => setStocking(true)}
                    testID="shopping-stock"
                  />
                </View>
              ) : null}
              <View style={styles.btns}>
                <Button
                  ghost
                  icon="trash"
                  height={48}
                  textSize={15}
                  label={t('shopping.clearDone')}
                  onPress={clearDone}
                  testID="shopping-clear"
                />
              </View>
            </>
          ) : null}
        </ScrollView>
      )}
      {editing ? (
        <EditItemSheet
          key={editing.id}
          item={editing}
          onSave={save}
          onDelete={removeEditing}
          onClose={() => setEditing(null)}
        />
      ) : null}
      {StockSheet && stocking ? <StockSheet items={done} onClose={() => setStocking(false)} /> : null}
    </Screen>
  );
}

function Row({
  item,
  author,
  onEdit,
  onRemove,
  onSwipeDone,
}: {
  item: ShoppingItem;
  author: string | null;
  onEdit: () => void;
  onRemove: () => void;
  onSwipeDone: () => void;
}) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const repo = getShoppingRepository();
  return (
    <SwipeRow
      right={{
        label: t(item.done ? 'shopping.swipeUnbuy' : 'shopping.swipeBuy'),
        icon: item.done ? 'x' : 'check',
        tone: 'ok',
        onSwipe: onSwipeDone,
      }}
      left={{ label: t('shopping.delete'), icon: 'trash', tone: 'er', onSwipe: onRemove }}>
      <Glass style={styles.row}>
        <PressableScale
          onPress={() => repo.setDone(item.id, !item.done)}
          accessibilityRole="checkbox"
          accessibilityLabel={item.name}
          accessibilityState={{ checked: item.done }}
          scaleTo={0.97}
          style={styles.check}
          testID={`shopping-item-${item.name}`}>
          <View
            style={[
              styles.box,
              item.done ? { backgroundColor: colors.ac, borderColor: colors.ac } : { borderColor: colors.ln },
            ]}>
            {item.done ? <Icon name="check" size={16} color={colors.bg} /> : null}
          </View>
          <View style={styles.flex}>
            <AppText
              weight="bold"
              color={item.done ? colors.tm : colors.t}
              style={item.done && styles.strike}>
              {item.name}
            </AppText>
            {item.note ? <AppText variant="muted">{item.note}</AppText> : null}
            {author ? (
              <AppText variant="muted" size={12}>
                {t('shopping.addedBy', { name: author })}
              </AppText>
            ) : null}
          </View>
        </PressableScale>
        <PressableScale
          onPress={onEdit}
          accessibilityLabel={`${t('shopping.edit')}: ${item.name}`}
          hitSlop={8}
          style={styles.remove}
          testID={`shopping-edit-${item.name}`}>
          <Icon name="pen" size={20} color={colors.tm} />
        </PressableScale>
        <PressableScale
          onPress={onRemove}
          accessibilityLabel={`${t('shopping.remove')}: ${item.name}`}
          hitSlop={8}
          style={styles.remove}
          testID={`shopping-remove-${item.name}`}>
          <Icon name="x" size={20} color={colors.tm} />
        </PressableScale>
      </Glass>
    </SwipeRow>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  switcher: { flexDirection: 'row' },
  addRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  list: { gap: 8, paddingBottom: 8 },
  row: { flexDirection: 'row', alignItems: 'center', paddingLeft: 14, paddingRight: 8, minHeight: 56 },
  check: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12 },
  box: {
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  strike: { textDecorationLine: 'line-through' },
  remove: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  doneHead: { marginTop: 6 },
  btns: { flexDirection: 'row' },
});
