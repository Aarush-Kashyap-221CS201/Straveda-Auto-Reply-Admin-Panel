import { Navigate, Outlet } from "react-router-dom";

export default function ProtectedRoute() {
    const token = localStorage.getItem("token");
    const user = JSON.parse(localStorage.getItem("user"));

    // Check if token exists and user is super_admin
    if (!token || user?.role !== "super_admin") {
        // Redirect to login page
        return <Navigate to="/login" replace />;
    }

    // Allow access to child routes
    return <Outlet />;
}
