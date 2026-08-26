import React, { useEffect, useState } from "react";
import API from "../utils/api";
import { Rental } from "../types/rental";
import RentalDetailsModal from "./RentalDetailsModal";
import { ConfirmationModal } from "./ConfirmationModal";
import FlaggedOverlay from "./FlaggedOverlay";
import { AlertCircle } from "lucide-react";
import CustomerAvatar from "../components/CustomerAvatar";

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

  const filteredRentals = rentals.filter(
    (r) =>
      r.customerName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (r.powerBankNumber || "")
        .toLowerCase()
        .includes(searchQuery.toLowerCase()),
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
      // Sending staffReturning to match your ActiveRentals logic
      await API.put(`/rentals/${returnConfirm.id}/return`, {
        staffReturning: returningStaff,
      });
      setReturnConfirm({ isOpen: false, id: null, name: null });
      setReturningStaff(""); // Reset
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
        placeholder="Search by name or power bank number..."
        className="w-full rounded-2xl border border-slate-200 p-4 shadow-sm focus:border-red-500 focus:outline-none"
        value={searchQuery}
        onChange={(e) => setSearchQuery(e.target.value)}
      />

      {selectedRental && (
        <RentalDetailsModal
          key={selectedRental._id}
          rental={selectedRental}
          allRentals={rentals}
          onClose={() => setSelectedRental(null)}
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

      {filteredRentals.length === 0 ? (
        <div className="rounded-2xl border border-slate-100 bg-slate-50 p-8 text-center text-slate-400">
          No expired rentals found.
        </div>
      ) : (
        <div className="space-y-3">
          {filteredRentals.map((r) => (
            <div
              key={r._id}
              className="group flex w-full items-center justify-between rounded-2xl border border-red-100 bg-white p-5 text-left transition-all hover:border-red-500 hover:shadow-md"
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
                <p className="font-bold text-slate-800 group-hover:text-red-700">
                  {r.customerName}
                </p>
                {r.hasIssue && <FlaggedOverlay isVisible={true} />}
              </button>

              <button
                onClick={() =>
                  setReturnConfirm({
                    isOpen: true,
                    id: r._id,
                    name: r.customerName,
                  })
                }
                className="ml-4 rounded-lg bg-red-100 px-3 py-2 text-xs font-bold text-red-600 transition-colors hover:bg-red-600 hover:text-white"
              >
                Mark Returned
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default ExpiredRentals;
