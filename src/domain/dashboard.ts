import type { JourneyLifecycle, JourneySummary } from './journey.ts';

export interface CurrencyTotal { currencyCode: string; amountMinor: number }
export interface VehicleDistanceSummary { vehicleId: string; name: string; kilometers: number; archived: boolean }
export interface DashboardSnapshot {
  journeyCount: number;
  lifecycleCounts: Partial<Record<JourneyLifecycle, number>>;
  actualKilometers?: number;
  expenseTotals: CurrencyTotal[];
  upcomingJourneys: JourneySummary[];
  recentJourneys: JourneySummary[];
  vehicleDistances: VehicleDistanceSummary[];
  trackedDurationSeconds?: number;
}
