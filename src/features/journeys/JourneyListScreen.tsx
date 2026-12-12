import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import type { DeleteJourneyResult, DuplicateJourneyResult, JourneyRepository, TransitionJourneyResult } from '../../application/journeys';
import { allowedLifecycleTransitions, type JourneyLifecycle, type JourneySummary } from '../../domain/journey';
import { COLORS, MODE_LABELS, sharedStyles } from './journeyStyles';

interface Props {
  repository: JourneyRepository;
  refreshKey: number;
  onCreate: () => void;
  onVehicles: () => void;
  onDashboard: () => void;
  onBackup: () => void;
  onEdit: (journey: JourneySummary) => void;
  onOpenItinerary: (journey: JourneySummary) => void;
  onOpenExpenses: (journey: JourneySummary) => void;
  onOpenJournal: (journey: JourneySummary) => void;
  onOpenRoutes: (journey: JourneySummary) => void;
  onOpenMedia: (journey: JourneySummary) => void;
  onShare: (journey: JourneySummary) => void;
  onDuplicate: (journey: JourneySummary) => Promise<DuplicateJourneyResult>;
  onDelete: (journey: JourneySummary) => Promise<DeleteJourneyResult>;
  onTransition: (journey: JourneySummary, next: JourneyLifecycle) => Promise<TransitionJourneyResult>;
  onStatusChanged: () => void;
  listNotice?: string;
}

export function JourneyListScreen({ repository, refreshKey, onCreate, onVehicles, onDashboard, onBackup, onEdit, onOpenItinerary, onOpenExpenses, onOpenJournal, onOpenRoutes, onOpenMedia, onShare, onDuplicate, onDelete, onTransition, onStatusChanged, listNotice }: Props) {
  const [journeys, setJourneys] = useState<JourneySummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setLoadError(false);
    repository.list().then((items) => {
      if (active) setJourneys(items);
    }).catch(() => {
      if (active) setLoadError(true);
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => {
      active = false;
    };
  }, [repository, refreshKey, retry]);

  return (
    <ScrollView contentContainerStyle={styles.screen}>
      <View style={styles.topline}>
        <View>
          <Text style={styles.eyebrow}>YOUR TRAVEL JOURNAL</Text>
          <Text style={styles.heading}>Journeys</Text>
        </View>
        <View style={styles.mark}><Text style={styles.markText}>MJ</Text></View>
      </View>

      <View style={styles.offlineCard}>
        <View style={styles.offlineDot} />
        <Text style={styles.offlineText}>Your journeys are saved on this device</Text>
      </View>
      <View style={styles.toolsNav}>
        <Pressable accessibilityRole="button" onPress={onBackup} style={styles.toolButton}><Text style={styles.vehicleLinkText}>Backup</Text></Pressable>
        <Pressable accessibilityRole="button" onPress={onDashboard} style={styles.toolButton}><Text style={styles.vehicleLinkText}>Dashboard  ›</Text></Pressable>
        <Pressable accessibilityRole="button" onPress={onVehicles} style={styles.toolButton}><Text style={styles.vehicleLinkText}>Vehicles  ›</Text></Pressable>
      </View>

      {listNotice ? <Text accessibilityRole="alert" style={styles.listNotice}>{listNotice}</Text> : null}

      {loading ? (
        <View style={styles.stateBox}>
          <ActivityIndicator color={COLORS.terracotta} />
          <Text style={styles.stateText}>Loading your journeys…</Text>
        </View>
      ) : loadError ? (
        <View style={styles.stateBox}>
          <Text style={styles.stateTitle}>Your journeys could not be loaded</Text>
          <Text style={styles.stateText}>Your saved data has not been changed. Please try again.</Text>
          <Pressable accessibilityRole="button" onPress={() => setRetry((value) => value + 1)} style={styles.retryButton}>
            <Text style={styles.retryText}>Try again</Text>
          </Pressable>
        </View>
      ) : journeys.length === 0 ? (
        <View style={styles.emptyCard}>
          <View style={styles.emptyIcon}><Text style={styles.emptyIconText}>↗</Text></View>
          <Text style={styles.emptyTitle}>Your next story starts here</Text>
          <Text style={styles.emptyBody}>Create a journey and keep every detail close, even when you’re offline.</Text>
          <Pressable accessibilityRole="button" onPress={onCreate} style={sharedStyles.primaryButton}>
            <Text style={sharedStyles.primaryButtonText}>＋  Create a journey</Text>
          </Pressable>
        </View>
      ) : (
        <>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Your collection</Text>
            <Text style={styles.count}>{journeys.length} {journeys.length === 1 ? 'journey' : 'journeys'}</Text>
          </View>
          {journeys.map((journey) => (
            <JourneyCard
              journey={journey}
              key={journey.id}
              onEdit={() => onEdit(journey)}
              onOpenItinerary={() => onOpenItinerary(journey)}
              onOpenExpenses={() => onOpenExpenses(journey)}
              onOpenJournal={() => onOpenJournal(journey)}
              onOpenRoutes={() => onOpenRoutes(journey)}
              onOpenMedia={() => onOpenMedia(journey)}
              onShare={() => onShare(journey)}
              onDuplicate={() => onDuplicate(journey)}
              onDelete={() => onDelete(journey)}
              onStatusChanged={onStatusChanged}
              onTransition={(next) => onTransition(journey, next)}
            />
          ))}
          <Pressable accessibilityRole="button" onPress={onCreate} style={styles.addButton}>
            <Text style={styles.addButtonText}>＋  Add another journey</Text>
          </Pressable>
        </>
      )}
      <Text style={styles.footer}>PLAN  ·  RIDE  ·  EXPLORE  ·  REMEMBER</Text>
    </ScrollView>
  );
}

