import React, { useState } from "react";

interface Props {
  // Updated signature to pass both reason and amount
  onConfirm: (data: { reason: string; amount: number }) => void;
  onCancel: () => void;
  isLoading: boolean;
}

const flagReasons = [
  "Damaged Power Bank",
  "Late Return (Overdue)",
  "Lost Item",
  "Refusal to Pay",
  "Always complaining",
  "Misbehave",
  "Suspension for a while",
];

const FlagReasonSelector: React.FC<Props> = ({
  onConfirm,
  onCancel,
  isLoading,
}) => {
  const [reason, setReason] = useState("");
  const [amount, setAmount] = useState<string>(""); // Use string to handle empty input easily

  const isFormValid = reason !== "" && amount !== "" && parseFloat(amount) > 0;

  return (
    <div className="flex flex-col gap-3">
      {/* Reason Selection */}
      <select
        className="w-full rounded-lg border border-slate-600 bg-slate-800 p-3 text-white focus:border-red-500 focus:outline-none"
        value={reason}
        onChange={(e) => setReason(e.target.value)}
      >
        <option value="">Select reason for flagging...</option>
        {flagReasons.map((r) => (
          <option key={r} value={r}>
            {r}
          </option>
        ))}
      </select>

      {/* Amount Input */}
      <div className="relative">
        <span className="absolute left-3 top-3 text-slate-400">₦</span>
        <input
          type="number"
          placeholder="Enter amount to pay..."
          className="w-full rounded-lg border border-slate-600 bg-slate-800 p-3 pl-8 text-white focus:border-red-500 focus:outline-none"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
        />
      </div>

      {/* Buttons */}
      <div className="flex gap-2">
        <button
          onClick={() => onConfirm({ reason, amount: parseFloat(amount) })}
          disabled={!isFormValid || isLoading}
          className="flex-1 rounded-lg bg-red-600 py-2 font-bold hover:bg-red-500 disabled:opacity-50"
        >
          {isLoading ? "Processing..." : "Confirm Flag"}
        </button>
        <button
          onClick={onCancel}
          className="flex-1 rounded-lg bg-slate-700 py-2 hover:bg-slate-600"
        >
          Cancel
        </button>
      </div>
    </div>
  );
};

export default FlagReasonSelector;
