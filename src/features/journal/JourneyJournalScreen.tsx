import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { deleteJournalEntry, saveJournalEntry } from '../../application/journal';
import type { JournalEntry } from '../../domain/journal';
import { localCalendarDate, localClockTime } from '../../domain/dates';
import type { JourneySummary } from '../../domain/journey';
import type { JourneyDay } from '../../domain/itinerary';
import type { JournalRepository } from '../../infrastructure/sqlite/SQLiteJournalRepository';
import type { ItineraryRepository } from '../../infrastructure/sqlite/SQLiteItineraryRepository';
import { COLORS } from '../journeys/journeyStyles';
import { CalendarDateField } from '../shared/CalendarDateField';

interface Props { journey: JourneySummary; repository: JournalRepository; itinerary: ItineraryRepository; onBack: () => void }

export function JourneyJournalScreen({ journey, repository, itinerary, onBack }: Props) {
  const [entries, setEntries] = useState<JournalEntry[]>([]);
  const [days, setDays] = useState<JourneyDay[]>([]);
  const [placeNotes, setPlaceNotes] = useState<{ day: JourneyDay; place: string; notes: string }[]>([]);
  const [editing, setEditing] = useState<JournalEntry | null | undefined>(undefined);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [retry, setRetry] = useState(0);
  const readOnly = true;

  const load = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const [loadedEntries, loadedDays] = await Promise.all([repository.listEntries(journey.id), itinerary.listDays(journey.id)]);
      const stopNotes = await Promise.all(loadedDays.map(async (day) => (await itinerary.listStops(day.id)).filter((stop) => stop.notes?.trim()).map((stop) => ({ day, place: stop.placeName, notes: stop.notes! }))));
      setEntries(loadedEntries); setDays(loadedDays); setPlaceNotes(stopNotes.flat());
    } catch { setError('The journal could not be loaded. Your saved writing is unchanged.'); }
    finally { setLoading(false); }
  }, [itinerary, journey.id, repository]);
  useEffect(() => { void load(); }, [load, retry]);

  const submit = async (input: { entryDate: string; entryTime: string; title: string; body: string; journeyDayId: string }) => {
    setError('');
    const result = await saveJournalEntry(repository, journey.id, journey.lifecycle, { ...input, journeyDayId: input.journeyDayId || undefined }, editing ?? undefined);
    if (!result.ok) { setError(result.message ?? 'Check the journal entry and try again.'); return; }
    setEditing(undefined); await load();
  };

  const remove = (entry: JournalEntry) => Alert.alert('Delete this journal entry?', entry.title ?? 'This written memory will be removed.', [
    { text: 'Cancel', style: 'cancel' },
    { text: 'Delete', style: 'destructive', onPress: () => { void deleteJournalEntry(repository, journey.id, journey.lifecycle, entry.id).then(async (result) => { if (!result.ok) setError(result.message ?? 'The entry could not be deleted.'); else await load(); }); } },
  ]);

  return <View style={styles.root}><ScrollView contentContainerStyle={styles.content}>
    
    <Text style={styles.eyebrow}>JOURNEY NOTES</Text><Text style={styles.title}>{journey.title}</Text><Text style={styles.subtitle}>Notes and journal entries collected across this journey.</Text>
    {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
    <Text style={styles.emptyTitle}>Place notes ({placeNotes.length})</Text>{placeNotes.map((item, index) => <View key={`${item.day.id}-${index}`} style={styles.entry}><Text style={styles.entryDate}>Day {item.day.dayNumber} · {item.day.travelDate} · {item.place}</Text><Text style={styles.entryBody}>{item.notes}</Text></View>)}
    {loading ? <View style={styles.state}><ActivityIndicator color={COLORS.terracotta} /><Text style={styles.body}>Loading your entries…</Text></View> : entries.length === 0 ? <View style={styles.empty}><Text style={styles.emptyTitle}>No journal entries yet</Text><Text style={styles.body}>Add a note to remember a moment from this journey.</Text></View> : entries.map((entry) => {
      const day = days.find((item) => item.id === entry.journeyDayId);
      return <View key={entry.id} style={styles.entry}>
        <View style={styles.entryHead}><View style={{ flex: 1 }}><Text style={styles.entryDate}>{entry.entryDate}{entry.entryTime ? ` · ${entry.entryTime}` : ""}{day ? ` · Day ${day.dayNumber}` : ''}</Text>{entry.title ? <Text style={styles.entryTitle}>{entry.title}</Text> : null}</View>
          {!readOnly ? <View style={styles.actions}><Pressable accessibilityRole="button" onPress={() => { setError(''); setEditing(entry); }}><Text style={styles.link}>Edit</Text></Pressable><Pressable accessibilityRole="button" onPress={() => remove(entry)}><Text style={styles.delete}>Delete</Text></Pressable></View> : null}
        </View>
        <Text style={styles.entryBody}>{entry.body}</Text>
      </View>;
    })}
    {!readOnly ? <Pressable accessibilityRole="button" onPress={() => { setError(''); setEditing(null); }} style={styles.add}><Text style={styles.addText}>＋  Add journal entry</Text></Pressable> : null}
    <Text style={styles.footer}>SAVED ON THIS DEVICE · AVAILABLE OFFLINE</Text>
  </ScrollView>
  <Modal animationType="slide" onRequestClose={() => setEditing(undefined)} transparent visible={editing !== undefined}>
    <SafeAreaView style={styles.modal}><Pressable accessibilityLabel="Close journal form" onPress={() => { setEditing(undefined); setError(''); }} style={styles.backdrop} /><View style={styles.sheet}><ScrollView keyboardShouldPersistTaps="handled"><EntryFields key={editing?.id ?? 'new'} days={days} initial={editing ?? null} error={error} onCancel={() => { setEditing(undefined); setError(''); }} onSubmit={(values) => void submit(values)} /></ScrollView></View></SafeAreaView>
  </Modal></View>;
}