function JourneyCard({
  journey,
  onEdit,
  onOpenItinerary,
  onOpenExpenses,
  onOpenJournal,
  onOpenRoutes,
  onOpenMedia,
  onShare,
  onDuplicate,
  onDelete,
  onTransition,
  onStatusChanged,
}: {
  journey: JourneySummary;
  onEdit: () => void;
  onOpenItinerary: () => void;
  onOpenExpenses: () => void;
  onOpenJournal: () => void;
  onOpenRoutes: () => void;
  onOpenMedia: () => void;
  onShare: () => void;
  onDuplicate: () => Promise<DuplicateJourneyResult>;
  onDelete: () => Promise<DeleteJourneyResult>;
  onTransition: (next: JourneyLifecycle) => Promise<TransitionJourneyResult>;
  onStatusChanged: () => void;
}) {
  const [showTransitions, setShowTransitions] = useState(false);
  const [confirmArchive, setConfirmArchive] = useState(false);
  const [transitionBusy, setTransitionBusy] = useState(false);
  const [transitionError, setTransitionError] = useState('');
  const [duplicateError, setDuplicateError] = useState('');
  const [duplicateBusy, setDuplicateBusy] = useState(false);
  const [deleteError, setDeleteError] = useState('');
  const [deleteBusy, setDeleteBusy] = useState(false);
  const availableTransitions = allowedLifecycleTransitions(journey.lifecycle);

  const confirmDuplicate = () => Alert.alert('Duplicate this journey?', 'A new Draft will copy its basic details. It will not copy itinerary, routes, expenses, journal entries, media, GPS history, or vehicle association.', [
    { text: 'Cancel', style: 'cancel' },
    { text: 'Duplicate', onPress: () => { void (async () => {
      setDuplicateBusy(true); setDuplicateError('');
      const result = await onDuplicate();
      setDuplicateBusy(false);
      if (!result.ok) setDuplicateError(result.kind === 'not-found' ? 'This journey is no longer available. Refresh and try again.' : 'The duplicate could not be saved. Please try again.');
    })(); } },
  ]);

  const confirmDelete = () => Alert.alert('Delete this journey permanently?', 'This removes its itinerary, routes, expenses, journal entries, GPS history, and media associations. App-managed Journey Highlight copies will be removed. Original gallery and document files will not be deleted. Vehicle service history is kept.', [
    { text: 'Cancel', style: 'cancel' },
    { text: 'Delete journey', style: 'destructive', onPress: () => { void (async () => {
      setDeleteBusy(true); setDeleteError('');
      const result = await onDelete();
      setDeleteBusy(false);
      if (!result.ok) setDeleteError(result.kind === 'not-found' ? 'This journey is no longer available. Refresh and try again.' : 'The journey could not be deleted. Your saved data was not changed. Please try again.');
    })(); } },
  ]);

  const applyTransition = async (next: JourneyLifecycle) => {
    setTransitionBusy(true);
    const result = await onTransition(next);
    setTransitionBusy(false);
    if (result.ok) {
      setShowTransitions(false);
      setConfirmArchive(false);
      setTransitionError('');
      onStatusChanged();
      return;
    }
    setShowTransitions(false);
    setConfirmArchive(false);
    setTransitionError(
      result.kind === 'not-found-or-stale'
        ? 'This journey changed or is no longer available. Refresh the list and try again.'
        : result.kind === 'invalid-transition'
          ? 'That status change is not available.'
          : 'The status could not be saved. Please try again.',
    );
  };

  return (
    <View style={styles.card}>
      <Pressable
        accessibilityLabel={journey.lifecycle === 'draft' ? `Edit journey: ${journey.title}` : journey.title}
        accessibilityRole={journey.lifecycle === 'draft' ? 'button' : 'text'}
        accessibilityState={{ disabled: journey.lifecycle !== 'draft' }}
        disabled={journey.lifecycle !== 'draft'}
        onPress={journey.lifecycle === 'draft' ? onEdit : undefined}
        style={({ pressed }) => [styles.cardContent, pressed && journey.lifecycle === 'draft' ? styles.cardPressed : null]}
      >
        <View style={styles.cardTop}>
          <View style={styles.modeBadge}><Text style={styles.modeBadgeText}>{MODE_LABELS[journey.mode]}</Text></View>
          <View style={styles.draftBadge}><Text style={styles.draftText}>{LIFECYCLE_LABELS[journey.lifecycle].toUpperCase()}</Text></View>
        </View>
        <Text style={styles.cardTitle}>{journey.title}</Text>
        {journey.description ? <Text numberOfLines={2} style={styles.cardDescription}>{journey.description}</Text> : null}
        <View style={styles.cardBottom}>
          <Text style={styles.cardDate}>{journey.plannedStartDate ? `Starts ${journey.plannedStartDate}` : formatCreatedDate(journey.createdAt)}</Text>
          {journey.lifecycle === 'draft' ? <Text style={styles.cardArrow}>Edit details  ›</Text> : null}
        </View>
      </Pressable>

      <Pressable accessibilityRole="button" onPress={onOpenItinerary} style={styles.itineraryButton}>
        <Text style={styles.itineraryButtonText}>View itinerary  ›</Text>
      </Pressable>
      <Pressable accessibilityRole="button" onPress={onOpenExpenses} style={styles.itineraryButton}>
        <Text style={styles.itineraryButtonText}>Expenses  ›</Text>
      </Pressable>
      <Pressable accessibilityRole="button" onPress={onOpenJournal} style={styles.itineraryButton}>
        <Text style={styles.itineraryButtonText}>Journal  ›</Text>
      </Pressable>
      <Pressable accessibilityRole="button" onPress={onOpenRoutes} style={styles.itineraryButton}>
        <Text style={styles.itineraryButtonText}>Route plans  ›</Text>
      </Pressable>
      <Pressable accessibilityRole="button" onPress={onOpenMedia} style={styles.itineraryButton}>
        <Text style={styles.itineraryButtonText}>Photos & videos  ›</Text>
      </Pressable>
      <Pressable accessibilityRole="button" onPress={onShare} style={styles.itineraryButton}>
        <Text style={styles.itineraryButtonText}>Export journey  ›</Text>
      </Pressable>
      <Pressable accessibilityRole="button" disabled={duplicateBusy} onPress={confirmDuplicate} style={styles.itineraryButton}>
        {duplicateBusy ? <ActivityIndicator color={COLORS.terracotta} /> : <Text style={styles.itineraryButtonText}>Duplicate journey</Text>}
      </Pressable>
      {duplicateError ? <Text accessibilityRole="alert" style={styles.transitionError}>{duplicateError}</Text> : null}
      <Pressable accessibilityRole="button" disabled={deleteBusy || duplicateBusy} onPress={confirmDelete} style={styles.itineraryButton}>
        {deleteBusy ? <ActivityIndicator color={COLORS.danger} /> : <Text style={styles.archiveOptionText}>Delete journey</Text>}
      </Pressable>
      {deleteError ? <Text accessibilityRole="alert" style={styles.transitionError}>{deleteError}</Text> : null}

      {availableTransitions.length > 0 ? (
        <Pressable
          accessibilityLabel={`Change status from ${LIFECYCLE_LABELS[journey.lifecycle]}`}
          accessibilityRole="button"
          onPress={() => {
            setTransitionError('');
            setShowTransitions(true);
          }}
          style={styles.lifecycleButton}
        >
          <Text style={styles.lifecycleButtonText}>Change status</Text>
        </Pressable>
      ) : null}
      {transitionError ? <Text accessibilityRole="alert" style={styles.transitionError}>{transitionError}</Text> : null}

      <Modal
        animationType="slide"
        onRequestClose={() => {
          setShowTransitions(false);
          setConfirmArchive(false);
        }}
        transparent
        visible={showTransitions}
      >
        <View style={styles.modalRoot}>
          <Pressable
            accessibilityLabel="Close status options"
            style={styles.modalBackdrop}
            onPress={() => {
              if (!transitionBusy) {
                setShowTransitions(false);
                setConfirmArchive(false);
              }
            }}
          />
          <View style={styles.modalSheet}>
            <View style={styles.modalHandle} />
            {confirmArchive ? (
              <>
                <Text style={styles.modalTitle}>Archive this journey?</Text>
                <Text style={styles.modalBody}>It will stay in your journey list and can no longer change status.</Text>
                <Pressable
                  accessibilityRole="button"
                  disabled={transitionBusy}
                  onPress={() => void applyTransition('archived')}
                  style={styles.archiveButton}
                >
                  {transitionBusy ? <ActivityIndicator color={COLORS.white} /> : <Text style={styles.archiveButtonText}>Archive journey</Text>}
                </Pressable>
                <Pressable disabled={transitionBusy} onPress={() => setConfirmArchive(false)} style={styles.modalCancel}>
                  <Text style={styles.modalCancelText}>Cancel</Text>
                </Pressable>
              </>
            ) : (
              <>
                <Text style={styles.modalTitle}>Change journey status</Text>
                <Text style={styles.modalBody}>Current status: {LIFECYCLE_LABELS[journey.lifecycle]}</Text>
                {availableTransitions.map((next) => next === 'archived' ? (
                  <Pressable key={next} onPress={() => setConfirmArchive(true)} style={styles.transitionOption}>
                    <Text style={styles.archiveOptionText}>Archive</Text>
                  </Pressable>
                ) : (
                  <Pressable
                    accessibilityRole="button"
                    disabled={transitionBusy}
                    key={next}
                    onPress={() => void applyTransition(next)}
                    style={styles.transitionOption}
                  >
                    <Text style={styles.transitionOptionText}>Mark as {LIFECYCLE_LABELS[next]}</Text>
                  </Pressable>
                ))}
                <Pressable onPress={() => setShowTransitions(false)} style={styles.modalCancel}>
                  <Text style={styles.modalCancelText}>Cancel</Text>
                </Pressable>
              </>
            )}
          </View>
        </View>
      </Modal>
    </View>
  );
}

