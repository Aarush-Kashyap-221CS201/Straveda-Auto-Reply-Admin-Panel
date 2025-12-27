import { useEffect, useMemo, useState } from "react";
import "../styles/Users.css";

const BASE_URL = import.meta.env.VITE_BASE_URL;

export default function Users() {
  /* =========================
     TABLE STATE
  ========================= */
  const [users, setUsers] = useState([]);
  const [totalCount, setTotalCount] = useState(0);
  const [tableLoading, setTableLoading] = useState(true);
  const [subscriptionMap, setSubscriptionMap] = useState({});

  /* =========================
     METRICS STATE (GLOBAL)
  ========================= */
  const [metricsLoading, setMetricsLoading] = useState(true);
  const [totalUsers, setTotalUsers] = useState(null);
  const [activeUsers, setActiveUsers] = useState(null);

  /* =========================
     UI STATE
  ========================= */
  const [search, setSearch] = useState("");
  const [sortKey, setSortKey] = useState("createdAt");
  const [sortOrder, setSortOrder] = useState("desc");
  const [pageSize, setPageSize] = useState(10);
  const [page, setPage] = useState(1);

  /* =========================
     FETCH METRICS (BACKGROUND)
  ========================= */
  useEffect(() => {
    const fetchMetrics = async () => {
      try {
        const res = await fetch(
          `${BASE_URL}/users?role=user&limit=0`,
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
        const params = new URLSearchParams({
          role: "user",
          page,
          limit: pageSize,
          sortKey,
          sortOrder,
          search,
        });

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
      } catch (err) {
        console.error("Failed to fetch users", err);
      } finally {
        setTableLoading(false);
      }
    };

    fetchUsers();
  }, [page, pageSize, sortKey, sortOrder, search]);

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
     SUSPEND / ACTIVATE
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

  /* =========================
     RENDER
  ========================= */
  return (
    <div className="users-page">
      <h2 className="users-title">Registered Users</h2>

      {/* Stats (Independent) */}
      <div className="users-stats">
        <div className="users-stat-card users-stat-total">
          <p>Total Users</p>
          <h3>{metricsLoading ? "—" : totalUsers}</h3>
        </div>

        <div className="users-stat-card users-stat-active">
          <p>Active Users</p>
          <h3>{metricsLoading ? "—" : activeUsers}</h3>
        </div>
      </div>

      {/* Controls */}
      <div className="users-controls">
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

      {/* Table (UNCHANGED UX) */}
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
              <th>
                Subscription
              </th>
              <th onClick={() => handleSort("validTill")}>
                Valid Till <span className="users-sort-icon">{getSortIcon("validTill")}</span>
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
                <td colSpan="5" className="users-loading">Loading users...</td>
              </tr>
            ) : users.length === 0 ? (
              <tr>
                <td colSpan="5" className="users-empty">No users found</td>
              </tr>
            ) : (
              users.map((u) => (
                <tr
                  key={u._id}
                  className={u.isSuspended ? "users-row-suspended" : ""}
                >
                  <td>{u.name}</td>
                  <td>{u.username}</td>
                  <td>
                    {u.subscriptionId
                      ? subscriptionMap[u.subscriptionId] || "Loading..."
                      : "—"}
                  </td>

                  <td>
                    {u.validTill
                      ? new Date(u.validTill).toLocaleDateString()
                      : "—"}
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
                  </td>
                </tr>
              ))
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
