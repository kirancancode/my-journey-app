import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { File } from 'expo-file-system';
import { DismissibleNotice } from '../shared/DismissibleNotice';
import type { JourneySummary } from '../../domain/journey.ts';
import { toGeoJson, toGpx, toGeoJsonTrack, toGpxTrack } from '../../domain/route.ts';
import { formatMinorAmount } from '../../domain/money.ts';
import type { PlannedRoute } from '../../domain/route.ts';
import { calculateTrackDistance } from '../../domain/tracking.ts';
import { createJourneyShareArchive } from '../../application/sharing.ts';
import type { ItineraryRepository } from '../../infrastructure/sqlite/SQLiteItineraryRepository.ts';
import type { ExpenseRepository } from '../../infrastructure/sqlite/SQLiteExpenseRepository.ts';
import type { JournalRepository } from '../../infrastructure/sqlite/SQLiteJournalRepository.ts';
import type { RouteRepository } from '../../infrastructure/sqlite/SQLiteRouteRepository.ts';
import type { TrackingRepository } from '../../infrastructure/sqlite/SQLiteTrackingRepository.ts';
import type { MediaRepository } from '../../infrastructure/sqlite/SQLiteMediaRepository.ts';
import { includeMediaFileInPortableExport } from '../../domain/media.ts';
import { appManagedFile, savePortableArchive, saveFileToChosenDirectory } from '../../infrastructure/files/ExpoDocumentProvider.ts';
import { utf8Bytes } from '../../infrastructure/backup/sha256.ts';
import { createTextPdf, pdfHasUnsupportedCharacters } from '../../infrastructure/sharing/pdf.ts';
import { COLORS } from '../journeys/journeyStyles';

interface Props {
  journey: JourneySummary; itinerary: ItineraryRepository; expenses: ExpenseRepository; journal: JournalRepository;
  routes: RouteRepository; tracking: TrackingRepository; media: MediaRepository; onBack: () => void;
}
interface ExportData { days: Awaited<ReturnType<ItineraryRepository['listDays']>>; items: Record<string, Awaited<ReturnType<ItineraryRepository['listItems']>>>; stops: Record<string, Awaited<ReturnType<ItineraryRepository['listStops']>>>; expenses: Awaited<ReturnType<ExpenseRepository['listExpenses']>>; journal: Awaited<ReturnType<JournalRepository['listEntries']>>; routes: PlannedRoute[]; tracks: Awaited<ReturnType<TrackingRepository['listSessions']>>; highlights: Awaited<ReturnType<MediaRepository['listForJourney']>> }

