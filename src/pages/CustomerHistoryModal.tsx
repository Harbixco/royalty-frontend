import React, { useMemo } from "react";
import { Rental } from "../types/rental";
import {
  formatNaira,
  is30000mAhPB,
  resolveRentalAmount,
} from "../utils/powerBankHelpers";

interface Props {
  customerName: string;
  allRentals: Rental[];
  onClose: () => void;
}

const CustomerHistoryModal: React.FC<Props> = ({
  customerName,
  allRentals,
  onClose,
}) => {
  // Use useMemo to filter and sort efficiently
  const history = useMemo(() => {
    // Normalize the target name once
    const target = customerName.trim().toLowerCase();

    return allRentals
      .filter((r) => (r.customerName || "").trim().toLowerCase() === target)
      .sort(
        (a, b) =>
          new Date(b.startTime || 0).getTime() -
          new Date(a.startTime || 0).getTime(),
      );
  }, [allRentals, customerName]);
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
      <div className="w-full max-w-lg rounded-3xl border border-slate-700 bg-slate-950 p-6 shadow-2xl">
        <div className="mb-6 flex items-center justify-between">
          <div>
            <h3 className="text-xl font-bold text-white">Customer History</h3>
            <p className="font-medium text-emerald-400">{customerName}</p>
          </div>
          <button
            onClick={onClose}
            className="text-slate-500 transition hover:text-white"
          >
            ✕
          </button>
        </div>

        <div className="custom-scrollbar max-h-[60vh] space-y-4 overflow-y-auto pr-2">
          {history.length > 0 ? (
            history.map((r) => (
              <div
                key={r._id}
                className="relative rounded-2xl border border-slate-800 bg-slate-900 p-4 transition hover:border-emerald-900"
              >
                <div className="mb-2 flex items-start justify-between">
                  <span className="flex items-center gap-1.5 rounded bg-slate-800 px-2 py-1 font-mono text-xs text-slate-400">
                    PB: {r.powerBankNumber}
                    {is30000mAhPB(r.powerBankNumber) && (
                      <span className="rounded bg-amber-500/20 px-1.5 py-0.5 font-sans text-[10px] font-bold text-amber-300">
                        30,000mAh
                      </span>
                    )}
                    {r.status !== "PENDING" && (
                      <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 font-sans text-[10px] font-bold text-emerald-300">
                        {formatNaira(resolveRentalAmount(r))}
                      </span>
                    )}
                    {r.status === "RETURNED" && (r.expireFee || 0) > 0 && (
                      <span className="rounded bg-red-500/20 px-1.5 py-0.5 font-sans text-[10px] font-bold text-red-300">
                        Penalty: {formatNaira(r.expireFee || 0)}
                      </span>
                    )}
                  </span>
                  <span
                    className={`rounded px-2 py-0.5 text-[10px] font-bold uppercase ${
                      r.status === "ACTIVE"
                        ? "bg-blue-900/30 text-blue-400"
                        : r.status === "RETURNED"
                          ? "bg-emerald-900/30 text-emerald-400"
                          : "bg-red-900/30 text-red-400" // For EXPIRED or others
                    }`}
                  >
                    {r.status}
                  </span>
                </div>

                <div className="mt-3 grid grid-cols-2 gap-4 text-xs">
                  <div>
                    <p className="text-[9px] uppercase tracking-wider text-slate-500">
                      Collected
                    </p>
                    <p className="font-semibold text-slate-200">
                      {new Date(r.startTime).toLocaleString()}
                    </p>
                  </div>
                  <div>
                    <p className="text-[9px] uppercase tracking-wider text-slate-500">
                      Returned
                    </p>
                    <p className="font-semibold text-slate-200">
                      {/* Use actualReturnTime instead of endTime */}
                      {r.actualReturnTime
                        ? new Date(r.actualReturnTime).toLocaleString()
                        : "—"}
                    </p>
                  </div>
                </div>

                <div className="mt-3 grid grid-cols-2 gap-4 text-xs">
                  <div>
                    <p className="text-[9px] uppercase tracking-wider text-slate-500">
                      Staff Assigned:
                    </p>
                    <p className="font-semibold text-slate-200">
                      {r.staffAssigned}
                    </p>
                  </div>
                  <div>
                    <p className="text-[9px] uppercase tracking-wider text-slate-500">
                      Returned By:
                    </p>
                    <p className="font-semibold text-slate-200">
                      {/* Use actualReturnTime instead of endTime */}
                      {r.returnedBy}
                    </p>
                  </div>
                </div>
              </div>
            ))
          ) : (
            <p className="py-10 text-center text-slate-500">
              No rental history found.
            </p>
          )}
        </div>

        <button
          onClick={onClose}
          className="mt-6 w-full rounded-2xl bg-emerald-600 py-3 font-bold text-white transition hover:bg-emerald-500"
        >
          Done
        </button>
      </div>
    </div>
  );
};

export default CustomerHistoryModal;
