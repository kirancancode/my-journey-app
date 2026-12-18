import { useCallback, useEffect, useMemo, useState } from 'react';
import * as Location from 'expo-location';
import { DismissibleNotice } from '../shared/DismissibleNotice';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  ActivityIndicator,
  Alert,
  BackHandler,
  Linking,
  Modal,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { isIsoCalendarDate, type JourneySummary } from '../../domain/journey';
import { formatItineraryEventTime, localCalendarDate, localClockTime } from '../../domain/dates';
import { ITINERARY_ITEM_KINDS, journeyDaysForDisplay, mergeTimelineEntries, nextJourneyDayDefaults, placeLegMetrics, stopNextActionAnchor, type ItineraryItem, type ItineraryItemKind, type JourneyDay, type JourneyDayStop } from '../../domain/itinerary';
import { actualMetricStops, summarizeDayTransit } from '../../domain/itineraryMetrics';
import { deleteItineraryItem, deleteJourneyDay, saveItineraryItem, saveJourneyDay } from '../../application/itinerary';
import type { ItineraryRepository } from '../../infrastructure/sqlite/SQLiteItineraryRepository';
import type { TrackingRepository } from '../../infrastructure/sqlite/SQLiteTrackingRepository';
import type { TrackingSession } from '../../domain/tracking';
import { calculateTrackDistance } from '../../domain/tracking';
import type { Expense } from '../../domain/expense';
import { formatMinorAmount } from '../../domain/money';
import { createLocalId } from '../../domain/ids';
import type { ExpenseRepository } from '../../infrastructure/sqlite/SQLiteExpenseRepository';
import type { MediaRepository } from '../../infrastructure/sqlite/SQLiteMediaRepository';
import { JourneyStopDetailScreen } from './JourneyStopDetailScreen';
import { COLORS } from '../journeys/journeyStyles';
import { CalendarDateField } from '../shared/CalendarDateField';
import { googleMapsDirectionsUrl } from '../../domain/maps';
import { recordJourneyEndpoint } from '../../application/journeys';
import type { JourneyRepository } from '../../application/journeys';

interface Props {
  journey: JourneySummary;
  journeyRepository: JourneyRepository;
  repository: ItineraryRepository;
  trackingRepository: TrackingRepository;
  expenseRepository: ExpenseRepository;
  mediaRepository: MediaRepository;
  onBack: () => void;
  onChanged: () => void;
}

const KIND_LABELS: Record<ItineraryItemKind, string> = {
  stop: 'Stop', activity: 'Activity', accommodation: 'Accommodation', sightseeing: 'Sightseeing',
};

