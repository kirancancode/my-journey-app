import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import * as Location from 'expo-location';
import { DismissibleNotice } from '../shared/DismissibleNotice';
import type { JourneySummary } from '../../domain/journey';
import { calculateTrackDistance, elapsedTrackingSeconds } from '../../domain/tracking';
import type { TrackingSession } from '../../domain/tracking';
import { changeTrackingState, startTracking } from '../../application/tracking';
import type { TrackingRepository } from '../../infrastructure/sqlite/SQLiteTrackingRepository';
import { startBackgroundLocationUpdates, stopBackgroundLocationUpdates } from '../../infrastructure/location/BackgroundLocationTask';
import { COLORS } from '../journeys/journeyStyles';

interface Props { journey: JourneySummary; repository: TrackingRepository; onBack: () => void }

export function JourneyTrackingScreen({ journey, repository, onBack }: Props) {
  const [sessions, setSessions] = useState<TrackingSession[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [now, setNow] = useState(new Date().toISOString());
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try { setSessions(await repository.listSessions(journey.id)); setError(''); }
    catch { setError('Tracking history could not be loaded. Your saved points have not been changed.'); }
    finally { setLoading(false); }
  }, [journey.id, repository]);

  useEffect(() => { void load(); const refresh = setInterval(() => void load(), 5000); const clock = setInterval(() => setNow(new Date().toISOString()), 1000); return () => { clearInterval(refresh); clearInterval(clock); }; }, [load]);

  const current = sessions.find((session) => session.state !== 'stopped');

  const requestPermissions = async (): Promise<boolean> => {
    let foreground = await Location.getForegroundPermissionsAsync();
    if (foreground.status !== 'granted') foreground = await Location.requestForegroundPermissionsAsync();
    if (foreground.status !== 'granted') {
      setError(foreground.canAskAgain
        ? 'Location permission is needed before tracking can start.'
        : 'Location permission is disabled for MyJourney. Allow location access in Android Settings, then try again.');
      return false;
    }
    let background = await Location.getBackgroundPermissionsAsync();
    if (background.status !== 'granted') background = await Location.requestBackgroundPermissionsAsync();
    if (background.status !== 'granted') {
      setError(background.canAskAgain
        ? 'Allow location access all the time so tracking can continue when the screen is off.'
        : 'Background location is disabled for MyJourney. In Android Settings, allow all the time to record while the screen is off.');
      return false;
    }
    return true;
  };

  const begin = async () => {
    setBusy(true); setError(''); setNotice('');
    try {
      if (journey.lifecycle === 'archived') throw new Error('Archived journeys are read-only.');
      const recordingIds = await repository.listRecordingSessionIds();
      if (recordingIds.length) throw new Error('Another journey is currently recording GPS. Pause or stop it first so location is never copied into two journeys.');
      if (!await requestPermissions()) return;
      const session = await startTracking(repository, journey.id);
      await startBackgroundLocationUpdates();
      setNotice('GPS tracking started. Keep the MyJourney notification visible; Android may limit updates in the background.');
      await load();
      if (session.state !== 'recording') setError('The tracking session was saved but could not be started.');
    } catch (cause) {
      if (cause instanceof Error && cause.message.startsWith('Another journey')) setError(cause.message);
      else if (cause instanceof Error && cause.message === 'Archived journeys are read-only.') setError(cause.message);
      else {
        try {
          const saved = await repository.getActive(journey.id);
          if (saved?.state === 'recording') await changeTrackingState(repository, saved, 'stop');
          await stopBackgroundLocationUpdates();
        } catch { /* The session remains visible for recovery on the next load. */ }
        setError('GPS could not be started. Check location and background permissions, then try again.');
        await load();
      }
    } finally { setBusy(false); }
  };

  const change = async (action: 'pause' | 'resume' | 'stop') => {
    if (!current) return;
    setBusy(true); setError(''); setNotice('');
    let serviceWarning: string | undefined;
    try {
      if (action === 'resume') {
        const activeElsewhere = (await repository.listRecordingSessionIds()).filter((sessionId) => sessionId !== current.id);
        if (activeElsewhere.length) throw new Error('Another journey is currently recording GPS. Pause or stop it first before resuming this one.');
        if (!await requestPermissions()) return;
      }
      const changed = await changeTrackingState(repository, current, action, new Date().toISOString());
      if (!changed) throw new Error('This GPS session changed. Refresh the screen and try again.');
      if (action === 'pause' || action === 'stop') {
        try { await stopBackgroundLocationUpdates(); }
        catch { serviceWarning = 'The session was saved as paused/stopped, so new points are rejected. Android could not confirm that the location service stopped.'; }
      } else {
        try { await startBackgroundLocationUpdates(); }
        catch (cause) {
          await changeTrackingState(repository, { ...current, state: 'recording' }, 'pause', new Date().toISOString());
          throw cause;
        }
      }
      await load();
      setNotice(serviceWarning ?? (action === 'pause' ? 'Tracking paused. Saved route points are preserved.' : action === 'stop' ? 'Tracking stopped and saved on this device.' : 'Tracking resumed in a new route segment.'));
    } catch (cause) {
      setError(cause instanceof Error && (cause.message.includes('Another journey') || cause.message.includes('changed')) ? cause.message : 'The GPS session could not be updated. Saved route points are preserved.');
      await load();
    } finally { setBusy(false); }
  };

  return <ScrollView contentContainerStyle={styles.container}>
    
    <Text style={styles.eyebrow}>ON-DEVICE GPS TRACKING</Text>
    <Text style={styles.title}>{journey.title}</Text>
    <Text style={styles.copy}>Location points stay in this app’s local database. Android runs a foreground location service while tracking, subject to device and battery settings.</Text>

    {loading ? <ActivityIndicator color={COLORS.terracotta} style={{ marginTop: 22 }} /> : current ? <>
      <View style={styles.card}>
        <Text style={styles.status}>{stateLabel(current.state)}</Text>
        <Text style={styles.metric}>{formatDuration(elapsedTrackingSeconds(current, now))}</Text>
        <Text style={styles.copy}>Active travel time · {formatDistance(calculateTrackDistance(current.points))} · {current.points.length} GPS points</Text>
        {current.state === 'recovery_needed' ? <Text style={styles.recovery}>Tracking was interrupted. The last saved point is preserved; no location was recorded during the interruption. Resume starts a separate route segment.</Text> : null}
        {current.state === 'recording' ? <Action label="Pause tracking" disabled={busy} onPress={() => void change('pause')} /> : null}
        {current.state === 'paused' || current.state === 'recovery_needed' ? <Action label={current.state === 'paused' ? 'Resume tracking' : 'Recover and resume'} disabled={busy} onPress={() => void change('resume')} /> : null}
        {current.state !== 'stopped' ? <Action label="Stop tracking" disabled={busy} secondary onPress={() => void change('stop')} /> : null}
      </View>
    </> : <View style={styles.card}>
      <Text style={styles.section}>Ready when you are</Text>
      <Text style={styles.copy}>MyJourney needs foreground and background location permission to record a route with the screen off.</Text>
      <Action label={busy ? 'Starting GPS…' : 'Start GPS tracking'} disabled={busy || journey.lifecycle === 'archived'} onPress={() => void begin()} />
    </View>}

    {sessions.filter((session) => session.state === 'stopped').length > 0 ? <>
      <Text style={styles.section}>Previous recordings</Text>
      {sessions.filter((session) => session.state === 'stopped').map((session) => <View key={session.id} style={styles.history}>
        <Text style={styles.historyTitle}>{new Date(session.startedAt).toLocaleString()}</Text>
        <Text style={styles.copy}>{formatDistance(calculateTrackDistance(session.points))} · {formatDuration(elapsedTrackingSeconds(session, now))} · {session.points.length} points</Text>
      </View>)}
    </> : null}
    <DismissibleNotice message={notice} textStyle={styles.notice} onDismiss={() => setNotice('')} />
    {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
  </ScrollView>;
}

