import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  BackHandler,
  Linking,
  StatusBar,
  StyleSheet,
  Text,
  Pressable,
  View,
} from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import type { JourneyRepository } from './src/application/journeys';
import { createJourney, deleteJourney, duplicateJourney, transitionJourney, updateJourney } from './src/application/journeys';
import { journeySectionLifecycle } from './src/application/journeySections';
import type { JourneyDraftInput, JourneyLifecycle, JourneySummary } from './src/domain/journey';
import { localCalendarDate } from './src/domain/dates';
import { createLocalId } from './src/domain/ids';
import { JourneyFormScreen } from './src/features/journeys/JourneyFormScreen';
import { JourneyListScreen } from './src/features/journeys/JourneyListScreen';
import { JourneyDetailsScreen } from './src/features/journeys/JourneyDetailsScreen';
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
import { SharedPlaceScreen } from './src/features/sharing/SharedPlaceScreen';
import type { TrackingRepository } from './src/infrastructure/sqlite/SQLiteTrackingRepository';
import { SQLiteTrackingRepository } from './src/infrastructure/sqlite/SQLiteTrackingRepository';
import { appManagedFile } from './src/infrastructure/files/ExpoDocumentProvider';
import { JourneyTrackingScreen } from './src/features/tracking/JourneyTrackingScreen';
import { stopBackgroundLocationUpdates } from './src/infrastructure/location/BackgroundLocationTask';

type Screen = 'list' | 'details' | 'create' | 'edit' | 'itinerary' | 'vehicles' | 'expenses' | 'dashboard' | 'journal' | 'routes' | 'backup' | 'media' | 'sharing' | 'tracking';
type MainDestination = Extract<Screen, 'list' | 'dashboard' | 'vehicles' | 'backup'>;

export default function App() {
  return <SafeAreaProvider><JourneyApp /></SafeAreaProvider>;
}

