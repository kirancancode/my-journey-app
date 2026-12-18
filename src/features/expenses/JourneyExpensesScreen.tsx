import { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Alert, Image, Linking, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { deleteExpense, readExpenseSummary, saveExpense, setJourneyBudget } from '../../application/expenses';
import { EXPENSE_CATEGORIES, summarizeExpensesByDay, type Expense, type ExpenseCategory } from '../../domain/expense';
import { formatMinorAmount } from '../../domain/money';
import { localCalendarDate } from '../../domain/dates';
import type { JourneySummary } from '../../domain/journey';
import type { JourneyDay } from '../../domain/itinerary';
import type { ExpenseRepository } from '../../infrastructure/sqlite/SQLiteExpenseRepository';
import type { ItineraryRepository } from '../../infrastructure/sqlite/SQLiteItineraryRepository';
import type { MediaRepository } from '../../infrastructure/sqlite/SQLiteMediaRepository';
import { findExpenseReceipt, type MediaAsset } from '../../domain/media';
import { appManagedFile } from '../../infrastructure/files/ExpoDocumentProvider';
import { captureReceipt } from '../../application/mediaFiles.ts';
import { COLORS } from '../journeys/journeyStyles';

interface Props { journey: JourneySummary; repository: ExpenseRepository; itinerary: ItineraryRepository; media: MediaRepository; onBack: () => void }
type ExpenseFormValues = { category: string; amount: string; currencyCode: string; spentOn: string; journeyDayId: string; notes: string };
const CATEGORY_NAMES: Record<ExpenseCategory, string> = { fuel: 'Fuel', food: 'Food', accommodation: 'Accommodation', toll: 'Toll', parking: 'Parking', maintenance: 'Maintenance', tickets: 'Tickets', miscellaneous: 'Miscellaneous' };

export function JourneyExpensesScreen({ journey, repository, itinerary, media, onBack }: Props) {
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [budgets, setBudgets] = useState<Awaited<ReturnType<ExpenseRepository['listBudgets']>>>([]);
  const [days, setDays] = useState<JourneyDay[]>([]);
  const [mediaRows, setMediaRows] = useState<MediaAsset[]>([]);
  const [preview, setPreview] = useState<{ asset: MediaAsset; uri: string } | null>(null);
  const [previewError, setPreviewError] = useState('');
  const [summary, setSummary] = useState<Awaited<ReturnType<typeof readExpenseSummary>>['summary']>([]);
  const [formExpense, setFormExpense] = useState<Expense | null | undefined>(undefined);
  const [budgetForm, setBudgetForm] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [retry, setRetry] = useState(0);
  const [receiptBusy, setReceiptBusy] = useState(false);
  const readOnly = true;

  const load = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const [data, journeyDays, journeyMedia] = await Promise.all([readExpenseSummary(repository, journey.id), itinerary.listDays(journey.id), media.listForJourney(journey.id)]);
      setExpenses(data.expenses); setBudgets(data.budgets); setSummary(data.summary); setDays(journeyDays); setMediaRows(journeyMedia);
    } catch { setError('Expenses could not be loaded.'); }
    finally { setLoading(false); }
  }, [itinerary, journey.id, media, repository]);
  useEffect(() => { void load(); }, [load, retry]);

  const byDate = useMemo(() => summarizeExpensesByDay(expenses), [expenses]);

  const submitExpense = async (values: ExpenseFormValues) => {
    setError('');
    const result = await saveExpense(repository, journey.id, journey.lifecycle, { ...values, journeyDayId: values.journeyDayId || undefined }, formExpense ?? undefined);
    if (!result.ok) { setError(result.message ?? 'Check the expense details and try again.'); return; }
    setFormExpense(undefined); await load();
  };

  const submitBudget = async (values: { amount: string; currencyCode: string }) => {
    setError('');
    const result = await setJourneyBudget(repository, journey.id, journey.lifecycle, values);
    if (!result.ok) { setError(result.message ?? 'Check the budget details and try again.'); return; }
    setBudgetForm(false); await load();
  };

  const removeExpense = (expense: Expense) => Alert.alert('Delete this expense?', `${formatMinorAmount(expense.amountMinor, expense.currencyCode)} ${expense.currencyCode} · ${CATEGORY_NAMES[expense.category]}`, [
    { text: 'Cancel', style: 'cancel' },
    { text: 'Delete', style: 'destructive', onPress: () => { void deleteExpense(repository, journey.id, journey.lifecycle, expense.id).then(async (result) => { if (!result.ok) setError(result.message ?? 'The expense could not be deleted.'); else await load(); }); } },
  ]);

  const attachReceipt = async (expense: Expense) => {
    setError(''); setReceiptBusy(true);
    try {
      const saved = await captureReceipt(media, { journeyId: journey.id, expenseId: expense.id, journeyDayId: expense.journeyDayId, journeyDayStopId: expense.journeyDayStopId });
      if (!saved) return;
      await load();
    } catch (cause) { setError(cause instanceof Error && (cause.message.startsWith('Camera permission') || cause.message.includes('saved copy could not be removed')) ? cause.message : 'Receipt could not be captured or saved. Check camera permission and storage and try again.'); }
    finally { setReceiptBusy(false); }
  };
  const removeReceipt = async (expense: Expense) => {
    if (!expense.receiptMediaId) return;
    try { await media.removeAssociation(expense.receiptMediaId, journey.id); await load(); }
    catch { setError('Receipt association could not be removed. The original file was not changed.'); }
  };
  const previewReceipt = (expense: Expense) => {
    const asset = findExpenseReceipt(expense, mediaRows);
    if (!asset || asset.availability !== 'available') { setError('This receipt is unavailable.'); return; }
    try {
      const uri = asset.sourceUri ?? (asset.managedRelativePath ? appManagedFile(asset.managedRelativePath).uri : '');
      if (!uri) throw new Error('Missing receipt path');
      setError(''); setPreviewError(''); setPreview({ asset, uri });
    } catch { setError('This receipt could not be opened.'); }
  };

  return <View style={styles.root}><ScrollView contentContainerStyle={styles.content}>
    
    <Text style={styles.eyebrow}>TRIP SPENDING</Text><Text style={styles.title}>{journey.title}</Text><Text style={styles.subtitle}>Costs recorded across places in this journey.</Text>
    {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
    {loading ? <View style={styles.state}><ActivityIndicator color={COLORS.terracotta} /><Text style={styles.body}>Loading expense records…</Text></View> : <>
      <View style={styles.sectionHead}><Text style={styles.section}>Budget and totals</Text>{!readOnly ? <Pressable onPress={() => { setError(''); setBudgetForm(true); }}><Text style={styles.link}>＋ Budget</Text></Pressable> : null}</View>
      {summary.length ? summary.map((item) => <View key={item.currencyCode} style={styles.summaryCard}>
        <View style={styles.summaryHead}><Text style={styles.currency}>{item.currencyCode}</Text><Text style={styles.total}>{formatMinorAmount(item.totalMinor, item.currencyCode)}</Text></View>
        {item.budgetMinor !== undefined ? <Text style={styles.body}>Budget {formatMinorAmount(item.budgetMinor, item.currencyCode)} · Remaining {formatMinorAmount(item.remainingMinor ?? 0, item.currencyCode)}</Text> : <Text style={styles.body}>No budget set for this currency</Text>}
        {item.costPerKilometer !== undefined ? <Text style={styles.body}>Cost per actual kilometer {item.costPerKilometer.toFixed(2)} {item.currencyCode}/km</Text> : null}
        {Object.entries(item.byCategory).map(([category, amount]) => <Text key={category} style={styles.categoryRow}>{CATEGORY_NAMES[category as ExpenseCategory]}  ·  {formatMinorAmount(amount ?? 0, item.currencyCode)} {item.currencyCode}</Text>)}
      </View>) : <View style={styles.empty}><Text style={styles.section}>No expenses recorded</Text><Text style={styles.body}>Add a spending entry to start a report.</Text></View>}
      <Text style={styles.section}>Daily totals</Text>
      {byDate.size ? [...byDate.entries()].sort(([a], [b]) => b.localeCompare(a)).map(([date, values]) => <View key={date} style={styles.dayRow}><Text style={styles.dayDate}>{date}</Text><Text style={styles.body}>{Object.entries(values).map(([currency, amount]) => `${formatMinorAmount(amount ?? 0, currency)} ${currency}`).join('  ·  ')}</Text></View>) : <Text style={styles.body}>Daily totals will appear here after an expense is added.</Text>}
      <View style={styles.sectionHead}><Text style={styles.section}>Expense entries</Text>{!readOnly ? <Pressable accessibilityRole="button" onPress={() => { setError(''); setFormExpense(null); }} style={styles.add}><Text style={styles.addText}>＋ Add</Text></Pressable> : null}</View>
      {expenses.map((expense) => <View key={expense.id} style={styles.expenseCard}>
        <View style={styles.expenseTop}><View style={{ flex: 1 }}><Text style={styles.expenseTitle}>{CATEGORY_NAMES[expense.category]}</Text><Text style={styles.body}>{expense.spentOn}{expense.journeyDayId ? ` · ${days.find((day) => day.id === expense.journeyDayId)?.dayNumber ? `Day ${days.find((day) => day.id === expense.journeyDayId)?.dayNumber}` : 'Travel day'}` : ''}</Text></View><Text style={styles.expenseAmount}>{formatMinorAmount(expense.amountMinor, expense.currencyCode)} {expense.currencyCode}</Text></View>
        {expense.notes ? <Text style={styles.body}>{expense.notes}</Text> : null}{expense.receiptMediaId ? <Pressable accessibilityRole="button" accessibilityLabel="Preview receipt" onPress={() => previewReceipt(expense)}><Text style={styles.link}>Receipt · tap to preview</Text></Pressable> : null}
        {!readOnly || journey.lifecycle !== 'archived' ? <View style={styles.inline}>{!readOnly ? <><Pressable onPress={() => { setError(''); setFormExpense(expense); }}><Text style={styles.link}>Edit</Text></Pressable><Pressable onPress={() => removeExpense(expense)}><Text style={styles.delete}>Delete</Text></Pressable></> : null}{journey.lifecycle !== 'archived' ? expense.receiptMediaId ? <Pressable accessibilityRole="button" onPress={() => void removeReceipt(expense)}><Text style={styles.delete}>Remove receipt</Text></Pressable> : <Pressable disabled={receiptBusy} accessibilityRole="button" accessibilityLabel="Capture receipt" onPress={() => void attachReceipt(expense)}><Text style={styles.link}>📷 Capture receipt</Text></Pressable> : null}</View> : null}
      </View>)}
    </>}
  </ScrollView>
  <Modal animationType="slide" onRequestClose={() => { setFormExpense(undefined); setBudgetForm(false); }} transparent visible={formExpense !== undefined || budgetForm}>
    <SafeAreaView style={styles.modal}><Pressable accessibilityLabel="Close expense form" onPress={() => { setFormExpense(undefined); setBudgetForm(false); setError(''); }} style={styles.backdrop} /><View style={styles.sheet}><ScrollView keyboardShouldPersistTaps="handled">
      {budgetForm ? <BudgetFields budgets={budgets} error={error} onCancel={() => { setBudgetForm(false); setError(''); }} onSubmit={(values) => void submitBudget(values)} /> : formExpense !== undefined ? <ExpenseFields days={days} initial={formExpense} error={error} onCancel={() => { setFormExpense(undefined); setError(''); }} onSubmit={(values) => void submitExpense(values)} /> : null}
    </ScrollView></View></SafeAreaView>
  </Modal>
  <Modal visible={preview !== null} transparent animationType="fade" onRequestClose={() => setPreview(null)}>
    <View style={styles.preview}>
      <Pressable accessibilityRole="button" accessibilityLabel="Close receipt preview" onPress={() => setPreview(null)}><Text style={styles.previewText}>Close</Text></Pressable>
      {preview && !previewError && preview.asset.mimeType?.startsWith('image/') ? <Image source={{ uri: preview.uri }} style={styles.previewImage} resizeMode="contain" onError={() => setPreviewError('This receipt image could not be loaded.')} /> : null}
      {previewError ? <Text accessibilityRole="alert" style={styles.previewText}>{previewError}</Text> : preview && !preview.asset.mimeType?.startsWith('image/') ? <Pressable accessibilityRole="button" onPress={() => { void Linking.openURL(preview.uri).catch(() => setPreviewError('This receipt could not be opened.')); }}><Text style={styles.previewText}>Open {preview.asset.fileName}</Text></Pressable> : null}
    </View>
  </Modal></View>;
}

