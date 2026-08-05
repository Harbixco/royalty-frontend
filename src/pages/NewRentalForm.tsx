import React, { useRef, useState, ChangeEvent, FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import SignatureCanvas from "react-signature-canvas";
import API from "../utils/api";
import { FormDataState } from "../types/rental";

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

const NewRentalForm: React.FC = () => {
  const sigPad = useRef<SignatureCanvas | null>(null);
  const navigate = useNavigate();

  const [formData, setFormData] = useState<FormDataState>({
    customerName: "",
    address: "",
    phoneNumber: "",
    callingNumber: "",
    guarantorName: "",
    guarantorPhoneNumber: "",
    powerBankNumber: "",
    durationHours: 24,
  });

  const [customerImage, setCustomerImage] = useState<File | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string>("");

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>): void => {
    if (e.target.files && e.target.files[0])
      setCustomerImage(e.target.files[0]);
  };

  const handleSubmit = async (e: FormEvent<HTMLFormElement>): Promise<void> => {
    e.preventDefault();
    setError("");
    setLoading(true);

    if (!sigPad.current || sigPad.current.isEmpty() || !customerImage) {
      setError("Please include both a signature and a photo.");
      setLoading(false);
      return;
    }

    try {
      const rawCanvas = sigPad.current.getCanvas();
      const trimmedCanvas = trimCanvas(rawCanvas);
      const signatureFile = new File(
        [await (await fetch(trimmedCanvas.toDataURL())).blob()],
        "sig.png",
        { type: "image/png" },
      );

      const submissionData = new FormData();
      submissionData.append("customerName", formData.customerName);
      submissionData.append("address", formData.address);
      submissionData.append("phoneNumber", formData.phoneNumber);
      submissionData.append("callingNumber", formData.callingNumber || "");
      submissionData.append("powerBankNumber", formData.powerBankNumber || "");
      submissionData.append("guarantorName", formData.guarantorName);
      submissionData.append(
        "guarantorPhoneNumber",
        formData.guarantorPhoneNumber,
      );
      submissionData.append("customerPicture", customerImage);
      submissionData.append("signature", signatureFile);

      // DYNAMIC CALCULATION: Using formData.durationHours from state
      const returnTime = new Date();
      returnTime.setHours(
        returnTime.getHours() + Number(formData.durationHours),
      );

      submissionData.append("expectedReturnTime", returnTime.toISOString());
      submissionData.append("durationHours", formData.durationHours.toString());

      await API.post("/rentals", submissionData);
      navigate("/active");
    } catch (err: unknown) {
      const responseErr = err as {
        response?: { data?: { message?: string } };
      };
      const errorMessage =
        responseErr.response?.data?.message ||
        (err instanceof Error ? err.message : "Failed to register customer.");
      setError(errorMessage);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl rounded-2xl border border-slate-100 bg-white p-8 shadow-sm">
      {error && (
        <div className="mb-4 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-600">
          {error}
        </div>
      )}

      <h2 className="mb-6 text-2xl font-bold text-slate-900">
        Register Client
      </h2>
      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Name and Phone */}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <input
            required
            placeholder="Full Name"
            value={formData.customerName}
            onChange={(e) =>
              setFormData({ ...formData, customerName: e.target.value })
            }
            className="w-full rounded-lg border p-3"
          />

          {/* WhatsApp Input (Compulsory) */}
          <input
            required
            placeholder="WhatsApp Number"
            value={formData.phoneNumber}
            onChange={(e) =>
              setFormData({ ...formData, phoneNumber: e.target.value })
            }
            className="w-full rounded-lg border p-3"
          />
        </div>

        {/* Calling Number Input (Alternative/Optional) */}
        <input
          placeholder="Alternative Calling Number (Optional)"
          value={formData.callingNumber}
          onChange={(e) =>
            setFormData({ ...formData, callingNumber: e.target.value })
          }
          className="w-full rounded-lg border p-3"
        />
        <input
          required
          placeholder="Address"
          value={formData.address}
          onChange={(e) =>
            setFormData({ ...formData, address: e.target.value })
          }
          className="w-full rounded-lg border p-3"
        />

        {/* Guarantor Info */}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <input
            required
            placeholder="Guarantor Name"
            value={formData.guarantorName}
            onChange={(e) =>
              setFormData({ ...formData, guarantorName: e.target.value })
            }
            className="w-full rounded-lg border p-3"
          />
          <input
            required
            placeholder="Guarantor Phone"
            value={formData.guarantorPhoneNumber}
            onChange={(e) =>
              setFormData({ ...formData, guarantorPhoneNumber: e.target.value })
            }
            className="w-full rounded-lg border p-3"
          />
        </div>

        {/* Duration and Photo side-by-side */}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-bold uppercase text-slate-500">
              Customer Photo
            </label>
            <input
              type="file"
              required
              accept="image/*"
              onChange={handleFileChange}
              className="w-full rounded-lg border p-2 text-sm"
            />
          </div>
        </div>

        {/* Note */}
        <div className="mt-4 border-t border-slate-200 pt-4">
          <p className="text-center text-[10px] font-bold uppercase tracking-widest text-red-600">
            Policy Reminder
          </p>
          <p className="mt-1 text-center text-[11px] text-red-500">
            Note: Users are responsible for lost power bank and applicable
            overdue fees for late returns.
          </p>
        </div>
        {/* Signature */}
        <div className="rounded-lg border bg-slate-50 p-2">
          <SignatureCanvas
            ref={sigPad}
            canvasProps={{ className: "w-full h-40" }}
          />
        </div>

        <button
          type="button"
          onClick={() => sigPad.current?.clear()}
          className="mt-2 text-xs text-red-500 hover:underline"
        >
          Clear Signature
        </button>

        <button
          type="submit"
          disabled={loading}
          className="w-full rounded-lg bg-emerald-500 p-3 font-bold text-white"
        >
          {loading ? "Processing..." : "Complete Registration"}
        </button>
      </form>
    </div>
  );
};

export default NewRentalForm;