function Action({ label, disabled, onPress, secondary = false }: { label: string; disabled: boolean; onPress: () => void; secondary?: boolean }) {
  return <Pressable accessibilityRole="button" disabled={disabled} onPress={onPress} style={[styles.action, secondary && styles.secondaryAction, disabled && styles.disabled]}><Text style={[styles.actionText, secondary && styles.secondaryText]}>{label}</Text></Pressable>;
}
function stateLabel(state: TrackingSession['state']): string { return state === 'recording' ? 'RECORDING' : state === 'paused' ? 'PAUSED' : state === 'recovery_needed' ? 'RECOVERY NEEDED' : 'STOPPED'; }
function formatDuration(seconds: number): string { const hours = Math.floor(seconds / 3600), minutes = Math.floor(seconds % 3600 / 60), remainder = seconds % 60; return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(remainder).padStart(2, '0')}`; }
function formatDistance(meters: number): string { return meters >= 1000 ? `${(meters / 1000).toFixed(2)} km` : `${Math.round(meters)} m`; }

const styles = StyleSheet.create({
  container: { backgroundColor: '#F7F5F0', flexGrow: 1, padding: 22, paddingBottom: 44 },
  back: { color: COLORS.terracotta, fontSize: 13, fontWeight: '700', paddingVertical: 10 },
  eyebrow: { color: COLORS.terracotta, fontSize: 10, fontWeight: '800', letterSpacing: 1.3 },
  title: { color: COLORS.ink, fontSize: 28, fontWeight: '800', marginTop: 6 },
  copy: { color: COLORS.secondary, fontSize: 13, lineHeight: 19, marginTop: 6 },
  card: { backgroundColor: '#FFF', borderColor: '#E6E8E5', borderRadius: 14, borderWidth: 1, marginTop: 18, padding: 16 },
  status: { color: COLORS.terracotta, fontSize: 11, fontWeight: '900', letterSpacing: 1.2 },
  metric: { color: COLORS.ink, fontSize: 34, fontVariant: ['tabular-nums'], fontWeight: '800', marginTop: 12 },
  section: { color: COLORS.ink, fontSize: 16, fontWeight: '800', marginTop: 22 },
  recovery: { backgroundColor: '#FFF3D9', borderRadius: 9, color: '#725118', fontSize: 12, lineHeight: 18, marginTop: 14, padding: 11 },
  action: { alignItems: 'center', backgroundColor: COLORS.terracotta, borderRadius: 11, marginTop: 16, padding: 14 },
  actionText: { color: '#FFF', fontSize: 13, fontWeight: '800' },
  secondaryAction: { backgroundColor: '#FFF', borderColor: '#C94F36', borderWidth: 1 },
  secondaryText: { color: COLORS.terracotta }, disabled: { opacity: 0.5 },
  history: { backgroundColor: '#FFF', borderColor: '#E6E8E5', borderRadius: 12, borderWidth: 1, marginTop: 8, padding: 12 },
  historyTitle: { color: COLORS.ink, fontSize: 13, fontWeight: '700' },
  notice: { color: COLORS.green, fontSize: 12, lineHeight: 18, marginTop: 14 },
  error: { color: COLORS.danger, fontSize: 12, lineHeight: 18, marginTop: 14 },
});
