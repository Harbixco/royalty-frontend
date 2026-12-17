export type RentalStatus = "PENDING" | "ACTIVE" | "EXPIRED" | "RETURNED";

export interface Rental {
  _id: string;
  customerName: string;
  address: string;
  phoneNumber: string;
  callingNumber: string;
  customerPicture: string;
  guarantorName: string;
  guarantorPhoneNumber: string;
  powerBankNumber?: string;
  signature: string;
  startTime: string;
  expectedReturnTime: string;
  actualReturnTime?: string | Date; // Ensure this is present
  status: RentalStatus;
  createdAt: string;
  hasIssue?: boolean;
  flagReason?: string;
  staffAssigned: string | null;
  returnedBy?: string;
  flaggedAmount?: number;
  rentalAmount?: number;
  expireFee?: number;
  paidExpiredDays?: number;
  isSuspended?: boolean;
  suspensionReason?: string;
}

export interface PenaltyTier {
  startHour: number;
  endHour: number;
  amount: number;
}

export interface SystemSettings {
  lockAllPowerBanks: boolean;
  lockNormalPowerBanks?: boolean;
  lockLargePowerBanks?: boolean;
  lockedPowerBanks: string[];
  lockedPowerBankReasons?: Record<string, string>;
  normalPrice24h: number;
  largePrice48h: number;
  penaltyTier1: number;
  penaltyTier2: number;
  penaltyTier3: number;
  penaltyTier4: number;
  normalPenaltyTiers?: PenaltyTier[];
  largePenaltyTiers?: PenaltyTier[];
}

export interface FormDataState {
  customerName: string;
  address: string;
  phoneNumber: string;
  callingNumber: string;
  guarantorName: string;
  guarantorPhoneNumber: string;
  powerBankNumber?: string;
  durationHours: number;
}
