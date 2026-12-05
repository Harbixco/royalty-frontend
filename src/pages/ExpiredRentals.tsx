import React, { useEffect, useState } from "react";
import API from "../utils/api";
import { Rental } from "../types/rental";
import RentalDetailsModal from "./RentalDetailsModal";
import { ConfirmationModal } from "./ConfirmationModal";
import FlaggedOverlay from "./FlaggedOverlay";
import { AlertCircle, CalendarMinus, Lock } from "lucide-react";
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

  const [returnConfirm, setReturnConfirm] = useState<{
    isOpen: boolean;
    id: string | null;
    name: string | null;
  }>({
    isOpen: false,
    id: null,
    name: null,
  });

  const [payDaysModal, setPayDaysModal] = useState<{
    rental: Rental | null;
    daysPaid: string;
    staffName: string;
    confirmationCode: string;
    submitting: boolean;
    error: string;
  }>({
    rental: null,
    daysPaid: "1",
    staffName: "",
    confirmationCode: "",
    submitting: false,
    error: "",
  });

  const fetchExpired = async () => {
    try {
      const { data } = await API.get("/rentals/expired");
      setRentals(data);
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

  const handleSubmitPayDays = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!payDaysModal.rental) return;
    const days = Number(payDaysModal.daysPaid);
    if (!Number.isInteger(days) || days < 1) {
      setPayDaysModal((prev) => ({
        ...prev,
        error: "Enter a whole number of at least 1 day.",
      }));
      return;
    }

    const trimmedCode = payDaysModal.confirmationCode.trim();
    if (!trimmedCode) {
      setPayDaysModal((prev) => ({
        ...prev,
        error: "Please enter the security confirmation code.",
      }));
      return;
    }

    setPayDaysModal((prev) => ({ ...prev, submitting: true, error: "" }));
    try {
      await API.patch(`/rentals/${payDaysModal.rental._id}/pay-expired-days`, {
        daysPaid: days,
        staffName: payDaysModal.staffName,
        confirmationCode: trimmedCode,
      });
      setPayDaysModal({
        rental: null,
        daysPaid: "1",
        staffName: "",
        confirmationCode: "",
        submitting: false,
        error: "",
      });
      await fetchExpired();
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data
          ?.message || "Failed to subtract paid expired days.";
      setPayDaysModal((prev) => ({
        ...prev,
        submitting: false,
        error: msg,
      }));
    }
  };

  if (loading)
    return <div className="p-6 text-slate-400">Updating records...</div>;

  const payDaysBreakdown = payDaysModal.rental
    ? getOverdueBreakdown(payDaysModal.rental, { allowActivePastDue: true })
    : null;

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
              <option value="Royal">Royal</option>
              <option value="Royal Woman">Royal Woman</option>
              <option value="Tope">Tope</option>
            </select>
            {!returningStaff && (
              <p className="flex items-center gap-1 text-[11px] text-red-500">
                <AlertCircle size={12} /> Staff selection is required.
              </p>
            )}
          </div>
        </div>
      </ConfirmationModal>

      {/* Subtract Paid Expired Days Modal */}
      {payDaysModal.rental && payDaysBreakdown && (
        <div
          onClick={() =>
            !payDaysModal.submitting &&
            setPayDaysModal((prev) => ({ ...prev, rental: null }))
          }
          className="fixed inset-0 z-[1000] flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
        >
          <form
            onSubmit={handleSubmitPayDays}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl border border-slate-700 bg-slate-900 p-6 text-white shadow-xl"
          >
            <h3 className="text-lg font-bold">Subtract Paid Expired Days</h3>
            <p className="mt-1 text-sm text-slate-400">
              Customer:{" "}
              <span className="font-semibold text-white">
                {payDaysModal.rental.customerName}
              </span>{" "}
              (PB #{payDaysModal.rental.powerBankNumber || "N/A"})
            </p>

            <div className="mt-4 space-y-1.5 rounded-xl border border-slate-800 bg-slate-950 p-3 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-400">Total Expired Time:</span>
                <span className="font-bold text-slate-200">
                  {payDaysBreakdown.totalText} (
                  {formatNaira(payDaysBreakdown.totalPenalty)})
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Already Paid:</span>
                <span className="font-bold text-emerald-400">
                  {payDaysBreakdown.paidDays} day
                  {payDaysBreakdown.paidDays !== 1 ? "s" : ""} (-
                  {formatNaira(payDaysBreakdown.paidPenaltyAmount)})
                </span>
              </div>
              <div className="flex justify-between border-t border-slate-800 pt-1.5">
                <span className="text-slate-400">Remaining Unpaid Overdue:</span>
                <span className="font-bold text-red-400">
                  {payDaysBreakdown.remainingText} (
                  {formatNaira(payDaysBreakdown.remainingPenalty)})
                </span>
              </div>
            </div>

            <div className="mt-4 space-y-3">
              <div>
                <label className="mb-1 block text-xs font-bold uppercase text-slate-400">
                  Days Paid Now (Max left: {payDaysBreakdown.maxAddableDays} •{" "}
                  {formatNaira(payDaysBreakdown.dailyPenaltyRate)}/day)
                </label>
                <input
                  type="number"
                  min={1}
                  max={Math.max(1, payDaysBreakdown.maxAddableDays)}
                  value={payDaysModal.daysPaid}
                  onChange={(e) =>
                    setPayDaysModal((prev) => ({
                      ...prev,
                      daysPaid: e.target.value,
                      error: "",
                    }))
                  }
                  className="w-full rounded-lg border border-slate-700 bg-slate-800 p-2.5 text-white focus:border-amber-500 focus:outline-none"
                />
                <p className="mt-1 text-xs text-emerald-400">
                  Deduction:{" "}
                  {formatNaira(
                    Math.max(0, Number(payDaysModal.daysPaid) || 0) *
                      payDaysBreakdown.dailyPenaltyRate,
                  )}
                </p>
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold uppercase text-slate-400">
                  Staff (Optional)
                </label>
                <select
                  value={payDaysModal.staffName}
                  onChange={(e) =>
                    setPayDaysModal((prev) => ({
                      ...prev,
                      staffName: e.target.value,
                    }))
                  }
                  className="w-full rounded-lg border border-slate-700 bg-slate-800 p-2.5 text-white focus:border-amber-500 focus:outline-none"
                >
                  <option value="">Select Staff</option>
                  <option value="Royal">Royal</option>
                  <option value="Royal Woman">Royal Woman</option>
                  <option value="Tope">Tope</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="pay-days-confirmation-code"
                  className="mb-1 flex items-center gap-1.5 text-xs font-bold uppercase text-slate-400"
                >
                  <Lock className="size-3.5 text-amber-400" />
                  Security Confirmation Code
                </label>
                <input
                  id="pay-days-confirmation-code"
                  type="password"
                  inputMode="numeric"
                  autoComplete="off"
                  autoFocus
                  placeholder="Enter confirmation code"
                  value={payDaysModal.confirmationCode}
                  onChange={(e) =>
                    setPayDaysModal((prev) => ({
                      ...prev,
                      confirmationCode: e.target.value,
                      error: "",
                    }))
                  }
                  className="w-full rounded-lg border border-slate-700 bg-slate-800 p-2.5 text-white placeholder:text-slate-500 focus:border-amber-500 focus:outline-none"
                />
              </div>

              {payDaysModal.error && (
                <p className="text-xs font-medium text-red-400">
                  {payDaysModal.error}
                </p>
              )}
            </div>

            <div className="mt-6 flex gap-3">
              <button
                type="button"
                disabled={payDaysModal.submitting}
                onClick={() =>
                  setPayDaysModal((prev) => ({ ...prev, rental: null }))
                }
                className="flex-1 rounded-lg bg-slate-700 py-2.5 text-sm font-semibold text-white hover:bg-slate-600 disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={
                  payDaysModal.submitting ||
                  payDaysBreakdown.maxAddableDays === 0 ||
                  !payDaysModal.confirmationCode.trim()
                }
                className="flex-1 rounded-lg bg-amber-600 py-2.5 text-sm font-bold text-white hover:bg-amber-500 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {payDaysModal.submitting ? "Saving..." : "Subtract Days"}
              </button>
            </div>
          </form>
        </div>
      )}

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
                    disabled={!overdue || overdue.maxAddableDays === 0}
                    onClick={() =>
                      setPayDaysModal({
                        rental: r,
                        daysPaid: "1",
                        staffName: "",
                        confirmationCode: "",
                        submitting: false,
                        error: "",
                      })
                    }
                    className="flex items-center gap-1 rounded-lg bg-amber-100 px-3 py-2 text-xs font-bold text-amber-700 transition-colors hover:bg-amber-600 hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
                    title="Subtract paid expired days"
                  >
                    <CalendarMinus className="size-3.5" />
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
    </div>
  );
};

export default ExpiredRentals;
