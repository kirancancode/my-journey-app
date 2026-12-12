import { useState } from 'react';
import {
  ActivityIndicator,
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

interface Props {
  onBack: () => void;
  onSubmit: (input: JourneyDraftInput) => Promise<JourneyFormResult>;
  onSaved: () => void;
  initialJourney?: JourneySummary;
}

export function JourneyFormScreen({ onBack, onSubmit, onSaved, initialJourney }: Props) {
  const editing = Boolean(initialJourney);
  const [title, setTitle] = useState(initialJourney?.title ?? '');
  const [mode, setMode] = useState<TravelMode | ''>(initialJourney?.mode ?? '');
  const [description, setDescription] = useState(initialJourney?.description ?? '');
  const [plannedStartDate, setPlannedStartDate] = useState(initialJourney?.plannedStartDate ?? '');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  const submit = async () => {
    if (saving) return;
    setSaving(true);
    setFormError('');
    const result = await onSubmit({ title, mode, description, plannedStartDate });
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
      setFormError('This journey is no longer available. Return to the list and open it again.');
      return;
    }
    setFormError('We could not save this journey on your device. Your details are still here. Please try again.');
  };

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
        <Pressable accessibilityRole="button" onPress={onBack} style={styles.backButton}>
          <Text style={styles.backText}>‹  All journeys</Text>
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
          <Text style={styles.label}>Planned start <Text style={styles.optional}>Optional</Text></Text>
          <TextInput
            accessibilityLabel="Planned start date"
            autoCapitalize="none"
            onChangeText={(value) => {
              setPlannedStartDate(value);
              clearFieldError('plannedStartDate');
            }}
            placeholder="YYYY-MM-DD"
            placeholderTextColor={COLORS.muted}
            style={[styles.input, fieldErrors.plannedStartDate ? styles.inputError : null]}
            value={plannedStartDate}
          />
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
          accessibilityState={{ disabled: saving }}
          disabled={saving}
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
});
