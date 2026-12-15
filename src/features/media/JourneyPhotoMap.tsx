import { useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Camera, GeoJSONSource, Layer, Map } from '@maplibre/maplibre-react-native';
import type { MediaAsset } from '../../domain/media';
import { JOURNEY_MAP_STYLE } from '../../infrastructure/maps/config';
import { COLORS } from '../journeys/journeyStyles';

export function JourneyPhotoMap({ assets }: { assets: MediaAsset[] }) {
  const [selectedId, setSelectedId] = useState<string>();
  const positioned = assets.filter((asset) => asset.latitude !== undefined && asset.longitude !== undefined);
  const selected = positioned.find((asset) => asset.id === selectedId);
  const center: [number, number] = positioned[0] ? [positioned[0].longitude!, positioned[0].latitude!] : [78.9629, 20.5937];
  const data = useMemo(() => ({
    type: 'FeatureCollection' as const,
    features: positioned.map((asset) => ({
      type: 'Feature' as const,
      properties: { id: asset.id },
      geometry: { type: 'Point' as const, coordinates: [asset.longitude!, asset.latitude!] },
    })),
  }), [positioned]);

  if (!positioned.length) return null;
  return <View style={styles.card}>
    <Text style={styles.title}>Photo map</Text>
    <Text style={styles.copy}>{positioned.length} selected item{positioned.length === 1 ? '' : 's'} with capture coordinates. Tap a marker to see its caption.</Text>
    <View style={styles.mapFrame}>
      <Map mapStyle={JOURNEY_MAP_STYLE} style={styles.map} attribution attributionPosition={{ bottom: 8, right: 8 }} compass scaleBar>
        <Camera initialViewState={{ center, zoom: 7 }} />
        <GeoJSONSource id="journey-photo-points" data={data} onPress={(event) => {
          event.stopPropagation();
          const assetId = event.nativeEvent.features[0]?.properties?.id;
          if (typeof assetId === 'string') setSelectedId(assetId);
        }}>
          <Layer id="journey-photo-markers" type="circle" paint={{ 'circle-color': '#C94F36', 'circle-radius': 7, 'circle-stroke-color': '#FFFFFF', 'circle-stroke-width': 2 }} />
        </GeoJSONSource>
      </Map>
    </View>
    <Text style={styles.attribution}>© OpenStreetMap contributors · OpenFreeMap</Text>
    {selected ? <View style={styles.selected}><Text style={styles.selectedTitle}>{selected.fileName}</Text><Text style={styles.copy}>{selected.caption || 'No caption'} · {selected.latitude?.toFixed(5)}, {selected.longitude?.toFixed(5)}</Text></View> : null}
  </View>;
}

const styles = StyleSheet.create({
  card: { backgroundColor: '#FFF', borderColor: '#E6E8E5', borderRadius: 14, borderWidth: 1, marginTop: 14, padding: 14 },
  title: { color: COLORS.ink, fontSize: 16, fontWeight: '800' }, copy: { color: COLORS.secondary, fontSize: 12, lineHeight: 17, marginTop: 5 },
  mapFrame: { borderRadius: 10, height: 250, marginTop: 11, overflow: 'hidden' }, map: { flex: 1 },
  attribution: { color: COLORS.secondary, fontSize: 10, marginTop: 5 },
  selected: { borderTopColor: '#E6E8E5', borderTopWidth: 1, marginTop: 9, paddingTop: 9 }, selectedTitle: { color: COLORS.ink, fontSize: 12, fontWeight: '700' },
});
