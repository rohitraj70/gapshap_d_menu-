import { useEffect, useState } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import { ArrowLeft, ImageOff, Sparkles } from "lucide-react";
import FavoriteButton from "../components/FavoriteButton";
import EmptyState from "../components/EmptyState";
import { fetchMenuItem } from "../services/api";

const FoodDetails = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [item, setItem] = useState(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: "auto" });

    const load = async () => {
      setLoading(true);
      try {
        const { data } = await fetchMenuItem(id);
        setItem(data.data);
      } catch (err) {
        setNotFound(true);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [id]);

  if (loading) {
    return (
      <div className="min-h-screen bg-cream">
        <div className="aspect-square skeleton animate-shimmer" />
        <div className="p-4 space-y-3">
          <div className="h-6 w-2/3 rounded skeleton animate-shimmer" />
          <div className="h-4 w-full rounded skeleton animate-shimmer" />
        </div>
      </div>
    );
  }

  if (notFound || !item) {
    return (
      <div className="min-h-screen bg-cream flex flex-col">
        <button onClick={() => navigate(-1)} className="p-4 text-brown-dark self-start">
          <ArrowLeft size={22} />
        </button>
        <EmptyState
          title="Dish not found"
          description="This item may have been removed from the menu."
          action={
            <Link to="/" className="text-accent font-semibold text-sm">
              Back to menu
            </Link>
          }
        />
      </div>
    );
  }

  const prices = item.variants?.length
    ? item.variants.map((variant) => ({
        price: variant.salePrice ?? variant.price,
        originalPrice: variant.price,
      }))
    : [{ price: item.salePrice ?? item.price, originalPrice: item.price }];
  const lowestPrice = prices.reduce((lowest, option) =>
    Number(option.price) < Number(lowest.price) ? option : lowest
  );
  const displayPrice = lowestPrice.price;
  const originalPrice = lowestPrice.originalPrice;
  const shouldShowDealBadge = Number(originalPrice) > Number(displayPrice);

  return (
    <div className="min-h-screen bg-cream pb-6 sm:pb-32">
      <div className="relative mx-auto aspect-[4/3] w-full max-w-5xl overflow-hidden bg-cream-dark sm:aspect-[16/10] sm:rounded-b-[1.8rem] lg:aspect-[16/9] lg:rounded-[1.8rem] lg:mt-6 lg:shadow-soft">
        {item.image?.url ? (
          <img src={item.image.url} alt={item.name} className="h-full w-full object-cover object-center" />
        ) : (
          <div className="flex h-full w-full items-center justify-center text-brown-light/50">
            <ImageOff size={40} />
          </div>
        )}

        <div className="absolute inset-0 bg-gradient-to-t from-brown-dark/80 via-brown-dark/10 to-transparent" />

        <button
          onClick={() => navigate(-1)}
          aria-label="Go back"
          className="details-control absolute left-4 top-4 flex h-10 w-10 items-center justify-center rounded-full bg-[#1f1714]/90 text-[#f8f0e8] shadow-card backdrop-blur transition-colors border border-[#4d3b31] sm:left-6 sm:top-6"
        >
          <ArrowLeft size={20} />
        </button>

        <div className="absolute right-4 top-4 sm:right-6 sm:top-6">
          <FavoriteButton item={item} size={20} />
        </div>

        {item.featured && (
          <span className="absolute bottom-4 left-4 rounded-full bg-accent px-3 py-1.5 text-xs font-bold text-white shadow sm:bottom-6 sm:left-6">
            Most Loved ❤️
          </span>
        )}
      </div>

      <div className="mx-auto max-w-3xl animate-fade-up px-4 pb-24 pt-6 sm:pb-32 sm:pt-8">
        <div className="rounded-[1.7rem] border border-brown/10 bg-white p-4 shadow-[0_22px_50px_-28px_rgba(68,48,38,0.45)] dark:border-[#4d3b31] dark:bg-[#221b18] dark:shadow-[0_18px_40px_-26px_rgba(0,0,0,0.82)] sm:p-5">
          <div className="flex items-start justify-between gap-4">
            <div>
              <div className="mb-2 flex items-center gap-2">
                {item.category?.name && (
                  <span className="inline-flex items-center rounded-full bg-cream-dark px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.12em] text-brown-light">
                    {item.category.name}
                  </span>
                )}
                {shouldShowDealBadge && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.12em] text-emerald-700">
                    <Sparkles size={11} /> Deal
                  </span>
                )}
              </div>
              <h1 className="font-display text-2xl font-bold leading-tight text-brown-dark sm:text-[2rem]">{item.name}</h1>
            </div>

            <div className="text-right">
              {shouldShowDealBadge && (
                <div className="mb-1 text-xs font-semibold text-brown-light line-through">₹{originalPrice}</div>
              )}
              <div className="font-display text-2xl font-bold text-accent">₹{displayPrice}</div>
            </div>
          </div>

          {item.description && (
            <p className="mt-4 text-sm leading-6 text-brown-light">{item.description}</p>
          )}
        </div>

        {item.variants?.length > 0 && (
          <div className="mt-6 rounded-[1.7rem] border border-brown/10 bg-white p-4 shadow-[0_18px_32px_-26px_rgba(68,48,38,0.5)] dark:border-[#4d3b31] dark:bg-[#221b18] dark:shadow-[0_18px_36px_-28px_rgba(0,0,0,0.8)] sm:p-5">
            <div className="mb-3 flex items-center justify-between gap-3">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-brown-light">Sizes and prices</p>
                <h2 className="mt-1 text-base font-semibold text-brown-dark">Available portions</h2>
              </div>
              <div className="rounded-full bg-[#f7f0ea] px-2.5 py-1 text-[10px] font-semibold text-brown-light">
                {item.variants.length} options
              </div>
            </div>

            <div className="grid gap-2.5 sm:grid-cols-2">
              {item.variants.map((variant) => {
                const variantPrice = variant.salePrice ?? variant.price;
                const hasVariantDiscount = variant.salePrice != null && variant.salePrice < variant.price;

                return (
                  <div
                    key={variant.label}
                    className="flex items-center justify-between rounded-2xl border border-brown/15 bg-white p-3 text-brown-dark dark:border-[#5b4032] dark:bg-[#2b211c] dark:text-[#fff8f0]"
                  >
                    <div className="min-w-0">
                      <div className="font-semibold">{variant.label}</div>
                      {hasVariantDiscount && (
                        <div className="text-[10px] font-semibold text-brown-light line-through">₹{variant.price}</div>
                      )}
                    </div>

                    <div className="text-right">
                      <div className="font-display text-lg font-bold text-brown-dark dark:text-[#fff8f0]">₹{variantPrice}</div>
                      {hasVariantDiscount && (
                        <div className="text-[10px] font-bold uppercase tracking-[0.12em] text-emerald-600">Save</div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {!item.available && (
          <div className="mt-8 rounded-[1.3rem] bg-cream-dark px-4 py-3 text-center text-sm font-semibold text-brown-dark">
            Currently unavailable
          </div>
        )}
      </div>
    </div>
  );
};

export default FoodDetails;
