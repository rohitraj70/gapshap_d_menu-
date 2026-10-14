import { useEffect, useMemo, useRef, useState } from "react";
import { motion } from "framer-motion";
import { SearchX, Phone, ShoppingBag } from "lucide-react";
import Navbar from "../components/Navbar";
import SearchBar from "../components/SearchBar";
import CategoryTabs from "../components/CategoryTabs";
import FoodCard from "../components/FoodCard";
import FloatingFavButton from "../components/FloatingFavButton";
import EmptyState from "../components/EmptyState";
import { FoodGridSkeleton, ChipsSkeleton, LoadingMenuMessage } from "../components/Skeletons";
import { fetchCategories, fetchMenu, fetchCafeSettings, getCustomerDeviceBlockStatus } from "../services/api";
import { getCustomerDeviceId } from "../services/customerDevice";

const shuffleItems = (items) => {
  const shuffled = [...items];
  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const randomIndex = Math.floor(Math.random() * (index + 1));
    [shuffled[index], shuffled[randomIndex]] = [shuffled[randomIndex], shuffled[index]];
  }
  return shuffled;
};

const getStableMenuOrder = (items) => {
  const orderKey = "gapshap_menu_order";
  const itemsById = new Map(items.map((item) => [item._id, item]));

  try {
    const storedOrder = JSON.parse(localStorage.getItem(orderKey) || "[]");
    const existingItems = storedOrder
      .map((itemId) => itemsById.get(itemId))
      .filter(Boolean);
    const knownIds = new Set(storedOrder);
    const newItems = shuffleItems(items.filter((item) => !knownIds.has(item._id)));
    const orderedItems = [...existingItems, ...newItems];

    localStorage.setItem(orderKey, JSON.stringify(orderedItems.map((item) => item._id)));
    return orderedItems;
  } catch {
    return shuffleItems(items);
  }
};

const HOME_STATE_KEY = "gapshap_home_state";
const HOME_CACHE_KEY = "gapshap_home_cache";
const HOME_CACHE_TTL_MS = 5 * 60 * 1000;
const INITIAL_VISIBLE_ITEMS = 12;
const LOAD_MORE_COUNT = 8;

const normalizeSearchText = (value = "") =>
  String(value)
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

const buildSearchTerms = (value = "") =>
  normalizeSearchText(value)
    .split(" ")
    .filter(Boolean);

const matchesItemSearch = (item, query) => {
  const terms = buildSearchTerms(query);
  if (terms.length === 0) return true;

  const searchableText = [
    item.name,
    item.description,
    item.category?.name,
    ...(item.variants || []).map((variant) => variant.label),
  ]
    .filter(Boolean)
    .join(" ");

  const normalizedText = normalizeSearchText(searchableText);
  return terms.every((term) => normalizedText.includes(term));
};

const readHomeState = () => {
  try {
    return JSON.parse(localStorage.getItem(HOME_STATE_KEY) || "{}");
  } catch {
    return {};
  }
};

const readHomeCache = () => {
  try {
    return JSON.parse(localStorage.getItem(HOME_CACHE_KEY) || "{}");
  } catch {
    return {};
  }
};

const writeHomeCache = (payload) => {
  try {
    localStorage.setItem(HOME_CACHE_KEY, JSON.stringify({ ...payload, cachedAt: Date.now() }));
  } catch {
    // Ignore storage issues and keep menu working without cache.
  }
};

