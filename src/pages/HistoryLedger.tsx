import React, { useEffect, useState, useMemo } from "react";
import API from "../utils/api";
import { Rental } from "../types/rental";
import RentalDetailsModal from "./RentalDetailsModal";
import CustomerHistoryModal from "./CustomerHistoryModal";
import toast from "react-hot-toast";

interface HistoryLog {
  date: string;
  rentalsCollected: Rental[];
  rentalsReturned: Rental[];
  rentalsExpired: Rental[];
}

const HistoryLedger: React.FC = () => {
  const [history, setHistory] = useState<HistoryLog[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [selectedRental, setSelectedRental] = useState<Rental | null>(null);
  const [selectedCustomer, setSelectedCustomer] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [activeRentals, setActiveRentals] = useState<Rental[]>([]);
  const [expandedDates, setExpandedDates] = useState<Record<string, boolean>>(
    {},
  );

  const fetchAllData = async () => {
    setLoading(true);
    try {
      const [historyRes, activeRes] = await Promise.all([
        API.get("/rentals/history"),
        API.get("/rentals/active"),
      ]);

      setHistory(Array.isArray(historyRes.data) ? historyRes.data : []);
      setActiveRentals(Array.isArray(activeRes.data) ? activeRes.data : []);
    } catch (err) {
      toast.error("Failed to refresh data");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAllData();
  }, []);

  const allRentals = useMemo(() => {
    const fromHistory = history.flatMap((log) => [
      ...(log.rentalsCollected || []),
      ...(log.rentalsReturned || []),
      ...(log.rentalsExpired || []),
    ]);
    const combined = [...fromHistory, ...activeRentals];
    return Array.from(new Map(combined.map((r) => [r._id, r])).values());
  }, [history, activeRentals]);

  const toggleDate = (date: string) => {
    setExpandedDates((prev) => ({ ...prev, [date]: !prev[date] }));
  };

  return (
    <div className="space-y-4 p-2">
      <h2 className="text-xl font-bold text-emerald-700">Rental History</h2>

      <input
        type="text"
        placeholder="Search by name or power bank..."
        className="w-full rounded-xl border border-slate-700 bg-slate-950 p-3 text-white focus:border-emerald-500 focus:outline-none"
        value={searchQuery}
        onChange={(e) => setSearchQuery(e.target.value)}
      />

      {selectedRental && (
        <RentalDetailsModal
          rental={selectedRental}
          allRentals={allRentals}
          onClose={() => setSelectedRental(null)}
          onSuccess={fetchAllData}
          type="history"
        />
      )}

      {selectedCustomer && (
        <CustomerHistoryModal
          customerName={selectedCustomer}
          allRentals={allRentals}
          onClose={() => setSelectedCustomer(null)}
        />
      )}

      {loading ? (
        <div className="text-slate-400">Loading...</div>
      ) : (
        history.map((log) => {
          const q = searchQuery.toLowerCase();

          // 1. Combine all rentals for the day
          const allDailyRentals = [
            ...(log.rentalsCollected || []).map((r) => ({
              ...r,
              displayStatus: "COLLECTED",
            })),
            ...(log.rentalsReturned || []).map((r) => ({
              ...r,
              displayStatus: "RETURNED",
            })),
            ...(log.rentalsExpired || []).map((r) => ({
              ...r,
              displayStatus: "EXPIRED",
            })),
          ];

          // 2. Remove duplicates
          const uniqueDailyRentals = Array.from(
            new Map(allDailyRentals.map((r) => [r._id, r])).values(),
          );

          // 3. Filter by search query AND keep only "COLLECTED" (Active) rentals
          const filteredRentals = uniqueDailyRentals.filter(
            (r) =>
              r.displayStatus === "COLLECTED" &&
              ((r.customerName || "").toLowerCase().includes(q) ||
                (r.powerBankNumber || "").toLowerCase().includes(q)),
          );

          if (filteredRentals.length === 0) return null;

          const isExpanded =
            searchQuery.length > 0 || !!expandedDates[log.date];

          return (
            <div
              key={log.date}
              className="overflow-hidden rounded-xl border border-slate-700 bg-slate-900"
            >
              <div
                className="flex cursor-pointer justify-between bg-slate-800 px-4 py-3 font-bold text-emerald-400"
                onClick={() => toggleDate(log.date)}
              >
                <span>📅 {log.date}</span>
                <span className="text-xs text-slate-500">
                  {isExpanded ? "Collapse" : "Expand"}
                </span>
              </div>

              {isExpanded && (
                <table className="w-full text-left text-sm text-slate-300">
                  <tbody>
                    {filteredRentals.map((r, i) => {
                    
                      return (
                        <tr key={r._id} className="hover:bg-slate-800/50">
                          <td className="px-4 py-3 text-slate-500">{i + 1}.</td>
                          <td
                            className="cursor-pointer px-4 py-3 font-bold text-emerald-400 underline"
                            onClick={() => setSelectedCustomer(r.customerName)}
                          >
                            {r.customerName}
                          </td>
                        
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
            </div>
          );
        })
      )}
    </div>
  );
};

export default HistoryLedger;
