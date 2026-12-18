import { useCallback, useEffect, useState } from 'react';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ActivityIndicator, Alert, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import type { JourneyRepository } from '../../application/journeys';
import { archiveVehicle, createVehicle, linkJourneyVehicle, saveVehicleEvent, updateVehicle, type VehicleEventKind, type VehicleEventValues } from '../../application/vehicles';
import { calculateFuelEfficiency, VEHICLE_MODES, type AccessoryRecord, type FuelRecord, type MaintenanceRecord, type OdometerRecord, type Vehicle, type VehicleMode } from '../../domain/vehicle';
import { formatMinorAmount } from '../../domain/money';
import { localCalendarDate, localClockTime } from '../../domain/dates';
import type { VehicleRepository } from '../../infrastructure/sqlite/SQLiteVehicleRepository';
import { COLORS } from '../journeys/journeyStyles';
import { CalendarDateField } from '../shared/CalendarDateField';

interface Props { repository: VehicleRepository; journeys: JourneyRepository; onBack: () => void }
type VehicleForm = { name: string; mode: VehicleMode | ''; make: string; model: string; identifier: string };
type EventKind = VehicleEventKind;
const MODE_NAMES: Record<VehicleMode, string> = { motorcycle: 'Motorcycle', car: 'Car', bicycle: 'Bicycle', other: 'Other' };

