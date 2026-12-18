import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, BackHandler, Image, Linking, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { DismissibleNotice } from '../shared/DismissibleNotice';
import { isIsoCalendarDate, type JourneySummary } from '../../domain/journey';
import type { ItineraryItem, JourneyDay, JourneyDayStop, JourneyDayStopStatus } from '../../domain/itinerary';
import { validatePlacePlanning } from '../../domain/itinerary';
import { deleteItineraryItem, saveItineraryItem } from '../../application/itinerary';
import type { Expense, ExpenseCategory } from '../../domain/expense';
import { EXPENSE_CATEGORIES } from '../../domain/expense';
import type { MediaAsset } from '../../domain/media';
import { currencyExponent, formatMinorAmount } from '../../domain/money';
import { localCalendarDate, localClockTime } from '../../domain/dates';
import { deleteExpense, saveExpense } from '../../application/expenses';
import { addSelectedMedia, captureReceipt, pickJourneyMedia, preserveJourneyHighlight } from '../../application/mediaFiles';
import type { ItineraryRepository } from '../../infrastructure/sqlite/SQLiteItineraryRepository';
import type { ExpenseRepository } from '../../infrastructure/sqlite/SQLiteExpenseRepository';
import type { MediaRepository } from '../../infrastructure/sqlite/SQLiteMediaRepository';
import { appManagedFile } from '../../infrastructure/files/ExpoDocumentProvider';
import { COLORS } from '../journeys/journeyStyles';
import { CalendarDateField } from '../shared/CalendarDateField';

const CATEGORY_NAMES: Record<ExpenseCategory, string> = { fuel: 'Fuel', food: 'Food', accommodation: 'Stay', toll: 'Toll', parking: 'Parking', maintenance: 'Service', tickets: 'Tickets', miscellaneous: 'Other' };
type ExpenseDraft = { category: string; amount: string; currencyCode: string; spentOn: string; spentTime: string; notes: string };

interface Props {
  journey: JourneySummary; day: JourneyDay; stop: JourneyDayStop; canArrive: boolean;
  itinerary: ItineraryRepository; expenses: ExpenseRepository; media: MediaRepository;
  onProgress: (status: JourneyDayStopStatus) => Promise<void>; onDepart: () => Promise<void>; onBack: () => void; onDelete: () => Promise<void>; onChanged: () => Promise<void>;
}

