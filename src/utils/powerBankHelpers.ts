import { Rental } from "../types/rental";

export const parsePowerBankNumber = (val?: string | number | null): number | null => {
  if (val === undefined || val === null) return null;
  const trimmed = val.toString().trim();
  if (!/^\d+$/.test(trimmed)) return null;
  return Number.parseInt(trimmed, 10);
};

export const isValidPB = (val?: string | number | null): boolean => {
  const n = parsePowerBankNumber(val);
  return n !== null && ((n >= 1 && n <= 200) || (n >= 250 && n <= 300));
};

export const is30000mAhPB = (val?: string | number | null): boolean => {
  const n = parsePowerBankNumber(val);
  return n !== null && n >= 250 && n <= 300;
};

export const formatHoursDuration = (hours: number): string => {
  if (hours >= 72 && hours % 24 === 0) {
    const days = hours / 24;
    return `${days} Days (${hours} Hours)`;
  }
  return `${hours} Hours`;
};

export interface OverdueBreakdown {
  totalText: string;
  remainingText: string;
  paidDays: number;
  totalDays: number;
  totalHours: number;
  remainingHours: number;
  maxAddableDays: number;
}

const formatElapsedMs = (ms: number): string => {
  const totalHours = Math.floor(Math.max(0, ms) / (1000 * 60 * 60));
  const days = Math.floor(totalHours / 24);
  const hours = totalHours % 24;

  if (days > 0) {
    return `${days} day${days > 1 ? "s" : ""}, ${hours} hour${hours !== 1 ? "s" : ""}`;
  }
  return `${hours} hour${hours !== 1 ? "s" : ""}`;
};

export const getOverdueBreakdown = (
  rental: Rental,
  options: { allowActivePastDue?: boolean } = {},
): OverdueBreakdown | null => {
  if (!rental.expectedReturnTime) return null;
  const dueMs = new Date(rental.expectedReturnTime).getTime();
  if (Number.isNaN(dueMs)) return null;

  const nowMs = Date.now();
  const isActivePastDue =
    options.allowActivePastDue && rental.status === "ACTIVE" && dueMs < nowMs;

  if (rental.status !== "EXPIRED" && !isActivePastDue) return null;

  const totalDiffMs = Math.max(0, nowMs - dueMs);
  const paidDays = Math.max(0, rental.paidExpiredDays || 0);
  const paidMs = paidDays * 24 * 60 * 60 * 1000;
  const remainingMs = Math.max(0, totalDiffMs - paidMs);

  const totalHours = Math.floor(totalDiffMs / (1000 * 60 * 60));
  const remainingHours = Math.floor(remainingMs / (1000 * 60 * 60));
  const maxExpiredDays = Math.max(
    1,
    Math.ceil(totalDiffMs / (24 * 60 * 60 * 1000)),
  );

  return {
    totalText: formatElapsedMs(totalDiffMs),
    remainingText: formatElapsedMs(remainingMs),
    paidDays,
    totalDays: Math.floor(totalHours / 24),
    totalHours,
    remainingHours,
    maxAddableDays: Math.max(0, maxExpiredDays - paidDays),
  };
};
