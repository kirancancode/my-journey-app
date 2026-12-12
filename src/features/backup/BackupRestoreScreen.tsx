import { useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import type { SQLiteDatabase } from 'expo-sqlite';
import type { InspectedBackup } from '../../infrastructure/backup/archive.ts';
import { inspectDatabaseBackup, previewDatabaseBackup, createDatabaseBackup, restoreDatabaseBackup } from '../../application/backups.ts';
import { chooseArchiveToImport, savePortableArchive } from '../../infrastructure/files/ExpoDocumentProvider.ts';
import { COLORS } from '../journeys/journeyStyles';

export function BackupRestoreScreen({ database, onBack }: { database: SQLiteDatabase; onBack: () => void }) {
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [inspected, setInspected] = useState<InspectedBackup>();
  const [preview, setPreview] = useState<{ backupKind: string; databaseSchemaVersion: number; journeyCount: number; highlightFileCount: number; matchingJourneyIds: string[]; replacementRequired: boolean }>();

  const exportBackup = async (kind: 'essential' | 'complete') => {
    setBusy(true); setError(''); setNotice('');
    try {
      const bytes = await createDatabaseBackup(database, kind);
      const name = `myjourney-${kind}-${new Date().toISOString().replaceAll(':', '-').replaceAll('.', '-')}.zip`;
      const uri = await savePortableArchive(bytes, name);
      if (!uri) { setNotice('Archive export was canceled. No file was created.'); return; }
      setNotice(`${kind === 'complete' ? 'Complete' : 'Essential'} backup saved to the selected folder.`);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Backup could not be created.');
    } finally { setBusy(false); }
  };

  const importBackup = async () => {
    setBusy(true); setError(''); setNotice(''); setPreview(undefined); setInspected(undefined);
    try {
      const bytes = await chooseArchiveToImport();
      if (!bytes) { setNotice('Backup selection was canceled.'); return; }
      const backup = inspectDatabaseBackup(bytes);
      const summary = await previewDatabaseBackup(database, backup);
      setInspected(backup); setPreview(summary);
      setNotice('Backup checks passed. Review the details before choosing restore.');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Backup could not be inspected. Your saved data was not changed.');
    } finally { setBusy(false); }
  };

  const restore = async () => {
    if (!inspected || !preview) return;
    setBusy(true); setError(''); setNotice('');
    try {
      await restoreDatabaseBackup(database, inspected, true, async (recoveryArchive) => {
        const recoveryName = `myjourney-pre-restore-${new Date().toISOString().replaceAll(':', '-').replaceAll('.', '-')}.zip`;
        const uri = await savePortableArchive(recoveryArchive, recoveryName);
        if (!uri) throw new Error('Choose a location and save the pre-restore recovery archive. No replacement was performed.');
      });
      setInspected(undefined); setPreview(undefined);
      setNotice('Restore completed. Reopen the journey list to review the restored library.');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Restore failed. Check the recovery archive before retrying.');
    } finally { setBusy(false); }
  };

  return <ScrollView contentContainerStyle={styles.container}>
    <Pressable accessibilityRole="button" onPress={onBack}><Text style={styles.back}>‹ Journeys</Text></Pressable>
    <Text style={styles.eyebrow}>YOUR DATA</Text><Text style={styles.title}>Backup & restore</Text>
    <Text style={styles.copy}>Save a portable copy to a folder you choose, or inspect a backup before replacing this library. Everything works offline.</Text>
    <View style={styles.card}>
      <Text style={styles.section}>Essential backup</Text><Text style={styles.copy}>Includes your SQLite travel journal. It does not include selected media files.</Text>
      <Button title="Save essential ZIP" disabled={busy} onPress={() => void exportBackup('essential')} />
      <Text style={styles.section}>Complete backup</Text><Text style={styles.copy}>Also includes available Journey Highlights kept by MyJourney. Original gallery and document files are not copied.</Text>
      <Button title="Save complete ZIP" disabled={busy} onPress={() => void exportBackup('complete')} />
      <Text style={styles.disclosure}>Backup ZIP files are not encrypted. Store them somewhere you control.</Text>
    </View>
    <View style={styles.card}>
      <Text style={styles.section}>Restore a backup</Text><Text style={styles.copy}>Inspection checks archive paths, CRC, SHA-256, SQLite integrity, schema migrations, and journey ID overlap before showing a restore preview.</Text>
      <Button title="Choose backup ZIP" disabled={busy} onPress={() => void importBackup()} />
      {preview && <View style={styles.preview}>
        <Text style={styles.section}>Restore preview</Text>
        <Text style={styles.copy}>Type: {preview.backupKind} · Format v1 · Database schema v{preview.databaseSchemaVersion}</Text>
        <Text style={styles.copy}>Journeys: {preview.journeyCount} · Highlight files: {preview.highlightFileCount}</Text>
        <Text style={styles.copy}>Matching journey IDs: {preview.matchingJourneyIds.length ? preview.matchingJourneyIds.join(', ') : 'none'}</Text>
        {preview.replacementRequired && <Text style={styles.warning}>Restore replaces the complete local library. Before replacement, save the recovery ZIP when prompted.</Text>}
        <Button title="Replace this library with the selected backup" disabled={busy} onPress={() => void restore()} />
      </View>}
      <Text style={styles.disclosure}>Restore replaces the library; record-level merge is not available. No replacement occurs until you tap the restore button.</Text>
    </View>
    {busy && <View style={styles.busy}><ActivityIndicator color={COLORS.terracotta} /><Text style={styles.copy}>Working with your local data…</Text></View>}
    {notice ? <Text accessibilityRole="alert" style={styles.notice}>{notice}</Text> : null}
    {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
  </ScrollView>;
}

function Button({ title, disabled, onPress }: { title: string; disabled: boolean; onPress: () => void }) {
  return <Pressable accessibilityRole="button" disabled={disabled} onPress={onPress} style={[styles.button, disabled && { opacity: 0.5 }]}><Text style={styles.buttonText}>{title}</Text></Pressable>;
}

const styles = StyleSheet.create({
  container: { backgroundColor: '#F7F5F0', padding: 22, paddingBottom: 48 },
  back: { color: COLORS.terracotta, fontSize: 13, fontWeight: '700', paddingVertical: 10 },
  eyebrow: { color: COLORS.terracotta, fontSize: 10, fontWeight: '800', letterSpacing: 1.4, marginTop: 8 },
  title: { color: COLORS.ink, fontSize: 28, fontWeight: '800', marginTop: 6 },
  copy: { color: COLORS.secondary, fontSize: 13, lineHeight: 19, marginTop: 7 },
  section: { color: COLORS.ink, fontSize: 16, fontWeight: '800', marginTop: 16 },
  card: { backgroundColor: '#FFFFFF', borderColor: '#E6E8E5', borderRadius: 16, borderWidth: 1, marginTop: 16, padding: 16 },
  button: { alignItems: 'center', backgroundColor: COLORS.terracotta, borderRadius: 10, marginTop: 14, padding: 13 },
  buttonText: { color: '#FFFFFF', fontSize: 13, fontWeight: '800', textAlign: 'center' },
  disclosure: { color: COLORS.muted, fontSize: 11, lineHeight: 16, marginTop: 12 },
  warning: { backgroundColor: '#F9EDEA', borderRadius: 9, color: '#A33F39', fontSize: 12, lineHeight: 18, marginTop: 12, padding: 10 },
  preview: { borderTopColor: '#E6E8E5', borderTopWidth: 1, marginTop: 14, paddingTop: 2 },
  busy: { alignItems: 'center', padding: 20 },
  notice: { color: COLORS.green, fontSize: 13, lineHeight: 19, marginTop: 12 },
  error: { color: '#A33F39', fontSize: 13, lineHeight: 19, marginTop: 12 },
});
