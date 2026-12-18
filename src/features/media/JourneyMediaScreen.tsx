import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Image, Linking, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { File } from 'expo-file-system';
import { DismissibleNotice } from '../shared/DismissibleNotice';
import type { JourneySummary } from '../../domain/journey.ts';
import type { MediaAsset } from '../../domain/media.ts';
import type { MediaRepository } from '../../infrastructure/sqlite/SQLiteMediaRepository.ts';
import type { ItineraryRepository } from '../../infrastructure/sqlite/SQLiteItineraryRepository.ts';
import type { JourneyDay } from '../../domain/itinerary.ts';
import { addSelectedMedia, pickJourneyMedia, preserveJourneyHighlight } from '../../application/mediaFiles.ts';
import { validateMediaAsset } from '../../domain/media.ts';
import { COLORS } from '../journeys/journeyStyles';
import { JourneyPhotoMap } from './JourneyPhotoMap';
import { appManagedFile } from '../../infrastructure/files/ExpoDocumentProvider';

export function JourneyMediaScreen({ journey, repository, itinerary, onBack }: { journey: JourneySummary; repository: MediaRepository; itinerary: ItineraryRepository; onBack: () => void }) {
  const [assets, setAssets] = useState<MediaAsset[]>([]);
  const [days, setDays] = useState<JourneyDay[]>([]);
  const [selectedDayId, setSelectedDayId] = useState('');
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const readOnly = true;
  const load = useCallback(async () => {
    try { const [mediaRows, dayRows] = await Promise.all([repository.listForJourney(journey.id), itinerary.listDays(journey.id)]); setAssets(mediaRows); setDays(dayRows); setError(''); }
    catch { setError('Travel media could not be loaded.'); }
    finally { setLoading(false); }
  }, [itinerary, journey.id, repository]);
  useEffect(() => { void load(); }, [load]);

  const add = async () => {
    setBusy(true); setNotice(''); setError('');
    try {
      const selected = await pickJourneyMedia();
      if (!selected) { setNotice('Selection canceled. No media was added.'); return; }
      for (const item of selected) {
        const type = item.mimeType?.startsWith('video/') ? 'video' : 'photo';
        await addSelectedMedia(repository, { journeyId: journey.id, selected: item, mediaType: type, ...(selectedDayId ? { journeyDayId: selectedDayId } : {}) });
      }
      setNotice(`${selected.length} item${selected.length === 1 ? '' : 's'} added as references. Original files remain in their existing location.`);
      await load();
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Selected media could not be added.'); }
    finally { setBusy(false); }
  };

  const preserve = async (asset: MediaAsset) => {
    setBusy(true); setError(''); setNotice('');
    try {
      const highlight = await preserveJourneyHighlight(asset);
      await repository.save(highlight);
      setNotice('A managed Journey Highlight copy was saved. The original item was left unchanged.');
      await load();
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'The highlight copy could not be saved.'); }
    finally { setBusy(false); }
  };

  const checkAccess = async (asset: MediaAsset) => {
    try {
      const file = new File(asset.sourceUri!);
      const availability = file.exists ? 'available' : 'missing';
      await repository.setAvailability(asset.id, journey.id, availability, new Date().toISOString());
      await load();
    } catch {
      await repository.setAvailability(asset.id, journey.id, 'permission_expired', new Date().toISOString());
      await load();
    }
  };

  const remove = (asset: MediaAsset) => Alert.alert('Remove this media association?', 'The original file and any managed highlight file will not be deleted.', [
    { text: 'Cancel', style: 'cancel' },
    { text: 'Remove association', style: 'destructive', onPress: () => { void repository.removeAssociation(asset.id, journey.id).then(load).catch(() => setError('The association could not be removed.')); } },
  ]);

  return <ScrollView contentContainerStyle={styles.container}>
    
    <Text style={styles.eyebrow}>PHOTOS, VIDEOS & FILES</Text><Text style={styles.title}>{journey.title}</Text>
    <Text style={styles.copy}>View photos, videos, and files collected across this journey. Add and manage them from a place in the itinerary.</Text>
    {!readOnly && <>
      <Text style={styles.label}>Associate with a travel day (optional)</Text>
      <View style={styles.dayOptions}><Pressable onPress={() => setSelectedDayId('')} style={[styles.dayChip, !selectedDayId && styles.dayChipSelected]}><Text style={styles.dayText}>Journey</Text></Pressable>{days.map((day) => <Pressable key={day.id} onPress={() => setSelectedDayId(day.id)} style={[styles.dayChip, selectedDayId === day.id && styles.dayChipSelected]}><Text style={styles.dayText}>Day {day.dayNumber}</Text></Pressable>)}</View>
      <Pressable accessibilityRole="button" disabled={busy} onPress={() => void add()} style={styles.button}><Text style={styles.buttonText}>{busy ? 'Working…' : 'Choose photos or videos'}</Text></Pressable>
    </>}
    <DismissibleNotice message={notice} textStyle={styles.notice} onDismiss={() => setNotice('')} />
    {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
    {!loading ? <Text style={styles.copy}>Photos {assets.filter((item) => item.mediaType === 'photo').length} · Videos {assets.filter((item) => item.mediaType === 'video').length}</Text> : null}
    {loading ? <ActivityIndicator color={COLORS.terracotta} style={{ marginTop: 20 }} /> : assets.length === 0 ? <View style={styles.card}><Text style={styles.copy}>No selected media is associated with this journey.</Text></View> : <>
      <JourneyPhotoMap assets={assets} />
      <Text style={styles.section}>Photos ({assets.filter((item) => item.mediaType === 'photo').length})</Text>
      {assets.filter((item) => item.mediaType === 'photo').map((asset) => <MediaCard key={asset.id} asset={asset} days={days} editable={!readOnly} onSave={(caption, tags, journeyDayId, capturedAt, latitude, longitude) => { const updated = { ...asset, caption, tags, journeyDayId, capturedAt, latitude, longitude, updatedAt: new Date().toISOString() }; const validationError = validateMediaAsset(updated); if (validationError) { setError(validationError); return; } void repository.save(updated).then(load).catch(() => setError('Media details could not be saved.')); }} onCheck={() => void checkAccess(asset)} onHighlight={() => void preserve(asset)} onRemove={() => remove(asset)} />)}
      <Text style={styles.section}>Videos ({assets.filter((item) => item.mediaType === 'video').length})</Text>
      {assets.filter((item) => item.mediaType === 'video').map((asset) => <MediaCard key={asset.id} asset={asset} days={days} editable={!readOnly} onSave={(caption, tags, journeyDayId, capturedAt, latitude, longitude) => { const updated = { ...asset, caption, tags, journeyDayId, capturedAt, latitude, longitude, updatedAt: new Date().toISOString() }; const validationError = validateMediaAsset(updated); if (validationError) { setError(validationError); return; } void repository.save(updated).then(load).catch(() => setError('Media details could not be saved.')); }} onCheck={() => void checkAccess(asset)} onHighlight={() => void preserve(asset)} onRemove={() => remove(asset)} />)}
    </>}
  </ScrollView>;
}

function MediaCard({ asset, days, editable, onSave, onCheck, onHighlight, onRemove }: { asset: MediaAsset; days: JourneyDay[]; editable: boolean; onSave: (caption: string, tags: string[], journeyDayId?: string, capturedAt?: string, latitude?: number, longitude?: number) => void; onCheck: () => void; onHighlight: () => void; onRemove: () => void }) {
  const [caption, setCaption] = useState(asset.caption ?? '');
  const [tags, setTags] = useState(asset.tags.join(', '));
  const [journeyDayId, setJourneyDayId] = useState(asset.journeyDayId ?? '');
  const [capturedAt, setCapturedAt] = useState(asset.capturedAt ?? '');
  const [latitude, setLatitude] = useState(asset.latitude === undefined ? '' : String(asset.latitude));
  const [longitude, setLongitude] = useState(asset.longitude === undefined ? '' : String(asset.longitude));
  const [preview, setPreview] = useState(false);
  const dayName = days.find((day) => day.id === asset.journeyDayId)?.dayNumber;
  const isReference = asset.provenance !== 'managed_highlight';
  const uri = asset.sourceUri ?? (asset.managedRelativePath ? appManagedFile(asset.managedRelativePath).uri : '');
  return <View style={styles.card}>
    {asset.mediaType === 'photo' && asset.availability === 'available' ? <Pressable accessibilityRole="button" accessibilityLabel={`Preview ${asset.fileName}`} onPress={() => setPreview(true)}><Image source={{ uri }} style={styles.thumbnail} resizeMode="cover" /></Pressable> : asset.mediaType === 'video' ? <Pressable accessibilityRole="button" accessibilityLabel={`Open video ${asset.fileName}`} onPress={() => { if (asset.sourceUri) void Linking.openURL(asset.sourceUri); }} style={styles.video}><Text style={styles.videoIcon}>▶</Text></Pressable> : null}
    <Text style={styles.itemTitle}>{asset.fileName}</Text>
    <Text style={styles.copy}>{asset.mediaType} · {asset.provenance.replaceAll('_', ' ')} · {asset.availability.replaceAll('_', ' ')}{dayName ? ` · Day ${dayName}` : ''}</Text>
    {(asset.capturedAt || asset.latitude !== undefined) && <Text style={styles.copy}>{asset.capturedAt ? `Captured ${asset.capturedAt}` : ''}{asset.latitude !== undefined ? ` · ${asset.latitude.toFixed(5)}, ${asset.longitude?.toFixed(5)}` : ''}</Text>}
    {editable ? <>
      <TextInput accessibilityLabel="Media caption" placeholder="Caption" value={caption} onChangeText={setCaption} style={styles.input} maxLength={1000} />
      <TextInput accessibilityLabel="Media tags" placeholder="Tags, separated by commas" value={tags} onChangeText={setTags} style={styles.input} />
      <Text style={styles.label}>Capture details (optional)</Text>
      <TextInput accessibilityLabel="Capture date and time" placeholder="Capture time (ISO, e.g. 2026-12-10T14:30:00Z)" value={capturedAt} onChangeText={setCapturedAt} style={styles.input} autoCapitalize="none" />
      <View style={styles.coordinateRow}>
        <TextInput accessibilityLabel="Media latitude" placeholder="Latitude" keyboardType="decimal-pad" value={latitude} onChangeText={setLatitude} style={[styles.input, styles.coordinateInput]} />
        <TextInput accessibilityLabel="Media longitude" placeholder="Longitude" keyboardType="decimal-pad" value={longitude} onChangeText={setLongitude} style={[styles.input, styles.coordinateInput]} />
      </View>
      <Text style={styles.label}>Travel day</Text><View style={styles.dayOptions}>
        <Pressable accessibilityRole="radio" accessibilityState={{ selected: !journeyDayId }} onPress={() => setJourneyDayId('')} style={[styles.dayChip, !journeyDayId && styles.dayChipSelected]}><Text style={styles.dayText}>Journey</Text></Pressable>
        {days.map((day) => <Pressable accessibilityRole="radio" accessibilityState={{ selected: journeyDayId === day.id }} key={day.id} onPress={() => setJourneyDayId(day.id)} style={[styles.dayChip, journeyDayId === day.id && styles.dayChipSelected]}><Text style={styles.dayText}>Day {day.dayNumber}</Text></Pressable>)}
      </View>
      <View style={styles.actions}><Pressable onPress={() => onSave(caption, tags.split(',').map((tag) => tag.trim()).filter(Boolean), journeyDayId || undefined, capturedAt.trim() || undefined, latitude.trim() ? Number(latitude) : undefined, longitude.trim() ? Number(longitude) : undefined)}><Text style={styles.link}>Save details</Text></Pressable>
        {isReference && <Pressable onPress={onHighlight}><Text style={styles.link}>Preserve highlight</Text></Pressable>}
        {isReference && <Pressable onPress={onCheck}><Text style={styles.link}>Check file access</Text></Pressable>}
        <Pressable onPress={onRemove}><Text style={styles.remove}>Remove</Text></Pressable></View>
    </> : asset.caption ? <Text style={styles.copy}>{asset.caption}</Text> : null}
    <Modal visible={preview} transparent animationType="fade" onRequestClose={() => setPreview(false)}><Pressable style={styles.preview} onPress={() => setPreview(false)}><Image source={{ uri }} style={styles.previewImage} resizeMode="contain" /></Pressable></Modal>
  </View>;
}

const styles = StyleSheet.create({
  container: { backgroundColor: '#F7F5F0', padding: 22, paddingBottom: 45 }, section: { color: COLORS.ink, fontSize: 17, fontWeight: '800', marginTop: 18 }, back: { color: COLORS.terracotta, fontSize: 13, fontWeight: '700', paddingVertical: 10 },
  eyebrow: { color: COLORS.terracotta, fontSize: 10, fontWeight: '800', letterSpacing: 1.3 }, title: { color: COLORS.ink, fontSize: 28, fontWeight: '800', marginTop: 6 },
  copy: { color: COLORS.secondary, fontSize: 13, lineHeight: 19, marginTop: 7 }, button: { alignItems: 'center', backgroundColor: COLORS.terracotta, borderRadius: 11, marginTop: 15, padding: 13 }, buttonText: { color: '#FFF', fontSize: 13, fontWeight: '800' },
  notice: { color: COLORS.green, fontSize: 12, lineHeight: 18, marginTop: 12 }, error: { color: COLORS.danger, fontSize: 12, lineHeight: 18, marginTop: 12 }, card: { backgroundColor: '#FFF', borderColor: '#E6E8E5', borderRadius: 14, borderWidth: 1, marginTop: 12, padding: 14 },
  thumbnail: { backgroundColor: COLORS.canvas, borderRadius: 10, height: 180, marginBottom: 12, width: "100%" }, video: { alignItems: "center", backgroundColor: COLORS.canvas, borderRadius: 10, height: 125, justifyContent: "center", marginBottom: 12 }, videoIcon: { color: COLORS.terracotta, fontSize: 36 }, preview: { alignItems: "center", backgroundColor: "#000000EE", flex: 1, justifyContent: "center", padding: 20 }, previewImage: { height: "92%", width: "100%" }, itemTitle: { color: COLORS.ink, fontSize: 15, fontWeight: '800' }, input: { backgroundColor: '#FFF', borderColor: '#E6E8E5', borderRadius: 9, borderWidth: 1, color: COLORS.ink, marginTop: 10, paddingHorizontal: 11, paddingVertical: 9 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 13, marginTop: 12 }, link: { color: COLORS.terracotta, fontSize: 12, fontWeight: '700' }, remove: { color: COLORS.danger, fontSize: 12, fontWeight: '700' },
  label: { color: COLORS.secondary, fontSize: 12, fontWeight: '700', marginTop: 14 }, dayOptions: { flexDirection: 'row', flexWrap: 'wrap', gap: 7, marginTop: 7 }, dayChip: { backgroundColor: '#FFF', borderColor: '#E6E8E5', borderRadius: 8, borderWidth: 1, paddingHorizontal: 10, paddingVertical: 7 }, dayChipSelected: { backgroundColor: COLORS.softTerracotta, borderColor: COLORS.terracotta }, dayText: { color: COLORS.ink, fontSize: 11, fontWeight: '700' }, coordinateRow: { flexDirection: 'row', gap: 9 }, coordinateInput: { flex: 1 },
});