export function VehicleManagementScreen({ repository, journeys, onBack }: Props) {
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [journeyRows, setJourneyRows] = useState<Awaited<ReturnType<JourneyRepository['list']>>>([]);
  const [selected, setSelected] = useState<Vehicle | null>(null);
  const [odometer, setOdometer] = useState<OdometerRecord[]>([]);
  const [fuel, setFuel] = useState<FuelRecord[]>([]);
  const [maintenance, setMaintenance] = useState<MaintenanceRecord[]>([]);
  const [accessories, setAccessories] = useState<AccessoryRecord[]>([]);
  const [journeyKilometers, setJourneyKilometers] = useState(0);
  const [form, setForm] = useState<VehicleForm | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [eventKind, setEventKind] = useState<EventKind | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const [allVehicles, allJourneys] = await Promise.all([repository.listVehicles(true), journeys.list()]);
      setVehicles(allVehicles); setJourneyRows(allJourneys);
      if (selected) {
        const current = allVehicles.find((item) => item.id === selected.id);
        if (!current) setSelected(null);
        else if (JSON.stringify(current) !== JSON.stringify(selected)) setSelected(current);
        if (current) {
          const [odometerRows, fuelRows, serviceRows, accessoryRows, kilometers] = await Promise.all([repository.listOdometer(current.id), repository.listFuel(current.id), repository.listMaintenance(current.id), repository.listAccessories(current.id), repository.journeyKilometers(current.id)]);
          setOdometer(odometerRows); setFuel(fuelRows); setMaintenance(serviceRows); setAccessories(accessoryRows); setJourneyKilometers(kilometers);
        }
      }
    } catch { setError('Vehicle data could not be loaded. Your saved records are unchanged.'); }
    finally { setLoading(false); }
  }, [journeys, repository, selected]);

  useEffect(() => { void load(); }, [load]);

  const beginCreate = () => { setEditingId(null); setError(''); setForm({ name: '', mode: '', make: '', model: '', identifier: '' }); };
  const beginEdit = (vehicle: Vehicle) => { setEditingId(vehicle.id); setError(''); setForm({ name: vehicle.name, mode: vehicle.mode, make: vehicle.make ?? '', model: vehicle.model ?? '', identifier: vehicle.identifier ?? '' }); };

  const saveVehicle = async () => {
    if (!form || !form.mode || saving) return;
    setSaving(true); setError('');
    const result = editingId ? await updateVehicle(repository, editingId, form) : await createVehicle(repository, form);
    setSaving(false);
    if (!result.ok) { setError(result.message ?? 'Check the vehicle details and try again.'); return; }
    setForm(null); await load();
  };

  const saveEvent = async (kind: EventKind, values: VehicleEventValues) => {
    if (!selected) return;
    setSaving(true); setError('');
    const result = await saveVehicleEvent(repository, selected.id, kind, values);
    setSaving(false);
    if (!result.ok) { setError(result.message ?? 'Check the entered details and try again.'); return; }
    setEventKind(null); await load();
  };

  const openEvent = (kind: EventKind) => { setError(''); setEventKind(kind); };

  const selectVehicle = (vehicle: Vehicle) => { setSelected(vehicle); setError(''); };
  const changeArchive = (vehicle: Vehicle) => Alert.alert(vehicle.archived ? 'Restore this vehicle?' : 'Archive this vehicle?', vehicle.archived ? 'It will be available for new journey associations.' : 'Existing journeys and vehicle history will remain saved.', [
    { text: 'Cancel', style: 'cancel' },
    { text: vehicle.archived ? 'Restore' : 'Archive', onPress: () => { void archiveVehicle(repository, vehicle.id, !vehicle.archived).then(async (result) => { if (!result.ok) setError(result.message ?? 'The vehicle could not be changed.'); else await load(); }); } },
  ]);

  const activeVehicles = vehicles.filter((vehicle) => !vehicle.archived);
  const changeJourney = async (journeyId: string, vehicleId: string | null) => {
    const result = await linkJourneyVehicle(repository, journeyId, vehicleId);
    if (!result.ok) setError(result.message ?? 'The journey vehicle could not be updated.'); else await load();
  };

  return (
    <View style={styles.root}>
      <ScrollView contentContainerStyle={styles.content}>
        {selected ? <Pressable accessibilityRole="button" onPress={() => { setSelected(null); setError(''); }}><Text style={styles.back}>‹  Vehicles</Text></Pressable> : null}
        {selected ? (
          <>
            <Text style={styles.eyebrow}>VEHICLE HISTORY</Text><Text style={styles.title}>{selected.name}</Text>
            <Text style={styles.subtitle}>{[selected.make, selected.model].filter(Boolean).join(' ') || MODE_NAMES[selected.mode]}{selected.identifier ? ` · ${selected.identifier}` : ''}{selected.archived ? ' · Archived' : ''}</Text>
            <View style={styles.stat}><Text style={styles.statLabel}>Fuel efficiency</Text><Text style={styles.statValue}>{calculateFuelEfficiency(fuel) !== undefined ? `${calculateFuelEfficiency(fuel)} km/L` : 'Not enough readings'}</Text></View>
            <View style={[styles.stat, styles.distanceStat]}><Text style={styles.statLabel}>Recorded journey distance</Text><Text style={styles.statValue}>{journeyKilometers.toLocaleString()} km</Text></View>
            {!selected.archived ? <View style={styles.actions}>
              <Action label="＋ Odometer" onPress={() => openEvent('odometer')} />
              {selected.mode === 'car' || selected.mode === 'motorcycle' ? <Action label="＋ Fuel" onPress={() => openEvent('fuel')} /> : null}
              <Action label="＋ Service" onPress={() => openEvent('maintenance')} />
              <Action label="＋ Accessory" onPress={() => openEvent('accessory')} />
            </View> : null}
            <Text style={styles.section}>Odometer</Text>
            {odometer.length ? odometer.map((entry) => <History key={entry.id} title={`${entry.kilometers} km${entry.eventType === 'journey_start' ? ' · journey opening' : entry.eventType === 'journey_end' ? ' · journey closing' : ''}`} detail={`${entry.recordedOn}${entry.recordedTime ? ` · ${entry.recordedTime}` : ""}`} />) : <Text style={styles.body}>No odometer readings</Text>}
            <Text style={styles.section}>Fuel</Text>
            {fuel.length ? fuel.map((entry) => <History key={entry.id} title={`${entry.liters} L · ${entry.odometerKm} km`} detail={`${entry.recordedOn}${entry.recordedTime ? ` · ${entry.recordedTime}` : ""} · ${minorToMajor(entry.amountMinor, entry.currencyCode)} ${entry.currencyCode}`} />) : <Text style={styles.body}>No fuel entries</Text>}
            <Text style={styles.section}>Maintenance</Text>
            {maintenance.length ? maintenance.map((entry) => <History key={entry.id} title={entry.description} detail={`${entry.servicedOn}${entry.servicedTime ? ` · ${entry.servicedTime}` : ""}${entry.odometerKm !== undefined ? ` · ${entry.odometerKm} km` : ''}${entry.amountMinor !== undefined ? ` · ${minorToMajor(entry.amountMinor, entry.currencyCode ?? 'INR')} ${entry.currencyCode}` : ''}`} />) : <Text style={styles.body}>No service records</Text>}
            <Text style={styles.section}>Accessories</Text>
            {accessories.length ? accessories.map((entry) => <History key={entry.id} title={entry.description} detail={`${entry.purchasedOn}${entry.purchasedTime ? ` · ${entry.purchasedTime}` : ''}${entry.odometerKm !== undefined ? ` · ${entry.odometerKm} km` : ''}${entry.amountMinor !== undefined && entry.currencyCode ? ` · ${minorToMajor(entry.amountMinor, entry.currencyCode)} ${entry.currencyCode}` : ''}`} />) : <Text style={styles.body}>No accessory purchases</Text>}
          </>
        ) : (
          <>
            <View style={styles.headingRow}><View><Text style={styles.eyebrow}>YOUR GARAGE</Text><Text style={styles.title}>Vehicles</Text></View><Pressable accessibilityRole="button" onPress={beginCreate} style={styles.add}><Text style={styles.addText}>＋ Add</Text></Pressable></View>
            <Text style={styles.subtitle}>Keep vehicle details and service history on this device.</Text>
            {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
            {loading ? <ActivityIndicator color={COLORS.terracotta} /> : vehicles.length === 0 ? <View style={styles.empty}><Text style={styles.section}>No vehicles yet</Text><Text style={styles.body}>Add a vehicle to associate it with journeys and keep its history.</Text></View> : vehicles.map((vehicle) => (
              <View key={vehicle.id} style={styles.card}>
                <Pressable accessibilityRole="button" onPress={() => selectVehicle(vehicle)}><Text style={styles.vehicleName}>{vehicle.name}</Text><Text style={styles.body}>{MODE_NAMES[vehicle.mode]} · {[vehicle.make, vehicle.model].filter(Boolean).join(' ') || 'Make/model not set'}{vehicle.archived ? ' · Archived' : ''}</Text></Pressable>
                {!vehicle.archived ? <View style={styles.cardActions}><Pressable onPress={() => beginEdit(vehicle)}><Text style={styles.link}>Edit</Text></Pressable><Pressable onPress={() => changeArchive(vehicle)}><Text style={styles.link}>Archive</Text></Pressable></View> : <Pressable onPress={() => changeArchive(vehicle)}><Text style={styles.link}>Restore</Text></Pressable>}
              </View>
            ))}
            {journeyRows.length ? <><Text style={styles.section}>Journey vehicles</Text>{journeyRows.filter((journey) => journey.lifecycle !== 'archived').map((journey) => (
              <View key={journey.id} style={styles.journeyRow}><Text style={styles.journeyName}>{journey.title}</Text><ScrollView horizontal showsHorizontalScrollIndicator={false}><View style={styles.actions}><Pressable onPress={() => void changeJourney(journey.id, null)} style={[styles.chip, !journey.vehicleId && styles.chipSelected]}><Text style={styles.chipText}>None</Text></Pressable>{activeVehicles.map((vehicle) => <Pressable key={vehicle.id} onPress={() => void changeJourney(journey.id, vehicle.id)} style={[styles.chip, journey.vehicleId === vehicle.id && styles.chipSelected]}><Text style={styles.chipText}>{vehicle.name}</Text></Pressable>)}</View></ScrollView></View>
            ))}</> : null}
          </>
        )}
        {error && selected ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
        {selected && !selected.archived ? <Pressable onPress={() => beginEdit(selected)} style={styles.secondaryButton}><Text style={styles.link}>Edit vehicle details</Text></Pressable> : null}
      </ScrollView>
      <Modal animationType="slide" onRequestClose={() => { setForm(null); setEventKind(null); }} transparent visible={form !== null || eventKind !== null}>
        <SafeAreaView style={styles.modal}><Pressable accessibilityLabel="Close form" onPress={() => { setForm(null); setEventKind(null); setError(''); }} style={styles.backdrop} /><View style={styles.sheet}>
          <ScrollView keyboardShouldPersistTaps="handled">
            {form ? <VehicleFields initial={form} editing={Boolean(editingId)} error={error} busy={saving} onSave={(value) => setForm(value)} onSubmit={() => void saveVehicle()} onCancel={() => { setForm(null); setError(''); }} /> : eventKind && selected ? <EventFields key={eventKind} kind={eventKind} journeys={journeyRows.filter((journey) => journey.vehicleId === selected.id && journey.lifecycle !== 'archived')} error={error} busy={saving} onCancel={() => { setEventKind(null); setError(''); }} onSubmit={(values) => void saveEvent(eventKind, values)} /> : null}
          </ScrollView>
        </View></SafeAreaView>
      </Modal>
    </View>
  );
}

function VehicleFields({ initial, editing, error, busy, onSave, onSubmit, onCancel }: { initial: VehicleForm; editing: boolean; error: string; busy: boolean; onSave: (value: VehicleForm) => void; onSubmit: () => void; onCancel: () => void }) {
  const [value, setValue] = useState(initial);
  const update = (key: keyof VehicleForm, text: string) => { const next = { ...value, [key]: text }; setValue(next); onSave(next); };
  return <><Text style={styles.formTitle}>{editing ? 'Edit vehicle' : 'Add vehicle'}</Text><LabelField label="Vehicle name" value={value.name} onChangeText={(text) => update('name', text)} /><Text style={styles.label}>Type</Text><View style={styles.actions}>{VEHICLE_MODES.map((mode) => <Pressable key={mode} onPress={() => update('mode', mode)} style={[styles.chip, value.mode === mode && styles.chipSelected]}><Text style={styles.chipText}>{MODE_NAMES[mode]}</Text></Pressable>)}</View><LabelField label="Make" value={value.make} onChangeText={(text) => update('make', text)} /><LabelField label="Model" value={value.model} onChangeText={(text) => update('model', text)} /><LabelField label="Identifier" value={value.identifier} onChangeText={(text) => update('identifier', text)} />{error ? <Text style={styles.error}>{error}</Text> : null}<FormButtons busy={busy} onCancel={onCancel} onSubmit={onSubmit} /></>;
}

export function EventFields({ kind, journeys, fixedJourneyId, error, busy, onCancel, onSubmit }: { kind: EventKind; journeys: Awaited<ReturnType<JourneyRepository['list']>>; fixedJourneyId?: string; error: string; busy: boolean; onCancel: () => void; onSubmit: (values: VehicleEventValues) => void }) {
  const [date, setDate] = useState(localCalendarDate()); const [time, setTime] = useState(localClockTime()); const [km, setKm] = useState(''); const [liters, setLiters] = useState(''); const [amount, setAmount] = useState(''); const [currency, setCurrency] = useState('INR'); const [description, setDescription] = useState('');
  const [journeyId, setJourneyId] = useState(fixedJourneyId ?? '');
  const names = { odometer: 'Add odometer', fuel: 'Add fuel entry', maintenance: 'Add maintenance', accessory: 'Add accessory' };
  return <>
    <Text style={styles.formTitle}>{names[kind]}</Text>
    {kind !== 'odometer' && !fixedJourneyId ? <><Text style={styles.label}>Journey {kind === 'accessory' ? '(required)' : '(optional)'}</Text><View style={styles.actions}>
      {kind !== 'accessory' ? <Pressable accessibilityRole="button" accessibilityState={{ selected: !journeyId }} onPress={() => setJourneyId('')} style={[styles.chip, !journeyId && styles.chipSelected]}><Text style={styles.chipText}>None</Text></Pressable> : null}
      {journeys.map((journey) => <Pressable key={journey.id} accessibilityRole="button" accessibilityState={{ selected: journeyId === journey.id }} onPress={() => setJourneyId(journey.id)} style={[styles.chip, journeyId === journey.id && styles.chipSelected]}><Text style={styles.chipText}>{journey.title}</Text></Pressable>)}
      {!journeys.length ? <Text style={styles.body}>No eligible journeys linked to this vehicle.</Text> : null}
    </View></> : null}
    <View style={styles.field}><Text style={styles.label}>Date and time</Text><CalendarDateField label="vehicle record date" value={date} onChange={setDate} timeValue={time} onTimeChange={setTime} /></View>
    <LabelField label={kind === 'maintenance' || kind === 'accessory' ? 'Odometer (optional)' : 'Odometer (km)'} value={km} onChangeText={setKm} keyboardType="decimal-pad" />
    {kind === 'fuel' ? <><LabelField label="Fuel purchased (liters)" value={liters} onChangeText={setLiters} keyboardType="decimal-pad" /><LabelField label="Amount" value={amount} onChangeText={setAmount} keyboardType="decimal-pad" /><LabelField label="Currency code" value={currency} onChangeText={setCurrency} /></> : null}
    {kind === 'maintenance' || kind === 'accessory' ? <><LabelField label={kind === 'accessory' ? 'Accessory description' : 'Service description'} value={description} onChangeText={setDescription} /><LabelField label="Cost (optional)" value={amount} onChangeText={setAmount} keyboardType="decimal-pad" /><LabelField label="Currency code (with cost)" value={currency} onChangeText={setCurrency} /></> : null}
    {error ? <Text style={styles.error}>{error}</Text> : null}<FormButtons busy={busy} onCancel={onCancel} onSubmit={() => onSubmit({ date, time, km, liters, amount, currency, description, journeyId })} />
  </>;
}

function LabelField(props: { label: string; value: string; onChangeText: (value: string) => void; keyboardType?: 'default' | 'decimal-pad' }) { return <View style={styles.field}><Text style={styles.label}>{props.label}</Text><TextInput accessibilityLabel={props.label} keyboardType={props.keyboardType} onChangeText={props.onChangeText} style={styles.input} value={props.value} /></View>; }
function FormButtons({ onCancel, onSubmit, busy }: { onCancel: () => void; onSubmit: () => void; busy: boolean }) { return <View style={styles.actions}><Pressable disabled={busy} onPress={onCancel} style={styles.cancel}><Text style={styles.cancelText}>Cancel</Text></Pressable><Pressable disabled={busy} onPress={onSubmit} style={styles.submit}>{busy ? <ActivityIndicator color={COLORS.white} /> : <Text style={styles.submitText}>Save</Text>}</Pressable></View>; }
function Action({ label, onPress }: { label: string; onPress: () => void }) { return <Pressable accessibilityRole="button" onPress={onPress} style={styles.action}><Text style={styles.actionText}>{label}</Text></Pressable>; }
function History({ title, detail }: { title: string; detail: string }) { return <View style={styles.history}><Text style={styles.vehicleName}>{title}</Text><Text style={styles.body}>{detail}</Text></View>; }
function minorToMajor(value: number, currencyCode: string): string { return formatMinorAmount(value, currencyCode); }

const styles = StyleSheet.create({
  root: { backgroundColor: COLORS.canvas, flex: 1 }, content: { padding: 22, paddingBottom: 40 }, back: { color: COLORS.terracotta, fontSize: 14, fontWeight: '700', marginBottom: 22 }, eyebrow: { color: COLORS.terracotta, fontSize: 10, fontWeight: '800', letterSpacing: 1.4 }, title: { color: COLORS.ink, fontSize: 31, fontWeight: '800', marginTop: 5 }, subtitle: { color: COLORS.secondary, fontSize: 13, lineHeight: 20, marginTop: 6, marginBottom: 20 }, headingRow: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between' }, add: { backgroundColor: COLORS.terracotta, borderRadius: 11, paddingHorizontal: 14, paddingVertical: 10 }, addText: { color: COLORS.white, fontSize: 13, fontWeight: '800' }, card: { backgroundColor: COLORS.white, borderColor: COLORS.line, borderRadius: 15, borderWidth: 1, marginBottom: 11, padding: 15 }, vehicleName: { color: COLORS.ink, fontSize: 15, fontWeight: '800' }, body: { color: COLORS.secondary, fontSize: 12, lineHeight: 18, marginTop: 5 }, cardActions: { borderTopColor: COLORS.line, borderTopWidth: 1, flexDirection: 'row', gap: 20, marginTop: 12, paddingTop: 10 }, link: { color: COLORS.terracotta, fontSize: 12, fontWeight: '800' }, empty: { alignItems: 'center', backgroundColor: COLORS.white, borderRadius: 14, padding: 22 }, section: { color: COLORS.ink, fontSize: 17, fontWeight: '800', marginTop: 23, marginBottom: 10 }, journeyRow: { backgroundColor: COLORS.white, borderRadius: 12, marginBottom: 8, padding: 12 }, journeyName: { color: COLORS.ink, fontSize: 13, fontWeight: '700', marginBottom: 8 }, actions: { alignItems: 'center', flexDirection: 'row', flexWrap: 'wrap', gap: 8 }, chip: { backgroundColor: COLORS.white, borderColor: COLORS.line, borderRadius: 9, borderWidth: 1, paddingHorizontal: 10, paddingVertical: 7 }, chipSelected: { backgroundColor: COLORS.softTerracotta, borderColor: COLORS.terracotta }, chipText: { color: COLORS.ink, fontSize: 11, fontWeight: '700' }, stat: { backgroundColor: COLORS.softGreen, borderRadius: 14, padding: 15 }, distanceStat: { marginTop: 9 }, statLabel: { color: COLORS.green, fontSize: 11, fontWeight: '700' }, statValue: { color: COLORS.ink, fontSize: 21, fontWeight: '800', marginTop: 4 }, action: { backgroundColor: COLORS.softTerracotta, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 11 }, actionText: { color: COLORS.terracotta, fontSize: 11, fontWeight: '800' }, history: { backgroundColor: COLORS.white, borderBottomColor: COLORS.line, borderBottomWidth: 1, padding: 12 }, secondaryButton: { alignItems: 'center', borderColor: COLORS.line, borderRadius: 12, borderWidth: 1, marginTop: 18, padding: 13 }, error: { backgroundColor: COLORS.softDanger, borderRadius: 10, color: COLORS.danger, fontSize: 12, lineHeight: 18, marginVertical: 10, padding: 11 }, modal: { flex: 1, justifyContent: 'flex-end' }, backdrop: { ...StyleSheet.absoluteFill, backgroundColor: '#00000066' }, sheet: { backgroundColor: COLORS.canvas, borderTopLeftRadius: 22, borderTopRightRadius: 22, maxHeight: '90%', padding: 22, paddingBottom: 30 }, formTitle: { color: COLORS.ink, fontSize: 20, fontWeight: '800', marginBottom: 17 }, field: { marginBottom: 12 }, label: { color: COLORS.secondary, fontSize: 12, fontWeight: '700', marginBottom: 6 }, input: { backgroundColor: COLORS.white, borderColor: COLORS.line, borderRadius: 10, borderWidth: 1, color: COLORS.ink, minHeight: 45, paddingHorizontal: 12 }, cancel: { alignItems: 'center', borderColor: COLORS.line, borderRadius: 10, borderWidth: 1, flex: 1, padding: 13 }, cancelText: { color: COLORS.secondary, fontWeight: '700' }, submit: { alignItems: 'center', backgroundColor: COLORS.terracotta, borderRadius: 10, flex: 1, justifyContent: 'center', padding: 13 }, submitText: { color: COLORS.white, fontWeight: '800' },
});


