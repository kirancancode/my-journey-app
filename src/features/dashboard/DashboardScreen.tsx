import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import type { DashboardRepository } from '../../application/dashboard';
import { loadDashboard } from '../../application/dashboard';
import type { DashboardSnapshot } from '../../domain/dashboard';
import type { JourneySummary } from '../../domain/journey';
import { formatMinorAmount } from '../../domain/money';
import { COLORS, MODE_LABELS } from '../journeys/journeyStyles';

interface Props { repository: DashboardRepository; onBack: () => void; onOpenJourney: (journey: JourneySummary) => void }

export function DashboardScreen({ repository, onBack, onOpenJourney }: Props) {
  const [snapshot, setSnapshot] = useState<DashboardSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true); setError(false);
    loadDashboard(repository).then((data) => { if (active) setSnapshot(data); }).catch(() => { if (active) setError(true); }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [repository, retry]);

  return <ScrollView contentContainerStyle={styles.screen}>
    <Pressable accessibilityRole="button" onPress={onBack}><Text style={styles.back}>‹  Journeys</Text></Pressable>
    <Text style={styles.eyebrow}>YOUR TRAVEL JOURNAL</Text><Text style={styles.title}>Dashboard</Text><Text style={styles.subtitle}>A local overview of your journeys</Text>
    {loading ? <View style={styles.state}><ActivityIndicator color={COLORS.terracotta} /><Text style={styles.body}>Preparing your dashboard…</Text></View> : error ? <View style={styles.state}><Text style={styles.cardTitle}>Dashboard could not be loaded</Text><Text style={styles.body}>Your saved records are unchanged.</Text><Pressable onPress={() => setRetry((value) => value + 1)} style={styles.retry}><Text style={styles.link}>Try again</Text></Pressable></View> : snapshot ? <>
      <View style={styles.metrics}>
        <Metric label="Journeys" value={String(snapshot.journeyCount)} />
        <Metric label="Actual distance" value={snapshot.actualKilometers !== undefined ? `${snapshot.actualKilometers.toLocaleString()} km` : 'No actual distance yet'} />
      </View>
      <View style={styles.lifecycleCard}><Text style={styles.cardTitle}>Journey history</Text><Text style={styles.body}>{Object.entries(snapshot.lifecycleCounts).map(([key, value]) => `${capitalize(key)} ${value}`).join('  ·  ') || 'No journeys yet'}</Text></View>
      {snapshot.trackedDurationSeconds !== undefined ? <Metric label="Tracked travel time" value={formatDuration(snapshot.trackedDurationSeconds)} /> : null}
      <Text style={styles.section}>Expenses by currency</Text>
      {snapshot.expenseTotals.length ? snapshot.expenseTotals.map((item) => <View key={item.currencyCode} style={styles.lineCard}><Text style={styles.cardTitle}>{item.currencyCode}</Text><Text style={styles.cardTitle}>{formatMinorAmount(item.amountMinor, item.currencyCode)} {item.currencyCode}</Text></View>) : <Text style={styles.body}>No expense records yet</Text>}
      <Text style={styles.section}>Upcoming journeys</Text>
      {snapshot.upcomingJourneys.length ? snapshot.upcomingJourneys.map((journey) => <JourneyRow key={journey.id} journey={journey} onPress={() => onOpenJourney(journey)} />) : <Text style={styles.body}>No upcoming journeys with a planned date</Text>}
      <Text style={styles.section}>Recent journeys</Text>
      {snapshot.recentJourneys.length ? snapshot.recentJourneys.map((journey) => <JourneyRow key={journey.id} journey={journey} onPress={() => onOpenJourney(journey)} />) : <Text style={styles.body}>Your saved journeys will appear here</Text>}
      <Text style={styles.section}>Vehicle distance</Text>
      {snapshot.vehicleDistances.length ? snapshot.vehicleDistances.map((vehicle) => <View key={vehicle.vehicleId} style={styles.lineCard}><View><Text style={styles.cardTitle}>{vehicle.name}</Text>{vehicle.archived ? <Text style={styles.muted}>Archived</Text> : null}</View><Text style={styles.cardTitle}>{vehicle.kilometers.toLocaleString()} km</Text></View>) : <Text style={styles.body}>Add a vehicle and record actual day distances to see vehicle statistics.</Text>}
    </> : null}
    <Text style={styles.footer}>SAVED LOCALLY · AVAILABLE OFFLINE</Text>
  </ScrollView>;
}

