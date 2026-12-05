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

export const isStandard24hPB = (val?: string | number | null): boolean => {
  const n = parsePowerBankNumber(val);
  return n !== null && n >= 1 && n <= 200;
};

export const isWeekendRestrictedWAT = (date: Date = new Date()): boolean => {
  // Saturday (6) and Sunday (0) in West Africa Time (UTC+1)
  const watDate = new Date(date.getTime() + 60 * 60 * 1000);
  const day = watDate.getUTCDay();
  return day === 0 || day === 6;
};

export const formatHoursDuration = (hours: number): string => {
  if (hours >= 48 && hours % 24 === 0) {
    const days = hours / 24;
    return `${days} Days (${hours} Hours)`;
  }
  return `${hours} Hours`;
};

export const formatNaira = (amount: number): string => {
  return `₦${Math.max(0, Math.round(amount)).toLocaleString()}`;
};

export const getRentalFeeAmount = (
  pbVal?: string | number | null,
  durationHours?: number,
): number => {
  if (is30000mAhPB(pbVal)) {
    const parsed = Number(durationHours);
    return parsed === 72 ? 1500 : 1000;
  }
  const parsed = Number(durationHours);
  if (parsed === 48) return 1000;
  if (parsed > 24 && parsed % 24 === 0) return (parsed / 24) * 500;
  return 500;
};

export const resolveDurationHoursFromRental = (rental: Rental): number => {
  const startMs = rental.startTime ? new Date(rental.startTime).getTime() : NaN;
  const dueMs = rental.expectedReturnTime
    ? new Date(rental.expectedReturnTime).getTime()
    : NaN;

  if (!Number.isNaN(startMs) && !Number.isNaN(dueMs) && dueMs > startMs) {
    const hours = Math.round((dueMs - startMs) / (1000 * 60 * 60));
    if (is30000mAhPB(rental.powerBankNumber)) {
      return hours >= 60 ? 72 : 48;
    }
    return hours;
  }
  return is30000mAhPB(rental.powerBankNumber) ? 48 : 24;
};

export const resolveRentalAmount = (rental: Rental): number => {
  if (rental.status === "PENDING") return 0;
  if (typeof rental.rentalAmount === "number" && rental.rentalAmount > 0) {
    return rental.rentalAmount;
  }
  const hours = resolveDurationHoursFromRental(rental);
  return getRentalFeeAmount(rental.powerBankNumber, hours);
};

export interface OverdueBreakdown {
  totalText: string;
  remainingText: string;
  paidDays: number;
  totalDays: number;
  totalHours: number;
  remainingHours: number;
  maxAddableDays: number;
  dailyPenaltyRate: number;
  totalPenalty: number;
  paidPenaltyAmount: number;
  remainingPenalty: number;
}

const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;

export const computeSteppedPenalty = (elapsedMs: number): number => {
  if (elapsedMs <= 0) return 0;

  const totalHours = Math.floor(elapsedMs / HOUR_MS);
  if (totalHours < 1) {
    return 0; // First hour grace period: penalty starts after 1 hour
  }

  // Option A repeating daily cycle (₦500/day):
  // Day 1 completes at 24h (₦500); Day 2 begins after 24h (25h = +₦200, 32h = +₦100, 46h = +₦200)
  const completedFullDays = Math.floor((totalHours - 1) / 24);
  const hoursInCurrentDay = totalHours - completedFullDays * 24; // 1..24

  let currentDayPenalty = 0;
  if (hoursInCurrentDay >= 1) currentDayPenalty += 200;
  if (hoursInCurrentDay >= 8) currentDayPenalty += 100;
  if (hoursInCurrentDay >= 22) currentDayPenalty += 200;

  return completedFullDays * 500 + currentDayPenalty;
};

const formatElapsedMs = (ms: number): string => {
  const totalHours = Math.floor(Math.max(0, ms) / HOUR_MS);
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
  const paidMs = paidDays * DAY_MS;
  const remainingMs = Math.max(0, totalDiffMs - paidMs);

  const dailyPenaltyRate = 500;
  const totalPenalty = computeSteppedPenalty(totalDiffMs);
  const remainingPenalty = computeSteppedPenalty(remainingMs);
  const paidPenaltyAmount = Math.max(0, totalPenalty - remainingPenalty);

  const totalHours = Math.floor(totalDiffMs / HOUR_MS);
  const remainingHours = Math.floor(remainingMs / HOUR_MS);
  const maxExpiredDays = Math.max(1, Math.ceil(totalDiffMs / DAY_MS));

  return {
    totalText: formatElapsedMs(totalDiffMs),
    remainingText: formatElapsedMs(remainingMs),
    paidDays,
    totalDays: Math.floor(totalHours / 24),
    totalHours,
    remainingHours,
    maxAddableDays: Math.max(0, maxExpiredDays - paidDays),
    dailyPenaltyRate,
    totalPenalty,
    paidPenaltyAmount,
    remainingPenalty,
  };
};