export function JourneyItineraryScreen({ journey, journeyRepository, repository, trackingRepository, expenseRepository, mediaRepository, onBack, onChanged }: Props) {
  const [journeyProgress, setJourneyProgress] = useState(journey);
  const [endpointEvent, setEndpointEvent] = useState<'start' | 'end' | null>(null);
  const [endpointDate, setEndpointDate] = useState('');
  const [endpointTime, setEndpointTime] = useState('');
  const [endpointOdometer, setEndpointOdometer] = useState('');
  const [endpointError, setEndpointError] = useState('');
  const [savingEndpoint, setSavingEndpoint] = useState(false);
  const [days, setDays] = useState<JourneyDay[]>([]);
  const [itemsByDay, setItemsByDay] = useState<Record<string, ItineraryItem[]>>({});
  const [stopsByDay, setStopsByDay] = useState<Record<string, JourneyDayStop[]>>({});
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [trackingSessions, setTrackingSessions] = useState<TrackingSession[]>([]);
  const [selectedStopId, setSelectedStopId] = useState<string | null>(null);
  const [trackedKilometersByDay, setTrackedKilometersByDay] = useState<Record<string, number>>({});
  const [expandedDayId, setExpandedDayId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [retry, setRetry] = useState(0);
  const [form, setForm] = useState<{ kind: 'day' | 'item'; day?: JourneyDay; item?: ItineraryItem; dayId?: string } | null>(null);
  const [notice, setNotice] = useState('');
  const [formError, setFormError] = useState('');
  const readOnly = journey.lifecycle === 'archived';
  useEffect(() => setJourneyProgress(journey), [journey]);
  const displayDays = useMemo(
    () => journeyDaysForDisplay(days, journey.plannedStartDate ?? journey.journeyStartDate),
    [days, journey.journeyStartDate, journey.plannedStartDate],
  );
  const isFirstDay = (dayId: string) => displayDays[0]?.id === dayId;
  const isFinalDay = (dayId: string) => displayDays.at(-1)?.id === dayId;
  const nextDayDefaults = useMemo(
    () => nextJourneyDayDefaults(days, journey.plannedStartDate ?? journey.journeyStartDate, localCalendarDate()),
    [days, journey.journeyStartDate, journey.plannedStartDate],
  );

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError(false);
    try {
      const [loadedDays, sessions, loadedExpenses] = await Promise.all([repository.listDays(journey.id), trackingRepository.listSessions(journey.id), expenseRepository.listExpenses(journey.id)]);
      const loadedEntries = await Promise.all(loadedDays.map(async (day) => [day.id, await repository.listItems(day.id)] as const));
      const loadedStops = await Promise.all(loadedDays.map(async (day) => [day.id, await repository.listStops(day.id)] as const));
      const tracked: Record<string, number> = {};
      for (const session of sessions) {
        if (session.journeyDayId && session.points.length >= 2) tracked[session.journeyDayId] = (tracked[session.journeyDayId] ?? 0) + calculateTrackDistance(session.points) / 1000;
      }
      setDays(loadedDays);
      setTrackingSessions(sessions);
      setItemsByDay(Object.fromEntries(loadedEntries));
      setStopsByDay(Object.fromEntries(loadedStops));
      setExpenses(loadedExpenses);
      setTrackedKilometersByDay(tracked);
      const displayedLoadedDays = journeyDaysForDisplay(loadedDays, journey.plannedStartDate ?? journey.journeyStartDate);
      setExpandedDayId((current) => current && loadedDays.some((day) => day.id === current) ? current : displayedLoadedDays[0]?.id ?? null);
    } catch {
      setLoadError(true);
    } finally {
      setLoading(false);
    }
  }, [expenseRepository, journey.id, journey.journeyStartDate, journey.plannedStartDate, repository, trackingRepository]);

  useEffect(() => { void load(); }, [load, retry]);
  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      if (selectedStopId) return false;
      onBack();
      return true;
    });
    return () => subscription.remove();
  }, [onBack, selectedStopId]);

  const saveDay = async (input: { dayNumber: string; travelDate: string; travelTime: string; plannedKilometers: string; actualKilometers: string; stops: { placeName: string }[] }) => {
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

  const updateStopProgress = async (dayId: string, stop: JourneyDayStop, next: JourneyDayStop['status']) => {
    try {
      const timestamp = new Date().toISOString();
      let coordinates: { latitude: number; longitude: number } | undefined;
      if (next === 'arrived' && !stop.arrivedAt) {
        try {
          let permission = await Location.getForegroundPermissionsAsync();
          if (permission.status !== 'granted') permission = await Location.requestForegroundPermissionsAsync();
          if (permission.status === 'granted') {
            const location = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
            coordinates = { latitude: location.coords.latitude, longitude: location.coords.longitude };
          }
        } catch { /* Completion still saves if a location fix is unavailable. */ }
      }
      const result = await repository.updateStopProgress(dayId, stop.id, next, timestamp, coordinates);
      if (result === 'updated' && !coordinates && next === 'arrived' && !stop.arrivedAt) setNotice('Place marked arrived. Time saved; GPS coordinates were unavailable.');
      if (result === 'updated') await load();
      else setNotice('This place could not be updated. Please reload and try again.');
    } catch { setNotice('This place could not be updated. Please try again.'); }
  };
  const openEndpointEvent = (endpoint: 'start' | 'end') => {
    const saved = endpoint === 'start' ? journeyProgress.startedAt : journeyProgress.reachedAt;
    const date = saved ? new Date(saved) : new Date();
    setEndpointDate(localCalendarDate(date));
    setEndpointTime(localClockTime(date));
    setEndpointOdometer((endpoint === 'start' ? journeyProgress.openingOdometerKm : journeyProgress.closingOdometerKm)?.toString() ?? '');
    setEndpointError('');
    setEndpointEvent(endpoint);
  };
  const saveEndpointEvent = async () => {
    if (!endpointEvent || savingEndpoint) return;
    if (!isIsoCalendarDate(endpointDate) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(endpointTime)) {
      setEndpointError('Choose a valid date and time.');
      return;
    }
    const parsedDate = new Date(`${endpointDate}T${endpointTime}:00`);
    if (!Number.isFinite(parsedDate.getTime()) || localCalendarDate(parsedDate) !== endpointDate) {
      setEndpointError('Choose a valid local date and time.');
      return;
    }
    const odometerText = endpointOdometer.trim();
    const odometer = odometerText ? Number(odometerText) : undefined;
    if (odometerText && (!Number.isFinite(odometer) || odometer! < 0)) {
      setEndpointError('Enter a non-negative odometer reading.');
      return;
    }
    setSavingEndpoint(true);
    setEndpointError('');
    let coordinates: { latitude: number; longitude: number } | undefined;
    const alreadyCaptured = endpointEvent === 'start'
      ? journeyProgress.startedAt !== undefined
      : journeyProgress.reachedAt !== undefined;
    if (!alreadyCaptured) {
      try {
        let permission = await Location.getForegroundPermissionsAsync();
        if (permission.status !== 'granted') permission = await Location.requestForegroundPermissionsAsync();
        if (permission.status === 'granted') {
          const location = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
          coordinates = { latitude: location.coords.latitude, longitude: location.coords.longitude };
        }
      } catch { /* Endpoint time and odometer can still be recorded without a location fix. */ }
    }
    const result = await recordJourneyEndpoint(
      journeyRepository,
      journey.id,
      endpointEvent,
      parsedDate.toISOString(),
      coordinates,
      odometer,
      { date: endpointDate, time: endpointTime },
    );
    setSavingEndpoint(false);
    if (result !== 'updated') {
      setEndpointError(result === 'invalid'
        ? endpointEvent === 'end' ? 'Reached time and odometer must not precede the journey start.' : 'The start event is not valid for this journey.'
        : 'The journey event could not be saved. Please try again.');
      return;
    }
    const refreshed = await journeyRepository.getById(journey.id);
    if (refreshed) setJourneyProgress(refreshed);
    setEndpointEvent(null);
    setNotice(coordinates ? 'Journey event and location saved.' : 'Journey event saved. GPS coordinates were unavailable.');
    await load();
    onChanged();
  };
  const recordDeparture = async (dayId: string, stopId: string) => {
    try { if (!await repository.recordDeparture(dayId, stopId, new Date().toISOString())) throw new Error('Departure unavailable'); await load(); }
    catch { setNotice('Departure could not be recorded. Please reload and try again.'); }
  };

  const addNextStop = async (dayId: string, current: JourneyDayStop) => {
    const timestamp = new Date().toISOString();
    const next: JourneyDayStop = { id: createLocalId('dst'), journeyDayId: dayId, position: 0, placeName: 'Detour', status: 'pending', isDetour: true, createdAt: timestamp, updatedAt: timestamp };
    try { await repository.addNextStop(dayId, current.id, next); await load(); setSelectedStopId(next.id); }
    catch { setNotice('A next stop could not be added. Try again.'); }
  };

  const deleteStop = async (dayId: string, stopId: string) => {
    try { if (!await repository.deleteStop(dayId, stopId)) throw new Error('Not found'); setSelectedStopId(null); setNotice('Place deleted. Day costs and media remain saved.'); await load(); }
    catch { setNotice('Place could not be deleted. Please try again.'); }
  };

  const selectedStop = selectedStopId ? Object.values(stopsByDay).flat().find((stop) => stop.id === selectedStopId) : undefined;
  const selectedStopDay = selectedStop ? displayDays.find((day) => day.id === selectedStop.journeyDayId) : undefined;
  const allPlannedStops = displayDays.flatMap((day) => stopsByDay[day.id] ?? []);
  const startEndpointStop: JourneyDayStop | undefined = journeyProgress.startedAt && displayDays[0] ? {
    id: `${journey.id}-endpoint-start`,
    journeyDayId: displayDays[0].id,
    position: -1,
    placeName: journeyProgress.startLocation ?? 'Journey start',
    status: 'arrived',
    isDetour: false,
    departedAt: journeyProgress.startedAt,
    createdAt: journey.createdAt,
    updatedAt: journey.createdAt,
  } : undefined;
  const endEndpointStop: JourneyDayStop | undefined = journeyProgress.reachedAt && displayDays.length ? {
    id: `${journey.id}-endpoint-end`,
    journeyDayId: displayDays[displayDays.length - 1]!.id,
    position: Number.MAX_SAFE_INTEGER,
    placeName: journeyProgress.endLocation ?? 'Journey destination',
    status: 'arrived',
    isDetour: false,
    arrivedAt: journeyProgress.reachedAt,
    createdAt: journey.createdAt,
    updatedAt: journey.createdAt,
  } : undefined;
  const metricStops = actualMetricStops(allPlannedStops, startEndpointStop, endEndpointStop);
  const latestVisitedStop = allPlannedStops.findLast((stop) => stop.status !== 'pending');
  const plannedPoints = allPlannedStops.flatMap((stop) => stop.plannedLatitude !== undefined && stop.plannedLongitude !== undefined ? [{ latitude: stop.plannedLatitude, longitude: stop.plannedLongitude }] : []);
  const shareDirections = async () => {
    try {
      if (plannedPoints.length !== allPlannedStops.length) throw new Error('Add planned coordinates to every place before sharing the whole route.');
      await Share.share({ message: googleMapsDirectionsUrl(plannedPoints) });
    }
    catch (cause) { setNotice(cause instanceof Error ? cause.message : 'Directions could not be shared.'); }
  };
  const openDirections = async (stop: JourneyDayStop) => {
    try {
      if (stop.plannedLatitude === undefined || stop.plannedLongitude === undefined) throw new Error('Add planned coordinates to this place first.');
      await Linking.openURL(googleMapsDirectionsUrl([{ latitude: stop.plannedLatitude, longitude: stop.plannedLongitude }]));
    } catch (cause) { setNotice(cause instanceof Error ? cause.message : 'Directions could not be opened.'); }
  };

  if (selectedStop && selectedStopDay) {
    const canArrive = selectedStop.status === 'pending' && allPlannedStops.find((stop) => stop.status === 'pending')?.id === selectedStop.id;
    return <JourneyStopDetailScreen journey={journey} day={selectedStopDay} stop={selectedStop} canArrive={canArrive} itinerary={repository} expenses={expenseRepository} media={mediaRepository} onProgress={(status) => updateStopProgress(selectedStopDay.id, selectedStop, status)} onDepart={() => recordDeparture(selectedStopDay.id, selectedStop.id)} onBack={() => setSelectedStopId(null)} onDelete={() => deleteStop(selectedStopDay.id, selectedStop.id)} onChanged={load} />;
  }

  return (
    <View style={styles.root}>
      {form?.kind === 'day' ? <View style={styles.fullscreen}><ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled"><Text style={styles.eyebrow}>DAY PLAN</Text><Text style={styles.title}>{form.day ? 'Edit travel day' : 'Add travel day'}</Text><Text style={styles.subtitle}>{form.day ? 'Update places and planned distance.' : `Day ${nextDayDefaults.dayNumber} and its date are filled in from your journey timeline.`}</Text>{formError ? <Text accessibilityRole="alert" style={styles.formError}>{formError}</Text> : null}<DayFields key={form.day?.id ?? 'new-day'} initial={form.day} initialStops={stopsByDay[form.day?.id ?? ''] ?? []} defaultDayNumber={nextDayDefaults.dayNumber} defaultTravelDate={nextDayDefaults.travelDate} onSave={(v) => void saveDay(v)} onCancel={() => { setForm(null); setFormError(''); }} /></ScrollView></View> : null}
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.eyebrow}>DAY BY DAY</Text>
        <Text style={styles.title}>{journey.title}</Text>
        <Text style={styles.subtitle}>{days.length} travel day{days.length === 1 ? '' : 's'}{readOnly ? ' · Archived · view only' : ' · Places and activities in one timeline'}</Text>
        {plannedPoints.length ? <Pressable accessibilityRole="button" onPress={() => void shareDirections()}><Text style={styles.smallAction}>⇧ Share Google Maps directions</Text></Pressable> : null}
        <DismissibleNotice message={notice} textStyle={styles.notice} onDismiss={() => setNotice('')} />
        {loading ? <View style={styles.state}><ActivityIndicator color={COLORS.terracotta} /><Text style={styles.body}>Loading itinerary…</Text></View> : loadError ? (
          <View style={styles.state}><Text style={styles.body}>The itinerary could not be loaded.</Text><Pressable onPress={() => setRetry((value) => value + 1)}><Text style={styles.action}>Try again</Text></Pressable></View>
        ) : days.length === 0 ? (
          <View style={styles.empty}><Text style={styles.sectionTitle}>No travel days yet</Text><Text style={styles.body}>Add a day to start building this itinerary.</Text></View>
        ) : displayDays.map((day) => {
          const dayStops = stopsByDay[day.id] ?? [];
          const actualDayStops = dayStops.filter((stop) => stop.status !== 'pending');
          const dayItems = itemsByDay[day.id] ?? [];
          const nextPending = allPlannedStops.find((stop) => stop.status === 'pending');
          const visitedStop = latestVisitedStop?.journeyDayId === day.id ? latestVisitedStop : undefined;
          const addStopAnchor = stopNextActionAnchor(dayStops);
          const timelineEntries = makeTimelineEntries(dayStops, dayItems.filter((item) => !item.journeyDayStopId));
          const detourCount = dayStops.filter((stop) => stop.isDetour).length;
          const lastStopIndex = actualDayStops.length
            ? metricStops.findIndex((stop) => stop.id === actualDayStops[actualDayStops.length - 1]?.id)
            : isFirstDay(day.id) && startEndpointStop ? metricStops.findIndex((stop) => stop.id === startEndpointStop.id) : -1;
          const nextDayStop = lastStopIndex < 0 ? undefined : metricStops[lastStopIndex + 1];
          const firstStopIndex = actualDayStops.length ? metricStops.findIndex((stop) => stop.id === actualDayStops[0]?.id) : -1;
          const previousDayStop = isFirstDay(day.id)
            ? actualDayStops.length && firstStopIndex > 0 ? metricStops[firstStopIndex - 1] : startEndpointStop
            : undefined;
          const transit = summarizeDayTransit(actualDayStops, trackingSessions, day.id, nextDayStop, previousDayStop);
          const startedAt = journeyProgress.startedAt;
          const reachedAt = journeyProgress.reachedAt;
          return (
          <View key={day.id} style={styles.dayCard}>
            <View style={styles.dayHead}>
              <View style={{ flex: 1 }}><Pressable accessibilityRole="button" accessibilityState={{ expanded: expandedDayId === day.id }} onPress={() => setExpandedDayId((current) => current === day.id ? null : day.id)}><Text style={styles.dayTitle}>Day {day.dayNumber} · {day.travelDate}{day.travelTime ? ` · ${day.travelTime}` : ''}</Text></Pressable><Text style={styles.body}>{dayStops.length - detourCount} place{dayStops.length - detourCount === 1 ? '' : 's'} · {detourCount} detour{detourCount === 1 ? '' : 's'}{transit.seconds !== undefined ? ` · ${formatElapsed(transit.seconds)}` : ''}{transit.kilometers !== undefined ? ` · ${transit.kilometers.toFixed(1)} km` : ''}</Text></View>
              {!readOnly ? <View style={styles.inline}><Pressable accessibilityRole="button" onPress={() => setForm({ kind: 'day', day })}><Text style={styles.smallAction}>Edit</Text></Pressable><Pressable accessibilityRole="button" onPress={() => removeDay(day)}><Text style={styles.delete}>Delete</Text></Pressable></View> : null}
            </View>
            {expandedDayId === day.id ? <>
            {isFirstDay(day.id) && journeyProgress.startLocation ? <View style={styles.endpointCard}>
              <Text style={styles.endpointLabel}>FROM</Text>
              <Text style={styles.itemTitle}>{journeyProgress.startLocation}</Text>
              {startedAt ? <Text style={styles.body}>▶ Started at {new Date(startedAt).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}{journeyProgress.startedLatitude !== undefined ? ` · ${journeyProgress.startedLatitude.toFixed(5)}, ${journeyProgress.startedLongitude?.toFixed(5)}` : ''}</Text> : <Text style={styles.body}>Not started</Text>}
              {!readOnly ? <Pressable accessibilityRole="button" onPress={() => openEndpointEvent('start')} style={styles.endpointAction}><Text style={styles.smallAction}>{startedAt ? 'Edit Started details' : '▶ Started'}</Text></Pressable> : null}
            </View> : null}
            {timelineEntries.map((entry, index) => {
              const metricIndex = entry.type === 'place' ? metricStops.findIndex((stop) => stop.id === entry.stop.id) : -1;
              const nextPlace = metricIndex >= 0 ? metricStops[metricIndex + 1] : undefined;
              const leg = nextPlace && entry.type === 'place'
                ? placeLegMetrics(entry.stop, nextPlace, trackingSessions, nextPlace.journeyDayId === day.id ? day.id : undefined)
                : undefined;
              return <View key={`${entry.type}-${entry.type === 'place' ? entry.stop.id : entry.item.id}`}>
                {entry.type === 'place' ? (
                  <Pressable accessibilityRole="button" accessibilityLabel={`Open ${entry.stop.placeName} details`} onPress={() => setSelectedStopId(entry.stop.id)} style={styles.timelineRow}>
                    <View style={styles.timelineRail}><View style={[styles.timelineDot, entry.stop.status === 'completed' && styles.timelineDotDone, entry.stop.status === 'arrived' && styles.timelineDotOngoing]}>{entry.stop.status === 'completed' ? <Text accessibilityLabel="Completed">✓</Text> : null}</View>{index < timelineEntries.length - 1 ? <View style={styles.timelineLine} /> : null}</View>
                    <View style={styles.timelineContent}><View style={styles.timelineHead}><View style={{ flex: 1 }}><Text style={styles.itemTitle}>{entry.stop.placeName}</Text>{entry.stop.isDetour ? <Text style={styles.detourBadge}>DETOUR</Text> : null}<Text style={[styles.statusText, entry.stop.status === 'completed' && styles.statusDone, entry.stop.status === 'arrived' && styles.statusOngoing]}>{entry.stop.status === 'completed' ? 'COMPLETED' : entry.stop.status === 'arrived' ? 'ARRIVED' : entry.stop.id === nextPending?.id ? 'UP NEXT' : 'PENDING'}</Text>{entry.stop.plannedLegKm !== undefined || entry.stop.plannedLegMinutes !== undefined ? <Text style={styles.body}>Planned · {[entry.stop.plannedLegKm !== undefined ? `${entry.stop.plannedLegKm} km` : undefined, entry.stop.plannedLegMinutes !== undefined ? formatElapsed(entry.stop.plannedLegMinutes * 60) : undefined].filter(Boolean).join(' · ')}</Text> : null}</View><Pressable accessibilityRole="button" accessibilityLabel={`Open directions to ${entry.stop.placeName}`} accessibilityHint="Requires planned coordinates." onPress={(event) => { event.stopPropagation(); void openDirections(entry.stop); }} hitSlop={8}><Text style={styles.detailsLink}>⌖</Text></Pressable>{!readOnly ? <><Pressable accessibilityRole="button" accessibilityLabel={`Edit ${entry.stop.placeName}`} onPress={(event) => { event.stopPropagation(); setSelectedStopId(entry.stop.id); }} hitSlop={8}><Text style={styles.detailsLink}>✎</Text></Pressable><Pressable accessibilityRole="button" accessibilityLabel={`Delete ${entry.stop.placeName}`} onPress={(event) => { event.stopPropagation(); Alert.alert('Delete this place?', 'Activities, costs, and media remain saved to the day. Original files are not deleted.', [{ text: 'Cancel', style: 'cancel' }, { text: 'Delete place', style: 'destructive', onPress: () => void deleteStop(day.id, entry.stop.id) }]); }} hitSlop={8}><Text style={styles.delete}>⌫</Text></Pressable></> : null}</View>
                      {entry.stop.arrivedAt ? <Text accessibilityLabel={`Arrived at ${formatItineraryEventTime(entry.stop.arrivedAt, day.travelDate)}`} style={styles.body}>⌖ {formatItineraryEventTime(entry.stop.arrivedAt, day.travelDate)}</Text> : null}
                      {entry.stop.arrivedAt && entry.stop.departedAt ? <Text accessibilityLabel={`Time spent ${formatElapsed((Date.parse(entry.stop.departedAt) - Date.parse(entry.stop.arrivedAt)) / 1000)}`} style={styles.body}>◷ {formatElapsed((Date.parse(entry.stop.departedAt) - Date.parse(entry.stop.arrivedAt)) / 1000)}</Text> : null}
                      {entry.stop.departedAt ? <Text accessibilityLabel={`Departed at ${formatItineraryEventTime(entry.stop.departedAt, day.travelDate)}`} style={styles.body}>➜ {formatItineraryEventTime(entry.stop.departedAt, day.travelDate)}</Text> : null}
                      {dayItems.filter((item) => item.journeyDayStopId === entry.stop.id).map((item) => <Text key={item.id} style={styles.body}>◦ {item.title}{item.plannedStartTime ? ` · ${item.plannedStartTime}` : ''}</Text>)}
                      {!readOnly && visitedStop && addStopAnchor?.id === entry.stop.id ? <Pressable accessibilityRole="button" accessibilityLabel={`Add stop next after ${visitedStop.placeName}`} accessibilityHint="The new stop will follow queued detours and come before the next planned place." onPress={() => void addNextStop(day.id, visitedStop)} style={styles.detourAction}><Text style={styles.smallAction}>＋ Add stop next</Text></Pressable> : null}
                    </View>
                  </Pressable>
                ) : (
                  <View style={styles.timelineRow}>
                    <View style={styles.timelineRail}><View style={[styles.timelineDot, styles.timelineDotActivity]} />{index < timelineEntries.length - 1 ? <View style={styles.timelineLine} /> : null}</View>
                    <View style={styles.timelineContent}><View style={styles.timelineHead}><View style={{ flex: 1 }}>
                      <Text style={styles.itemKind}>{KIND_LABELS[entry.item.kind].toUpperCase()}{entry.item.plannedStartTime ? ` · ${entry.item.plannedStartTime}${entry.item.plannedEndTime ? `–${entry.item.plannedEndTime}` : ''}` : ''}</Text>
                      <Text style={styles.itemTitle}>{entry.item.title}</Text>
                      {entry.item.placeName ? <Text style={styles.body}>{entry.item.placeName}</Text> : null}
                      {entry.item.details ? <Text style={styles.body}>{entry.item.details}</Text> : null}
                    </View></View>
                      {!readOnly ? <View style={[styles.inline, styles.timelineActions]}><Pressable accessibilityRole="button" onPress={() => setForm({ kind: 'item', item: entry.item, dayId: day.id })}><Text style={styles.smallAction}>Edit</Text></Pressable><Pressable accessibilityRole="button" onPress={() => removeItem(day.id, entry.item)}><Text style={styles.delete}>Delete</Text></Pressable></View> : null}
                    </View>
                  </View>
                )}
                {leg && (leg.kilometers !== undefined || leg.seconds !== undefined) ? <Text style={styles.legMetric}>{[leg.kilometers !== undefined ? `${leg.kilometers.toFixed(1)} km` : undefined, leg.seconds !== undefined ? formatElapsed(leg.seconds) : undefined].filter(Boolean).join(' · ')}</Text> : null}
              </View>;
            })}
            {isFinalDay(day.id) && journeyProgress.endLocation ? <View style={styles.endpointCard}>
              <Text style={styles.endpointLabel}>TO</Text>
              <Text style={styles.itemTitle}>{journeyProgress.endLocation}</Text>
              {reachedAt ? <Text style={styles.body}>✓ Reached at {new Date(reachedAt).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}{journeyProgress.reachedLatitude !== undefined ? ` · ${journeyProgress.reachedLatitude.toFixed(5)}, ${journeyProgress.reachedLongitude?.toFixed(5)}` : ''}</Text> : <Text style={styles.body}>{startedAt ? 'Not reached' : 'Start the journey to enable Reached.'}</Text>}
              {!readOnly && startedAt ? <Pressable accessibilityRole="button" onPress={() => openEndpointEvent('end')} style={styles.endpointAction}><Text style={styles.smallAction}>{reachedAt ? 'Edit Reached details' : '✓ Reached'}</Text></Pressable> : null}
            </View> : null}
            {Object.entries(expenses.filter((expense) => expense.journeyDayId === day.id).reduce<Record<string, number>>((totals, expense) => { totals[expense.currencyCode] = (totals[expense.currencyCode] ?? 0) + expense.amountMinor; return totals; }, {})).map(([currencyCode, amount]) => <Text key={currencyCode} style={styles.costTotal}>Day costs {formatMinorAmount(amount, currencyCode)} {currencyCode}</Text>)}
            {day.plannedKilometers !== undefined ? <Text style={styles.distance}>Planned {day.plannedKilometers} km</Text> : null}
            {trackedKilometersByDay[day.id] !== undefined ? <Text style={styles.distance}>GPS recorded {trackedKilometersByDay[day.id]!.toFixed(1)} km</Text> : null}
            </> : <Text style={styles.body}>Tap to view this day&apos;s timeline.</Text>}
          </View>
        ); })}
        {!readOnly ? <Pressable accessibilityRole="button" onPress={() => setForm({ kind: 'day' })} style={styles.addDay}><Text style={styles.addDayText}>＋  Add travel day</Text></Pressable> : null}
      </ScrollView>
      <Modal animationType="slide" onRequestClose={() => setForm(null)} transparent visible={form?.kind === 'item'}>
        <SafeAreaView style={styles.modalRoot}><Pressable accessibilityLabel="Close form" onPress={() => setForm(null)} style={styles.backdrop} /><View style={styles.sheet}>
          <ScrollView keyboardShouldPersistTaps="handled"><Text style={styles.formTitle}>{form?.kind === 'day' ? form.day ? 'Edit travel day' : 'Add travel day' : form?.item ? 'Edit itinerary item' : 'Add itinerary item'}</Text>{formError ? <Text accessibilityRole="alert" style={styles.formError}>{formError}</Text> : null}
            {form?.kind === 'item' && form.dayId ? <ItemFields key={form.item?.id ?? 'new-item'} initial={form.item} onSave={(v) => void saveItem(form.dayId!, v)} onCancel={() => setForm(null)} /> : null}
          </ScrollView>
        </View></SafeAreaView>
      </Modal>
      <Modal animationType="slide" onRequestClose={() => { if (!savingEndpoint) setEndpointEvent(null); }} transparent visible={endpointEvent !== null}>
        <SafeAreaView style={styles.modalRoot}><Pressable accessibilityLabel="Close endpoint event form" onPress={() => { if (!savingEndpoint) setEndpointEvent(null); }} style={styles.backdrop} /><View style={styles.sheet}>
          <ScrollView keyboardShouldPersistTaps="handled">
            <Text style={styles.formTitle}>{endpointEvent === 'start' ? 'Journey Started' : 'Journey Reached'}</Text>
            <Text style={styles.body}>{endpointEvent === 'start' ? journeyProgress.startLocation : journeyProgress.endLocation}</Text>
            {endpointError ? <Text accessibilityRole="alert" style={styles.formError}>{endpointError}</Text> : null}
            <View style={styles.field}><Text style={styles.label}>Date and time</Text><CalendarDateField label="journey endpoint event" value={endpointDate} onChange={setEndpointDate} timeValue={endpointTime} onTimeChange={setEndpointTime} /></View>
            {journeyProgress.vehicleId ? <View style={styles.field}><Text style={styles.label}>{endpointEvent === 'start' ? 'Opening' : 'Closing'} odometer (km) · Optional</Text><TextInput accessibilityLabel={`${endpointEvent === 'start' ? 'Opening' : 'Closing'} odometer kilometers`} keyboardType="decimal-pad" value={endpointOdometer} onChangeText={setEndpointOdometer} style={styles.input} placeholder="Dashboard reading" /></View> : null}
            <View style={styles.formActions}><Pressable disabled={savingEndpoint} onPress={() => setEndpointEvent(null)}><Text style={styles.smallAction}>Cancel</Text></Pressable><Pressable accessibilityRole="button" disabled={savingEndpoint} onPress={() => void saveEndpointEvent()}><Text style={styles.smallAction}>{savingEndpoint ? 'Saving…' : 'Save event'}</Text></Pressable></View>
          </ScrollView>
        </View></SafeAreaView>
      </Modal>
    </View>
  );
}

