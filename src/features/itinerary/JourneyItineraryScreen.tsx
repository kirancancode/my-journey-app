import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import type { JourneySummary } from '../../domain/journey';
import { localCalendarDate } from '../../domain/dates';
import { ITINERARY_ITEM_KINDS, type ItineraryItem, type ItineraryItemKind, type JourneyDay } from '../../domain/itinerary';
import { deleteItineraryItem, deleteJourneyDay, saveItineraryItem, saveJourneyDay } from '../../application/itinerary';
import type { ItineraryRepository } from '../../infrastructure/sqlite/SQLiteItineraryRepository';
import type { TrackingRepository } from '../../infrastructure/sqlite/SQLiteTrackingRepository';
import { calculateTrackDistance } from '../../domain/tracking';
import { COLORS } from '../journeys/journeyStyles';

interface Props {
  journey: JourneySummary;
  repository: ItineraryRepository;
  trackingRepository: TrackingRepository;
  onBack: () => void;
}

const KIND_LABELS: Record<ItineraryItemKind, string> = {
  stop: 'Stop', activity: 'Activity', accommodation: 'Accommodation', sightseeing: 'Sightseeing',
};

export function JourneyItineraryScreen({ journey, repository, trackingRepository, onBack }: Props) {
  const [days, setDays] = useState<JourneyDay[]>([]);
  const [itemsByDay, setItemsByDay] = useState<Record<string, ItineraryItem[]>>({});
  const [trackedKilometersByDay, setTrackedKilometersByDay] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [retry, setRetry] = useState(0);
  const [form, setForm] = useState<{ kind: 'day' | 'item'; day?: JourneyDay; item?: ItineraryItem; dayId?: string } | null>(null);
  const [notice, setNotice] = useState('');
  const [formError, setFormError] = useState('');
  const readOnly = journey.lifecycle === 'archived';

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError(false);
    try {
      const [loadedDays, sessions] = await Promise.all([repository.listDays(journey.id), trackingRepository.listSessions(journey.id)]);
      const loadedEntries = await Promise.all(loadedDays.map(async (day) => [day.id, await repository.listItems(day.id)] as const));
      const tracked: Record<string, number> = {};
      for (const session of sessions) {
        if (session.journeyDayId && session.points.length >= 2) tracked[session.journeyDayId] = (tracked[session.journeyDayId] ?? 0) + calculateTrackDistance(session.points) / 1000;
      }
      setDays(loadedDays);
      setItemsByDay(Object.fromEntries(loadedEntries));
      setTrackedKilometersByDay(tracked);
    } catch {
      setLoadError(true);
    } finally {
      setLoading(false);
    }
  }, [journey.id, repository, trackingRepository]);

  useEffect(() => { void load(); }, [load, retry]);

  const saveDay = async (input: { dayNumber: string; travelDate: string; startDestination: string; endDestination: string; plannedKilometers: string; actualKilometers: string }) => {
    setFormError('');
    const result = await saveJourneyDay(repository, journey.id, journey.lifecycle, input, form?.day);
    if (result.ok) { setForm(null); setFormError(''); setNotice(''); void load(); return; }
    setFormError(result.kind === 'validation' ? Object.values(result.errors)[0] ?? 'Check the day details.' : result.kind === 'conflict' ? 'That day number or date is already used in this journey.' : result.kind === 'read-only' ? 'Archived journeys are read-only.' : 'The day could not be saved. Your entries are still here; try again.');
  };

  const saveItem = async (dayId: string, input: { kind: string; title: string; details: string; placeName: string; plannedStartTime: string; plannedEndTime: string }) => {
    setFormError('');
    const result = await saveItineraryItem(repository, journey.lifecycle, dayId, input, form?.item);
    if (result.ok) { setForm(null); setFormError(''); setNotice(''); void load(); return; }
    setFormError(result.kind === 'validation' ? Object.values(result.errors)[0] ?? 'Check the item details.' : result.kind === 'read-only' ? 'Archived journeys are read-only.' : 'The item could not be saved. Your entries are still here; try again.');
  };

  const removeDay = (day: JourneyDay) => Alert.alert('Delete this travel day?', 'Its itinerary items will also be deleted. This cannot be undone.', [
    { text: 'Cancel', style: 'cancel' },
    { text: 'Delete day', style: 'destructive', onPress: () => { void deleteJourneyDay(repository, journey.id, journey.lifecycle, day.id).then((result) => { if (result.ok) void load(); else setNotice('The day could not be deleted. Please try again.'); }); } },
  ]);

  const removeItem = (dayId: string, item: ItineraryItem) => Alert.alert('Delete this itinerary item?', item.title, [
    { text: 'Cancel', style: 'cancel' },
    { text: 'Delete item', style: 'destructive', onPress: () => { void deleteItineraryItem(repository, journey.lifecycle, dayId, item.id).then((result) => { if (result.ok) void load(); else setNotice('The item could not be deleted. Please try again.'); }); } },
  ]);

  return (
    <View style={styles.root}>
      <ScrollView contentContainerStyle={styles.content}>
        <Pressable accessibilityRole="button" onPress={onBack}><Text style={styles.back}>‹  Journeys</Text></Pressable>
        <Text style={styles.eyebrow}>DAY BY DAY</Text>
        <Text style={styles.title}>{journey.title}</Text>
        <Text style={styles.subtitle}>{readOnly ? 'Archived · view only' : 'Your days, stops, and plans'}</Text>
        {notice ? <Text accessibilityRole="alert" style={styles.notice}>{notice}</Text> : null}
        {loading ? <View style={styles.state}><ActivityIndicator color={COLORS.terracotta} /><Text style={styles.body}>Loading itinerary…</Text></View> : loadError ? (
          <View style={styles.state}><Text style={styles.body}>The itinerary could not be loaded.</Text><Pressable onPress={() => setRetry((value) => value + 1)}><Text style={styles.action}>Try again</Text></Pressable></View>
        ) : days.length === 0 ? (
          <View style={styles.empty}><Text style={styles.sectionTitle}>No travel days yet</Text><Text style={styles.body}>Add a day to start building this itinerary.</Text></View>
        ) : days.map((day) => (
          <View key={day.id} style={styles.dayCard}>
            <View style={styles.dayHead}>
              <View style={{ flex: 1 }}><Text style={styles.dayTitle}>Day {day.dayNumber} · {day.travelDate}</Text><Text style={styles.body}>{[day.startDestination, day.endDestination].filter(Boolean).join(' → ') || 'Destinations not set'}</Text></View>
              {!readOnly ? <View style={styles.inline}><Pressable accessibilityRole="button" onPress={() => setForm({ kind: 'day', day })}><Text style={styles.smallAction}>Edit</Text></Pressable><Pressable accessibilityRole="button" onPress={() => removeDay(day)}><Text style={styles.delete}>Delete</Text></Pressable></View> : null}
            </View>
            <Text style={styles.distance}>Planned {day.plannedKilometers ?? '—'} km   ·   Actual {day.actualKilometers ?? '—'} km</Text>
            {trackedKilometersByDay[day.id] !== undefined ? <Text style={styles.distance}>GPS recorded {trackedKilometersByDay[day.id]!.toFixed(1)} km</Text> : null}
            {(itemsByDay[day.id] ?? []).map((item) => (
              <View key={item.id} style={styles.itemRow}>
                <View style={styles.itemDot} /><View style={{ flex: 1 }}>
                  <Text style={styles.itemKind}>{KIND_LABELS[item.kind].toUpperCase()}{item.plannedStartTime ? ` · ${item.plannedStartTime}${item.plannedEndTime ? `–${item.plannedEndTime}` : ''}` : ''}</Text>
                  <Text style={styles.itemTitle}>{item.title}</Text>
                  {item.placeName ? <Text style={styles.body}>{item.placeName}</Text> : null}
                  {item.details ? <Text style={styles.body}>{item.details}</Text> : null}
                </View>
                {!readOnly ? <View style={styles.inline}><Pressable accessibilityRole="button" onPress={() => setForm({ kind: 'item', item, dayId: day.id })}><Text style={styles.smallAction}>Edit</Text></Pressable><Pressable accessibilityRole="button" onPress={() => removeItem(day.id, item)}><Text style={styles.delete}>Delete</Text></Pressable></View> : null}
              </View>
            ))}
            {!readOnly ? <Pressable accessibilityRole="button" onPress={() => setForm({ kind: 'item', dayId: day.id })} style={styles.addItem}><Text style={styles.smallAction}>＋ Add stop or activity</Text></Pressable> : null}
          </View>
        ))}
        {!readOnly ? <Pressable accessibilityRole="button" onPress={() => setForm({ kind: 'day' })} style={styles.addDay}><Text style={styles.addDayText}>＋  Add travel day</Text></Pressable> : null}
      </ScrollView>
      <Modal animationType="slide" onRequestClose={() => setForm(null)} transparent visible={form !== null}>
        <View style={styles.modalRoot}><Pressable accessibilityLabel="Close form" onPress={() => setForm(null)} style={styles.backdrop} /><View style={styles.sheet}>
          <ScrollView keyboardShouldPersistTaps="handled"><Text style={styles.formTitle}>{form?.kind === 'day' ? form.day ? 'Edit travel day' : 'Add travel day' : form?.item ? 'Edit itinerary item' : 'Add itinerary item'}</Text>{formError ? <Text accessibilityRole="alert" style={styles.formError}>{formError}</Text> : null}
            {form?.kind === 'day' ? <DayFields key={form.day?.id ?? 'new-day'} initial={form.day} onSave={(v) => void saveDay(v)} onCancel={() => setForm(null)} /> : form?.kind === 'item' && form.dayId ? <ItemFields key={form.item?.id ?? 'new-item'} initial={form.item} onSave={(v) => void saveItem(form.dayId!, v)} onCancel={() => setForm(null)} /> : null}
          </ScrollView>
        </View></View>
      </Modal>
    </View>
  );
}