export function JourneyStopDetailScreen({ journey, day, stop, canArrive, itinerary, expenses, media, onProgress, onDepart, onBack, onDelete, onChanged }: Props) {
  const [notes, setNotes] = useState(stop.notes ?? '');
  const [placeName, setPlaceName] = useState(stop.placeName);
  const [latitude, setLatitude] = useState(stop.plannedLatitude?.toString() ?? '');
  const [longitude, setLongitude] = useState(stop.plannedLongitude?.toString() ?? '');
  const [plannedKm, setPlannedKm] = useState(stop.plannedLegKm?.toString() ?? '');
  const [plannedMinutes, setPlannedMinutes] = useState(stop.plannedLegMinutes?.toString() ?? '');
  const [expenseRows, setExpenseRows] = useState<Expense[]>([]);
  const [mediaRows, setMediaRows] = useState<MediaAsset[]>([]);
  const [activityRows, setActivityRows] = useState<ItineraryItem[]>([]);
  const [activityEdit, setActivityEdit] = useState<ItineraryItem | null | undefined>(undefined);
  const [activityDraft, setActivityDraft] = useState({ title: '', details: '', plannedStartTime: '', plannedEndTime: '' });
  const [expenseEdit, setExpenseEdit] = useState<Expense | null | undefined>(undefined);
  const [expenseDraft, setExpenseDraft] = useState<ExpenseDraft | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState<MediaAsset | null>(null);
  const [editingTimes, setEditingTimes] = useState(false);
  const [arrivalDate, setArrivalDate] = useState('');
  const [arrivalTime, setArrivalTime] = useState('');
  const [departureDate, setDepartureDate] = useState('');
  const [departureTime, setDepartureTime] = useState('');
  const readOnly = journey.lifecycle === 'archived';
  const placeDirty = notes !== (stop.notes ?? '') || placeName !== stop.placeName || latitude !== (stop.plannedLatitude?.toString() ?? '') || longitude !== (stop.plannedLongitude?.toString() ?? '') || plannedKm !== (stop.plannedLegKm?.toString() ?? '') || plannedMinutes !== (stop.plannedLegMinutes?.toString() ?? '');
  const dirty = placeDirty || expenseEdit !== undefined || activityEdit !== undefined || editingTimes;

  const load = useCallback(async () => {
    try {
      const [allExpenses, allMedia, allItems] = await Promise.all([expenses.listExpenses(journey.id), media.listForJourney(journey.id), itinerary.listItems(day.id)]);
      setExpenseRows(allExpenses.filter((item) => item.journeyDayStopId === stop.id));
      setMediaRows(allMedia.filter((item) => item.journeyDayStopId === stop.id));
      setActivityRows(allItems.filter((item) => item.journeyDayStopId === stop.id));
      setError('');
    } catch { setError('This place’s activities, costs, and media could not be loaded.'); }
  }, [day.id, expenses, itinerary, journey.id, media, stop.id]);
  useEffect(() => { void load(); }, [load]);

  const savePlaceFields = async () => {
    const name = placeName.trim();
    if (!name || name.length > 160) { setError('Enter a place name up to 160 characters.'); return false; }
    const planning = validatePlacePlanning({ latitude, longitude, kilometers: plannedKm, minutes: plannedMinutes });
    if (!planning.value) { setError(planning.error ?? 'Check the place planning details.'); return false; }
    setError('');
    try {
      const now = new Date().toISOString();
      if (!await itinerary.updateStopContent(day.id, stop.id, name, notes, now, planning.value)) throw new Error('Save failed');
      setNotice('Place details saved.'); await onChanged(); return true;
    } catch { setError('Place details could not be saved. Your edits are still here.'); return false; }
  };

  const requestBack = () => {
    if (!dirty) { onBack(); return; }
    Alert.alert('Unsaved changes', 'Save your place details, activity, or cost before returning to the itinerary?', [
      { text: 'Stay here', style: 'cancel' },
      { text: 'Discard', style: 'destructive', onPress: onBack },
      { text: 'Save', onPress: () => { void (async () => { const placeSaved = placeDirty ? await savePlaceFields() : true; const costSaved = expenseEdit !== undefined && expenseDraft ? await submitExpense(expenseDraft) : true; const activitySaved = activityEdit !== undefined ? await saveActivity() : true; const timesSaved = editingTimes ? await saveTimes() : true; if (placeSaved && costSaved && activitySaved && timesSaved) onBack(); })(); } },
    ]);
  };
  useEffect(() => { const subscription = BackHandler.addEventListener('hardwareBackPress', () => { requestBack(); return true; }); return () => subscription.remove(); });

  const openActivity = (item: ItineraryItem | null) => {
    setActivityEdit(item);
    setActivityDraft({ title: item?.title ?? '', details: item?.details ?? '', plannedStartTime: item?.plannedStartTime ?? '', plannedEndTime: item?.plannedEndTime ?? '' });
    setError('');
  };
  const saveActivity = async () => {
    const result = await saveItineraryItem(itinerary, journey.lifecycle, day.id, { kind: 'activity', ...activityDraft }, activityEdit ?? undefined, stop.id);
    if (!result.ok) { setError(result.kind === 'validation' ? Object.values(result.errors)[0] ?? 'Check the activity details.' : 'Activity could not be saved.'); return false; }
    setActivityEdit(undefined); setNotice('Activity saved.'); await load(); await onChanged(); return true;
  };
  const removeActivity = (item: ItineraryItem) => Alert.alert('Delete this activity?', item.title, [
    { text: 'Cancel', style: 'cancel' },
    { text: 'Delete', style: 'destructive', onPress: () => { void deleteItineraryItem(itinerary, journey.lifecycle, day.id, item.id).then(async (result) => { if (!result.ok) setError('Activity could not be deleted.'); else { await load(); await onChanged(); } }); } },
  ]);

  const submitExpense = async (value: ExpenseDraft) => {
    setError('');
    const result = await saveExpense(expenses, journey.id, journey.lifecycle, { ...value, journeyDayId: day.id, journeyDayStopId: stop.id }, expenseEdit ?? undefined);
    if (!result.ok) { setError(result.message ?? 'Check the expense details and try again.'); return false; }
    setExpenseEdit(undefined); setExpenseDraft(null); setNotice('Cost saved.'); await load(); await onChanged(); return true;
  };

  const openExpenseEditor = (expense: Expense | null) => {
    setExpenseEdit(expense);
    setExpenseDraft(expense ? { category: expense.category, amount: (expense.amountMinor / (10 ** currencyExponent(expense.currencyCode))).toFixed(currencyExponent(expense.currencyCode)), currencyCode: expense.currencyCode, spentOn: expense.spentOn, spentTime: expense.spentTime ?? currentTime(), notes: expense.notes ?? '' } : { category: 'fuel', amount: '', currencyCode: 'INR', spentOn: localCalendarDate(), spentTime: currentTime(), notes: '' });
  };

  const removeExpense = (expense: Expense) => Alert.alert('Delete this cost?', `${formatMinorAmount(expense.amountMinor, expense.currencyCode)} ${expense.currencyCode}`, [
    { text: 'Cancel', style: 'cancel' },
    { text: 'Delete', style: 'destructive', onPress: () => { void deleteExpense(expenses, journey.id, journey.lifecycle, expense.id).then(async (result) => { if (!result.ok) setError(result.message ?? 'Cost could not be deleted.'); else { await load(); await onChanged(); } }); } },
  ]);

  const addPhotos = async () => {
    setBusy(true); setError(''); setNotice('');
    try {
      const selected = await pickJourneyMedia();
      if (!selected) return;
      for (const item of selected) await addSelectedMedia(media, { journeyId: journey.id, journeyDayId: day.id, journeyDayStopId: stop.id, selected: item, mediaType: item.mimeType?.startsWith('video/') ? 'video' : 'photo' });
      setNotice(`${selected.length} photo${selected.length === 1 ? '' : 's'} linked to this place. Original files remain where they are.`); await load(); await onChanged();
    } catch { setError('Selected media could not be linked to this place.'); }
    finally { setBusy(false); }
  };

  const attachReceipt = async (expense: Expense) => {
    setBusy(true); setError('');
    try {
      const saved = await captureReceipt(media, { journeyId: journey.id, journeyDayId: day.id, journeyDayStopId: stop.id, expenseId: expense.id });
      if (!saved) return;
      setNotice('Receipt linked to this cost.'); await load(); await onChanged();
    } catch (cause) { setError(cause instanceof Error && (cause.message.startsWith('Camera permission') || cause.message.includes('saved copy could not be removed')) ? cause.message : 'Receipt could not be captured or saved. Check camera permission and storage and try again.'); }
    finally { setBusy(false); }
  };

  const preserve = async (asset: MediaAsset) => {
    setBusy(true); setError('');
    try { await media.save(await preserveJourneyHighlight(asset)); setNotice('A Journey Highlight copy was preserved.'); await load(); await onChanged(); }
    catch { setError('This item could not be copied to Journey Highlights.'); }
    finally { setBusy(false); }
  };

  const removeMedia = (asset: MediaAsset) => Alert.alert('Remove this photo from the place?', 'The original file will not be deleted.', [
    { text: 'Cancel', style: 'cancel' },
    { text: 'Remove association', style: 'destructive', onPress: () => { void media.removeAssociation(asset.id, journey.id).then(async () => { await load(); await onChanged(); }).catch(() => setError('Photo association could not be removed.')); } },
  ]);

  const dateTime = (timestamp?: string) => timestamp ? new Date(timestamp).toLocaleString([], { year: 'numeric', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) : undefined;
  const editTimes = () => {
    const arrival = new Date(stop.arrivedAt!);
    setArrivalDate(localCalendarDate(arrival)); setArrivalTime(localClockTime(arrival));
    if (stop.departedAt) { const departure = new Date(stop.departedAt); setDepartureDate(localCalendarDate(departure)); setDepartureTime(localClockTime(departure)); }
    setError(''); setEditingTimes(true);
  };
  const saveTimes = async () => {
    const parse = (date: string, time: string) => {
      if (!isIsoCalendarDate(date) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) return undefined;
      const value = new Date(`${date}T${time}:00`);
      return Number.isFinite(value.getTime()) && localCalendarDate(value) === date && localClockTime(value) === time ? value.toISOString() : undefined;
    };
    const arrival = parse(arrivalDate, arrivalTime);
    const departure = stop.departedAt ? parse(departureDate, departureTime) : undefined;
    if (!arrival || (stop.departedAt && !departure) || (departure && Date.parse(departure) < Date.parse(arrival))) { setError('Choose valid times with departure after arrival.'); return false; }
    try {
      if (!await itinerary.updateVisitTimes(day.id, stop.id, arrival, departure, new Date().toISOString())) throw new Error('Place changed');
      setEditingTimes(false); setError(''); setNotice('Visit times updated.'); await onChanged(); return true;
    } catch { setError('Visit times could not be updated. Please try again.'); return false; }
  };

  return <View style={styles.root}>
    <View style={styles.top}><Text style={styles.eyebrow}>DAY {day.dayNumber} · {day.travelDate}</Text>{!readOnly ? <View style={styles.nameEdit}><TextInput accessibilityLabel="Place name" value={placeName} onChangeText={setPlaceName} style={styles.nameInput} /></View> : <Text style={styles.title}>{stop.placeName}</Text>}
      <Text style={[styles.status, stop.status === 'completed' && styles.completed, stop.status === 'arrived' && styles.ongoing]}>{stop.status === 'completed' ? 'COMPLETED' : stop.status === 'arrived' ? 'ARRIVED' : canArrive ? 'UP NEXT' : 'PENDING'}</Text>
      {stop.arrivedAt ? <Text style={styles.meta}>Arrived {dateTime(stop.arrivedAt)}{stop.arrivedLatitude !== undefined ? ` · ${stop.arrivedLatitude.toFixed(6)}, ${stop.arrivedLongitude?.toFixed(6)}` : ''}</Text> : null}
      {stop.departedAt ? <Text style={styles.meta}>Departed {dateTime(stop.departedAt)}</Text> : null}
      {!readOnly && stop.arrivedAt ? <Pressable accessibilityRole="button" onPress={editTimes}><Text style={styles.link}>Edit visit times</Text></Pressable> : null}
      {!readOnly ? <View style={styles.actions}>{canArrive && stop.status === 'pending' ? <Action label="Arrived here" onPress={() => void onProgress('arrived')} /> : null}{stop.status !== 'pending' && !stop.departedAt ? <Action label="Departed" onPress={() => void onDepart()} /> : null}{stop.status === 'arrived' ? <Action label="Complete this place" onPress={() => void onProgress('completed')} /> : null}{stop.status === 'completed' ? <Pressable onPress={() => void onProgress('arrived')}><Text style={styles.link}>Reopen</Text></Pressable> : null}<Pressable onPress={() => Alert.alert("Delete this place?", "Activities, costs, and media remain saved to the day. Original files are not deleted.", [{ text: "Cancel", style: "cancel" }, { text: "Delete place", style: "destructive", onPress: () => void onDelete() }])}><Text style={styles.remove}>Delete place</Text></Pressable></View> : null}
    </View>
    <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <DismissibleNotice message={notice} textStyle={styles.notice} onDismiss={() => setNotice('')} />{error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
      {editingTimes ? <View style={styles.card}><Text style={styles.cardTitle}>Visit times</Text><Text style={styles.meta}>Arrival</Text><CalendarDateField label="arrival date and time" value={arrivalDate} onChange={setArrivalDate} timeValue={arrivalTime} onTimeChange={setArrivalTime} />{stop.departedAt ? <><Text style={styles.meta}>Departure</Text><CalendarDateField label="departure date and time" value={departureDate} onChange={setDepartureDate} timeValue={departureTime} onTimeChange={setDepartureTime} /></> : null}<View style={styles.actions}><Pressable onPress={() => { setEditingTimes(false); setError(''); }}><Text style={styles.remove}>Cancel</Text></Pressable><Pressable onPress={() => void saveTimes()}><Text style={styles.link}>Save times</Text></Pressable></View></View> : null}
      <Text style={styles.section}>Notes</Text><TextInput accessibilityLabel="Place notes" editable={!readOnly} multiline placeholder="What happened here?" value={notes} onChangeText={setNotes} style={styles.notes} textAlignVertical="top" />{!readOnly && placeDirty ? <Action label="Save" onPress={() => void savePlaceFields()} /> : null}
      <View style={styles.sectionHead}><Text style={styles.section}>Activities</Text>{!readOnly && activityEdit === undefined ? <Pressable accessibilityRole="button" onPress={() => openActivity(null)}><Text style={styles.link}>＋ Add activity</Text></Pressable> : null}</View>
      {activityEdit !== undefined ? <View style={styles.card}>
        <TextInput accessibilityLabel="Activity title" placeholder="Activity" value={activityDraft.title} onChangeText={(title) => setActivityDraft((value) => ({ ...value, title }))} style={styles.input} />
        <TextInput accessibilityLabel="Activity details" placeholder="Details (optional)" multiline value={activityDraft.details} onChangeText={(details) => setActivityDraft((value) => ({ ...value, details }))} style={styles.input} />
        <TextInput accessibilityLabel="Activity start time" placeholder="Start time (HH:MM)" value={activityDraft.plannedStartTime} onChangeText={(plannedStartTime) => setActivityDraft((value) => ({ ...value, plannedStartTime }))} style={styles.input} />
        <TextInput accessibilityLabel="Activity end time" placeholder="End time (HH:MM)" value={activityDraft.plannedEndTime} onChangeText={(plannedEndTime) => setActivityDraft((value) => ({ ...value, plannedEndTime }))} style={styles.input} />
        <View style={styles.actions}><Pressable onPress={() => setActivityEdit(undefined)}><Text style={styles.remove}>Cancel</Text></Pressable><Pressable onPress={() => void saveActivity()}><Text style={styles.link}>Save activity</Text></Pressable></View>
      </View> : null}
      {activityRows.map((item) => <View key={item.id} style={styles.card}><Text style={styles.cardTitle}>{item.title}</Text>{item.plannedStartTime ? <Text style={styles.meta}>{item.plannedStartTime}{item.plannedEndTime ? `–${item.plannedEndTime}` : ''}</Text> : null}{item.details ? <Text style={styles.meta}>{item.details}</Text> : null}{!readOnly ? <View style={styles.actions}><Pressable onPress={() => openActivity(item)}><Text style={styles.link}>Edit</Text></Pressable><Pressable onPress={() => removeActivity(item)}><Text style={styles.remove}>Delete</Text></Pressable></View> : null}</View>)}
      <Text style={styles.section}>Planned coordinates</Text><Text style={styles.meta}>Enter latitude and longitude for the planned place.</Text><TextInput accessibilityLabel="Planned latitude" editable={!readOnly} placeholder="Latitude" keyboardType="numbers-and-punctuation" value={latitude} onChangeText={setLatitude} style={styles.input} /><TextInput accessibilityLabel="Planned longitude" editable={!readOnly} placeholder="Longitude" keyboardType="numbers-and-punctuation" value={longitude} onChangeText={setLongitude} style={styles.input} />
      <Text style={styles.section}>Planned leg to next place</Text><TextInput accessibilityLabel="Planned leg distance in kilometers" editable={!readOnly} placeholder="Distance (km)" keyboardType="decimal-pad" value={plannedKm} onChangeText={setPlannedKm} style={styles.input} /><TextInput accessibilityLabel="Planned leg duration in minutes" editable={!readOnly} placeholder="Duration (minutes)" keyboardType="decimal-pad" value={plannedMinutes} onChangeText={setPlannedMinutes} style={styles.input} />{!readOnly && placeDirty ? <Action label="Save place" onPress={() => void savePlaceFields()} /> : null}
      <View style={styles.sectionHead}><Text style={styles.section}>Costs</Text>{!readOnly ? <Pressable onPress={() => openExpenseEditor(null)}><Text style={styles.link}>＋ Add cost</Text></Pressable> : null}</View>
      {expenseEdit !== undefined ? <ExpenseFields key={expenseEdit?.id ?? 'new-cost'} initial={expenseEdit} error={error} onDraftChange={setExpenseDraft} onCancel={() => { setExpenseEdit(undefined); setExpenseDraft(null); }} onSave={(value) => void submitExpense(value)} /> : null}
      {expenseRows.map((expense) => <View key={expense.id} style={styles.card}><View style={styles.expenseHead}><Text style={styles.cardTitle}>{CATEGORY_NAMES[expense.category]}</Text><Text style={styles.amount}>{formatMinorAmount(expense.amountMinor, expense.currencyCode)} {expense.currencyCode}</Text></View><Text style={styles.meta}>{expense.spentOn}{expense.notes ? ` · ${expense.notes}` : ''}</Text>{expense.receiptMediaId ? (() => { const receipt = mediaRows.find((asset) => asset.id === expense.receiptMediaId); return receipt ? <Pressable onPress={() => setPreview(receipt)} style={styles.receiptThumb}>{receipt.mimeType?.startsWith('image/') && receipt.availability === "available" ? <Image source={{ uri: mediaUri(receipt) }} style={styles.thumbnail} resizeMode="cover" /> : <Text style={styles.fileIcon}>▤</Text>}<Text style={styles.meta}>Receipt · tap to preview</Text></Pressable> : <Text style={styles.meta}>Receipt attached</Text>; })() : null}{!readOnly ? <View style={styles.actions}><Pressable onPress={() => openExpenseEditor(expense)}><Text style={styles.link}>Edit</Text></Pressable><Pressable accessibilityRole="button" accessibilityLabel={expense.receiptMediaId ? 'Retake receipt' : 'Capture receipt'} onPress={() => void attachReceipt(expense)}><Text style={styles.link}>📷 {expense.receiptMediaId ? 'Retake receipt' : 'Capture receipt'}</Text></Pressable><Pressable onPress={() => removeExpense(expense)}><Text style={styles.remove}>Delete</Text></Pressable></View> : null}</View>)}
      <View style={styles.sectionHead}><Text style={styles.section}>Photos ({mediaRows.filter((a) => a.mediaType === 'photo' && !a.expenseId).length})</Text>{!readOnly ? <Pressable disabled={busy} onPress={() => void addPhotos()}><Text style={styles.link}>{busy ? "Working..." : "+ Add media"}</Text></Pressable> : null}</View>
      <View style={styles.mediaGrid}>{mediaRows.filter((a) => a.mediaType === "photo" && !a.expenseId).map((asset) => <View key={asset.id} style={styles.mediaTile}><Pressable accessibilityRole="button" onPress={() => setPreview(asset)}>{asset.availability === "available" ? <Image source={{ uri: mediaUri(asset) }} style={styles.thumbnail} resizeMode="cover" /> : <Text style={styles.fileIcon}>▧</Text>}</Pressable><Text numberOfLines={1} style={styles.meta}>{asset.fileName}</Text>{!readOnly ? <Pressable onPress={() => removeMedia(asset)}><Text style={styles.remove}>Remove</Text></Pressable> : null}</View>)}</View>
      <Text style={styles.section}>Videos ({mediaRows.filter((a) => a.mediaType === "video").length})</Text><View style={styles.mediaGrid}>{mediaRows.filter((a) => a.mediaType === "video").map((asset) => <View key={asset.id} style={styles.mediaTile}><Pressable accessibilityRole="button" onPress={() => setPreview(asset)}><Text style={styles.fileIcon}>▶</Text></Pressable><Text numberOfLines={1} style={styles.meta}>{asset.fileName}</Text>{!readOnly ? <Pressable onPress={() => removeMedia(asset)}><Text style={styles.remove}>Remove</Text></Pressable> : null}</View>)}</View>
      {busy ? <ActivityIndicator color={COLORS.terracotta} style={{ marginTop: 16 }} /> : null}
    </ScrollView>
    <Modal visible={preview !== null} transparent animationType="fade" onRequestClose={() => setPreview(null)}><Pressable style={styles.previewBackdrop} onPress={() => setPreview(null)}>{preview && (preview.mediaType === "photo" || preview.mimeType?.startsWith('image/')) && preview.availability === "available" ? <Image source={{ uri: mediaUri(preview) }} style={styles.fullPreview} resizeMode="contain" /> : <View style={styles.previewCard}><Text style={styles.cardTitle}>{preview?.fileName}</Text><Text style={styles.meta}>{preview?.mimeType ?? "Preview unavailable"}</Text>{preview?.sourceUri ? <Pressable onPress={() => void Linking.openURL(preview.sourceUri!)}><Text style={styles.link}>Open file</Text></Pressable> : null}</View>}</Pressable></Modal>
  </View>;
}

function currentTime() { return localClockTime(); }

function mediaUri(asset: MediaAsset) { return asset.sourceUri ?? (asset.managedRelativePath ? appManagedFile(asset.managedRelativePath).uri : ""); }

function Action({ label, onPress }: { label: string; onPress: () => void }) { return <Pressable accessibilityRole="button" onPress={onPress} style={styles.button}><Text style={styles.buttonText}>{label}</Text></Pressable>; }

function ExpenseFields({ initial, error, onDraftChange, onCancel, onSave }: { initial: Expense | null; error: string; onDraftChange: (draft: ExpenseDraft) => void; onCancel: () => void; onSave: (value: ExpenseDraft) => void }) {
  const [category, setCategory] = useState<string>(initial?.category ?? 'fuel');
  const [amount, setAmount] = useState(initial ? (initial.amountMinor / (10 ** currencyExponent(initial.currencyCode))).toFixed(currencyExponent(initial.currencyCode)) : '');
  const [currencyCode, setCurrencyCode] = useState(initial?.currencyCode ?? 'INR');
  const [spentOn, setSpentOn] = useState(initial?.spentOn ?? localCalendarDate());
  const [spentTime, setSpentTime] = useState(initial?.spentTime ?? currentTime());
  const [notes, setNotes] = useState(initial?.notes ?? '');
  useEffect(() => { onDraftChange({ category, amount, currencyCode, spentOn, spentTime, notes }); }, [amount, category, currencyCode, notes, onDraftChange, spentOn, spentTime]);
  return <View style={styles.card}><Text style={styles.cardTitle}>{initial ? 'Edit cost' : 'Add cost'}</Text><View style={styles.chips}>{EXPENSE_CATEGORIES.map((item) => <Pressable key={item} onPress={() => setCategory(item)} style={[styles.chip, category === item && styles.chipSelected]}><Text style={styles.chipText}>{CATEGORY_NAMES[item]}</Text></Pressable>)}</View><TextInput accessibilityLabel="Cost amount" placeholder="Amount" keyboardType="decimal-pad" value={amount} onChangeText={setAmount} style={styles.input} /><TextInput accessibilityLabel="Currency code" placeholder="Currency code" autoCapitalize="characters" value={currencyCode} onChangeText={setCurrencyCode} style={styles.input} /><CalendarDateField label="cost date" value={spentOn} onChange={setSpentOn} timeValue={spentTime} onTimeChange={setSpentTime} /><TextInput accessibilityLabel="Cost notes" placeholder="Notes" value={notes} onChangeText={setNotes} style={styles.input} />{error ? <Text style={styles.error}>{error}</Text> : null}<View style={styles.actions}><Pressable onPress={onCancel}><Text style={styles.remove}>Cancel</Text></Pressable><Pressable onPress={() => onSave({ category, amount, currencyCode, spentOn, spentTime, notes })}><Text style={styles.link}>Save cost</Text></Pressable></View></View>;
}

const styles = StyleSheet.create({
  root: { backgroundColor: COLORS.canvas, flex: 1 }, top: { backgroundColor: COLORS.white, borderBottomColor: COLORS.line, borderBottomWidth: 1, paddingHorizontal: 20, paddingTop: 10, paddingBottom: 14 }, content: { padding: 18, paddingBottom: 45 }, back: { color: COLORS.terracotta, fontSize: 14, fontWeight: '800', paddingBottom: 12 }, eyebrow: { color: COLORS.terracotta, fontSize: 9, fontWeight: '800', letterSpacing: 1.1 }, title: { color: COLORS.ink, fontSize: 25, fontWeight: '800', marginTop: 4 }, nameEdit: { alignItems: 'center', flexDirection: 'row', gap: 12, marginTop: 3 }, nameInput: { borderBottomColor: COLORS.line, borderBottomWidth: 1, color: COLORS.ink, flex: 1, fontSize: 24, fontWeight: '800', paddingVertical: 4 }, status: { color: COLORS.muted, fontSize: 10, fontWeight: '800', marginTop: 6 }, ongoing: { color: COLORS.terracotta }, completed: { color: '#39845A' }, meta: { color: COLORS.secondary, fontSize: 11, lineHeight: 17, marginTop: 5 }, actions: { alignItems: 'center', flexDirection: 'row', flexWrap: 'wrap', gap: 14, marginTop: 10 }, button: { alignSelf: 'flex-start', backgroundColor: COLORS.terracotta, borderRadius: 9, marginTop: 9, paddingHorizontal: 14, paddingVertical: 10 }, buttonText: { color: COLORS.white, fontSize: 12, fontWeight: '800' }, contentTitle: { color: COLORS.ink }, section: { color: COLORS.ink, fontSize: 16, fontWeight: '800', marginTop: 10 }, sectionHead: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between', marginTop: 18 }, notes: { backgroundColor: COLORS.white, borderColor: COLORS.line, borderRadius: 10, borderWidth: 1, color: COLORS.ink, minHeight: 110, marginTop: 9, padding: 12 }, link: { color: COLORS.terracotta, fontSize: 12, fontWeight: '800' }, remove: { color: COLORS.danger, fontSize: 12, fontWeight: '700' }, card: { backgroundColor: COLORS.white, borderColor: COLORS.line, borderRadius: 12, borderWidth: 1, marginTop: 10, padding: 13 }, cardTitle: { color: COLORS.ink, fontSize: 13, fontWeight: '800' }, amount: { color: COLORS.ink, fontSize: 13, fontWeight: '800' }, expenseHead: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between' }, input: { backgroundColor: COLORS.white, borderColor: COLORS.line, borderRadius: 9, borderWidth: 1, color: COLORS.ink, marginTop: 9, paddingHorizontal: 11, paddingVertical: 10 }, chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 9 }, chip: { borderColor: COLORS.line, borderRadius: 7, borderWidth: 1, paddingHorizontal: 8, paddingVertical: 6 }, chipSelected: { backgroundColor: COLORS.softTerracotta, borderColor: COLORS.terracotta }, chipText: { color: COLORS.secondary, fontSize: 10, fontWeight: '700' }, photo: { backgroundColor: COLORS.canvas, borderRadius: 8, height: 190, marginBottom: 10, width: '100%' }, mediaGrid: { flexDirection: "row", flexWrap: "wrap", gap: 10 }, mediaTile: { backgroundColor: COLORS.white, borderRadius: 10, marginTop: 8, padding: 7, width: 108 }, thumbnail: { backgroundColor: COLORS.canvas, borderRadius: 8, height: 88, width: 94 }, fileIcon: { color: COLORS.terracotta, fontSize: 34, height: 88, paddingTop: 22, textAlign: "center", width: 94 }, receiptThumb: { alignItems: "center", flexDirection: "row", gap: 10, marginTop: 8 }, previewBackdrop: { alignItems: "center", backgroundColor: "#000000EE", flex: 1, justifyContent: "center", padding: 20 }, fullPreview: { height: "90%", width: "100%" }, previewCard: { backgroundColor: COLORS.white, borderRadius: 14, padding: 20, width: "90%" }, notice: { color: '#39845A', fontSize: 12, marginBottom: 8 }, error: { color: COLORS.danger, fontSize: 12, lineHeight: 17, marginTop: 8 },
});






