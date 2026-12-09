import React, { useEffect, useState } from "react";
import { useAuth } from "../context/AuthContext";
import API from "../utils/api";
import { Rental } from "../types/rental";
import { BatteryCharging, RefreshCw, Search, AlertCircle } from "lucide-react";
import RentalDetailsModal, { ReactivateData } from "./RentalDetailsModal";
import { ConfirmationModal } from "./ConfirmationModal";
import CustomerAvatar from "../components/CustomerAvatar";
import { matchesRentalSearch } from "../utils/searchHelpers";
import {
  formatNaira,
  is30000mAhPB,
  resolveDurationHoursFromRental,
  resolveRentalAmount,
} from "../utils/powerBankHelpers";

const ActiveRentals: React.FC = () => {
  const { token } = useAuth();
  const [rentals, setRentals] = useState<Rental[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [loading, setLoading] = useState<boolean>(true);
  const [selectedRental, setSelectedRental] = useState<Rental | null>(null);
  const [confirmAction, setConfirmAction] = useState<{
    id: string;
    name: string;
  } | null>(null);
  const [processingId, setProcessingId] = useState<string | null>(null);
  const [returningStaff, setReturningStaff] = useState("");
  const [activeStaff, setActiveStaff] = useState<string[]>([
    "Royal",
    "Royal Woman",
    "Tope",
  ]);

  const fetchActiveRentals = async () => {
    setLoading(true);
    try {
      const [activeRes, configRes] = await Promise.all([
        API.get("/rentals/active"),
        API.get("/rentals/config").catch(() => null),
      ]);
      const activeOnly = activeRes.data.filter(
        (r: Rental) => r.status === "ACTIVE",
      );
      setRentals(activeOnly);
      if (configRes?.data?.activeStaff) {
        setActiveStaff(configRes.data.activeStaff);
      }
    } catch (err) {
      console.error("Failed to fetch:", err);
    } finally {
      setLoading(false);
    }
  };

  const executeReturn = async () => {
    // Button is disabled when invalid, so this is just a final safety check
    if (!confirmAction || !returningStaff.trim()) return;

    setProcessingId(confirmAction.id);
    try {
      await API.put(`/rentals/${confirmAction.id}/return`, {
        staffReturning: returningStaff,
      });
      setRentals((prev) => prev.filter((r) => r._id !== confirmAction.id));
    } catch (err) {
      console.error("Return failed", err);
    } finally {
      setProcessingId(null);
      setConfirmAction(null);
      setReturningStaff("");
    }
  };

  const handleReactivate = async (data: ReactivateData) => {
    try {
      await API.post("/rentals/reactivate", data);
      fetchActiveRentals();
      setSelectedRental(null);
    } catch (err) {
      console.error("Reactivation failed", err);
    }
  };

  const handleToggleIssue = async (
    rental: Rental,
    data: { reason: string; amount: number }, // Change from 'reason?: string' to this object
  ) => {
    try {
      await API.patch(`/rentals/${rental._id}/issue`, {
        hasIssue: !rental.hasIssue,
        reason: data.reason, // Access the reason property
        amount: data.amount, // Access the amount property
      });
      await fetchActiveRentals();
      setSelectedRental(null);
    } catch (err) {
      console.error("Failed to toggle issue", err);
    }
  };

  useEffect(() => {
    if (token) fetchActiveRentals();
  }, [token]);

  const filteredRentals = rentals.filter((r) =>
    matchesRentalSearch(r, searchQuery),
  );

  return (
    <div className="min-h-screen bg-slate-950 p-6 text-white">
      <h1 className="mb-6 flex items-center gap-2 text-xl font-bold">
        <BatteryCharging className="text-emerald-400" /> Active Rentals (
        {filteredRentals.length})
      </h1>

      <div className="relative mb-6">
        <Search className="absolute left-3 top-3 size-5 text-slate-500" />
        <input
          type="text"
          placeholder="Search by name or power bank #..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="w-full max-w-md rounded-xl border border-slate-800 bg-slate-900 py-3 pl-10 pr-4 text-sm focus:border-emerald-500 focus:outline-none"
        />
      </div>

      {loading ? (
        <p className="flex items-center text-slate-400">
          <RefreshCw className="mr-2 animate-spin" /> Loading...
        </p>
      ) : filteredRentals.length > 0 ? (
        <div className="grid gap-4 md:grid-cols-3">
          {filteredRentals.map((rental, index) => (
            <div
              key={rental._id}
              className="relative rounded-xl border border-slate-800 bg-slate-900 p-5"
            >
              <div className="absolute right-3 top-3 text-[10px] font-bold text-slate-600">
                {index + 1}
              </div>
              <div className="flex items-center gap-3">
                <CustomerAvatar
                  src={rental.customerPicture}
                  name={rental.customerName}
                  sizeClassName="size-10"
                />
                <div>
                  <h3
                    className="cursor-pointer font-bold text-emerald-400 hover:underline"
                    onClick={() => setSelectedRental(rental)}
                  >
                    {rental.customerName}
                  </h3>
                  <p className="flex flex-wrap items-center gap-1.5 text-xs text-slate-400">
                    Power Number:{" "}
                    <span className="font-semibold text-slate-200">
                      {rental.powerBankNumber || "N/A"}
                    </span>
                    {is30000mAhPB(rental.powerBankNumber) && (
                      <span className="rounded-full bg-amber-500/20 px-2 py-0.5 text-[10px] font-bold text-amber-300">
                        30,000mAh •{" "}
                        {resolveDurationHoursFromRental(rental) === 72
                          ? "3 Days"
                          : "2 Days"}
                      </span>
                    )}
                    <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-300">
                      Paid: {formatNaira(resolveRentalAmount(rental))}
                    </span>
                  </p>
                </div>
              </div>
              <button
                disabled={processingId === rental._id}
                onClick={() =>
                  setConfirmAction({
                    id: rental._id,
                    name: rental.customerName,
                  })
                }
                className="mt-4 w-full rounded-lg bg-amber-600/20 py-2 text-amber-400 disabled:opacity-50"
              >
                {processingId === rental._id
                  ? "Processing..."
                  : "Mark Returned"}
              </button>
            </div>
          ))}
        </div>
      ) : (
        <div className="flex h-64 items-center justify-center rounded-xl border border-dashed border-slate-800 text-slate-500">
          <p>No active rentals found</p>
        </div>
      )}

      {selectedRental && (
        <RentalDetailsModal
          key={selectedRental._id}
          rental={selectedRental}
          allRentals={rentals}
          onClose={() => {
            setSelectedRental(null);
            fetchActiveRentals();
          }}
          onReactivate={handleReactivate}
          onToggleIssue={(data) => handleToggleIssue(selectedRental, data)}
          onUpdate={async (formData) => {
            await API.put(`/rentals/${selectedRental._id}`, formData, {
              headers: { "Content-Type": "multipart/form-data" },
            });
            fetchActiveRentals();
          }}
          type="active"
        />
      )}

      <ConfirmationModal
        isOpen={!!confirmAction}
        title="Confirm Return"
        onConfirm={executeReturn}
        onCancel={() => {
          setConfirmAction(null);
          setReturningStaff("");
        }}
        // Pass the disabled prop to the modal button if your component supports it,
        // or ensure the onConfirm logic is guarded.
      >
        <div className="space-y-4">
          <p className="text-sm text-slate-400">
            Mark {confirmAction?.name}'s rental as returned?
          </p>

          <div className="space-y-2">
            <select
              className={`w-full rounded-lg border bg-slate-800 p-2.5 text-white transition-all ${
                !returningStaff
                  ? "border-red-500/50 focus:border-red-500"
                  : "border-slate-700"
              }`}
              value={returningStaff}
              onChange={(e) => setReturningStaff(e.target.value)}
            >
              <option value="">Select Staff Accepting Return</option>
              {activeStaff.map((staff) => (
                <option key={staff} value={staff}>
                  {staff}
                </option>
              ))}
            </select>

            {!returningStaff && (
              <p className="flex items-center gap-1 text-[11px] text-red-400">
                <AlertCircle size={14} /> Please select a staff member to
                proceed.
              </p>
            )}
          </div>
        </div>
      </ConfirmationModal>
    </div>
  );
};

export default ActiveRentals;
