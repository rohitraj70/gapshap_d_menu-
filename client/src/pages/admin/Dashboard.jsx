import { useEffect, useState } from "react";
import { Tags, UtensilsCrossed, Heart, CheckCircle2, Phone, Power, Save, ClipboardList, Clock3, CircleCheck, CircleX, CalendarRange } from "lucide-react";
import AdminSidebar from "../../components/AdminSidebar";
import { fetchCategories, fetchMenu, fetchCafeSettings, updateCafeSettings, getOrderAnalytics } from "../../services/api";

const emptyOrderStats = {
  total: 0,
  pending: 0,
  confirmed: 0,
  completed: 0,
  declined: 0,
};

const StatCard = ({ icon: Icon, label, value, tint }) => (
  <div className="bg-white rounded-xl2 shadow-card p-4 sm:p-5 flex items-center gap-3 sm:gap-4">
    <div className={`w-12 h-12 rounded-full flex items-center justify-center ${tint}`}>
      <Icon size={22} />
    </div>
    <div>
      <p className="text-2xl font-display font-bold text-brown-dark">{value}</p>
      <p className="text-xs text-brown-light">{label}</p>
    </div>
  </div>
);

const OrderStatCard = ({ icon: Icon, label, value, tint }) => (
  <div className="rounded-xl2 border border-brown/10 bg-white p-4 shadow-card">
    <div className={`mb-3 flex h-10 w-10 items-center justify-center rounded-full ${tint}`}>
      <Icon size={19} />
    </div>
    <p className="font-display text-2xl font-bold text-brown-dark">{value}</p>
    <p className="mt-0.5 text-xs text-brown-light">{label}</p>
  </div>
);

