import React, { useState, useRef, useMemo } from "react";
import SignatureCanvas from "react-signature-canvas";
import { Rental } from "../types/rental";
import FlaggedOverlay from "./FlaggedOverlay";
import FlagReasonSelector from "./FlagReasonSelector";
import { getWhatsAppLink } from "../utils/formatters";
import CustomerHistoryModal from "./CustomerHistoryModal";
import CustomerAvatar from "../components/CustomerAvatar";
import API from "../utils/api";
import { Lock } from "lucide-react";
import {
  formatHoursDuration,
  formatNaira,
  getOverdueBreakdown,
  is30000mAhPB,
  isStandard24hPB,
  isValidPB,
  isWeekendRestrictedWAT,
  parsePowerBankNumber,
  resolveRentalAmount,
} from "../utils/powerBankHelpers";

export type ReactivateData = Pick<
  Rental,
  | "_id"
  | "phoneNumber"
  | "callingNumber"
  | "address"
  | "guarantorName"
  | "guarantorPhoneNumber"
  | "powerBankNumber"
  | "expectedReturnTime"
  | "startTime"
> & {
  durationHours?: number;
  staffAssigned?: string | null;
  customerName?: string;
  customerPicture?: string | File;
  signature?: string | File;
};

interface Props {
  rental: Rental;
  onClose: () => void;
  onSuccess?: () => void;
  allRentals?: Rental[];
  onReactivate?: (data: ReactivateData) => void;
  onToggleIssue?: (data: { reason: string; amount: number }) => void;
  onUpdate?: (updatedData: FormData) => Promise<void>;
  type?: "active" | "expired" | "history" | "pending" | "profile";
}

const FALLBACK_SRC =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=";

// Trims transparent whitespace around the drawn signature so only the
// stroke area is exported (mirrors the behavior in NewRentalForm).
const trimCanvas = (canvas: HTMLCanvasElement): HTMLCanvasElement => {
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return canvas;

  const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const l = pixels.data.length;
  const bound = {
    top: null as number | null,
    left: null as number | null,
    right: null as number | null,
    bottom: null as number | null,
  };
  let x = 0;
  let y = 0;

  for (let i = 0; i < l; i += 4) {
    if (pixels.data[i + 3] !== 0) {
      x = (i / 4) % canvas.width;
      y = Math.floor(i / 4 / canvas.width);
      if (bound.top === null || y < bound.top) bound.top = y;
      if (bound.left === null || x < bound.left) bound.left = x;
      if (bound.right === null || x > bound.right) bound.right = x;
      if (bound.bottom === null || y > bound.bottom) bound.bottom = y;
    }
  }

  if (
    bound.top === null ||
    bound.bottom === null ||
    bound.left === null ||
    bound.right === null ||
    bound.right <= bound.left ||
    bound.bottom <= bound.top
  )
    return canvas;

  const trimHeight = bound.bottom - bound.top + 1;
  const trimWidth = bound.right - bound.left + 1;
  const trimmed = ctx.getImageData(
    bound.left,
    bound.top,
    trimWidth,
    trimHeight,
  );
  const copy = document.createElement("canvas");
  copy.width = trimWidth;
  copy.height = trimHeight;
  copy.getContext("2d")?.putImageData(trimmed, 0, 0);
  return copy;
};