function DayFields({ initial, onSave, onCancel }: { initial?: JourneyDay; onSave: (value: { dayNumber: string; travelDate: string; startDestination: string; endDestination: string; plannedKilometers: string; actualKilometers: string }) => void; onCancel: () => void }) {
  const [dayNumber, setDayNumber] = useState(String(initial?.dayNumber ?? '1'));
  const [travelDate, setTravelDate] = useState(initial?.travelDate ?? localCalendarDate());
  const [startDestination, setStartDestination] = useState(initial?.startDestination ?? '');
  const [endDestination, setEndDestination] = useState(initial?.endDestination ?? '');
  const [plannedKilometers, setPlannedKilometers] = useState(initial?.plannedKilometers?.toString() ?? '');
  const [actualKilometers, setActualKilometers] = useState(initial?.actualKilometers?.toString() ?? '');
  return <><Field label="Day number" value={dayNumber} onChangeText={setDayNumber} keyboardType="numeric" /><Field label="Date (YYYY-MM-DD)" value={travelDate} onChangeText={setTravelDate} /><Field label="Starting destination" value={startDestination} onChangeText={setStartDestination} /><Field label="Ending destination" value={endDestination} onChangeText={setEndDestination} /><Field label="Planned kilometers" value={plannedKilometers} onChangeText={setPlannedKilometers} keyboardType="decimal-pad" /><Field label="Actual kilometers" value={actualKilometers} onChangeText={setActualKilometers} keyboardType="decimal-pad" /><FormActions onCancel={onCancel} onSave={() => onSave({ dayNumber, travelDate, startDestination, endDestination, plannedKilometers, actualKilometers })} /></>;
}

