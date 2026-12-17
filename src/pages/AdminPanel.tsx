import React, { useEffect, useState, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import {
  ShieldCheck,
  DollarSign,
  BatteryCharging,
  Users,
  UserX,
  LogOut,
  ArrowLeft,
  Lock,
  Unlock,
  Check,
  X,
  Plus,
  Trash2,
  Menu,
  MessageSquare,
} from "lucide-react";
import { SystemSettings, PenaltyTier } from "../types/rental";
import { formatNaira } from "../utils/powerBankHelpers";

const BASE_URL =
  import.meta.env.VITE_API_URL ||
  "https://royalty-backend-me2q.onrender.com/api";

type TabId =
  | "revenue"
  | "powerbanks"
  | "pricing"
  | "staff"
  | "customers"
  | "sms";

interface StaffMember {
  _id: string;
  name: string;
  isSuspended: boolean;
}

interface DeleteRequestItem {
  _id: string;
  rentalId: string;
  customerName: string;
  phoneNumber: string;
  powerBankNumber: number | null;
  requestedBy: string;
  reason?: string;
  createdAt: string;
}

const AdminPanel: React.FC = () => {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState<TabId>("revenue");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [toast, setToast] = useState<{ type: "ok" | "err"; text: string } | null>(
    null,
  );

  const showToast = (type: "ok" | "err", text: string) => {
    setToast({ type, text });
    setTimeout(() => setToast(null), 3500);
  };

  const adminApi = useCallback(() => {
    const token = localStorage.getItem("adminPanelToken");
    return axios.create({
      baseURL: `${BASE_URL}/admin`,
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
  }, []);

  const handleAuthError = useCallback(
    (err: any) => {
      if (err?.response?.status === 401 || err?.response?.status === 403) {
        localStorage.removeItem("adminPanelToken");
        navigate("/admin/login");
        return true;
      }
      return false;
    },
    [navigate],
  );

  // Settings (Pricing + Power Bank Locks)
  const [settings, setSettings] = useState<SystemSettings>({
    lockAllPowerBanks: false,
    lockNormalPowerBanks: false,
    lockLargePowerBanks: false,
    lockedPowerBanks: [],
    normalPrice24h: 500,
    largePrice48h: 1500,
    penaltyTier1: 200,
    penaltyTier2: 300,
    penaltyTier3: 400,
    penaltyTier4: 500,
    normalPenaltyTiers: [
      { startHour: 1, endHour: 8, amount: 200 },
      { startHour: 8, endHour: 14, amount: 300 },
      { startHour: 14, endHour: 19, amount: 400 },
      { startHour: 19, endHour: 24, amount: 500 },
    ],
    largePenaltyTiers: [
      { startHour: 1, endHour: 8, amount: 200 },
      { startHour: 8, endHour: 14, amount: 300 },
      { startHour: 14, endHour: 19, amount: 400 },
      { startHour: 19, endHour: 24, amount: 500 },
    ],
  });
  const [pbInput, setPbInput] = useState("");
  const [lockReason, setLockReason] = useState("Damaged / Faulty");
  const [lockReasonsMap, setLockReasonsMap] = useState<Record<string, string>>(
    {},
  );
  const [savingSettings, setSavingSettings] = useState(false);

  // Revenue
  const todayStr = new Date().toISOString().slice(0, 10);
  const monthStr = new Date().toISOString().slice(0, 7);
  const [revDate, setRevDate] = useState(todayStr);
  const [revMonth, setRevMonth] = useState(monthStr);
  const [revenueData, setRevenueData] = useState<any>(null);
  const [inventoryModal, setInventoryModal] = useState<
    "available" | "rented" | "overdue" | "locked" | null
  >(null);
  const [overdueDropdownOpen, setOverdueDropdownOpen] = useState(false);
  const [unlockConfirmPb, setUnlockConfirmPb] = useState<number | null>(null);

  // Staff
  const [staffList, setStaffList] = useState<StaffMember[]>([]);
  const [newStaffName, setNewStaffName] = useState("");

  // Customers & Delete Requests
  const [customerSearch, setCustomerSearch] = useState("");
  const [customers, setCustomers] = useState<any[]>([]);
  const [deleteRequests, setDeleteRequests] = useState<DeleteRequestItem[]>([]);

  const [smsLogs, setSmsLogs] = useState<any[]>([]);

  useEffect(() => {
    const token = localStorage.getItem("adminPanelToken");
    if (!token) {
      navigate("/admin/login");
    }
  }, [navigate]);

  const loadSettings = useCallback(async () => {
    try {
      const res = await adminApi().get("/settings");
      if (res.data) {
        setSettings(res.data);
        if (res.data.lockedPowerBankReasons) {
          setLockReasonsMap(res.data.lockedPowerBankReasons);
        }
      }
    } catch (err) {
      handleAuthError(err);
    }
  }, [adminApi, handleAuthError]);

  const loadRevenue = useCallback(async () => {
    try {
      const res = await adminApi().get(
        `/revenue?date=${revDate}&month=${revMonth}`,
      );
      setRevenueData(res.data);
    } catch (err) {
      handleAuthError(err);
    }
  }, [adminApi, handleAuthError, revDate, revMonth]);

  const loadStaff = useCallback(async () => {
    try {
      const res = await adminApi().get("/staff");
      setStaffList(res.data || []);
    } catch (err) {
      handleAuthError(err);
    }
  }, [adminApi, handleAuthError]);

  const loadCustomersAndDeletes = useCallback(async () => {
    try {
      const [custRes, delRes] = await Promise.all([
        adminApi().get(
          `/customers${customerSearch ? `?q=${encodeURIComponent(customerSearch)}` : ""}`,
        ),
        adminApi().get("/delete-requests"),
      ]);
      setCustomers(custRes.data || []);
      setDeleteRequests(delRes.data || []);
    } catch (err) {
      handleAuthError(err);
    }
  }, [adminApi, customerSearch, handleAuthError]);

  const loadSmsLogs = useCallback(async () => {
    try {
      const res = await adminApi().get("/sms-logs");
      setSmsLogs(res.data || []);
    } catch (err) {
      handleAuthError(err);
    }
  }, [adminApi, handleAuthError]);

  useEffect(() => {
    loadSettings();
  }, [loadSettings]);

  useEffect(() => {
    if (activeTab === "revenue") loadRevenue();
    if (activeTab === "staff") loadStaff();
    if (activeTab === "customers") loadCustomersAndDeletes();
    if (activeTab === "sms") loadSmsLogs();
  }, [
    activeTab,
    loadRevenue,
    loadStaff,
    loadCustomersAndDeletes,
    loadSmsLogs,
  ]);

  useEffect(() => {
    if (activeTab !== "customers") return;
    const timer = setTimeout(() => {
      loadCustomersAndDeletes();
    }, 250);
    return () => clearTimeout(timer);
  }, [customerSearch, activeTab, loadCustomersAndDeletes]);

  const saveSettings = async (patch: Partial<SystemSettings>) => {
    setSavingSettings(true);
    try {
      const res = await adminApi().put("/settings", { ...settings, ...patch });
      setSettings(res.data);
      showToast("ok", "Settings updated.");
    } catch (err: any) {
      if (!handleAuthError(err)) {
        showToast("err", err?.response?.data?.message || "Failed to save.");
      }
    } finally {
      setSavingSettings(false);
    }
  };

  const handleToggleLockPB = (
    pbNum: number,
    reasonsOverride?: Record<string, string>,
  ) => {
    const pbStr = String(pbNum);
    const exists = settings.lockedPowerBanks.includes(pbStr);
    const next = exists
      ? settings.lockedPowerBanks.filter((n) => n !== pbStr)
      : [...settings.lockedPowerBanks, pbStr].sort(
          (a, b) => Number(a) - Number(b),
        );
    const nextReasons = { ...(reasonsOverride || lockReasonsMap) };
    if (exists) {
      delete nextReasons[pbStr];
      setLockReasonsMap(nextReasons);
    }
    saveSettings({
      lockedPowerBanks: next,
      lockedPowerBankReasons: nextReasons,
    });
  };

  const handleAddStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newStaffName.trim()) return;
    try {
      await adminApi().post("/staff", { name: newStaffName.trim() });
      setNewStaffName("");
      loadStaff();
      showToast("ok", "Staff added.");
    } catch (err: any) {
      if (!handleAuthError(err)) {
        showToast("err", err?.response?.data?.message || "Failed to add staff.");
      }
    }
  };

  const handleToggleSuspendStaff = async (s: StaffMember) => {
    try {
      await adminApi().patch(`/staff/${s._id}/suspend`, {
        isSuspended: !s.isSuspended,
      });
      loadStaff();
      showToast(
        "ok",
        `${s.name} ${!s.isSuspended ? "suspended" : "unsuspended"}.`,
      );
    } catch (err: any) {
      if (!handleAuthError(err)) {
        showToast("err", "Failed to update staff.");
      }
    }
  };

  const handleToggleSuspendCustomer = async (
    phoneNumber: string,
    isSuspended: boolean,
  ) => {
    try {
      await adminApi().patch("/customers/suspend", {
        phoneNumber,
        isSuspended: !isSuspended,
        reason: !isSuspended ? "Suspended by Admin" : "",
      });
      loadCustomersAndDeletes();
      showToast(
        "ok",
        `Customer ${!isSuspended ? "suspended" : "unsuspended"}.`,
      );
    } catch (err: any) {
      if (!handleAuthError(err)) {
        showToast("err", "Failed to update customer.");
      }
    }
  };

  const handleDeleteDecision = async (id: string, approve: boolean) => {
    try {
      await adminApi().post(
        `/delete-requests/${id}/${approve ? "approve" : "reject"}`,
      );
      loadCustomersAndDeletes();
      showToast("ok", approve ? "Customer deleted." : "Delete request rejected.");
    } catch (err: any) {
      if (!handleAuthError(err)) {
        showToast("err", "Action failed.");
      }
    }
  };

  const tabs: { id: TabId; label: string; icon: React.ReactNode }[] = [
    { id: "revenue", label: "Revenue", icon: <DollarSign className="h-4 w-4" /> },
    {
      id: "powerbanks",
      label: "Power Banks",
      icon: <BatteryCharging className="h-4 w-4" />,
    },
    { id: "pricing", label: "Pricing", icon: <DollarSign className="h-4 w-4" /> },
    { id: "staff", label: "Staff", icon: <Users className="h-4 w-4" /> },
    {
      id: "customers",
      label: `Customers${deleteRequests.length > 0 ? ` (${deleteRequests.length})` : ""}`,
      icon: <UserX className="h-4 w-4" />,
    },
    {
      id: "sms",
      label: "SMS History",
      icon: <MessageSquare className="h-4 w-4" />,
    },
  ];

  return (
    <div className="min-h-screen bg-slate-950 text-white">
      <header className="border-b border-slate-800 bg-slate-900/90 px-4 py-4 sm:px-8">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-400 ring-1 ring-emerald-500/30">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-lg font-black tracking-tight">
                Royalty Admin Control
              </h1>
              <p className="text-xs text-slate-400">
                Locks, Staff, Pricing, Approvals & Revenue
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => navigate("/active")}
              className="flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-700"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Staff View
            </button>
            <button
              onClick={() => {
                localStorage.removeItem("adminPanelToken");
                navigate("/admin/login");
              }}
              className="flex items-center gap-1.5 rounded-lg bg-red-600/20 px-3 py-2 text-xs font-semibold text-red-400 hover:bg-red-600/30"
            >
              <LogOut className="h-3.5 w-3.5" />
              Lock Admin
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl p-4 sm:p-8">
        {revenueData?.overdueTwoDaysPlus?.length > 0 && (
          <div className="mb-4 rounded-xl border border-red-500/40 bg-red-950/40 text-sm text-red-200">
            <button
              type="button"
              onClick={() => setOverdueDropdownOpen((p) => !p)}
              className="flex w-full items-center justify-between p-4 text-left font-bold text-red-300"
            >
              <span>
                ⚠️ Expired 2+ Days Alert ({revenueData.overdueTwoDaysPlus.length})
              </span>
              <span className="text-xs">
                {overdueDropdownOpen ? "▲ Hide" : "▼ View"}
              </span>
            </button>
            {overdueDropdownOpen && (
              <div className="flex flex-wrap gap-2 border-t border-red-500/20 p-4 pt-3">
                {revenueData.overdueTwoDaysPlus.map((c: any) => (
                  <span
                    key={`${c.powerBankNumber}-${c.customerName}`}
                    className="rounded-lg border border-red-500/30 bg-red-900/40 px-2.5 py-1 text-xs font-semibold text-red-100"
                  >
                    {c.customerName} (#{c.powerBankNumber} • {c.overdueDays}d)
                  </span>
                ))}
              </div>
            )}
          </div>
        )}

        {toast && (
          <div
            className={`mb-4 rounded-xl border px-4 py-3 text-sm font-semibold ${
              toast.type === "ok"
                ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-300"
                : "border-red-500/40 bg-red-500/10 text-red-300"
            }`}
          >
            {toast.text}
          </div>
        )}

        {/* Mobile Hamburger Menu */}
        <div className="mb-4 md:hidden">
          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            className="flex w-full items-center justify-between rounded-xl border border-slate-800 bg-slate-900 px-4 py-3 text-sm font-bold text-white"
          >
            <span className="flex items-center gap-2">
              {tabs.find((t) => t.id === activeTab)?.icon}
              {tabs.find((t) => t.id === activeTab)?.label}
            </span>
            {mobileMenuOpen ? (
              <X className="h-5 w-5 text-slate-400" />
            ) : (
              <Menu className="h-5 w-5 text-slate-400" />
            )}
          </button>

          {mobileMenuOpen && (
            <div className="mt-2 space-y-1 rounded-xl border border-slate-800 bg-slate-900 p-2">
              {tabs.map((t) => (
                <button
                  key={t.id}
                  onClick={() => {
                    setActiveTab(t.id);
                    setMobileMenuOpen(false);
                  }}
                  className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2.5 text-xs font-bold transition ${
                    activeTab === t.id
                      ? "bg-emerald-600 text-white"
                      : "text-slate-300 hover:bg-slate-800"
                  }`}
                >
                  {t.icon}
                  {t.label}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Desktop Tab Bar */}
        <div className="mb-6 hidden flex-wrap gap-2 md:flex">
          {tabs.map((t) => (
            <button
              key={t.id}
              onClick={() => setActiveTab(t.id)}
              className={`flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold transition ${
                activeTab === t.id
                  ? "bg-emerald-600 text-white shadow-lg shadow-emerald-900/30"
                  : "border border-slate-800 bg-slate-900 text-slate-400 hover:text-white"
              }`}
            >
              {t.icon}
              {t.label}
            </button>
          ))}
        </div>

        {/* REVENUE TAB */}
        {activeTab === "revenue" && (
          <div className="space-y-6">
            <div className="flex flex-wrap gap-4 rounded-2xl border border-slate-800 bg-slate-900 p-4">
              <div>
                <label className="mb-1 block text-[10px] font-bold uppercase text-slate-400">
                  Daily Date
                </label>
                <input
                  type="date"
                  value={revDate}
                  onChange={(e) => setRevDate(e.target.value)}
                  className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
                />
              </div>
              <div>
                <label className="mb-1 block text-[10px] font-bold uppercase text-slate-400">
                  Monthly
                </label>
                <input
                  type="month"
                  value={revMonth}
                  onChange={(e) => setRevMonth(e.target.value)}
                  className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
                />
              </div>
            </div>

            {revenueData?.inventory && (
              <div className="grid grid-cols-2 gap-4">
                <div className="rounded-2xl border border-slate-800 bg-slate-900 p-5">
                  <BatteryCharging className="h-5 w-5 text-slate-400" />
                  <p className="mt-3 text-3xl font-black text-white">
                    {revenueData.inventory.totalCount}
                  </p>
                  <p className="mt-1 text-xs font-semibold text-slate-400">
                    Total Power Banks
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setInventoryModal("available")}
                  className="rounded-2xl border border-slate-800 bg-slate-900 p-5 text-left transition hover:border-emerald-500/50 hover:bg-slate-800/80"
                >
                  <BatteryCharging className="h-5 w-5 text-emerald-400" />
                  <p className="mt-3 text-3xl font-black text-emerald-400">
                    {revenueData.inventory.availableNumbers?.length ?? 0}
                  </p>
                  <p className="mt-1 text-xs font-semibold text-slate-400">
                    Available (Tap to view)
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => setInventoryModal("rented")}
                  className="rounded-2xl border border-slate-800 bg-slate-900 p-5 text-left transition hover:border-blue-500/50 hover:bg-slate-800/80"
                >
                  <Users className="h-5 w-5 text-blue-400" />
                  <p className="mt-3 text-3xl font-black text-blue-400">
                    {revenueData.inventory.rented?.length ?? 0}
                  </p>
                  <p className="mt-1 text-xs font-semibold text-slate-400">
                    Currently Rented (Tap to view)
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => setInventoryModal("overdue")}
                  className="rounded-2xl border border-slate-800 bg-slate-900 p-5 text-left transition hover:border-red-500/50 hover:bg-slate-800/80"
                >
                  <UserX className="h-5 w-5 text-red-400" />
                  <p className="mt-3 text-3xl font-black text-red-400">
                    {revenueData.inventory.overdue?.length ?? 0}
                  </p>
                  <p className="mt-1 text-xs font-semibold text-slate-400">
                    Overdue (Tap to view)
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => setInventoryModal("locked")}
                  className="col-span-2 rounded-2xl border border-slate-800 bg-slate-900 p-5 text-left transition hover:border-amber-500/50 hover:bg-slate-800/80"
                >
                  <Lock className="h-5 w-5 text-amber-400" />
                  <p className="mt-3 text-3xl font-black text-amber-400">
                    {revenueData.inventory.lockedNumbers?.length ?? 0}
                  </p>
                  <p className="mt-1 text-xs font-semibold text-slate-400">
                    Locked (Tap to view)
                  </p>
                </button>
              </div>
            )}

            {revenueData && (
              <div className="grid gap-4 md:grid-cols-3">
                <div className="rounded-2xl border border-slate-800 bg-slate-900 p-5">
                  <p className="text-xs font-bold uppercase text-slate-400">
                    Daily Total ({revDate})
                  </p>
                  <p className="mt-2 text-3xl font-black text-emerald-400">
                    {formatNaira(revenueData.daily?.totalRevenue || 0)}
                  </p>
                  <div className="mt-3 flex gap-4 text-xs text-slate-400">
                    <span>
                      Rentals: {formatNaira(revenueData.daily?.rentalFees || 0)}
                    </span>
                    <span>
                      Penalties: {formatNaira(revenueData.daily?.expireFees || 0)}
                    </span>
                  </div>
                  <div className="mt-2 flex gap-4 text-[11px] font-semibold text-slate-300">
                    <span>20,000mAh: {revenueData.daily?.normalCount ?? 0}</span>
                    <span>30,000mAh: {revenueData.daily?.largeCount ?? 0}</span>
                  </div>
                </div>

                <div className="rounded-2xl border border-slate-800 bg-slate-900 p-5">
                  <p className="text-xs font-bold uppercase text-slate-400">
                    Weekly Total (7 Days)
                  </p>
                  <p className="mt-2 text-3xl font-black text-amber-400">
                    {formatNaira(revenueData.weekly?.totalRevenue || 0)}
                  </p>
                  <div className="mt-3 flex gap-4 text-xs text-slate-400">
                    <span>
                      Rentals:{" "}
                      {formatNaira(revenueData.weekly?.rentalFees || 0)}
                    </span>
                    <span>
                      Penalties:{" "}
                      {formatNaira(revenueData.weekly?.expireFees || 0)}
                    </span>
                  </div>
                  <div className="mt-2 flex gap-4 text-[11px] font-semibold text-slate-300">
                    <span>20,000mAh: {revenueData.weekly?.normalCount ?? 0}</span>
                    <span>30,000mAh: {revenueData.weekly?.largeCount ?? 0}</span>
                  </div>
                </div>

                <div className="rounded-2xl border border-slate-800 bg-slate-900 p-5">
                  <p className="text-xs font-bold uppercase text-slate-400">
                    Monthly Total ({revMonth})
                  </p>
                  <p className="mt-2 text-3xl font-black text-blue-400">
                    {formatNaira(revenueData.monthly?.totalRevenue || 0)}
                  </p>
                  <div className="mt-3 flex gap-4 text-xs text-slate-400">
                    <span>
                      Rentals:{" "}
                      {formatNaira(revenueData.monthly?.rentalFees || 0)}
                    </span>
                    <span>
                      Penalties:{" "}
                      {formatNaira(revenueData.monthly?.expireFees || 0)}
                    </span>
                  </div>
                  <div className="mt-2 flex gap-4 text-[11px] font-semibold text-slate-300">
                    <span>20,000mAh: {revenueData.monthly?.normalCount ?? 0}</span>
                    <span>30,000mAh: {revenueData.monthly?.largeCount ?? 0}</span>
                  </div>
                </div>
              </div>
            )}

            {inventoryModal && revenueData?.inventory && (
              <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
                <div className="max-h-[80vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-slate-800 bg-slate-900 p-6 text-white">
                  <div className="mb-4 flex items-center justify-between">
                    <h3 className="text-base font-bold capitalize">
                      {inventoryModal === "available"
                        ? "Available Power Banks"
                        : inventoryModal === "rented"
                          ? "Currently Rented Power Banks"
                          : inventoryModal === "locked"
                            ? "Locked Power Banks"
                            : "Overdue Power Banks"}
                    </h3>
                    <button
                      type="button"
                      onClick={() => setInventoryModal(null)}
                      className="rounded-lg bg-slate-800 p-1.5 text-slate-400 hover:text-white"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>

                  {inventoryModal === "available" || inventoryModal === "locked" ? (
                    <div className="flex flex-wrap gap-2">
                      {(
                        (inventoryModal === "available"
                          ? revenueData.inventory.availableNumbers
                          : revenueData.inventory.lockedNumbers) || []
                      ).map((num: number) => (
                        <span
                          key={num}
                          className={`rounded-lg border px-2.5 py-1 text-xs font-bold ${
                            inventoryModal === "locked"
                              ? "border-amber-500/30 bg-amber-500/10 text-amber-300"
                              : "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
                          }`}
                        >
                          #{num}
                        </span>
                      ))}
                    </div>
                  ) : (
                    <div className="divide-y divide-slate-800">
                      {(
                        (inventoryModal === "rented"
                          ? revenueData.inventory.rented
                          : revenueData.inventory.overdue) || []
                      ).map((item: any) => (
                        <div
                          key={item.powerBankNumber}
                          className="flex items-center justify-between py-2.5 text-sm"
                        >
                          <span className="font-bold text-white">
                            #{item.powerBankNumber}
                          </span>
                          <span className="text-xs text-slate-400">
                            {item.customerName}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        {/* POWER BANKS TAB */}
        {activeTab === "powerbanks" && (
          <div className="space-y-6 rounded-2xl border border-slate-800 bg-slate-900 p-6">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-4">
              <div>
                <h2 className="text-base font-bold">Master Power Bank Lock</h2>
                <p className="text-xs text-slate-400">
                  Lock all power banks at once to stop all new assignments
                </p>
              </div>
              <button
                disabled={savingSettings}
                onClick={() =>
                  saveSettings({
                    lockAllPowerBanks: !settings.lockAllPowerBanks,
                  })
                }
                className={`flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold ${
                  settings.lockAllPowerBanks
                    ? "bg-red-600 text-white"
                    : "bg-slate-800 text-slate-300 hover:bg-slate-700"
                }`}
              >
                {settings.lockAllPowerBanks ? (
                  <>
                    <Lock className="h-4 w-4" /> All Locked (Click to Unlock)
                  </>
                ) : (
                  <>
                    <Unlock className="h-4 w-4" /> Lock All Power Banks
                  </>
                )}
              </button>
            </div>

            <div className="grid gap-3 border-b border-slate-800 pb-4 sm:grid-cols-2">
              <div className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-950 p-4">
                <div>
                  <p className="text-sm font-bold">1–200 (24h Normal)</p>
                  <p className="text-xs text-slate-400">
                    Lock or unlock all 1–200 power banks
                  </p>
                </div>
                <button
                  disabled={savingSettings}
                  onClick={() =>
                    saveSettings({
                      lockNormalPowerBanks: !settings.lockNormalPowerBanks,
                    })
                  }
                  className={`flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-bold ${
                    settings.lockNormalPowerBanks
                      ? "bg-red-600 text-white"
                      : "bg-slate-800 text-slate-300 hover:bg-slate-700"
                  }`}
                >
                  {settings.lockNormalPowerBanks ? (
                    <>
                      <Lock className="h-3.5 w-3.5" /> Locked
                    </>
                  ) : (
                    <>
                      <Unlock className="h-3.5 w-3.5" /> Unlocked
                    </>
                  )}
                </button>
              </div>

              <div className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-950 p-4">
                <div>
                  <p className="text-sm font-bold">250–300 (30,000mAh)</p>
                  <p className="text-xs text-slate-400">
                    Lock or unlock all 250–300 power banks
                  </p>
                </div>
                <button
                  disabled={savingSettings}
                  onClick={() =>
                    saveSettings({
                      lockLargePowerBanks: !settings.lockLargePowerBanks,
                    })
                  }
                  className={`flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-bold ${
                    settings.lockLargePowerBanks
                      ? "bg-red-600 text-white"
                      : "bg-slate-800 text-slate-300 hover:bg-slate-700"
                  }`}
                >
                  {settings.lockLargePowerBanks ? (
                    <>
                      <Lock className="h-3.5 w-3.5" /> Locked
                    </>
                  ) : (
                    <>
                      <Unlock className="h-3.5 w-3.5" /> Unlocked
                    </>
                  )}
                </button>
              </div>
            </div>

            <div>
              <h3 className="mb-2 text-sm font-bold">
                Lock Individual Power Bank (1–200 or 250–300)
              </h3>
              <div className="flex flex-wrap gap-2">
                <input
                  type="number"
                  value={pbInput}
                  onChange={(e) => setPbInput(e.target.value)}
                  placeholder="Enter power bank number"
                  className="w-56 rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
                />
                <select
                  value={lockReason}
                  onChange={(e) => setLockReason(e.target.value)}
                  className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
                >
                  <option value="Damaged / Faulty">Damaged / Faulty</option>
                  <option value="Under Maintenance">Under Maintenance</option>
                  <option value="Lost / Missing">Lost / Missing</option>
                  <option value="Reserved">Reserved</option>
                  <option value="Other">Other</option>
                </select>
                <button
                  onClick={() => {
                    const n = Number(pbInput);
                    if (!Number.isInteger(n) || n < 1 || n > 300) return;
                    const nextReasons = {
                      ...lockReasonsMap,
                      [String(n)]: lockReason,
                    };
                    setLockReasonsMap(nextReasons);
                    handleToggleLockPB(n, nextReasons);
                    setPbInput("");
                  }}
                  className="rounded-lg bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-500"
                >
                  Toggle Lock
                </button>
              </div>

              <div className="mt-4 flex flex-col gap-2">
                {settings.lockedPowerBanks.length === 0 ? (
                  <p className="text-xs text-slate-500">
                    No individual power banks locked.
                  </p>
                ) : (
                  settings.lockedPowerBanks.map((pb) => (
                    <button
                      key={pb}
                      onClick={() => setUnlockConfirmPb(Number(pb))}
                      className="flex items-center justify-between rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-2 text-xs font-bold text-red-300 hover:bg-red-500/20"
                    >
                      <span className="flex items-center gap-2">
                        <Lock className="h-3.5 w-3.5" />
                        {lockReasonsMap[String(pb)]
                          ? `${lockReasonsMap[String(pb)]} — `
                          : ""}
                        #{pb}
                      </span>
                      <span>Unlock ×</span>
                    </button>
                  ))
                )}
              </div>
            </div>
          </div>
        )}

        {/* PRICING TAB */}
        {activeTab === "pricing" && (
          <div className="space-y-6 rounded-2xl border border-slate-800 bg-slate-900 p-6">
            <h2 className="text-base font-bold">
              Rental & Penalty Pricing (Separate for 1–200 and 250–300)
            </h2>

            {/* 1-200 Normal */}
            <div className="space-y-3 rounded-xl border border-slate-800 bg-slate-950 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-emerald-400">
                  1–200 (24h Normal)
                </h3>
                <div className="flex items-center gap-2">
                  <label className="text-xs font-bold text-slate-400">
                    Base Price (₦)
                  </label>
                  <input
                    type="number"
                    placeholder="500"
                    value={settings.normalPrice24h || ""}
                    onChange={(e) =>
                      setSettings((prev) => ({
                        ...prev,
                        normalPrice24h: Number(e.target.value) || 0,
                      }))
                    }
                    className="w-28 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-sm text-white"
                  />
                </div>
              </div>
              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
                {(settings.normalPenaltyTiers || []).map(
                  (tier: PenaltyTier, idx: number) => (
                    <div
                      key={idx}
                      className="space-y-1.5 rounded-lg border border-slate-800 bg-slate-900 p-3"
                    >
                      <p className="text-[10px] font-bold uppercase text-slate-400">
                        Tier {idx + 1}
                      </p>
                      <div className="flex items-center gap-1 text-xs">
                        <input
                          type="number"
                          placeholder="0"
                          value={tier.startHour || ""}
                          onChange={(e) => {
                            const next = [...(settings.normalPenaltyTiers || [])];
                            next[idx] = {
                              ...tier,
                              startHour: Number(e.target.value) || 0,
                            };
                            setSettings((p) => ({
                              ...p,
                              normalPenaltyTiers: next,
                            }));
                          }}
                          className="w-14 rounded border border-slate-700 bg-slate-950 px-2 py-1 text-white"
                        />
                        <span>h –</span>
                        <input
                          type="number"
                          placeholder="0"
                          value={tier.endHour || ""}
                          onChange={(e) => {
                            const next = [...(settings.normalPenaltyTiers || [])];
                            next[idx] = {
                              ...tier,
                              endHour:
                                e.target.value === ""
                                  ? 0
                                  : Number(e.target.value),
                            };
                            setSettings((p) => ({
                              ...p,
                              normalPenaltyTiers: next,
                            }));
                          }}
                          className="w-14 rounded border border-slate-700 bg-slate-950 px-2 py-1 text-white"
                        />
                        <span>h</span>
                      </div>
                      <input
                        type="number"
                        value={tier.amount || ""}
                        onChange={(e) => {
                          const next = [...(settings.normalPenaltyTiers || [])];
                          next[idx] = {
                            ...tier,
                            amount: Number(e.target.value) || 0,
                          };
                          setSettings((p) => ({
                            ...p,
                            normalPenaltyTiers: next,
                          }));
                        }}
                        placeholder="₦"
                        className="w-full rounded border border-slate-700 bg-slate-950 px-2 py-1 text-xs text-white"
                      />
                    </div>
                  ),
                )}
              </div>
            </div>

            {/* 250-300 30,000mAh */}
            <div className="space-y-3 rounded-xl border border-slate-800 bg-slate-950 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-amber-400">
                  250–300 (30,000mAh • 48h)
                </h3>
                <div className="flex items-center gap-2">
                  <label className="text-xs font-bold text-slate-400">
                    Base Price (₦)
                  </label>
                  <input
                    type="number"
                    placeholder="1500"
                    value={settings.largePrice48h || ""}
                    onChange={(e) =>
                      setSettings((prev) => ({
                        ...prev,
                        largePrice48h: Number(e.target.value) || 0,
                      }))
                    }
                    className="w-28 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-sm text-white"
                  />
                </div>
              </div>
              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
                {(settings.largePenaltyTiers || []).map(
                  (tier: PenaltyTier, idx: number) => (
                    <div
                      key={idx}
                      className="space-y-1.5 rounded-lg border border-slate-800 bg-slate-900 p-3"
                    >
                      <p className="text-[10px] font-bold uppercase text-slate-400">
                        Tier {idx + 1}
                      </p>
                      <div className="flex items-center gap-1 text-xs">
                        <input
                          type="number"
                          placeholder="0"
                          value={tier.startHour || ""}
                          onChange={(e) => {
                            const next = [...(settings.largePenaltyTiers || [])];
                            next[idx] = {
                              ...tier,
                              startHour: Number(e.target.value) || 0,
                            };
                            setSettings((p) => ({
                              ...p,
                              largePenaltyTiers: next,
                            }));
                          }}
                          className="w-14 rounded border border-slate-700 bg-slate-950 px-2 py-1 text-white"
                        />
                        <span>h –</span>
                        <input
                          type="number"
                          placeholder="0"
                          value={tier.endHour || ""}
                          onChange={(e) => {
                            const next = [...(settings.largePenaltyTiers || [])];
                            next[idx] = {
                              ...tier,
                              endHour:
                                e.target.value === ""
                                  ? 0
                                  : Number(e.target.value),
                            };
                            setSettings((p) => ({
                              ...p,
                              largePenaltyTiers: next,
                            }));
                          }}
                          className="w-14 rounded border border-slate-700 bg-slate-950 px-2 py-1 text-white"
                        />
                        <span>h</span>
                      </div>
                      <input
                        type="number"
                        value={tier.amount || ""}
                        onChange={(e) => {
                          const next = [...(settings.largePenaltyTiers || [])];
                          next[idx] = {
                            ...tier,
                            amount: Number(e.target.value) || 0,
                          };
                          setSettings((p) => ({
                            ...p,
                            largePenaltyTiers: next,
                          }));
                        }}
                        placeholder="₦"
                        className="w-full rounded border border-slate-700 bg-slate-950 px-2 py-1 text-xs text-white"
                      />
                    </div>
                  ),
                )}
              </div>
            </div>

            <button
              disabled={savingSettings}
              onClick={() => saveSettings(settings)}
              className="rounded-xl bg-emerald-600 px-6 py-2.5 text-sm font-bold text-white hover:bg-emerald-500 disabled:opacity-50"
            >
              {savingSettings ? "Saving..." : "Save Pricing"}
            </button>
          </div>
        )}

        {/* STAFF TAB */}
        {activeTab === "staff" && (
          <div className="space-y-6 rounded-2xl border border-slate-800 bg-slate-900 p-6">
            <form onSubmit={handleAddStaff} className="flex gap-2">
              <input
                type="text"
                value={newStaffName}
                onChange={(e) => setNewStaffName(e.target.value)}
                placeholder="New staff name"
                className="flex-1 rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
              />
              <button
                type="submit"
                className="flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-500"
              >
                <Plus className="h-4 w-4" /> Add Staff
              </button>
            </form>

            <div className="divide-y divide-slate-800">
              {staffList.map((s) => (
                <div
                  key={s._id}
                  className="flex items-center justify-between py-3"
                >
                  <div>
                    <p className="font-bold">{s.name}</p>
                    <p
                      className={`text-xs ${s.isSuspended ? "text-red-400" : "text-emerald-400"}`}
                    >
                      {s.isSuspended ? "Suspended" : "Active"}
                    </p>
                  </div>
                  <button
                    onClick={() => handleToggleSuspendStaff(s)}
                    className={`rounded-lg px-3 py-1.5 text-xs font-bold ${
                      s.isSuspended
                        ? "bg-emerald-600/20 text-emerald-300 hover:bg-emerald-600/30"
                        : "bg-red-600/20 text-red-300 hover:bg-red-600/30"
                    }`}
                  >
                    {s.isSuspended ? "Unsuspend" : "Suspend"}
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* CUSTOMERS & DELETE REQUESTS TAB */}
        {activeTab === "customers" && (
          <div className="space-y-6">
            {deleteRequests.length > 0 && (
              <div className="rounded-2xl border border-amber-500/30 bg-slate-900 p-5">
                <h2 className="mb-3 flex items-center gap-2 text-sm font-bold text-amber-300">
                  <Trash2 className="h-4 w-4" /> Pending Delete Approvals (
                  {deleteRequests.length})
                </h2>
                <div className="divide-y divide-slate-800">
                  {deleteRequests.map((req) => (
                    <div
                      key={req._id}
                      className="flex flex-wrap items-center justify-between gap-3 py-3"
                    >
                      <div>
                        <p className="font-bold">{req.customerName}</p>
                        <p className="text-xs text-slate-400">
                          {req.phoneNumber} • Requested by {req.requestedBy}
                        </p>
                      </div>
                      <div className="flex gap-2">
                        <button
                          onClick={() => handleDeleteDecision(req._id, true)}
                          className="flex items-center gap-1 rounded-lg bg-red-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-red-500"
                        >
                          <Check className="h-3.5 w-3.5" /> Approve Delete
                        </button>
                        <button
                          onClick={() => handleDeleteDecision(req._id, false)}
                          className="flex items-center gap-1 rounded-lg bg-slate-700 px-3 py-1.5 text-xs font-bold text-slate-200 hover:bg-slate-600"
                        >
                          <X className="h-3.5 w-3.5" /> Reject
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="rounded-2xl border border-slate-800 bg-slate-900 p-5">
              <input
                type="text"
                value={customerSearch}
                onChange={(e) => setCustomerSearch(e.target.value)}
                placeholder="Search customer by name or phone..."
                className="mb-4 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
              />
              <div className="divide-y divide-slate-800">
                {customers.map((c: any, idx: number) => (
                  <div
                    key={c.phoneNumber}
                    className="flex items-center justify-between py-3"
                  >
                    <div className="flex items-center gap-3">
                      <span className="w-7 text-xs font-bold text-slate-500">
                        {idx + 1}.
                      </span>
                      <div>
                        <p className="font-bold">{c.customerName}</p>
                        <p className="text-xs text-slate-400">{c.phoneNumber}</p>
                      </div>
                    </div>
                    <button
                      onClick={() =>
                        handleToggleSuspendCustomer(
                          c.phoneNumber,
                          Boolean(c.isSuspended),
                        )
                      }
                      className={`rounded-lg px-3 py-1.5 text-xs font-bold ${
                        c.isSuspended
                          ? "bg-emerald-600/20 text-emerald-300"
                          : "bg-red-600/20 text-red-300"
                      }`}
                    >
                      {c.isSuspended ? "Unsuspend" : "Suspend"}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* SMS HISTORY TAB */}
        {activeTab === "sms" && (
          <div className="space-y-4 rounded-2xl border border-slate-800 bg-slate-900 p-5">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold">SMS History</h2>
              <button
                type="button"
                onClick={loadSmsLogs}
                className="rounded-lg bg-slate-800 px-3 py-1.5 text-xs font-bold text-slate-300 hover:bg-slate-700"
              >
                Refresh
              </button>
            </div>
            {smsLogs.length === 0 ? (
              <p className="text-xs text-slate-500">No SMS records yet.</p>
            ) : (
              <div className="divide-y divide-slate-800">
                {smsLogs.map((log: any) => (
                  <div key={log._id} className="space-y-1 py-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-bold text-white">
                          {log.customerName || log.to}
                        </span>
                        {log.powerBankNumber && (
                          <span className="rounded bg-slate-800 px-2 py-0.5 text-[10px] font-bold text-slate-300">
                            #{log.powerBankNumber}
                          </span>
                        )}
                        <span className="rounded bg-blue-500/10 px-2 py-0.5 text-[10px] font-bold text-blue-300">
                          {log.smsType || "GENERAL"}
                        </span>
                        <span
                          className={`rounded px-2 py-0.5 text-[10px] font-bold ${
                            log.status === "SENT"
                              ? "bg-emerald-500/10 text-emerald-300"
                              : "bg-red-500/10 text-red-300"
                          }`}
                        >
                          {log.status}
                        </span>
                      </div>
                      <span className="text-[11px] text-slate-400">
                        {new Date(log.createdAt).toLocaleString()}
                      </span>
                    </div>
                    <p className="text-xs text-slate-300">{log.message}</p>
                    <p className="text-[11px] text-slate-500">To: {log.to}</p>
                    {log.error && (
                      <p className="text-[11px] text-red-400">
                        Error: {log.error}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

      </main>

      {unlockConfirmPb !== null && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <div className="w-full max-w-sm space-y-4 rounded-2xl border border-slate-800 bg-slate-900 p-6 text-white">
            <h3 className="text-base font-bold text-amber-300">
              Unlock Power Bank #{unlockConfirmPb}?
            </h3>
            <p className="text-xs text-slate-300">
              Are you sure you want to unlock Power Bank #{unlockConfirmPb}?
              {lockReasonsMap[String(unlockConfirmPb)]
                ? ` (Locked reason: ${lockReasonsMap[String(unlockConfirmPb)]})`
                : ""}
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setUnlockConfirmPb(null)}
                className="flex-1 rounded-lg bg-slate-700 py-2 text-xs font-bold text-slate-200 hover:bg-slate-600"
              >
                No
              </button>
              <button
                type="button"
                onClick={() => {
                  handleToggleLockPB(unlockConfirmPb);
                  setUnlockConfirmPb(null);
                }}
                className="flex-1 rounded-lg bg-emerald-600 py-2 text-xs font-bold text-white hover:bg-emerald-500"
              >
                Yes, Unlock
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminPanel;
