import { useState, useMemo, useEffect, useRef } from 'react';
import { useStore } from '@/context/StoreContext';
import { ProductCard } from '@/components/ProductCard';
import { LoadingIndicator, LoadingSpinner } from '@/components/LoadingIndicator';
import { useRouter } from '@/context/RouterContext';
import { SlidersHorizontal, X } from 'lucide-react';
import type { Product } from '@/types';
import { api } from '@/services/api';

export function SearchPage({ initialQuery, initialCategory }: { initialQuery?: string; initialCategory?: string }) {
  const { products, categories, loading: storeLoading } = useStore();
  const { navigate } = useRouter();
  const [selectedCategory, setSelectedCategory] = useState<string | null>(initialCategory || null);
  const [sortBy, setSortBy] = useState<string>('relevance');
  const [priceRange, setPriceRange] = useState<[number, number]>([0, 10000]);
  const [minRating, setMinRating] = useState<number>(0);
  const [showFilters, setShowFilters] = useState(false);
  const activePriceHandle = useRef<{ handle: number; pointerId: number } | null>(null);
  const [serverProducts, setServerProducts] = useState<Product[] | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);
  const [serverLoading, setServerLoading] = useState(false);

  useEffect(() => {
    setSelectedCategory(initialCategory || null);
  }, [initialCategory]);

  useEffect(() => {
    const q = initialQuery?.trim();
    if (!q && !selectedCategory) {
      setServerProducts(null);
      setServerError(null);
      setServerLoading(false);
      return;
    }
    let active = true;
    const timer = window.setTimeout(() => {
      setServerLoading(true);
      setServerError(null);
      api.products.list({
        q,
        category: selectedCategory || undefined,
        minPrice: priceRange[0],
        maxPrice: priceRange[1],
        sort: sortBy === 'price-low' ? 'price_asc'
          : sortBy === 'price-high' ? 'price_desc'
            : sortBy === 'rating' ? 'rating'
              : sortBy === 'newest' || sortBy === 'relevance' ? 'newest'
                : undefined,
      }).then((result) => {
        if (active) setServerProducts(result);
      }).catch((error: unknown) => {
        if (active) {
          setServerProducts([]);
          setServerError(error instanceof Error ? error.message : 'Unable to search products.');
        }
      }).finally(() => {
        if (active) setServerLoading(false);
      });
    }, 250);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [initialQuery, selectedCategory, priceRange, sortBy]);

  const query = initialQuery?.toLowerCase() || '';
  const selectedCategoryInfo = categories.find((category) => category.name === selectedCategory);

  const filtered = useMemo(() => {
    let result: Product[] = [...(serverProducts ?? products)];

    if (query) {
      result = result.filter((p) =>
        p.name.toLowerCase().includes(query) ||
        p.description.toLowerCase().includes(query) ||
        p.brand.toLowerCase().includes(query) ||
        p.category.toLowerCase().includes(query)
      );
    }

    if (selectedCategory) {
      result = result.filter((p) => p.category === selectedCategory);
    }

    result = result.filter((p) => p.price >= priceRange[0] && p.price <= priceRange[1]);

    if (minRating > 0) {
      result = result.filter((p) => p.rating >= minRating);
    }

    switch (sortBy) {
      case 'price-low':
        result.sort((a, b) => a.price - b.price);
        break;
      case 'price-high':
        result.sort((a, b) => b.price - a.price);
        break;
      case 'rating':
        result.sort((a, b) => b.rating - a.rating);
        break;
      case 'newest':
        result.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
        break;
    }

    return result;
  }, [products, serverProducts, query, selectedCategory, priceRange, minRating, sortBy]);

  const updateCategoryFilter = (cat: string | null) => {
    setSelectedCategory(cat);
    const params = new URLSearchParams();
    if (initialQuery) params.set('q', initialQuery);
    if (cat) params.set('category', cat);
    navigate(`/search${params.size ? `?${params.toString()}` : ''}`);
  };

  const clearFilters = () => {
    updateCategoryFilter(null);
    setPriceRange([0, 10000]);
    setMinRating(0);
  };

  const updatePriceFromPointer = (clientX: number, bounds: DOMRect, handle: number) => {
    if (bounds.width === 0) return;
    const position = Math.max(0, Math.min(1, (clientX - bounds.left) / bounds.width));
    const value = Math.round((position * 10000) / 100) * 100;
    setPriceRange(([min, max]) => handle === 0
      ? [Math.min(value, max - 100), max]
      : [min, Math.max(value, min + 100)]);
  };

  const FilterPanel = () => (
    <div className="space-y-5">
      <div>
        <div className="mb-2 flex items-center justify-between gap-2">
          <h3 className="font-semibold text-sm text-gray-900">Category</h3>
          <button
            type="button"
            onClick={clearFilters}
            disabled={!selectedCategory && priceRange[0] === 0 && priceRange[1] === 10000 && minRating === 0}
            className="text-xs text-gray-500 underline decoration-gray-300 underline-offset-2 hover:text-gray-900 disabled:cursor-default disabled:no-underline disabled:opacity-50"
          >
            Clear filters
          </button>
        </div>
        <div className="space-y-1.5">
          <label className="flex items-center gap-2 text-sm cursor-pointer">
            <input type="radio" checked={!selectedCategory} onChange={() => updateCategoryFilter(null)} className="accent-[#f08804]" />
            <span>All Categories</span>
          </label>
          {categories.map((category) => (
            <label key={category.id || category.name} className="flex items-center gap-2 text-sm cursor-pointer">
              <input type="radio" checked={selectedCategory === category.name} onChange={() => updateCategoryFilter(category.name)} className="accent-[#f08804]" />
              <span className="min-w-0 flex-1">{category.name}</span>
              <span className="text-xs text-gray-400">{category.productCount ?? category.count}</span>
            </label>
          ))}
        </div>
      </div>

      <div>
        <h3 className="font-semibold text-sm text-gray-900 mb-2">Price Range</h3>
        <div className="space-y-3">
          <div className="flex items-center justify-between text-xs text-gray-600" aria-live="polite">
            <span>₹{priceRange[0]}</span>
            <span>₹{priceRange[1]}</span>
          </div>
          <div
            className="relative h-8 touch-none select-none"
          >
            <div className="absolute left-0 right-0 top-1/2 h-1 -translate-y-1/2 rounded-full bg-gray-200" />
            <div
              className="absolute top-1/2 h-1 -translate-y-1/2 rounded-full bg-[#f08804]"
              style={{
                left: `${(priceRange[0] / 10000) * 100}%`,
                width: `${((priceRange[1] - priceRange[0]) / 10000) * 100}%`,
              }}
            />
            {priceRange.map((value, index) => (
              <div
                key={index}
                role="slider"
                tabIndex={0}
                aria-label={index === 0 ? 'Minimum price' : 'Maximum price'}
                aria-valuemin={index === 0 ? 0 : priceRange[0] + 100}
                aria-valuemax={index === 0 ? priceRange[1] - 100 : 10000}
                aria-valuenow={value}
                aria-valuetext={`₹${value}`}
                onPointerDown={(event) => {
                  if (!event.isPrimary || event.button !== 0) return;
                  event.preventDefault();
                  event.stopPropagation();
                  activePriceHandle.current = { handle: index, pointerId: event.pointerId };
                  event.currentTarget.setPointerCapture(event.pointerId);
                }}
                onPointerMove={(event) => {
                  const drag = activePriceHandle.current;
                  if (drag?.handle === index && drag.pointerId === event.pointerId && event.buttons !== 0) {
                    const track = event.currentTarget.parentElement;
                    if (track) updatePriceFromPointer(event.clientX, track.getBoundingClientRect(), index);
                  } else if (drag?.pointerId === event.pointerId && event.buttons === 0) {
                    activePriceHandle.current = null;
                  }
                }}
                onPointerUp={(event) => {
                  if (activePriceHandle.current?.pointerId !== event.pointerId) return;
                  activePriceHandle.current = null;
                  if (event.currentTarget.hasPointerCapture(event.pointerId)) {
                    event.currentTarget.releasePointerCapture(event.pointerId);
                  }
                }}
                onPointerCancel={(event) => {
                  if (activePriceHandle.current?.pointerId === event.pointerId) activePriceHandle.current = null;
                }}
                onLostPointerCapture={(event) => {
                  if (activePriceHandle.current?.pointerId === event.pointerId) activePriceHandle.current = null;
                }}
                onKeyDown={(event) => {
                  if (!['ArrowLeft', 'ArrowDown', 'ArrowRight', 'ArrowUp', 'Home', 'End'].includes(event.key)) return;
                  event.preventDefault();
                  const nextValue = event.key === 'Home' ? 0
                    : event.key === 'End' ? 10000
                      : value + (event.key === 'ArrowRight' || event.key === 'ArrowUp' ? 100 : -100);
                  setPriceRange(([min, max]) => index === 0
                    ? [Math.max(0, Math.min(nextValue, max - 100)), max]
                    : [min, Math.min(10000, Math.max(nextValue, min + 100))]);
                }}
                className="absolute top-1/2 z-10 h-4 w-4 -translate-x-1/2 -translate-y-1/2 cursor-pointer rounded-full border-2 border-white bg-[#f08804] shadow-[0_0_0_1px_#f08804] outline-none focus-visible:ring-2 focus-visible:ring-[#286b68]"
                style={{ left: `${(value / 10000) * 100}%` }}
              />
            ))}
          </div>
        </div>
      </div>

      <div>
        <h3 className="font-semibold text-sm text-gray-900 mb-2">Customer Rating</h3>
        <div className="space-y-1.5">
          {[4, 3, 2, 1].map((r) => (
            <label key={r} className="flex items-center gap-2 text-sm cursor-pointer">
              <input type="radio" checked={minRating === r} onChange={() => setMinRating(r)} className="accent-[#f08804]" />
              <span>{r}★ & above</span>
            </label>
          ))}
          <label className="flex items-center gap-2 text-sm cursor-pointer">
            <input type="radio" checked={minRating === 0} onChange={() => setMinRating(0)} className="accent-[#f08804]" />
            <span>All Ratings</span>
          </label>
        </div>
      </div>
    </div>
  );

  return (
    <div className="bg-[#edf4f4] min-h-screen">
      <div className="mx-auto max-w-7xl px-4 py-6 sm:py-8">
        <div className="flex min-w-0 gap-4">
          {/* Desktop filters */}
          <aside className="hidden w-56 shrink-0 rounded-lg bg-white p-4 lg:sticky lg:top-[110px] lg:block lg:h-fit">
            <FilterPanel />
          </aside>

          {/* Results */}
          <div className="min-w-0 flex-1">
            {/* {selectedCategoryInfo && (
              <section className="mb-3 overflow-hidden rounded-lg bg-white" aria-label={`${selectedCategoryInfo.name} category`}>
                {selectedCategoryInfo.imageUrl && (
                  <img src={selectedCategoryInfo.imageUrl} alt="" className="h-36 w-full object-cover" />
                )}
                <div className="p-4">
                  <h1 className="text-lg font-semibold text-gray-900">{selectedCategoryInfo.name}</h1>
                  {selectedCategoryInfo.description && <p className="mt-1 text-sm text-gray-600">{selectedCategoryInfo.description}</p>}
                </div>
              </section>
            )} */}  
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-lg bg-white p-3">
              <div>
                <p className="text-sm text-gray-700">
                  {serverLoading && <LoadingSpinner className="mr-1 h-3.5 w-3.5 align-[-2px]" />}
                  {serverLoading ? 'Searching…' : `${filtered.length} result${filtered.length !== 1 ? 's' : ''}`}
                  {query && <span> for <span className="font-semibold">"{initialQuery}"</span></span>}
                  {selectedCategory && <span> in <span className="font-semibold">{selectedCategory}</span></span>}
                </p>
              </div>
              <div className="flex w-full flex-wrap items-center justify-between gap-2 sm:w-auto">
                <button
                  onClick={() => setShowFilters(true)}
                  className="flex items-center gap-1 rounded border border-gray-300 px-2 py-1 text-sm lg:hidden"
                >
                  <SlidersHorizontal size={14} /> Filters
                </button>
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value)}
                  className="min-w-0 max-w-full flex-1 rounded border border-gray-300 px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#9de8e1] sm:flex-none"
                >
                  <option value="relevance">Sort: Relevance</option>
                  <option value="price-low">Price: Low to High</option>
                  <option value="price-high">Price: High to Low</option>
                  <option value="rating">Avg. Customer Rating</option>
                  <option value="newest">Newest Arrivals</option>
                </select>
              </div>
            </div>
            {serverError && <p role="alert" className="mb-3 rounded border border-red-200 bg-red-50 p-3 text-sm text-red-700">{serverError}</p>}

            {(serverLoading || (storeLoading && products.length === 0)) && filtered.length === 0 ? (
              <LoadingIndicator label="Searching products..." className="rounded-lg bg-white py-12" />
            ) : filtered.length === 0 ? (
              <div className="bg-white rounded-lg p-8 text-center">
                <p className="text-gray-500 text-lg">{selectedCategoryInfo ? `No products in ${selectedCategoryInfo.name} yet` : 'No products found'}</p>
                <p className="text-sm text-gray-400 mt-2">{selectedCategoryInfo ? 'This category is available and may receive products soon.' : 'Try adjusting your filters or search terms'}</p>
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 justify-items-center">
                {filtered.map((p) => (
                  <ProductCard key={p.id} product={p} />
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Mobile filter drawer */}
      {showFilters && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-black/50" onClick={() => setShowFilters(false)} />
          <div className="absolute bottom-0 left-0 top-0 w-[min(20rem,calc(100vw-2rem))] overflow-y-auto bg-white p-4">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-bold text-lg">Filters</h2>
              <button type="button" onClick={() => setShowFilters(false)} aria-label="Close filters"><X size={20} /></button>
            </div>
            <FilterPanel />
            <button
              onClick={() => setShowFilters(false)}
              className="w-full mt-4 bg-[#9de8e1] hover:bg-[#75d8d0] text-gray-900 font-medium py-2 rounded-full border border-[#75d8d0]"
            >
              Show {filtered.length} Results
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
