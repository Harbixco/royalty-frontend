import React, { useEffect, useState } from "react";
import API from "../utils/api";
import { Rental } from "../types/rental";
import RentalDetailsModal from "./RentalDetailsModal";
import { ConfirmationModal } from "./ConfirmationModal";
import FlaggedOverlay from "./FlaggedOverlay";
import { AlertCircle } from "lucide-react";
import CustomerAvatar from "../components/CustomerAvatar";
import { matchesRentalSearch } from "../utils/searchHelpers";
import {
  formatNaira,
  getOverdueBreakdown,
  is30000mAhPB,
  resolveRentalAmount,
} from "../utils/powerBankHelpers";

const ExpiredRentals: React.FC = () => {
  const [rentals, setRentals] = useState<Rental[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedRental, setSelectedRental] = useState<Rental | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [returningStaff, setReturningStaff] = useState("");
  const [activeStaff, setActiveStaff] = useState<string[]>([
    "Royal",
    "Royal Woman",
    "Tope",
  ]);

  const [payDaysModal, setPayDaysModal] = useState<{
    isOpen: boolean;
    rental: Rental | null;
    daysPaid: string;
    staffName: string;
    securityCode: string;
    error: string;
    submitting: boolean;
  }>({
    isOpen: false,
    rental: null,
    daysPaid: "1",
    staffName: "",
    securityCode: "",
    error: "",
    submitting: false,
  });

  const [returnConfirm, setReturnConfirm] = useState<{
    isOpen: boolean;
    id: string | null;
    name: string | null;
  }>({
    isOpen: false,
    id: null,
    name: null,
  });

  const fetchExpired = async () => {
    try {
      const [expiredRes, configRes] = await Promise.all([
        API.get("/rentals/expired"),
        API.get("/rentals/config").catch(() => null),
      ]);
      setRentals(expiredRes.data);
      if (configRes?.data?.activeStaff) {
        setActiveStaff(configRes.data.activeStaff);
      }
    } catch (err) {
      console.error("Error fetching expired rentals:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchExpired();
  }, []);

  const filteredRentals = rentals.filter((r) =>
    matchesRentalSearch(r, searchQuery),
  );

  const handleToggleIssue = async (rental: Rental, reason: string) => {
    try {
      await API.patch(`/rentals/${rental._id}/issue`, {
        hasIssue: !rental.hasIssue,
        reason: reason || "",
        amount: 0,
      });
      await fetchExpired();
      setSelectedRental(null);
    } catch (err) {
      console.error("Failed to toggle issue", err);
    }
  };

  const handleReturn = async () => {
    if (!returnConfirm.id || !returningStaff.trim()) return;
    try {
      await API.put(`/rentals/${returnConfirm.id}/return`, {
        staffReturning: returningStaff,
      });
      setReturnConfirm({ isOpen: false, id: null, name: null });
      setReturningStaff("");
      fetchExpired();
    } catch (err) {
      console.error("Error marking as returned:", err);
    }
  };

  if (loading)
    return <div className="p-6 text-slate-400">Updating records...</div>;

  return (
    <div className="mx-auto max-w-2xl space-y-6 p-4">
      <h2 className="text-2xl font-black tracking-tight text-red-600">
        Expired Rentals ({filteredRentals.length})
      </h2>

      <input
        type="text"
        placeholder="Search by name or exact power bank number..."
        className="w-full rounded-2xl border border-slate-200 p-4 shadow-sm focus:border-red-500 focus:outline-none"
        value={searchQuery}
        onChange={(e) => setSearchQuery(e.target.value)}
      />

      {selectedRental && (
        <RentalDetailsModal
          key={`${selectedRental._id}-${selectedRental.paidExpiredDays || 0}`}
          rental={selectedRental}
          allRentals={rentals}
          onClose={() => setSelectedRental(null)}
          onSuccess={fetchExpired}
          onToggleIssue={(data) =>
            handleToggleIssue(selectedRental, data.reason)
          }
          onUpdate={async (formData) => {
            await API.put(`/rentals/${selectedRental._id}`, formData, {
              headers: { "Content-Type": "multipart/form-data" },
            });
            fetchExpired();
          }}
          type="expired"
        />
      )}

      <ConfirmationModal
        isOpen={returnConfirm.isOpen}
        title="Confirm Return"
        onCancel={() => {
          setReturnConfirm({ isOpen: false, id: null, name: null });
          setReturningStaff("");
        }}
        onConfirm={handleReturn}
      >
        <div className="space-y-4 pt-2">
          <p className="text-sm text-slate-600">
            Mark <strong>{returnConfirm.name}</strong>'s rental as returned?
          </p>
          <div className="space-y-1">
            <select
              className={`w-full rounded-lg border p-2.5 transition-all ${
                !returningStaff
                  ? "border-red-300 bg-red-50"
                  : "border-slate-300"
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
              <p className="flex items-center gap-1 text-[11px] text-red-500">
                <AlertCircle size={12} /> Staff selection is required.
              </p>
            )}
          </div>
        </div>
      </ConfirmationModal>

      {filteredRentals.length === 0 ? (
        <div className="rounded-2xl border border-slate-100 bg-slate-50 p-8 text-center text-slate-400">
          No expired rentals found.
        </div>
      ) : (
        <div className="space-y-3">
          {filteredRentals.map((r) => {
            const overdue = getOverdueBreakdown(r, {
              allowActivePastDue: true,
            });
            const rentalFee = resolveRentalAmount(r);
            return (
              <div
                key={r._id}
                className="group flex w-full flex-col gap-3 rounded-2xl border border-red-100 bg-white p-5 text-left transition-all hover:border-red-500 hover:shadow-md sm:flex-row sm:items-center sm:justify-between"
              >
                <button
                  className="flex w-full items-center gap-3 text-left"
                  onClick={() => setSelectedRental(r)}
                >
                  <CustomerAvatar
                    src={r.customerPicture}
                    name={r.customerName}
                    sizeClassName="size-10"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-bold text-slate-800 group-hover:text-red-700">
                        {r.customerName}
                      </p>
                      {r.hasIssue && <FlaggedOverlay isVisible={true} />}
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                      <span>PB #{r.powerBankNumber || "N/A"}</span>
                      <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-700">
                        Base Paid: {formatNaira(rentalFee)}
                      </span>
                      {is30000mAhPB(r.powerBankNumber) && (
                        <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                          30,000mAh
                        </span>
                      )}
                      {overdue && (
                        <span className="font-semibold text-red-600">
                          • Overdue: {overdue.remainingText} (Penalty:{" "}
                          {formatNaira(overdue.remainingPenalty)})
                          {overdue.paidDays > 0
                            ? ` • Paid ${overdue.paidDays}d`
                            : ""}
                        </span>
                      )}
                    </div>
                  </div>
                </button>

                <div className="flex shrink-0 items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      setPayDaysModal({
                        isOpen: true,
                        rental: r,
                        daysPaid: "1",
                        staffName: "",
                        securityCode: "",
                        error: "",
                        submitting: false,
                      })
                    }
                    className="rounded-lg bg-amber-100 px-3 py-2 text-xs font-bold text-amber-700 transition-colors hover:bg-amber-600 hover:text-white"
                  >
                    Pay Days
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setReturnConfirm({
                        isOpen: true,
                        id: r._id,
                        name: r.customerName,
                      })
                    }
                    className="rounded-lg bg-red-100 px-3 py-2 text-xs font-bold text-red-600 transition-colors hover:bg-red-600 hover:text-white"
                  >
                    Mark Returned
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {payDaysModal.isOpen && payDaysModal.rental && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <div className="w-full max-w-sm space-y-4 rounded-2xl border border-slate-800 bg-slate-900 p-6 text-white">
            <h3 className="text-base font-bold text-amber-300">
              Subtract Paid Expired Days
            </h3>
            <p className="text-xs text-slate-400">
              Customer: <strong className="text-white">{payDaysModal.rental.customerName}</strong>
            </p>
            <div className="space-y-3">
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-400">
                  Days Paid
                </label>
                <input
                  type="number"
                  min={1}
                  value={payDaysModal.daysPaid}
                  onChange={(e) =>
                    setPayDaysModal((p) => ({ ...p, daysPaid: e.target.value }))
                  }
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-400">
                  Staff
                </label>
                <select
                  value={payDaysModal.staffName}
                  onChange={(e) =>
                    setPayDaysModal((p) => ({ ...p, staffName: e.target.value }))
                  }
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
                >
                  <option value="">Select Staff</option>
                  {activeStaff.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-400">
                  Security Code
                </label>
                <input
                  type="password"
                  value={payDaysModal.securityCode}
                  onChange={(e) =>
                    setPayDaysModal((p) => ({
                      ...p,
                      securityCode: e.target.value,
                    }))
                  }
                  placeholder="Enter security code"
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
                />
              </div>
              {payDaysModal.error && (
                <p className="text-xs font-semibold text-red-400">
                  {payDaysModal.error}
                </p>
              )}
            </div>
            <div className="flex gap-2 pt-2">
              <button
                type="button"
                onClick={() =>
                  setPayDaysModal((p) => ({ ...p, isOpen: false }))
                }
                className="flex-1 rounded-lg bg-slate-700 py-2 text-xs font-bold text-slate-200 hover:bg-slate-600"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={payDaysModal.submitting}
                onClick={async () => {
                  const daysNum = Number(payDaysModal.daysPaid);
                  if (!Number.isInteger(daysNum) || daysNum < 1) {
                    setPayDaysModal((p) => ({
                      ...p,
                      error: "Enter at least 1 day.",
                    }));
                    return;
                  }
                  if (!payDaysModal.staffName) {
                    setPayDaysModal((p) => ({
                      ...p,
                      error: "Select a staff member.",
                    }));
                    return;
                  }
                  if (!payDaysModal.securityCode.trim()) {
                    setPayDaysModal((p) => ({
                      ...p,
                      error: "Enter security code.",
                    }));
                    return;
                  }
                  setPayDaysModal((p) => ({
                    ...p,
                    submitting: true,
                    error: "",
                  }));
                  try {
                    await API.patch(
                      `/rentals/${payDaysModal.rental!._id}/pay-expired-days`,
                      {
                        daysPaid: daysNum,
                        staffName: payDaysModal.staffName,
                        securityCode: payDaysModal.securityCode.trim(),
                      },
                    );
                    setPayDaysModal((p) => ({ ...p, isOpen: false }));
                    window.location.reload();
                  } catch (err: any) {
                    setPayDaysModal((p) => ({
                      ...p,
                      submitting: false,
                      error:
                        err?.response?.data?.message ||
                        "Failed to subtract paid days.",
                    }));
                  }
                }}
                className="flex-1 rounded-lg bg-amber-600 py-2 text-xs font-bold text-white hover:bg-amber-500 disabled:opacity-50"
              >
                {payDaysModal.submitting ? "Saving..." : "Confirm"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ExpiredRentals;