export function JourneyShareScreen({ journey, itinerary, expenses, journal, routes, tracking, media, onBack }: Props) {
  const [data, setData] = useState<ExportData>();
  const [selectedHighlights, setSelectedHighlights] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [loading, setLoading] = useState(true);
  const load = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const [days, expenseRows, journalRows, routeRows, sessions, mediaRows] = await Promise.all([
        itinerary.listDays(journey.id), expenses.listExpenses(journey.id), journal.listEntries(journey.id),
        routes.listRoutes(journey.id), tracking.listSessions(journey.id), media.listForJourney(journey.id),
      ]);
      const itemRows = await Promise.all(days.map((day) => itinerary.listItems(day.id)));
      const stopRows = await Promise.all(days.map((day) => itinerary.listStops(day.id)));
      const items = Object.fromEntries(days.map((day, index) => [day.id, itemRows[index] ?? []]));
      const stops = Object.fromEntries(days.map((day, index) => [day.id, stopRows[index] ?? []]));
      setData({ days, items, stops, expenses: expenseRows, journal: journalRows, routes: routeRows, tracks: sessions, highlights: mediaRows.filter(includeMediaFileInPortableExport) });
    } catch { setError('Journey data could not be prepared for export.'); }
    finally { setLoading(false); }
  }, [expenses, itinerary, journey.id, journal, media, routes, tracking]);
  useEffect(() => { void load(); }, [load]);

  const exportPackage = async () => {
    if (!data) return;
    setBusy(true); setError(''); setNotice('');
    try {
      const selected = data.highlights.filter((item) => selectedHighlights.has(item.id));
      const selectedIds = new Set(selected.map((asset) => asset.id));
      const mediaFiles = [];
      for (const asset of selected) {
        const file = appManagedFile(asset.managedRelativePath!);
        if (!file.exists) throw new Error(`${asset.fileName} is missing. Refresh the media list and try again.`);
        mediaFiles.push({ path: `media/${asset.managedRelativePath}`, data: await file.bytes() });
      }
      const routeFiles = data.routes.flatMap((route) => route.waypoints.length >= 2 ? [
        { path: `routes/${safeName(route.id)}.gpx`, data: utf8Bytes(toGpx(route)) },
        { path: `routes/${safeName(route.id)}.geojson`, data: utf8Bytes(toGeoJson(route)) },
      ] : []);
      const trackFiles = data.tracks.flatMap((session) => session.points.length >= 2 ? [
        { path: `routes/${safeName(session.id)}-track.gpx`, data: utf8Bytes(toGpxTrack(`Recorded track ${session.startedAt}`, session.points)) },
        { path: `routes/${safeName(session.id)}-track.geojson`, data: utf8Bytes(toGeoJsonTrack(`Recorded track ${session.startedAt}`, session.points)) },
      ] : []);
      const archive = createJourneyShareArchive({ journeyId: journey.id, createdAt: new Date().toISOString(), data: serializableJourney(journey, data, selectedIds), routes: [...routeFiles, ...trackFiles], highlights: mediaFiles });
      const uri = await savePortableArchive(archive, `myjourney-${safeName(journey.id)}.zip`);
      if (uri) setNotice('Journey package saved to the selected folder.');
      else setNotice('Export was canceled. No package was created.');
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Journey package could not be created.'); }
    finally { setBusy(false); }
  };

  const exportPdf = async () => {
    if (!data) return;
    setBusy(true); setError(''); setNotice('');
    try {
      const lines = [
        'MYJOURNEY - TRAVEL SUMMARY', '', journey.title, `Travel mode: ${journey.mode}`, `Lifecycle: ${journey.lifecycle}`,
        ...(journey.description ? ['', journey.description] : []), '',
        `Days: ${data.days.length}`, `Expenses: ${data.expenses.length}`, `Journal entries: ${data.journal.length}`, `Route alternatives: ${data.routes.length}`, `Recorded GPS sessions: ${data.tracks.length}`,
        ...data.days.flatMap((day) => [``, `DAY ${day.dayNumber} - ${day.travelDate}`, ...(day.startDestination ? [`Start: ${day.startDestination}`] : []), ...(day.endDestination ? [`End: ${day.endDestination}`] : []), ...(data.stops[day.id] ?? []).map((stop) => `- ${stop.isDetour ? '[DETOUR] ' : ''}${stop.placeName} (${stop.status})${stop.arrivedAt ? ` arrived ${stop.arrivedAt}` : ''}${stop.departedAt ? ` completed ${stop.departedAt}` : ''}${stop.notes ? ` — ${stop.notes}` : ''}`), ...(data.items[day.id] ?? []).map((item) => `- ${item.title}${item.details ? `: ${item.details}` : ''}`)]),
        '', 'EXPENSES', ...data.expenses.map((expense) => `${expense.spentOn} - ${expense.category}: ${formatMinorAmount(expense.amountMinor, expense.currencyCode)} ${expense.currencyCode}`),
        '', 'JOURNAL', ...data.journal.map((entry) => `${entry.entryDate}${entry.title ? ` - ${entry.title}` : ''}: ${entry.body}`),
      ];
      const bytes = createTextPdf(lines);
      const uri = await saveFileToChosenDirectory(bytes, `myjourney-${safeName(journey.id)}.pdf`, 'application/pdf');
      if (!uri) setNotice('PDF export was canceled. No file was created.');
      else setNotice(pdfHasUnsupportedCharacters(lines) ? 'PDF saved. Some non-Latin characters were substituted by the built-in PDF font; the ZIP and JSON retain original text.' : 'PDF report saved to the selected folder.');
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'PDF report could not be created.'); }
    finally { setBusy(false); }
  };

  return <ScrollView contentContainerStyle={styles.container}>
    
    <Text style={styles.eyebrow}>TAKE YOUR JOURNEY WITH YOU</Text><Text style={styles.title}>{journey.title}</Text>
    <Text style={styles.copy}>Create a portable ZIP with journey data, route GPX/GeoJSON, and only the managed highlights you select here. No hosted sharing service is used.</Text>
    {loading ? <ActivityIndicator color={COLORS.terracotta} style={{ marginTop: 20 }} /> : !data ? null : <>
      <View style={styles.card}><Text style={styles.section}>Package contents</Text><Text style={styles.copy}>{data.days.length} days · {data.expenses.length} expenses · {data.journal.length} journal entries · {data.routes.length} route alternatives · {data.tracks.length} GPS sessions</Text></View>
      <Text style={styles.section}>Select Journey Highlights</Text>
      {data.highlights.length === 0 ? <View style={styles.card}><Text style={styles.copy}>No available managed highlights. Add photos or videos from the Media screen and preserve selected items.</Text></View> : data.highlights.map((asset) => <Pressable key={asset.id} accessibilityRole="checkbox" accessibilityState={{ checked: selectedHighlights.has(asset.id) }} onPress={() => setSelectedHighlights((current) => { const next = new Set(current); next.has(asset.id) ? next.delete(asset.id) : next.add(asset.id); return next; })} style={styles.row}><Text style={styles.check}>{selectedHighlights.has(asset.id) ? '☑' : '☐'}</Text><View style={{ flex: 1 }}><Text style={styles.item}>{asset.fileName}</Text><Text style={styles.copy}>{asset.mediaType}{asset.caption ? ` · ${asset.caption}` : ''}</Text></View></Pressable>)}
      <Pressable accessibilityRole="button" disabled={busy} onPress={() => void exportPackage()} style={styles.button}><Text style={styles.buttonText}>{busy ? 'Preparing package…' : 'Save journey ZIP'}</Text></Pressable>
      <Pressable accessibilityRole="button" disabled={busy} onPress={() => void exportPdf()} style={styles.secondaryButton}><Text style={styles.secondaryText}>Save PDF summary</Text></Pressable>
      <Text style={styles.disclosure}>Package data is not encrypted. Only the selected managed highlight files are added.</Text>
    </>}
    <DismissibleNotice message={notice} textStyle={styles.notice} onDismiss={() => setNotice('')} />
    {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
  </ScrollView>;
}

