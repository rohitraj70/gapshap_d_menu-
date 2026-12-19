import { createContext, useContext, useEffect, useState, useCallback } from "react";

const FavoritesContext = createContext(null);
const FAVORITES_KEY = "gapshap_favorites";
const readStored = (key, fallback = []) => {
  try {
    const stored = localStorage.getItem(key);
    return stored ? JSON.parse(stored) : fallback;
  } catch {
    return fallback;
  }
};

export const FavoritesProvider = ({ children }) => {
  const [favorites, setFavorites] = useState(() => readStored(FAVORITES_KEY));

  useEffect(() => {
    localStorage.setItem(FAVORITES_KEY, JSON.stringify(favorites));
  }, [favorites]);

  const isFavorite = useCallback(
    (itemId) => favorites.some((f) => f.menuItemId === itemId || f._id === itemId),
    [favorites]
  );

  const toggleFavorite = useCallback(
    (item) => {
      if (isFavorite(item._id)) {
        setFavorites((prev) => prev.filter((f) => f._id !== item._id));
      } else {
        setFavorites((prev) => [...prev, item]);
      }
    },
    [isFavorite]
  );

  const value = {
    favorites,
    isFavorite,
    toggleFavorite,
  };

  return <FavoritesContext.Provider value={value}>{children}</FavoritesContext.Provider>;
};

export const useFavorites = () => {
  const ctx = useContext(FavoritesContext);
  if (!ctx) throw new Error("useFavorites must be used within FavoritesProvider");
  return ctx;
};
