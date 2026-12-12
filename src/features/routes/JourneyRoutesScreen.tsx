import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import type { JourneySummary } from '../../domain/journey.ts';
import type { PlannedRoute, WaypointKind } from '../../domain/route.ts';
import { createRoute, savePlannedRoute } from '../../application/routes.ts';
import { createLocalId } from '../../domain/ids.ts';
import type { RouteRepository } from '../../infrastructure/sqlite/SQLiteRouteRepository.ts';
import { COLORS } from '../journeys/journeyStyles';

interface DraftPoint { id: string; kind: WaypointKind; label: string; latitude: string; longitude: string }
const emptyPoint = (kind: WaypointKind): DraftPoint => ({ id: createLocalId('wp'), kind, label: '', latitude: '', longitude: '' });

export function JourneyRoutesScreen({ journey, repository, onBack }: { journey: JourneySummary; repository: RouteRepository; onBack: () => void }) {
  const [routes, setRoutes] = useState<PlannedRoute[]>([]);
  const [name, setName] = useState('');
  const [distanceKm, setDistanceKm] = useState('');
  const [durationMinutes, setDurationMinutes] = useState('');
  const [points, setPoints] = useState<DraftPoint[]>([emptyPoint('origin'), emptyPoint('destination')]);
  const [editingId, setEditingId] = useState<string>();
  const [notice, setNotice] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const read = useCallback(async () => {
    try { setRoutes(await repository.listRoutes(journey.id)); }
    catch { setNotice('Routes could not be loaded. Please retry.'); }
    finally { setLoading(false); }
  }, [journey.id, repository]);
  useEffect(() => { void read(); }, [read]);

  const reset = () => { setName(''); setDistanceKm(''); setDurationMinutes(''); setPoints([emptyPoint('origin'), emptyPoint('destination')]); setEditingId(undefined); };
  const startEdit = (route: PlannedRoute) => {
    setEditingId(route.id); setName(route.name);
    setDistanceKm(route.plannedDistanceMeters === undefined ? '' : String(route.plannedDistanceMeters / 1000));
    setDurationMinutes(route.estimatedDurationSeconds === undefined ? '' : String(route.estimatedDurationSeconds / 60));
    setPoints(route.waypoints.map((p) => ({ id: p.id, kind: p.kind, label: p.label ?? '', latitude: String(p.latitude), longitude: String(p.longitude) })));
    setNotice('');
  };
  const persist = async (active?: boolean) => {
    setNotice(''); setSaving(true);
    const now = new Date().toISOString();
    const id = editingId ?? createLocalId('route');
    const isActive = active ?? routes.find((existing) => existing.id === editingId)?.active ?? false;
    const route = createRoute({ id, journeyId: journey.id, name, active: isActive,
      ...(distanceKm.trim() ? { plannedDistanceMeters: Number(distanceKm) * 1000 } : {}),
      ...(durationMinutes.trim() ? { estimatedDurationSeconds: Number(durationMinutes) * 60 } : {}),
      waypoints: points.map((point, sequenceNumber) => ({
      id: point.id, routeId: id, sequenceNumber, kind: point.kind, label: point.label.trim() || undefined,
      latitude: point.latitude.trim() ? Number(point.latitude) : Number.NaN, longitude: point.longitude.trim() ? Number(point.longitude) : Number.NaN, createdAt: routes.find((r) => r.id === editingId)?.waypoints.find((w) => w.id === point.id)?.createdAt ?? now,
    })) }, now);
    const result = await savePlannedRoute(repository, route);
    setSaving(false);
    if (!result.ok) { setNotice(result.error); return; }
    reset(); await read();
  };
  const activate = async (route: PlannedRoute) => {
    const result = await savePlannedRoute(repository, { ...route, active: true, updatedAt: new Date().toISOString() });
    if (!result.ok) { setNotice(result.error); return; }
    await read();
  };
  const remove = async (route: PlannedRoute) => {
    try { await repository.deleteRoute(journey.id, route.id); if (editingId === route.id) reset(); await read(); }
    catch { setNotice('This route could not be deleted. Please try again.'); }
  };

  return <ScrollView contentContainerStyle={styles.container}>
    <View style={styles.header}><Pressable accessibilityRole="button" onPress={onBack}><Text style={styles.back}>‹ Journeys</Text></Pressable><Text style={styles.eyebrow}>ROUTE PLANS</Text><Text style={styles.title}>{journey.title}</Text><Text style={styles.subtitle}>Create coordinate based route alternatives. Road routing and map regions are not available yet.</Text></View>
    {loading ? <ActivityIndicator color={COLORS.terracotta} /> : <>
      <View style={styles.card}><Text style={styles.sectionTitle}>{editingId ? 'Edit route' : 'New route'}</Text>
        <TextInput accessibilityLabel="Route name" placeholder="Route name" value={name} onChangeText={setName} style={styles.input} maxLength={120} />
        <TextInput accessibilityLabel="Planned distance km" placeholder="Optional planned distance (km)" keyboardType="decimal-pad" value={distanceKm} onChangeText={setDistanceKm} style={styles.input} />
        <TextInput accessibilityLabel="Estimated duration minutes" placeholder="Optional estimated duration (minutes)" keyboardType="decimal-pad" value={durationMinutes} onChangeText={setDurationMinutes} style={styles.input} />
        {points.map((point, index) => <View key={point.id} style={{ marginTop: 12 }}>
          <Text style={styles.label}>{point.kind === 'origin' ? 'Origin' : point.kind === 'destination' ? 'Destination' : `Waypoint ${index}`}</Text>
          <TextInput accessibilityLabel={`${point.kind} label`} placeholder="Place label (optional)" value={point.label} onChangeText={(value) => setPoints((items) => items.map((item) => item.id === point.id ? { ...item, label: value } : item))} style={styles.input} />
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <TextInput accessibilityLabel={`${point.kind} latitude`} placeholder="Latitude" keyboardType="numbers-and-punctuation" value={point.latitude} onChangeText={(value) => setPoints((items) => items.map((item) => item.id === point.id ? { ...item, latitude: value } : item))} style={[styles.input, { flex: 1 }]} />
            <TextInput accessibilityLabel={`${point.kind} longitude`} placeholder="Longitude" keyboardType="numbers-and-punctuation" value={point.longitude} onChangeText={(value) => setPoints((items) => items.map((item) => item.id === point.id ? { ...item, longitude: value } : item))} style={[styles.input, { flex: 1 }]} />
          </View>
          {point.kind === 'waypoint' && <View style={{ flexDirection: 'row', gap: 8 }}><Pressable onPress={() => setPoints((items) => reorderDraft(items, point.id, -1))}><Text style={styles.back}>Move up</Text></Pressable><Pressable onPress={() => setPoints((items) => reorderDraft(items, point.id, 1))}><Text style={styles.back}>Move down</Text></Pressable><Pressable onPress={() => setPoints((items) => items.filter((item) => item.id !== point.id))}><Text style={styles.back}>Remove</Text></Pressable></View>}
        </View>)}
        <Pressable accessibilityRole="button" onPress={() => setPoints((items) => [...items.slice(0, -1), emptyPoint('waypoint'), items.at(-1)!])} style={styles.secondaryButton}><Text style={styles.secondaryButtonText}>Add waypoint</Text></Pressable>
        {notice ? <Text accessibilityRole="alert" style={styles.error}>{notice}</Text> : null}
        {journey.lifecycle === 'archived' ? <Text style={styles.subtitle}>Archived journeys are read-only.</Text> : <View style={{ flexDirection: 'row', gap: 8 }}>
          <Pressable accessibilityRole="button" disabled={saving} onPress={() => void persist()} style={styles.primaryButton}><Text style={styles.primaryButtonText}>{saving ? 'Saving…' : 'Save alternative'}</Text></Pressable>
          <Pressable accessibilityRole="button" disabled={saving} onPress={() => void persist(true)} style={styles.secondaryButton}><Text style={styles.secondaryButtonText}>Save as active</Text></Pressable>
        </View>}
        {editingId && <Pressable onPress={reset}><Text style={styles.back}>Cancel edit</Text></Pressable>}
      </View>
      <Text style={styles.sectionTitle}>Saved alternatives</Text>
      {routes.length === 0 ? <View style={styles.card}><Text style={styles.body}>No route plans yet.</Text></View> : routes.map((route) => <View key={route.id} style={styles.card}>
        <Text style={styles.cardTitle}>{route.name}{route.active ? ' · Active' : ''}</Text>
        <Text style={styles.body}>{route.waypoints.length} stops · {route.plannedDistanceMeters === undefined ? 'Distance not estimated' : `${(route.plannedDistanceMeters / 1000).toFixed(1)} km`}</Text>
        {journey.lifecycle !== 'archived' && <View style={{ flexDirection: 'row', gap: 12, marginTop: 10 }}><Pressable onPress={() => startEdit(route)}><Text style={styles.back}>Edit</Text></Pressable>{!route.active && <Pressable onPress={() => void activate(route)}><Text style={styles.back}>Make active</Text></Pressable>}<Pressable onPress={() => void remove(route)}><Text style={styles.back}>Delete</Text></Pressable></View>}
      </View>)}
    </>}
  </ScrollView>;
}

