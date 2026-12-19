import { memo } from "react";
import { ImageOff } from "lucide-react";
import { motion } from "framer-motion";
import { Link } from "react-router-dom";
import FavoriteButton from "./FavoriteButton";

const FoodCard = memo(({ item }) => {
  const priceOptions = item.variants?.length
    ? item.variants.map((variant) => ({
        price: variant.salePrice ?? variant.price,
        originalPrice: variant.price,
      }))
    : [{ price: item.salePrice ?? item.price, originalPrice: item.price }];
  const lowestPrice = priceOptions.reduce((lowest, option) =>
    Number(option.price) < Number(lowest.price) ? option : lowest
  );
  const startingPrice = lowestPrice.price;
  const hasDiscount = Number(lowestPrice.originalPrice) > Number(startingPrice);
  const discountPercent = hasDiscount
    ? Math.round(((lowestPrice.originalPrice - startingPrice) / lowestPrice.originalPrice) * 100)
    : 0;

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      className={`group relative overflow-hidden rounded-[1.2rem] border border-[#f0dfd0] bg-[#fffaf7] shadow-[0_18px_34px_-24px_rgba(68,48,38,0.8)] transition-transform duration-200 hover:-translate-y-0.5 dark:border-[#453730] dark:bg-[#2a211d] ${
        !item.available ? "opacity-60" : ""
      }`}
    >
      <Link to={`/food/${item._id}`} className="block">
        <div className="relative aspect-[4/3] overflow-hidden bg-[#f5eadf] dark:bg-[#332821]">
          {item.image?.url ? (
            <img
              src={item.image.url}
              alt={item.name}
              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
              loading="lazy"
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center text-brown-light/50">
              <ImageOff size={28} />
            </div>
          )}
          {item.featured && (
            <span className="absolute left-2 top-2 z-10 rounded-full bg-accent px-2 py-1 text-[11px] font-bold text-white shadow-md">
              Most Loved ❤️
            </span>
          )}
          {!item.available && (
            <span className="absolute inset-x-0 bottom-0 bg-brown-dark/85 text-cream text-xs font-semibold text-center py-1.5">
              Unavailable
            </span>
          )}
        </div>
      </Link>

      <FavoriteButton item={item} className="absolute top-2 right-2" />

      <div className="p-3">
        <Link to={`/food/${item._id}`}>
          <h3 className="line-clamp-2 break-words font-display text-[0.95rem] font-semibold leading-snug text-brown-dark dark:text-[#fff8f0] sm:line-clamp-1 sm:text-[1rem]">
            {item.name}
          </h3>
          {item.description && (
            <p className="mt-0.5 line-clamp-2 text-[11px] text-brown-light dark:text-[#d7bba3] sm:text-xs">{item.description}</p>
          )}
          {item.variants?.length > 0 && (
            <div className="mt-1 flex flex-wrap gap-x-2 gap-y-0.5 text-[10px] text-brown-light dark:text-[#d7bba3] sm:text-[11px]">
              {item.variants.map((variant) => (
                <span key={variant.label}>{variant.label}: ₹{variant.salePrice ?? variant.price}</span>
              ))}
            </div>
          )}
        </Link>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
          <span className="min-w-0 font-semibold text-accent">
            {item.variants?.length > 1 && <span className="mr-1 text-xs text-brown-light dark:text-[#d7bba3]">From</span>}
            {hasDiscount && <span className="mr-1 text-xs font-medium text-brown-light line-through dark:text-[#d7bba3]">₹{lowestPrice.originalPrice}</span>}
            ₹{startingPrice}
            {hasDiscount && <span className="ml-1 text-[10px] font-bold text-green-600">{discountPercent}% off</span>}
          </span>
        </div>
      </div>
    </motion.div>
  );
});

FoodCard.displayName = "FoodCard";

export default FoodCard;
