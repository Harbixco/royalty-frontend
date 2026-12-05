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