function serializableJourney(journey: JourneySummary, data: ExportData, selectedIds: ReadonlySet<string>) {
  const routeTracks = data.tracks.filter((session) => session.points.length >= 2).map((session) => ({
    id: session.id, state: session.state, startedAt: session.startedAt, endedAt: session.endedAt,
    distanceMeters: calculateTrackDistance(session.points),
    points: session.points,
  }));
  return { journey, days: data.days, itineraryItems: data.items, dayStops: data.stops, expenses: data.expenses, journalEntries: data.journal, routes: data.routes, gpsTracks: routeTracks, selectedHighlights: data.highlights.filter((asset) => selectedIds.has(asset.id)).map(({ id, fileName, mediaType, caption, tags, capturedAt, latitude, longitude, journeyDayId, journeyDayStopId }) => ({ id, fileName, mediaType, caption, tags, capturedAt, latitude, longitude, journeyDayId, journeyDayStopId })) };
}

function safeName(value: string): string { return value.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 80) || 'journey'; }

const styles = StyleSheet.create({
  container: { backgroundColor: '#F7F5F0', padding: 22, paddingBottom: 44 }, back: { color: COLORS.terracotta, fontSize: 13, fontWeight: '700', paddingVertical: 10 },
  eyebrow: { color: COLORS.terracotta, fontSize: 10, fontWeight: '800', letterSpacing: 1.3 }, title: { color: COLORS.ink, fontSize: 28, fontWeight: '800', marginTop: 6 }, copy: { color: COLORS.secondary, fontSize: 13, lineHeight: 19, marginTop: 6 },
  section: { color: COLORS.ink, fontSize: 16, fontWeight: '800', marginTop: 18, marginBottom: 8 }, card: { backgroundColor: '#FFF', borderColor: '#E6E8E5', borderRadius: 14, borderWidth: 1, marginTop: 14, padding: 14 },
  row: { alignItems: 'center', backgroundColor: '#FFF', borderColor: '#E6E8E5', borderRadius: 12, borderWidth: 1, flexDirection: 'row', gap: 11, marginTop: 8, padding: 12 }, check: { color: COLORS.terracotta, fontSize: 22 }, item: { color: COLORS.ink, fontSize: 14, fontWeight: '700' },
  button: { alignItems: 'center', backgroundColor: COLORS.terracotta, borderRadius: 11, marginTop: 18, padding: 14 }, buttonText: { color: '#FFF', fontSize: 13, fontWeight: '800' }, disclosure: { color: COLORS.muted, fontSize: 11, lineHeight: 16, marginTop: 12 }, notice: { color: COLORS.green, fontSize: 12, marginTop: 12 }, error: { color: COLORS.danger, fontSize: 12, lineHeight: 18, marginTop: 12 },
  secondaryButton: { alignItems: 'center', borderColor: COLORS.terracotta, borderRadius: 11, borderWidth: 1, marginTop: 10, padding: 13 }, secondaryText: { color: COLORS.terracotta, fontSize: 13, fontWeight: '800' },
});
