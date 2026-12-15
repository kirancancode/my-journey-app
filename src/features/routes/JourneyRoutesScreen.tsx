import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Camera, GeoJSONSource, Layer, Map, OfflineManager } from '@maplibre/maplibre-react-native';
import type { MapRef, OfflinePack, OfflinePackStatus } from '@maplibre/maplibre-react-native';
import type { JourneySummary } from '../../domain/journey.ts';
import type { PlannedRoute, WaypointKind } from '../../domain/route.ts';
import { createRoute, savePlannedRoute } from '../../application/routes.ts';
import { createLocalId } from '../../domain/ids.ts';
import type { RouteRepository } from '../../infrastructure/sqlite/SQLiteRouteRepository.ts';
import { COLORS } from '../journeys/journeyStyles';
import { JOURNEY_MAP_STYLE } from '../../infrastructure/maps/config';

const MAX_OFFLINE_TILES = 700;
const MAX_OFFLINE_BYTES = 45 * 1024 * 1024;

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
  const [selectedPointId, setSelectedPointId] = useState<string>();
  const [visibleBounds, setVisibleBounds] = useState<[number, number, number, number]>();
  const [offlinePacks, setOfflinePacks] = useState<Array<{ pack: OfflinePack; status?: OfflinePackStatus }>>([]);
  const [offlineBusy, setOfflineBusy] = useState(false);
  const [offlineMessage, setOfflineMessage] = useState('');
  const mapRef = useRef<MapRef>(null);
  const mounted = useRef(true);
  const offlineRequesting = useRef(false);
  const read = useCallback(async () => {
    try { setRoutes(await repository.listRoutes(journey.id)); }
    catch { setNotice('Routes could not be loaded. Please retry.'); }
    finally { setLoading(false); }
  }, [journey.id, repository]);
  useEffect(() => { void read(); }, [read]);

  useEffect(() => {
    mounted.current = true;
    void OfflineManager.getPacks().then(async (packs) => {
      const entries = await Promise.all(packs.map(async (pack) => ({ pack, status: await pack.status().catch(() => undefined) })));
      if (mounted.current) setOfflinePacks(entries);
    }).catch(() => { if (mounted.current) setOfflineMessage('Saved offline map areas could not be loaded.'); });
    return () => { mounted.current = false; };
  }, []);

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

  const placeOnMap = (longitude: number, latitude: number) => {
    if (!selectedPointId) return;
    setPoints((items) => items.map((item) => item.id === selectedPointId ? { ...item, latitude: latitude.toFixed(6), longitude: longitude.toFixed(6) } : item));
    setSelectedPointId(undefined);
  };

  const downloadOfflineArea = async () => {
    if (offlineRequesting.current) return;
    offlineRequesting.current = true;
    setOfflineMessage('');
    try {
      const bounds = visibleBounds ?? await mapRef.current?.getBounds();
      if (!bounds) throw new Error('Wait for the map to finish loading, then try again.');
      const projectedTiles = estimateTiles(bounds, 7, 12);
      if (projectedTiles > MAX_OFFLINE_TILES) throw new Error(`Zoom in on a smaller area before downloading. This view covers about ${projectedTiles.toLocaleString()} tiles; each download is limited to ${MAX_OFFLINE_TILES.toLocaleString()} projected tiles.`);
      if (offlinePacks.some((entry) => entry.status?.state === 'active')) throw new Error('Wait for the current map download to finish before starting another.');
      setOfflineBusy(true);
      let createdPack: OfflinePack | undefined;
      createdPack = await OfflineManager.createPack({
        mapStyle: JOURNEY_MAP_STYLE,
        bounds,
        minZoom: 7,
        maxZoom: 12,
        metadata: { name: `MyJourney ${journey.title}`, journeyId: journey.id, createdAt: new Date().toISOString() },
      }, (pack, status) => {
        if (!mounted.current) return;
        setOfflinePacks((items) => upsertPack(items, pack, status));
        if (status.completedTileCount > 3000 || status.completedTileSize >= MAX_OFFLINE_BYTES) {
          void createdPack?.pause();
          setOfflineMessage('The app paused this area at its offline download safety limit. Delete it and choose a smaller area.');
        }
      }, (_pack, failure) => {
        if (mounted.current) { setOfflineMessage(`Map download failed: ${failure.message}`); setOfflineBusy(false); }
      });
      const status = await createdPack.status();
      if (mounted.current) {
        setOfflinePacks((items) => upsertPack(items, createdPack!, status));
        setOfflineMessage('Offline map download started. Keep the app open until it completes.');
      }
    } catch (cause) {
      if (mounted.current) setOfflineMessage(cause instanceof Error ? cause.message : 'This map area could not be downloaded. Connect to the internet and try again.');
    } finally { offlineRequesting.current = false; if (mounted.current) setOfflineBusy(false); }
  };

  const deleteOfflineArea = async (pack: OfflinePack) => {
    setOfflineMessage('');
    try {
      await OfflineManager.deletePack(pack.id);
      setOfflinePacks((items) => items.filter((entry) => entry.pack.id !== pack.id));
    } catch { setOfflineMessage('The offline map area could not be removed.'); }
  };

  const validCoordinates = points
    .filter((point) => point.longitude.trim() !== '' && point.latitude.trim() !== '')
    .map((point) => [Number(point.longitude), Number(point.latitude)] as [number, number])
    .filter(([longitude, latitude]) => Number.isFinite(longitude) && Number.isFinite(latitude) && Math.abs(longitude) <= 180 && Math.abs(latitude) <= 90);
  const mapCenter = validCoordinates[0] ?? [78.9629, 20.5937];
  const geoJson = {
    type: 'FeatureCollection' as const,
    features: [
      ...(validCoordinates.length >= 2 ? [{ type: 'Feature' as const, properties: {}, geometry: { type: 'LineString' as const, coordinates: validCoordinates } }] : []),
      ...validCoordinates.map((coordinate, index) => ({ type: 'Feature' as const, properties: { sequence: index }, geometry: { type: 'Point' as const, coordinates: coordinate } })),
    ],
  };

  return <ScrollView contentContainerStyle={styles.container}>
    <View style={styles.header}><Text style={styles.eyebrow}>ROUTE PLANS</Text><Text style={styles.title}>{journey.title}</Text><Text style={styles.subtitle}>Create coordinate based route alternatives. Road routing and map regions are not available yet.</Text></View>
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
          <Pressable accessibilityRole="button" accessibilityState={{ selected: selectedPointId === point.id }} onPress={() => setSelectedPointId(point.id)} style={styles.placeButton}><Text style={styles.placeButtonText}>{selectedPointId === point.id ? 'Selected · tap map to place' : 'Place on map'}</Text></Pressable>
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
      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Map and offline areas</Text>
        <Text style={styles.body}>Tap the map to place the selected stop. Map tiles load from OpenFreeMap when online. Downloads are limited to a small visible area for offline use.</Text>
        <View style={styles.mapFrame}>
          <Map ref={mapRef} mapStyle={JOURNEY_MAP_STYLE} style={styles.map} attribution attributionPosition={{ bottom: 8, right: 8 }} compass scaleBar onRegionDidChange={(event) => setVisibleBounds(event.nativeEvent.bounds)} onPress={(event) => placeOnMap(event.nativeEvent.lngLat[0], event.nativeEvent.lngLat[1])}>
            <Camera initialViewState={{ center: mapCenter, zoom: validCoordinates.length ? 8 : 4 }} />
            <GeoJSONSource id="planned-route" data={geoJson}>
              <Layer id="planned-route-line" type="line" paint={{ 'line-color': '#C94F36', 'line-width': 4 }} />
              <Layer id="planned-route-points" type="circle" paint={{ 'circle-color': '#C94F36', 'circle-radius': 6, 'circle-stroke-color': '#FFFFFF', 'circle-stroke-width': 2 }} />
            </GeoJSONSource>
          </Map>
        </View>
        <Text style={styles.mapAttribution}>© OpenStreetMap contributors · OpenFreeMap</Text>
        <Pressable accessibilityRole="button" disabled={offlineBusy} onPress={() => void downloadOfflineArea()} style={[styles.secondaryButton, offlineBusy && { opacity: 0.5 }]}><Text style={styles.secondaryButtonText}>{offlineBusy ? 'Preparing map…' : 'Download visible area'}</Text></Pressable>
        {offlineMessage ? <Text accessibilityRole="alert" style={styles.body}>{offlineMessage}</Text> : null}
        {offlinePacks.map(({ pack, status }) => <View key={pack.id} style={styles.offlineRow}>
          <View style={{ flex: 1 }}><Text style={styles.cardTitle}>{String(pack.metadata.name ?? 'Offline map area')}</Text><Text style={styles.body}>{status ? status.state === 'complete' ? `${status.completedTileCount} tiles · ${(status.completedTileSize / 1024 / 1024).toFixed(1)} MB` : `${status.state} · ${Math.round(status.percentage)}% · ${status.completedTileCount} tiles` : 'Status unavailable'}</Text></View>
          {status?.state === 'active' ? <Pressable accessibilityRole="button" onPress={() => void pack.pause()}><Text style={styles.back}>Pause</Text></Pressable> : null}
          <Pressable accessibilityRole="button" onPress={() => void deleteOfflineArea(pack)}><Text style={styles.back}>Delete</Text></Pressable>
        </View>)}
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