function EntryFields({ days, initial, error, onCancel, onSubmit }: { days: JourneyDay[]; initial: JournalEntry | null; error: string; onCancel: () => void; onSubmit: (values: { entryDate: string; entryTime: string; title: string; body: string; journeyDayId: string }) => void }) {
  const [entryDate, setEntryDate] = useState(initial?.entryDate ?? localCalendarDate());
  const [entryTime, setEntryTime] = useState(initial?.entryTime ?? localClockTime());
  const [title, setTitle] = useState(initial?.title ?? '');
  const [body, setBody] = useState(initial?.body ?? '');
  const [journeyDayId, setJourneyDayId] = useState(initial?.journeyDayId ?? '');
  return <><Text style={styles.formTitle}>{initial ? 'Edit journal entry' : 'Add journal entry'}</Text><View style={styles.field}><Text style={styles.label}>Date</Text><CalendarDateField label="journal date" value={entryDate} onChange={setEntryDate} timeValue={entryTime} onTimeChange={setEntryTime} /></View><Field label="Title (optional)" value={title} onChangeText={setTitle} /><Text style={styles.label}>Travel day (optional)</Text><View style={styles.dayChoices}><Pressable onPress={() => setJourneyDayId('')} style={[styles.dayChoice, !journeyDayId && styles.daySelected]}><Text style={styles.dayChoiceText}>No day</Text></Pressable>{days.map((day) => <Pressable key={day.id} onPress={() => setJourneyDayId(day.id)} style={[styles.dayChoice, journeyDayId === day.id && styles.daySelected]}><Text style={styles.dayChoiceText}>Day {day.dayNumber}</Text></Pressable>)}</View><Field label="Your memory" value={body} onChangeText={setBody} multiline /><Text style={styles.help}>Up to 20,000 characters</Text>{error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}<View style={styles.formActions}><Pressable onPress={onCancel} style={styles.cancel}><Text style={styles.cancelText}>Cancel</Text></Pressable><Pressable onPress={() => onSubmit({ entryDate, entryTime, title, body, journeyDayId })} style={styles.save}><Text style={styles.saveText}>Save entry</Text></Pressable></View></>;
}

function Field(props: { label: string; value: string; onChangeText: (value: string) => void; multiline?: boolean }) { return <View style={styles.field}><Text style={styles.label}>{props.label}</Text><TextInput accessibilityLabel={props.label} multiline={props.multiline} onChangeText={props.onChangeText} style={[styles.input, props.multiline && styles.multiline]} textAlignVertical={props.multiline ? 'top' : 'center'} value={props.value} /></View>; }