function ExpenseFields({ days, initial, error, onCancel, onSubmit }: { days: JourneyDay[]; initial: Expense | null; error: string; onCancel: () => void; onSubmit: (values: ExpenseFormValues) => void }) {
  const [category, setCategory] = useState<string>(initial?.category ?? 'fuel');
  const [amount, setAmount] = useState(initial ? formatMinorAmount(initial.amountMinor, initial.currencyCode) : '');
  const [currencyCode, setCurrencyCode] = useState(initial?.currencyCode ?? 'INR');
  const [spentOn, setSpentOn] = useState(initial?.spentOn ?? localCalendarDate());
  const [journeyDayId, setJourneyDayId] = useState(initial?.journeyDayId ?? '');
  const [notes, setNotes] = useState(initial?.notes ?? '');
  return <><Text style={styles.formTitle}>{initial ? 'Edit expense' : 'Add expense'}</Text><Text style={styles.label}>Category</Text><View style={styles.chips}>{EXPENSE_CATEGORIES.map((value) => <Pressable key={value} onPress={() => setCategory(value)} style={[styles.chip, category === value && styles.chipSelected]}><Text style={styles.chipText}>{CATEGORY_NAMES[value]}</Text></Pressable>)}</View><Field label="Amount" value={amount} onChangeText={setAmount} keyboardType="decimal-pad" /><Field label="Currency code" value={currencyCode} onChangeText={setCurrencyCode} /><Field label="Date (YYYY-MM-DD)" value={spentOn} onChangeText={setSpentOn} /><Text style={styles.label}>Travel day (optional)</Text><View style={styles.chips}><Pressable onPress={() => setJourneyDayId('')} style={[styles.chip, !journeyDayId && styles.chipSelected]}><Text style={styles.chipText}>None</Text></Pressable>{days.map((day) => <Pressable key={day.id} onPress={() => setJourneyDayId(day.id)} style={[styles.chip, journeyDayId === day.id && styles.chipSelected]}><Text style={styles.chipText}>Day {day.dayNumber}</Text></Pressable>)}</View><Field label="Notes (optional)" value={notes} onChangeText={setNotes} multiline />{error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}<Buttons onCancel={onCancel} onSubmit={() => onSubmit({ category, amount, currencyCode, spentOn, journeyDayId, notes })} /></>;
}

