import { Routes, Route, Navigate } from "react-router-dom";
import Login from "./pages/Login";
import Dashboard from "./pages/Dashboard";
import Analytics from "./pages/Analytics";
import Users from "./pages/Users";
import AdminInfo from "./pages/AdminInfo";
import NewAdmin from "./pages/NewAdmin";
import ManageSubscriptions from "./pages/ManageSubscriptions";

export default function RoutesConfig() {
  return (
    <Routes>
      <Route path="/" element={<Login />} />

      {/* Protected dashboard routes */}
      <Route path="/dashboard" element={<Dashboard />}>
        <Route index element={<Analytics />} />
        <Route path="users" element={<Users />} />
        <Route path="admin" element={<AdminInfo />} />
        <Route path="new-admin" element={<NewAdmin />} />
        <Route path="manage-subscriptions" element={<ManageSubscriptions />} />
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
