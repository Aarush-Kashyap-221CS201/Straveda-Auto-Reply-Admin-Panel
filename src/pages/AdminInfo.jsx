import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import "../styles/AdminInfo.css";

const BASE_URL = import.meta.env.VITE_BASE_URL;

export default function AdminInfo() {
  const navigate = useNavigate();
  const user = JSON.parse(localStorage.getItem("user"));

  const [adminCount, setAdminCount] = useState(null);

  useEffect(() => {
    const fetchAdmins = async () => {
      try {
        const res = await fetch(`${BASE_URL}/users?role=super_admin`, {
          headers: {
            Authorization: `Bearer ${localStorage.getItem("token")}`,
          },
        });

        const data = await res.json();
        setAdminCount(data.total);
      } catch {
        setAdminCount(0);
      }
    };

    fetchAdmins();
  }, []);

  return (
    <div className="admin-info-page">
      <h2 className="admin-page-title">Admin Information</h2>

      <div className="admin-info-grid">
        {/* LEFT CARD */}
        <div className="admin-main-card">
          <div className="admin-card-header">
            <div className="admin-avatar">🛡️</div>
            <div>
              <h3>Logged-in Admin</h3>
              <p className="admin-card-subtitle">
                Active administrator account
              </p>
            </div>
          </div>

          <div className="admin-detail admin-detail-highlight">
            <span>👤 Name</span>
            <strong>{user?.name}</strong>
          </div>

          <div className="admin-detail">
            <span>🔑 Username</span>
            <strong>{user?.username}</strong>
          </div>
        </div>

        {/* RIGHT CARD (UNCHANGED) */}
        <div className="admin-stats-main">
          <div className="admin-stat-icon">👤</div>

          <div className="admin-stat-value">
            {adminCount === null ? "..." : adminCount}
          </div>
          <div className="admin-stat-label">Total Admins</div>

          <button
            className="create-admin-btn"
            onClick={() => navigate("/dashboard/new-admin")}
          >
            + Create New Admin
          </button>
        </div>
      </div>
    </div>
  );
}
