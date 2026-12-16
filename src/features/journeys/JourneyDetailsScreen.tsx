import { useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import type { DeleteJourneyResult, DuplicateJourneyResult, TransitionJourneyResult } from '../../application/journeys';
import { allowedLifecycleTransitions, type JourneyLifecycle, type JourneySummary } from '../../domain/journey';
import { COLORS, MODE_LABELS } from './journeyStyles';

interface Props {
  journey: JourneySummary;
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
  const transitions = allowedLifecycleTransitions(journey.lifecycle);
  const displayLifecycle = journey.displayLifecycle ?? journey.lifecycle;
  const mode = journey.vehicleMode ?? journey.mode;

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
      <SummaryItem label="Distance" value={journey.totalKilometers == null ? '—' : `${journey.totalKilometers.toFixed(1)} km`} />
      <SummaryItem label="Travel time" value={journey.totalDurationSeconds == null ? '—' : formatDuration(journey.totalDurationSeconds)} />
    </View>
    <Text style={styles.section}>Journey tools</Text>
    <View style={styles.actions}>
      <Action icon="▤" label="Itinerary" onPress={props.onItinerary} />
      <Action icon="⌖" label="Routes" onPress={props.onRoutes} />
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
  </ScrollView>;
}

function Action({ icon, label, onPress }: { icon: string; label: string; onPress: () => void }) { return <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [styles.action, pressed && styles.pressed]}><Text style={styles.actionIcon}>{icon}</Text><Text style={styles.actionLabel}>{label}</Text><Text style={styles.chevron}>›</Text></Pressable>; }
function IconAction({ icon, label, onPress, danger = false }: { icon: string; label: string; onPress: () => void; danger?: boolean }) { return <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={styles.iconAction}><Text style={[styles.iconActionGlyph, danger && styles.danger]}>{icon}</Text><Text style={[styles.iconActionLabel, danger && styles.danger]}>{label}</Text></Pressable>; }
function ManageAction({ label, onPress, danger = false }: { label: string; onPress: () => void; danger?: boolean }) { return <Pressable accessibilityRole="button" onPress={onPress} style={styles.manageAction}><Text style={[styles.manageText, danger && styles.danger]}>{label}</Text><Text style={styles.chevron}>›</Text></Pressable>; }
function SummaryItem({ label, value }: { label: string; value: string }) { return <View style={styles.summaryItem}><Text style={styles.summaryValue}>{value}</Text><Text style={styles.summaryLabel}>{label}</Text></View>; }
function formatDates(journey: JourneySummary) { const start = journey.journeyStartDate ?? journey.plannedStartDate; if (!start) return 'Not set'; const withTime = journey.journeyStartTime ? `${start} · ${journey.journeyStartTime}` : start; return journey.journeyEndDate && journey.journeyEndDate !== start ? `${withTime} – ${journey.journeyEndDate}` : withTime; }
function formatDuration(seconds: number) { const h = Math.floor(seconds / 3600); const m = Math.floor((seconds % 3600) / 60); return h ? `${h}h ${m}m` : `${m}m`; }
const modeIcons: Record<string, string> = { motorcycle: '🏍️', car: '🚗', bicycle: '🚲', walking: '🚶', public_transportation: '🚌', other: '✦' };
const styles = StyleSheet.create({ screen: { backgroundColor: COLORS.canvas, flexGrow: 1, padding: 20, paddingTop: 24, paddingBottom: 32 }, eyebrow: { color: COLORS.terracotta, fontSize: 10, fontWeight: '800', letterSpacing: 1.5, marginBottom: 13 }, hero: { alignItems: 'center', backgroundColor: COLORS.white, borderColor: COLORS.line, borderRadius: 20, borderWidth: 1, padding: 20 }, icon: { alignItems: 'center', backgroundColor: COLORS.softTerracotta, borderRadius: 24, height: 58, justifyContent: 'center', width: 58 }, iconText: { fontSize: 30 }, title: { color: COLORS.ink, fontSize: 24, fontWeight: '800', marginTop: 12, textAlign: 'center' }, subtitle: { color: COLORS.secondary, fontSize: 13, marginTop: 5 }, status: { backgroundColor: COLORS.softGold, borderRadius: 8, marginTop: 10, paddingHorizontal: 10, paddingVertical: 5 }, statusText: { color: COLORS.gold, fontSize: 10, fontWeight: '800', textTransform: 'capitalize' }, description: { color: COLORS.secondary, fontSize: 13, lineHeight: 20, marginTop: 13, textAlign: 'center' }, summary: { backgroundColor: COLORS.white, borderColor: COLORS.line, borderRadius: 16, borderWidth: 1, flexDirection: 'row', marginTop: 12, paddingVertical: 15 }, summaryItem: { alignItems: 'center', flex: 1, paddingHorizontal: 5 }, summaryValue: { color: COLORS.ink, fontSize: 13, fontWeight: '800', textAlign: 'center' }, summaryLabel: { color: COLORS.muted, fontSize: 10, marginTop: 5 }, section: { color: COLORS.ink, fontSize: 17, fontWeight: '800', marginBottom: 10, marginTop: 22 }, actions: { backgroundColor: COLORS.white, borderColor: COLORS.line, borderRadius: 16, borderWidth: 1, overflow: 'hidden' }, action: { alignItems: 'center', borderBottomColor: COLORS.line, borderBottomWidth: 1, flexDirection: 'row', minHeight: 54, paddingHorizontal: 15 }, pressed: { opacity: 0.7 }, actionIcon: { color: COLORS.terracotta, fontSize: 19, fontWeight: '800', textAlign: 'center', width: 32 }, actionLabel: { color: COLORS.ink, flex: 1, fontSize: 14, fontWeight: '700', marginLeft: 9 }, chevron: { color: COLORS.muted, fontSize: 23 }, manageIcons: { flexDirection: 'row', justifyContent: 'center', gap: 12, marginTop: 12 }, iconAction: { alignItems: 'center', backgroundColor: COLORS.white, borderColor: COLORS.line, borderRadius: 12, borderWidth: 1, minWidth: 64, paddingHorizontal: 10, paddingVertical: 9 }, iconActionGlyph: { color: COLORS.terracotta, fontSize: 21, fontWeight: '800' }, iconActionLabel: { color: COLORS.secondary, fontSize: 9, fontWeight: '700', marginTop: 4 }, manage: { backgroundColor: COLORS.white, borderColor: COLORS.line, borderRadius: 16, borderWidth: 1, overflow: 'hidden' }, manageAction: { alignItems: 'center', borderBottomColor: COLORS.line, borderBottomWidth: 1, flexDirection: 'row', justifyContent: 'space-between', minHeight: 51, paddingHorizontal: 15 }, manageText: { color: COLORS.ink, fontSize: 14, fontWeight: '600' }, danger: { color: COLORS.danger }, busy: { alignItems: 'center', flexDirection: 'row', justifyContent: 'center', marginTop: 14 }, busyText: { color: COLORS.secondary, fontSize: 12, marginLeft: 8 } });

