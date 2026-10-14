import { useEffect, useMemo, useRef, useState } from "react";
import { io } from "socket.io-client";
import { Ban, Check, X, Clock3, Phone, MapPin, User, UtensilsCrossed, Store, TableProperties, BellRing } from "lucide-react";
import AdminSidebar from "../../components/AdminSidebar";
import { API_BASE_URL, blockCustomer, getCustomerBlocks, getOrders, unblockCustomer, updateOrderStatus } from "../../services/api";

const statusStyles = {
  pending: "bg-amber-100 text-amber-700",
  confirmed: "bg-emerald-100 text-emerald-700",
  completed: "bg-sky-100 text-sky-700",
  declined: "bg-rose-100 text-rose-700",
};

const OrderCard = ({ order, onStatusChange, onDeclineRequest, customerBlock, onBlockRequest, onUnblock }) => {
  const statusLabel = order.status ? order.status.charAt(0).toUpperCase() + order.status.slice(1) : "Pending";

  return (
    <div className="rounded-2xl border border-brown/10 bg-white p-4 shadow-card">
      <div className="flex flex-col gap-3 border-b border-brown/10 pb-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h3 className="font-display text-xl font-bold text-brown-dark">{order.customerName}</h3>
          <p className="text-xs uppercase tracking-[0.2em] text-brown-light">Order #{String(order._id).slice(-6)}</p>
        </div>
        <span className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold ${statusStyles[order.status] || statusStyles.pending}`}>
          {statusLabel}
        </span>
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <div className="space-y-2 text-sm text-brown-light">
          <div className="flex items-center gap-2"><User size={14} /> {order.orderType === "outside" ? "Outside order" : "In-cafe order"}</div>
          {order.orderType === "outside" ? (
            <>
              <div className="flex items-center gap-2"><Phone size={14} /> {order.phone || "No phone provided"}</div>
              <div className="flex items-center gap-2"><MapPin size={14} /> {order.address || "No address provided"}</div>
            </>
          ) : (
            <div className="flex items-center gap-2"><TableProperties size={14} /> Table {order.tableNumber || "N/A"}</div>
          )}
        </div>

        <div className="space-y-2 text-sm text-brown-light">
          <div className="flex items-center gap-2"><Clock3 size={14} /> {new Date(order.createdAt).toLocaleString()}</div>
          <div className="flex items-center gap-2"><UtensilsCrossed size={14} /> {order.items.length} item(s)</div>
          <div className="flex items-center gap-2"><Store size={14} /> Total ₹{order.totalAmount}</div>
        </div>
      </div>

      <div className="mt-4 rounded-xl bg-[#f8efe6] p-3 ring-1 ring-[#ead7c0] dark:bg-[#2a211d] dark:ring-[#5d4336]">
        <p className="mb-2 text-xs font-semibold uppercase tracking-[0.18em] text-[#6f4e37] dark:text-[#f0c28c]">Items</p>
        <div className="space-y-2 text-sm">
          {order.items.map((item, index) => (
            <div
              key={`${order._id}-${index}`}
              className="flex items-center justify-between gap-3 rounded-lg border border-[#eadcc8] bg-[#fffdfb] px-2.5 py-2 text-[#2c1d15] shadow-sm dark:border-[#5d4336] dark:bg-[#2b211c] dark:text-[#fff8f0]"
            >
              <div>
                <div className="font-medium text-[#2c1d15] dark:text-[#fff8f0]">{item.name}</div>
                {item.variantLabel && <div className="text-xs text-[#7b5d4f] dark:text-[#d7bba3]">{item.variantLabel}</div>}
              </div>
              <div className="text-right">
                <div className="font-semibold text-[#2c1d15] dark:text-[#fff8f0]">{item.qty} × ₹{item.price}</div>
                <div className="text-xs text-[#7b5d4f] dark:text-[#d7bba3]">₹{item.qty * item.price}</div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {order.notes && <p className="mt-4 text-sm text-brown-light">Note: {order.notes}</p>}
      {order.blockedDevice && (
        <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">
          <p className="font-semibold">Blocked-device submission</p>
          <p className="mt-1">Keep this order pending; it is not a valid order to prepare.</p>
        </div>
      )}
      {order.status === "declined" && order.declineReason && (
        <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">
          <p className="font-semibold uppercase tracking-[0.14em] text-rose-700">Decline reason</p>
          <p className="mt-1 leading-6">{order.declineReason}</p>
        </div>
      )}

      {order.deviceId && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-brown/10 pt-3">
          {customerBlock ? (
            <>
              <p className="text-sm text-rose-700">Blocked through {new Date(customerBlock.blockedUntil).toLocaleString()}: {customerBlock.reason}</p>
              <button onClick={() => onUnblock(order.deviceId)} className="inline-flex items-center gap-2 rounded-full border border-brown/15 px-3 py-2 text-sm font-semibold text-brown-dark">
                <Ban size={15} /> Unblock customer
              </button>
            </>
          ) : (
            <button onClick={() => onBlockRequest({ deviceId: order.deviceId, name: order.customerName })} className="inline-flex items-center gap-2 rounded-full border border-rose-200 px-3 py-2 text-sm font-semibold text-rose-700 hover:bg-rose-50">
              <Ban size={15} /> Block device for 7 days
            </button>
          )}
        </div>
      )}

      {!order.blockedDevice && (order.status === "pending" || order.status === "confirmed") && (
        <div className="mt-4 flex flex-wrap gap-2">
          {order.status === "pending" && (
            <button
              onClick={() => onStatusChange(order._id, "confirmed")}
              className="inline-flex items-center gap-2 rounded-full bg-emerald-600 px-3 py-2 text-sm font-semibold text-white hover:bg-emerald-700"
            >
              <Check size={16} /> Confirm
            </button>
          )}
          {order.status === "confirmed" && (
            <button
              onClick={() => onStatusChange(order._id, "completed")}
              className="inline-flex items-center gap-2 rounded-full bg-sky-600 px-3 py-2 text-sm font-semibold text-white hover:bg-sky-700"
            >
              <Check size={16} /> Mark completed
            </button>
          )}
          <button
            onClick={() => onDeclineRequest(order._id)}
            className="inline-flex items-center gap-2 rounded-full bg-rose-600 px-3 py-2 text-sm font-semibold text-white hover:bg-rose-700"
          >
            <X size={16} /> Decline
          </button>
        </div>
      )}
    </div>
  );
};

const Orders = () => {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState(null);
  const [newOrderCount, setNewOrderCount] = useState(0);
  const [declineTarget, setDeclineTarget] = useState(null);
  const [declineReason, setDeclineReason] = useState("");
  const [customerBlocks, setCustomerBlocks] = useState([]);
  const [blockTarget, setBlockTarget] = useState(null);
  const [blockReason, setBlockReason] = useState("");
  const [blockError, setBlockError] = useState("");
  const [blockSubmitting, setBlockSubmitting] = useState(false);
  const audioContextRef = useRef(null);
  const knownOrderIdsRef = useRef(new Set());

  const playAlertTone = () => {
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) return;

    const audioContext = audioContextRef.current || new AudioCtor();
    audioContextRef.current = audioContext;

    const oscillator = audioContext.createOscillator();
    const gainNode = audioContext.createGain();

    oscillator.type = "triangle";
    oscillator.frequency.setValueAtTime(880, audioContext.currentTime);
    oscillator.frequency.exponentialRampToValueAtTime(440, audioContext.currentTime + 0.2);

    gainNode.gain.setValueAtTime(0.0001, audioContext.currentTime);
    gainNode.gain.exponentialRampToValueAtTime(0.07, audioContext.currentTime + 0.02);
    gainNode.gain.exponentialRampToValueAtTime(0.0001, audioContext.currentTime + 0.35);

    oscillator.connect(gainNode);
    gainNode.connect(audioContext.destination);
    oscillator.start();
    oscillator.stop(audioContext.currentTime + 0.38);
  };

  const announceNewOrder = (incomingOrder) => {
    if (incomingOrder.blockedDevice) return;
    setNewOrderCount((prev) => prev + 1);
    playAlertTone();

    if ("Notification" in window && Notification.permission === "granted") {
      new Notification("New order received", {
        body: `${incomingOrder.customerName} placed a ${incomingOrder.orderType === "outside" ? "delivery" : "table"} order for ₹${incomingOrder.totalAmount}`,
        icon: "/Gapshap-logo.png",
      });
    }

    setToast({
      title: "New order received",
      message: `${incomingOrder.customerName} placed a ${incomingOrder.orderType === "outside" ? "delivery" : "table"} order for ₹${incomingOrder.totalAmount}`,
    });
  };

  const loadOrders = async (announce = false) => {
    try {
      const res = await getOrders();
      const nextOrders = res.data.data || [];
      const newOrders = announce && knownOrderIdsRef.current.size > 0
        ? nextOrders.filter((order) => !knownOrderIdsRef.current.has(order._id))
        : [];

      setOrders(nextOrders);
      knownOrderIdsRef.current = new Set(nextOrders.map((order) => order._id));
      newOrders.forEach(announceNewOrder);
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadOrders();
    getCustomerBlocks()
      .then((response) => setCustomerBlocks(response.data.data || []))
      .catch((error) => console.error(error));
  }, []);

  useEffect(() => {
    const interval = setInterval(() => loadOrders(true), 15000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    if ("Notification" in window && Notification.permission === "default") {
      Notification.requestPermission().catch(() => undefined);
    }
  }, []);

  useEffect(() => {
    const socket = io(API_BASE_URL.replace(/\/api\/?$/, ""), {
      withCredentials: true,
    });

    const refreshOrders = () => loadOrders(true);

    socket.on("connect", () => {
      socket.emit("admin:join");
      refreshOrders();
    });

    socket.on("new-order", (payload) => {
      const incomingOrder = payload?.order;
      if (!incomingOrder?._id) return;

      setOrders((prev) => {
        const exists = prev.some((order) => order._id === incomingOrder._id);
        if (exists) return prev;
        return [incomingOrder, ...prev];
      });
      knownOrderIdsRef.current.add(incomingOrder._id);
      announceNewOrder(incomingOrder);
    });

    window.addEventListener("focus", refreshOrders);
    document.addEventListener("visibilitychange", refreshOrders);

    return () => {
      socket.disconnect();
      window.removeEventListener("focus", refreshOrders);
      document.removeEventListener("visibilitychange", refreshOrders);
    };
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timeout = setTimeout(() => setToast(null), 5000);
    return () => clearTimeout(timeout);
  }, [toast]);

  const pendingCount = useMemo(() => orders.filter((order) => order.status === "pending" && !order.blockedDevice).length, [orders]);

  const handleStatusChange = async (orderId, nextStatus, reason = "") => {
    try {
      await updateOrderStatus(orderId, nextStatus, reason);
      setOrders((prev) => prev.map((order) => order._id === orderId ? { ...order, status: nextStatus, declineReason: nextStatus === "declined" ? reason : "" } : order));
      setNewOrderCount((prev) => (prev > 0 ? Math.max(0, prev - 1) : 0));
    } catch (error) {
      console.error(error);
    }
  };

  const confirmDecline = async () => {
    if (!declineTarget) return;
    await handleStatusChange(declineTarget, "declined", declineReason);
    setDeclineTarget(null);
    setDeclineReason("");
  };

  const confirmBlock = async () => {
    if (!blockTarget || !blockReason.trim()) {
      setBlockError("Enter a reason for blocking this device.");
      return;
    }
    setBlockSubmitting(true);
    setBlockError("");
    try {
      const response = await blockCustomer(blockTarget.deviceId, blockReason.trim());
      setCustomerBlocks((prev) => [
        ...prev.filter((entry) => entry.deviceId !== blockTarget.deviceId),
        response.data.data,
      ]);
      setBlockTarget(null);
      setBlockReason("");
    } catch (error) {
      setBlockError(error?.response?.data?.message || "Unable to block this customer.");
    } finally {
      setBlockSubmitting(false);
    }
  };

  const handleUnblock = async (deviceId) => {
    try {
      await unblockCustomer(deviceId);
      setCustomerBlocks((prev) => prev.filter((entry) => entry.deviceId !== deviceId));
    } catch (error) {
      console.error(error);
    }
  };

  return (
    <div className="min-h-screen flex flex-col md:flex-row bg-cream">
      <AdminSidebar />
      <main className="min-w-0 flex-1 p-4 sm:p-6 md:p-8">
        {toast && (
          <div className="fixed right-4 top-20 z-50 w-[min(380px,calc(100vw-2rem))] rounded-2xl border border-amber-200 bg-amber-50 p-4 shadow-xl">
            <div className="flex items-start gap-3">
              <div className="mt-0.5 rounded-full bg-amber-500 p-2 text-white">
                <BellRing size={16} />
              </div>
              <div className="flex-1">
                <p className="text-sm font-bold text-amber-900">{toast.title}</p>
                <p className="mt-1 text-sm text-amber-800">{toast.message}</p>
              </div>
            </div>
          </div>
        )}

        <div className="mb-6 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="font-display text-2xl font-bold text-brown-dark">Orders</h1>
            <p className="text-sm text-brown-light">Review new customer orders and confirm or decline them.</p>
          </div>
          <button
            type="button"
            onClick={() => setNewOrderCount(0)}
            className="rounded-full bg-accent/10 px-3 py-1.5 text-sm font-semibold text-accent transition-colors hover:bg-accent/15"
          >
            {newOrderCount > 0 ? `${newOrderCount} new` : `${pendingCount} pending`}
          </button>
        </div>

        {customerBlocks.length > 0 && (
          <section className="mb-6 border-b border-brown/10 pb-5">
            <h2 className="mb-3 text-sm font-bold text-brown-dark">Blocked devices</h2>
            <div className="divide-y divide-brown/10">
              {customerBlocks.map((block) => {
                const matchingOrder = orders.find((order) => order.deviceId === block.deviceId);
                return (
                  <div key={block.deviceId} className="flex flex-wrap items-center justify-between gap-3 py-3">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-brown-dark">{matchingOrder?.customerName || `Device ${block.deviceId.slice(0, 8)}`}</p>
                      <p className="text-sm text-brown-light">{block.reason}</p>
                      <p className="mt-1 text-xs text-brown-light">Expires {new Date(block.blockedUntil).toLocaleString()}</p>
                    </div>
                    <button onClick={() => handleUnblock(block.deviceId)} className="inline-flex shrink-0 items-center gap-2 rounded-full border border-brown/15 px-3 py-2 text-sm font-semibold text-brown-dark">
                      <Ban size={15} /> Unblock
                    </button>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {loading ? (
          <div className="space-y-4">
            {Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="h-56 rounded-2xl skeleton animate-shimmer" />
            ))}
          </div>
        ) : orders.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-brown/20 bg-white/60 p-10 text-center text-brown-light">
            No orders yet.
          </div>
        ) : (
          <div className="space-y-4">
            {orders.map((order) => (
              <OrderCard
                key={order._id}
                order={order}
                onStatusChange={handleStatusChange}
                onDeclineRequest={setDeclineTarget}
                customerBlock={customerBlocks.find((entry) => entry.deviceId === order.deviceId)}
                onBlockRequest={(target) => {
                  setBlockTarget(target);
                  setBlockError("");
                }}
                onUnblock={handleUnblock}
              />
            ))}
          </div>
        )}

        {declineTarget && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-brown-dark/50 p-4">
            <div className="w-full max-w-md rounded-2xl bg-white p-5 shadow-2xl">
              <h3 className="font-display text-xl font-bold text-brown-dark">Decline order</h3>
              <p className="mt-2 text-sm text-brown-light">Add a reason so the customer can see why this order was declined.</p>
              <textarea
                value={declineReason}
                onChange={(event) => setDeclineReason(event.target.value)}
                rows={4}
                placeholder="Reason for decline..."
                className="mt-4 w-full rounded-xl border border-brown/10 bg-cream px-3 py-2.5 text-sm text-brown-dark placeholder:text-brown-light focus:border-accent focus:outline-none"
              />
              <div className="mt-4 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setDeclineTarget(null);
                    setDeclineReason("");
                  }}
                  className="rounded-full border border-brown/10 bg-white px-3 py-2 text-sm font-semibold text-brown-dark"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={confirmDecline}
                  className="rounded-full bg-rose-600 px-3 py-2 text-sm font-semibold text-white hover:bg-rose-700"
                >
                  Decline order
                </button>
              </div>
            </div>
          </div>
        )}

        {blockTarget && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-brown-dark/50 p-4">
            <div className="w-full max-w-md rounded-2xl bg-white p-5 shadow-2xl">
              <h3 className="font-display text-xl font-bold text-brown-dark">Block device orders</h3>
              <p className="mt-2 text-sm text-brown-light">{blockTarget.name}. Orders from this device will be blocked for 7 days.</p>
              <textarea
                value={blockReason}
                onChange={(event) => setBlockReason(event.target.value)}
                rows={4}
                maxLength={500}
                placeholder="Reason shown to the customer..."
                className="mt-4 w-full rounded-xl border border-brown/10 bg-cream px-3 py-2.5 text-sm text-brown-dark placeholder:text-brown-light focus:border-accent focus:outline-none"
              />
              {blockError && <p className="mt-2 text-sm text-rose-700">{blockError}</p>}
              <div className="mt-4 flex justify-end gap-2">
                <button type="button" disabled={blockSubmitting} onClick={() => setBlockTarget(null)} className="rounded-full border border-brown/10 bg-white px-3 py-2 text-sm font-semibold text-brown-dark disabled:opacity-60">Cancel</button>
                <button type="button" disabled={blockSubmitting} onClick={confirmBlock} className="rounded-full bg-rose-600 px-3 py-2 text-sm font-semibold text-white hover:bg-rose-700 disabled:opacity-60">{blockSubmitting ? "Blocking..." : "Block customer"}</button>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
};

export default Orders;
