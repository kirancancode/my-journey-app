import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { DeleteJourneyResult, DuplicateJourneyResult, TransitionJourneyResult } from '../../application/journeys';
import { allowedLifecycleTransitions, type JourneyLifecycle, type JourneySummary } from '../../domain/journey';
import { COLORS, MODE_LABELS } from './journeyStyles';
import { summarizeJourneyFuel, type AccessoryRecord, type FuelRecord, type MaintenanceRecord, type Vehicle } from '../../domain/vehicle';
import { saveVehicleEvent, type VehicleEventKind, type VehicleEventValues } from '../../application/vehicles';
import { EventFields } from '../vehicles/VehicleManagementScreen';
import { formatMinorAmount } from '../../domain/money';
import type { VehicleRepository } from '../../infrastructure/sqlite/SQLiteVehicleRepository';
import type { ItineraryRepository } from '../../infrastructure/sqlite/SQLiteItineraryRepository';
import type { TrackingRepository } from '../../infrastructure/sqlite/SQLiteTrackingRepository';
import { summarizePlannedLegs } from '../../domain/itinerary';
import { summarizeTrackDistance } from '../../domain/itineraryMetrics';

interface Props {
  journey: JourneySummary;
  vehicles: VehicleRepository;
  itinerary: ItineraryRepository;
  tracking: TrackingRepository;
  onEdit: () => void;
  onItinerary: () => void;
  onExpenses: () => void;
  onJournal: () => void;
  onRoutes: () => void;
  onMedia: () => void;
  onTracking: () => void;
  onExport: () => void;
  onDuplicate: () => Promise<DuplicateJourneyResult>;
  onDelete: () => Promise<DeleteJourneyResult>;
  onTransition: (next: JourneyLifecycle) => Promise<TransitionJourneyResult>;
  onChanged: () => void;
}

