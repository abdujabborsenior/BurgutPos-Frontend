import { del, get, patch, post } from './http';
import type { ListParams, Paginated, UserRef } from './types';

/** A desktop computer that keeps a copy of the data and can work without the internet. */
export interface ComputerView {
  no: number;
  /** Marks the numbers it gives out by itself: «A-12». */
  letter: string;
  name: string;
  platform: string | null;
  appVersion: string | null;
  registeredBy: UserRef | null;
  createdAt: string;
  lastSeenAt: string | null;
  /** When work done without the internet last came from it. */
  lastMergeAt: string | null;
  revokedAt: string | null;
}

/** What two computers did differently while they could not see each other. */
export interface ConflictView {
  id: number;
  kind: string;
  title: string;
  text: string;
  advice: string | null;
  orderId: number | null;
  shiftId: number | null;
  device: { no: number; letter: string; name: string } | null;
  happenedAt: string;
  createdAt: string;
  resolvedAt: string | null;
  resolvedBy: UserRef | null;
}

export interface ConflictParams extends Pick<ListParams, 'page' | 'limit'> {
  open: boolean;
}

export const syncApi = {
  computers: () => get<ComputerView[]>('/sync/devices'),
  rename: (no: number, name: string) => patch<void>(`/sync/devices/${no}`, { name }),
  disconnect: (no: number) => del(`/sync/devices/${no}`),
  conflicts: (params: ConflictParams) => get<Paginated<ConflictView>>('/sync/conflicts', params),
  openConflicts: () => get<{ open: number }>('/sync/conflicts/count'),
  resolve: (id: number) => post<void>(`/sync/conflicts/${id}/resolve`),
};
