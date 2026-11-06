import React, { useEffect, useState } from "react";
import { Rental } from "../types/rental";
import { Search, Trash2, Loader2 } from "lucide-react";
import RentalDetailsModal, { ReactivateData } from "./RentalDetailsModal";
import API from "../utils/api";
import toast, { Toaster } from "react-hot-toast";
import FlaggedOverlay from "./FlaggedOverlay";
import CustomerAvatar from "../components/CustomerAvatar";

const SearchRentals: React.FC = () => {
  const [query, setQuery] = useState<string>("");
  const [rentals, setRentals] = useState<Rental[]>([]);
  const [filtered, setFiltered] = useState<Rental[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [selectedRental, setSelectedRental] = useState<Rental | null>(null);
  const [allRawRentals, setAllRawRentals] = useState<Rental[]>([]);

  // State for deletion confirmation modal
  const [rentalToDelete, setRentalToDelete] = useState<Rental | null>(null);
  const [isDeleting, setIsDeleting] = useState<boolean>(false);

  const fetchAll = async (activeQuery?: string) => {
    setLoading(true);
    try {
      const { data } = await API.get("/rentals/all");
      setAllRawRentals(data);

      const sortedData = [...data].sort(
        (a, b) =>
          new Date(a.startTime || 0).getTime() -
          new Date(b.startTime || 0).getTime(),
      );

      const statusPriority: Record<string, number> = {
        EXPIRED: 3,
        ACTIVE: 2,
        PENDING: 1,
        RETURNED: 0,
      };

      // Map working picture URL by phone number
      const workingPicsMap = new Map<string, string>();
      sortedData.forEach((rental: Rental) => {
        const phoneKey = (rental.phoneNumber || "").toString().trim();
        if (rental.customerPicture && rental.customerPicture.startsWith("http")) {
          workingPicsMap.set(phoneKey, rental.customerPicture);
        }
      });

      const uniqueProfilesMap = new Map();

      sortedData.forEach((rental: Rental) => {
        const phoneKey = (rental.phoneNumber || "").toString().trim();
        const existing = uniqueProfilesMap.get(phoneKey);

        const currentPriority = statusPriority[rental.status] || 0;
        const existingPriority = existing
          ? statusPriority[existing.status] || 0
          : -1;

        if (currentPriority > existingPriority) {
          const resolvedPic =
            rental.customerPicture && rental.customerPicture.startsWith("http")
              ? rental.customerPicture
              : workingPicsMap.get(phoneKey) || rental.customerPicture;

          uniqueProfilesMap.set(phoneKey, {
            ...rental,
            customerPicture: resolvedPic,
          });
        }
      });

      const uniqueRentals = Array.from(uniqueProfilesMap.values()).sort(
        (a, b) => (a.customerName || "").localeCompare(b.customerName || ""),
      );

      setRentals(uniqueRentals);

      const currentTerm = activeQuery !== undefined ? activeQuery : query;
      if (currentTerm && currentTerm.trim()) {
        const lower = currentTerm.toLowerCase();
        setFiltered(
          uniqueRentals.filter((r) => {
            const name = r.customerName?.toLowerCase() || "";
            const phone = r.phoneNumber?.toString() || "";
            const calling = r.callingNumber?.toString() || "";
            const powerBank = r.powerBankNumber?.toLowerCase() || "";

            return (
              name.includes(lower) ||
              phone.includes(lower) ||
              calling.includes(lower) ||
              powerBank.includes(lower)
            );
          }),
        );
      } else {
        setFiltered(uniqueRentals);
      }
    } catch (err) {
      console.error("Failed to load records:", err);
      toast.error("Failed to load client directory");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAll();
  }, []);

  const handleSearch = (searchStr: string) => {
    setQuery(searchStr);
    const lower = searchStr.toLowerCase().trim();

    const results = !lower
      ? rentals
      : rentals.filter((r) => {
          const name = r.customerName?.toLowerCase() || "";
          const phone = r.phoneNumber?.toString() || "";
          const calling = r.callingNumber?.toString() || "";
          const powerBank = r.powerBankNumber?.toLowerCase() || "";

          return (
            name.includes(lower) ||
            phone.includes(lower) ||
            calling.includes(lower) ||
            powerBank.includes(lower)
          );
        });

    setFiltered(results);
  };

  const handleReactivate = async (updatedData: ReactivateData) => {
    if (!selectedRental) return;

    const payload = {
      ...updatedData,
      _id: selectedRental._id,
      staffAssigned: updatedData.staffAssigned,
    };

    try {
      await API.post("/rentals/reactivate", payload);

      toast.success("Record updated successfully!");
      setSelectedRental(null);
      await fetchAll(query);
    } catch (err: unknown) {
      const isObject = (value: unknown): value is Record<string, unknown> =>
        typeof value === "object" && value !== null;

      const response =
        isObject(err) && "response" in err
          ? (err as { response?: unknown }).response
          : undefined;
      const data =
        isObject(response) && "data" in response
          ? (response as { data?: unknown }).data
          : undefined;
      const errorMessage =
        isObject(data) && "message" in data
          ? String((data as { message?: unknown }).message ?? "Update failed.")
          : "Update failed.";

      toast.error(errorMessage);
      console.error("DEBUG: Backend Error:", err);
    }
  };

  const handleUpdateProfile = async (formData: FormData) => {
    if (!selectedRental) return;

    try {
      await API.put(`/rentals/${selectedRental._id}`, formData, {
        headers: {
          "Content-Type": "multipart/form-data",
        },
      });

      toast.success("Profile updated successfully!");
      setSelectedRental(null);
      await fetchAll(query);
    } catch (err: unknown) {
      const isObject = (value: unknown): value is Record<string, unknown> =>
        typeof value === "object" && value !== null;

      const response =
        isObject(err) && "response" in err
          ? (err as { response?: unknown }).response
          : undefined;
      const data =
        isObject(response) && "data" in response
          ? (response as { data?: unknown }).data
          : undefined;
      const errorMessage =
        isObject(data) && "message" in data
          ? String((data as { message?: unknown }).message ?? "Update failed.")
          : "Update failed.";

      toast.error(errorMessage);
      console.error("DEBUG: Backend Error:", err);
    }
  };

  const handleToggleIssue = async (
    rental: Rental,
    data?: { reason: string; amount: number },
  ) => {
    try {
      await API.patch(`/rentals/${rental._id}/issue`, {
        hasIssue: !rental.hasIssue,
        reason: data?.reason || "",
        amount: data?.amount || 0,
      });

      await fetchAll(query);
      setSelectedRental(null);
      toast.success("Status updated successfully");
    } catch (err) {
      console.error("Failed to toggle issue", err);
      toast.error("Failed to update status");
    }
  };

  // Handler to perform the actual deletion
  const confirmDelete = async () => {
    if (!rentalToDelete) return;

    setIsDeleting(true);
    const target = rentalToDelete;

    try {
      await API.delete(`/rentals/${target._id}`);
      toast.success("Record deleted successfully");

      // Optimistically remove from state for instant response
      setRentals((prev) =>
        prev.filter(
          (r) =>
            r._id !== target._id &&
            r.phoneNumber !== target.phoneNumber,
        ),
      );
      setFiltered((prev) =>
        prev.filter(
          (r) =>
            r._id !== target._id &&
            r.phoneNumber !== target.phoneNumber,
        ),
      );

      setRentalToDelete(null);
      // Refresh database records while keeping search query active
      await fetchAll(query);
    } catch (err: unknown) {
      console.error("Failed to delete record:", err);
      const isObject = (value: unknown): value is Record<string, unknown> =>
        typeof value === "object" && value !== null;

      const response =
        isObject(err) && "response" in err
          ? (err as { response?: unknown }).response
          : undefined;
      const data =
        isObject(response) && "data" in response
          ? (response as { data?: unknown }).data
          : undefined;
      const errorMessage =
        isObject(data) && "message" in data
          ? String((data as { message?: unknown }).message ?? "Failed to delete record")
          : "Failed to delete record";

      toast.error(errorMessage);
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="mx-auto flex h-full max-w-4xl flex-col p-6">
      <Toaster position="top-right" />
      <div className="mb-8">
        <div className="flex items-end justify-between">
          <h1 className="text-3xl font-black text-slate-900">
            Customer's Profile ({filtered.length})
          </h1>
          <span className="mb-1 rounded-full bg-slate-200 px-3 py-1 text-sm font-bold text-slate-600"></span>
        </div>

        <div className="relative mt-4">
          <Search className="absolute left-4 top-1/2 size-5 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={query}
            onChange={(e) => handleSearch(e.target.value)}
            className="w-full rounded-2xl border-0 bg-slate-100 py-4 pl-12 pr-4 text-sm shadow-inner focus:ring-2 focus:ring-emerald-500"
            placeholder="Search by name, phone, or power bank #..."
          />
        </div>
      </div>

      <div className="grid flex-1 grid-cols-1 gap-4 overflow-y-auto md:grid-cols-2">
        {loading && filtered.length === 0 ? (
          <p className="p-4 text-slate-500">Loading directory...</p>
        ) : filtered.length === 0 ? (
          <p className="col-span-full p-4 text-center text-slate-500">
            No matching customers found.
          </p>
        ) : (
          filtered.map((r, index) => (
            <div
              key={r._id}
              className={`group relative flex items-center gap-3 rounded-2xl border p-4 transition-all ${
                (r.status as string) === "PENDING"
                  ? "border-amber-300 bg-amber-50"
                  : "border-slate-200 bg-white hover:border-emerald-500"
              }`}
            >
              {/* Delete Button placed at the front of each card */}
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation(); // Prevent opening the details modal
                  setRentalToDelete(r);
                }}
                className="rounded-xl p-2 text-slate-400 transition-colors hover:bg-red-50 hover:text-red-600 focus:outline-none focus:ring-2 focus:ring-red-400"
                title="Delete Record"
                aria-label={`Delete ${r.customerName}`}
              >
                <Trash2 className="size-5" />
              </button>

              {/* Main card clickable area to open details */}
              <div
                onClick={() => setSelectedRental(r)}
                className="flex flex-1 cursor-pointer items-center gap-4"
              >
                <span className="w-4 text-xs font-bold text-slate-400">
                  {index + 1}.
                </span>

                <div className="flex items-center justify-center overflow-hidden rounded-full">
                  <CustomerAvatar
                    src={r.customerPicture}
                    name={r.customerName}
                    sizeClassName="size-12"
                  />
                </div>

                <div className="flex flex-1 items-center justify-between">
                  <p className="font-bold text-slate-900">{r.customerName}</p>

                  {r.hasIssue && (
                    <div className="ml-auto">
                      <FlaggedOverlay isVisible={true} />
                    </div>
                  )}
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      {selectedRental && (
        <RentalDetailsModal
          rental={selectedRental}
          allRentals={allRawRentals}
          onClose={() => setSelectedRental(null)}
          onReactivate={handleReactivate}
          onUpdate={handleUpdateProfile}
          onToggleIssue={(data) => handleToggleIssue(selectedRental, data)}
          type="history"
        />
      )}

      {/* Confirmation Modal */}
      {rentalToDelete && (
        <div
          onClick={() => !isDeleting && setRentalToDelete(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="animate-in fade-in zoom-in-95 w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl duration-200"
          >
            <h3 className="text-xl font-black text-slate-900">
              Confirm Deletion
            </h3>
            <p className="mt-2 text-sm text-slate-600">
              Are you sure you want to delete{" "}
              <span className="font-bold text-slate-900">
                {rentalToDelete.customerName}
              </span>
              ? This action will permanently remove this customer's profile and history.
            </p>
            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                disabled={isDeleting}
                onClick={() => setRentalToDelete(null)}
                className="rounded-xl bg-slate-100 px-4 py-2.5 text-sm font-bold text-slate-600 transition-colors hover:bg-slate-200 disabled:cursor-not-allowed disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isDeleting}
                onClick={confirmDelete}
                className="flex items-center gap-2 rounded-xl bg-red-600 px-4 py-2.5 text-sm font-bold text-white transition-colors hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {isDeleting ? (
                  <>
                    <Loader2 className="size-4 animate-spin" />
                    <span>Deleting...</span>
                  </>
                ) : (
                  <span>Delete Record</span>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default SearchRentals;
