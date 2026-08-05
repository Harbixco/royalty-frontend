import React from "react";

interface Props {
  isOpen: boolean;
  title: string;
  message?: string; // Made optional
  onConfirm: () => void;
  onCancel: () => void;
  children?: React.ReactNode; // Added this
}

export const ConfirmationModal: React.FC<Props> = ({
  isOpen,
  title,
  message,
  onConfirm,
  onCancel,
  children, // Added this
}) => {
  if (!isOpen) return null;
  return (
    <div className="fixed inset-0 z-[1000] flex items-center justify-center bg-black/70 p-4">
      <div className="w-full max-w-sm rounded-2xl border border-slate-700 bg-slate-900 p-6 shadow-xl">
        <h3 className="mb-2 text-lg font-bold text-white">{title}</h3>

        {/* Render message if provided, otherwise render children (the dropdown) */}
        {message && <p className="mb-6 text-sm text-slate-400">{message}</p>}
        {children}

        <div className="mt-6 flex gap-3">
          <button
            onClick={onCancel}
            className="flex-1 rounded-lg bg-slate-700 py-2 text-white hover:bg-slate-600"
          >
            Cancel
          </button>
          <button
            onClick={onConfirm}
            className="flex-1 rounded-lg bg-emerald-600 py-2 font-bold text-white hover:bg-emerald-500"
          >
            Confirm
          </button>
        </div>
      </div>
    </div>
  );
};
