import React, { useEffect, useMemo, useRef, useState } from "react";
import API from "../utils/api";
import { Rental } from "../types/rental";
import RentalDetailsModal from "./RentalDetailsModal";
import CustomerAvatar from "../components/CustomerAvatar";
import toast, { Toaster } from "react-hot-toast";
import { matchesRentalSearch } from "../utils/searchHelpers";
import { formatNaira } from "../utils/powerBankHelpers";
import {
  Calendar,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Search,
  RefreshCw,
  Wallet,
  ArrowDownLeft,
  ArrowUpRight,
  Clock,
  Receipt,
} from "lucide-react";

type TransactionType = "COLLECTED" | "RETURNED" | "EXPIRED_DAYS_PAID";

interface DailyTransaction {
  id: string;
  type: TransactionType;
  timestamp: string;
  rentalId: string;
  customerName: string;
  customerPicture?: string;
  phoneNumber?: string;
  powerBankNumber?: string;
  is30000mAh?: boolean;
  durationHours?: number;
  staffName?: string;
  amount: number;
  expireFee?: number;
  description?: string;
  status?: string;
  rental?: Rental | null;
}

interface DailySummary {
  totalRentalFees: number;
  totalExpireFees: number;
  totalRevenue: number;
  collectedCount: number;
  returnedCount: number;
  paidExpiredDaysCount: number;
}

const getWatTodayStr = (): string => {
  return new Date(Date.now() + 60 * 60 * 1000).toISOString().split("T")[0];
};

const shiftDateStr = (dateStr: string, deltaDays: number): string => {
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
  return dt.toISOString().split("T")[0];
};

const formatDisplayDate = (dateStr: string): string => {
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
};

const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

const WEEKDAYS = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];

const TYPE_META: Record<
  TransactionType,
  { label: string; pillClass: string }
> = {
  COLLECTED: {
    label: "Rented",
    pillClass: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
  },
  RETURNED: {
    label: "Returned",
    pillClass: "bg-blue-500/15 text-blue-300 border-blue-500/30",
  },
  EXPIRED_DAYS_PAID: {
    label: "Paid Expired Days",
    pillClass: "bg-amber-500/15 text-amber-300 border-amber-500/30",
  },
};