function BudgetFields({ budgets, error, onCancel, onSubmit }: { budgets: Awaited<ReturnType<ExpenseRepository['listBudgets']>>; error: string; onCancel: () => void; onSubmit: (values: { amount: string; currencyCode: string }) => void }) {
  const [currencyCode, setCurrencyCode] = useState(budgets[0]?.currencyCode ?? 'INR');
  const [amount, setAmount] = useState('');
  return <><Text style={styles.formTitle}>Set a journey budget</Text><Field label="Currency code" value={currencyCode} onChangeText={setCurrencyCode} /><Field label="Budget amount" value={amount} onChangeText={setAmount} keyboardType="decimal-pad" />{error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}<Buttons onCancel={onCancel} onSubmit={() => onSubmit({ currencyCode, amount })} /></>;
}

function Field(props: { label: string; value: string; onChangeText: (value: string) => void; keyboardType?: 'default' | 'decimal-pad'; multiline?: boolean }) { return <View style={styles.field}><Text style={styles.label}>{props.label}</Text><TextInput accessibilityLabel={props.label} keyboardType={props.keyboardType} multiline={props.multiline} onChangeText={props.onChangeText} style={[styles.input, props.multiline && styles.multiline]} value={props.value} /></View>; }
function Buttons({ onCancel, onSubmit }: { onCancel: () => void; onSubmit: () => void }) { return <View style={styles.inline}><Pressable onPress={onCancel} style={styles.cancel}><Text style={styles.body}>Cancel</Text></Pressable><Pressable onPress={onSubmit} style={styles.save}><Text style={styles.saveText}>Save</Text></Pressable></View>; }

