import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  SafeAreaView,
  StatusBar,
  StyleSheet,
  Text,
  Pressable,
  View,
} from 'react-native';
import type { JourneyRepository } from './src/application/journeys';
import { createJourney, deleteJourney, duplicateJourney, transitionJourney, updateJourney } from './src/application/journeys';
import type { JourneyDraftInput, JourneyLifecycle, JourneySummary } from './src/domain/journey';
import { JourneyFormScreen } from './src/features/journeys/JourneyFormScreen';
import { JourneyListScreen } from './src/features/journeys/JourneyListScreen';
import { JourneyItineraryScreen } from './src/features/itinerary/JourneyItineraryScreen';
import { COLORS } from './src/features/journeys/journeyStyles';
import { openJourneyDatabase } from './src/infrastructure/sqlite/database';
import { SQLiteJourneyRepository } from './src/infrastructure/sqlite/SQLiteJourneyRepository';
import { SQLiteItineraryRepository } from './src/infrastructure/sqlite/SQLiteItineraryRepository';
import type { ItineraryRepository } from './src/infrastructure/sqlite/SQLiteItineraryRepository';
import type { VehicleRepository } from './src/infrastructure/sqlite/SQLiteVehicleRepository';
import { SQLiteVehicleRepository } from './src/infrastructure/sqlite/SQLiteVehicleRepository';
import { VehicleManagementScreen } from './src/features/vehicles/VehicleManagementScreen';
import type { ExpenseRepository } from './src/infrastructure/sqlite/SQLiteExpenseRepository';
import { SQLiteExpenseRepository } from './src/infrastructure/sqlite/SQLiteExpenseRepository';
import { JourneyExpensesScreen } from './src/features/expenses/JourneyExpensesScreen';
import type { DashboardRepository } from './src/application/dashboard';
import { SQLiteDashboardRepository } from './src/infrastructure/sqlite/SQLiteDashboardRepository';
import { DashboardScreen } from './src/features/dashboard/DashboardScreen';
import type { JournalRepository } from './src/infrastructure/sqlite/SQLiteJournalRepository';
import { SQLiteJournalRepository } from './src/infrastructure/sqlite/SQLiteJournalRepository';
import { JourneyJournalScreen } from './src/features/journal/JourneyJournalScreen';
import type { RouteRepository } from './src/infrastructure/sqlite/SQLiteRouteRepository';
import { SQLiteRouteRepository } from './src/infrastructure/sqlite/SQLiteRouteRepository';
import { JourneyRoutesScreen } from './src/features/routes/JourneyRoutesScreen';
import type { SQLiteDatabase } from 'expo-sqlite';
import { BackupRestoreScreen } from './src/features/backup/BackupRestoreScreen';
import { JourneyMediaScreen } from './src/features/media/JourneyMediaScreen';
import type { MediaRepository } from './src/infrastructure/sqlite/SQLiteMediaRepository';
import { SQLiteMediaRepository } from './src/infrastructure/sqlite/SQLiteMediaRepository';
import { JourneyShareScreen } from './src/features/sharing/JourneyShareScreen';
import type { TrackingRepository } from './src/infrastructure/sqlite/SQLiteTrackingRepository';
import { SQLiteTrackingRepository } from './src/infrastructure/sqlite/SQLiteTrackingRepository';
import { appManagedFile } from './src/infrastructure/files/ExpoDocumentProvider';

type Screen = 'list' | 'create' | 'edit' | 'itinerary' | 'vehicles' | 'expenses' | 'dashboard' | 'journal' | 'routes' | 'backup' | 'media' | 'sharing';

