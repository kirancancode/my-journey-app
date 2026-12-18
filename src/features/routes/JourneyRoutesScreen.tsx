import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Camera, GeoJSONSource, Layer, Map, OfflineManager } from '@maplibre/maplibre-react-native';
import { DismissibleNotice } from '../shared/DismissibleNotice';
import type { MapRef, OfflinePack, OfflinePackStatus } from '@maplibre/maplibre-react-native';
import type { JourneySummary } from '../../domain/journey.ts';
import type { RouteRepository } from '../../infrastructure/sqlite/SQLiteRouteRepository.ts';
import type { ItineraryRepository } from '../../infrastructure/sqlite/SQLiteItineraryRepository';
import type { TrackingRepository } from '../../infrastructure/sqlite/SQLiteTrackingRepository';
import { projectJourneyMap } from '../../domain/maps';
import { COLORS } from '../journeys/journeyStyles';
import { JOURNEY_MAP_STYLE } from '../../infrastructure/maps/config';

const MAX_OFFLINE_TILES = 700;
const MAX_OFFLINE_BYTES = 45 * 1024 * 1024;

export function JourneyRoutesScreen({ journey, repository, itinerary, tracking }: { journey: JourneySummary; repository: RouteRepository; itinerary: ItineraryRepository; tracking: TrackingRepository; onBack: () => void }) {
  const [mapData, setMapData] = useState<ReturnType<typeof projectJourneyMap>>();
  const [notice, setNotice] = useState('');
  const [loading, setLoading] = useState(true);
  const [visibleBounds, setVisibleBounds] = useState<[number, number, number, number]>();
  const [offlinePacks, setOfflinePacks] = useState<Array<{ pack: OfflinePack; status?: OfflinePackStatus }>>([]);
  const [offlineBusy, setOfflineBusy] = useState(false);
  const [offlineMessage, setOfflineMessage] = useState('');
  const mapRef = useRef<MapRef>(null);
  const mounted = useRef(true);
  const offlineRequesting = useRef(false);
  const read = useCallback(async () => {
    setLoading(true); setNotice('');
    try {
      const [days, routes, sessions] = await Promise.all([itinerary.listDays(journey.id), repository.listRoutes(journey.id), tracking.listSessions(journey.id)]);
      days.sort((a, b) => a.dayNumber - b.dayNumber);
      const stops = (await Promise.all(days.map((day) => itinerary.listStops(day.id)))).flat();
      setMapData(projectJourneyMap(stops, sessions, routes, {
        ...(journey.startedLatitude !== undefined && journey.startedLongitude !== undefined ? { start: { latitude: journey.startedLatitude, longitude: journey.startedLongitude } } : {}),
        ...(journey.reachedLatitude !== undefined && journey.reachedLongitude !== undefined ? { end: { latitude: journey.reachedLatitude, longitude: journey.reachedLongitude } } : {}),
      }));
    }
    catch { setNotice('Journey map data could not be loaded. Please retry.'); }
    finally { setLoading(false); }
  }, [itinerary, journey.id, repository, tracking]);
  useEffect(() => { void read(); }, [read]);

  useEffect(() => {
    mounted.current = true;
    void OfflineManager.getPacks().then(async (packs) => {
      const entries = await Promise.all(packs.map(async (pack) => ({ pack, status: await pack.status().catch(() => undefined) })));
      if (mounted.current) setOfflinePacks(entries);
    }).catch(() => { if (mounted.current) setOfflineMessage('Saved offline map areas could not be loaded.'); });
    return () => { mounted.current = false; };
  }, []);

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

  return <ScrollView contentContainerStyle={styles.container}>
    <View style={styles.header}><Text style={styles.eyebrow}>JOURNEY MAP</Text><Text style={styles.title}>{journey.title}</Text><Text style={styles.subtitle}>Planned places, recorded arrivals and GPS tracks.</Text></View>
    {loading ? <ActivityIndicator color={COLORS.terracotta} /> : !mapData ? <View><DismissibleNotice message={notice} textStyle={styles.error} onDismiss={() => setNotice('')} /><Pressable accessibilityRole="button" onPress={() => void read()}><Text style={styles.back}>Try again</Text></Pressable></View> : <>
      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Map and offline areas</Text>
        <Text style={styles.body}>Orange: planned places (straight lines, not road directions). Green: arrivals. Blue: GPS track. Map tiles are requested from OpenFreeMap when online.{mapData.usingSavedRoute ? ' Showing your saved active route because no planned place coordinates are available.' : ''}</Text>
        <View style={styles.mapFrame}>
          <Map ref={mapRef} mapStyle={JOURNEY_MAP_STYLE} style={styles.map} attribution attributionPosition={{ bottom: 8, right: 8 }} compass scaleBar onRegionDidChange={(event) => setVisibleBounds(event.nativeEvent.bounds)}>
            <Camera initialViewState={{ center: mapData.center ?? [78.9629, 20.5937], zoom: mapData.center ? 8 : 4 }} />
            <GeoJSONSource id="planned-route" data={mapData.planned}>
              <Layer id="planned-route-line" type="line" paint={{ 'line-color': '#C94F36', 'line-width': 4 }} />
              <Layer id="planned-route-points" type="circle" paint={{ 'circle-color': '#C94F36', 'circle-radius': 6, 'circle-stroke-color': '#FFFFFF', 'circle-stroke-width': 2 }} />
            </GeoJSONSource>
            <GeoJSONSource id="recorded-arrivals" data={mapData.arrivals}><Layer id="arrival-points" type="circle" paint={{ 'circle-color': '#3E7B62', 'circle-radius': 6, 'circle-stroke-color': '#FFFFFF', 'circle-stroke-width': 2 }} /></GeoJSONSource>
            <GeoJSONSource id="recorded-track" data={mapData.track}><Layer id="track-lines" type="line" paint={{ 'line-color': '#3274B8', 'line-width': 3 }} /><Layer id="track-points" type="circle" paint={{ 'circle-color': '#3274B8', 'circle-radius': 3 }} /></GeoJSONSource>
          </Map>
        </View>
        <Text style={styles.mapAttribution}>© OpenStreetMap contributors · OpenFreeMap</Text>
        <Pressable accessibilityRole="button" disabled={offlineBusy} onPress={() => void downloadOfflineArea()} style={[styles.secondaryButton, offlineBusy && { opacity: 0.5 }]}><Text style={styles.secondaryButtonText}>{offlineBusy ? 'Preparing map…' : 'Download visible area'}</Text></Pressable>
        <DismissibleNotice message={offlineMessage} textStyle={styles.body} onDismiss={() => setOfflineMessage('')} />
        {offlinePacks.map(({ pack, status }) => <View key={pack.id} style={styles.offlineRow}>
          <View style={{ flex: 1 }}><Text style={styles.cardTitle}>{String(pack.metadata.name ?? 'Offline map area')}</Text><Text style={styles.body}>{status ? status.state === 'complete' ? `${status.completedTileCount} tiles · ${(status.completedTileSize / 1024 / 1024).toFixed(1)} MB` : `${status.state} · ${Math.round(status.percentage)}% · ${status.completedTileCount} tiles` : 'Status unavailable'}</Text></View>
          {status?.state === 'active' ? <Pressable accessibilityRole="button" onPress={() => void pack.pause()}><Text style={styles.back}>Pause</Text></Pressable> : null}
          <Pressable accessibilityRole="button" onPress={() => void deleteOfflineArea(pack)}><Text style={styles.back}>Delete</Text></Pressable>
        </View>)}
      </View>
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