const LIFECYCLE_LABELS: Record<JourneyLifecycle, string> = {
  draft: 'Draft',
  planned: 'Planned',
  ongoing: 'Ongoing',
  completed: 'Completed',
  archived: 'Archived',
};

function formatCreatedDate(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Recently added';
  return `Added ${new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'short', year: 'numeric' }).format(date)}`;
}

const styles = StyleSheet.create({
  screen: { backgroundColor: COLORS.canvas, flexGrow: 1, paddingHorizontal: 22, paddingTop: 30, paddingBottom: 34 },
  topline: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between', marginBottom: 23 },
  eyebrow: { color: COLORS.terracotta, fontSize: 10, fontWeight: '800', letterSpacing: 1.5 },
  heading: { color: COLORS.ink, fontSize: 33, fontWeight: '800', letterSpacing: -0.9, marginTop: 5 },
  mark: { alignItems: 'center', backgroundColor: COLORS.ink, borderRadius: 17, height: 43, justifyContent: 'center', width: 43 },
  markText: { color: COLORS.white, fontSize: 13, fontWeight: '800', letterSpacing: 0.5 },
  offlineCard: { alignItems: 'center', backgroundColor: COLORS.softGreen, borderRadius: 12, flexDirection: 'row', marginBottom: 29, paddingHorizontal: 13, paddingVertical: 12 },
  offlineDot: { backgroundColor: COLORS.green, borderRadius: 5, height: 8, marginRight: 9, width: 8 },
  offlineText: { color: COLORS.green, fontSize: 12, fontWeight: '600' },
  toolsNav: { flexDirection: 'row', justifyContent: 'flex-end', marginTop: -18, marginBottom: 20 },
  toolButton: { paddingHorizontal: 5, paddingVertical: 5 },
  vehicleLinkText: { color: COLORS.terracotta, fontSize: 12, fontWeight: '700' },
  listNotice: { backgroundColor: COLORS.softDanger, borderRadius: 10, color: COLORS.danger, fontSize: 13, lineHeight: 19, marginBottom: 15, padding: 12 },
  stateBox: { alignItems: 'center', backgroundColor: COLORS.white, borderRadius: 18, minHeight: 220, justifyContent: 'center', padding: 24 },
  stateTitle: { color: COLORS.ink, fontSize: 17, fontWeight: '700', textAlign: 'center' },
  stateText: { color: COLORS.secondary, fontSize: 14, lineHeight: 21, marginTop: 9, textAlign: 'center' },
  retryButton: { borderColor: COLORS.line, borderRadius: 10, borderWidth: 1, marginTop: 18, paddingHorizontal: 20, paddingVertical: 10 },
  retryText: { color: COLORS.ink, fontSize: 13, fontWeight: '700' },
  emptyCard: { alignItems: 'center', backgroundColor: COLORS.white, borderColor: COLORS.line, borderRadius: 20, borderWidth: 1, paddingHorizontal: 24, paddingVertical: 29 },
  emptyIcon: { alignItems: 'center', backgroundColor: COLORS.softTerracotta, borderRadius: 19, height: 54, justifyContent: 'center', width: 54 },
  emptyIconText: { color: COLORS.terracotta, fontSize: 29, fontWeight: '500' },
  emptyTitle: { color: COLORS.ink, fontSize: 19, fontWeight: '800', letterSpacing: -0.3, marginTop: 18, textAlign: 'center' },
  emptyBody: { color: COLORS.secondary, fontSize: 14, lineHeight: 21, marginTop: 8, maxWidth: 270, textAlign: 'center' },
  sectionHeader: { alignItems: 'baseline', flexDirection: 'row', justifyContent: 'space-between', marginBottom: 13 },
  sectionTitle: { color: COLORS.ink, fontSize: 17, fontWeight: '800' },
  count: { color: COLORS.muted, fontSize: 12, fontWeight: '600' },
  card: { backgroundColor: COLORS.white, borderColor: COLORS.line, borderRadius: 17, borderWidth: 1, marginBottom: 12, overflow: 'hidden' },
  cardContent: { padding: 16 },
  cardPressed: { opacity: 0.72 },
  cardTop: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between' },
  modeBadge: { backgroundColor: COLORS.softTerracotta, borderRadius: 7, paddingHorizontal: 9, paddingVertical: 5 },
  modeBadgeText: { color: COLORS.terracotta, fontSize: 10, fontWeight: '800', letterSpacing: 0.4 },
  draftBadge: { backgroundColor: COLORS.softGold, borderRadius: 7, paddingHorizontal: 8, paddingVertical: 5 },
  draftText: { color: COLORS.gold, fontSize: 9, fontWeight: '800', letterSpacing: 0.8 },
  cardTitle: { color: COLORS.ink, fontSize: 19, fontWeight: '800', marginTop: 15 },
  cardDescription: { color: COLORS.secondary, fontSize: 13, lineHeight: 19, marginTop: 5 },
  cardBottom: { alignItems: 'center', borderTopColor: COLORS.line, borderTopWidth: 1, flexDirection: 'row', justifyContent: 'space-between', marginTop: 15, paddingTop: 11 },
  cardDate: { color: COLORS.muted, fontSize: 11, fontWeight: '600' },
  cardArrow: { color: COLORS.terracotta, fontSize: 17 },
  lifecycleButton: { alignItems: 'center', borderTopColor: COLORS.line, borderTopWidth: 1, paddingVertical: 11 },
  itineraryButton: { alignItems: 'center', borderTopColor: COLORS.line, borderTopWidth: 1, paddingVertical: 11 },
  itineraryButtonText: { color: COLORS.terracotta, fontSize: 12, fontWeight: '700' },
  lifecycleButtonText: { color: COLORS.secondary, fontSize: 12, fontWeight: '700' },
  transitionError: { color: COLORS.danger, fontSize: 12, lineHeight: 18, paddingHorizontal: 14, paddingBottom: 12 },
  modalRoot: { flex: 1, justifyContent: 'flex-end' },
  modalBackdrop: { ...StyleSheet.absoluteFill, backgroundColor: '#00000066' },
  modalSheet: { backgroundColor: COLORS.canvas, borderTopLeftRadius: 22, borderTopRightRadius: 22, paddingHorizontal: 22, paddingTop: 12, paddingBottom: 28 },
  modalHandle: { alignSelf: 'center', backgroundColor: COLORS.line, borderRadius: 3, height: 5, marginBottom: 18, width: 38 },
  modalTitle: { color: COLORS.ink, fontSize: 19, fontWeight: '800' },
  modalBody: { color: COLORS.secondary, fontSize: 14, lineHeight: 20, marginTop: 7, marginBottom: 13 },
  transitionOption: { borderBottomColor: COLORS.line, borderBottomWidth: 1, paddingVertical: 15 },
  transitionOptionText: { color: COLORS.ink, fontSize: 15, fontWeight: '700' },
  archiveOptionText: { color: COLORS.danger, fontSize: 15, fontWeight: '700' },
  archiveButton: { alignItems: 'center', backgroundColor: COLORS.danger, borderRadius: 12, justifyContent: 'center', minHeight: 50, marginTop: 10 },
  archiveButtonText: { color: COLORS.white, fontSize: 14, fontWeight: '800' },
  modalCancel: { alignItems: 'center', paddingVertical: 14 },
  modalCancelText: { color: COLORS.secondary, fontSize: 14, fontWeight: '700' },
  addButton: { alignItems: 'center', borderColor: COLORS.line, borderRadius: 13, borderStyle: 'dashed', borderWidth: 1, marginTop: 4, paddingVertical: 15 },
  addButtonText: { color: COLORS.ink, fontSize: 13, fontWeight: '700' },
  footer: { color: COLORS.muted, fontSize: 9, fontWeight: '700', letterSpacing: 1.2, marginTop: 'auto', paddingTop: 33, textAlign: 'center' },
});