function ItemFields({ initial, onSave, onCancel }: { initial?: ItineraryItem; onSave: (value: { kind: string; title: string; details: string; placeName: string; plannedStartTime: string; plannedEndTime: string }) => void; onCancel: () => void }) {
  const [kind, setKind] = useState<string>(initial?.kind ?? 'stop');
  const [title, setTitle] = useState(initial?.title ?? '');
  const [details, setDetails] = useState(initial?.details ?? '');
  const [placeName, setPlaceName] = useState(initial?.placeName ?? '');
  const [plannedStartTime, setPlannedStartTime] = useState(initial?.plannedStartTime ?? '');
  const [plannedEndTime, setPlannedEndTime] = useState(initial?.plannedEndTime ?? '');
  return <><Text style={styles.label}>Type</Text><View style={styles.kindWrap}>{ITINERARY_ITEM_KINDS.map((value) => <Pressable key={value} onPress={() => setKind(value)} style={[styles.kindChoice, kind === value && styles.kindSelected]}><Text style={[styles.kindText, kind === value && styles.kindTextSelected]}>{KIND_LABELS[value]}</Text></Pressable>)}</View><Field label="Title" value={title} onChangeText={setTitle} /><Field label="Place" value={placeName} onChangeText={setPlaceName} /><Field label="Details" value={details} onChangeText={setDetails} multiline /><Field label="Start time (HH:MM)" value={plannedStartTime} onChangeText={setPlannedStartTime} /><Field label="End time (HH:MM)" value={plannedEndTime} onChangeText={setPlannedEndTime} /><FormActions onCancel={onCancel} onSave={() => onSave({ kind, title, details, placeName, plannedStartTime, plannedEndTime })} /> </>;
}

function Field(props: { label: string; value: string; onChangeText: (value: string) => void; keyboardType?: 'numeric' | 'decimal-pad'; multiline?: boolean }) {
  return <View style={styles.field}><Text style={styles.label}>{props.label}</Text><TextInput accessibilityLabel={props.label} keyboardType={props.keyboardType} multiline={props.multiline} onChangeText={props.onChangeText} style={[styles.input, props.multiline && styles.multiline]} value={props.value} /></View>;
}

function FormActions({ onSave, onCancel }: { onSave: () => void; onCancel: () => void }) {
  return <View style={styles.formActions}><Pressable accessibilityRole="button" onPress={onCancel} style={styles.cancelButton}><Text style={styles.cancelText}>Cancel</Text></Pressable><Pressable accessibilityRole="button" onPress={onSave} style={styles.saveButton}><Text style={styles.saveText}>Save</Text></Pressable></View>;
}

