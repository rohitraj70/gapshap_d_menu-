import { Download, Heart, ShoppingBag, X } from "lucide-react";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useFavorites } from "../context/FavoritesContext";

const Navbar = () => {
  const { favorites, totalCount } = useFavorites();
  const [installPrompt, setInstallPrompt] = useState(null);
  const [isInstalled, setIsInstalled] = useState(false);
  const [showInstallHelp, setShowInstallHelp] = useState(false);

  useEffect(() => {
    const displayMode = window.matchMedia("(display-mode: standalone)");
    const syncInstalledState = () => {
      setIsInstalled(displayMode.matches || navigator.standalone === true);
    };
    const handleInstallPrompt = (event) => {
      event.preventDefault();
      setInstallPrompt(event);
    };
    const handleInstalled = () => {
      setIsInstalled(true);
      setInstallPrompt(null);
      setShowInstallHelp(false);
    };

    syncInstalledState();
    window.addEventListener("beforeinstallprompt", handleInstallPrompt);
    window.addEventListener("appinstalled", handleInstalled);
    displayMode.addEventListener?.("change", syncInstalledState);
    displayMode.addListener?.(syncInstalledState);

    return () => {
      window.removeEventListener("beforeinstallprompt", handleInstallPrompt);
      window.removeEventListener("appinstalled", handleInstalled);
      displayMode.removeEventListener?.("change", syncInstalledState);
      displayMode.removeListener?.(syncInstalledState);
    };
  }, []);

  const handleInstallClick = async () => {
    if (!installPrompt) {
      setShowInstallHelp(true);
      return;
    }

    await installPrompt.prompt();
    await installPrompt.userChoice;
    setInstallPrompt(null);
  };

  return (
    <>
    <header className="sticky top-0 z-30 border-b border-[#3a2a24] bg-[#1a1412]/90 backdrop-blur-md shadow-[0_12px_30px_-24px_rgba(0,0,0,0.6)]">
      <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3.5 sm:px-6">
        <Link to="/" className="group flex items-center gap-2.5">
          <img src="/Gapshap-logo.png" alt="Gapshup Cafe" className="h-10 w-10 rounded-xl object-cover shadow-card transition-transform group-hover:rotate-[-4deg]" />
          <span className="brand-name font-display text-xl font-bold tracking-tight text-[#fff8f0]">
            Gapshup <span className="text-accent">Cafe</span>
          </span>
        </Link>
        <div className="flex items-center gap-2">
          {!isInstalled && (
            <button
              type="button"
              onClick={handleInstallClick}
              aria-label="Install Gapshap Cafe app"
              title="Install app"
              className="flex h-10 items-center justify-center gap-2 rounded-full bg-accent px-3 text-xs font-bold text-white transition-colors hover:bg-accent-dark"
            >
              <Download size={17} />
              <span className="hidden sm:inline">Install</span>
            </button>
          )}

          <Link to="/favorites" aria-label={`Open favorites${favorites.length ? ` (${favorites.length})` : ""}`} title="Favorites" className="relative flex h-10 w-10 items-center justify-center rounded-full bg-[#2d221d] text-[#fff8f0] transition-colors hover:bg-accent hover:text-white">
            <Heart size={17} />
            {favorites.length > 0 && (
              <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-accent px-1 text-[10px] font-bold text-white shadow-card">
                {favorites.length > 99 ? "99+" : favorites.length}
              </span>
            )}
          </Link>

          <Link to="/order-history" aria-label="Open order history" title="Order history" className="relative flex h-10 w-10 items-center justify-center rounded-full bg-[#2d221d] text-[#fff8f0] transition-colors hover:bg-accent hover:text-white">
            <ShoppingBag size={17} />
            {totalCount > 0 && (
              <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-brown px-1 text-[10px] font-bold text-white shadow-card">
                {totalCount > 99 ? "99+" : totalCount}
              </span>
            )}
          </Link>

          <Link to="/order-history" aria-label="Open order history" title="Order history" className="hidden h-10 items-center gap-2 rounded-full bg-brown px-3 text-xs font-semibold text-cream transition-colors hover:bg-brown-dark sm:flex">
            Order History
          </Link>
        </div>
      </div>
    </header>
      {showInstallHelp && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/65 p-4 sm:items-center"
          onClick={() => setShowInstallHelp(false)}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="install-help-title"
            className="w-full max-w-sm rounded-2xl border border-[#4d3b31] bg-[#1a1412] p-5 text-[#fff8f0] shadow-2xl"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 id="install-help-title" className="font-display text-xl font-bold">Install Gapshap Cafe</h2>
                <p className="mt-2 text-sm leading-6 text-[#d7bba3]">
                  Open this menu in your browser, then add it to your home screen.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowInstallHelp(false)}
                aria-label="Close install instructions"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#2d221d] text-[#fff8f0] hover:bg-[#3a2e28]"
              >
                <X size={17} />
              </button>
            </div>
            <div className="mt-4 space-y-3 text-sm leading-6 text-[#d7bba3]">
              <p><strong className="text-[#fff8f0]">Android:</strong> In Chrome, open the browser menu and tap “Install app” or “Add to Home screen”.</p>
              <p><strong className="text-[#fff8f0]">iPhone:</strong> In Safari, tap Share, then “Add to Home Screen”.</p>
              <p><strong className="text-[#fff8f0]">Desktop:</strong> In Chrome or Edge, use the install icon in the address bar or choose “Install app” from the browser menu.</p>
            </div>
          </section>
        </div>
      )}
    </>
  );
};

export default Navbar;
