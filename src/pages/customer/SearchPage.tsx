import { useState, useMemo, useEffect } from 'react';
import { useStore } from '@/context/StoreContext';
import { ProductCard } from '@/components/ProductCard';
import { useRouter } from '@/context/RouterContext';
import { SlidersHorizontal, X } from 'lucide-react';
import type { Product } from '@/types';
import { api } from '@/services/api';

export function SearchPage({ initialQuery, initialCategory }: { initialQuery?: string; initialCategory?: string }) {
  const { products, categories } = useStore();
  const { navigate } = useRouter();
  const [selectedCategory, setSelectedCategory] = useState<string | null>(initialCategory || null);
  const [sortBy, setSortBy] = useState<string>('relevance');
  const [priceRange, setPriceRange] = useState<[number, number]>([0, 10000]);
  const [minRating, setMinRating] = useState<number>(0);
  const [showFilters, setShowFilters] = useState(false);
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
    if (cat) {
      navigate(`/search?category=${encodeURIComponent(cat)}`);
    } else {
      navigate('/search');
    }
  };

  const FilterPanel = () => (
    <div className="space-y-5">
      <div>
        <h3 className="font-semibold text-sm text-gray-900 mb-2">Category</h3>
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
        <div className="space-y-2">
          <div className="flex gap-2">
            <input
              type="number"
              value={priceRange[0]}
              onChange={(e) => setPriceRange([Number(e.target.value), priceRange[1]])}
              className="w-20 border border-gray-300 rounded px-2 py-1 text-sm"
              placeholder="Min"
            />
            <span className="text-gray-400 self-center">-</span>
            <input
              type="number"
              value={priceRange[1]}
              onChange={(e) => setPriceRange([priceRange[0], Number(e.target.value)])}
              className="w-20 border border-gray-300 rounded px-2 py-1 text-sm"
              placeholder="Max"
            />
          </div>
          <div className="flex flex-wrap gap-1.5">
            {[[0, 500], [500, 1000], [1000, 3000], [3000, 10000]].map(([min, max]) => (
              <button
                key={`${min}-${max}`}
                onClick={() => setPriceRange([min, max])}
                className={`text-xs px-2 py-1 rounded border ${priceRange[0] === min && priceRange[1] === max ? 'bg-[#fff8e1] border-[#f08804] text-[#b85e00]' : 'border-gray-300 text-gray-600'}`}
              >
                ₹{min} - ₹{max}
              </button>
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
    <div className="bg-[#eaeded] min-h-screen">
      <div className="max-w-7xl mx-auto px-4 py-4">
        <div className="flex gap-4">
          {/* Desktop filters */}
          <aside className="hidden md:block w-56 bg-white rounded-lg p-4 h-fit sticky top-[110px]">
            <FilterPanel />
          </aside>

          {/* Results */}
          <div className="flex-1">
            {selectedCategoryInfo && (
              <section className="mb-3 overflow-hidden rounded-lg bg-white" aria-label={`${selectedCategoryInfo.name} category`}>
                {selectedCategoryInfo.imageUrl && (
                  <img src={selectedCategoryInfo.imageUrl} alt="" className="h-36 w-full object-cover" />
                )}
                <div className="p-4">
                  <h1 className="text-lg font-semibold text-gray-900">{selectedCategoryInfo.name}</h1>
                  {selectedCategoryInfo.description && <p className="mt-1 text-sm text-gray-600">{selectedCategoryInfo.description}</p>}
                </div>
              </section>
            )}
            <div className="bg-white rounded-lg p-3 mb-3 flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-700">
                  {serverLoading ? 'Searching…' : `${filtered.length} result${filtered.length !== 1 ? 's' : ''}`}
                  {query && <span> for <span className="font-semibold">"{initialQuery}"</span></span>}
                  {selectedCategory && <span> in <span className="font-semibold">{selectedCategory}</span></span>}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setShowFilters(true)}
                  className="md:hidden flex items-center gap-1 text-sm border border-gray-300 rounded px-2 py-1"
                >
                  <SlidersHorizontal size={14} /> Filters
                </button>
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value)}
                  className="text-sm border border-gray-300 rounded px-2 py-1.5 focus:outline-none focus:ring-2 focus:ring-[#febd69]"
                >
                  <option value="relevance">Sort: Relevance</option>
                  <option value="price-low">Price: Low to High</option>
                  <option value="price-high">Price: High to Low</option>
                  <option value="rating">Avg. Customer Rating</option>
                  <option value="newest">Newest Arrivals</option>
                </select>
              </div>
              {serverError && <p role="alert" className="mb-3 rounded border border-red-200 bg-red-50 p-3 text-sm text-red-700">{serverError}</p>}
            </div>

            {filtered.length === 0 ? (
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
        <div className="fixed inset-0 z-50 md:hidden">
          <div className="absolute inset-0 bg-black/50" onClick={() => setShowFilters(false)} />
          <div className="absolute left-0 top-0 bottom-0 w-72 bg-white p-4 overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-bold text-lg">Filters</h2>
              <button onClick={() => setShowFilters(false)}><X size={20} /></button>
            </div>
            <FilterPanel />
            <button
              onClick={() => setShowFilters(false)}
              className="w-full mt-4 bg-[#ffd814] hover:bg-[#f7ca00] text-gray-900 font-medium py-2 rounded-full border border-[#fcd200]"
            >
              Show {filtered.length} Results
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
