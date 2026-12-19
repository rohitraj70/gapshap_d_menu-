import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App.jsx";
import "./index.css";

const disableOfflineApp = async () => {
  if ("serviceWorker" in navigator) {
    const registrations = await navigator.serviceWorker.getRegistrations();
    await Promise.all(
      registrations
        .filter((registration) =>
          [registration.active, registration.waiting, registration.installing]
            .some((worker) => worker?.scriptURL === new URL("/sw.js", window.location.origin).href)
        )
        .map((registration) => registration.unregister())
    );
  }

  if ("caches" in window) {
    const cacheNames = await caches.keys();
    await Promise.all(
      cacheNames
        .filter((cacheName) => cacheName.startsWith("gapshap-"))
        .map((cacheName) => caches.delete(cacheName))
    );
  }

  localStorage.removeItem("gapshap_home_cache");
};

const cleanupOfflineApp = () => {
  disableOfflineApp().catch((error) => {
    console.error("Failed to remove legacy offline app data:", error);
  });
};

if (document.readyState === "complete") {
  cleanupOfflineApp();
} else {
  window.addEventListener("load", cleanupOfflineApp, { once: true });
}

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
