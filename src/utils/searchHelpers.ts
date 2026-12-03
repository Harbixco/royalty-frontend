import { Rental } from "../types/rental";

/**
 * Matches a rental record against a search query:
 * - Customer names match case-insensitively by substring.
 * - Power bank numbers match strictly by exact value (no partial digits like "2" matching "12" or "250").
 * - Phone numbers (when enabled) allow partial search when the input starts with "0" or "+",
 *   or is 4+ characters long, so short 1-3 digit power bank queries never match random phone numbers.
 */
export const matchesRentalSearch = (
  rental: Rental,
  rawQuery: string,
  options: { includePhone?: boolean } = {},
): boolean => {
  const trimmed = rawQuery.trim();
  if (!trimmed) return true;

  const lower = trimmed.toLowerCase();
  const name = (rental.customerName || "").toLowerCase();
  if (name.includes(lower)) return true;

  const pb = (rental.powerBankNumber || "").toString().trim().toLowerCase();
  if (pb !== "" && pb === lower) return true;

  if (options.includePhone) {
    const isPhoneQuery =
      trimmed.startsWith("0") ||
      trimmed.startsWith("+") ||
      trimmed.length >= 4;

    if (isPhoneQuery) {
      const phone = (rental.phoneNumber || "").toString().trim().toLowerCase();
      const calling = (rental.callingNumber || "")
        .toString()
        .trim()
        .toLowerCase();
      if (phone.includes(lower) || calling.includes(lower)) return true;
    }
  }

  return false;
};
