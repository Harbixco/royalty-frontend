import { Rental } from "../types/rental";

export const resolveCustomerStatus = (customerName: string, allRentals: Rental[]): "ACTIVE" | "RETURNED" | "EXPIRED" => {
  const customerRentals = allRentals.filter(r => r.customerName === customerName);
  
  if (customerRentals.some(r => r.status === "ACTIVE")) return "ACTIVE";
  if (customerRentals.some(r => r.status === "EXPIRED")) return "EXPIRED";
  
  return "RETURNED";
};