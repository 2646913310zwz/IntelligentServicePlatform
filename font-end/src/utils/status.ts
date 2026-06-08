import { STATUS_MAP } from '../constants/status';
import type { StatusKey } from '../constants/status';

export function getStatusColor(status: string): string {
  return STATUS_MAP[status as StatusKey]?.color ?? 'default';
}

export function getStatusLabel(status: string): string {
  return STATUS_MAP[status as StatusKey]?.label ?? status;
}
