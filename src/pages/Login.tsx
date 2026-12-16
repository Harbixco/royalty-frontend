import React, { useState, FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import API from "../utils/api";
import { BatteryCharging, Lock, MapPin, User } from "lucide-react";

const Login: React.FC = () => {
  const [username, setUsername] = useState<string>("");
  const [password, setPassword] = useState<string>("");
  const [error, setError] = useState<string>("");
  const [loading, setLoading] = useState<boolean>(false);

  const { login } = useAuth();
  const navigate = useNavigate();

  const handleLogin = async (e: FormEvent<HTMLFormElement>): Promise<void> => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      // API instance handles baseURL and POST request logic
      const { data } = await API.post("/auth/login", {
        username,
        password,
      });

      login(data.token);
      navigate("/active");
    } catch (err: unknown) {
      // Axios error handling
      const errorMessage =
        typeof err === "object" && err !== null && "response" in err
          ? (err as { response: { data?: { message?: string } } }).response
              ?.data?.message
          : undefined;

      setError(
        errorMessage || "Something went wrong connecting to the backend.",
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-slate-950 p-4">
      <div className="w-full max-w-md rounded-2xl border border-slate-100 bg-white p-8 shadow-xl">
        <div className="mb-8 flex flex-col items-center">
          <div className="mb-3 rounded-xl bg-emerald-500 p-3 shadow-lg shadow-emerald-500/20">
            <BatteryCharging className="size-8 text-white" />
          </div>
          <h1 className="text-2xl font-bold text-slate-900">Royalty Store</h1>
          <p className="text-sm text-slate-500">
            Power Bank Rental Management
          </p>
        </div>

        {error && (
          <div className="mb-6 rounded-lg border border-red-200 bg-red-50 p-3 text-sm font-medium text-red-600">
            {error}
          </div>
        )}

        <form onSubmit={handleLogin} className="space-y-5">
          <div>
            <label className="mb-2 block text-xs font-semibold uppercase tracking-wider text-slate-500">
              Username
            </label>
            <div className="relative">
              <User className="absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="w-full rounded-lg border border-slate-200 py-3 pl-10 pr-4 text-sm transition-all focus:border-emerald-500 focus:outline-none"
                placeholder="Enter admin username"
              />
            </div>
          </div>

          <div>
            <label className="mb-2 block text-xs font-semibold uppercase tracking-wider text-slate-500">
              Password
            </label>
            <div className="relative">
              <Lock className="absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" />
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full rounded-lg border border-slate-200 py-3 pl-10 pr-4 text-sm transition-all focus:border-emerald-500 focus:outline-none"
                placeholder="••••••••"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-lg bg-slate-900 p-3 font-medium text-white transition-all hover:bg-slate-800 disabled:bg-slate-400"
          >
            {loading ? "Authenticating..." : "Sign In"}
          </button>
        </form>

        <div className="mt-6 rounded-xl border border-slate-200 bg-slate-50 p-4 text-left text-xs text-slate-600">
          <p className="font-bold text-slate-800">
            About Royalty Store, Video &amp; Music Enterprise
          </p>
          <p className="mt-1 leading-relaxed">
            We provide reliable <strong>Power Bank Rental Services</strong>{" "}
            (24-hour Standard &amp; 48-hour 30,000mAh high-capacity power banks),{" "}
            <strong>Phone Accessories</strong>, <strong>Stationery</strong>, and{" "}
            <strong>POS Operations</strong> in Ilawe, Ekiti State.
          </p>
          <ul className="mt-2 list-disc space-y-0.5 pl-4 text-[11px] text-slate-600">
            <li>24-Hour Power Bank Rental (₦500)</li>
            <li>48-Hour 30,000mAh Power Bank Rental (₦1,500)</li>
            <li>Phone Accessories, Stationery &amp; POS Services</li>
          </ul>
        </div>

        <div className="mt-4 border-t border-slate-100 pt-4 text-center text-xs text-slate-500">
          <p className="font-semibold text-slate-700">
            Royalty Store, Video and Music Enterprise
          </p>
          <p className="mt-1 flex items-center justify-center gap-1">
            <MapPin className="size-3.5 shrink-0 text-emerald-600" />
            <span>0 Iro Street, Ilawe, Ekiti State, Nigeria</span>
          </p>
        </div>
      </div>
    </div>
  );
};

export default Login;
