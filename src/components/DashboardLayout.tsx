import React, { useState } from "react";
import { Link, Outlet, useNavigate, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import {
  Layers,
  AlertTriangle,
  History,
  PlusCircle,
  User,
  UserCog,
  LogOut,
  LucideIcon,
  Menu,
  X,
  BatteryCharging,
  RotateCcw,
  ShieldCheck,
} from "lucide-react";

interface MenuItem {
  path: string;
  name: string;
  icon: LucideIcon;
}

const DashboardLayout: React.FC = () => {
  const { logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [isSidebarOpen, setIsSidebarOpen] = useState<boolean>(false);

  const menuItems: MenuItem[] = [
    { path: "/active", name: "Active Rentals", icon: Layers },
    { path: "/expired", name: "Expired Rentals", icon: AlertTriangle },
    { path: "/history", name: "History", icon: History },
    { path: "/recent-actions", name: "Recent Action", icon: RotateCcw },
    { path: "/new-rental", name: "Add New Customer", icon: PlusCircle },
    { path: "/search", name: "Customer's Profile", icon: User },
    { path: "/edit-profile", name: "Edit Profile", icon: UserCog },
  ];

  const handleLogout = () => {
    setIsSidebarOpen(false);
    logout();
    navigate("/login");
  };

  return (
    <div className="flex h-screen overflow-hidden bg-gray-50 font-sans text-gray-800">
      {/* 1. Mobile Header (Visible only on small screens) */}
      <header className="fixed left-0 top-0 z-30 flex w-full items-center justify-between border-b border-slate-100 bg-white/80 p-4 shadow-sm backdrop-blur-md lg:hidden">
        <div className="flex items-center gap-2">
          <BatteryCharging className="text-emerald-400" />
          <h2 className="text-xl font-black tracking-tight text-emerald-400">
            ROYALTY
          </h2>
        </div>

        <button
          onClick={() => setIsSidebarOpen(!isSidebarOpen)}
          className="rounded-full p-2 text-slate-700 transition-all duration-200 hover:bg-slate-100 active:scale-95"
        >
          {isSidebarOpen ? (
            <X className="size-6" />
          ) : (
            <Menu className="size-6" />
          )}
        </button>
      </header>

      {/* 2. Mobile Overlay (Darkens background when sidebar is open) */}
      {isSidebarOpen && (
        <div
          className="fixed inset-0 z-30 bg-black/50 lg:hidden"
          onClick={() => setIsSidebarOpen(false)}
        />
      )}

      {/* 3. Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-64 transform flex-col justify-between bg-slate-950 p-4 text-white shadow-xl transition-transform duration-300 ease-in-out lg:static lg:h-screen lg:translate-x-0 ${
          isSidebarOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div>
          <div className="flex items-center justify-center pb-4 pt-6 lg:pt-4">
            {/* Optional: Add Logo here */}
            <h2 className="text-xl font-black text-emerald-500">ROYALTY</h2>
          </div>

          <nav className="mt-4 space-y-1">
            {menuItems.map((item) => {
              const Icon = item.icon;
              const isActive = location.pathname === item.path;
              return (
                <Link
                  key={item.path}
                  to={item.path}
                  onClick={() => setIsSidebarOpen(false)}
                  className={`flex items-center gap-3 rounded-lg px-4 py-3 text-sm font-medium transition-all ${
                    isActive
                      ? "bg-emerald-500 text-white shadow-lg shadow-emerald-500/20"
                      : "text-slate-400 hover:bg-slate-900 hover:text-white"
                  }`}
                >
                  <Icon className="size-5" />
                  {item.name}
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="space-y-2">
          <Link
            to="/admin"
            onClick={() => setIsSidebarOpen(false)}
            className="flex items-center gap-3 rounded-lg border border-transparent px-4 py-3 text-sm font-medium text-slate-400 transition-all hover:bg-slate-900 hover:text-emerald-400"
          >
            <ShieldCheck className="size-5" />
            Admin Panel
          </Link>
          <button
            onClick={handleLogout}
            className="flex w-full items-center gap-3 rounded-lg border border-transparent px-4 py-3 text-sm font-medium text-red-400 transition-all hover:border-red-900/50 hover:bg-red-950/30"
          >
            <LogOut className="size-5" />
            Log Out
          </button>
        </div>
      </aside>

      {/* 4. Main Content */}
      <main className="flex-1 overflow-y-auto p-4 pt-20 md:p-8 lg:pt-8">
        <div className="mx-auto max-w-7xl">
          <Outlet />
        </div>
      </main>
    </div>
  );
};

export default DashboardLayout;