const styles = StyleSheet.create({
  preview: { alignItems: 'center', backgroundColor: '#000000EE', flex: 1, justifyContent: 'center', padding: 20 }, previewImage: { height: '85%', width: '100%' }, previewText: { color: COLORS.white, fontSize: 16, padding: 12 },
  root: { backgroundColor: COLORS.canvas, flex: 1 }, content: { padding: 22, paddingBottom: 40 }, back: { color: COLORS.terracotta, fontSize: 14, fontWeight: '700', marginBottom: 23 }, eyebrow: { color: COLORS.terracotta, fontSize: 10, fontWeight: '800', letterSpacing: 1.4 }, title: { color: COLORS.ink, fontSize: 30, fontWeight: '800', marginTop: 5 }, subtitle: { color: COLORS.secondary, fontSize: 13, marginTop: 6, marginBottom: 20 }, sectionHead: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between' }, section: { color: COLORS.ink, fontSize: 17, fontWeight: '800', marginTop: 21, marginBottom: 10 }, link: { color: COLORS.terracotta, fontSize: 12, fontWeight: '800' }, add: { backgroundColor: COLORS.terracotta, borderRadius: 10, paddingHorizontal: 13, paddingVertical: 9 }, addText: { color: COLORS.white, fontSize: 12, fontWeight: '800' }, summaryCard: { backgroundColor: COLORS.white, borderColor: COLORS.line, borderRadius: 14, borderWidth: 1, marginBottom: 9, padding: 14 }, summaryHead: { alignItems: 'baseline', flexDirection: 'row', justifyContent: 'space-between' }, currency: { color: COLORS.terracotta, fontSize: 12, fontWeight: '900', letterSpacing: 0.6 }, total: { color: COLORS.ink, fontSize: 21, fontWeight: '800' }, body: { color: COLORS.secondary, fontSize: 12, lineHeight: 18, marginTop: 5 }, categoryRow: { borderTopColor: COLORS.line, borderTopWidth: 1, color: COLORS.ink, fontSize: 12, marginTop: 8, paddingTop: 8 }, dayRow: { backgroundColor: COLORS.white, borderRadius: 10, marginBottom: 6, padding: 11 }, dayDate: { color: COLORS.ink, fontSize: 13, fontWeight: '700' }, empty: { alignItems: 'center', backgroundColor: COLORS.white, borderRadius: 14, padding: 22 }, expenseCard: { backgroundColor: COLORS.white, borderColor: COLORS.line, borderRadius: 13, borderWidth: 1, marginBottom: 9, padding: 13 }, expenseTop: { alignItems: 'center', flexDirection: 'row' }, expenseTitle: { color: COLORS.ink, fontSize: 14, fontWeight: '800' }, expenseAmount: { color: COLORS.ink, fontSize: 14, fontWeight: '800' }, inline: { alignItems: 'center', flexDirection: 'row', gap: 12, marginTop: 10 }, delete: { color: COLORS.danger, fontSize: 12, fontWeight: '700' }, error: { backgroundColor: COLORS.softDanger, borderRadius: 10, color: COLORS.danger, fontSize: 12, lineHeight: 18, marginVertical: 10, padding: 11 }, state: { alignItems: 'center', backgroundColor: COLORS.white, borderRadius: 14, padding: 20 }, modal: { flex: 1, justifyContent: 'flex-end' }, backdrop: { ...StyleSheet.absoluteFill, backgroundColor: '#00000066' }, sheet: { backgroundColor: COLORS.canvas, borderTopLeftRadius: 22, borderTopRightRadius: 22, maxHeight: '92%', padding: 22, paddingBottom: 30 }, formTitle: { color: COLORS.ink, fontSize: 20, fontWeight: '800', marginBottom: 15 }, field: { marginBottom: 12 }, label: { color: COLORS.secondary, fontSize: 12, fontWeight: '700', marginBottom: 6 }, input: { backgroundColor: COLORS.white, borderColor: COLORS.line, borderRadius: 10, borderWidth: 1, color: COLORS.ink, minHeight: 45, paddingHorizontal: 12, paddingVertical: 10 }, multiline: { minHeight: 78, textAlignVertical: 'top' }, chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 7, marginBottom: 13 }, chip: { backgroundColor: COLORS.white, borderColor: COLORS.line, borderRadius: 9, borderWidth: 1, paddingHorizontal: 10, paddingVertical: 7 }, chipSelected: { backgroundColor: COLORS.softTerracotta, borderColor: COLORS.terracotta }, chipText: { color: COLORS.ink, fontSize: 11, fontWeight: '700' }, cancel: { alignItems: 'center', borderColor: COLORS.line, borderRadius: 10, borderWidth: 1, flex: 1, padding: 12 }, save: { alignItems: 'center', backgroundColor: COLORS.terracotta, borderRadius: 10, flex: 1, padding: 12 }, saveText: { color: COLORS.white, fontSize: 13, fontWeight: '800' },
});

