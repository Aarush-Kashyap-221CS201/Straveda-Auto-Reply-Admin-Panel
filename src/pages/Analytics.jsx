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

const PIE_COLORS = ["#6366f1", "#22c55e", "#f59e0b", "#ef4444"];

export default function Analytics() {
  const [users, setUsers] = useState([]);
  const [payments, setPayments] = useState([]);
  const [loading, setLoading] = useState(true);

  /* =========================
     FETCH DATA
  ========================= */
  useEffect(() => {
    const fetchData = async () => {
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

        setUsers(usersData.users);
        setPayments(paymentsData);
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
  const totalAdmins = users.filter((u) => u.role === "admin").length;
  const totalRegistered = users.length;

  const totalRevenue = useMemo(() => {
    return payments.reduce((sum, p) => sum + (p.amount || 0), 0);
  }, [payments]);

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
     MONTHLY REGISTRATIONS
  ========================= */
  const monthlyData = useMemo(() => {
    const map = {};

    users.forEach((u) => {
      const d = new Date(u.createdAt);
      const key = `${d.getFullYear()}-${d.getMonth()}`;

      if (!map[key]) {
        map[key] = {
          label: d.toLocaleString("en-US", {
            month: "short",
            year: "numeric",
          }),
          count: 0,
        };
      }
      map[key].count += 1;
    });

    return Object.values(map).slice(-6);
  }, [users]);

  /* =========================
     REVENUE CHART DATA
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
          <p>Total Revenue</p>
          <h3>₹{totalRevenue}</h3>
        </div>

        <div className="analytics-card analytics-card-purple">
          <span className="analytics-icon">🛡️</span>
          <p>Total Admins</p>
          <h3>{totalAdmins}</h3>
        </div>

        <div className="analytics-card analytics-card-blue">
          <span className="analytics-icon">📊</span>
          <p>Total Registered</p>
          <h3>{totalRegistered}</h3>
        </div>
      </div>

      {/* =========================
         EXISTING CHARTS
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
          <h4>Monthly Registrations</h4>

          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={monthlyData}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="label" />
              <YAxis allowDecimals={false} />
              <Tooltip />
              <Bar dataKey="count" fill="#22c55e" radius={[6, 6, 0, 0]} />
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
