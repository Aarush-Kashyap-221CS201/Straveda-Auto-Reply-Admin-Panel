import { useEffect, useMemo, useState } from "react";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
} from "recharts";
import "../styles/Analytics.css";

const BASE_URL = import.meta.env.VITE_BASE_URL;

const PIE_COLORS = ["#6366f1", "#22c55e", "#f59e0b", "#ef4444", "#8b5cf6", "#ec4899"];

export default function Analytics() {
  const [users, setUsers] = useState([]);
  const [payments, setPayments] = useState([]);
  const [subscriptions, setSubscriptions] = useState([]);
  const [loading, setLoading] = useState(true);

  /* =========================
     FETCH DATA
  ========================= */
  useEffect(() => {
    const fetchData = async () => {
      try {
        const [usersRes, paymentsRes, subsRes] = await Promise.all([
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
          fetch(`${BASE_URL}/subscriptions`, {
            headers: {
              Authorization: `Bearer ${localStorage.getItem("token")}`,
            },
          }),
        ]);

        const usersData = usersRes.ok ? await usersRes.json() : null;
        const paymentsData = paymentsRes.ok ? await paymentsRes.json() : [];
        const subsData = subsRes.ok ? await subsRes.json() : [];

        if (usersData && usersData.users) setUsers(usersData.users);
        if (Array.isArray(paymentsData)) setPayments(paymentsData);
        if (Array.isArray(subsData)) setSubscriptions(subsData);
      } catch (err) {
        console.error("Analytics fetch failed", err);
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, []);

  /* =========================
     STATS
  ========================= */
  const totalAdmins = users.filter((u) => u.role === "super_admin").length;
  const totalRegistered = users.length;
  const activeUsers = users.filter((u) => !u.isSuspended).length;
  const suspendedUsers = users.filter((u) => u.isSuspended).length;

  const totalRevenue = useMemo(() => {
    return payments.reduce((sum, p) => sum + (p.amount || 0), 0);
  }, [payments]);

  const activeSubscriptions = users.filter((u) => {
    if (!u.validTill) return false;
    const endDate = new Date(u.validTill);
    const today = new Date();
    return endDate > today;
  }).length;

  const expiredSubscriptions = users.filter((u) => {
    if (!u.validTill) return false;
    const endDate = new Date(u.validTill);
    const today = new Date();
    return endDate <= today;
  }).length;

  /* =========================
     SUBSCRIPTION DISTRIBUTION
  ========================= */
  const subscriptionDistribution = useMemo(() => {
    const distribution = {};

    subscriptions.forEach((sub) => {
      const count = users.filter((u) => u.subscriptionId === sub._id).length;
      if (count > 0) {
        distribution[sub.name] = count;
      }
    });

    return Object.entries(distribution).map(([name, value]) => ({
      name,
      value,
    }));
  }, [users, subscriptions]);

  /* =========================
     USER GROWTH TREND
  ========================= */
  const userGrowthTrend = useMemo(() => {
    const sortedUsers = [...users].sort(
      (a, b) => new Date(a.createdAt) - new Date(b.createdAt)
    );

    const data = [];
    let cumulative = 0;

    // Group by month
    const monthlyData = {};
    sortedUsers.forEach((u) => {
      const date = new Date(u.createdAt);
      const key = `${date.getFullYear()}-${date.getMonth()}`;
      const label = date.toLocaleString("en-US", {
        month: "short",
        year: "numeric",
      });

      if (!monthlyData[key]) {
        monthlyData[key] = { label, count: 0 };
      }
      monthlyData[key].count += 1;
    });

    Object.values(monthlyData).forEach((item) => {
      cumulative += item.count;
      data.push({
        month: item.label,
        users: cumulative,
      });
    });

    return data.slice(-12); // Last 12 months
  }, [users]);

  /* =========================
     SUBSCRIPTION EXPIRY TIMELINE
  ========================= */
  const expiryTimeline = useMemo(() => {
    const timeline = {
      "This Week": 0,
      "This Month": 0,
      "Next Month": 0,
      "Later": 0,
    };

    const today = new Date();
    const oneWeek = new Date(today.getTime() + 7 * 24 * 60 * 60 * 1000);
    const oneMonth = new Date(today.getTime() + 30 * 24 * 60 * 60 * 1000);
    const twoMonths = new Date(today.getTime() + 60 * 24 * 60 * 60 * 1000);

    users.forEach((u) => {
      if (!u.validTill) return;
      const endDate = new Date(u.validTill);

      if (endDate < today) return; // Skip expired

      if (endDate <= oneWeek) {
        timeline["This Week"] += 1;
      } else if (endDate <= oneMonth) {
        timeline["This Month"] += 1;
      } else if (endDate <= twoMonths) {
        timeline["Next Month"] += 1;
      } else {
        timeline["Later"] += 1;
      }
    });

    return Object.entries(timeline).map(([name, value]) => ({
      name,
      value,
    }));
  }, [users]);

  /* =========================
     LAST 30 DAYS REGISTRATIONS
  ========================= */
  const last30DaysData = useMemo(() => {
    const today = new Date();
    const data = [];

    for (let i = 29; i >= 0; i--) {
      const d = new Date(today);
      d.setDate(today.getDate() - i);

      const label = d.toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
      });

      const count = users.filter((u) => {
        const created = new Date(u.createdAt);
        return created.toDateString() === d.toDateString();
      }).length;

      data.push({ date: label, registrations: count });
    }

    return data;
  }, [users]);

  /* =========================
     REVENUE CHARTS
  ========================= */
  const revenueByPlan = useMemo(() => {
    const map = {};

    payments.forEach((p) => {
      if (!map[p.subscriptionName]) {
        map[p.subscriptionName] = 0;
      }
      map[p.subscriptionName] += p.amount;
    });

    return Object.entries(map).map(([name, value]) => ({
      name,
      value,
    }));
  }, [payments]);

  const revenueByTerm = useMemo(() => {
    const map = { monthly: 0, yearly: 0 };

    payments.forEach((p) => {
      if (p.term === "monthly") map.monthly += p.amount;
      if (p.term === "yearly") map.yearly += p.amount;
    });

    return [
      { name: "Monthly", value: map.monthly },
      { name: "Yearly", value: map.yearly },
    ];
  }, [payments]);

  if (loading) {
    return <p className="analytics-loading">Loading analytics...</p>;
  }

  return (
    <div className="analytics-page">
      <h2 className="analytics-title">Overall Analytics</h2>

      {/* =========================
         STATS CARDS
      ========================= */}
      <div className="analytics-stats-grid">
        <div className="analytics-card analytics-card-green">
          <span className="analytics-icon">💰</span>
          <h3>₹{totalRevenue.toLocaleString()}</h3>
          <p>Total Revenue</p>
        </div>

        <div className="analytics-card analytics-card-purple">
          <span className="analytics-icon">🛡️</span>
          <h3>{totalAdmins}</h3>
          <p>Total Admins</p>
        </div>

        <div className="analytics-card analytics-card-blue">
          <span className="analytics-icon">📊</span>
          <h3>{totalRegistered}</h3>
          <p>Total Registered</p>
        </div>

        <div className="analytics-card analytics-card-teal">
          <span className="analytics-icon">✅</span>
          <h3>{activeUsers}</h3>
          <p>Active Users</p>
        </div>

        <div className="analytics-card analytics-card-red">
          <span className="analytics-icon">⛔</span>
          <h3>{suspendedUsers}</h3>
          <p>Suspended Users</p>
        </div>

        <div className="analytics-card analytics-card-yellow">
          <span className="analytics-icon">📅</span>
          <h3>{activeSubscriptions}</h3>
          <p>Active Subscriptions</p>
        </div>

        <div className="analytics-card analytics-card-gray">
          <span className="analytics-icon">⏰</span>
          <h3>{expiredSubscriptions}</h3>
          <p>Expired Subscriptions</p>
        </div>
      </div>

      {/* =========================
         REGISTRATION CHARTS
      ========================= */}
      <div className="analytics-charts-grid">
        <div className="analytics-chart-card">
          <h4>Registrations – Last 30 Days</h4>

          <ResponsiveContainer width="100%" height={260}>
            <LineChart data={last30DaysData}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="date" />
              <YAxis allowDecimals={false} />
              <Tooltip />
              <Line
                type="monotone"
                dataKey="registrations"
                stroke="#6366f1"
                strokeWidth={3}
                dot={{ r: 3 }}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>

        <div className="analytics-chart-card">
          <h4>User Growth Trend</h4>

          <ResponsiveContainer width="100%" height={260}>
            <LineChart data={userGrowthTrend}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="month" />
              <YAxis allowDecimals={false} />
              <Tooltip />
              <Line
                type="monotone"
                dataKey="users"
                stroke="#22c55e"
                strokeWidth={3}
                dot={{ r: 4 }}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* =========================
         SUBSCRIPTION CHARTS
      ========================= */}
      <div className="analytics-charts-grid">
        <div className="analytics-chart-card">
          <h4>Subscription Plan Distribution</h4>

          <ResponsiveContainer width="100%" height={260}>
            <PieChart>
              <Pie
                data={subscriptionDistribution}
                dataKey="value"
                nameKey="name"
                outerRadius={90}
                label
              >
                {subscriptionDistribution.map((_, i) => (
                  <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                ))}
              </Pie>
              <Tooltip />
            </PieChart>
          </ResponsiveContainer>
        </div>

        <div className="analytics-chart-card">
          <h4>Subscription Expiry Timeline</h4>

          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={expiryTimeline}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="name" />
              <YAxis allowDecimals={false} />
              <Tooltip />
              <Bar dataKey="value" fill="#f59e0b" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* =========================
         REVENUE CHARTS
      ========================= */}
      <div className="analytics-charts-grid">
        <div className="analytics-chart-card">
          <h4>Revenue by Subscription Plan</h4>

          <ResponsiveContainer width="100%" height={260}>
            <PieChart>
              <Pie
                data={revenueByPlan}
                dataKey="value"
                nameKey="name"
                outerRadius={90}
                label
              >
                {revenueByPlan.map((_, i) => (
                  <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                ))}
              </Pie>
              <Tooltip />
            </PieChart>
          </ResponsiveContainer>
        </div>

        <div className="analytics-chart-card">
          <h4>Revenue by Billing Term</h4>

          <ResponsiveContainer width="100%" height={260}>
            <PieChart>
              <Pie
                data={revenueByTerm}
                dataKey="value"
                nameKey="name"
                outerRadius={90}
                label
              >
                <Cell fill="#6366f1" />
                <Cell fill="#f59e0b" />
              </Pie>
              <Tooltip />
            </PieChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}
