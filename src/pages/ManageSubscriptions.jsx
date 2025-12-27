import { useEffect, useState } from "react";
import "../styles/ManageSubscriptions.css";

const BASE_URL = import.meta.env.VITE_BASE_URL;

export default function ManageSubscriptions() {
  const [subs, setSubs] = useState([]);
  const [editingId, setEditingId] = useState(null);
  const [formData, setFormData] = useState({});
  const [toast, setToast] = useState(null);

  /* =========================
     FETCH SUBSCRIPTIONS
  ========================= */
  useEffect(() => {
    const fetchSubs = async () => {
      try {
        const res = await fetch(`${BASE_URL}/subscriptions`, {
          headers: {
            Authorization: `Bearer ${localStorage.getItem("token")}`,
          },
        });
        const data = await res.json();
        setSubs(data);
      } catch (err) {
        console.error("Failed to fetch subscriptions", err);
      }
    };

    fetchSubs();
  }, []);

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
     RENDER
  ========================= */
  return (
    <div className="ms-page">
      <h2 className="ms-title">Manage Subscriptions</h2>

      {subs.map((sub, index) => {
        const isEditing = editingId === sub._id;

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
                <button
                  className="ms-btn ms-edit"
                  onClick={() => startEdit(sub)}
                >
                  Edit
                </button>
              )}
            </div>
          </div>
        );
      })}

      {/* Toast */}
      {toast && <div className="ms-toast">{toast}</div>}
    </div>
  );
}