export default function App() {
  const [repository, setRepository] = useState<JourneyRepository | null>(null);
  const [itineraryRepository, setItineraryRepository] = useState<ItineraryRepository | null>(null);
  const [vehicleRepository, setVehicleRepository] = useState<VehicleRepository | null>(null);
  const [expenseRepository, setExpenseRepository] = useState<ExpenseRepository | null>(null);
  const [dashboardRepository, setDashboardRepository] = useState<DashboardRepository | null>(null);
  const [journalRepository, setJournalRepository] = useState<JournalRepository | null>(null);
  const [routeRepository, setRouteRepository] = useState<RouteRepository | null>(null);
  const [database, setDatabase] = useState<SQLiteDatabase | null>(null);
  const [mediaRepository, setMediaRepository] = useState<MediaRepository | null>(null);
  const [trackingRepository, setTrackingRepository] = useState<TrackingRepository | null>(null);
  const [databaseError, setDatabaseError] = useState(false);
  const [initializing, setInitializing] = useState(true);
  const [retry, setRetry] = useState(0);
  const [screen, setScreen] = useState<Screen>('list');
  const [refreshKey, setRefreshKey] = useState(0);
  const [selectedJourney, setSelectedJourney] = useState<JourneySummary | null>(null);
  const [listNotice, setListNotice] = useState('');

  useEffect(() => {
    let active = true;
    setInitializing(true);
    setDatabaseError(false);
    openJourneyDatabase().then((database) => {
      const tracking = new SQLiteTrackingRepository(database);
      return tracking.recoverInterruptedSessions(new Date().toISOString()).then(() => ({ database, tracking }));
    }).then(({ database, tracking }) => {
      if (active) {
        setDatabase(database);
        setRepository(new SQLiteJourneyRepository(database));
        setItineraryRepository(new SQLiteItineraryRepository(database));
        setVehicleRepository(new SQLiteVehicleRepository(database));
        setExpenseRepository(new SQLiteExpenseRepository(database));
        setDashboardRepository(new SQLiteDashboardRepository(database));
        setJournalRepository(new SQLiteJournalRepository(database));
        setRouteRepository(new SQLiteRouteRepository(database));
        setMediaRepository(new SQLiteMediaRepository(database));
        setTrackingRepository(tracking);
      }
    }).catch(() => {
      if (active) setDatabaseError(true);
    }).finally(() => {
      if (active) setInitializing(false);
    });
    return () => {
      active = false;
    };
  }, [retry]);

  const submitJourney = (input: JourneyDraftInput) => {
    if (!repository) return Promise.resolve({ ok: false, kind: 'persistence' } as const);
    if (screen === 'edit') {
      if (!selectedJourney) return Promise.resolve({ ok: false, kind: 'not-found' } as const);
      return updateJourney(repository, selectedJourney.id, input);
    }
    return createJourney(repository, input);
  };

  const openJourneyForEditing = async (journey: JourneySummary) => {
    if (!repository) return;
    setListNotice('');
    try {
      const currentJourney = await repository.getById(journey.id);
      if (!currentJourney) {
        setListNotice('This journey is no longer available. The list has not been changed.');
        return;
      }
      setSelectedJourney(currentJourney);
      setScreen('edit');
    } catch {
      setListNotice('This journey could not be opened. Please try again.');
    }
  };

  const returnToListAfterSave = () => {
    setRefreshKey((value) => value + 1);
    setSelectedJourney(null);
    setScreen('list');
  };

  const changeJourneyStatus = (journey: JourneySummary, next: JourneyLifecycle) => {
    if (!repository) return Promise.resolve({ ok: false, kind: 'persistence' } as const);
    return transitionJourney(repository, journey.id, journey.lifecycle, next);
  };

  const duplicateJourneyFromList = async (journey: JourneySummary) => {
    if (!repository) return { ok: false, kind: 'persistence' } as const;
    const result = await duplicateJourney(repository, journey.id);
    if (result.ok) {
      setListNotice(`Created “${result.journey.title}” as a new Draft.`);
      setRefreshKey((value) => value + 1);
    }
    return result;
  };

  const deleteJourneyFromList = async (journey: JourneySummary) => {
    if (!repository || !mediaRepository) return { ok: false, kind: 'persistence' } as const;
    let mediaAssets;
    try { mediaAssets = await mediaRepository.listForJourney(journey.id); }
    catch { return { ok: false, kind: 'persistence' } as const; }
    const result = await deleteJourney(repository, journey.id);
    if (!result.ok) return result;
    const managedAssets = mediaAssets.filter((asset) => asset.provenance === 'managed_highlight' && asset.managedRelativePath);
    let cleanupFailures = 0;
    let cleanupRemoved = 0;
    for (const asset of managedAssets) {
      try {
        const file = appManagedFile(asset.managedRelativePath!);
        if (file.exists) { file.delete(); cleanupRemoved += 1; }
      } catch { cleanupFailures += 1; }
    }
    setRefreshKey((value) => value + 1);
    setListNotice(cleanupFailures
      ? `Journey deleted. ${cleanupFailures} managed highlight file${cleanupFailures === 1 ? '' : 's'} could not be removed. Original gallery files were not changed.`
      : `Journey deleted. ${cleanupRemoved} managed highlight cop${cleanupRemoved === 1 ? 'y' : 'ies'} removed; original gallery files were not changed.`);
    return result;
  };

  const openItinerary = async (journey: JourneySummary) => {
    if (!repository) return;
    try {
      const current = await repository.getById(journey.id);
      if (!current) {
        setListNotice('This journey is no longer available. Refresh the list and try again.');
        return;
      }
      setSelectedJourney(current);
      setScreen('itinerary');
    } catch {
      setListNotice('This journey could not be opened. Please try again.');
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="dark-content" />
      {initializing ? (
        <View style={styles.centerState}>
          <ActivityIndicator color={COLORS.terracotta} size="large" />
          <Text style={styles.stateText}>Preparing your travel journal…</Text>
        </View>
      ) : databaseError || !repository ? (
        <View style={styles.centerState}>
          <Text style={styles.errorTitle}>Your journal could not be opened</Text>
          <Text style={styles.stateText}>Your saved data has not been changed. Try opening it again.</Text>
          <Pressable accessibilityRole="button" onPress={() => setRetry((value) => value + 1)} style={styles.retryButton}>
            <Text style={styles.retryText}>Try again</Text>
          </Pressable>
        </View>
      ) : screen === 'dashboard' && dashboardRepository ? (
        <DashboardScreen repository={dashboardRepository} onBack={() => { setScreen('list'); setRefreshKey((value) => value + 1); }} onOpenJourney={(journey) => void openItinerary(journey)} />
      ) : screen === 'vehicles' && vehicleRepository && repository ? (
        <VehicleManagementScreen journeys={repository} onBack={() => { setScreen('list'); setRefreshKey((value) => value + 1); }} repository={vehicleRepository} />
      ) : screen === 'journal' && selectedJourney && journalRepository && itineraryRepository ? (
        <JourneyJournalScreen
          itinerary={itineraryRepository}
          journey={selectedJourney}
          onBack={() => { setSelectedJourney(null); setScreen('list'); setRefreshKey((value) => value + 1); }}
          repository={journalRepository}
        />
      ) : screen === 'routes' && selectedJourney && routeRepository ? (
        <JourneyRoutesScreen journey={selectedJourney} repository={routeRepository} onBack={() => { setSelectedJourney(null); setScreen('list'); setRefreshKey((value) => value + 1); }} />
      ) : screen === 'backup' && database ? (
        <BackupRestoreScreen database={database} onBack={() => { setScreen('list'); setRefreshKey((value) => value + 1); }} />
      ) : screen === 'media' && selectedJourney && mediaRepository && itineraryRepository ? (
        <JourneyMediaScreen journey={selectedJourney} repository={mediaRepository} itinerary={itineraryRepository} onBack={() => { setSelectedJourney(null); setScreen('list'); setRefreshKey((value) => value + 1); }} />
      ) : screen === 'sharing' && selectedJourney && itineraryRepository && expenseRepository && journalRepository && routeRepository && trackingRepository && mediaRepository ? (
        <JourneyShareScreen journey={selectedJourney} itinerary={itineraryRepository} expenses={expenseRepository} journal={journalRepository} routes={routeRepository} tracking={trackingRepository} media={mediaRepository} onBack={() => { setSelectedJourney(null); setScreen('list'); setRefreshKey((value) => value + 1); }} />
      ) : screen === 'expenses' && selectedJourney && expenseRepository && itineraryRepository && mediaRepository ? (
        <JourneyExpensesScreen
          itinerary={itineraryRepository}
          journey={selectedJourney}
          media={mediaRepository}
          onBack={() => { setSelectedJourney(null); setScreen('list'); setRefreshKey((value) => value + 1); }}
          repository={expenseRepository}
        />
      ) : screen === 'itinerary' && selectedJourney && itineraryRepository && trackingRepository ? (
        <JourneyItineraryScreen
          journey={selectedJourney}
          trackingRepository={trackingRepository}
          onBack={() => { setSelectedJourney(null); setScreen('list'); setRefreshKey((value) => value + 1); }}
          repository={itineraryRepository}
        />
      ) : screen === 'create' || screen === 'edit' ? (
        <JourneyFormScreen
          initialJourney={screen === 'edit' ? selectedJourney ?? undefined : undefined}
          onBack={() => {
            setSelectedJourney(null);
            setScreen('list');
          }}
          onSaved={returnToListAfterSave}
          onSubmit={submitJourney}
        />
      ) : (
        <JourneyListScreen
          listNotice={listNotice}
          onCreate={() => {
            setListNotice('');
            setScreen('create');
          }}
          onVehicles={() => { setListNotice(''); setScreen('vehicles'); }}
          onDashboard={() => { setListNotice(''); setScreen('dashboard'); }}
          onBackup={() => { setListNotice(''); setScreen('backup'); }}
          onEdit={openJourneyForEditing}
          onOpenItinerary={openItinerary}
          onOpenExpenses={async (journey) => {
            if (!repository) return;
            try {
              const current = await repository.getById(journey.id);
              if (!current) { setListNotice('This journey is no longer available. Refresh the list and try again.'); return; }
              setSelectedJourney(current); setScreen('expenses');
            } catch { setListNotice('This journey could not be opened. Please try again.'); }
          }}
          onOpenJournal={async (journey) => {
            if (!repository) return;
            try {
              const current = await repository.getById(journey.id);
              if (!current) { setListNotice('This journey is no longer available. Refresh the list and try again.'); return; }
              setSelectedJourney(current); setScreen('journal');
            } catch { setListNotice('This journey could not be opened. Please try again.'); }
          }}
          onOpenRoutes={async (journey) => {
            if (!repository) return;
            try {
              const current = await repository.getById(journey.id);
              if (!current) { setListNotice('This journey is no longer available. Refresh the list and try again.'); return; }
              setSelectedJourney(current); setScreen('routes');
            } catch { setListNotice('This journey could not be opened. Please try again.'); }
          }}
          onOpenMedia={async (journey) => {
            if (!repository) return;
            try {
              const current = await repository.getById(journey.id);
              if (!current) { setListNotice('This journey is no longer available. Refresh the list and try again.'); return; }
              setSelectedJourney(current); setScreen('media');
            } catch { setListNotice('This journey could not be opened. Please try again.'); }
          }}
          onShare={async (journey) => {
            if (!repository) return;
            try {
              const current = await repository.getById(journey.id);
              if (!current) { setListNotice('This journey is no longer available. Refresh the list and try again.'); return; }
              setSelectedJourney(current); setScreen('sharing');
            } catch { setListNotice('This journey could not be opened. Please try again.'); }
          }}
          onDuplicate={duplicateJourneyFromList}
          onDelete={deleteJourneyFromList}
          onStatusChanged={() => setRefreshKey((value) => value + 1)}
          refreshKey={refreshKey}
          repository={repository}
          onTransition={changeJourneyStatus}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { backgroundColor: COLORS.canvas, flex: 1 },
  centerState: { alignItems: 'center', flex: 1, justifyContent: 'center', padding: 30 },
  errorTitle: { color: COLORS.ink, fontSize: 18, fontWeight: '800', textAlign: 'center' },
  stateText: { color: COLORS.secondary, fontSize: 14, lineHeight: 21, marginTop: 12, textAlign: 'center' },
  retryButton: { borderColor: COLORS.line, borderRadius: 10, borderWidth: 1, marginTop: 20, paddingHorizontal: 22, paddingVertical: 11 },
  retryText: { color: COLORS.ink, fontSize: 14, fontWeight: '700' },
});
