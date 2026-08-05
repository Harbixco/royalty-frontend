import React from "react";
import { Rental } from "../types/rental";

interface RentalTableProps {
  rentals: Rental[];
  onSelectRental: (rental: Rental) => void;
}

const RentalTable: React.FC<RentalTableProps> = ({
  rentals,
  onSelectRental,
}) => {
  const getStatusBadge = (status: Rental["status"]) => {
    const base =
      "px-2.5 py-1 rounded-full text-xs font-semibold border inline-block ";
    switch (status) {
      case "ACTIVE":
        return base + "bg-green-50 text-green-700 border-green-200";
      case "EXPIRED":
        return base + "bg-red-50 text-red-700 border-red-200 animate-pulse";
      default:
        return base + "bg-gray-50 text-gray-700 border-gray-200";
    }
  };

  if (!rentals || rentals.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-slate-200 bg-white p-12 text-center text-slate-400">
        No records found matching your search.
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-xl border border-slate-100 bg-white shadow-sm">
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left">
          <thead>
            <tr className="border-b border-slate-100 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
              <th className="p-4">Customer</th>
              <th className="p-4">Timeline</th>
              <th className="p-4">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-sm text-slate-700">
            {rentals.map((rental) => (
              <tr
                key={rental._id}
                className="cursor-pointer transition-colors hover:bg-slate-50/50"
                onClick={() => onSelectRental(rental)}
              >
                <td className="flex items-center gap-3 p-4">
                  <img
                    src={rental.customerPicture || "/default-avatar.png"}
                    alt={rental.customerName}
                    className="size-10 rounded-full border border-slate-200 bg-slate-100 object-cover"
                  />
                  <span className="font-medium text-slate-900">
                    {rental.customerName}
                  </span>
                </td>
              
                <td className="p-4 font-mono text-xs">
                  <div>
                    <span className="text-slate-400">In:</span>{" "}
                    {new Date(rental.startTime).toLocaleDateString()}
                  </div>
                  <div>
                    <span className="text-slate-400">Due:</span>{" "}
                    {new Date(rental.expectedReturnTime).toLocaleTimeString(
                      [],
                      {
                        hour: "2-digit",
                        minute: "2-digit",
                      },
                    )}
                  </div>
                </td>
                <td className="p-4">
                  <span className={getStatusBadge(rental.status)}>
                    {rental.status}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default RentalTable;