function reorderDraft(points: DraftPoint[], id: string, offset: -1 | 1): DraftPoint[] {
  const result = [...points];
  const index = result.findIndex((point) => point.id === id), target = index + offset;
  if (index < 0 || target < 1 || target >= result.length - 1) return result;
  [result[index], result[target]] = [result[target]!, result[index]!];
  return result;
}

const styles = StyleSheet.create({
  container: { backgroundColor: '#F7F5F0', padding: 22, paddingBottom: 50 },
  header: { marginBottom: 20 }, eyebrow: { color: COLORS.terracotta, fontSize: 10, fontWeight: '800', letterSpacing: 1.4 },
  title: { color: COLORS.ink, fontSize: 28, fontWeight: '800', marginTop: 7 }, subtitle: { color: COLORS.secondary, fontSize: 13, lineHeight: 19, marginTop: 7 },
  back: { color: COLORS.terracotta, fontSize: 13, fontWeight: '700', paddingVertical: 6 }, sectionTitle: { color: COLORS.ink, fontSize: 17, fontWeight: '800', marginBottom: 10 },
  card: { backgroundColor: '#FFFFFF', borderColor: '#E6E8E5', borderRadius: 16, borderWidth: 1, marginBottom: 14, padding: 16 },
  input: { backgroundColor: '#FFFFFF', borderColor: '#E6E8E5', borderRadius: 10, borderWidth: 1, color: COLORS.ink, fontSize: 14, marginTop: 5, paddingHorizontal: 11, paddingVertical: 10 },
  label: { color: COLORS.secondary, fontSize: 12, fontWeight: '700' }, body: { color: COLORS.secondary, fontSize: 13, lineHeight: 19 }, cardTitle: { color: COLORS.ink, fontSize: 16, fontWeight: '800' },
  primaryButton: { alignItems: 'center', backgroundColor: COLORS.terracotta, borderRadius: 10, justifyContent: 'center', marginTop: 12, paddingHorizontal: 12, paddingVertical: 11 },
  primaryButtonText: { color: '#FFFFFF', fontSize: 13, fontWeight: '800' }, secondaryButton: { alignItems: 'center', borderColor: '#E6E8E5', borderRadius: 10, borderWidth: 1, justifyContent: 'center', marginTop: 12, paddingHorizontal: 12, paddingVertical: 11 },
  secondaryButtonText: { color: COLORS.ink, fontSize: 13, fontWeight: '700' }, error: { color: '#A33F39', fontSize: 13, marginTop: 10 },
});