function DayFields({ initial, initialStops, defaultDayNumber, defaultTravelDate, onSave, onCancel }: { initial?: JourneyDay; initialStops: JourneyDayStop[]; defaultDayNumber: number; defaultTravelDate: string; onSave: (value: { dayNumber: string; travelDate: string; travelTime: string; plannedKilometers: string; actualKilometers: string; stops: { id?: string; placeName: string; isDetour?: boolean }[] }) => void; onCancel: () => void }) {
  const [dayNumber, setDayNumber] = useState(String(initial?.dayNumber ?? defaultDayNumber));
  const [travelDate, setTravelDate] = useState(initial?.travelDate ?? defaultTravelDate);
  const [travelTime, setTravelTime] = useState(initial?.travelTime ?? localClockTime());
  const [stops, setStops] = useState<{ id?: string; placeName: string; isDetour?: boolean }[]>(initialStops.length ? initialStops.map((stop) => ({ id: stop.id, placeName: stop.placeName, isDetour: stop.isDetour })) : [...(initial?.startDestination ? [{ placeName: initial.startDestination }] : []), ...(initial?.endDestination && initial.endDestination !== initial.startDestination ? [{ placeName: initial.endDestination }] : [])]);
  const [plannedKilometers, setPlannedKilometers] = useState(initial?.plannedKilometers?.toString() ?? '');
  const actualKilometers = initial?.actualKilometers?.toString() ?? '';
  const moveStop = (index: number, direction: number) => setStops((current) => { const next = [...current]; const target = index + direction; if (target < 0 || target >= next.length) return current; [next[index], next[target]] = [next[target]!, next[index]!]; return next; });
  return <><Field label="Day number" value={dayNumber} onChangeText={setDayNumber} keyboardType="numeric" /><View style={styles.field}><Text style={styles.label}>Travel date and time</Text><CalendarDateField label="travel date and time" value={travelDate} onChange={setTravelDate} timeValue={travelTime} onTimeChange={setTravelTime} /></View><Text style={styles.label}>Places in order</Text>{stops.map((stop, index) => <View key={stop.id ?? `new-${index}`} style={styles.stopEdit}><View style={styles.stopFieldRow}><TextInput accessibilityLabel={`Place ${index + 1}`} placeholder={`Place ${index + 1}`} value={stop.placeName} onChangeText={(value) => setStops((current) => current.map((item, i) => i === index ? { ...item, placeName: value } : item))} style={[styles.input, styles.stopInput]} /><Pressable accessibilityRole="button" accessibilityLabel={`Remove place ${index + 1}`} onPress={() => setStops((current) => current.filter((_, i) => i !== index))} style={styles.removeStop}><Text style={styles.removeStopText}>×</Text></Pressable></View><View style={styles.inline}><Pressable accessibilityRole="button" accessibilityLabel={`Move place ${index + 1} up`} onPress={() => moveStop(index, -1)}><Text style={styles.smallAction}>↑</Text></Pressable><Pressable accessibilityRole="button" accessibilityLabel={`Move place ${index + 1} down`} onPress={() => moveStop(index, 1)}><Text style={styles.smallAction}>↓</Text></Pressable></View></View>)}<Pressable accessibilityRole="button" onPress={() => setStops((current) => [...current, { placeName: '' }])} style={styles.addItem}><Text style={styles.smallAction}>＋ Add place</Text></Pressable><Field label="Planned distance (km)" value={plannedKilometers} onChangeText={setPlannedKilometers} keyboardType="decimal-pad" /><FormActions onCancel={onCancel} onSave={() => onSave({ dayNumber, travelDate, travelTime, plannedKilometers, actualKilometers, stops })} /></>;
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

function formatLocalDateTime(timestamp: string): string {
  return new Date(timestamp).toLocaleString([], { year: 'numeric', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
}

function formatElapsed(seconds: number): string { const total = Math.floor(seconds / 60); const hours = Math.floor(total / 60); const minutes = total % 60; return hours ? `${hours}h ${minutes}m` : `${minutes}m`; }

type PlaceTimelineEntry = { type: 'place'; position: number; timeMinutes?: number; stop: JourneyDayStop };
type ActivityTimelineEntry = { type: 'item'; position: number; timeMinutes?: number; item: ItineraryItem };

function makeTimelineEntries(stops: JourneyDayStop[], items: ItineraryItem[]): Array<PlaceTimelineEntry | ActivityTimelineEntry> {
  const placeEntries: PlaceTimelineEntry[] = stops.map((stop) => ({
    type: 'place',
    position: stop.position,
    ...(timestampMinutes(stop.arrivedAt ?? stop.departedAt) !== undefined ? { timeMinutes: timestampMinutes(stop.arrivedAt ?? stop.departedAt) } : {}),
    stop,
  }));
  const activityEntries: ActivityTimelineEntry[] = items.map((item) => ({
    type: 'item',
    position: item.position,
    ...(clockMinutes(item.plannedStartTime) !== undefined ? { timeMinutes: clockMinutes(item.plannedStartTime) } : {}),
    item,
  }));
  return mergeTimelineEntries(placeEntries, activityEntries);
}

function timestampMinutes(value?: string): number | undefined {
  if (!value) return undefined;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? undefined : date.getHours() * 60 + date.getMinutes();
}

function clockMinutes(value?: string): number | undefined {
  const match = /^(\d{2}):(\d{2})$/.exec(value ?? '');
  return match ? Number(match[1]) * 60 + Number(match[2]) : undefined;
}


const styles = StyleSheet.create({
  fullscreen: { ...StyleSheet.absoluteFill, backgroundColor: COLORS.canvas, zIndex: 2 },
  stopEdit: { marginBottom: 10 }, stopFieldRow: { alignItems: 'center', flexDirection: 'row', gap: 8 }, stopInput: { flex: 1 }, removeStop: { alignItems: 'center', backgroundColor: COLORS.softDanger, borderRadius: 18, height: 36, justifyContent: 'center', width: 36 }, removeStopText: { color: COLORS.danger, fontSize: 23, fontWeight: '500', lineHeight: 27 },
  timelineRow: { flexDirection: 'row', minHeight: 76 }, timelineRail: { alignItems: 'center', marginRight: 12, width: 18 }, timelineDot: { backgroundColor: COLORS.muted, borderColor: COLORS.white, borderRadius: 9, borderWidth: 3, height: 18, width: 18, zIndex: 1 }, timelineDotDone: { backgroundColor: '#39845A' }, timelineDotOngoing: { backgroundColor: COLORS.terracotta }, timelineDotActivity: { backgroundColor: COLORS.gold }, timelineLine: { backgroundColor: COLORS.line, flex: 1, marginTop: -1, width: 2 }, timelineContent: { borderBottomColor: COLORS.line, borderBottomWidth: 1, flex: 1, paddingBottom: 12 }, timelineHead: { alignItems: 'center', flexDirection: 'row', gap: 8 }, timelineActions: { justifyContent: 'flex-end', marginTop: 8 }, statusText: { color: COLORS.muted, fontSize: 9, fontWeight: '800', letterSpacing: 0.8, marginTop: 4 }, statusDone: { color: '#39845A' }, statusOngoing: { color: COLORS.terracotta }, detourBadge: { alignSelf: 'flex-start', backgroundColor: COLORS.softTerracotta, borderRadius: 5, color: COLORS.terracotta, fontSize: 8, fontWeight: '800', marginTop: 3, overflow: 'hidden', paddingHorizontal: 5, paddingVertical: 2 }, detourAction: { alignSelf: 'flex-start', backgroundColor: COLORS.softTerracotta, borderRadius: 9, marginVertical: 8, paddingHorizontal: 12, paddingVertical: 9 }, detailsLink: { color: COLORS.terracotta, fontSize: 11, fontWeight: '800' }, legMetric: { color: COLORS.terracotta, fontSize: 10, fontWeight: '700', marginLeft: 30, marginVertical: 5 }, costTotal: { color: COLORS.ink, fontSize: 12, fontWeight: '700', marginTop: 6 },
  root: { backgroundColor: COLORS.canvas, flex: 1 }, content: { padding: 22, paddingBottom: 40 }, back: { color: COLORS.terracotta, fontSize: 14, fontWeight: '700', marginBottom: 24 }, eyebrow: { color: COLORS.terracotta, fontSize: 10, fontWeight: '800', letterSpacing: 1.5 }, title: { color: COLORS.ink, fontSize: 29, fontWeight: '800', marginTop: 6 }, subtitle: { color: COLORS.secondary, fontSize: 14, marginTop: 5, marginBottom: 22 }, notice: { backgroundColor: COLORS.softDanger, borderRadius: 10, color: COLORS.danger, marginBottom: 12, padding: 12 }, state: { alignItems: 'center', backgroundColor: COLORS.white, borderRadius: 16, padding: 24 }, body: { color: COLORS.secondary, fontSize: 13, lineHeight: 19, marginTop: 5 }, empty: { alignItems: 'center', backgroundColor: COLORS.white, borderRadius: 16, padding: 24 }, sectionTitle: { color: COLORS.ink, fontSize: 17, fontWeight: '800' }, action: { color: COLORS.terracotta, fontWeight: '700', marginTop: 15 }, dayCard: { backgroundColor: COLORS.white, borderColor: COLORS.line, borderRadius: 16, borderWidth: 1, marginBottom: 13, padding: 15 }, endpointCard: { backgroundColor: COLORS.canvas, borderColor: COLORS.line, borderRadius: 12, borderWidth: 1, marginTop: 12, padding: 12 }, endpointLabel: { color: COLORS.gold, fontSize: 10, fontWeight: '800', letterSpacing: 1 }, endpointAction: { alignSelf: 'flex-start', paddingTop: 10 }, dayHead: { alignItems: 'flex-start', flexDirection: 'row' }, dayTitle: { color: COLORS.ink, fontSize: 16, fontWeight: '800' }, inline: { alignItems: 'center', flexDirection: 'row', gap: 12 }, smallAction: { color: COLORS.terracotta, fontSize: 12, fontWeight: '800' }, delete: { color: COLORS.danger, fontSize: 12, fontWeight: '700' }, distance: { borderBottomColor: COLORS.line, borderBottomWidth: 1, color: COLORS.muted, fontSize: 11, marginTop: 10, paddingBottom: 11 }, itemRow: { alignItems: 'flex-start', borderBottomColor: COLORS.line, borderBottomWidth: 1, flexDirection: 'row', gap: 10, paddingVertical: 12 }, itemDot: { backgroundColor: COLORS.terracotta, borderRadius: 4, height: 8, marginTop: 5, width: 8 }, itemKind: { color: COLORS.gold, fontSize: 9, fontWeight: '800', letterSpacing: 0.8 }, itemTitle: { color: COLORS.ink, fontSize: 14, fontWeight: '700', marginTop: 3 }, addItem: { alignItems: 'center', paddingTop: 13 }, addDay: { alignItems: 'center', backgroundColor: COLORS.terracotta, borderRadius: 13, marginTop: 8, paddingVertical: 15 }, addDayText: { color: COLORS.white, fontSize: 14, fontWeight: '800' }, modalRoot: { flex: 1, justifyContent: 'flex-end' }, backdrop: { ...StyleSheet.absoluteFill, backgroundColor: '#00000066' }, sheet: { backgroundColor: COLORS.canvas, borderTopLeftRadius: 22, borderTopRightRadius: 22, maxHeight: '92%', padding: 22, paddingBottom: 30 }, formTitle: { color: COLORS.ink, fontSize: 20, fontWeight: '800', marginBottom: 16 }, formError: { backgroundColor: COLORS.softDanger, borderRadius: 8, color: COLORS.danger, fontSize: 13, marginBottom: 12, padding: 10 }, field: { marginBottom: 12 }, label: { color: COLORS.secondary, fontSize: 12, fontWeight: '700', marginBottom: 6 }, input: { backgroundColor: COLORS.white, borderColor: COLORS.line, borderRadius: 10, borderWidth: 1, color: COLORS.ink, minHeight: 45, paddingHorizontal: 12, paddingVertical: 10 }, multiline: { minHeight: 76, textAlignVertical: 'top' }, formActions: { flexDirection: 'row', gap: 10, marginTop: 8 }, cancelButton: { alignItems: 'center', borderColor: COLORS.line, borderRadius: 11, borderWidth: 1, flex: 1, paddingVertical: 14 }, cancelText: { color: COLORS.secondary, fontWeight: '700' }, saveButton: { alignItems: 'center', backgroundColor: COLORS.terracotta, borderRadius: 11, flex: 1, paddingVertical: 14 }, saveText: { color: COLORS.white, fontWeight: '800' }, kindWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 7, marginBottom: 14 }, kindChoice: { borderColor: COLORS.line, borderRadius: 9, borderWidth: 1, paddingHorizontal: 10, paddingVertical: 8 }, kindSelected: { backgroundColor: COLORS.softTerracotta, borderColor: COLORS.terracotta }, kindText: { color: COLORS.secondary, fontSize: 11, fontWeight: '700' }, kindTextSelected: { color: COLORS.terracotta },
});



