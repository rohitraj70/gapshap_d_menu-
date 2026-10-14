import { useEffect, useState } from "react";
import { Ban } from "lucide-react";
import AdminSidebar from "../../components/AdminSidebar";
import { getCustomerBlocks, unblockCustomer } from "../../services/api";

const BlockedDevices = () => {
  const [blocks, setBlocks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [unblockingId, setUnblockingId] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    const loadBlocks = async () => {
      try {
        const response = await getCustomerBlocks();
        if (active) setBlocks(response.data.data || []);
      } catch (loadError) {
        if (active) setError(loadError?.response?.data?.message || "Unable to load blocked devices.");
      } finally {
        if (active) setLoading(false);
      }
    };

    loadBlocks();
    const interval = setInterval(loadBlocks, 15000);
    window.addEventListener("focus", loadBlocks);
    return () => {
      active = false;
      clearInterval(interval);
      window.removeEventListener("focus", loadBlocks);
    };
  }, []);

  const handleUnblock = async (deviceId) => {
    setUnblockingId(deviceId);
    setError("");
    try {
      await unblockCustomer(deviceId);
      setBlocks((current) => current.filter((block) => block.deviceId !== deviceId));
    } catch (unblockError) {
      setError(unblockError?.response?.data?.message || "Unable to unblock this device.");
    } finally {
      setUnblockingId("");
    }
  };

  return (
    <div className="min-h-screen flex flex-col md:flex-row bg-cream">
      <AdminSidebar />
      <main className="min-w-0 flex-1 p-4 sm:p-6 md:p-8">
        <div className="mb-6">
          <h1 className="font-display text-2xl font-bold text-brown-dark">Blocked Devices</h1>
          <p className="text-sm text-brown-light">Active device blocks and their expiry times.</p>
        </div>

        {error && <p role="alert" className="mb-4 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">{error}</p>}

        {loading ? (
          <div className="h-32 rounded-2xl skeleton animate-shimmer" />
        ) : blocks.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-brown/20 bg-white/60 p-10 text-center text-brown-light">
            No devices are currently blocked.
          </div>
        ) : (
          <div className="divide-y divide-brown/10 border-y border-brown/10">
            {blocks.map((block) => (
              <div key={block.deviceId} className="flex flex-col gap-4 py-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0 space-y-1">
                  <p className="break-all font-mono text-sm font-semibold text-brown-dark">{block.deviceId}</p>
                  <p className="text-sm text-brown-light">Reason: {block.reason}</p>
                  <p className="text-xs text-brown-light">Blocked until {new Date(block.blockedUntil).toLocaleString()}</p>
                </div>
                <button
                  type="button"
                  disabled={unblockingId === block.deviceId}
                  onClick={() => handleUnblock(block.deviceId)}
                  className="inline-flex min-h-10 shrink-0 items-center justify-center gap-2 rounded-full border border-brown/15 px-3 py-2 text-sm font-semibold text-brown-dark disabled:opacity-60"
                >
                  <Ban size={15} /> {unblockingId === block.deviceId ? "Unblocking..." : "Unblock"}
                </button>
              </div>
            ))}
          </div>
        )}
      </main>
    </div>
  );
};

export default BlockedDevices;