function upsertPack(items: Array<{ pack: OfflinePack; status?: OfflinePackStatus }>, pack: OfflinePack, status: OfflinePackStatus) {
  const remaining = items.filter((item) => item.pack.id !== pack.id);
  return [{ pack, status }, ...remaining];
}

function estimateTiles(bounds: [number, number, number, number], minZoom: number, maxZoom: number): number {
  const [west, south, east, north] = bounds;
  const tileX = (longitude: number, zoom: number) => Math.floor((longitude + 180) / 360 * 2 ** zoom);
  const tileY = (latitude: number, zoom: number) => {
    const radians = Math.max(-85.0511, Math.min(85.0511, latitude)) * Math.PI / 180;
    return Math.floor((1 - Math.asinh(Math.tan(radians)) / Math.PI) / 2 * 2 ** zoom);
  };
  let total = 0;
  for (let zoom = minZoom; zoom <= maxZoom; zoom += 1) {
    total += Math.max(0, tileX(east, zoom) - tileX(west, zoom) + 1) * Math.max(0, tileY(south, zoom) - tileY(north, zoom) + 1);
  }
  return total;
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
  placeButton: { alignSelf: 'flex-start', backgroundColor: '#F8EAE4', borderRadius: 8, marginTop: 7, paddingHorizontal: 10, paddingVertical: 7 }, placeButtonText: { color: COLORS.terracotta, fontSize: 12, fontWeight: '700' },
  mapFrame: { borderRadius: 12, height: 300, marginTop: 12, overflow: 'hidden' }, map: { flex: 1 }, mapAttribution: { color: COLORS.secondary, fontSize: 10, marginTop: 6 }, offlineRow: { alignItems: 'center', borderTopColor: '#E6E8E5', borderTopWidth: 1, flexDirection: 'row', gap: 12, marginTop: 10, paddingTop: 10 },
  label: { color: COLORS.secondary, fontSize: 12, fontWeight: '700' }, body: { color: COLORS.secondary, fontSize: 13, lineHeight: 19 }, cardTitle: { color: COLORS.ink, fontSize: 16, fontWeight: '800' },
  primaryButton: { alignItems: 'center', backgroundColor: COLORS.terracotta, borderRadius: 10, justifyContent: 'center', marginTop: 12, paddingHorizontal: 12, paddingVertical: 11 },
  primaryButtonText: { color: '#FFFFFF', fontSize: 13, fontWeight: '800' }, secondaryButton: { alignItems: 'center', borderColor: '#E6E8E5', borderRadius: 10, borderWidth: 1, justifyContent: 'center', marginTop: 12, paddingHorizontal: 12, paddingVertical: 11 },
  secondaryButtonText: { color: COLORS.ink, fontSize: 13, fontWeight: '700' }, error: { color: '#A33F39', fontSize: 13, marginTop: 10 },
});
