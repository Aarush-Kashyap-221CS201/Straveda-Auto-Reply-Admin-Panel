import { useEffect, useMemo, useState } from "react";
import "../styles/Users.css";

const BASE_URL = import.meta.env.VITE_BASE_URL;

export default function Users() {
  /* =========================
     TABS STATE
  ========================= */
  const [activeTab, setActiveTab] = useState("all"); // "all", "tenant_admin", "user", "staff_view"
  const [selectedTenant, setSelectedTenant] = useState(null);

  /* =========================
     TABLE STATE
  ========================= */
  const [users, setUsers] = useState([]);
  const [totalCount, setTotalCount] = useState(0);
  const [tableLoading, setTableLoading] = useState(true);
  const [subscriptionMap, setSubscriptionMap] = useState({});
  const [allSubscriptions, setAllSubscriptions] = useState([]);
  const [tenantMap, setTenantMap] = useState({}); // Map tenant IDs to names

  /* =========================
     METRICS STATE (GLOBAL)
  ========================= */
  const [metricsLoading, setMetricsLoading] = useState(true);
  const [totalUsers, setTotalUsers] = useState(null);
  const [activeUsers, setActiveUsers] = useState(null);
  const [filteredActiveCount, setFilteredActiveCount] = useState(0); // Active count for current filters
  const [categoryTotalCount, setCategoryTotalCount] = useState(0); // Total count for current category (ignoring search active filters)

  /* =========================
     UI STATE
  ========================= */
  const [search, setSearch] = useState("");
  const [sortKey, setSortKey] = useState("createdAt");
  const [sortOrder, setSortOrder] = useState("desc");
  const [pageSize, setPageSize] = useState(10);
  const [page, setPage] = useState(1);

  /* =========================
     FILTER STATE
  ========================= */
  const [filterPlan, setFilterPlan] = useState("");
  const [filterTerm, setFilterTerm] = useState("");
  const [filterStatus, setFilterStatus] = useState("");

  /* =========================
     FETCH SUBSCRIPTIONS
  ========================= */
  useEffect(() => {
    const fetchSubscriptions = async () => {
      try {
        const res = await fetch(`${BASE_URL}/subscriptions`, {
          headers: {
            Authorization: `Bearer ${localStorage.getItem("token")}`,
          },
        });
        const data = await res.json();
        setAllSubscriptions(data);
      } catch (err) {
        console.error("Failed to fetch subscriptions", err);
      }
    };

    fetchSubscriptions();
  }, []);

  /* =========================
     FETCH METRICS (BACKGROUND)
  ========================= */
  useEffect(() => {
    const fetchMetrics = async () => {
      try {
        const res = await fetch(
          `${BASE_URL}/users?limit=0`, // Get stats for ALL users
          {
            headers: {
              Authorization: `Bearer ${localStorage.getItem("token")}`,
            },
          }
        );

        const data = await res.json();

        setTotalUsers(data.total);
        setActiveUsers(
          data.users.filter((u) => !u.isSuspended).length
        );
      } catch (err) {
        console.error("Failed to fetch user metrics", err);
      } finally {
        setMetricsLoading(false);
      }
    };

    fetchMetrics();
  }, []);

  /* =========================
     FETCH TABLE DATA
  ========================= */
  useEffect(() => {
    const fetchUsers = async () => {
      setTableLoading(true);

      try {
        const queryParams = {
          page,
          limit: pageSize,
          sortKey,
          sortOrder,
          search,
        };

        // Dynamic Query based on Tab
        if (activeTab === "tenant_admin") {
          queryParams.role = "tenant_admin";
        } else if (activeTab === "user") {
          queryParams.role = "user";
        } else if (activeTab === "staff_view" && selectedTenant) {
          queryParams.tenantId = selectedTenant._id;
          // Exclude the admin, only show staff
          queryParams.role = "tenant_staff";
        } else if (activeTab === "staff_list") {
          // Show all staff members across all tenants
          queryParams.role = "tenant_staff";
        }

        // Add filter parameters to backend query
        if (filterPlan) {
          queryParams.subscriptionId = filterPlan;
        }
        if (filterTerm) {
          queryParams.subscriptionTerm = filterTerm;
        }
        if (filterStatus) {
          queryParams.status = filterStatus;
        }

        const params = new URLSearchParams(queryParams);

        const res = await fetch(
          `${BASE_URL}/users?${params.toString()}`,
          {
            headers: {
              Authorization: `Bearer ${localStorage.getItem("token")}`,
            },
          }
        );

        const data = await res.json();

        setUsers(data.users);
        setTotalCount(data.total);


        // Calculate active count from the full filtered dataset (IGNORING SEARCH)
        // Build query params without pagination AND without search
        // This ensures stats cards show "Total in Category" even when searching specific user
        const activeCountParams = {}; // Empty init (no search)

        // Add the same filters as main query
        if (activeTab === "tenant_admin") {
          activeCountParams.role = "tenant_admin";
        } else if (activeTab === "user") {
          activeCountParams.role = "user";
        } else if (activeTab === "staff_view" && selectedTenant) {
          activeCountParams.tenantId = selectedTenant._id;
          activeCountParams.role = "tenant_staff";
        } else if (activeTab === "staff_list") {
          activeCountParams.role = "tenant_staff";
        }

        if (filterPlan) {
          activeCountParams.subscriptionId = filterPlan;
        }
        if (filterTerm) {
          activeCountParams.subscriptionTerm = filterTerm;
        }
        if (filterStatus) {
          activeCountParams.status = filterStatus;
        }

        const activeParams = new URLSearchParams(activeCountParams);


        const activeCountRes = await fetch(
          `${BASE_URL}/users?${activeParams.toString()}&limit=0`,
          {
            headers: {
              Authorization: `Bearer ${localStorage.getItem("token")}`,
            },
          }
        );
        const activeCountData = await activeCountRes.json();

        // Use total from this un-searched query for the "Total in Category" stat
        setCategoryTotalCount(activeCountData.total);

        setFilteredActiveCount(
          activeCountData.users.filter((u) => !u.isSuspended).length
        );
      } catch (err) {
        console.error("Failed to fetch users", err);
      } finally {
        setTableLoading(false);
      }
    };

    fetchUsers();
  }, [page, pageSize, sortKey, sortOrder, search, activeTab, selectedTenant, filterPlan, filterTerm, filterStatus]);

  useEffect(() => {
    const fetchSubscriptions = async () => {
      const idsToFetch = [
        ...new Set(
          users
            .map((u) => u.subscriptionId)
            .filter((id) => id && !subscriptionMap[id])
        ),
      ];

      if (idsToFetch.length === 0) return;

      try {
        const results = await Promise.all(
          idsToFetch.map((id) =>
            fetch(`${BASE_URL}/subscriptions/${id}`, {
              headers: {
                Authorization: `Bearer ${localStorage.getItem("token")}`,
              },
            }).then((res) => res.json())
          )
        );

        const map = {};
        results.forEach((sub) => {
          if (sub && sub._id) {
            map[sub._id] = sub.name;
          }
        });

        setSubscriptionMap((prev) => ({ ...prev, ...map }));
      } catch (err) {
        console.error("Failed to fetch subscriptions", err);
      }
    };

    fetchSubscriptions();
  }, [users]);

  /* =========================
     FETCH TENANT NAMES
  ========================= */
  useEffect(() => {
    const fetchTenants = async () => {
      const idsToFetch = [
        ...new Set(
          users
            .map((u) => u.tenantId)
            .filter((id) => id && !tenantMap[id])
        ),
      ];

      if (idsToFetch.length === 0) return;

      try {
        const results = await Promise.all(
          idsToFetch.map((id) =>
            fetch(`${BASE_URL}/tenants/${id}`, {
              headers: {
                Authorization: `Bearer ${localStorage.getItem("token")}`,
              },
            }).then((res) => res.json())
          )
        );

        const map = {};
        results.forEach((tenant) => {
          if (tenant && tenant._id) {
            map[tenant._id] = tenant.name;
          }
        });

        setTenantMap((prev) => ({ ...prev, ...map }));
      } catch (err) {
        console.error("Failed to fetch tenants", err);
      }
    };

    fetchTenants();
  }, [users]);


  /* =========================
     HELPER FUNCTIONS
  ========================= */
  const calculateStartDate = (validTill, term) => {
    if (!validTill || !term) return null;
    const endDate = new Date(validTill);
    const startDate = new Date(endDate);

    if (term === "monthly") {
      startDate.setMonth(endDate.getMonth() - 1);
    } else if (term === "yearly") {
      startDate.setFullYear(endDate.getFullYear() - 1);
    }

    return startDate;
  };

  const calculateDaysRemaining = (validTill) => {
    if (!validTill) return null;
    const today = new Date();
    const endDate = new Date(validTill);
    const diffTime = endDate - today;
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    return diffDays;
  };

  const getDaysRemainingClass = (days) => {
    if (days === null) return "";
    if (days < 0) return "users-days-expired";
    if (days < 7) return "users-days-critical";
    if (days < 30) return "users-days-warning";
    return "users-days-good";
  };

  /* =========================
     FILTERED USERS (Removed - now handled by backend)
  ========================= */
  // Filters are now applied via backend API, so we use 'users' directly

  /* =========================
     DERIVED
  ========================= */
  const totalPages = Math.ceil(totalCount / pageSize);

  const getSortIcon = (key) => {
    if (sortKey !== key) return "↕";
    return sortOrder === "asc" ? "↑" : "↓";
  };

  const handleSort = (key) => {
    if (sortKey === key) {
      setSortOrder((o) => (o === "asc" ? "desc" : "asc"));
    } else {
      setSortKey(key);
      setSortOrder("asc");
    }
    setPage(1);
  };

  const getSimplePages = () => {
    const pages = [];
    if (page > 1) pages.push(page - 1);
    pages.push(page);
    if (page < totalPages) pages.push(page + 1);
    return pages;
  };

  /* =========================
     ACTIONS
  ========================= */
  const toggleSuspend = async (user) => {
    const action = user.isSuspended ? "activate" : "suspend";

    try {
      const res = await fetch(
        `${BASE_URL}/users/${user._id}/${action}`,
        {
          method: "PATCH",
          headers: {
            Authorization: `Bearer ${localStorage.getItem("token")}`,
          },
        }
      );

      const data = await res.json();
      if (!res.ok) throw new Error(data.error);

      setUsers((prev) =>
        prev.map((u) =>
          u._id === user._id
            ? { ...u, isSuspended: !u.isSuspended }
            : u
        )
      );

      // update global metric optimistically
      setActiveUsers((prev) =>
        user.isSuspended ? prev + 1 : prev - 1
      );
    } catch (err) {
      alert(err.message || "Action failed");
    }
  };

  const viewStaff = (adminUser) => {
    // For tenant_admin, their tenantId field points to the Tenant document
    // We need to filter staff by this tenantId
    if (adminUser.tenantId) {
      // tenantId might be populated as object or just ID string
      const tId = typeof adminUser.tenantId === 'object' ? adminUser.tenantId._id : adminUser.tenantId;
      setSelectedTenant({
        _id: tId,
        name: adminUser.name,
        adminName: adminUser.name
      });
      setActiveTab("staff_view");
      setPage(1);
      setSearch(""); // Clear search when entering staff view
    } else {
      alert("This user is not associated with any tenant.");
    }
  };

  const goBackToAdmins = () => {
    setActiveTab("tenant_admin");
    setSelectedTenant(null);
    setPage(1);
  };

  const switchTab = (tab) => {
    setActiveTab(tab);
    setPage(1);
    setSearch("");
    // Clear filters when switching tabs
    setFilterPlan("");
    setFilterTerm("");
    setFilterStatus("");
  };

  /* =========================
     EXPORT TO CSV
  ========================= */
  const exportToCSV = () => {
    const headers = ["Name", "Username", "Role", "Subscription", "Term", "Start Date", "End Date", "Days Remaining", "Status"];
    const rows = users.map((u) => {
      const startDate = calculateStartDate(u.validTill, u.subscriptionTerm);
      const daysRemaining = calculateDaysRemaining(u.validTill);

      return [
        u.name,
        u.username,
        u.role,
        u.subscriptionId ? subscriptionMap[u.subscriptionId] || "Loading..." : "—",
        u.subscriptionTerm || "—",
        startDate ? startDate.toLocaleDateString() : "—",
        u.validTill ? new Date(u.validTill).toLocaleDateString() : "—",
        daysRemaining !== null ? daysRemaining : "—",
        u.isSuspended ? "Suspended" : "Active"
      ];
    });

    const csvContent = [
      headers.join(","),
      ...rows.map(row => row.map(cell => `"${cell}"`).join(","))
    ].join("\n");

    const blob = new Blob([csvContent], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `users-export-${new Date().toISOString().split("T")[0]}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  /* =========================
     RENDER
  ========================= */
  return (
    <div className="users-page">
      <div className="users-header-row">
        {activeTab === "staff_view" ? (
          <div className="users-drilldown-header">
            <button className="users-back-btn" onClick={goBackToAdmins}>
              ← Back
            </button>
            <h2 className="users-title">
              Staff for: <span className="highlight-tenant">{selectedTenant?.adminName}</span>
            </h2>
          </div>
        ) : (
          <h2 className="users-title">User Management</h2>
        )}
      </div>

      {/* Stats (Dynamic based on current view/filters) */}
      <div className="users-stats">
        <div className="users-stat-card users-stat-total">
          <p>Total {activeTab === "tenant_admin" ? "Admins" : activeTab === "staff_view" ? "Staff" : activeTab === "staff_list" ? "Staff" : "Users"}</p>
          <h3>{tableLoading ? "—" : categoryTotalCount}</h3>
        </div>

        <div className="users-stat-card users-stat-active">
          <p>Active</p>
          <h3>{tableLoading ? "—" : filteredActiveCount}</h3>
        </div>
      </div>

      {/* Controls */}
      <div className="users-controls">
        {/* View Switcher (Formerly Tabs) */}
        {activeTab !== "staff_view" && (
          <select
            className="users-filter users-view-select"
            value={activeTab}
            onChange={(e) => switchTab(e.target.value)}
          >
            <option value="all">All Users</option>
            <option value="tenant_admin">Business Owners</option>
            <option value="user">Independent Users</option>
            <option value="staff_list">Staff List</option>
          </select>
        )}

        <input
          className="users-search"
          placeholder="Search by name or username"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(1);
          }}
        />

        <select
          className="users-filter"
          value={filterPlan}
          onChange={(e) => setFilterPlan(e.target.value)}
        >
          <option value="">All Plans</option>
          {allSubscriptions.map((sub) => (
            <option key={sub._id} value={sub._id}>
              {sub.name}
            </option>
          ))}
        </select>

        <select
          className="users-filter"
          value={filterTerm}
          onChange={(e) => setFilterTerm(e.target.value)}
        >
          <option value="">All Terms</option>
          <option value="monthly">Monthly</option>
          <option value="yearly">Yearly</option>
        </select>

        <select
          className="users-filter"
          value={filterStatus}
          onChange={(e) => setFilterStatus(e.target.value)}
        >
          <option value="">All Status</option>
          <option value="active">Active</option>
          <option value="expiring">Expiring Soon</option>
          <option value="expired">Expired</option>
        </select>

        <button className="users-export-btn" onClick={exportToCSV}>
          Export CSV
        </button>

        <select
          className="users-page-size"
          value={pageSize}
          onChange={(e) => {
            setPageSize(Number(e.target.value));
            setPage(1);
          }}
        >
          <option value={10}>10 / page</option>
          <option value={20}>20 / page</option>
          <option value={50}>50 / page</option>
        </select>
      </div>

      {/* Table */}
      <div className="users-table-wrapper">
        <table className="users-table">
          <thead>
            <tr>
              <th onClick={() => handleSort("name")}>
                Name <span className="users-sort-icon">{getSortIcon("name")}</span>
              </th>
              <th onClick={() => handleSort("username")}>
                Username <span className="users-sort-icon">{getSortIcon("username")}</span>
              </th>
              <th>Role</th>
              {(activeTab === "staff_list" || activeTab === "staff_view") && (
                <th>Business/Tenant</th>
              )}
              <th>
                Subscription
              </th>
              <th>
                Term
              </th>
              <th onClick={() => handleSort("validTill")}>
                End Date <span className="users-sort-icon">{getSortIcon("validTill")}</span>
              </th>
              <th>
                Days Left
              </th>
              <th onClick={() => handleSort("createdAt")}>
                Created At <span className="users-sort-icon">{getSortIcon("createdAt")}</span>
              </th>
              <th>Status</th>
              <th>Action</th>
            </tr>
          </thead>

          <tbody>
            {tableLoading ? (
              <tr>
                <td colSpan="11" className="users-loading">Loading users...</td>
              </tr>
            ) : users.length === 0 ? (
              <tr>
                <td colSpan="11" className="users-empty">No users found</td>
              </tr>
            ) : (
              users.map((u) => {
                const startDate = calculateStartDate(u.validTill, u.subscriptionTerm);
                const daysRemaining = calculateDaysRemaining(u.validTill);

                return (
                  <tr
                    key={u._id}
                    className={u.isSuspended ? "users-row-suspended" : ""}
                  >
                    <td>{u.name}</td>
                    <td>{u.username}</td>
                    <td>
                      <span className="users-role-badge">{u.role}</span>
                    </td>
                    {(activeTab === "staff_list" || activeTab === "staff_view") && (
                      <td>
                        {u.tenantId
                          ? tenantMap[u.tenantId] || "Loading..."
                          : "—"}
                      </td>
                    )}
                    <td>
                      {u.subscriptionId
                        ? subscriptionMap[u.subscriptionId] || "Loading..."
                        : "—"}
                    </td>
                    <td>
                      {u.subscriptionTerm ? (
                        <span className={`users-term-badge users-term-${u.subscriptionTerm}`}>
                          {u.subscriptionTerm === "monthly" ? "Monthly" : "Yearly"}
                        </span>
                      ) : (
                        "—"
                      )}
                    </td>
                    <td>
                      {u.validTill
                        ? new Date(u.validTill).toLocaleDateString()
                        : "—"}
                    </td>
                    <td>
                      {daysRemaining !== null ? (
                        <span className={`users-days-remaining ${getDaysRemainingClass(daysRemaining)}`}>
                          {daysRemaining < 0 ? `Expired ${Math.abs(daysRemaining)}d ago` : `${daysRemaining} days`}
                        </span>
                      ) : (
                        "—"
                      )}
                    </td>
                    <td>{new Date(u.createdAt).toLocaleDateString()}</td>
                    <td>
                      <span
                        className={
                          u.isSuspended
                            ? "users-status users-status-suspended"
                            : "users-status users-status-active"
                        }
                      >
                        {u.isSuspended ? "Suspended" : "Active"}
                      </span>
                    </td>
                    <td>
                      <div className="users-actions-row">
                        {/* SUSPEND/ACTIVATE BUTTON (First) */}
                        <button
                          className={
                            u.isSuspended
                              ? "users-action-btn users-activate-btn"
                              : "users-action-btn users-suspend-btn"
                          }
                          onClick={() => toggleSuspend(u)}
                        >
                          {u.isSuspended ? "Activate" : "Suspend"}
                        </button>

                        {/* VIEW STAFF BUTTON (Only for Tenant Admins, Second) */}
                        {u.role === "tenant_admin" && (
                          <button
                            className="users-action-btn users-view-btn"
                            onClick={() => viewStaff(u)}
                            title="View Staff"
                          >
                            👥 Staff
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      <div className="users-pagination">
        <button disabled={page === 1} onClick={() => setPage(1)} className="navbtn">First</button>
        <button disabled={page === 1} onClick={() => setPage((p) => p - 1)} className="navbtn">Prev</button>

        {page > 2 && <span className="users-page-ellipsis">...</span>}
        {getSimplePages().map((p) => (
          <button
            key={p}
            className={p === page ? "users-page-active" : "users-page-btn"}
            onClick={() => setPage(p)}
          >
            {p}
          </button>
        ))}
        {page < totalPages - 1 && <span className="users-page-ellipsis">...</span>}

        <button disabled={page === totalPages || totalPages === 0} onClick={() => setPage((p) => p + 1)} className="navbtn">Next</button>
        <button disabled={page === totalPages || totalPages === 0} onClick={() => setPage(totalPages)} className="navbtn">Last</button>
      </div>
    </div>
  );
}

