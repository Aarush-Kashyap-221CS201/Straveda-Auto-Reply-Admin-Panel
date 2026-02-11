import { useEffect, useState } from "react";
import "../styles/ManageSubscriptions.css";

const BASE_URL = import.meta.env.VITE_BASE_URL;

export default function ManageSubscriptions() {
  const [subs, setSubs] = useState([]);
  const [editingId, setEditingId] = useState(null);
  const [formData, setFormData] = useState({});
  const [toast, setToast] = useState(null);
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState(null);
  const [planStats, setPlanStats] = useState({});

  /* =========================
     FETCH DATA
  ========================= */
  useEffect(() => {
    fetchSubs();
  }, []);

  useEffect(() => {
    if (subs.length > 0) {
      fetchPlanStats(subs);
    }
  }, [subs]);

  const fetchSubs = async () => {
    try {
      const res = await fetch(`${BASE_URL}/subscriptions`, {
        headers: {
          Authorization: `Bearer ${localStorage.getItem("token")}`,
        },
      });
      const data = await res.json();
      const subsList = data || [];
      setSubs(subsList);
      return subsList;
    } catch (err) {
      console.error("Failed to fetch subscriptions", err);
      return null;
    }
  };

  const fetchPlanStats = async (subscriptionsList = subs) => {
    if (!subscriptionsList || subscriptionsList.length === 0) return;

    try {
      const [usersRes, paymentsRes] = await Promise.all([
        fetch(`${BASE_URL}/users?limit=0`, {
          headers: {
            Authorization: `Bearer ${localStorage.getItem("token")}`,
          },
        }),
        fetch(`${BASE_URL}/payments`, {
          headers: {
            Authorization: `Bearer ${localStorage.getItem("token")}`,
          },
        }),
      ]);

      const usersData = await usersRes.json();
      const paymentsData = await paymentsRes.json();

      const stats = {};
      const allUsers = usersData.users || [];
      const allPayments = paymentsData || [];

      subscriptionsList.forEach((sub) => {
        const subId = sub._id.toString();

        const subscribers = allUsers.filter((u) => u.subscriptionId?.toString() === subId).length;

        const filteredPayments = allPayments.filter(
          (p) => p.subscriptionId?.toString() === subId || p.planId?.toString() === subId
        );

        const revenue = filteredPayments.reduce((sum, p) => sum + (p.amount || 0), 0);

        const monthlyCount = filteredPayments.filter((p) => p.term === "monthly").length;
        const yearlyCount = filteredPayments.filter((p) => p.term === "yearly").length;

        let popularTerm = "—";
        if (monthlyCount > 0 || yearlyCount > 0) {
          popularTerm = monthlyCount >= yearlyCount ? "Monthly" : "Yearly";
        }

        stats[subId] = {
          subscribers,
          revenue,
          popularTerm,
        };
      });

      setPlanStats(stats);
    } catch (err) {
      console.error("Failed to fetch plan stats", err);
    }
  };

  /* =========================
     EDIT HANDLERS
  ========================= */
  const startEdit = (sub) => {
    setEditingId(sub._id);
    setFormData({
      name: sub.name,
      description: sub.description.join("\n"),
      monthlyPrice: sub.monthlyPrice,
      yearlyPrice: sub.yearlyPrice,
      staffLimit: sub.staffLimit,
    });
  };

  const cancelEdit = () => {
    setEditingId(null);
    setFormData({});
  };

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const saveChanges = async (id) => {
    // Validation
    if (!formData.name || !formData.description) {
      alert("Name and description are required");
      return;
    }

    if (formData.monthlyPrice < 0 || formData.yearlyPrice < 0) {
      alert("Prices must be positive");
      return;
    }

    if (formData.staffLimit < 0) {
      alert("Staff limit must be positive");
      return;
    }

    try {
      const payload = {
        ...formData,
        description: formData.description
          .split("\n")
          .map((d) => d.trim())
          .filter(Boolean),
      };

      const res = await fetch(`${BASE_URL}/subscriptions/${id}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${localStorage.getItem("token")}`,
        },
        body: JSON.stringify(payload),
      });

      if (!res.ok) throw new Error("Update failed");

      const updated = await res.json();

      setSubs((prev) =>
        prev.map((s) => (s._id === id ? updated : s))
      );

      setToast("Subscription updated successfully");
      setEditingId(null);

      setTimeout(() => setToast(null), 3000);
    } catch (err) {
      alert(err.message);
    }
  };

  /* =========================
     CREATE PLAN
  ========================= */
  const createPlan = async () => {
    // Validation
    if (!formData.name || !formData.description) {
      alert("Name and description are required");
      return;
    }

    if (formData.monthlyPrice < 0 || formData.yearlyPrice < 0) {
      alert("Prices must be positive");
      return;
    }

    if (formData.staffLimit < 0) {
      alert("Staff limit must be positive");
      return;
    }

    try {
      const payload = {
        ...formData,
        description: formData.description
          .split("\n")
          .map((d) => d.trim())
          .filter(Boolean),
      };

      const res = await fetch(`${BASE_URL}/subscriptions`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${localStorage.getItem("token")}`,
        },
        body: JSON.stringify(payload),
      });

      if (!res.ok) throw new Error("Create failed");

      const newSub = await res.json();
      setSubs((prev) => [...prev, newSub]);

      setToast("Subscription plan created successfully");
      setShowCreateForm(false);
      setFormData({});

      setTimeout(() => setToast(null), 3000);
    } catch (err) {
      alert(err.message);
    }
  };

  /* =========================
     DELETE PLAN
  ========================= */
  const deletePlan = async (id) => {
    const stats = planStats[id];

    if (stats && stats.subscribers > 0) {
      alert(`Cannot delete plan with ${stats.subscribers} active subscribers`);
      return;
    }

    try {
      const res = await fetch(`${BASE_URL}/subscriptions/${id}`, {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${localStorage.getItem("token")}`,
        },
      });

      if (!res.ok) throw new Error("Delete failed");

      setSubs((prev) => prev.filter((s) => s._id !== id));
      setToast("Subscription plan deleted successfully");
      setDeleteConfirm(null);

      setTimeout(() => setToast(null), 3000);
    } catch (err) {
      alert(err.message);
    }
  };

  /* =========================
     DUPLICATE PLAN
  ========================= */
  const duplicatePlan = (sub) => {
    setShowCreateForm(true);
    setFormData({
      name: `${sub.name} (Copy)`,
      description: sub.description.join("\n"),
      monthlyPrice: sub.monthlyPrice,
      yearlyPrice: sub.yearlyPrice,
      staffLimit: sub.staffLimit,
    });
  };

  /* =========================
     RENDER
  ========================= */
  return (
    <div className="ms-page">
      <div className="ms-header">
        <h2 className="ms-title">Manage Subscriptions</h2>
        <button
          className="ms-create-btn"
          onClick={() => {
            setShowCreateForm(true);
            setFormData({
              name: "",
              description: "",
              monthlyPrice: 0,
              yearlyPrice: 0,
              staffLimit: 1,
            });
          }}
        >
          + Create New Plan
        </button>
      </div>

      {/* Create Form */}
      {showCreateForm && (
        <div className="ms-create-form">
          <h3>Create New Subscription Plan</h3>

          <label>Plan Name</label>
          <input
            name="name"
            value={formData.name || ""}
            onChange={handleChange}
            className="ms-input"
            placeholder="e.g., Premium Plan"
          />

          <label>Description (one feature per line)</label>
          <textarea
            name="description"
            value={formData.description || ""}
            onChange={handleChange}
            rows={4}
            className="ms-textarea"
            placeholder="Feature 1&#10;Feature 2&#10;Feature 3"
          />

          <div className="ms-grid">
            <div>
              <label>Monthly Price (₹)</label>
              <input
                name="monthlyPrice"
                type="number"
                value={formData.monthlyPrice || 0}
                onChange={handleChange}
                className="ms-input"
              />
            </div>

            <div>
              <label>Yearly Price (₹)</label>
              <input
                name="yearlyPrice"
                type="number"
                value={formData.yearlyPrice || 0}
                onChange={handleChange}
                className="ms-input"
              />
            </div>

            <div>
              <label>Staff Limit</label>
              <input
                name="staffLimit"
                type="number"
                value={formData.staffLimit || 1}
                onChange={handleChange}
                className="ms-input"
              />
            </div>
          </div>

          <div className="ms-actions">
            <button className="ms-btn ms-save" onClick={createPlan}>
              Create Plan
            </button>
            <button
              className="ms-btn ms-cancel"
              onClick={() => {
                setShowCreateForm(false);
                setFormData({});
              }}
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* Existing Plans */}
      <div className="ms-plans-grid">
        {subs.map((sub, index) => {
          const isEditing = editingId === sub._id;
          const stats = planStats[sub._id] || { subscribers: 0, revenue: 0, popularTerm: "—" };

          return (
            <div
              key={sub._id}
              className={`ms-card ms-card-${index % 3}`}
            >
              <div className="ms-card-header">
                <span className="ms-icon">💳</span>

                {isEditing ? (
                  <input
                    name="name"
                    value={formData.name}
                    onChange={handleChange}
                    className="ms-input ms-title-input"
                  />
                ) : (
                  <h3>{sub.name}</h3>
                )}
              </div>

              {/* Stats */}
              {!isEditing && (
                <div className="ms-stats">
                  <div className="ms-stat">
                    <span className="ms-stat-label">Subscribers</span>
                    <span className="ms-stat-value">{stats.subscribers}</span>
                  </div>
                  <div className="ms-stat">
                    <span className="ms-stat-label">Revenue</span>
                    <span className="ms-stat-value">₹{stats.revenue}</span>
                  </div>
                  <div className="ms-stat">
                    <span className="ms-stat-label">Popular Term</span>
                    <span className="ms-stat-value">{stats.popularTerm}</span>
                  </div>
                </div>
              )}

              {/* Description */}
              <div className="ms-section">
                <label>Description</label>
                {isEditing ? (
                  <textarea
                    name="description"
                    value={formData.description}
                    onChange={handleChange}
                    rows={4}
                    className="ms-textarea"
                  />
                ) : (
                  <ul>
                    {sub.description.map((d, i) => (
                      <li key={i}>{d}</li>
                    ))}
                  </ul>
                )}
              </div>

              {/* Pricing */}
              <div className="ms-grid">
                <div>
                  <label>Monthly Price</label>
                  {isEditing ? (
                    <input
                      name="monthlyPrice"
                      type="number"
                      value={formData.monthlyPrice}
                      onChange={handleChange}
                      className="ms-input"
                    />
                  ) : (
                    <p>₹{sub.monthlyPrice}</p>
                  )}
                </div>

                <div>
                  <label>Yearly Price</label>
                  {isEditing ? (
                    <input
                      name="yearlyPrice"
                      type="number"
                      value={formData.yearlyPrice}
                      onChange={handleChange}
                      className="ms-input"
                    />
                  ) : (
                    <p>₹{sub.yearlyPrice}</p>
                  )}
                </div>

                <div>
                  <label>Staff Limit</label>
                  {isEditing ? (
                    <input
                      name="staffLimit"
                      type="number"
                      value={formData.staffLimit}
                      onChange={handleChange}
                      className="ms-input"
                    />
                  ) : (
                    <p>{sub.staffLimit} users</p>
                  )}
                </div>
              </div>

              {/* Actions */}
              <div className="ms-actions">
                {isEditing ? (
                  <>
                    <button
                      className="ms-btn ms-save"
                      onClick={() => saveChanges(sub._id)}
                    >
                      Save
                    </button>
                    <button
                      className="ms-btn ms-cancel"
                      onClick={cancelEdit}
                    >
                      Cancel
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      className="ms-btn ms-edit"
                      onClick={() => startEdit(sub)}
                    >
                      Edit
                    </button>
                    <button
                      className="ms-btn ms-duplicate"
                      onClick={() => duplicatePlan(sub)}
                    >
                      Duplicate
                    </button>
                    <button
                      className="ms-btn ms-delete"
                      onClick={() => setDeleteConfirm(sub._id)}
                    >
                      Delete
                    </button>
                  </>
                )}
              </div>

              {/* Delete Confirmation */}
              {deleteConfirm === sub._id && (
                <div className="ms-delete-confirm">
                  <p>Are you sure you want to delete this plan?</p>
                  <div className="ms-delete-actions">
                    <button
                      className="ms-btn ms-delete-yes"
                      onClick={() => deletePlan(sub._id)}
                    >
                      Yes, Delete
                    </button>
                    <button
                      className="ms-btn ms-cancel"
                      onClick={() => setDeleteConfirm(null)}
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Toast */}
      {toast && <div className="ms-toast">{toast}</div>}
    </div>
  );
}