const styles = StyleSheet.create({
  root: { backgroundColor: COLORS.canvas, flex: 1 }, content: { padding: 22, paddingBottom: 40 }, back: { color: COLORS.terracotta, fontSize: 14, fontWeight: '700', marginBottom: 23 }, eyebrow: { color: COLORS.terracotta, fontSize: 10, fontWeight: '800', letterSpacing: 1.4 }, title: { color: COLORS.ink, fontSize: 29, fontWeight: '800', marginTop: 5 }, subtitle: { color: COLORS.secondary, fontSize: 13, lineHeight: 19, marginTop: 6, marginBottom: 20 }, entry: { backgroundColor: COLORS.white, borderColor: COLORS.line, borderRadius: 15, borderWidth: 1, marginBottom: 12, padding: 15 }, entryHead: { alignItems: 'flex-start', flexDirection: 'row' }, entryDate: { color: COLORS.terracotta, fontSize: 11, fontWeight: '800' }, entryTitle: { color: COLORS.ink, fontSize: 16, fontWeight: '800', marginTop: 5 }, entryBody: { color: COLORS.ink, fontSize: 14, lineHeight: 22, marginTop: 12 }, actions: { alignItems: 'center', flexDirection: 'row', gap: 12 }, link: { color: COLORS.terracotta, fontSize: 12, fontWeight: '800' }, delete: { color: COLORS.danger, fontSize: 12, fontWeight: '700' }, body: { color: COLORS.secondary, fontSize: 13, lineHeight: 19, marginTop: 5 }, empty: { alignItems: 'center', backgroundColor: COLORS.white, borderRadius: 14, padding: 24 }, emptyTitle: { color: COLORS.ink, fontSize: 17, fontWeight: '800' }, add: { alignItems: 'center', backgroundColor: COLORS.terracotta, borderRadius: 12, marginTop: 4, padding: 15 }, addText: { color: COLORS.white, fontSize: 14, fontWeight: '800' }, error: { backgroundColor: COLORS.softDanger, borderRadius: 9, color: COLORS.danger, fontSize: 12, lineHeight: 18, marginVertical: 10, padding: 11 }, state: { alignItems: 'center', backgroundColor: COLORS.white, borderRadius: 14, padding: 22 }, footer: { color: COLORS.muted, fontSize: 9, fontWeight: '700', letterSpacing: 1.1, marginTop: 32, textAlign: 'center' }, modal: { flex: 1, justifyContent: 'flex-end' }, backdrop: { ...StyleSheet.absoluteFill, backgroundColor: '#00000066' }, sheet: { backgroundColor: COLORS.canvas, borderTopLeftRadius: 22, borderTopRightRadius: 22, maxHeight: '92%', padding: 22, paddingBottom: 30 }, formTitle: { color: COLORS.ink, fontSize: 20, fontWeight: '800', marginBottom: 15 }, field: { marginBottom: 12 }, label: { color: COLORS.secondary, fontSize: 12, fontWeight: '700', marginBottom: 6 }, input: { backgroundColor: COLORS.white, borderColor: COLORS.line, borderRadius: 10, borderWidth: 1, color: COLORS.ink, minHeight: 45, paddingHorizontal: 12, paddingVertical: 10 }, multiline: { minHeight: 160, paddingTop: 12 }, help: { color: COLORS.muted, fontSize: 10, marginTop: -6, marginBottom: 8 }, dayChoices: { flexDirection: 'row', flexWrap: 'wrap', gap: 7, marginBottom: 14 }, dayChoice: { backgroundColor: COLORS.white, borderColor: COLORS.line, borderRadius: 8, borderWidth: 1, paddingHorizontal: 10, paddingVertical: 7 }, daySelected: { backgroundColor: COLORS.softTerracotta, borderColor: COLORS.terracotta }, dayChoiceText: { color: COLORS.ink, fontSize: 11, fontWeight: '700' }, formActions: { flexDirection: 'row', gap: 9, marginTop: 8 }, cancel: { alignItems: 'center', borderColor: COLORS.line, borderRadius: 10, borderWidth: 1, flex: 1, padding: 13 }, cancelText: { color: COLORS.secondary, fontWeight: '700' }, save: { alignItems: 'center', backgroundColor: COLORS.terracotta, borderRadius: 10, flex: 1, padding: 13 }, saveText: { color: COLORS.white, fontWeight: '800' },
});




