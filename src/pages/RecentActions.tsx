import React, { useEffect, useState } from "react";
import API from "../utils/api";
import toast, { Toaster } from "react-hot-toast";
import {
  RotateCcw,
  RefreshCw,
  CheckCircle2,
  Clock,
  AlertTriangle,
  Lock,
} from "lucide-react";

type ActionType =
  | "RENTAL_CREATED"
  | "POWER_BANK_ASSIGNED"
  | "RENTAL_RETURNED"
  | "ISSUE_FLAGGED"
  | "ISSUE_RESOLVED"
  | "EXPIRED_DAYS_PAID"
  | "PROFILE_UPDATED"
  | "RENTAL_DELETED";

interface ActionLogItem {
  _id: string;
  date: string;
  actionType: ActionType;
  rentalId: string;
  customerName: string;
  phoneNumber?: string;
  powerBankNumber?: string;
  staffName?: string;
  description: string;
  reversed: boolean;
  reversedAt?: string | null;
  createdAt: string;
}

const ACTION_BADGE_MAP: Record<
  ActionType,
  { label: string; badgeClass: string }
> = {
  RENTAL_CREATED: {
    label: "New Registration",
    badgeClass: "bg-sky-500/20 text-sky-300 border-sky-500/30",
  },
  POWER_BANK_ASSIGNED: {
    label: "Power Bank Assigned",
    badgeClass: "bg-emerald-500/20 text-emerald-300 border-emerald-500/30",
  },
  RENTAL_RETURNED: {
    label: "Marked Returned",
    badgeClass: "bg-blue-500/20 text-blue-300 border-blue-500/30",
  },
  ISSUE_FLAGGED: {
    label: "Flagged Issue",
    badgeClass: "bg-red-500/20 text-red-300 border-red-500/30",
  },
  ISSUE_RESOLVED: {
    label: "Resolved Issue",
    badgeClass: "bg-teal-500/20 text-teal-300 border-teal-500/30",
  },
  EXPIRED_DAYS_PAID: {
    label: "Paid Expired Days",
    badgeClass: "bg-amber-500/20 text-amber-300 border-amber-500/30",
  },
  PROFILE_UPDATED: {
    label: "Profile Updated",
    badgeClass: "bg-purple-500/20 text-purple-300 border-purple-500/30",
  },
  RENTAL_DELETED: {
    label: "Deleted Record",
    badgeClass: "bg-rose-500/20 text-rose-300 border-rose-500/30",
  },
};