const Home = () => {
  const [deviceId] = useState(getCustomerDeviceId);
  const savedState = readHomeState();
  const cachedHome = readHomeCache();
  const hasCachedMenu = Array.isArray(cachedHome.items) && cachedHome.items.length > 0;

  const [categories, setCategories] = useState(cachedHome.categories || []);
  const [items, setItems] = useState(cachedHome.items || []);
  const [loading, setLoading] = useState(!hasCachedMenu);
  const [menuReady, setMenuReady] = useState(hasCachedMenu);
  const [categoriesLoading, setCategoriesLoading] = useState(!Array.isArray(cachedHome.categories));
  const [search, setSearch] = useState(savedState.search || "");
  const [selectedSearchItemId, setSelectedSearchItemId] = useState(null);
  const [activeCategory, setActiveCategory] = useState(savedState.activeCategory || null);
  const [visibleCount, setVisibleCount] = useState(INITIAL_VISIBLE_ITEMS);
  const [cafeSettings, setCafeSettings] = useState(cachedHome.cafeSettings || { acceptingOrders: true, customerCareNumber: "" });
  const [deviceBlocked, setDeviceBlocked] = useState(false);
  const loadMoreRef = useRef(null);

  useEffect(() => {
    let active = true;
    const checkDeviceBlock = () => {
      getCustomerDeviceBlockStatus(deviceId)
        .then((response) => {
          if (active) setDeviceBlocked(Boolean(response.data.data.blocked));
        })
        .catch(() => undefined);
    };

    checkDeviceBlock();
    window.addEventListener("focus", checkDeviceBlock);
    return () => {
      active = false;
      window.removeEventListener("focus", checkDeviceBlock);
    };
  }, [deviceId]);

  useEffect(() => {
    let active = true;
    const refreshCafeSettings = () => {
      if (document.visibilityState === "hidden") return;
      fetchCafeSettings()
        .then((response) => {
          if (active) setCafeSettings(response.data.data);
        })
        .catch(() => undefined);
    };

    refreshCafeSettings();
    const interval = setInterval(refreshCafeSettings, 15000);
    window.addEventListener("focus", refreshCafeSettings);
    document.addEventListener("visibilitychange", refreshCafeSettings);

    return () => {
      active = false;
      clearInterval(interval);
      window.removeEventListener("focus", refreshCafeSettings);
      document.removeEventListener("visibilitychange", refreshCafeSettings);
    };
  }, []);

  useEffect(() => {
    localStorage.setItem(
      HOME_STATE_KEY,
      JSON.stringify({ search, activeCategory, scrollY: window.scrollY })
    );
  }, [search, activeCategory]);

  useEffect(() => {
    if (!loading && savedState.scrollY) {
      requestAnimationFrame(() => window.scrollTo({ top: savedState.scrollY, behavior: "instant" }));
    }
  }, [loading, savedState.scrollY]);

  useEffect(() => {
    setVisibleCount(INITIAL_VISIBLE_ITEMS);
  }, [search, activeCategory]);

  useEffect(() => {
    const load = async () => {
      const cached = readHomeCache();
      const hasValidCache =
        Array.isArray(cached.items) &&
        cached.items.length > 0 &&
        typeof cached.cachedAt === "number" &&
        Date.now() - cached.cachedAt < HOME_CACHE_TTL_MS;

      if (hasValidCache) {
        setCategories(cached.categories || []);
        setItems(cached.items || []);
        setLoading(false);
        setCategoriesLoading(false);
        setMenuReady(true);
        return;
      }

      setLoading(!Array.isArray(cached.items) || cached.items.length === 0);
      setCategoriesLoading(!Array.isArray(cached.categories));
      try {
        const [catRes, menuRes] = await Promise.all([
          fetchCategories(),
          fetchMenu(),
        ]);

        const orderedItems = getStableMenuOrder(menuRes.data.data);
        setCategories(catRes.data.data);
        setItems(orderedItems);
        setMenuReady(true);
        writeHomeCache({
          categories: catRes.data.data,
          items: orderedItems,
        });

        if ("serviceWorker" in navigator) {
          navigator.serviceWorker.ready
            .then((serviceWorker) => {
              serviceWorker.active?.postMessage({
                type: "CACHE_MENU_IMAGES",
                urls: orderedItems.map((item) => item.image?.url).filter(Boolean),
              });
            })
            .catch(() => undefined);
        }
      } catch (err) {
        console.error("Failed to load menu:", err);
      } finally {
        setLoading(false);
        setCategoriesLoading(false);
      }
    };
    load();
  }, []);

  const featured = useMemo(() => items.filter((i) => i.featured && i.available).slice(0, 8), [items]);

  const availableItemCounts = useMemo(() => {
    const counts = { all: 0 };
    items.forEach((item) => {
      if (!item.available) return;
      counts.all += 1;
      const categoryId = item.category?._id || item.category;
      if (categoryId) counts[categoryId] = (counts[categoryId] || 0) + 1;
    });
    return counts;
  }, [items]);

  const filteredItems = useMemo(() => {
    return items.filter((item) => {
      if (selectedSearchItemId) return item._id === selectedSearchItemId;
      const matchesCategory = activeCategory ? item.category?._id === activeCategory : true;
      const matchesSearch = matchesItemSearch(item, search);
      return matchesCategory && matchesSearch;
    });
  }, [items, activeCategory, search, selectedSearchItemId]);

  const searchSuggestions = useMemo(
    () => (selectedSearchItemId ? [] : filteredItems.slice(0, 6)),
    [filteredItems, selectedSearchItemId]
  );

  const visibleItems = useMemo(
    () => filteredItems.slice(0, visibleCount),
    [filteredItems, visibleCount]
  );

  const hasMoreItems = visibleCount < filteredItems.length;

  useEffect(() => {
    if (!loadMoreRef.current || !hasMoreItems) return undefined;

    const node = loadMoreRef.current;
    const observer = new IntersectionObserver(
      (entries) => {
        const firstEntry = entries[0];
        if (firstEntry?.isIntersecting) {
          setVisibleCount((count) => Math.min(count + LOAD_MORE_COUNT, filteredItems.length));
        }
      },
      {
        rootMargin: "200px 0px",
        threshold: 0.1,
      }
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, [filteredItems.length, hasMoreItems]);

  return (
    <>
      <div className="min-h-screen bg-cream pb-28">
      <Navbar />

      <main className="max-w-5xl mx-auto px-4 sm:px-6 pt-5 sm:pt-8 space-y-7">
        <SearchBar
          value={search}
          onChange={(value) => {
            setSearch(value);
            setSelectedSearchItemId(null);
          }}
          suggestions={searchSuggestions}
          onSelectSuggestion={(item) => {
            setSearch(item.name);
            setSelectedSearchItemId(item._id);
          }}
        />

        <section className={`flex flex-col gap-3 rounded-2xl border p-4 shadow-[0_14px_26px_-20px_rgba(0,0,0,0.6)] sm:flex-row sm:items-center sm:justify-between ${cafeSettings.acceptingOrders ? "border-emerald-200 bg-emerald-50 dark:border-[#2d5c52] dark:bg-[#172d29]" : "border-amber-200 bg-amber-50 dark:border-[#6a4d2d] dark:bg-[#2f241b]"}`}>
          <div className="flex items-start gap-3">
            <div className={`mt-0.5 rounded-full p-2 ${cafeSettings.acceptingOrders ? "bg-emerald-600 text-white" : "bg-amber-500 text-white"}`}>
              {cafeSettings.acceptingOrders ? <ShoppingBag size={17} /> : <Phone size={17} />}
            </div>
            <div>
              <p className={`text-sm font-bold ${cafeSettings.acceptingOrders ? "text-emerald-800 dark:text-[#bbf7d0]" : "text-amber-900 dark:text-[#fde68a]"}`}>
                {cafeSettings.acceptingOrders ? "Orders are open" : "Orders are temporarily closed"}
              </p>
              <p className={`mt-1 text-xs ${cafeSettings.acceptingOrders ? "text-emerald-700 dark:text-[#86efac]" : "text-amber-800 dark:text-[#fcd34d]"}`}>
                {cafeSettings.acceptingOrders ? "Place your order and we will confirm it shortly." : "Please try again later or contact the cafe."}
              </p>
            </div>
          </div>
          {cafeSettings.customerCareNumber && (
            <a href={`tel:${cafeSettings.customerCareNumber}`} className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl bg-white px-3 py-2 text-sm font-bold text-brown-dark shadow-sm ring-1 ring-brown/10 transition-colors hover:bg-cream dark:bg-[#2b211c] dark:text-[#fff8f0] dark:ring-[#5b4032] dark:hover:bg-[#352a25]">
              <Phone size={15} /> {cafeSettings.customerCareNumber}
            </a>
          )}
        </section>

        {!search && (
          <>
            {loading && <ChipsSkeleton />}
          </>
        )}

        <section id="menu" className="scroll-mt-24">
          {!categoriesLoading && (
            <CategoryTabs
              categories={categories}
              activeId={activeCategory}
              onSelect={setActiveCategory}
              itemCounts={availableItemCounts}
              shouldNudge={menuReady}
            />
          )}

          {categoriesLoading && <ChipsSkeleton />}
        </section>

        <section>
          {loading ? (
            <>
              <LoadingMenuMessage />
              <div className="mt-4">
                <FoodGridSkeleton count={6} />
              </div>
            </>
          ) : filteredItems.length === 0 ? (
            <EmptyState
              icon={SearchX}
              title="No dishes found"
              description="Try a different search term or browse another category."
            />
          ) : (
            <>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4">
                {visibleItems.map((item) => (
                  <FoodCard key={item._id} item={item} />
                ))}
              </div>

              {hasMoreItems && <div ref={loadMoreRef} className="mt-5 h-1" />}
            </>
          )}
        </section>

        <p className="border-t border-brown/10 pt-4 text-xs text-brown-light">
          Your device ID: <code className="break-all font-mono text-brown-dark">{deviceId}{deviceBlocked ? "B" : ""}</code>
        </p>
      </main>

      <FloatingFavButton />
    </div>
    </>
  );
};

export default Home;