const styles = StyleSheet.create({
  root: { backgroundColor: COLORS.canvas, flex: 1 }, content: { padding: 22, paddingBottom: 40 }, back: { color: COLORS.terracotta, fontSize: 14, fontWeight: '700', marginBottom: 24 }, eyebrow: { color: COLORS.terracotta, fontSize: 10, fontWeight: '800', letterSpacing: 1.5 }, title: { color: COLORS.ink, fontSize: 29, fontWeight: '800', marginTop: 6 }, subtitle: { color: COLORS.secondary, fontSize: 14, marginTop: 5, marginBottom: 22 }, notice: { backgroundColor: COLORS.softDanger, borderRadius: 10, color: COLORS.danger, marginBottom: 12, padding: 12 }, state: { alignItems: 'center', backgroundColor: COLORS.white, borderRadius: 16, padding: 24 }, body: { color: COLORS.secondary, fontSize: 13, lineHeight: 19, marginTop: 5 }, empty: { alignItems: 'center', backgroundColor: COLORS.white, borderRadius: 16, padding: 24 }, sectionTitle: { color: COLORS.ink, fontSize: 17, fontWeight: '800' }, action: { color: COLORS.terracotta, fontWeight: '700', marginTop: 15 }, dayCard: { backgroundColor: COLORS.white, borderColor: COLORS.line, borderRadius: 16, borderWidth: 1, marginBottom: 13, padding: 15 }, dayHead: { alignItems: 'flex-start', flexDirection: 'row' }, dayTitle: { color: COLORS.ink, fontSize: 16, fontWeight: '800' }, inline: { alignItems: 'center', flexDirection: 'row', gap: 12 }, smallAction: { color: COLORS.terracotta, fontSize: 12, fontWeight: '800' }, delete: { color: COLORS.danger, fontSize: 12, fontWeight: '700' }, distance: { borderBottomColor: COLORS.line, borderBottomWidth: 1, color: COLORS.muted, fontSize: 11, marginTop: 10, paddingBottom: 11 }, itemRow: { alignItems: 'flex-start', borderBottomColor: COLORS.line, borderBottomWidth: 1, flexDirection: 'row', gap: 10, paddingVertical: 12 }, itemDot: { backgroundColor: COLORS.terracotta, borderRadius: 4, height: 8, marginTop: 5, width: 8 }, itemKind: { color: COLORS.gold, fontSize: 9, fontWeight: '800', letterSpacing: 0.8 }, itemTitle: { color: COLORS.ink, fontSize: 14, fontWeight: '700', marginTop: 3 }, addItem: { alignItems: 'center', paddingTop: 13 }, addDay: { alignItems: 'center', backgroundColor: COLORS.terracotta, borderRadius: 13, marginTop: 8, paddingVertical: 15 }, addDayText: { color: COLORS.white, fontSize: 14, fontWeight: '800' }, modalRoot: { flex: 1, justifyContent: 'flex-end' }, backdrop: { ...StyleSheet.absoluteFill, backgroundColor: '#00000066' }, sheet: { backgroundColor: COLORS.canvas, borderTopLeftRadius: 22, borderTopRightRadius: 22, maxHeight: '92%', padding: 22, paddingBottom: 30 }, formTitle: { color: COLORS.ink, fontSize: 20, fontWeight: '800', marginBottom: 16 }, formError: { backgroundColor: COLORS.softDanger, borderRadius: 8, color: COLORS.danger, fontSize: 13, marginBottom: 12, padding: 10 }, field: { marginBottom: 12 }, label: { color: COLORS.secondary, fontSize: 12, fontWeight: '700', marginBottom: 6 }, input: { backgroundColor: COLORS.white, borderColor: COLORS.line, borderRadius: 10, borderWidth: 1, color: COLORS.ink, minHeight: 45, paddingHorizontal: 12, paddingVertical: 10 }, multiline: { minHeight: 76, textAlignVertical: 'top' }, formActions: { flexDirection: 'row', gap: 10, marginTop: 8 }, cancelButton: { alignItems: 'center', borderColor: COLORS.line, borderRadius: 11, borderWidth: 1, flex: 1, paddingVertical: 14 }, cancelText: { color: COLORS.secondary, fontWeight: '700' }, saveButton: { alignItems: 'center', backgroundColor: COLORS.terracotta, borderRadius: 11, flex: 1, paddingVertical: 14 }, saveText: { color: COLORS.white, fontWeight: '800' }, kindWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 7, marginBottom: 14 }, kindChoice: { borderColor: COLORS.line, borderRadius: 9, borderWidth: 1, paddingHorizontal: 10, paddingVertical: 8 }, kindSelected: { backgroundColor: COLORS.softTerracotta, borderColor: COLORS.terracotta }, kindText: { color: COLORS.secondary, fontSize: 11, fontWeight: '700' }, kindTextSelected: { color: COLORS.terracotta },
});