const RentalDetailsModal: React.FC<Props> = ({
  rental,
  onClose,
  onReactivate,
  onToggleIssue,
  onUpdate,
  onSuccess,
  allRentals = [],
  type,
}) => {
  const [isEditing, setIsEditing] = useState(false);
  const [isToggling, setIsToggling] = useState(false);
  const [isFlagging, setIsFlagging] = useState(false);
  const [isEditingProfile, setIsEditingProfile] = useState(false);
  const [formData, setFormData] = useState<ReactivateData>({
    _id: rental._id,
    customerName: rental.customerName,
    phoneNumber: rental.phoneNumber,
    callingNumber: rental.callingNumber || "",
    address: rental.address,
    guarantorName: rental.guarantorName,
    guarantorPhoneNumber: rental.guarantorPhoneNumber,
    powerBankNumber: rental.powerBankNumber || "",
    expectedReturnTime: rental.expectedReturnTime,
    startTime: rental.startTime,
    durationHours: 24,
    staffAssigned: rental.staffAssigned || null,
    customerPicture: rental.customerPicture,
    signature: rental.signature,
  });
  const [showHistory, setShowHistory] = useState(false);
  const [paidExpiredDays, setPaidExpiredDays] = useState<number>(
    rental.paidExpiredDays || 0,
  );
  const [isPayingDays, setIsPayingDays] = useState(false);
  const [daysToSubtract, setDaysToSubtract] = useState("1");
  const [payingStaff, setPayingStaff] = useState("");
  const [payDaysCode, setPayDaysCode] = useState("");
  const [payDaysSubmitting, setPayDaysSubmitting] = useState(false);
  const [payDaysError, setPayDaysError] = useState("");

  // Preview states for newly selected files
  const [customerPicPreview, setCustomerPicPreview] = useState<string | null>(
    null,
  );
  const sigPadRef = useRef<SignatureCanvas | null>(null);

  // Cross-record fallback for picture and signature matching customer phone
  const bestCustomerPicture = useMemo(() => {
    if (rental.customerPicture && rental.customerPicture.startsWith("http")) {
      return rental.customerPicture;
    }
    const match = allRentals.find(
      (r) =>
        (r.phoneNumber || "").toString().trim() === (rental.phoneNumber || "").toString().trim() &&
        r.customerPicture &&
        r.customerPicture.startsWith("http"),
    );
    return match?.customerPicture || rental.customerPicture || "";
  }, [rental, allRentals]);

  const bestSignature = useMemo(() => {
    if (rental.signature && rental.signature.startsWith("http")) {
      return rental.signature;
    }
    const match = allRentals.find(
      (r) =>
        (r.phoneNumber || "").toString().trim() === (rental.phoneNumber || "").toString().trim() &&
        r.signature &&
        r.signature.startsWith("http"),
    );
    return match?.signature || rental.signature || "";
  }, [rental, allRentals]);

  // An empty power bank number is valid (e.g. a PENDING customer who hasn't
  // been assigned one yet, or an admin editing profile details only). Only
  // flag it as invalid when a value is actually entered and out of range
  // (valid ranges: 1-200 Standard, 250-300 for 30,000mAh).
  const hasPowerBankValue =
    (formData.powerBankNumber || "").toString().trim() !== "";
  const isPowerBankInvalid =
    hasPowerBankValue && !isValidPB(formData.powerBankNumber);
  const is30kSelected = is30000mAhPB(formData.powerBankNumber);
  const isWeekendRestricted = isWeekendRestrictedWAT();
  const isWeekend24hBlocked =
    isWeekendRestricted && isStandard24hPB(formData.powerBankNumber);
  // In the "Assign Power Bank" flow a value is mandatory.
  const isPowerBankRequiredInvalid = !hasPowerBankValue || isPowerBankInvalid;

  const isStaffInvalid =
    !formData.staffAssigned || formData.staffAssigned.trim() === "";

  const normalizedFormPB = parsePowerBankNumber(formData.powerBankNumber);
  const isNumberTaken = allRentals.some((r) => {
    if (r._id === rental._id) return false;
    if (r.status !== "ACTIVE" && r.status !== "EXPIRED") return false;
    const otherPB = parsePowerBankNumber(r.powerBankNumber);
    if (normalizedFormPB !== null && otherPB !== null) {
      return otherPB === normalizedFormPB;
    }
    return (
      (r.powerBankNumber || "").toString().trim() !== "" &&
      (r.powerBankNumber || "").toString().trim() ===
        (formData.powerBankNumber || "").toString().trim()
    );
  });

  const handleToggle = async (data?: { reason: string; amount: number }) => {
    if (!onToggleIssue) return;
    setIsToggling(true);
    try {
      await onToggleIssue(data || { reason: "", amount: 0 });
      setIsFlagging(false);
      onSuccess?.();
    } catch (error) {
      console.error("Toggle failed", error);
    } finally {
      setIsToggling(false);
    }
  };

  const getDuration = () => {
    if (rental.status === "PENDING") return "N/A (Pending)";

    const start = new Date(rental.startTime).getTime();
    const end = new Date(rental.expectedReturnTime || new Date()).getTime();

    if (isNaN(start) || isNaN(end)) return "N/A";

    const diffInMs = end - start;
    const diffInHours = Math.round(diffInMs / (1000 * 60 * 60));
    return formatHoursDuration(diffInHours);
  };

  const overdueBreakdown = getOverdueBreakdown(
    {
      ...rental,
      paidExpiredDays,
    },
    { allowActivePastDue: type === "expired" },
  );

  const durationText = getDuration();
  const isValidUrl = (url: string | undefined) => url && url.startsWith("http");

  const isAssignDisabled =
    rental.status === "ACTIVE" || rental.status === "EXPIRED";

  const formatDateTime = (dateVal: string | Date | undefined) => {
    if (!dateVal) return "N/A";

    const d = new Date(dateVal);

    if (isNaN(d.getTime())) return "N/A";

    return `${d.toLocaleDateString()} ${d.toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
    })}`;
  };

  return (
    <div
      className="fixed inset-0 z-[999] flex items-center justify-center bg-black/80 p-4"
      onClick={onClose}
    >
      <div
        className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-slate-700 bg-slate-900 p-6 text-white shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-xl font-bold">
            {isEditing
              ? "Assign & Edit Details"
              : isEditingProfile
                ? "Edit Profile & Images"
                : type === "pending"
                  ? "Pending Registration"
                  : `${rental.customerName}`}
          </h2>
          <span
            className={`rounded px-2 py-1 text-[10px] font-bold uppercase ${
              rental.status === "PENDING"
                ? "bg-amber-500"
                : rental.status === "RETURNED"
                  ? "bg-blue-600"
                  : "bg-emerald-600"
            }`}
          >
            {rental.status}
          </span>
        </div>

        {/* --- WRAPPER START: Overlay is contained here --- */}
        <div className="relative">
          <FlaggedOverlay isVisible={!!rental.hasIssue} />

          {isEditing ? (
            <div className="space-y-4">
              {[
                { label: "Phone Number", key: "phoneNumber" },
                { label: "Address", key: "address" },
                { label: "Guarantor Name", key: "guarantorName" },
                { label: "Guarantor Phone", key: "guarantorPhoneNumber" },
              ].map((field) => (
                <div key={field.key} className="space-y-1">
                  <label className="ml-1 text-[10px] font-bold uppercase tracking-wider text-emerald-500">
                    {field.label}
                  </label>
                  <input
                    type="text"
                    className="w-full rounded-lg border border-slate-700 bg-slate-800 p-2.5 text-white focus:border-emerald-500 focus:outline-none"
                    value={String(
                      formData[field.key as keyof ReactivateData] || "",
                    )}
                    onChange={(e) =>
                      setFormData((prev) => ({
                        ...prev,
                        [field.key]: e.target.value,
                      }))
                    }
                  />
                </div>
              ))}

              <div className="space-y-1">
                <label className="ml-1 text-[10px] font-bold uppercase tracking-wider text-emerald-500">
                  Power Bank Number
                </label>
                {isWeekendRestricted && (
                  <p className="mb-1.5 rounded-md border border-amber-500/40 bg-amber-500/15 px-2.5 py-2 text-[11px] font-bold text-amber-300">
                    Weekend Rule (Sat–Sun): 24-hour power banks (1–200) are disabled. Only 30,000mAh (250–300 • 48 Hours — ₦1,000) can be assigned.
                  </p>
                )}
                <input
                  type="number"
                  min={isWeekendRestricted ? 250 : 1}
                  max={300}
                  placeholder={
                    isWeekendRestricted
                      ? "250–300 (30,000mAh • 48 Hours only)"
                      : "1–200 (24h) or 250–300 (30,000mAh • 48h)"
                  }
                  className={`w-full rounded-lg border p-2.5 text-white focus:outline-none ${
                    isPowerBankInvalid || isWeekend24hBlocked
                      ? "border-red-500 bg-slate-800"
                      : "border-slate-700 bg-slate-800"
                  }`}
                  value={formData.powerBankNumber}
                  onChange={(e) => {
                    const val = e.target.value;
                    const nextIs30k = is30000mAhPB(val);
                    setFormData((prev) => ({
                      ...prev,
                      powerBankNumber: val,
                      durationHours: nextIs30k ? 48 : 24,
                    }));
                  }}
                />
                {is30kSelected && (
                  <p className="ml-1 rounded-md border border-amber-500/30 bg-amber-500/10 px-2.5 py-1.5 text-[11px] font-bold text-amber-300">
                    ⚡ 30,000mAh Category (250–300) • Permanently set to 48 Hours (₦1,000)
                  </p>
                )}
                {isWeekend24hBlocked && (
                  <p className="ml-1 text-[11px] font-bold text-red-400">
                    24-hour power banks (1–200) cannot be assigned on Saturday and Sunday. Please assign a 30,000mAh unit (250–300).
                  </p>
                )}
                {isPowerBankInvalid && (
                  <p className="ml-1 text-[10px] font-bold text-red-500">
                    Number must be between 1–200 or 250–300
                  </p>
                )}
                {isNumberTaken && (
                  <p className="ml-1 text-[10px] font-bold text-red-500">
                    This Power Bank is already assigned to an active rental!
                  </p>
                )}
              </div>

              {/* Duration Selector */}
              <div className="space-y-2">
                <label className="ml-1 text-[10px] font-bold uppercase tracking-wider text-emerald-500">
                  Rental Duration
                </label>
                {isWeekend24hBlocked ? (
                  <div className="rounded-lg border border-red-500/40 bg-red-950/40 px-4 py-3 text-center text-sm font-bold text-red-300">
                    24-Hour Power Bank Disabled on Saturday & Sunday
                  </div>
                ) : is30kSelected || isWeekendRestricted ? (
                  <div className="rounded-lg border border-amber-500/40 bg-amber-600/20 px-4 py-3 text-center font-bold text-amber-300">
                    48 Hours (2 Days) — ₦1,000
                  </div>
                ) : (
                  <div className="rounded-lg border border-emerald-500/40 bg-emerald-600/20 px-4 py-3 text-center font-bold text-emerald-300">
                    24 Hours — ₦500
                  </div>
                )}
              </div>

              <div className="space-y-1">
                <label className="ml-1 text-[10px] font-bold uppercase tracking-wider text-emerald-500">
                  Assigned By (Staff)
                </label>
                <select
                  value={formData.staffAssigned || ""}
                  onChange={(e) =>
                    setFormData((prev) => ({
                      ...prev,
                      staffAssigned:
                        e.target.value === "" ? null : e.target.value,
                    }))
                  }
                  className={`w-full rounded-lg border p-2.5 text-white ${
                    !formData.staffAssigned
                      ? "border-red-500 bg-slate-800"
                      : "border-slate-700 bg-slate-800"
                  }`}
                >
                  <option value="">Select Staff Member</option>
                  <option value="Royal">Royal</option>
                  <option value="Royal Woman">Royal Woman</option>
                  <option value="Tope">Tope</option>
                </select>
              </div>

              <div className="flex gap-2 pt-4">
                <button
                  onClick={async () => {
                    if (isStaffInvalid) {
                      alert("Please select a staff member!");
                      return;
                    }
                    if (isPowerBankRequiredInvalid) {
                      alert("Power Bank number must be between 1–200 or 250–300.");
                      return;
                    }
                    if (isWeekend24hBlocked) {
                      alert(
                        "24-hour power banks (1–200) cannot be assigned on Saturday and Sunday. Only 30,000mAh (250–300, 48 Hours) is available.",
                      );
                      return;
                    }
                    if (isNumberTaken) {

                      alert(
                        "This Power Bank is already assigned to an active rental!",
                      );
                      return;
                    }

                    try {
                      const effectiveHours = is30000mAhPB(
                        formData.powerBankNumber,
                      )
                        ? 48
                        : 24;
                      const now = new Date();
                      const computedEnd = new Date(
                        now.getTime() + effectiveHours * 60 * 60 * 1000,
                      );

                      await onReactivate?.({
                        ...formData,
                        _id: rental._id,
                        durationHours: effectiveHours,
                        startTime: now.toISOString(),
                        expectedReturnTime: computedEnd.toISOString(),
                        staffAssigned: formData.staffAssigned,
                      });
                      setIsEditing(false);
                      onSuccess?.();
                    } catch (err: unknown) {
                      const message =
                        (err as { response?: { data?: { message?: string } } })
                          ?.response?.data?.message ||
                        (err instanceof Error ? err.message : undefined) ||
                        "Failed to update.";
                      alert(message);
                    }
                  }}
                  className="flex-1 rounded-lg bg-emerald-600 py-2.5 font-bold hover:bg-emerald-500 disabled:cursor-not-allowed disabled:opacity-50"
                  disabled={
                    isStaffInvalid ||
                    isPowerBankRequiredInvalid ||
                    isWeekend24hBlocked ||
                    isNumberTaken
                  }

                >
                  Save & Update
                </button>
                <button
                  onClick={() => setIsEditing(false)}
                  className="flex-1 rounded-lg bg-slate-700 py-2.5 hover:bg-slate-600"
                >
                  Cancel
                </button>
              </div>
            </div>
          ) : isEditingProfile ? (
            <div className="space-y-4">
              {/* Image Updaters Section */}
              <div className="grid grid-cols-2 gap-4 pb-2">
                {/* Customer Picture Update */}
                <div className="space-y-2">
                  <label className="ml-1 text-[10px] font-bold uppercase tracking-wider text-emerald-500">
                    Customer Picture
                  </label>
                  <div className="relative flex h-32 items-center justify-center overflow-hidden rounded-lg border border-slate-700 bg-slate-800">
                    {customerPicPreview ? (
                      <img
                        src={customerPicPreview}
                        className="size-full object-contain"
                        alt="Customer Preview"
                      />
                    ) : (
                      <CustomerAvatar
                        src={
                          typeof formData.customerPicture === "string"
                            ? formData.customerPicture
                            : undefined
                        }
                        fallbackPicture={bestCustomerPicture}
                        name={rental.customerName}
                        sizeClassName="size-full text-3xl font-black rounded-lg"
                      />
                    )}
                  </div>
                  <input
                    type="file"
                    accept="image/*"
                    className="w-full text-xs text-slate-400 file:mr-2 file:rounded file:border-0 file:bg-slate-800 file:px-2 file:py-1 file:text-xs file:font-semibold file:text-emerald-400 hover:file:bg-slate-700"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) {
                        setFormData((prev) => ({
                          ...prev,
                          customerPicture: file,
                        }));
                        setCustomerPicPreview(URL.createObjectURL(file));
                      }
                    }}
                  />
                </div>

                {/* Signature Update */}
                <div className="space-y-2">
                  <label className="ml-1 text-[10px] font-bold uppercase tracking-wider text-emerald-500">
                    Signature
                  </label>
                  <div className="relative overflow-hidden rounded-lg border border-slate-700 bg-white p-2">
                    <SignatureCanvas
                      ref={sigPadRef}
                      canvasProps={{
                        className: "w-full h-28 border border-slate-300 rounded",
                      }}
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => sigPadRef.current?.clear()}
                    className="text-xs text-red-400 hover:text-red-300"
                  >
                    Clear Signature
                  </button>
                </div>
              </div>

              {/* Text Fields */}
              {[
                { label: "Customer Name", key: "customerName" },
                { label: "Phone Number", key: "phoneNumber" },
                { label: "Calling Number", key: "callingNumber" },
                { label: "Power Bank Number", key: "powerBankNumber" },
                { label: "Address", key: "address" },
                { label: "Guarantor Name", key: "guarantorName" },
                { label: "Guarantor Phone", key: "guarantorPhoneNumber" },
              ].map((field) => (
                <div key={field.key} className="space-y-1">
                  <label className="ml-1 text-[10px] font-bold uppercase tracking-wider text-emerald-500">
                    {field.label}
                  </label>
                  <input
                    className="w-full rounded-lg border border-slate-700 bg-slate-800 p-2.5 text-white"
                    value={String(
                      formData[field.key as keyof ReactivateData] || "",
                    )}
                    onChange={(e) =>
                      setFormData((prev) => ({
                        ...prev,
                        [field.key]: e.target.value,
                      }))
                    }
                  />
                </div>
              ))}

              <div className="flex gap-2 pt-4">
                <button
                  onClick={async () => {
                    if (isPowerBankInvalid) {
                      alert("Power Bank number must be between 1–200 or 250–300.");
                      return;
                    }
                    try {
                      // Build FormData to send files and text fields
                      const submitData = new FormData();

                      // Convert the drawn signature (if any) into a PNG File
                      if (sigPadRef.current && !sigPadRef.current.isEmpty()) {
                        const trimmedCanvas = trimCanvas(
                          sigPadRef.current.getCanvas(),
                        );
                        const signatureBlob = await (
                          await fetch(trimmedCanvas.toDataURL())
                        ).blob();
                        submitData.append(
                          "signature",
                          new File([signatureBlob], "sig.png", {
                            type: "image/png",
                          }),
                        );
                      }

                      // Append text fields
                      if (formData.customerName)
                        submitData.append("customerName", formData.customerName);
                      if (formData.phoneNumber)
                        submitData.append("phoneNumber", formData.phoneNumber);
                      if (formData.callingNumber)
                        submitData.append("callingNumber", formData.callingNumber);
                      if (formData.powerBankNumber)
                        submitData.append("powerBankNumber", formData.powerBankNumber);
                      if (formData.address)
                        submitData.append("address", formData.address);
                      if (formData.guarantorName)
                        submitData.append("guarantorName", formData.guarantorName);
                      if (formData.guarantorPhoneNumber)
                        submitData.append(
                          "guarantorPhoneNumber",
                          formData.guarantorPhoneNumber,
                        );

                      // Append customer picture only if newly selected (File object)
                      if (formData.customerPicture instanceof File) {
                        submitData.append("customerPicture", formData.customerPicture);
                      }

                      await onUpdate?.(submitData);
                      setIsEditingProfile(false);
                      onSuccess?.();
                    } catch (err: unknown) {
                      let message = "Update failed.";
                      if (typeof err === "object" && err !== null) {
                        const e = err as {
                          response?: { data?: { message?: string } };
                          message?: string;
                        };
                        message =
                          e.response?.data?.message || e.message || message;
                      }
                      alert(message);
                    }
                  }}
                  disabled={isPowerBankInvalid}
                  className="flex-1 rounded-lg bg-emerald-600 py-2.5 font-bold disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Save Changes
                </button>
                <button
                  onClick={() => setIsEditingProfile(false)}
                  className="flex-1 rounded-lg bg-slate-700 py-2.5"
                >
                  Cancel
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="flex h-32 items-center justify-center overflow-hidden rounded-lg bg-slate-800">
                  <CustomerAvatar
                    src={rental.customerPicture}
                    fallbackPicture={bestCustomerPicture}
                    name={rental.customerName}
                    sizeClassName="size-full text-3xl font-black rounded-lg"
                  />
                </div>
                <div className="flex h-32 items-center justify-center overflow-hidden rounded-lg border border-slate-700 bg-white">
                  <img
                    src={
                      isValidUrl(bestSignature)
                        ? bestSignature
                        : FALLBACK_SRC
                    }
                    className="size-full object-contain"
                    alt="Signature"
                    onError={(e) => {
                      (e.currentTarget as HTMLImageElement).src = FALLBACK_SRC;
                    }}
                  />
                </div>
              </div>

              <div className="border-t border-slate-700 pt-4">
                <h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-400">
                  Personal Info
                </h3>
              </div>

              <div className="grid grid-cols-2 gap-4 rounded-lg bg-slate-950 p-4 text-sm">
                <p className="flex flex-wrap items-center gap-1.5">
                  <strong>Power Bank:</strong>{" "}
                  <span>{rental.powerBankNumber || "Pending"}</span>
                  {is30000mAhPB(rental.powerBankNumber) && (
                    <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-bold text-amber-300">
                      30,000mAh
                    </span>
                  )}
                </p>
                <p>
                  <strong>WhatsApp:</strong>{" "}
                  <a
                    href={getWhatsAppLink(rental.phoneNumber)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-emerald-400 hover:underline"
                  >
                    {rental.phoneNumber}
                  </a>
                </p>
                <p className="col-span-2">
                  <strong>Calling Number:</strong>{" "}
                  {rental.callingNumber &&
                  rental.callingNumber.trim() !== "" ? (
                    <a
                      href={`tel:${rental.callingNumber}`}
                      className="text-emerald-400 hover:underline"
                    >
                      {rental.callingNumber}
                    </a>
                  ) : (
                    <span className="italic text-slate-500">Not provided</span>
                  )}
                </p>
                <p>
                  <strong>Address:</strong> {rental.address}
                </p>
              </div>
              <div className="border-t border-slate-700 pt-4">
                <h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-400">
                  Duration Info
                </h3>
              </div>
              <div className="grid grid-cols-2 gap-4 rounded-lg bg-slate-950 p-4 text-sm">
                <strong className="mt-1">
                  {rental.status === "RETURNED"
                    ? "Received by:"
                    : "Assigned by:"}{" "}
                  <span className="text-emerald-500">
                    {rental.status === "RETURNED"
                      ? rental.returnedBy || "Unknown"
                      : rental.staffAssigned || "Not yet assigned"}
                  </span>
                </strong>
                <p>
                  <strong>Duration:</strong> {durationText}
                </p>
                {rental.status !== "PENDING" && (
                  <p className="col-span-2">
                    <strong>Rental Amount (Paid Upfront):</strong>{" "}
                    <span className="font-bold text-emerald-400">
                      {formatNaira(resolveRentalAmount(rental))}
                    </span>
                  </p>
                )}
                {rental.status === "RETURNED" ? (
                  <>
                    <p className="col-span-2">
                      <strong>Returned At:</strong>{" "}
                      {formatDateTime(
                        rental.actualReturnTime || rental.expectedReturnTime,
                      )}
                    </p>
                    {(rental.expireFee || 0) > 0 && (
                      <p className="col-span-2">
                        <strong>Late Expire Fee:</strong>{" "}
                        <span className="font-bold text-red-400">
                          {formatNaira(rental.expireFee || 0)}
                        </span>
                      </p>
                    )}
                  </>
                ) : rental.status !== "PENDING" ? (
                  <>
                    <p className="col-span-2">
                      <strong>Start:</strong> {formatDateTime(rental.startTime)}
                    </p>
                    <p className="col-span-2">
                      <strong>Due:</strong>{" "}
                      {formatDateTime(rental.expectedReturnTime)}
                    </p>
                    {overdueBreakdown && (
                      <div className="col-span-2 space-y-1.5 rounded-lg border border-red-900/50 bg-red-950/30 p-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <p className="font-bold text-red-400">
                            <strong>
                              {overdueBreakdown.paidDays > 0
                                ? "Remaining Overdue:"
                                : "Overdue Time:"}
                            </strong>{" "}
                            {overdueBreakdown.remainingText}
                          </p>
                          <span className="rounded-md bg-red-500/20 px-2 py-0.5 text-xs font-extrabold text-red-300">
                            Penalty Due: {formatNaira(overdueBreakdown.remainingPenalty)}
                          </span>
                        </div>
                        {overdueBreakdown.paidDays > 0 && (
                          <p className="text-xs text-slate-300">
                            Total Expired: {overdueBreakdown.totalText} (
                            {formatNaira(overdueBreakdown.totalPenalty)}) • Paid:{" "}
                            <span className="font-bold text-emerald-400">
                              {overdueBreakdown.paidDays} day
                              {overdueBreakdown.paidDays > 1 ? "s" : ""} (-
                              {formatNaira(overdueBreakdown.paidPenaltyAmount)})
                            </span>
                          </p>
                        )}
                      </div>
                    )}
                  </>
                ) : null}
              </div>
              <div className="border-t border-slate-700 pt-4">
                <h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-400">
                  Guarantor Info
                </h3>
                <div className="grid grid-cols-2 gap-4 rounded-lg bg-slate-950 p-4 text-sm">
                  <p>
                    <strong>Name:</strong> {rental.guarantorName}
                  </p>
                  <p>
                    <strong>Phone:</strong> {rental.guarantorPhoneNumber}
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>

        {!isEditing && !isEditingProfile && (
          <div className="mt-6 flex flex-col gap-3">
            {(rental.status === "ACTIVE" || 
              rental.status === "PENDING" ||
              rental.status === "RETURNED" || 
              rental.status === "EXPIRED") && (
              <button
                onClick={() => setIsEditingProfile(true)}
                className="flex-1 rounded-lg bg-blue-600 py-2 font-bold text-white hover:bg-blue-500"
              >
                Edit Profile
              </button>
            )}

            {overdueBreakdown && (
              <div className="w-full">
                {isPayingDays ? (
                  <div className="space-y-3 rounded-xl border border-amber-500/40 bg-slate-800/80 p-4">
                    <div className="flex items-center justify-between">
                      <h4 className="text-xs font-bold uppercase tracking-wider text-amber-300">
                        Subtract Paid Expired Days
                      </h4>
                      <span className="text-xs text-slate-400">
                        Max left: {overdueBreakdown.maxAddableDays}d
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="mb-1 block text-[10px] font-bold uppercase text-slate-400">
                          Days Paid
                        </label>
                        <input
                          type="number"
                          min={1}
                          max={Math.max(1, overdueBreakdown.maxAddableDays)}
                          value={daysToSubtract}
                          onChange={(e) => {
                            setDaysToSubtract(e.target.value);
                            setPayDaysError("");
                          }}
                          className="w-full rounded-lg border border-slate-600 bg-slate-900 p-2 text-sm text-white focus:border-amber-400 focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-[10px] font-bold uppercase text-slate-400">
                          Staff (Optional)
                        </label>
                        <select
                          value={payingStaff}
                          onChange={(e) => setPayingStaff(e.target.value)}
                          className="w-full rounded-lg border border-slate-600 bg-slate-900 p-2 text-sm text-white focus:border-amber-400 focus:outline-none"
                        >
                          <option value="">Select staff</option>
                          <option value="Royal">Royal</option>
                          <option value="Royal Woman">Royal Woman</option>
                          <option value="Tope">Tope</option>
                        </select>
                      </div>
                    </div>

                    <div className="space-y-1">
                      <label className="flex items-center gap-1 text-[10px] font-bold uppercase text-slate-400">
                        <Lock className="size-3 text-amber-400" />
                        Security Confirmation Code
                      </label>
                      <input
                        type="password"
                        inputMode="numeric"
                        autoComplete="off"
                        placeholder="Enter confirmation code"
                        value={payDaysCode}
                        onChange={(e) => {
                          setPayDaysCode(e.target.value);
                          setPayDaysError("");
                        }}
                        className="w-full rounded-lg border border-slate-600 bg-slate-900 p-2 text-sm text-white placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
                      />
                    </div>

                    <p className="text-xs text-slate-300">
                      Penalty deduction:{" "}
                      <span className="font-bold text-emerald-400">
                        {formatNaira(
                          Math.max(0, Number(daysToSubtract) || 0) *
                            overdueBreakdown.dailyPenaltyRate,
                        )}
                      </span>{" "}
                      ({formatNaira(overdueBreakdown.dailyPenaltyRate)}/day)
                    </p>

                    {payDaysError && (
                      <p className="text-xs font-medium text-red-400">
                        {payDaysError}
                      </p>
                    )}

                    <div className="flex gap-2">
                      <button
                        type="button"
                        disabled={
                          payDaysSubmitting ||
                          overdueBreakdown.maxAddableDays === 0 ||
                          !payDaysCode.trim()
                        }
                        onClick={async () => {
                          const parsed = Number(daysToSubtract);
                          if (!Number.isInteger(parsed) || parsed < 1) {
                            setPayDaysError("Enter a whole number of at least 1 day.");
                            return;
                          }
                          if (!payDaysCode.trim()) {
                            setPayDaysError("Please enter the security confirmation code.");
                            return;
                          }
                          setPayDaysSubmitting(true);
                          setPayDaysError("");
                          try {
                            const { data } = await API.patch(
                              `/rentals/${rental._id}/pay-expired-days`,
                              {
                                daysPaid: parsed,
                                staffName: payingStaff,
                                confirmationCode: payDaysCode.trim(),
                              },
                            );
                            setPaidExpiredDays(data.paidExpiredDays || 0);
                            setIsPayingDays(false);
                            setDaysToSubtract("1");
                            setPayingStaff("");
                            setPayDaysCode("");
                            onSuccess?.();
                          } catch (err: unknown) {
                            const msg =
                              (
                                err as {
                                  response?: { data?: { message?: string } };
                                }
                              )?.response?.data?.message ||
                              "Failed to subtract paid days.";
                            setPayDaysError(msg);
                          } finally {
                            setPayDaysSubmitting(false);
                          }
                        }}
                        className="flex-1 rounded-lg bg-amber-600 py-2 text-sm font-bold text-white hover:bg-amber-500 disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        {payDaysSubmitting ? "Saving..." : "Confirm Subtraction"}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setIsPayingDays(false);
                          setPayDaysCode("");
                          setPayDaysError("");
                        }}
                        className="rounded-lg bg-slate-700 px-4 py-2 text-sm text-slate-200 hover:bg-slate-600"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    disabled={overdueBreakdown.maxAddableDays === 0}
                    onClick={() => setIsPayingDays(true)}
                    className="w-full rounded-lg border border-amber-500/40 bg-amber-500/15 py-2.5 font-bold text-amber-300 transition hover:bg-amber-500/25 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {overdueBreakdown.maxAddableDays === 0
                      ? "All Expired Days Marked Paid"
                      : "Subtract Paid Expired Days"}
                  </button>
                )}
              </div>
            )}

            {rental.status !== "EXPIRED" && (
              <button
                onClick={() => setShowHistory(true)}
                className="w-full rounded-lg bg-slate-800 py-2 font-bold text-slate-300 transition hover:bg-slate-700"
              >
                View Customer History
              </button>
            )}
            {onToggleIssue && (
              <div className="w-full">
                {isFlagging ? (
                  <FlagReasonSelector
                    isLoading={isToggling}
                    onConfirm={(data) => handleToggle(data)}
                    onCancel={() => setIsFlagging(false)}
                  />
                ) : (
                  <>
                    {rental.hasIssue && rental.flagReason && (
                      <div className="mb-3 rounded-lg border border-red-900/50 bg-red-950/30 p-3 text-sm text-red-400">
                        <div className="flex items-start justify-between">
                          <div>
                            <p className="text-[10px] font-bold uppercase tracking-wider">
                              Flagged Reason:
                            </p>
                            <p>{rental.flagReason}</p>
                          </div>
                          <div className="text-right">
                            <p className="text-[10px] font-bold uppercase tracking-wider">
                              Amount:
                            </p>
                            <p className="font-bold text-red-300">
                              ₦{rental.flaggedAmount?.toLocaleString()}
                            </p>
                          </div>
                        </div>
                      </div>
                    )}

                    <button
                      onClick={() =>
                        rental.hasIssue
                          ? handleToggle({ reason: "", amount: 0 })
                          : setIsFlagging(true)
                      }
                      disabled={isToggling}
                      className={`w-full rounded-lg py-3 font-bold transition-all ${
                        rental.hasIssue
                          ? "bg-emerald-600 text-white hover:bg-emerald-500"
                          : "bg-red-900/50 text-red-400 hover:bg-red-900"
                      }`}
                    >
                      {rental.hasIssue
                        ? "Resolve Issue"
                        : "Pend Customer (Flag)"}
                    </button>
                  </>
                )}
              </div>
            )}

            <div className="flex gap-3">
              <button
                onClick={onClose}
                className="flex-1 rounded-lg bg-slate-700 py-2"
              >
                Close
              </button>
              <button
                onClick={() => {
                  const now = new Date();
                  const hours = isWeekendRestrictedWAT(now) ? 48 : 24;
                  const newEndTime = new Date(
                    now.getTime() + hours * 60 * 60 * 1000,
                  );

                  setFormData((prev) => ({
                    ...prev,
                    _id: rental._id,
                    powerBankNumber: "",
                    durationHours: hours,
                    startTime: now.toISOString(),
                    expectedReturnTime: newEndTime.toISOString(),
                  }));
                  setIsEditing(true);
                }}
                disabled={isAssignDisabled || rental.hasIssue}
                className={`flex-1 rounded-lg py-2 font-bold text-white transition-opacity ${
                  isAssignDisabled || rental.hasIssue
                    ? "cursor-not-allowed bg-slate-800 text-slate-500 opacity-60"
                    : "bg-emerald-600 hover:bg-emerald-500"
                }`}
              >
                Assign Power Bank
              </button>
            </div>
          </div>
        )}
      </div>

      {showHistory && (
        <CustomerHistoryModal
          customerName={rental.customerName}
          allRentals={allRentals}
          onClose={() => setShowHistory(false)}
        />
      )}
    </div>
  );
};

export default RentalDetailsModal;