const HistoryLedger: React.FC = () => {
  const todayStr = getWatTodayStr();
  const yesterdayStr = shiftDateStr(todayStr, -1);

  const [selectedDate, setSelectedDate] = useState<string>(todayStr);
  const [calendarOpen, setCalendarOpen] = useState<boolean>(false);
  const [viewYear, setViewYear] = useState<number>(() =>
    Number(todayStr.split("-")[0]),
  );
  const [viewMonth, setViewMonth] = useState<number>(
    () => Number(todayStr.split("-")[1]) - 1,
  );

  const [summary, setSummary] = useState<DailySummary>({
    totalRentalFees: 0,
    totalExpireFees: 0,
    totalRevenue: 0,
    collectedCount: 0,
    returnedCount: 0,
    paidExpiredDaysCount: 0,
  });
  const [transactions, setTransactions] = useState<DailyTransaction[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [typeFilter, setTypeFilter] = useState<"ALL" | TransactionType>("ALL");
  const [selectedRental, setSelectedRental] = useState<Rental | null>(null);
  const [allRentals, setAllRentals] = useState<Rental[]>([]);

  const calendarRef = useRef<HTMLDivElement | null>(null);

  const fetchTransactions = async (dateToFetch: string) => {
    setLoading(true);
    try {
      const { data } = await API.get("/rentals/transactions", {
        params: { date: dateToFetch },
      });
      setSummary(
        data.summary || {
          totalRentalFees: 0,
          totalExpireFees: 0,
          totalRevenue: 0,
          collectedCount: 0,
          returnedCount: 0,
          paidExpiredDaysCount: 0,
        },
      );
      setTransactions(Array.isArray(data.transactions) ? data.transactions : []);
    } catch (err) {
      console.error("Failed to fetch daily transactions:", err);
      toast.error("Failed to load history for selected date");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTransactions(selectedDate);
  }, [selectedDate]);

  useEffect(() => {
    const handleOutsideClick = (e: MouseEvent) => {
      if (
        calendarRef.current &&
        !calendarRef.current.contains(e.target as Node)
      ) {
        setCalendarOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, []);

  const openRentalModal = async (rental: Rental | null | undefined) => {
    if (!rental) return;
    setSelectedRental(rental);
    if (allRentals.length === 0) {
      try {
        const { data } = await API.get("/rentals/all");
        if (Array.isArray(data)) setAllRentals(data);
      } catch {
        // Non-blocking: modal still opens with the selected rental
      }
    }
  };

  const selectDateAndSyncCalendar = (nextDate: string) => {
    if (nextDate > todayStr) return;
    setSelectedDate(nextDate);
    const [y, m] = nextDate.split("-").map(Number);
    setViewYear(y);
    setViewMonth(m - 1);
    setCalendarOpen(false);
  };

  const calendarCells = useMemo(() => {
    const firstDay = new Date(Date.UTC(viewYear, viewMonth, 1)).getUTCDay();
    const daysInMonth = new Date(
      Date.UTC(viewYear, viewMonth + 1, 0),
    ).getUTCDate();

    const cells: Array<{ day: number | null; dateStr: string }> = [];
    for (let i = 0; i < firstDay; i++) {
      cells.push({ day: null, dateStr: "" });
    }
    for (let day = 1; day <= daysInMonth; day++) {
      const mm = String(viewMonth + 1).padStart(2, "0");
      const dd = String(day).padStart(2, "0");
      cells.push({ day, dateStr: `${viewYear}-${mm}-${dd}` });
    }
    return cells;
  }, [viewYear, viewMonth]);

  const changeMonth = (delta: number) => {
    const dt = new Date(Date.UTC(viewYear, viewMonth + delta, 1));
    setViewYear(dt.getUTCFullYear());
    setViewMonth(dt.getUTCMonth());
  };

  const filteredTransactions = useMemo(() => {
    return transactions.filter((tx) => {
      if (typeFilter !== "ALL" && tx.type !== typeFilter) return false;
      if (!searchQuery.trim()) return true;

      const syntheticRental = {
        _id: tx.rentalId,
        customerName: tx.customerName,
        phoneNumber: tx.phoneNumber || "",
        powerBankNumber: tx.powerBankNumber || "",
      } as Rental;

      return matchesRentalSearch(syntheticRental, searchQuery, {
        includePhone: true,
      });
    });
  }, [transactions, typeFilter, searchQuery]);

  const formatTime = (iso: string) => {
    const dt = new Date(iso);
    if (Number.isNaN(dt.getTime())) return "—";
    return dt.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  };

  const dateTag =
    selectedDate === todayStr
      ? "Today"
      : selectedDate === yesterdayStr
        ? "Yesterday"
        : null;

  return (
    <div className="min-h-screen space-y-6 rounded-2xl bg-slate-950 p-6 text-white">
      <Toaster position="top-right" />

      {/* Top Header & Dropdown Calendar Controls */}
      <div className="flex flex-col gap-4 border-b border-slate-800 pb-6 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="flex items-center gap-2.5 text-2xl font-black tracking-tight text-white">
            <Receipt className="text-emerald-400" />
            Transaction History
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Daily rental collections, returns, and overdue penalty settlements.
          </p>
        </div>

        {/* Date Navigation + Dropdown Calendar */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() =>
              selectDateAndSyncCalendar(shiftDateStr(selectedDate, -1))
            }
            className="rounded-xl border border-slate-800 bg-slate-900 p-2.5 text-slate-300 transition hover:border-slate-700 hover:text-white"
            title="Previous Day"
          >
            <ChevronLeft className="size-4" />
          </button>

          <div className="relative" ref={calendarRef}>
            <button
              type="button"
              onClick={() => setCalendarOpen((o) => !o)}
              className="flex items-center gap-2.5 rounded-xl border border-slate-700 bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:border-emerald-500"
            >
              <Calendar className="size-4 text-emerald-400" />
              <span>{formatDisplayDate(selectedDate)}</span>
              {dateTag && (
                <span className="rounded-full bg-emerald-500/20 px-2 py-0.5 text-[10px] font-bold uppercase text-emerald-300">
                  {dateTag}
                </span>
              )}
              <ChevronDown
                className={`size-4 text-slate-400 transition-transform ${
                  calendarOpen ? "rotate-180" : ""
                }`}
              />
            </button>

            {calendarOpen && (
              <div className="absolute right-0 z-50 mt-2 w-80 rounded-2xl border border-slate-700 bg-slate-900 p-4 shadow-2xl">
                {/* Month Switcher */}
                <div className="mb-3 flex items-center justify-between">
                  <button
                    type="button"
                    onClick={() => changeMonth(-1)}
                    className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-800 hover:text-white"
                  >
                    <ChevronLeft className="size-4" />
                  </button>
                  <span className="text-sm font-bold text-white">
                    {MONTH_NAMES[viewMonth]} {viewYear}
                  </span>
                  <button
                    type="button"
                    onClick={() => changeMonth(1)}
                    className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-800 hover:text-white"
                  >
                    <ChevronRight className="size-4" />
                  </button>
                </div>

                {/* Weekday Headers */}
                <div className="mb-1 grid grid-cols-7 text-center text-[11px] font-bold uppercase text-slate-500">
                  {WEEKDAYS.map((w) => (
                    <div key={w} className="py-1">
                      {w}
                    </div>
                  ))}
                </div>

                {/* Calendar Days */}
                <div className="grid grid-cols-7 gap-1 text-center text-xs">
                  {calendarCells.map((cell, idx) => {
                    if (!cell.day) {
                      return <div key={`empty-${idx}`} className="py-1.5" />;
                    }
                    const isSelected = cell.dateStr === selectedDate;
                    const isToday = cell.dateStr === todayStr;
                    const isFuture = cell.dateStr > todayStr;

                    return (
                      <button
                        key={cell.dateStr}
                        type="button"
                        disabled={isFuture}
                        onClick={() => selectDateAndSyncCalendar(cell.dateStr)}
                        className={`rounded-lg py-1.5 font-semibold transition ${
                          isSelected
                            ? "bg-emerald-500 text-white shadow"
                            : isFuture
                              ? "cursor-not-allowed text-slate-700"
                              : isToday
                                ? "border border-emerald-500/60 text-emerald-300 hover:bg-slate-800"
                                : "text-slate-300 hover:bg-slate-800 hover:text-white"
                        }`}
                      >
                        {cell.day}
                      </button>
                    );
                  })}
                </div>

                {/* Quick Presets */}
                <div className="mt-3 flex items-center justify-between gap-2 border-t border-slate-800 pt-3 text-xs">
                  <button
                    type="button"
                    onClick={() => selectDateAndSyncCalendar(todayStr)}
                    className="flex-1 rounded-lg bg-slate-800 py-1.5 font-semibold text-emerald-300 transition hover:bg-slate-700"
                  >
                    Today
                  </button>
                  <button
                    type="button"
                    onClick={() => selectDateAndSyncCalendar(yesterdayStr)}
                    className="flex-1 rounded-lg bg-slate-800 py-1.5 font-semibold text-slate-300 transition hover:bg-slate-700"
                  >
                    Yesterday
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      selectDateAndSyncCalendar(shiftDateStr(todayStr, -7))
                    }
                    className="flex-1 rounded-lg bg-slate-800 py-1.5 font-semibold text-slate-300 transition hover:bg-slate-700"
                  >
                    7d Ago
                  </button>
                </div>
              </div>
            )}
          </div>

          <button
            type="button"
            disabled={selectedDate >= todayStr}
            onClick={() =>
              selectDateAndSyncCalendar(shiftDateStr(selectedDate, 1))
            }
            className="rounded-xl border border-slate-800 bg-slate-900 p-2.5 text-slate-300 transition hover:border-slate-700 hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
            title="Next Day"
          >
            <ChevronRight className="size-4" />
          </button>

          {selectedDate !== todayStr && (
            <button
              type="button"
              onClick={() => selectDateAndSyncCalendar(todayStr)}
              className="rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-3 py-2.5 text-xs font-bold text-emerald-300 transition hover:bg-emerald-500/25"
            >
              Today
            </button>
          )}

          <button
            type="button"
            onClick={() => fetchTransactions(selectedDate)}
            disabled={loading}
            className="rounded-xl border border-slate-800 bg-slate-900 p-2.5 text-slate-300 transition hover:border-emerald-500 hover:text-white disabled:opacity-50"
            title="Refresh"
          >
            <RefreshCw className={`size-4 ${loading ? "animate-spin" : ""}`} />
          </button>
        </div>
      </div>

      {/* Summary KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-2xl border border-emerald-500/30 bg-gradient-to-br from-emerald-950/60 to-slate-900 p-5">
          <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-emerald-300">
            <span>Total Day Revenue</span>
            <Wallet className="size-4" />
          </div>
          <p className="mt-2 text-2xl font-black text-white">
            {formatNaira(summary.totalRevenue)}
          </p>
          <p className="mt-1 text-xs text-slate-400">
            Rental fees + expire fees
          </p>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-slate-900 p-5">
          <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-slate-400">
            <span>Rental Fees</span>
            <ArrowUpRight className="size-4 text-emerald-400" />
          </div>
          <p className="mt-2 text-2xl font-black text-emerald-400">
            {formatNaira(summary.totalRentalFees)}
          </p>
          <p className="mt-1 text-xs text-slate-400">
            {summary.collectedCount} power bank
            {summary.collectedCount === 1 ? "" : "s"} rented
          </p>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-slate-900 p-5">
          <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-slate-400">
            <span>Expire Fees Collected</span>
            <Clock className="size-4 text-amber-400" />
          </div>
          <p className="mt-2 text-2xl font-black text-amber-400">
            {formatNaira(summary.totalExpireFees)}
          </p>
          <p className="mt-1 text-xs text-slate-400">
            Returns + {summary.paidExpiredDaysCount} paid-day settlement
            {summary.paidExpiredDaysCount === 1 ? "" : "s"}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-slate-900 p-5">
          <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-slate-400">
            <span>Daily Activity</span>
            <ArrowDownLeft className="size-4 text-blue-400" />
          </div>
          <p className="mt-2 text-2xl font-black text-white">
            {transactions.length}
          </p>
          <p className="mt-1 text-xs text-slate-400">
            {summary.collectedCount} rented • {summary.returnedCount} returned
          </p>
        </div>
      </div>

      {/* Filter Pills + Search */}
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div className="flex flex-wrap gap-2">
          {(
            [
              { key: "ALL", label: `All (${transactions.length})` },
              { key: "COLLECTED", label: `Rented (${summary.collectedCount})` },
              { key: "RETURNED", label: `Returned (${summary.returnedCount})` },
              {
                key: "EXPIRED_DAYS_PAID",
                label: `Paid Days (${summary.paidExpiredDaysCount})`,
              },
            ] as const
          ).map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setTypeFilter(tab.key)}
              className={`rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                typeFilter === tab.key
                  ? "bg-emerald-600 text-white shadow"
                  : "border border-slate-800 bg-slate-900 text-slate-400 hover:text-white"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative w-full md:w-80">
          <Search className="absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-slate-500" />
          <input
            type="text"
            placeholder="Search name, phone, or exact PB #..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full rounded-xl border border-slate-800 bg-slate-900 py-2.5 pl-10 pr-4 text-sm text-white placeholder:text-slate-500 focus:border-emerald-500 focus:outline-none"
          />
        </div>
      </div>

      {/* Transactions Table */}
      {loading ? (
        <div className="flex items-center gap-2 py-16 text-slate-400">
          <RefreshCw className="size-4 animate-spin" />
          Loading transactions for {formatDisplayDate(selectedDate)}...
        </div>
      ) : filteredTransactions.length === 0 ? (
        <div className="flex h-56 flex-col items-center justify-center rounded-2xl border border-dashed border-slate-800 bg-slate-900/40 text-center text-slate-500">
          <Receipt className="mb-2 size-8 opacity-50" />
          <p className="font-semibold text-slate-400">
            No transactions found for {formatDisplayDate(selectedDate)}
          </p>
          <p className="mt-1 text-xs">
            Use the calendar above to check another day or clear your filters.
          </p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-slate-800 bg-slate-900">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-800 bg-slate-950/60 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  <th className="px-4 py-3.5">Time</th>
                  <th className="px-4 py-3.5">Customer</th>
                  <th className="px-4 py-3.5">Power Bank</th>
                  <th className="px-4 py-3.5">Transaction</th>
                  <th className="px-4 py-3.5">Staff</th>
                  <th className="px-4 py-3.5 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80">
                {filteredTransactions.map((tx) => {
                  const meta = TYPE_META[tx.type];
                  return (
                    <tr
                      key={tx.id}
                      onClick={() => openRentalModal(tx.rental)}
                      className={`transition hover:bg-slate-800/50 ${
                        tx.rental ? "cursor-pointer" : ""
                      }`}
                    >
                      <td className="whitespace-nowrap px-4 py-3.5 font-mono text-xs text-slate-400">
                        {formatTime(tx.timestamp)}
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="flex items-center gap-3">
                          <CustomerAvatar
                            src={tx.customerPicture}
                            name={tx.customerName}
                            sizeClassName="size-9"
                          />
                          <div>
                            <p className="font-bold text-white">
                              {tx.customerName}
                            </p>
                            {tx.phoneNumber && (
                              <p className="text-xs text-slate-400">
                                {tx.phoneNumber}
                              </p>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="rounded-md bg-slate-800 px-2 py-0.5 font-mono text-xs font-bold text-slate-200">
                            PB #{tx.powerBankNumber || "N/A"}
                          </span>
                          {tx.is30000mAh && (
                            <span className="rounded-full bg-amber-500/20 px-2 py-0.5 text-[10px] font-bold text-amber-300">
                              30,000mAh •{" "}
                              {tx.durationHours === 72 ? "72h" : "48h"}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="space-y-1">
                          <span
                            className={`inline-block rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${meta.pillClass}`}
                          >
                            {meta.label}
                          </span>
                          {tx.description && (
                            <p className="max-w-xs truncate text-[11px] text-slate-400">
                              {tx.description}
                            </p>
                          )}
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-xs font-medium text-slate-300">
                        {tx.staffName || "—"}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-right font-bold">
                        {tx.type === "COLLECTED" ? (
                          <span className="text-emerald-400">
                            +{formatNaira(tx.amount)}
                          </span>
                        ) : tx.amount > 0 ? (
                          <span className="text-amber-400">
                            +{formatNaira(tx.amount)}
                          </span>
                        ) : (
                          <span className="text-xs font-medium text-slate-500">
                            ₦0 (On Time)
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {selectedRental && (
        <RentalDetailsModal
          key={`${selectedRental._id}-${selectedRental.paidExpiredDays || 0}`}
          rental={selectedRental}
          allRentals={allRentals}
          onClose={() => setSelectedRental(null)}
          onSuccess={() => fetchTransactions(selectedDate)}
          type="history"
        />
      )}
    </div>
  );
};

export default HistoryLedger;