const RecentActions: React.FC = () => {
  const [date, setDate] = useState<string>("");
  const [actions, setActions] = useState<ActionLogItem[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [actionToReverse, setActionToReverse] = useState<ActionLogItem | null>(
    null,
  );
  const [confirmationCode, setConfirmationCode] = useState<string>("");
  const [reverseError, setReverseError] = useState<string>("");
  const [reversingId, setReversingId] = useState<string | null>(null);

  const fetchRecentActions = async () => {
    setLoading(true);
    try {
      const { data } = await API.get("/rentals/recent-actions");
      setDate(data.date || "");
      setActions(Array.isArray(data.actions) ? data.actions : []);
    } catch (err) {
      console.error("Failed to fetch recent actions:", err);
      toast.error("Failed to load recent actions");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRecentActions();
  }, []);

  const openReverseModal = (item: ActionLogItem) => {
    setActionToReverse(item);
    setConfirmationCode("");
    setReverseError("");
  };

  const closeReverseModal = () => {
    if (reversingId) return;
    setActionToReverse(null);
    setConfirmationCode("");
    setReverseError("");
  };

  const handleConfirmReverse = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!actionToReverse) return;

    const trimmedCode = confirmationCode.trim();
    if (!trimmedCode) {
      setReverseError("Please enter the security confirmation code.");
      return;
    }

    const target = actionToReverse;
    setReversingId(target._id);
    setReverseError("");

    try {
      await API.post(`/rentals/recent-actions/${target._id}/reverse`, {
        confirmationCode: trimmedCode,
      });
      toast.success("Action reversed to its initial state");
      setActionToReverse(null);
      setConfirmationCode("");
      await fetchRecentActions();
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data
          ?.message || "Failed to reverse action";
      setReverseError(msg);
      toast.error(msg);
    } finally {
      setReversingId(null);
    }
  };

  const formatTime = (iso: string) => {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return "";
    return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  };

  return (
    <div className="min-h-screen rounded-2xl bg-slate-950 p-6 text-white">
      <Toaster position="top-right" />

      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-black text-white">
            <RotateCcw className="text-emerald-400" />
            Recent Action
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Actions taken today{date ? ` (${date})` : ""} — reverse any mistake
            back to its initial state.
          </p>
        </div>

        <button
          type="button"
          onClick={fetchRecentActions}
          disabled={loading}
          className="flex items-center gap-2 rounded-xl border border-slate-800 bg-slate-900 px-4 py-2 text-sm font-semibold text-slate-200 transition hover:border-emerald-500 hover:text-white disabled:opacity-50"
        >
          <RefreshCw className={`size-4 ${loading ? "animate-spin" : ""}`} />
          Refresh
        </button>
      </div>

      {loading && actions.length === 0 ? (
        <div className="flex items-center gap-2 py-12 text-slate-400">
          <RefreshCw className="size-4 animate-spin" />
          Loading today's actions...
        </div>
      ) : actions.length === 0 ? (
        <div className="flex h-60 flex-col items-center justify-center rounded-2xl border border-dashed border-slate-800 text-slate-500">
          <Clock className="mb-2 size-8 opacity-60" />
          <p className="font-medium">No actions recorded yet for today.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {actions.map((item) => {
            const meta = ACTION_BADGE_MAP[item.actionType] || {
              label: item.actionType,
              badgeClass: "bg-slate-800 text-slate-300 border-slate-700",
            };

            return (
              <div
                key={item._id}
                className={`flex flex-col gap-4 rounded-2xl border p-5 transition-all sm:flex-row sm:items-center sm:justify-between ${
                  item.reversed
                    ? "border-slate-800/70 bg-slate-900/40 opacity-65"
                    : "border-slate-800 bg-slate-900 hover:border-slate-700"
                }`}
              >
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wide ${meta.badgeClass}`}
                    >
                      {meta.label}
                    </span>
                    <span className="text-xs text-slate-400">
                      {formatTime(item.createdAt)}
                    </span>
                    {item.staffName && (
                      <span className="rounded bg-slate-800 px-2 py-0.5 text-xs font-medium text-slate-300">
                        Staff: {item.staffName}
                      </span>
                    )}
                    {item.reversed && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-bold text-emerald-400">
                        <CheckCircle2 className="size-3" />
                        Reversed
                      </span>
                    )}
                  </div>

                  <p className="text-base font-bold text-white">
                    {item.customerName}
                    {item.powerBankNumber ? (
                      <span className="ml-2 text-xs font-semibold text-slate-400">
                        (PB #{item.powerBankNumber})
                      </span>
                    ) : null}
                  </p>

                  <p className="text-sm text-slate-300">{item.description}</p>

                  {item.reversed && item.reversedAt && (
                    <p className="text-xs text-slate-500">
                      Reversed at {formatTime(item.reversedAt)}
                    </p>
                  )}
                </div>

                <div className="shrink-0">
                  {item.reversed ? (
                    <span className="inline-block rounded-xl border border-slate-800 bg-slate-950 px-4 py-2 text-xs font-bold text-slate-500">
                      Already Reversed
                    </span>
                  ) : (
                    <button
                      type="button"
                      disabled={reversingId === item._id}
                      onClick={() => openReverseModal(item)}
                      className="flex items-center gap-2 rounded-xl bg-amber-600/20 px-4 py-2.5 text-xs font-bold text-amber-300 transition hover:bg-amber-600 hover:text-white disabled:opacity-50"
                    >
                      <RotateCcw className="size-4" />
                      {reversingId === item._id
                        ? "Reversing..."
                        : "Reverse Action"}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Confirmation Modal */}
      {actionToReverse && (
        <div
          onClick={closeReverseModal}
          className="fixed inset-0 z-[1000] flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
        >
          <form
            onSubmit={handleConfirmReverse}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl border border-slate-700 bg-slate-900 p-6 shadow-2xl"
          >
            <div className="flex items-center gap-2 text-amber-400">
              <AlertTriangle className="size-5" />
              <h3 className="text-lg font-bold text-white">
                Confirm Reverse Action
              </h3>
            </div>

            <p className="mt-3 text-sm text-slate-300">
              Reverse{" "}
              <span className="font-bold text-white">
                {ACTION_BADGE_MAP[actionToReverse.actionType]?.label}
              </span>{" "}
              for{" "}
              <span className="font-bold text-emerald-400">
                {actionToReverse.customerName}
              </span>
              ?
            </p>
            <p className="mt-2 rounded-lg bg-slate-950 p-3 text-xs text-slate-400">
              {actionToReverse.description}
            </p>

            <div className="mt-4 space-y-1.5">
              <label
                htmlFor="reverse-confirmation-code"
                className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-300"
              >
                <Lock className="size-3.5 text-amber-400" />
                Security Confirmation Code
              </label>
              <input
                id="reverse-confirmation-code"
                type="password"
                inputMode="numeric"
                autoFocus
                autoComplete="off"
                placeholder="Enter confirmation code"
                value={confirmationCode}
                onChange={(e) => {
                  setConfirmationCode(e.target.value);
                  if (reverseError) setReverseError("");
                }}
                className={`w-full rounded-xl border bg-slate-950 p-3 text-sm text-white placeholder:text-slate-500 focus:outline-none ${
                  reverseError
                    ? "border-red-500 focus:border-red-400"
                    : "border-slate-700 focus:border-amber-500"
                }`}
              />
              {reverseError && (
                <p className="text-xs font-semibold text-red-400">
                  {reverseError}
                </p>
              )}
            </div>

            <div className="mt-6 flex gap-3">
              <button
                type="button"
                disabled={!!reversingId}
                onClick={closeReverseModal}
                className="flex-1 rounded-lg bg-slate-700 py-2.5 text-sm font-semibold text-white hover:bg-slate-600 disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={!!reversingId || !confirmationCode.trim()}
                className="flex-1 rounded-lg bg-amber-600 py-2.5 text-sm font-bold text-white hover:bg-amber-500 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {reversingId ? "Reversing..." : "Yes, Reverse"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

export default RecentActions;
