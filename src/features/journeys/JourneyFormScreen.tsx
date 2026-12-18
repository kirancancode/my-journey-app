import { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  BackHandler,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { TRAVEL_MODES, type JourneyDraftInput, type TravelMode } from '../../domain/journey';
import type { JourneyFormResult } from '../../application/journeys';
import type { JourneySummary } from '../../domain/journey';
import { COLORS, MODE_LABELS, sharedStyles } from './journeyStyles';
import { localCalendarDate, localClockTime } from '../../domain/dates';
import { CalendarDateField } from '../shared/CalendarDateField';
import type { Vehicle } from '../../domain/vehicle';
import type { VehicleRepository } from '../../infrastructure/sqlite/SQLiteVehicleRepository';

interface Props {
  onBack: () => void;
  onSubmit: (input: JourneyDraftInput) => Promise<JourneyFormResult>;
  onSaved: () => void;
  initialJourney?: JourneySummary;
  vehicleRepository: VehicleRepository;
}

export function JourneyFormScreen({ onBack, onSubmit, onSaved, initialJourney, vehicleRepository }: Props) {
  const editing = Boolean(initialJourney);
  const initialValues = useRef<{
    title: string;
    mode: TravelMode | '';
    description: string;
    plannedStartDate: string;
    plannedStartTime: string;
    vehicleId: string | null;
    startLocation: string;
    endLocation: string;
  }>({
    title: initialJourney?.title ?? '',
    mode: initialJourney?.mode ?? '',
    description: initialJourney?.description ?? '',
    plannedStartDate: initialJourney?.plannedStartDate ?? localCalendarDate(),
    plannedStartTime: initialJourney?.plannedStartTime ?? localClockTime(),
    vehicleId: initialJourney?.vehicleId ?? null,
    startLocation: initialJourney?.startLocation ?? '',
    endLocation: initialJourney?.endLocation ?? initialJourney?.startLocation ?? '',
  });
  const [title, setTitle] = useState(initialValues.current.title);
  const [mode, setMode] = useState<TravelMode | ''>(initialValues.current.mode);
  const [description, setDescription] = useState(initialValues.current.description);
  const [plannedStartDate, setPlannedStartDate] = useState(initialValues.current.plannedStartDate);
  const [plannedStartTime, setPlannedStartTime] = useState(initialValues.current.plannedStartTime);
  const [vehicleId, setVehicleId] = useState<string | null>(initialValues.current.vehicleId);
  const [startLocation, setStartLocation] = useState(initialValues.current.startLocation);
  const [endLocation, setEndLocation] = useState(initialValues.current.endLocation);
  const [endLocationEdited, setEndLocationEdited] = useState(Boolean(initialJourney?.endLocation));
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [vehicleLoadError, setVehicleLoadError] = useState(false);
  const [vehicleLoading, setVehicleLoading] = useState(true);
  const [vehicleRetry, setVehicleRetry] = useState(0);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const hasUnsavedChanges = title !== initialValues.current.title
    || mode !== initialValues.current.mode
    || description !== initialValues.current.description
    || plannedStartDate !== initialValues.current.plannedStartDate
    || plannedStartTime !== initialValues.current.plannedStartTime
    || vehicleId !== initialValues.current.vehicleId
    || startLocation !== initialValues.current.startLocation
    || endLocation !== initialValues.current.endLocation;

  useEffect(() => {
    let active = true;
    setVehicleLoading(true);
    setVehicleLoadError(false);
    vehicleRepository.listVehicles(true).then((items) => {
      if (active) setVehicles(items);
    }).catch(() => {
      if (active) setVehicleLoadError(true);
    }).finally(() => {
      if (active) setVehicleLoading(false);
    });
    return () => { active = false; };
  }, [vehicleRepository, vehicleRetry]);

  const submit = async () => {
    if (saving || vehicleLoading || vehicleLoadError) return;
    setSaving(true);
    setFormError('');
    const result = await onSubmit({ title, mode, vehicleId, startLocation, endLocation, description, plannedStartDate, plannedStartTime });
    setSaving(false);

    if (result.ok) {
      onSaved();
      return;
    }
    if (result.kind === 'validation') {
      setFieldErrors(result.errors);
      return;
    }
    if (result.kind === 'not-found') {
      setFormError('The journey or selected vehicle may have changed, or vehicle records may already be linked to this journey. Reload the journey and try again.');
      return;
    }
    if (result.kind === 'read-only') {
      setFormError('Archived journeys are read-only. Return to the journey list.');
      return;
    }
    setFormError('We could not save this journey on your device. Your details are still here. Please try again.');
  };

  const requestLeave = () => {
    if (saving) return;
    if (!hasUnsavedChanges) {
      onBack();
      return;
    }
    Alert.alert('Unsaved changes', 'Save your changes before leaving this screen?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Discard', style: 'destructive', onPress: onBack },
      { text: editing ? 'Save changes' : 'Save journey', onPress: () => { void submit(); } },
    ]);
  };

  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      requestLeave();
      return true;
    });
    return () => subscription.remove();
  }, [requestLeave]);

  const clearFieldError = (field: string) => {
    setFieldErrors((current) => {
      const next = { ...current };
      delete next[field];
      return next;
    });
    setFormError('');
  };

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView contentContainerStyle={styles.screen} keyboardShouldPersistTaps="handled">
        <Pressable accessibilityRole="button" disabled={saving} onPress={requestLeave} style={styles.backButton}>
          <Text style={styles.backText}>‹ Back</Text>
        </Pressable>

        <Text style={styles.eyebrow}>{editing ? 'UPDATE YOUR DETAILS' : 'A NEW ADVENTURE'}</Text>
        <Text style={styles.heading}>{editing ? 'Edit journey' : 'Start your journey'}</Text>
        <Text style={styles.intro}>{editing ? 'Make a change to your saved journey.' : 'Give this trip a name. You can add more details as you go.'}</Text>

        <View style={styles.field}>
          <Text style={styles.label}>Journey name <Text style={styles.required}>*</Text></Text>
          <TextInput
            accessibilityLabel="Journey name"
            autoCapitalize="sentences"
            maxLength={240}
            onChangeText={(value) => {
              setTitle(value);
              clearFieldError('title');
            }}
            placeholder="e.g. The coastal road"
            placeholderTextColor={COLORS.muted}
            returnKeyType="next"
            style={[styles.input, fieldErrors.title ? styles.inputError : null]}
            value={title}
          />
          {fieldErrors.title ? <Text accessibilityRole="alert" style={styles.fieldError}>{fieldErrors.title}</Text> : null}
        </View>

        <View style={styles.field}>
          <Text style={styles.label}>Journey endpoints <Text style={styles.optional}>Optional</Text></Text>
          <TextInput accessibilityLabel="From location" placeholder="From" value={startLocation} onChangeText={(value) => {
            setStartLocation(value);
            if (!endLocationEdited) setEndLocation(value);
            clearFieldError('startLocation');
          }} style={[styles.input, fieldErrors.startLocation ? styles.inputError : null]} />
          {fieldErrors.startLocation ? <Text accessibilityRole="alert" style={styles.fieldError}>{fieldErrors.startLocation}</Text> : null}
          <TextInput accessibilityLabel="To location" placeholder="To" value={endLocation} onChangeText={(value) => {
            setEndLocation(value);
            setEndLocationEdited(true);
            clearFieldError('endLocation');
          }} style={[styles.input, { marginTop: 10 }, fieldErrors.endLocation ? styles.inputError : null]} />
          {fieldErrors.endLocation ? <Text accessibilityRole="alert" style={styles.fieldError}>{fieldErrors.endLocation}</Text> : null}
        </View>

        <View style={styles.field}>
          <Text style={styles.label}>Vehicle <Text style={styles.optional}>Optional</Text></Text>
          {vehicleLoading ? <ActivityIndicator color={COLORS.terracotta} /> : vehicleLoadError ? (
            <View><Text accessibilityRole="alert" style={styles.fieldError}>Vehicles could not be loaded.</Text><Pressable accessibilityRole="button" onPress={() => setVehicleRetry((value) => value + 1)}><Text style={styles.backText}>Try again</Text></Pressable></View>
          ) : (
            <View style={styles.modeGrid}>
              <Pressable accessibilityRole="radio" accessibilityState={{ checked: vehicleId === null }} onPress={() => setVehicleId(null)} style={[styles.modeOption, vehicleId === null && styles.modeOptionSelected]}><Text style={styles.modeText}>None</Text></Pressable>
              {vehicles.filter((vehicle) => !vehicle.archived || vehicle.id === initialValues.current.vehicleId).map((vehicle) => (
                <Pressable key={vehicle.id} accessibilityRole="radio" accessibilityState={{ checked: vehicle.id === vehicleId, disabled: vehicle.archived && vehicle.id !== vehicleId }} disabled={vehicle.archived && vehicle.id !== vehicleId} onPress={() => { setVehicleId(vehicle.id); setMode(vehicle.mode); clearFieldError('mode'); }} style={[styles.modeOption, vehicle.id === vehicleId && styles.modeOptionSelected]}><Text style={styles.modeText}>{vehicle.name}{vehicle.archived ? ' · Archived' : ''}</Text></Pressable>
              ))}
            </View>
          )}
        </View>

        <View style={styles.field}>
          <Text style={styles.label}>How are you travelling? <Text style={styles.required}>*</Text></Text>
          <View style={styles.modeGrid}>
            {TRAVEL_MODES.map((item) => {
              const selected = mode === item;
              return (
                <Pressable
                  accessibilityRole="radio"
                  accessibilityState={{ checked: selected }}
                  key={item}
                  onPress={() => {
                    setMode(item);
                    clearFieldError('mode');
                  }}
                  style={[styles.modeOption, selected ? styles.modeOptionSelected : null]}
                >
                  <Text style={[styles.modeText, selected ? styles.modeTextSelected : null]}>
                    {MODE_LABELS[item]}
                  </Text>
                </Pressable>
              );
            })}
          </View>
          {fieldErrors.mode ? <Text accessibilityRole="alert" style={styles.fieldError}>{fieldErrors.mode}</Text> : null}
        </View>

        <View style={styles.field}>
          <Text style={styles.label}>Planned start date and time</Text>
          <CalendarDateField label="planned start" value={plannedStartDate} onChange={(value) => { setPlannedStartDate(value); clearFieldError('plannedStartDate'); }} timeValue={plannedStartTime} onTimeChange={setPlannedStartTime} />
          {fieldErrors.plannedStartDate ? <Text accessibilityRole="alert" style={styles.fieldError}>{fieldErrors.plannedStartDate}</Text> : null}
        </View>

        <View style={styles.field}>
          <Text style={styles.label}>A note for later <Text style={styles.optional}>Optional</Text></Text>
          <TextInput
            accessibilityLabel="Journey description"
            multiline
            onChangeText={setDescription}
            placeholder="What are you looking forward to?"
            placeholderTextColor={COLORS.muted}
            style={[styles.input, styles.multiline]}
            textAlignVertical="top"
            value={description}
          />
        </View>

        {formError ? <Text accessibilityRole="alert" style={styles.formError}>{formError}</Text> : null}

        <Pressable
          accessibilityRole="button"
          accessibilityState={{ disabled: saving || vehicleLoading || vehicleLoadError }}
          disabled={saving || vehicleLoading || vehicleLoadError}
          onPress={submit}
          style={[sharedStyles.primaryButton, saving ? styles.buttonBusy : null]}
        >
          {saving ? <ActivityIndicator color={COLORS.white} /> : <Text style={sharedStyles.primaryButtonText}>{editing ? 'Save changes' : 'Save journey'}</Text>}
        </Pressable>
        <Text style={styles.localNote}>{editing ? 'Your changes stay on this device · available offline' : 'Saved on this device · available offline'}</Text>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  screen: { paddingHorizontal: 24, paddingTop: 14, paddingBottom: 44 },
  backButton: { alignSelf: 'flex-start', paddingVertical: 10, paddingRight: 16, marginBottom: 30 },
  backText: { color: COLORS.ink, fontSize: 15, fontWeight: '600' },
  eyebrow: { color: COLORS.terracotta, fontSize: 11, fontWeight: '800', letterSpacing: 1.6 },
  heading: { color: COLORS.ink, fontSize: 31, fontWeight: '800', letterSpacing: -0.8, marginTop: 8 },
  intro: { color: COLORS.secondary, fontSize: 15, lineHeight: 22, marginTop: 8, marginBottom: 28 },
  field: { marginBottom: 23 },
  label: { color: COLORS.ink, fontSize: 14, fontWeight: '700', marginBottom: 10 },
  required: { color: COLORS.terracotta },
  optional: { color: COLORS.muted, fontSize: 12, fontWeight: '500', marginLeft: 5 },
  input: { backgroundColor: COLORS.white, borderColor: COLORS.line, borderRadius: 13, borderWidth: 1, color: COLORS.ink, fontSize: 15, minHeight: 52, paddingHorizontal: 15 },
  dateInput: { alignItems: 'center', backgroundColor: COLORS.white, borderColor: COLORS.line, borderRadius: 13, borderWidth: 1, flexDirection: 'row', minHeight: 52 },
  dateTextInput: { color: COLORS.ink, flex: 1, fontSize: 15, minHeight: 50, paddingHorizontal: 15 },
  calendarButton: { alignItems: 'center', height: 50, justifyContent: 'center', width: 52 },
  calendarIcon: { color: COLORS.terracotta, fontSize: 22, fontWeight: '700' },
  inputError: { borderColor: COLORS.danger },
  multiline: { minHeight: 100, paddingTop: 14 },
  modeGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 9 },
  modeOption: { alignItems: 'center', backgroundColor: COLORS.white, borderColor: COLORS.line, borderRadius: 12, borderWidth: 1, minHeight: 42, justifyContent: 'center', paddingHorizontal: 14 },
  modeOptionSelected: { backgroundColor: COLORS.softTerracotta, borderColor: COLORS.terracotta },
  modeText: { color: COLORS.secondary, fontSize: 13, fontWeight: '600' },
  modeTextSelected: { color: COLORS.terracotta, fontWeight: '800' },
  fieldError: { color: COLORS.danger, fontSize: 12, marginTop: 7 },
  formError: { backgroundColor: COLORS.softDanger, borderRadius: 10, color: COLORS.danger, fontSize: 13, lineHeight: 19, marginBottom: 15, padding: 12 },
  buttonBusy: { opacity: 0.7 },
  localNote: { color: COLORS.muted, fontSize: 12, textAlign: 'center', marginTop: 14 },
  calendarBackdrop: { alignItems: 'center', backgroundColor: '#00000066', flex: 1, justifyContent: 'center', padding: 22 },
  calendarCard: { backgroundColor: COLORS.white, borderRadius: 20, maxWidth: 370, padding: 17, width: '100%' },
  calendarHeader: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between', marginBottom: 12 },
  monthButton: { alignItems: 'center', borderRadius: 12, height: 42, justifyContent: 'center', width: 42 },
  monthArrow: { color: COLORS.terracotta, fontSize: 28, fontWeight: '600' },
  calendarMonth: { color: COLORS.ink, fontSize: 17, fontWeight: '800' },
  calendarGrid: { flexDirection: 'row', flexWrap: 'wrap' },
  calendarCell: { alignItems: 'center', height: 42, justifyContent: 'center', width: '14.2857%' },
  weekday: { color: COLORS.muted, fontSize: 11, fontWeight: '700' },
  dayCell: { borderRadius: 21 },
  selectedDay: { backgroundColor: COLORS.terracotta },
  dayText: { color: COLORS.ink, fontSize: 13, fontWeight: '600' },
  selectedDayText: { color: COLORS.white, fontWeight: '800' },
  calendarFooter: { borderTopColor: COLORS.line, borderTopWidth: 1, flexDirection: 'row', justifyContent: 'space-between', marginTop: 8, paddingTop: 14 },
  calendarClear: { color: COLORS.terracotta, fontSize: 13, fontWeight: '700', paddingVertical: 7 },
  calendarCancel: { color: COLORS.secondary, fontSize: 13, fontWeight: '700', paddingVertical: 7 },
});
