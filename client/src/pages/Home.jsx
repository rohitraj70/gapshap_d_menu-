import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { SearchX } from "lucide-react";
import Navbar from "../components/Navbar";
import SearchBar from "../components/SearchBar";
import CategoryTabs from "../components/CategoryTabs";
import FoodCard from "../components/FoodCard";
import EmptyState from "../components/EmptyState";
import { FoodGridSkeleton, ChipsSkeleton, LoadingMenuMessage } from "../components/Skeletons";
import { fetchCategories, fetchMenu } from "../services/api";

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

const Home = () => {
  const savedState = readHomeState();
  const [categories, setCategories] = useState([]);
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [menuReady, setMenuReady] = useState(false);
  const [categoriesLoading, setCategoriesLoading] = useState(true);
  const [search, setSearch] = useState(savedState.search || "");
  const [selectedSearchItemId, setSelectedSearchItemId] = useState(null);
  const [activeCategory, setActiveCategory] = useState(savedState.activeCategory || null);
  const [visibleCount, setVisibleCount] = useState(INITIAL_VISIBLE_ITEMS);
  const loadMoreRef = useRef(null);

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

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError("");
    try {
      const [catRes, menuRes] = await Promise.all([
        fetchCategories(),
        fetchMenu(),
      ]);
      const loadedCategories = catRes.data.data;
      const loadedItems = menuRes.data.data;
      if (!Array.isArray(loadedCategories) || !Array.isArray(loadedItems)) {
        throw new Error("The menu API returned an invalid response");
      }

      const orderedItems = getStableMenuOrder(loadedItems);
      setCategories(loadedCategories);
      setItems(orderedItems);
      setActiveCategory((currentCategory) =>
        currentCategory && !loadedCategories.some((category) => category._id === currentCategory)
          ? null
          : currentCategory
      );
      setMenuReady(true);
    } catch (err) {
      console.error("Failed to load menu:", err);
      setLoadError("We couldn't load the menu. Please try again.");
    } finally {
      setLoading(false);
      setCategoriesLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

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
      const itemCategoryId = typeof item.category === "object"
        ? item.category?._id
        : item.category;
      const matchesCategory = activeCategory ? itemCategoryId === activeCategory : true;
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
          ) : loadError ? (
            <EmptyState
              icon={SearchX}
              title="Menu unavailable"
              description={loadError}
              action={
                <button
                  type="button"
                  onClick={load}
                  className="rounded-full bg-accent px-5 py-2 text-sm font-semibold text-white hover:bg-accent-dark"
                >
                  Try again
                </button>
              }
            />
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

      </main>
    </div>
    </>
  );
};

export default Home;
