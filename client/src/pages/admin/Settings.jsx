import { useEffect, useState } from "react";
import AdminSidebar from "../../components/AdminSidebar";
import { fetchCafeSettings, updateCafeSettings } from "../../services/api";

const AdminSettings = () => {
  const [customerCareNumber, setCustomerCareNumber] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    const loadSettings = async () => {
      try {
        const { data } = await fetchCafeSettings();
        setCustomerCareNumber(data.data.customerCareNumber || "");
      } catch (err) {
        console.error("Failed to load cafe settings:", err);
        setError("Couldn't load contact details. Please refresh and try again.");
      } finally {
        setLoading(false);
      }
    };

    loadSettings();
  }, []);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError("");
    setSuccess("");

    try {
      const { data } = await updateCafeSettings({ customerCareNumber: customerCareNumber.trim() });
      setCustomerCareNumber(data.data.customerCareNumber || "");
      setSuccess("Contact details saved.");
    } catch (err) {
      setError(err.response?.data?.message || "Failed to save contact details.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col md:flex-row bg-cream">
      <AdminSidebar />
      <main className="min-w-0 flex-1 p-4 sm:p-6 md:p-8">
        <div className="mb-6">
          <h1 className="font-display text-2xl font-bold text-brown-dark mb-1">Contact Details</h1>
          <p className="text-sm text-brown-light">This number appears on the customer menu.</p>
        </div>

        <form onSubmit={handleSubmit} className="max-w-xl rounded-xl2 border border-brown/10 bg-white p-5 shadow-card sm:p-6">
          <label htmlFor="customer-care-number" className="mb-1 block text-sm font-semibold text-brown-dark">
            Customer care phone number
          </label>
          <input
            id="customer-care-number"
            type="tel"
            inputMode="tel"
            maxLength={30}
            value={customerCareNumber}
            onChange={(event) => setCustomerCareNumber(event.target.value)}
            disabled={loading || saving}
            placeholder="e.g. +91 98765 43210"
            className="w-full rounded-lg border border-brown/10 bg-cream px-3 py-2.5 text-sm outline-none focus:border-accent disabled:opacity-60"
          />
          <p className="mt-2 text-xs text-brown-light">Leave blank to hide the call button from the menu.</p>

          {error && <p role="alert" className="mt-4 text-sm font-medium text-red-600">{error}</p>}
          {success && <p role="status" className="mt-4 text-sm font-medium text-emerald-700">{success}</p>}

          <button
            type="submit"
            disabled={loading || saving}
            className="mt-5 rounded-full bg-accent px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-accent-dark disabled:opacity-60"
          >
            {saving ? "Saving…" : "Save contact details"}
          </button>
        </form>
      </main>
    </div>
  );
};

export default AdminSettings;
