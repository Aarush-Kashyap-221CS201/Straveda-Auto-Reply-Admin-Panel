import { NavLink, Outlet, useNavigate } from "react-router-dom";
import { useEffect } from "react";
import "../styles/Dashboard.css";

export default function Dashboard() {
  const navigate = useNavigate();

  useEffect(() => {
    const token = localStorage.getItem("token");
    const user = JSON.parse(localStorage.getItem("user"));

    if (!token || user?.role !== "admin") {
      navigate("/");
    }
  }, [navigate]);

  const handleLogout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    navigate("/");
  };

  return (
    <div className="dashboard-root">
      {/* Navbar */}
      <header className="dashboard-navbar">
        <h1 className="dashboard-navbar-title">
          Straveda Auto Reply – Admin Panel
        </h1>

        <button
          className="dashboard-navbar-logout-btn"
          onClick={handleLogout}
        >
          Logout
        </button>
      </header>

      <div className="dashboard-body">
        {/* Sidebar */}
        <aside className="dashboard-sidebar">
          <NavLink
            to="/dashboard"
            end
            className="dashboard-sidebar-link"
          >
            📊 Overall Analytics
          </NavLink>

          <NavLink
            to="/dashboard/users"
            className="dashboard-sidebar-link"
          >
            👥 Signed Up Users
          </NavLink>

          <NavLink
            to="/dashboard/manage-subscriptions"
            className="dashboard-sidebar-link"
          >
            💳 Manage Subscriptions
          </NavLink>

          <NavLink
            to="/dashboard/admin"
            className="dashboard-sidebar-link"
          >
            ⚙️ Admin Info
          </NavLink>
        </aside>

        {/* Page Content */}
        <main className="dashboard-content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
