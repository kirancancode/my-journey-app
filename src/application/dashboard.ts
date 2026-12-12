import type { DashboardSnapshot } from '../domain/dashboard.ts';
import type { JourneyLifecycle } from '../domain/journey.ts';

export interface DashboardRepository {
  getSnapshot(today: string): Promise<DashboardSnapshot>;
}

export async function loadDashboard(repository: DashboardRepository, now = new Date()): Promise<DashboardSnapshot> {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  const snapshot = await repository.getSnapshot(`${year}-${month}-${day}`);
  const lifecycleCounts: Partial<Record<JourneyLifecycle, number>> = { ...snapshot.lifecycleCounts };
  return { ...snapshot, lifecycleCounts };
}
