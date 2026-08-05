// src/utils/formatters.ts
export const getWhatsAppLink = (phoneNumber: string) => {
  // Remove all non-numeric characters
  const cleanNumber = phoneNumber.replace(/\D/g, "");

  // Prepends "234" if the number starts with "0" (common for Nigerian local formats)
  // If your DB numbers already include country codes, you can adjust this logic.
  const formattedNumber = cleanNumber.startsWith("0")
    ? "234" + cleanNumber.substring(1)
    : cleanNumber;

  return `https://wa.me/${formattedNumber}`;
};
