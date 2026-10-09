import { Heart } from "lucide-react";
import { motion } from "framer-motion";
import { useFavorites } from "../context/FavoritesContext";

const FavoriteButton = ({ item, size = 18, className = "" }) => {
  const { isFavorite, toggleFavorite } = useFavorites();
  const active = isFavorite(item._id);

  return (
    <motion.button
      whileTap={{ scale: 0.85 }}
      onClick={(e) => {
        e.stopPropagation();
        toggleFavorite(item);
      }}
      aria-label={active ? "Remove from favorites" : "Add to favorites"}
      aria-pressed={active}
      className={`details-control flex h-9 w-9 items-center justify-center rounded-full bg-[#1f1714]/90 text-[#f8f0e8] shadow-card backdrop-blur transition-colors border border-[#4d3b31] ${className}`}
    >
      <Heart
        size={size}
        strokeWidth={2}
        className={active ? "fill-accent text-accent" : "text-current"}
      />
    </motion.button>
  );
};

export default FavoriteButton;