export function JourneyDetailsScreen(props: Props) {
  const { journey } = props;
  const [busy, setBusy] = useState(false);
  const [fuel, setFuel] = useState<FuelRecord[]>([]);
  const [maintenance, setMaintenance] = useState<MaintenanceRecord[]>([]);
  const [accessories, setAccessories] = useState<AccessoryRecord[]>([]);
  const [vehicleError, setVehicleError] = useState(false);
  const [vehicleLoading, setVehicleLoading] = useState(false);
  const [vehicleRetry, setVehicleRetry] = useState(0);
  const [vehicle, setVehicle] = useState<Vehicle>();
  const [eventKind, setEventKind] = useState<Exclude<VehicleEventKind, 'odometer'> | null>(null);
  const [eventError, setEventError] = useState('');
  const [eventBusy, setEventBusy] = useState(false);
  const [planned, setPlanned] = useState<{ kilometers?: number; minutes?: number }>({});
  const [gpsKilometers, setGpsKilometers] = useState<number>();
  const [totalsError, setTotalsError] = useState(false);
  const [totalsRetry, setTotalsRetry] = useState(0);
  useEffect(() => {
    let active = true;
    setPlanned({}); setGpsKilometers(undefined); setTotalsError(false);
    Promise.all([props.itinerary.listDays(journey.id), props.tracking.listSessions(journey.id)])
      .then(async ([days, sessions]) => ({ stops: (await Promise.all(days.map((day) => props.itinerary.listStops(day.id)))).flat(), sessions }))
      .then(({ stops, sessions }) => { if (active) { setPlanned(summarizePlannedLegs(stops)); setGpsKilometers(summarizeTrackDistance(sessions)); } })
      .catch(() => { if (active) setTotalsError(true); });
    return () => { active = false; };
  }, [journey.id, props.itinerary, props.tracking, totalsRetry]);
  useEffect(() => {
    let active = true;
    setFuel([]); setMaintenance([]); setAccessories([]); setVehicle(undefined); setVehicleError(false);
    if (!journey.vehicleId) { setVehicleLoading(false); return () => { active = false; }; }
    setVehicleLoading(true);
    Promise.all([props.vehicles.getVehicle(journey.vehicleId), props.vehicles.listFuel(journey.vehicleId), props.vehicles.listMaintenance(journey.vehicleId), props.vehicles.listAccessories(journey.vehicleId)])
      .then(([vehicleRow, fuelRows, maintenanceRows, accessoryRows]) => {
        if (!vehicleRow) throw new Error('Vehicle not found');
        if (active) { setVehicle(vehicleRow); setFuel(fuelRows); setMaintenance(maintenanceRows.filter((record) => record.journeyId === journey.id)); setAccessories(accessoryRows.filter((record) => record.journeyId === journey.id)); }
      })
      .catch(() => { if (active) setVehicleError(true); })
      .finally(() => { if (active) setVehicleLoading(false); });
    return () => { active = false; };
  }, [journey.id, journey.vehicleId, props.vehicles, vehicleRetry]);
  const fuelSummary = summarizeJourneyFuel(fuel, journey.id);
  const transitions = allowedLifecycleTransitions(journey.lifecycle);
  const displayLifecycle = journey.displayLifecycle ?? journey.lifecycle;
  const mode = journey.vehicleMode ?? journey.mode;
  const saveEvent = async (values: VehicleEventValues) => {
    if (!journey.vehicleId || !eventKind || eventBusy) return;
    setEventBusy(true); setEventError('');
    try {
      const result = await saveVehicleEvent(props.vehicles, journey.vehicleId, eventKind, { ...values, journeyId: journey.id });
      if (!result.ok) { setEventError(result.message ?? 'The vehicle record could not be saved.'); return; }
      setEventKind(null);
      setVehicleRetry((value) => value + 1);
    } finally { setEventBusy(false); }
  };

  const changeStatus = () => Alert.alert('Change journey status', `Current status: ${displayLifecycle}`, [
    { text: 'Cancel', style: 'cancel' },
    ...transitions.map((next) => ({ text: next === 'archived' ? 'Archive' : `Mark ${next}`, style: next === 'archived' ? 'destructive' as const : 'default' as const, onPress: () => {
      const apply = async () => {
        setBusy(true);
        const result = await props.onTransition(next);
        setBusy(false);
        if (result.ok) props.onChanged();
        else Alert.alert('Could not change status', result.kind === 'not-found-or-stale' ? 'This journey changed or is no longer available. Refresh and try again.' : 'Please try again.');
      };
      if (next === 'archived') Alert.alert('Archive this journey?', 'It will stay in your journey list and can no longer change status.', [{ text: 'Cancel', style: 'cancel' }, { text: 'Archive', style: 'destructive', onPress: () => void apply() }]);
      else void apply();
    } })),
  ]);

  const duplicate = () => Alert.alert('Duplicate this journey?', 'A new Draft will copy its basic details. It will not copy itinerary, routes, expenses, journal entries, media, GPS history, or vehicle association.', [
    { text: 'Cancel', style: 'cancel' }, { text: 'Duplicate', onPress: () => { void (async () => { setBusy(true); const result = await props.onDuplicate(); setBusy(false); if (!result.ok) Alert.alert('Could not duplicate journey', 'Please try again.'); else Alert.alert('Journey duplicated', `${result.journey.title} was created as a Draft.`); })(); } },
  ]);
  const remove = () => Alert.alert('Delete this journey permanently?', 'Its itinerary, routes, expenses, journal entries, GPS history, and media associations will be removed. Original gallery files will not be deleted.', [
    { text: 'Cancel', style: 'cancel' }, { text: 'Delete', style: 'destructive', onPress: () => { void (async () => { setBusy(true); const result = await props.onDelete(); setBusy(false); if (!result.ok) Alert.alert('Could not delete journey', 'Your saved data was not changed. Please try again.'); else props.onChanged(); })(); } },
  ]);

  return <ScrollView contentContainerStyle={styles.screen}>
    <Text style={styles.eyebrow}>JOURNEY DETAILS</Text>
    <View style={styles.hero}>
      <View style={styles.icon}><Text style={styles.iconText}>{modeIcons[mode] ?? '✦'}</Text></View>
      <Text style={styles.title}>{journey.title}</Text>
      <Text style={styles.subtitle}>{MODE_LABELS[mode]}{journey.vehicleName ? ` · ${journey.vehicleName}` : ''}</Text>
      <View style={styles.status}><Text style={styles.statusText}>{displayLifecycle}</Text></View>
      {journey.description ? <Text style={styles.description}>{journey.description}</Text> : null}
    </View>
    <View style={styles.summary}>
      <SummaryItem label="Date" value={formatDates(journey)} />
      <SummaryItem label="GPS tracking time" value={journey.totalDurationSeconds == null ? '—' : formatDuration(journey.totalDurationSeconds)} />
      {journey.elapsedSeconds !== undefined ? <SummaryItem label="Started–Reached" value={formatDuration(journey.elapsedSeconds)} /> : null}
    </View>
    {totalsError ? <Pressable accessibilityRole="button" onPress={() => setTotalsRetry((value) => value + 1)}><Text accessibilityRole="alert" style={vehicleRecordStyle}>Journey totals could not be loaded. Tap to retry.</Text></Pressable> : planned.kilometers !== undefined || planned.minutes !== undefined || gpsKilometers !== undefined ? <View style={styles.summary}>
      <SummaryItem label="Planned legs" value={[planned.kilometers !== undefined ? `${planned.kilometers.toFixed(1)} km` : undefined, planned.minutes !== undefined ? formatDuration(planned.minutes * 60) : undefined].filter(Boolean).join(' · ') || '—'} />
      <SummaryItem label="Actual GPS distance" value={gpsKilometers === undefined ? '—' : `${gpsKilometers.toFixed(1)} km`} />
    </View> : null}
    {journey.openingOdometerKm !== undefined || journey.closingOdometerKm !== undefined ? <View style={styles.summary}>
      <SummaryItem label="Opening odometer" value={journey.openingOdometerKm === undefined ? '—' : `${journey.openingOdometerKm} km`} />
      <SummaryItem label="Closing odometer" value={journey.closingOdometerKm === undefined ? '—' : `${journey.closingOdometerKm} km`} />
      <SummaryItem label="Odometer distance" value={journey.openingOdometerKm === undefined || journey.closingOdometerKm === undefined ? '—' : `${(journey.closingOdometerKm - journey.openingOdometerKm).toFixed(1)} km`} />
    </View> : null}
    {journey.vehicleId ? <>
      <Text style={styles.section}>Vehicle records</Text>
      {vehicleLoading ? <ActivityIndicator color={COLORS.terracotta} /> : vehicleError ? <View><Text accessibilityRole="alert">Vehicle records could not be loaded.</Text><Pressable accessibilityRole="button" onPress={() => setVehicleRetry((value) => value + 1)}><Text style={styles.actionLabel}>Try again</Text></Pressable></View> : <View style={styles.actions}>
        <Text style={vehicleRecordStyle}>Fuel purchased: {Number(fuelSummary.liters.toFixed(2))} L{Object.entries(fuelSummary.spend).map(([currency, amount]) => ` · ${formatMinorAmount(amount, currency)} ${currency}`).join('')}</Text>
        {maintenance.map((record) => <Text key={record.id} style={vehicleRecordStyle}>Service · {record.servicedOn} · {record.description}{record.amountMinor !== undefined && record.currencyCode ? ` · ${formatMinorAmount(record.amountMinor, record.currencyCode)} ${record.currencyCode}` : ''}</Text>)}
        {accessories.map((record) => <Text key={record.id} style={vehicleRecordStyle}>Accessory · {record.purchasedOn} · {record.description}{record.amountMinor !== undefined && record.currencyCode ? ` · ${formatMinorAmount(record.amountMinor, record.currencyCode)} ${record.currencyCode}` : ''}</Text>)}
        {journey.lifecycle !== 'archived' && vehicle && !vehicle.archived ? <>
          {vehicle.mode === 'car' || vehicle.mode === 'motorcycle' ? <Action icon="＋" label="Add fuel purchase" onPress={() => { setEventError(''); setEventKind('fuel'); }} /> : null}
          <Action icon="＋" label="Add service or repair" onPress={() => { setEventError(''); setEventKind('maintenance'); }} />
          <Action icon="＋" label="Add accessory" onPress={() => { setEventError(''); setEventKind('accessory'); }} />
        </> : null}
      </View>}
    </> : null}
    <Text style={styles.section}>Journey tools</Text>
    <View style={styles.actions}>
      <Action icon="▤" label="Itinerary" onPress={props.onItinerary} />
      <Action icon="⌖" label="Journey map" onPress={props.onRoutes} />
      <Action icon="◷" label="GPS tracking" onPress={props.onTracking} />
      <Action icon="$" label="Expenses" onPress={props.onExpenses} />
      <Action icon="✎" label="Journal" onPress={props.onJournal} />
      <Action icon="▧" label="Photos & videos" onPress={props.onMedia} />
      <Action icon="⇧" label="Export journey" onPress={props.onExport} />
    </View>
    <View style={styles.manageIcons}>
      {journey.lifecycle !== 'archived' ? <IconAction icon="✎" label="Edit" onPress={props.onEdit} /> : null}
      {transitions.length ? <IconAction icon="↻" label="Status" onPress={changeStatus} /> : null}
      <IconAction icon="▣" label="Duplicate" onPress={duplicate} />
      <IconAction icon="⌫" label="Delete" danger onPress={remove} />
    </View>
    {busy ? <View style={styles.busy}><ActivityIndicator color={COLORS.terracotta} /><Text style={styles.busyText}>Saving…</Text></View> : null}
    <Modal animationType="slide" transparent visible={eventKind !== null} onRequestClose={() => { if (!eventBusy) setEventKind(null); }}>
      <SafeAreaView style={styles.modal}><View style={styles.sheet}><ScrollView keyboardShouldPersistTaps="handled">
        {eventKind ? <EventFields key={eventKind} kind={eventKind} journeys={[]} fixedJourneyId={journey.id} error={eventError} busy={eventBusy} onCancel={() => setEventKind(null)} onSubmit={(values) => void saveEvent(values)} /> : null}
      </ScrollView></View></SafeAreaView>
    </Modal>
  </ScrollView>;
}

