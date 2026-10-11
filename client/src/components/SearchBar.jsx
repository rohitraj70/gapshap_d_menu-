import { Search, X } from "lucide-react";
import { useState } from "react";

const SearchBar = ({
  value,
  onChange,
  suggestions = [],
  onSelectSuggestion,
  placeholder = "Search for chai, sandwiches, pasta…",
}) => {
  const [isFocused, setIsFocused] = useState(false);
  const showSuggestions = isFocused && value.trim() && suggestions.length > 0;

  return (
    <div className="relative z-20">
      <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-brown-light dark:text-[#f0c28c]" size={18} />
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onFocus={() => setIsFocused(true)}
        onBlur={() => setIsFocused(false)}
        onKeyDown={(event) => {
          if (event.key === "Escape") setIsFocused(false);
        }}
        aria-label="Search menu"
        aria-expanded={Boolean(showSuggestions)}
        aria-controls="menu-search-suggestions"
        autoComplete="off"
        placeholder={placeholder}
        className="w-full rounded-full border border-[#f0dfd0] bg-[#fffaf7] py-3 pl-11 pr-10 text-sm text-brown-dark shadow-[0_10px_24px_-18px_rgba(111,78,55,0.7)] outline-none transition-colors placeholder:text-brown-light/70 focus:border-accent dark:border-[#4d3b31] dark:bg-[#2d231f] dark:text-[#fff8f0] dark:placeholder:text-[#d7bba3]"
      />
      {value && (
        <button
          onClick={() => onChange("")}
          aria-label="Clear search"
          className="absolute right-3 top-1/2 -translate-y-1/2 text-brown-light transition-colors hover:text-brown-dark dark:text-[#f0c28c] dark:hover:text-[#fff8f0]"
        >
          <X size={16} />
        </button>
      )}
      {showSuggestions && (
        <ul
          id="menu-search-suggestions"
          className="absolute inset-x-0 top-full mt-2 max-h-72 overflow-y-auto rounded-2xl border border-[#f0dfd0] bg-[#fffaf7] p-1.5 shadow-xl dark:border-[#4d3b31] dark:bg-[#2d231f]"
        >
          {suggestions.map((item) => (
            <li key={item._id}>
              <button
                type="button"
                onPointerDown={(event) => event.preventDefault()}
                onClick={() => {
                  onSelectSuggestion(item);
                  setIsFocused(false);
                }}
                className="flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-left text-sm text-brown-dark transition-colors hover:bg-cream dark:text-[#fff8f0] dark:hover:bg-[#3a2e28]"
              >
                <span className="min-w-0 truncate font-semibold">{item.name}</span>
                {item.category?.name && (
                  <span className="shrink-0 text-xs text-brown-light dark:text-[#d7bba3]">
                    {item.category.name}
                  </span>
                )}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};

export default SearchBar;