function JourneyApp() {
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
  const [sharedPlaces, setSharedPlaces] = useState<Array<{ id: string; text: string }>>([]);
  const sharedPlace = sharedPlaces[0];
  const dismissSharedPlace = () => setSharedPlaces((items) => items.slice(1));

  useEffect(() => {
    let active = true;
    const receive = (url: string) => {
      try {
        const parsed = new URL(url);
        if (parsed.protocol === 'myjourney:' && parsed.hostname === 'shared-place') setSharedPlaces((items) => [...items, { id: createLocalId('shared'), text: parsed.searchParams.get('text') ?? '' }]);
      } catch { if (active) setListNotice('The shared place link could not be read.'); }
    };
    const subscription = Linking.addEventListener('url', ({ url }) => receive(url));
    Linking.getInitialURL().then((url) => { if (active && url) receive(url); }).catch(() => { if (active) setListNotice('The shared place link could not be read.'); });
    return () => { active = false; subscription.remove(); };
  }, []);

  const navigateToMain = (destination: MainDestination) => {
    setSelectedJourney(null);
    setListNotice('');
    setScreen(destination);
    if (destination === 'list') setRefreshKey((value) => value + 1);
  };

  const openNewJourney = () => {
    setSelectedJourney(null);
    setListNotice('');
    setScreen('create');
  };

  const loadJourneyPresentation = async (journey: JourneySummary) => {
    if (!itineraryRepository) return journey;
    const days = await itineraryRepository.listDays(journey.id);
    const stops = await Promise.all(days.map((day) => itineraryRepository.listStops(day.id)));
    const hasOngoingPlace = stops.some((dayStops) => dayStops.some((stop) => stop.status === 'arrived'));
    return { ...journey, displayLifecycle: journeySectionLifecycle(journey, hasOngoingPlace, localCalendarDate()) };
  };

  const returnFromJourneyTool = async () => {
    if (selectedJourney && screen !== 'details' && repository) {
      try {
        const current = await repository.getById(selectedJourney.id);
        if (current) setSelectedJourney(await loadJourneyPresentation(current));
      } catch { /* Keep the last loaded details available when a refresh fails. */ }
      setScreen('details');
    } else {
      setSelectedJourney(null);
      setScreen('list');
      setRefreshKey((value) => value + 1);
    }
  };

  useEffect(() => {
    if (sharedPlace && screen === 'list') {
      const subscription = BackHandler.addEventListener('hardwareBackPress', () => { dismissSharedPlace(); return true; });
      return () => subscription.remove();
    }
    if (screen === 'list' || screen === 'create' || screen === 'edit') return;
    if (screen === 'itinerary') return;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      if (selectedJourney && screen !== 'details') void returnFromJourneyTool();
      else { setSelectedJourney(null); setScreen('list'); setRefreshKey((value) => value + 1); }
      return true;
    });
    return () => subscription.remove();
  }, [screen, selectedJourney, repository, sharedPlace]);

  useEffect(() => {
    let active = true;
    setInitializing(true);
    setDatabaseError(false);
    openJourneyDatabase().then((database) => {
      const tracking = new SQLiteTrackingRepository(database);
      return tracking.recoverInterruptedSessions(new Date().toISOString()).then(async () => {
        try { await stopBackgroundLocationUpdates(); } catch { /* Recovery still preserves the local session and points. */ }
        return { database, tracking };
      });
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
      return updateJourney(repository, selectedJourney.id, selectedJourney.lifecycle, input);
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
      if (currentJourney.lifecycle === 'archived') {
        setListNotice('Archived journeys are read-only.');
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
    if (screen === 'edit' && selectedJourney) {
      void repository?.getById(selectedJourney.id).then(async (journey) => { if (journey) setSelectedJourney(await loadJourneyPresentation(journey)); setScreen('details'); });
    } else { setSelectedJourney(null); setScreen('list'); }
  };

  const openJourneySection = async (journey: JourneySummary, destination: Screen) => {
    if (!repository) return;
    try {
      const current = await repository.getById(journey.id);
      if (!current) { setListNotice('This journey is no longer available. Refresh the list and try again.'); return; }
      setSelectedJourney(await loadJourneyPresentation(current));
      setScreen(destination);
    } catch { setListNotice('This journey could not be opened. Please try again.'); }
  };

  const refreshJourneyDetails = async () => {
    if (!selectedJourney || !repository) return;
    const current = await repository.getById(selectedJourney.id);
    if (current) setSelectedJourney(await loadJourneyPresentation(current));
    setRefreshKey((value) => value + 1);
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
      {sharedPlace && screen !== 'list' ? <Text style={styles.stateText}>A shared place is waiting. Return to Journeys to review it.</Text> : null}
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
      ) : sharedPlace && screen === 'list' && itineraryRepository ? (
        <SharedPlaceScreen key={sharedPlace.id} text={sharedPlace.text} journeys={repository} itinerary={itineraryRepository} onClose={dismissSharedPlace} onSaved={() => { dismissSharedPlace(); setRefreshKey((value) => value + 1); setListNotice('Shared place added to the selected day.'); }} />
      ) : screen === 'dashboard' && dashboardRepository ? (
        <DashboardScreen repository={dashboardRepository} onBack={() => { setScreen('list'); setRefreshKey((value) => value + 1); }} onOpenJourney={(journey) => void openItinerary(journey)} />
      ) : screen === 'vehicles' && vehicleRepository && repository ? (
        <VehicleManagementScreen journeys={repository} onBack={() => { setScreen('list'); setRefreshKey((value) => value + 1); }} repository={vehicleRepository} />
      ) : screen === 'details' && selectedJourney && vehicleRepository && itineraryRepository && trackingRepository ? (
        <JourneyDetailsScreen
          journey={selectedJourney}
          vehicles={vehicleRepository}
          itinerary={itineraryRepository}
          tracking={trackingRepository}
          onEdit={() => void openJourneyForEditing(selectedJourney)}
          onItinerary={() => void openJourneySection(selectedJourney, 'itinerary')}
          onExpenses={() => void openJourneySection(selectedJourney, 'expenses')}
          onJournal={() => void openJourneySection(selectedJourney, 'journal')}
          onRoutes={() => void openJourneySection(selectedJourney, 'routes')}
          onMedia={() => void openJourneySection(selectedJourney, 'media')}
          onTracking={() => void openJourneySection(selectedJourney, 'tracking')}
          onExport={() => void openJourneySection(selectedJourney, 'sharing')}
          onDuplicate={() => duplicateJourneyFromList(selectedJourney)}
          onDelete={async () => { const result = await deleteJourneyFromList(selectedJourney); if (result.ok) { setSelectedJourney(null); setScreen('list'); } return result; }}
          onTransition={(next) => changeJourneyStatus(selectedJourney, next)}
          onChanged={() => void refreshJourneyDetails()}
        />
      ) : screen === 'journal' && selectedJourney && journalRepository && itineraryRepository ? (
        <JourneyJournalScreen
          itinerary={itineraryRepository}
          journey={selectedJourney}
          onBack={() => setScreen('details')}
          repository={journalRepository}
        />
      ) : screen === 'routes' && selectedJourney && routeRepository && itineraryRepository && trackingRepository ? (
        <JourneyRoutesScreen journey={selectedJourney} repository={routeRepository} itinerary={itineraryRepository} tracking={trackingRepository} onBack={() => setScreen('details')} />
      ) : screen === 'backup' && database ? (
        <BackupRestoreScreen database={database} onBack={() => { setScreen('list'); setRefreshKey((value) => value + 1); }} />
      ) : screen === 'media' && selectedJourney && mediaRepository && itineraryRepository ? (
        <JourneyMediaScreen journey={selectedJourney} repository={mediaRepository} itinerary={itineraryRepository} onBack={() => setScreen('details')} />
      ) : screen === 'sharing' && selectedJourney && itineraryRepository && expenseRepository && journalRepository && routeRepository && trackingRepository && mediaRepository ? (
        <JourneyShareScreen journey={selectedJourney} itinerary={itineraryRepository} expenses={expenseRepository} journal={journalRepository} routes={routeRepository} tracking={trackingRepository} media={mediaRepository} onBack={() => setScreen('details')} />
      ) : screen === 'tracking' && selectedJourney && trackingRepository ? (
        <JourneyTrackingScreen journey={selectedJourney} repository={trackingRepository} onBack={() => setScreen('details')} />
      ) : screen === 'expenses' && selectedJourney && expenseRepository && itineraryRepository && mediaRepository ? (
        <JourneyExpensesScreen
          itinerary={itineraryRepository}
          journey={selectedJourney}
          media={mediaRepository}
          onBack={() => setScreen('details')}
          repository={expenseRepository}
        />
      ) : screen === 'itinerary' && selectedJourney && itineraryRepository && trackingRepository && expenseRepository && mediaRepository ? (
        <JourneyItineraryScreen
          journey={selectedJourney}
          journeyRepository={repository}
          trackingRepository={trackingRepository}
          expenseRepository={expenseRepository}
          mediaRepository={mediaRepository}
          onBack={() => setScreen('details')}
          onChanged={() => void refreshJourneyDetails()}
          repository={itineraryRepository}
        />
      ) : (screen === 'create' || screen === 'edit') && vehicleRepository ? (
        <JourneyFormScreen
          vehicleRepository={vehicleRepository}
          initialJourney={screen === 'edit' ? selectedJourney ?? undefined : undefined}
          onBack={() => {
            if (selectedJourney) setScreen('details'); else { setSelectedJourney(null); setScreen('list'); }
          }}
          onSaved={returnToListAfterSave}
          onSubmit={submitJourney}
        />
      ) : (
        <JourneyListScreen
          itineraryRepository={itineraryRepository!}
          listNotice={listNotice}
          onDismissNotice={() => setListNotice('')}
          onOpenDetails={(journey) => void openJourneySection(journey, 'details')}
          refreshKey={refreshKey}
          repository={repository}
        />
      )}
      {!initializing && !databaseError && repository && !(sharedPlace && screen === 'list') ? (
        <AppNavigationBar screen={screen} hasSelectedJourney={Boolean(selectedJourney)} onNavigate={navigateToMain} onCreate={openNewJourney} onBack={() => void returnFromJourneyTool()} />
      ) : null}
    </SafeAreaView>
  );
}

function AppNavigationBar({ screen, hasSelectedJourney, onNavigate, onCreate, onBack }: { screen: Screen; hasSelectedJourney: boolean; onNavigate: (destination: MainDestination) => void; onCreate: () => void; onBack: () => void }) {
  const mainDestinations: { screen: MainDestination; label: string }[] = [
    { screen: 'list', label: 'Journeys' },
    { screen: 'dashboard', label: 'Dashboard' },
    { screen: 'vehicles', label: 'Vehicles' },
    { screen: 'backup', label: 'Backup' },
  ];
  const isMainScreen = mainDestinations.some((destination) => destination.screen === screen);
  if (!isMainScreen) return null;
  const renderDestination = (destination: { screen: MainDestination; label: string }) => (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: screen === destination.screen }}
      key={destination.screen}
      onPress={() => onNavigate(destination.screen)}
      style={[styles.navigationTab, screen === destination.screen && styles.navigationTabSelected]}
    >
      <Text style={[styles.navigationLabel, screen === destination.screen && styles.navigationLabelSelected]}>{destination.label}</Text>
    </Pressable>
  );

  return (
    <View style={styles.navigationBar}>
      {isMainScreen ? (
        <>
          {mainDestinations.slice(0, 2).map(renderDestination)}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Add journey"
            accessibilityHint="Opens a blank journey form"
            key="add-journey"
            onPress={onCreate}
            style={styles.addJourneyTab}
          >
            <View style={styles.addJourneyIcon}><Text style={styles.addJourneyPlus}>+</Text></View>
            <Text style={styles.addJourneyLabel}>Add journey</Text>
          </Pressable>
          {mainDestinations.slice(2).map(renderDestination)}
        </>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  safeArea: { backgroundColor: COLORS.canvas, flex: 1 },
  navigationBar: { alignItems: 'center', backgroundColor: COLORS.white, borderTopColor: COLORS.line, borderTopWidth: 1, flexDirection: 'row', justifyContent: 'space-around', paddingHorizontal: 8, paddingTop: 8, paddingBottom: 8 },
  navigationTab: { alignItems: 'center', borderRadius: 12, flex: 1, justifyContent: 'center', marginHorizontal: 3, minHeight: 52, paddingHorizontal: 2 },
  navigationTabSelected: { backgroundColor: COLORS.softTerracotta },
  navigationLabel: { color: COLORS.secondary, fontSize: 11, fontWeight: '700', textAlign: 'center' },
  navigationLabelSelected: { color: COLORS.terracotta },
  addJourneyTab: { alignItems: 'center', flex: 1.12, justifyContent: 'center', marginHorizontal: 2, minHeight: 64, paddingHorizontal: 1 },
  addJourneyIcon: { alignItems: 'center', backgroundColor: COLORS.terracotta, borderRadius: 21, elevation: 3, height: 42, justifyContent: 'center', shadowColor: COLORS.terracotta, shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.22, shadowRadius: 4, width: 42 },
  addJourneyPlus: { color: COLORS.white, fontSize: 29, fontWeight: '500', includeFontPadding: false, lineHeight: 32 },
  addJourneyLabel: { color: COLORS.terracotta, fontSize: 9, fontWeight: '800', marginTop: 3, textAlign: 'center' },
  navigationBack: { alignItems: 'center', borderRadius: 12, justifyContent: 'center', minHeight: 54, width: '100%' },
  navigationBackText: { color: COLORS.terracotta, fontSize: 15, fontWeight: '800' },
  centerState: { alignItems: 'center', flex: 1, justifyContent: 'center', padding: 30 },
  errorTitle: { color: COLORS.ink, fontSize: 18, fontWeight: '800', textAlign: 'center' },
  stateText: { color: COLORS.secondary, fontSize: 14, lineHeight: 21, marginTop: 12, textAlign: 'center' },
  retryButton: { borderColor: COLORS.line, borderRadius: 10, borderWidth: 1, marginTop: 20, paddingHorizontal: 22, paddingVertical: 11 },
  retryText: { color: COLORS.ink, fontSize: 14, fontWeight: '700' },
});