function Action({ icon, label, onPress }: { icon: string; label: string; onPress: () => void }) { return <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [styles.action, pressed && styles.pressed]}><Text style={styles.actionIcon}>{icon}</Text><Text style={styles.actionLabel}>{label}</Text><Text style={styles.chevron}>›</Text></Pressable>; }
function IconAction({ icon, label, onPress, danger = false }: { icon: string; label: string; onPress: () => void; danger?: boolean }) { return <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={styles.iconAction}><Text style={[styles.iconActionGlyph, danger && styles.danger]}>{icon}</Text><Text style={[styles.iconActionLabel, danger && styles.danger]}>{label}</Text></Pressable>; }
function ManageAction({ label, onPress, danger = false }: { label: string; onPress: () => void; danger?: boolean }) { return <Pressable accessibilityRole="button" onPress={onPress} style={styles.manageAction}><Text style={[styles.manageText, danger && styles.danger]}>{label}</Text><Text style={styles.chevron}>›</Text></Pressable>; }
function SummaryItem({ label, value }: { label: string; value: string }) { return <View style={styles.summaryItem}><Text style={styles.summaryValue}>{value}</Text><Text style={styles.summaryLabel}>{label}</Text></View>; }
function formatDates(journey: JourneySummary) { const start = journey.journeyStartDate ?? journey.plannedStartDate; if (!start) return 'Not set'; const withTime = journey.journeyStartTime ? `${start} · ${journey.journeyStartTime}` : start; return journey.journeyEndDate && journey.journeyEndDate !== start ? `${withTime} – ${journey.journeyEndDate}` : withTime; }
function formatDuration(seconds: number) { const h = Math.floor(seconds / 3600); const m = Math.floor((seconds % 3600) / 60); return h ? `${h}h ${m}m` : `${m}m`; }
const modeIcons: Record<string, string> = { motorcycle: '🏍️', car: '🚗', bicycle: '🚲', walking: '🚶', public_transportation: '🚌', other: '✦' };
const vehicleRecordStyle = { color: COLORS.ink, fontSize: 13, paddingHorizontal: 15, paddingVertical: 10 } as const;
const styles = StyleSheet.create({ modal: { backgroundColor: '#00000066', flex: 1, justifyContent: 'flex-end' }, sheet: { backgroundColor: COLORS.canvas, borderTopLeftRadius: 22, borderTopRightRadius: 22, maxHeight: '92%', padding: 22 }, screen: { backgroundColor: COLORS.canvas, flexGrow: 1, padding: 20, paddingTop: 24, paddingBottom: 32 }, eyebrow: { color: COLORS.terracotta, fontSize: 10, fontWeight: '800', letterSpacing: 1.5, marginBottom: 13 }, hero: { alignItems: 'center', backgroundColor: COLORS.white, borderColor: COLORS.line, borderRadius: 20, borderWidth: 1, padding: 20 }, icon: { alignItems: 'center', backgroundColor: COLORS.softTerracotta, borderRadius: 24, height: 58, justifyContent: 'center', width: 58 }, iconText: { fontSize: 30 }, title: { color: COLORS.ink, fontSize: 24, fontWeight: '800', marginTop: 12, textAlign: 'center' }, subtitle: { color: COLORS.secondary, fontSize: 13, marginTop: 5 }, status: { backgroundColor: COLORS.softGold, borderRadius: 8, marginTop: 10, paddingHorizontal: 10, paddingVertical: 5 }, statusText: { color: COLORS.gold, fontSize: 10, fontWeight: '800', textTransform: 'capitalize' }, description: { color: COLORS.secondary, fontSize: 13, lineHeight: 20, marginTop: 13, textAlign: 'center' }, summary: { backgroundColor: COLORS.white, borderColor: COLORS.line, borderRadius: 16, borderWidth: 1, flexDirection: 'row', marginTop: 12, paddingVertical: 15 }, summaryItem: { alignItems: 'center', flex: 1, paddingHorizontal: 5 }, summaryValue: { color: COLORS.ink, fontSize: 13, fontWeight: '800', textAlign: 'center' }, summaryLabel: { color: COLORS.muted, fontSize: 10, marginTop: 5 }, section: { color: COLORS.ink, fontSize: 17, fontWeight: '800', marginBottom: 10, marginTop: 22 }, actions: { backgroundColor: COLORS.white, borderColor: COLORS.line, borderRadius: 16, borderWidth: 1, overflow: 'hidden' }, action: { alignItems: 'center', borderBottomColor: COLORS.line, borderBottomWidth: 1, flexDirection: 'row', minHeight: 54, paddingHorizontal: 15 }, pressed: { opacity: 0.7 }, actionIcon: { color: COLORS.terracotta, fontSize: 19, fontWeight: '800', textAlign: 'center', width: 32 }, actionLabel: { color: COLORS.ink, flex: 1, fontSize: 14, fontWeight: '700', marginLeft: 9 }, chevron: { color: COLORS.muted, fontSize: 23 }, manageIcons: { flexDirection: 'row', justifyContent: 'center', gap: 12, marginTop: 12 }, iconAction: { alignItems: 'center', backgroundColor: COLORS.white, borderColor: COLORS.line, borderRadius: 12, borderWidth: 1, minWidth: 64, paddingHorizontal: 10, paddingVertical: 9 }, iconActionGlyph: { color: COLORS.terracotta, fontSize: 21, fontWeight: '800' }, iconActionLabel: { color: COLORS.secondary, fontSize: 9, fontWeight: '700', marginTop: 4 }, manage: { backgroundColor: COLORS.white, borderColor: COLORS.line, borderRadius: 16, borderWidth: 1, overflow: 'hidden' }, manageAction: { alignItems: 'center', borderBottomColor: COLORS.line, borderBottomWidth: 1, flexDirection: 'row', justifyContent: 'space-between', minHeight: 51, paddingHorizontal: 15 }, manageText: { color: COLORS.ink, fontSize: 14, fontWeight: '600' }, danger: { color: COLORS.danger }, busy: { alignItems: 'center', flexDirection: 'row', justifyContent: 'center', marginTop: 14 }, busyText: { color: COLORS.secondary, fontSize: 12, marginLeft: 8 } });

