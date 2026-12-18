import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import type { JourneyRepository } from '../../application/journeys';
import type { JourneySummary } from '../../domain/journey';
import { journeyDaysForDisplay, type JourneyDay } from '../../domain/itinerary';
import { createLocalId } from '../../domain/ids';
import { parseSharedPlace } from '../../domain/maps';
import type { ItineraryRepository } from '../../infrastructure/sqlite/SQLiteItineraryRepository';
import { COLORS } from '../journeys/journeyStyles';

export function SharedPlaceScreen({ text, journeys, itinerary, onClose, onSaved }: { text: string; journeys: JourneyRepository; itinerary: ItineraryRepository; onClose: () => void; onSaved: () => void }) {
  const [place, setPlace] = useState<ReturnType<typeof parseSharedPlace>>();
  const [name, setName] = useState('');
  const [rows, setRows] = useState<JourneySummary[]>([]);
  const [days, setDays] = useState<JourneyDay[]>([]);
  const [journeyId, setJourneyId] = useState('');
  const [dayId, setDayId] = useState('');
  const [dayRetry, setDayRetry] = useState(0);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const selectedJourney = rows.find((journey) => journey.id === journeyId);
  const displayedDays = journeyDaysForDisplay(
    days,
    selectedJourney?.plannedStartDate ?? selectedJourney?.journeyStartDate,
  );

  useEffect(() => {
    let active = true;
    try { const parsed = parseSharedPlace(text); setPlace(parsed); setName(parsed.name); }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'The shared place could not be read.'); }
    journeys.list().then((items) => { if (active) setRows(items.filter((item) => item.lifecycle !== 'archived')); })
      .catch(() => { if (active) setError('Journeys could not be loaded. Close this screen and try again.'); });
    return () => { active = false; };
  }, [journeys, text]);

  useEffect(() => {
    let active = true;
    setDays([]); setDayId('');
    const journey = rows.find((row) => row.id === journeyId);
    if (journey) itinerary.listDays(journeyId).then((items) => { if (active) setDays(journeyDaysForDisplay(items, journey.plannedStartDate ?? journey.journeyStartDate)); })
      .catch(() => { if (active) setError('Travel days could not be loaded. Select the journey again.'); });
    return () => { active = false; };
  }, [itinerary, journeyId, dayRetry, rows]);

  const save = async () => {
    const trimmed = name.trim();
    if (!place || !journeyId || !dayId || !trimmed || Array.from(trimmed).length > 160) { setError('Enter a place name and choose a journey and day.'); return; }
    setBusy(true); setError('');
    try {
      const now = new Date().toISOString();
      await itinerary.appendPlannedStop(journeyId, dayId, { id: createLocalId('stop'), journeyDayId: dayId, position: 0, placeName: trimmed, status: 'pending', isDetour: false, plannedLatitude: place.latitude, plannedLongitude: place.longitude, createdAt: now, updatedAt: now });
      onSaved();
    } catch { setError('The place could not be saved. Check that the selected journey and day are still available.'); }
    finally { setBusy(false); }
  };

  return <ScrollView contentContainerStyle={styles.screen}>
    <Text style={styles.title}>Review shared place</Text>
    {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
    {place ? <>
      <Text style={styles.label}>Place name</Text><TextInput accessibilityLabel="Shared place name" value={name} onChangeText={setName} maxLength={160} style={styles.input} />
      <Text style={styles.body}>Coordinates: {place.latitude}, {place.longitude}</Text>
      <Text style={styles.label}>Choose a journey</Text>
      {rows.map((row) => <Pressable key={row.id} accessibilityRole="button" accessibilityState={{ selected: row.id === journeyId }} onPress={() => { setError(''); setJourneyId(row.id); }} style={[styles.choice, row.id === journeyId && styles.selected]}><Text>{row.title}</Text></Pressable>)}
      {journeyId ? <><Text style={styles.label}>Choose a travel day</Text>{displayedDays.length ? displayedDays.map((day) => <Pressable key={day.id} accessibilityRole="button" accessibilityState={{ selected: day.id === dayId }} onPress={() => setDayId(day.id)} style={[styles.choice, day.id === dayId && styles.selected]}><Text>Day {day.dayNumber} · {day.travelDate}</Text></Pressable>) : <><Text style={styles.body}>No travel days available.</Text><Pressable accessibilityRole="button" onPress={() => { setError(''); setDayRetry((value) => value + 1); }}><Text style={styles.body}>Retry loading days</Text></Pressable></>}</> : null}
      <Pressable disabled={busy} accessibilityRole="button" onPress={() => void save()} style={styles.button}>{busy ? <ActivityIndicator color={COLORS.white} /> : <Text style={styles.buttonText}>Add place</Text>}</Pressable>
    </> : null}
    <Pressable accessibilityRole="button" onPress={onClose} style={styles.button}><Text style={styles.buttonText}>Cancel</Text></Pressable>
  </ScrollView>;
}

const styles = StyleSheet.create({
  screen: { flexGrow: 1, backgroundColor: COLORS.canvas, padding: 22 },
  title: { color: COLORS.ink, fontSize: 24, fontWeight: '800', marginBottom: 15 },
  label: { color: COLORS.ink, fontWeight: '700', marginTop: 16, marginBottom: 8 },
  body: { color: COLORS.secondary, marginTop: 8 },
  error: { color: COLORS.danger, marginVertical: 8 },
  input: { backgroundColor: COLORS.white, borderColor: COLORS.line, borderWidth: 1, borderRadius: 10, padding: 10, color: COLORS.ink },
  choice: { backgroundColor: COLORS.white, borderColor: COLORS.line, borderWidth: 1, borderRadius: 10, marginBottom: 6, padding: 12 },
  selected: { borderColor: COLORS.terracotta, backgroundColor: COLORS.softTerracotta },
  button: { backgroundColor: COLORS.terracotta, borderRadius: 10, padding: 13, marginTop: 16, alignItems: 'center' },
  buttonText: { color: COLORS.white, fontWeight: '700' },
});
