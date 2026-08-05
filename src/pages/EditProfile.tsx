import React, { useEffect, useState } from "react";
import { Rental } from "../types/rental";
import { Search, Edit2 } from "lucide-react";
import API from "../utils/api";
import toast, { Toaster } from "react-hot-toast";
import RentalDetailsModal from "./RentalDetailsModal";

const EditProfile: React.FC = () => {
  const [query, setQuery] = useState<string>("");
  const [rentals, setRentals] = useState<Rental[]>([]);
  const [filtered, setFiltered] = useState<Rental[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [selectedRental, setSelectedRental] = useState<Rental | null>(null);

  const fetchAll = async () => {
    setLoading(true);
    try {
      const { data } = await API.get("/rentals/all");
      const uniqueProfilesMap = new Map();
      data.forEach((rental: Rental) => {
        if (!uniqueProfilesMap.has(rental.phoneNumber)) {
          uniqueProfilesMap.set(rental.phoneNumber, rental);
        }
      });
      const uniqueRentals = Array.from(uniqueProfilesMap.values());
      setRentals(uniqueRentals);
      setFiltered(uniqueRentals);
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
    const lower = searchStr.toLowerCase();
    const results = !lower
      ? rentals
      : rentals.filter(
          (r) =>
            r.customerName.toLowerCase().includes(lower) ||
            r.phoneNumber.includes(lower) ||
            (r.powerBankNumber &&
              r.powerBankNumber.toLowerCase().includes(lower)),
        );
    setFiltered(results);
  };

  // Inside EditProfile.tsx
  const handleUpdate = async (formData: FormData) => {
    if (!selectedRental) return;
    try {
      // Send as multipart/form-data (FormData is built inside the modal)
      await API.put(`/rentals/${selectedRental._id}`, formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });

      toast.success("Profile updated successfully!");
      await fetchAll();
      setSelectedRental(null);
    } catch (err) {
      console.error("Update error:", err);
      toast.error("Failed to update profile.");
    }
  };

  return (
    <div className="mx-auto flex h-full max-w-4xl flex-col p-6">
      <Toaster position="top-right" />
      <div className="mb-8">
        <h1 className="mb-2 text-3xl font-black text-slate-900">
          Edit Profile
        </h1>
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
        {loading ? (
          <p className="p-4 text-slate-500">Loading directory...</p>
        ) : (
          filtered.map((r) => (
            <div
              key={r._id}
              className="group flex items-center gap-4 rounded-2xl border border-slate-200 bg-white p-4 transition-all"
            >
              <div className="flex size-12 items-center justify-center overflow-hidden rounded-full bg-emerald-100">
                <img
                  src={r.customerPicture}
                  alt={r.customerName}
                  className="size-full object-cover"
                />
              </div>
              <div className="flex flex-1 items-center justify-between">
                <p className="font-bold text-slate-900">{r.customerName}</p>
                <button
                  onClick={() => setSelectedRental(r)}
                  className="flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-xs font-bold text-white transition-all hover:bg-emerald-600"
                >
                  <Edit2 className="size-3" /> Edit
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      {selectedRental && (
        <RentalDetailsModal
          rental={selectedRental}
          onClose={() => setSelectedRental(null)}
          onUpdate={handleUpdate} // Now only passing the update handler
        />
      )}
    </div>
  );
};

export default EditProfile;
