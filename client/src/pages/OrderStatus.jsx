import { useEffect, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { io } from "socket.io-client";
import { Bell, BellOff, CheckCircle2, Clock3, XCircle, ArrowLeft, Send } from "lucide-react";
import {
  API_BASE_URL,
  getOrderById,
  getOrderPushNotificationConfig,
  removeOrderPushSubscription,
  saveOrderPushSubscription,
  submitFeedback,
} from "../services/api";

const orderPushStorageKey = (orderId) => `gapshap_order_push_${orderId}`;

const getApplicationServerKey = (base64Key) => {
  const paddedKey = `${base64Key}${"=".repeat((4 - (base64Key.length % 4)) % 4)}`;
  const base64 = paddedKey.replace(/-/g, "+").replace(/_/g, "/");
  const rawData = window.atob(base64);
  return Uint8Array.from(rawData, (character) => character.charCodeAt(0));
};

const statusConfig = {
  pending: {
    label: "Pending",
    icon: Clock3,
    className: "bg-amber-100 text-amber-700",
    note: "Your order has been received and is waiting for confirmation from the kitchen.",
  },
  confirmed: {
    label: "Confirmed",
    icon: CheckCircle2,
    className: "bg-emerald-100 text-emerald-700",
    note: "Your order is confirmed. Please wait for delivery, and pay when it reaches you.",
  },
  completed: {
    label: "Completed",
    icon: CheckCircle2,
    className: "bg-sky-100 text-sky-700",
    note: "This order has been completed. It will remain in your history for a short time before being cleared.",
  },
  declined: {
    label: "Declined",
    icon: XCircle,
    className: "bg-rose-100 text-rose-700",
    note: "This order was declined by the cafe. If you want to update it, please contact the restaurant.",
  },
};

const shouldKeepOrderHistory = (order) => {
  if (!order || !order._id || !order.createdAt) return false;
  const created = new Date(order.createdAt);
  const today = new Date();
  return created.toDateString() === today.toDateString();
};

const mergeCustomerOrders = (incoming = []) => {
  const stored = JSON.parse(localStorage.getItem("gapshap_customer_orders") || "[]");
  const merged = new Map();

  [...stored, ...incoming].forEach((entry) => {
    if (!entry || !entry._id) return;
    const previous = merged.get(entry._id) || {};
    merged.set(entry._id, { ...previous, ...entry });
  });

  return [...merged.values()]
    .filter(shouldKeepOrderHistory)
    .sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
};

const OrderStatus = () => {
  const [searchParams] = useSearchParams();
  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [feedbackMessage, setFeedbackMessage] = useState("");
  const [feedbackError, setFeedbackError] = useState("");
  const [feedbackSuccess, setFeedbackSuccess] = useState("");
  const [submittingFeedback, setSubmittingFeedback] = useState(false);
  const [isInstalledAndroid, setIsInstalledAndroid] = useState(false);
  const [pushConfig, setPushConfig] = useState(null);
  const [pushConfigError, setPushConfigError] = useState("");
  const [pushEnabled, setPushEnabled] = useState(false);
  const [pushBusy, setPushBusy] = useState(false);
  const [pushMessage, setPushMessage] = useState("");
  const [pushError, setPushError] = useState("");
  const navigate = useNavigate();
  const socketRef = useRef(null);

  const orderId = searchParams.get("id");

  useEffect(() => {
    const standalone = window.matchMedia("(display-mode: standalone)").matches
      || navigator.standalone === true;
    const android = /Android/i.test(navigator.userAgent);
    const supported = android
      && standalone
      && "serviceWorker" in navigator
      && "PushManager" in window
      && "Notification" in window;

    setIsInstalledAndroid(supported);
  }, []);

  useEffect(() => {
    if (!isInstalledAndroid || !orderId) return undefined;

    let isMounted = true;
    getOrderPushNotificationConfig()
      .then(async (response) => {
        if (!isMounted) return;
        const config = response.data.data;
        setPushConfig(config);
        if (!config.enabled) return;

        const registration = await navigator.serviceWorker.ready;
        const subscription = await registration.pushManager.getSubscription();
        const savedEndpoint = localStorage.getItem(orderPushStorageKey(orderId));
        if (isMounted && subscription?.endpoint === savedEndpoint) {
          setPushEnabled(true);
        }
      })
      .catch(() => {
        if (isMounted) setPushConfigError("Order notifications are temporarily unavailable.");
      });

    return () => {
      isMounted = false;
    };
  }, [isInstalledAndroid, orderId]);

  useEffect(() => {
    if (!orderId) {
      setLoading(false);
      return undefined;
    }

    let isMounted = true;

    const fetchOrder = async () => {
      try {
        const res = await getOrderById(orderId);
        if (!isMounted) return;

        const serverOrder = res.data.data;
        const nextHistory = mergeCustomerOrders([serverOrder]);
        localStorage.setItem("gapshap_customer_orders", JSON.stringify(nextHistory));
        setOrder(serverOrder);
      } catch (error) {
        console.error(error);
        if (!isMounted) return;

        const localOrders = JSON.parse(localStorage.getItem("gapshap_customer_orders") || "[]");
        const localMatch = localOrders.find((entry) => entry._id === orderId);
        if (localMatch) {
          setOrder(localMatch);
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    };

    fetchOrder();

    const socket = io(API_BASE_URL.replace(/\/api\/?$/, ""), {
      withCredentials: true,
    });
    socketRef.current = socket;

    socket.on("connect", () => {
      socket.emit("order:join", { orderId });
    });

    socket.on("order:status-updated", (payload) => {
      const incomingOrder = payload?.order;
      if (!incomingOrder || incomingOrder._id !== orderId) return;

      const nextHistory = mergeCustomerOrders([incomingOrder]);
      localStorage.setItem("gapshap_customer_orders", JSON.stringify(nextHistory));
      setOrder(incomingOrder);
      setLoading(false);
    });

    return () => {
      isMounted = false;
      socket.emit("order:leave", { orderId });
      socket.disconnect();
    };
  }, [orderId]);

  if (!orderId) {
    return (
      <div className="min-h-screen bg-cream px-4 py-10">
        <div className="mx-auto max-w-xl rounded-2xl bg-white p-6 shadow-card text-center">
          <h1 className="font-display text-2xl font-bold text-brown-dark">No order found</h1>
          <p className="mt-2 text-sm text-brown-light">Use the order link sent after checkout to track your order status.</p>
          <button onClick={() => navigate("/")} className="mt-4 rounded-full bg-accent px-4 py-2.5 text-sm font-semibold text-white">Go home</button>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-cream px-4 py-10">
        <div className="mx-auto max-w-xl rounded-2xl bg-white p-6 shadow-card">
          <div className="h-8 w-40 rounded-full skeleton animate-shimmer" />
          <div className="mt-4 h-20 rounded-2xl skeleton animate-shimmer" />
        </div>
      </div>
    );
  }

  if (!order) {
    return (
      <div className="min-h-screen bg-cream px-4 py-10">
        <div className="mx-auto max-w-xl rounded-2xl bg-white p-6 shadow-card text-center">
          <h1 className="font-display text-2xl font-bold text-brown-dark">Order not found</h1>
          <p className="mt-2 text-sm text-brown-light">This order may have been removed or the link is invalid.</p>
          <button onClick={() => navigate("/")} className="mt-4 rounded-full bg-accent px-4 py-2.5 text-sm font-semibold text-white">Back to menu</button>
        </div>
      </div>
    );
  }

  const handleFeedbackSubmit = async (event) => {
    event.preventDefault();

    const trimmedFeedback = feedbackMessage.trim();
    if (!trimmedFeedback) {
      setFeedbackError("Please enter a message before sending feedback.");
      return;
    }

    try {
      setSubmittingFeedback(true);
      setFeedbackError("");
      await submitFeedback({
        orderId: order._id,
        customerName: order.customerName,
        message: trimmedFeedback,
      });
      setFeedbackSuccess("Thank you for your feedback.");
      setFeedbackMessage("");
    } catch (error) {
      console.error(error);
      setFeedbackError("Unable to submit feedback right now. Please try again.");
    } finally {
      setSubmittingFeedback(false);
    }
  };

  const handlePushNotifications = async () => {
    if (!pushConfig?.enabled || !orderId) return;

    setPushBusy(true);
    setPushError("");
    setPushMessage("");

    try {
      if (pushEnabled) {
        const registration = await navigator.serviceWorker.ready;
        const subscription = await registration.pushManager.getSubscription();
        const endpoint = subscription?.endpoint || localStorage.getItem(orderPushStorageKey(orderId));
        if (endpoint) await removeOrderPushSubscription(orderId, endpoint);
        localStorage.removeItem(orderPushStorageKey(orderId));
        setPushEnabled(false);
        setPushMessage("Order notifications are off for this order.");
        return;
      }

      if (["completed", "declined"].includes(order?.status)) {
        setPushError("Notifications are only available while your order is in progress.");
        return;
      }

      const permission = Notification.permission === "granted"
        ? "granted"
        : await Notification.requestPermission();
      if (permission !== "granted") {
        setPushError("Allow notifications in Android settings to receive order updates.");
        return;
      }

      const registration = await navigator.serviceWorker.ready;
      let subscription = await registration.pushManager.getSubscription();
      if (!subscription) {
        subscription = await registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: getApplicationServerKey(pushConfig.publicKey),
        });
      }

      await saveOrderPushSubscription(orderId, subscription.toJSON());
      localStorage.setItem(orderPushStorageKey(orderId), subscription.endpoint);
      setPushEnabled(true);
      setPushMessage("This device will notify you when your order status changes.");
    } catch (error) {
      const message = error.response?.data?.message;
      setPushError(message || "Could not update notification settings. Please try again.");
    } finally {
      setPushBusy(false);
    }
  };

  const config = statusConfig[order.status] || statusConfig.pending;
  const StatusIcon = config.icon;

  return (
    <div className="min-h-screen bg-cream px-4 py-8">
      <div className="mx-auto max-w-2xl">
        <button onClick={() => navigate(-1)} className="mb-4 inline-flex items-center gap-2 text-sm font-semibold text-brown-dark">
          <ArrowLeft size={18} /> Back
        </button>

        <div className="rounded-3xl bg-white p-6 shadow-card sm:p-8">
          <div className={`inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-sm font-semibold ${config.className}`}>
            <StatusIcon size={16} /> {config.label}
          </div>

          <h1 className="mt-4 font-display text-3xl font-bold text-brown-dark">Order status</h1>
          <p className="mt-2 text-sm text-brown-light">{config.note}</p>

          {isInstalledAndroid && (
            <section className="mt-5 rounded-2xl border border-accent/20 bg-accent/5 p-4">
              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-accent/10 text-accent">
                  {pushEnabled ? <Bell size={18} /> : <BellOff size={18} />}
                </div>
                <div className="min-w-0 flex-1">
                  <h2 className="text-sm font-bold text-brown-dark">Order notifications</h2>
                  <p className="mt-1 text-xs leading-5 text-brown-light">
                    Get an alert when the cafe confirms or completes your order.
                  </p>
                  {pushConfigError && <p className="mt-2 text-xs text-rose-600">{pushConfigError}</p>}
                  {pushConfig && !pushConfig.enabled && (
                    <p className="mt-2 text-xs text-brown-light">Notifications are not configured on the cafe server yet.</p>
                  )}
                  {pushError && <p role="alert" className="mt-2 text-xs text-rose-600">{pushError}</p>}
                  {pushMessage && <p role="status" className="mt-2 text-xs text-emerald-700">{pushMessage}</p>}
                  <button
                    type="button"
                    onClick={handlePushNotifications}
                    disabled={pushBusy || !pushConfig?.enabled || (!pushEnabled && ["completed", "declined"].includes(order.status))}
                    className="mt-3 inline-flex min-h-10 items-center gap-2 rounded-full bg-brown-dark px-4 py-2 text-xs font-bold text-white transition-colors hover:bg-brown disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {pushEnabled ? <BellOff size={15} /> : <Bell size={15} />}
                    {pushBusy ? "Updating..." : pushEnabled ? "Turn off notifications" : "Enable order notifications"}
                  </button>
                </div>
              </div>
            </section>
          )}

          <div className="mt-4 flex flex-wrap gap-2">
            <button
              onClick={() => navigate("/order-history")}
              className="rounded-full border border-accent/30 bg-accent/10 px-3 py-2 text-sm font-semibold text-accent hover:bg-accent/15"
            >
              View order history
            </button>
            {order.status === "completed" || order.status === "declined" ? (
              <button
                onClick={() => navigate("/")}
                className="rounded-full border border-brown/10 bg-white px-3 py-2 text-sm font-semibold text-brown-dark hover:bg-cream"
              >
                Back to menu
              </button>
            ) : null}
          </div>

          <div className="mt-6 rounded-2xl bg-cream-dark p-4">
            <p className="text-xs uppercase tracking-[0.2em] text-brown-light">Delivery details</p>
            <div className="mt-3 space-y-2 text-sm text-brown-dark">
              <div><span className="font-semibold">Name:</span> {order.customerName}</div>
              {order.orderType === "outside" ? (
                <>
                  <div><span className="font-semibold">Phone:</span> {order.phone}</div>
                  <div><span className="font-semibold">Address:</span> {order.address}</div>
                </>
              ) : (
                <div><span className="font-semibold">Table:</span> {order.tableNumber}</div>
              )}
            </div>
          </div>

          <div className="mt-6 space-y-2">
            {order.items.map((item, index) => (
              <div key={`${order._id}-${index}`} className="flex items-center justify-between gap-3 rounded-xl border border-brown/10 bg-cream px-3 py-2 text-sm text-brown-dark">
                <div>
                  <div className="font-medium">{item.name}</div>
                  {item.variantLabel && <div className="text-xs text-brown-light">{item.variantLabel}</div>}
                </div>
                <div className="text-right">
                  <div>{item.qty} × ₹{item.price}</div>
                  <div className="text-xs text-brown-light">₹{item.qty * item.price}</div>
                </div>
              </div>
            ))}
          </div>

          {order.status === "declined" && order.declineReason && (
            <div className="mt-6 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
              <p className="font-semibold uppercase tracking-[0.16em] text-rose-700">Decline reason</p>
              <p className="mt-2 leading-6">{order.declineReason}</p>
            </div>
          )}

          <form onSubmit={handleFeedbackSubmit} className="mt-6 rounded-2xl border border-brown/10 bg-cream p-4">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-brown-light">Feedback</p>
            <textarea
              value={feedbackMessage}
              onChange={(event) => setFeedbackMessage(event.target.value)}
              rows={4}
              placeholder="Share your experience with the cafe..."
              className="mt-3 w-full rounded-xl border border-brown/10 bg-white px-3 py-2.5 text-sm text-brown-dark placeholder:text-brown-light focus:border-accent focus:outline-none"
            />
            {feedbackError && <p className="mt-2 text-sm text-rose-600">{feedbackError}</p>}
            {feedbackSuccess && <p className="mt-2 text-sm text-emerald-600">{feedbackSuccess}</p>}
            <button
              type="submit"
              disabled={submittingFeedback}
              className="mt-3 inline-flex items-center gap-2 rounded-full bg-brown-dark px-4 py-2 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-70"
            >
              <Send size={15} /> {submittingFeedback ? "Sending..." : "Send feedback"}
            </button>
          </form>

          <div className="mt-6 flex items-center justify-between border-t border-brown/10 pt-4">
            <span className="text-sm text-brown-light">Total</span>
            <span className="font-display text-2xl font-bold text-brown-dark">₹{order.totalAmount}</span>
          </div>
        </div>
      </div>
    </div>
  );
};

export default OrderStatus;