function Metric({ label, value }: { label: string; value: string }) { return <View style={styles.metric}><Text style={styles.metricLabel}>{label}</Text><Text style={styles.metricValue}>{value}</Text></View>; }
function JourneyRow({ journey, onPress }: { journey: JourneySummary; onPress: () => void }) { return <Pressable accessibilityRole="button" onPress={onPress} style={styles.journeyRow}><View style={{ flex: 1 }}><Text style={styles.cardTitle}>{journey.title}</Text><Text style={styles.body}>{MODE_LABELS[journey.mode]} · {capitalize(journey.lifecycle)}</Text></View><Text style={styles.date}>{journey.plannedStartDate ?? '›'}</Text></Pressable>; }
function capitalize(value: string): string { return value.charAt(0).toUpperCase() + value.slice(1); }
function formatDuration(seconds: number): string { const hours = Math.floor(seconds / 3600); const minutes = Math.floor((seconds % 3600) / 60); return hours ? `${hours} hr ${minutes} min` : `${minutes} min`; }

const styles = StyleSheet.create({
  screen: { backgroundColor: COLORS.canvas, flexGrow: 1, paddingHorizontal: 22, paddingTop: 20, paddingBottom: 38 }, back: { color: COLORS.terracotta, fontSize: 14, fontWeight: '700', marginBottom: 23 }, eyebrow: { color: COLORS.terracotta, fontSize: 10, fontWeight: '800', letterSpacing: 1.4 }, title: { color: COLORS.ink, fontSize: 32, fontWeight: '800', marginTop: 5 }, subtitle: { color: COLORS.secondary, fontSize: 13, marginTop: 6, marginBottom: 20 }, metrics: { flexDirection: 'row', gap: 10 }, metric: { backgroundColor: COLORS.white, borderColor: COLORS.line, borderRadius: 15, borderWidth: 1, flex: 1, minHeight: 96, justifyContent: 'center', marginBottom: 10, padding: 14 }, metricLabel: { color: COLORS.secondary, fontSize: 11, fontWeight: '700' }, metricValue: { color: COLORS.ink, fontSize: 19, fontWeight: '800', marginTop: 7 }, lifecycleCard: { backgroundColor: COLORS.softTerracotta, borderRadius: 13, marginTop: 2, padding: 14 }, cardTitle: { color: COLORS.ink, fontSize: 14, fontWeight: '800' }, body: { color: COLORS.secondary, fontSize: 12, lineHeight: 18, marginTop: 5 }, section: { color: COLORS.ink, fontSize: 17, fontWeight: '800', marginTop: 23, marginBottom: 10 }, lineCard: { alignItems: 'center', backgroundColor: COLORS.white, borderColor: COLORS.line, borderRadius: 12, borderWidth: 1, flexDirection: 'row', justifyContent: 'space-between', marginBottom: 7, padding: 13 }, journeyRow: { alignItems: 'center', backgroundColor: COLORS.white, borderColor: COLORS.line, borderRadius: 12, borderWidth: 1, flexDirection: 'row', marginBottom: 7, padding: 13 }, date: { color: COLORS.terracotta, fontSize: 12, fontWeight: '700', marginLeft: 10 }, muted: { color: COLORS.muted, fontSize: 10, marginTop: 3 }, state: { alignItems: 'center', backgroundColor: COLORS.white, borderRadius: 15, justifyContent: 'center', minHeight: 180, padding: 22 }, retry: { marginTop: 12, padding: 10 }, link: { color: COLORS.terracotta, fontWeight: '800' }, footer: { color: COLORS.muted, fontSize: 9, fontWeight: '700', letterSpacing: 1.2, marginTop: 35, textAlign: 'center' },
});
