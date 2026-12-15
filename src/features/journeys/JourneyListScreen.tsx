import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import type { JourneyRepository } from '../../application/journeys';
import type { JourneyLifecycle, JourneySummary } from '../../domain/journey';
import { COLORS, MODE_LABELS } from './journeyStyles';

interface Props {
  repository: JourneyRepository;
  refreshKey: number;
  onOpenDetails: (journey: JourneySummary) => void;
  listNotice?: string;
}

const SECTIONS: { lifecycle: JourneyLifecycle; label: string }[] = [
  { lifecycle: 'planned', label: 'Planned' },
  { lifecycle: 'completed', label: 'Completed' },
  { lifecycle: 'ongoing', label: 'Ongoing' },
  { lifecycle: 'draft', label: 'Drafts' },
  { lifecycle: 'archived', label: 'Archived' },
];
const MODE_ICONS: Record<string, string> = { motorcycle: '🏍️', car: '🚗', bicycle: '🚲', walking: '🚶', public_transportation: '🚌', other: '✦' };
const STATUS_LABELS: Record<JourneyLifecycle, string> = { planned: 'Planned', completed: 'Completed', ongoing: 'Ongoing', draft: 'Draft', archived: 'Archived' };

export function JourneyListScreen({ repository, refreshKey, onOpenDetails, listNotice }: Props) {
  const [journeys, setJourneys] = useState<JourneySummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setLoadError(false);
    repository.list().then((items) => { if (active) setJourneys(items); })
      .catch(() => { if (active) setLoadError(true); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [repository, refreshKey, retry]);

  const grouped = useMemo(() => {
    const byStatus = new Map<JourneyLifecycle, JourneySummary[]>();
    for (const journey of journeys) byStatus.set(journey.lifecycle, [...(byStatus.get(journey.lifecycle) ?? []), journey]);
    for (const items of byStatus.values()) items.sort((a, b) => {
      const ad = a.journeyStartDate ?? a.plannedStartDate ?? a.createdAt;
      const bd = b.journeyStartDate ?? b.plannedStartDate ?? b.createdAt;
      return a.lifecycle === 'planned' ? ad.localeCompare(bd) : bd.localeCompare(ad);
    });
    return SECTIONS.map((section) => ({ ...section, items: byStatus.get(section.lifecycle) ?? [] })).filter((section) => section.items.length > 0);
  }, [journeys]);

  return <ScrollView contentContainerStyle={styles.screen}>
    <View style={styles.topline}><View><Text style={styles.eyebrow}>YOUR TRAVEL JOURNAL</Text><Text style={styles.heading}>Journeys</Text></View><View style={styles.mark}><Text style={styles.markText}>MJ</Text></View></View>
    <View style={styles.offlineCard}><View style={styles.offlineDot} /><Text style={styles.offlineText}>Your journeys are saved on this device</Text></View>
    {listNotice ? <Text accessibilityRole="alert" style={styles.notice}>{listNotice}</Text> : null}
    {loading ? <View style={styles.stateBox}><ActivityIndicator color={COLORS.terracotta} /><Text style={styles.stateText}>Loading your journeys…</Text></View> : loadError ?
      <View style={styles.stateBox}><Text style={styles.stateTitle}>Your journeys could not be loaded</Text><Text style={styles.stateText}>Your saved data has not been changed. Please try again.</Text><Pressable accessibilityRole="button" onPress={() => setRetry((value) => value + 1)} style={styles.retry}><Text style={styles.retryText}>Try again</Text></Pressable></View> : journeys.length === 0 ?
        <View style={styles.empty}><Text style={styles.emptyIcon}>↗</Text><Text style={styles.emptyTitle}>Your next story starts here</Text><Text style={styles.stateText}>Create a journey from the Add button below.</Text></View> :
        <>{grouped.map(({ lifecycle, label, items }) => <View key={lifecycle}>
          <View style={styles.sectionHeader}><Text style={styles.sectionTitle}>{label}</Text><Text style={styles.count}>{items.length}</Text></View>
          {items.map((journey) => <JourneyCard journey={journey} key={journey.id} onPress={() => onOpenDetails(journey)} />)}
        </View>)}</>}
    <Text style={styles.footer}>PLAN  ·  RIDE  ·  EXPLORE  ·  REMEMBER</Text>
  </ScrollView>;
}

function JourneyCard({ journey, onPress }: { journey: JourneySummary; onPress: () => void }) {
  const mode = journey.vehicleMode ?? journey.mode;
  return <Pressable accessibilityRole="button" accessibilityLabel={`${journey.title}, ${journey.lifecycle}, ${formatDateRange(journey)}, ${formatKilometers(journey.totalKilometers)}, ${formatDuration(journey.totalDurationSeconds)}`} onPress={onPress} style={({ pressed }) => [styles.card, pressed && styles.pressed]}>
    <View style={styles.cardTop}><View style={styles.modeIcon}><Text style={styles.modeIconText}>{MODE_ICONS[mode] ?? '✦'}</Text></View><View style={styles.cardHeading}><Text numberOfLines={1} style={styles.cardTitle}>{journey.title}</Text><Text numberOfLines={1} style={styles.date}>{formatDateRange(journey)}</Text></View><View style={[styles.status, statusStyles[journey.lifecycle]]}><Text style={[styles.statusText, statusTextStyles[journey.lifecycle]]}>{STATUS_LABELS[journey.lifecycle]}</Text></View></View>
    <View style={styles.metrics}><Metric icon="↔" value={formatKilometers(journey.totalKilometers)} label="distance"/><View style={styles.metricDivider}/><Metric icon="◷" value={formatDuration(journey.totalDurationSeconds)} label="travel time"/></View>
    {journey.vehicleName ? <Text style={styles.vehicle}>{MODE_LABELS[mode]} · {journey.vehicleName}</Text> : null}
  </Pressable>;
}

function Metric({ icon, value, label }: { icon: string; value: string; label: string }) { return <View style={styles.metric}><Text style={styles.metricIcon}>{icon}</Text><View><Text style={styles.metricValue}>{value}</Text><Text style={styles.metricLabel}>{label}</Text></View></View>; }
function formatDateRange(journey: JourneySummary): string {
  const start = journey.journeyStartDate ?? journey.plannedStartDate;
  const end = journey.journeyEndDate;
  if (!start) return 'Date not set';
  const a = formatDate(start);
  const withTime = journey.journeyStartTime ? `${a} · ${journey.journeyStartTime}` : a;
  return end && end !== start ? `${withTime} – ${formatDate(end)}` : withTime;
}
function formatDate(value: string): string {
  const parts = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
  const date = parts ? new Date(Number(parts[1]), Number(parts[2]) - 1, Number(parts[3])) : new Date(value);
  return Number.isNaN(date.getTime()) ? value : new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'short', year: 'numeric' }).format(date);
}
function formatKilometers(value?: number): string { return value == null ? '—' : `${new Intl.NumberFormat(undefined, { maximumFractionDigits: 1 }).format(value)} km`; }
function formatDuration(seconds?: number): string {
  if (seconds == null) return '—';
  const hours = Math.floor(Math.max(0, seconds) / 3600);
  const minutes = Math.floor((Math.max(0, seconds) % 3600) / 60);
  return hours ? `${hours}h ${minutes}m` : `${minutes}m`;
}
const statusStyles = StyleSheet.create({ planned: { backgroundColor: COLORS.softGold }, completed: { backgroundColor: COLORS.softGreen }, ongoing: { backgroundColor: COLORS.softTerracotta }, draft: { backgroundColor: '#EEF0F1' }, archived: { backgroundColor: '#EEF0F1' } });
const statusTextStyles = StyleSheet.create({ planned: { color: COLORS.gold }, completed: { color: COLORS.green }, ongoing: { color: COLORS.terracotta }, draft: { color: COLORS.secondary }, archived: { color: COLORS.secondary } });
const styles = StyleSheet.create({
  screen: { backgroundColor: COLORS.canvas, flexGrow: 1, paddingHorizontal: 20, paddingTop: 24, paddingBottom: 30 },
  topline: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between', marginBottom: 18 }, eyebrow: { color: COLORS.terracotta, fontSize: 10, fontWeight: '800', letterSpacing: 1.5 }, heading: { color: COLORS.ink, fontSize: 32, fontWeight: '800', marginTop: 4 }, mark: { alignItems: 'center', backgroundColor: COLORS.ink, borderRadius: 16, height: 42, justifyContent: 'center', width: 42 }, markText: { color: COLORS.white, fontSize: 13, fontWeight: '800' },
  offlineCard: { alignItems: 'center', backgroundColor: COLORS.softGreen, borderRadius: 12, flexDirection: 'row', marginBottom: 22, paddingHorizontal: 13, paddingVertical: 11 }, offlineDot: { backgroundColor: COLORS.green, borderRadius: 5, height: 8, marginRight: 9, width: 8 }, offlineText: { color: COLORS.green, fontSize: 12, fontWeight: '600' }, notice: { backgroundColor: COLORS.softDanger, borderRadius: 10, color: COLORS.danger, fontSize: 13, lineHeight: 19, marginBottom: 15, padding: 12 },
  sectionHeader: { alignItems: 'baseline', flexDirection: 'row', justifyContent: 'space-between', marginBottom: 10, marginTop: 5 }, sectionTitle: { color: COLORS.ink, fontSize: 18, fontWeight: '800' }, count: { color: COLORS.muted, fontSize: 12, fontWeight: '700' },
  card: { backgroundColor: COLORS.white, borderColor: COLORS.line, borderRadius: 16, borderWidth: 1, marginBottom: 10, padding: 14 }, pressed: { opacity: 0.72 }, cardTop: { alignItems: 'center', flexDirection: 'row' }, modeIcon: { alignItems: 'center', backgroundColor: COLORS.softTerracotta, borderRadius: 13, height: 44, justifyContent: 'center', marginRight: 11, width: 44 }, modeIconText: { fontSize: 23 }, cardHeading: { flex: 1, minWidth: 0 }, cardTitle: { color: COLORS.ink, fontSize: 16, fontWeight: '800' }, date: { color: COLORS.secondary, fontSize: 11, marginTop: 4 }, status: { borderRadius: 8, marginLeft: 7, paddingHorizontal: 8, paddingVertical: 5 }, statusText: { fontSize: 9, fontWeight: '800', textTransform: 'capitalize' },
  metrics: { alignItems: 'center', borderTopColor: COLORS.line, borderTopWidth: 1, flexDirection: 'row', marginTop: 13, paddingTop: 11 }, metric: { alignItems: 'center', flex: 1, flexDirection: 'row', justifyContent: 'center' }, metricIcon: { color: COLORS.terracotta, fontSize: 18, fontWeight: '700', marginRight: 7 }, metricValue: { color: COLORS.ink, fontSize: 13, fontWeight: '800' }, metricLabel: { color: COLORS.muted, fontSize: 10, marginTop: 2 }, metricDivider: { backgroundColor: COLORS.line, height: 27, width: 1 }, vehicle: { color: COLORS.muted, fontSize: 10, marginTop: 8, textAlign: 'right' },
  stateBox: { alignItems: 'center', backgroundColor: COLORS.white, borderRadius: 18, minHeight: 200, justifyContent: 'center', padding: 24 }, stateTitle: { color: COLORS.ink, fontSize: 17, fontWeight: '700', textAlign: 'center' }, stateText: { color: COLORS.secondary, fontSize: 14, lineHeight: 21, marginTop: 9, textAlign: 'center' }, retry: { borderColor: COLORS.line, borderRadius: 10, borderWidth: 1, marginTop: 18, paddingHorizontal: 20, paddingVertical: 10 }, retryText: { color: COLORS.ink, fontSize: 13, fontWeight: '700' }, empty: { alignItems: 'center', backgroundColor: COLORS.white, borderColor: COLORS.line, borderRadius: 18, borderWidth: 1, padding: 24 }, emptyIcon: { color: COLORS.terracotta, fontSize: 32 }, emptyTitle: { color: COLORS.ink, fontSize: 18, fontWeight: '800', marginTop: 8 }, footer: { color: COLORS.muted, fontSize: 9, fontWeight: '700', letterSpacing: 1.2, marginTop: 'auto', paddingTop: 28, textAlign: 'center' },
});
