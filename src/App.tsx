import React from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider } from "./context/AuthContext";
import ProtectedRoute from "./components/ProtectedRoute";
import DashboardLayout from "./components/DashboardLayout";

// Import your page components
import AdminLogin from "./pages/AdminLogin";
import AdminPanel from "./pages/AdminPanel";
import Login from "./pages/Login";
import ActiveRentals from "./pages/ActiveRentals";
import ExpiredRentals from "./pages/ExpiredRentals";
import HistoryLedger from "./pages/HistoryLedger";
import NewRentalForm from "./pages/NewRentalForm";
import SearchRentals from "./pages/SearchRentals";
import EditProfile from "./pages/EditProfile"; // 1. Import the new component
import RecentActions from "./pages/RecentActions";

const App: React.FC = () => {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<Login />} />
        <Route path="/admin/login" element={<AdminLogin />} />
        <Route path="/admin" element={<AdminPanel />} />

          <Route element={<ProtectedRoute />}>
            <Route element={<DashboardLayout />}>
              <Route path="/" element={<Navigate to="/active" replace />} />
              <Route path="/active" element={<ActiveRentals />} />
              <Route path="/expired" element={<ExpiredRentals />} />
              <Route path="/history" element={<HistoryLedger />} />
              <Route path="/recent-actions" element={<RecentActions />} />
              <Route path="/new-rental" element={<NewRentalForm />} />
              <Route path="/search" element={<SearchRentals />} />
              <Route path="/edit-profile" element={<EditProfile />} />{" "}
              {/* 2. Add the route */}
            </Route>
          </Route>

          <Route path="*" element={<Navigate to="/active" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
};

export default App;