const Dashboard = () => {
  const [stats, setStats] = useState({ categories: 0, items: 0, featured: 0, available: 0 });
  const [loading, setLoading] = useState(true);
  const [settings, setSettings] = useState({ acceptingOrders: true, customerCareNumber: "" });
  const [settingsMessage, setSettingsMessage] = useState("");
  const [savingSettings, setSavingSettings] = useState(false);
  const [selectedMonth, setSelectedMonth] = useState(new Date().toISOString().slice(0, 7));
  const [orderStats, setOrderStats] = useState(emptyOrderStats);
  const [orderAnalytics, setOrderAnalytics] = useState({ today: 0, thisWeek: 0, thisMonth: 0, total: 0, totalOrders: 0, totalRevenue: 0, averagePerDay: 0, daysInMonth: 0 });

  useEffect(() => {
    const load = async () => {
      try {
        const [catRes, menuRes, settingsRes] = await Promise.all([
          fetchCategories(),
          fetchMenu(),
          fetchCafeSettings(),
        ]);
        const items = menuRes.data.data;
        setSettings(settingsRes.data.data);
        setStats({
          categories: catRes.data.count,
          items: items.length,
          featured: items.filter((i) => i.featured).length,
          available: items.filter((i) => i.available).length,
        });
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  useEffect(() => {
    const refreshOrderStats = async () => {
      try {
        const analyticsResponse = await getOrderAnalytics(selectedMonth);
        const selectedMonthData = analyticsResponse.data.data || {
          today: 0,
          thisWeek: 0,
          thisMonth: 0,
          total: 0,
          totalOrders: 0,
          totalRevenue: 0,
          averagePerDay: 0,
          daysInMonth: 0,
        };

        setOrderAnalytics(selectedMonthData);
        setOrderStats({
          total: selectedMonthData.totalOrders || 0,
          pending: selectedMonthData.pending || 0,
          confirmed: selectedMonthData.confirmed || 0,
          completed: selectedMonthData.completed || 0,
          declined: selectedMonthData.declined || 0,
        });
      } catch (error) {
        console.error(error);
      }
    };


    refreshOrderStats();
    const interval = setInterval(refreshOrderStats, 15000);
    return () => clearInterval(interval);
  }, [selectedMonth]);

  const updateOrderStats = (data) => {
    if (Array.isArray(data)) {
      setOrderStats({
        total: data.length,
        pending: data.filter((order) => order.status === "pending").length,
        confirmed: data.filter((order) => order.status === "confirmed").length,
        completed: data.filter((order) => order.status === "completed").length,
        declined: data.filter((order) => order.status === "declined").length,
      });
      return;
    }

    setOrderStats({
      total: Number(data?.totalOrders || 0),
      pending: Number(data?.pending || 0),
      confirmed: Number(data?.confirmed || 0),
      completed: Number(data?.completed || 0),
      declined: Number(data?.declined || 0),
    });
  };

  const saveSettings = async (event) => {
    event.preventDefault();
    setSavingSettings(true);
    setSettingsMessage("");

    try {
      const response = await updateCafeSettings(settings);
      setSettings(response.data.data);
      setSettingsMessage("Cafe settings saved.");
    } catch (error) {
      setSettingsMessage(error?.response?.data?.message || "Could not save cafe settings.");
    } finally {
      setSavingSettings(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col md:flex-row bg-cream">
      <AdminSidebar />
      <main className="min-w-0 flex-1 p-4 sm:p-6 md:p-8">
        <h1 className="font-display text-2xl font-bold text-brown-dark mb-1">Dashboard</h1>
        <p className="text-sm text-brown-light mb-6">Overview of your menu at a glance.</p>

        {loading ? (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="h-24 rounded-xl2 skeleton animate-shimmer" />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <StatCard
              icon={Tags}
              label="Total Categories"
              value={stats.categories}
              tint="bg-accent/15 text-accent"
            />
            <StatCard
              icon={UtensilsCrossed}
              label="Total Items"
              value={stats.items}
              tint="bg-brown/10 text-brown"
            />
            <StatCard
              icon={Heart}
              label="Featured Items"
              value={stats.featured}
              tint="bg-red-100 text-red-500"
            />
            <StatCard
              icon={CheckCircle2}
              label="Available Items"
              value={stats.available}
              tint="bg-green-100 text-green-600"
            />
          </div>
        )}

        <section className="mt-6">
          <div className="mb-3 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h2 className="font-display text-xl font-bold text-brown-dark">Completed order analytics</h2>
              <p className="text-xs text-brown-light">Insights are based only on completed orders</p>
            </div>
            <label className="flex items-center gap-2 rounded-xl border border-brown/10 bg-white px-3 py-2 shadow-card text-sm text-brown-dark">
              <CalendarRange size={16} className="text-accent" />
              <input
                type="month"
                value={selectedMonth}
                onChange={(event) => setSelectedMonth(event.target.value)}
                className="bg-transparent font-medium outline-none"
              />
            </label>
          </div>

          <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <OrderStatCard icon={CalendarRange} label="Selected month" value={orderStats.total} tint="bg-accent/15 text-accent" />
            <OrderStatCard icon={Clock3} label="Avg / day" value={orderAnalytics.averagePerDay} tint="bg-amber-100 text-amber-700" />
            <OrderStatCard icon={ClipboardList} label="Revenue" value={`₹${Number(orderAnalytics.totalRevenue || 0).toLocaleString("en-IN")}`} tint="bg-sky-100 text-sky-700" />
            <OrderStatCard icon={CheckCircle2} label="Days" value={orderAnalytics.daysInMonth || 0} tint="bg-emerald-100 text-emerald-700" />
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            <OrderStatCard icon={ClipboardList} label="Total orders" value={orderStats.total} tint="bg-accent/15 text-accent" />
            <OrderStatCard icon={Clock3} label="Pending" value={orderStats.pending} tint="bg-amber-100 text-amber-700" />
            <OrderStatCard icon={CircleCheck} label="Confirmed" value={orderStats.confirmed} tint="bg-emerald-100 text-emerald-700" />
            <OrderStatCard icon={CheckCircle2} label="Completed" value={orderStats.completed} tint="bg-sky-100 text-sky-700" />
            <OrderStatCard icon={CircleX} label="Declined" value={orderStats.declined} tint="bg-rose-100 text-rose-700" />
          </div>
        </section>

        <section className="mt-6 max-w-2xl rounded-2xl border border-brown/10 bg-white p-4 shadow-card sm:p-6">
          <div className="flex items-start gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-accent/15 text-accent">
              <Power size={21} />
            </div>
            <div>
              <h2 className="font-display text-xl font-bold text-brown-dark">Cafe controls</h2>
              <p className="mt-1 text-sm text-brown-light">Control whether customers can place new orders and set the help number they see.</p>
            </div>
          </div>

          <form onSubmit={saveSettings} className="mt-5 space-y-4">
            <label className="flex cursor-pointer items-center justify-between gap-4 rounded-xl border border-brown/10 bg-cream p-3">
              <span>
                <span className="block text-sm font-semibold text-brown-dark">Accept new orders</span>
                <span className="mt-0.5 block text-xs text-brown-light">Turn this off when the kitchen is closed or busy.</span>
              </span>
              <input
                type="checkbox"
                checked={settings.acceptingOrders}
                onChange={(event) => setSettings((current) => ({ ...current, acceptingOrders: event.target.checked }))}
                className="h-6 w-6 accent-accent"
              />
            </label>

            <label className="block space-y-2 text-sm text-brown-dark">
              <span className="inline-flex items-center gap-2 font-semibold"><Phone size={15} /> Customer care number</span>
              <input
                value={settings.customerCareNumber}
                onChange={(event) => setSettings((current) => ({ ...current, customerCareNumber: event.target.value }))}
                inputMode="tel"
                className="w-full rounded-xl border border-brown/10 bg-cream px-3 py-3 outline-none focus:border-accent"
                placeholder="e.g. 9876543210"
              />
            </label>

            {settingsMessage && <p className="text-sm text-brown-light">{settingsMessage}</p>}

            <button
              type="submit"
              disabled={savingSettings}
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-accent px-4 py-2.5 text-sm font-bold text-white hover:bg-accent-dark disabled:opacity-60"
            >
              <Save size={16} /> {savingSettings ? "Saving..." : "Save settings"}
            </button>
          </form>
        </section>
      </main>
    </div>
  );
};

export default Dashboard;
