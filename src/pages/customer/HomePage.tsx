import { Link } from '@/context/RouterContext';
import { useStore } from '@/context/StoreContext';
import { ProductCard } from '@/components/ProductCard';
import { LoadingIndicator } from '@/components/LoadingIndicator';
import { formatINR, discountPercent } from '@/utils/format';
import { Truck, Shield, RefreshCw, Headphones, Package } from 'lucide-react';
import type { Advertisement } from '@/services/api';
import type { Category, Product } from '@/types';

export function HomePage() {
  const { products, categories, ads, loading } = useStore();

  if (loading && products.length === 0 && categories.length === 0) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center bg-[#edf4f4]">
        <LoadingIndicator label="Loading the ShinePro store..." />
      </div>
    );
  }

  const activeAds = ads.filter((ad) => ad.isActive);
  const heroAd = activeAds.find((ad) => {
    const placement = ad.placement.toLowerCase();
    return placement.includes('hero') || placement.includes('home');
  });
  const bannerAd = activeAds.find((ad) => ad.placement.toLowerCase().includes('banner'));
  const sidebarAd = activeAds.find((ad) => ad.placement.toLowerCase().includes('sidebar'));
  const heroCategory = categories[0];

  const dealsProducts = products.filter((p) => discountPercent(p.mrp, p.price) >= 20).slice(0, 10);

  return (
    <div className="bg-[#edf4f4] min-h-screen">
      {(heroAd || heroCategory) && (
        <section aria-label="Featured advertisement" className="bg-gradient-to-b from-[#c3d5da] to-[#edf4f4] px-4 pt-4 pb-2">
          <div className="mx-auto max-w-7xl">
            {heroAd ? (
              <AdvertisementLink ad={heroAd} className="group relative block aspect-[16/7] min-h-40 max-h-[34rem] w-full overflow-hidden rounded-lg bg-[#36a9a1] shadow-sm sm:min-h-56" imageClassName="object-cover" />
            ) : heroCategory ? (
              <Link
                to={`/search?category=${encodeURIComponent(heroCategory.name)}`}
                className="group relative block aspect-[16/7] min-h-40 max-h-[34rem] w-full overflow-hidden rounded-lg bg-[#36a9a1] shadow-sm sm:min-h-56"
              >
                {(heroCategory.imageUrl || products.find((product) => product.category === heroCategory.name)?.images[0]) && (
                  <img
                    src={heroCategory.imageUrl || products.find((product) => product.category === heroCategory.name)?.images[0]}
                    alt=""
                    className="absolute inset-0 h-full w-full object-cover opacity-85 transition-all duration-300 group-hover:scale-105 group-hover:opacity-95"
                  />
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-[#123735]/85 via-[#123735]/20 to-transparent" />
                <div className="absolute bottom-0 left-0 right-0 p-4 sm:p-6 lg:p-8">
                  <h2 className="text-xl font-bold leading-tight text-white sm:text-2xl lg:text-4xl">{heroCategory.name}</h2>
                  <p className="mt-1 text-sm text-white/85 sm:text-base">{heroCategory.description || `Explore products in ${heroCategory.name}`}</p>
                  <span className="mt-3 inline-block text-sm font-semibold text-[#9de8e1] group-hover:underline">Shop now →</span>
                </div>
              </Link>
            ) : null}
          </div>
        </section>
      )}

      {/* Category cards */}
      <div className="max-w-7xl mx-auto px-4 mt-4">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4">
          {categories.map((category) => {
            const sample = products.find((p) => p.category === category.name);
            const image = category.imageUrl || sample?.images[0];
            return (
              <Link
                key={category.id || category.name}
                to={`/search?category=${encodeURIComponent(category.name)}`}
                className="group flex min-h-64 min-w-0 flex-col rounded-lg bg-white p-3 text-center shadow-sm transition-shadow hover:shadow-md sm:min-h-72 sm:p-4 lg:min-h-80"
              >
                {image ? (
                  <div className="w-full h-36 mb-3 overflow-hidden rounded bg-gray-50 sm:h-44 lg:h-52">
                    <img src={image} alt="" className="w-full h-full object-contain group-hover:scale-105 transition-transform" />
                  </div>
                ) : (
                  <div className="flex w-full h-36 mb-3 items-center justify-center rounded bg-[#effbfa] text-[#496266] sm:h-44 lg:h-52">
                    <Package size={48} aria-hidden="true" />
                  </div>
                )}
                <p className="text-base font-semibold text-gray-900 group-hover:text-[#c45500] sm:text-lg">{category.name}</p>
                {category.description && <p className="mt-1 text-xs text-gray-500 line-clamp-2 sm:text-sm">{category.description}</p>}
                <p className="mt-auto pt-2 text-xs text-gray-500 sm:text-sm">{category.productCount ?? category.count} products</p>
              </Link>
            );
          })}
        </div>
      </div>

      {bannerAd && (
        <section aria-label="Banner advertisement" className="mx-auto mt-4 max-w-7xl px-4">
          <AdvertisementLink ad={bannerAd} className="group relative block aspect-[16/5] min-h-28 max-h-64 w-full overflow-hidden rounded-lg bg-[#36a9a1] shadow-sm sm:min-h-36" imageClassName="object-cover" />
        </section>
      )}

      {/* Today's Deals */}
      <div className={`mx-auto mt-4 max-w-7xl px-4 ${sidebarAd ? 'grid gap-4 lg:grid-cols-[minmax(0,1fr)_18rem]' : ''}`}>
        <div className="bg-white rounded-lg p-4 shadow-sm sm:p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-xl font-bold text-gray-900 sm:text-2xl">Today's Deals</h2>
            <Link to="/search" className="text-sm text-blue-600 hover:text-[#c45500] hover:underline">See more →</Link>
          </div>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
            {dealsProducts.map((p) => (
              <Link key={p.id} to={`/product/${p.id}`} className="group">
                <div className="aspect-square bg-gray-50 rounded overflow-hidden mb-2">
                  <img src={p.images[0]} alt={p.name} className="w-full h-full object-contain p-1 group-hover:scale-105 transition-transform" />
                </div>
                <p className="text-sm text-gray-700 line-clamp-2">{p.name}</p>
                <div className="flex items-baseline gap-1.5 mt-1">
                  <span className="text-base font-bold text-gray-900">{formatINR(p.price)}</span>
                  <span className="text-sm text-[#ff6161] font-medium">{discountPercent(p.mrp, p.price)}% off</span>
                </div>
              </Link>
            ))}
          </div>
        </div>
        {sidebarAd && (
          <aside aria-label="Sidebar advertisement" className="lg:sticky lg:top-24 lg:self-start">
            <AdvertisementLink ad={sidebarAd} className="group relative block min-h-56 overflow-hidden rounded-lg bg-[#36a9a1] shadow-sm sm:min-h-72 lg:min-h-[24rem]" imageClassName="object-cover" />
          </aside>
        )}
      </div>

      {categories.map((category) => (
        <ProductSection
          key={category.id || category.name}
          category={category}
          products={products.filter((product) => product.category === category.name).slice(0, 6)}
        />
      ))}

      {/* Feature strip */}
      <div className="max-w-7xl mx-auto px-4 mt-4 mb-6">
        <div className="bg-white rounded-lg p-4 shadow-sm sm:p-6">
          <div className="grid grid-cols-1 gap-4 min-[380px]:grid-cols-2 md:grid-cols-4">
            {[
              { icon: Truck, title: 'Free Delivery', desc: 'On qualifying orders' },
              { icon: RefreshCw, title: 'Easy Returns', desc: '7-day return policy' },
              { icon: Shield, title: 'Cash on Delivery', desc: 'Pay when your order arrives' },
              { icon: Headphones, title: '24/7 Support', desc: 'Dedicated help center' },
            ].map((f) => (
              <div key={f.title} className="flex min-w-0 items-center gap-3">
                <div className="w-12 h-12 bg-[#d7f5f2] rounded-full flex items-center justify-center shrink-0">
                  <f.icon size={22} className="text-[#f08804]" />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-gray-900">{f.title}</p>
                  <p className="text-xs text-gray-500">{f.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

function AdvertisementLink({
  ad,
  className,
  imageClassName,
}: {
  ad: Advertisement;
  className: string;
  imageClassName: string;
}) {
  const href = ad.targetUrl.startsWith('/') ? `#${ad.targetUrl}` : ad.targetUrl || '#/';

  return (
    <a href={href} className={className}>
      {ad.imageUrl && <img src={ad.imageUrl} alt="" className={`absolute inset-0 h-full w-full ${imageClassName}`} />}
      <div className="absolute inset-0 bg-gradient-to-t from-[#123735]/85 via-[#123735]/20 to-transparent" />
      <div className="absolute bottom-0 left-0 right-0 p-4 sm:p-6">
        <h2 className="text-xl font-bold leading-tight text-white sm:text-2xl">{ad.title}</h2>
        {ad.description && <p className="mt-1 line-clamp-2 text-sm text-white/85 sm:text-base">{ad.description}</p>}
        <span className="mt-3 inline-block text-sm font-semibold text-[#9de8e1] group-hover:underline">Shop now →</span>
      </div>
    </a>
  );
}

function ProductSection({ category, products }: { category: Category; products: Product[] }) {
  return (
    <div className="max-w-7xl mx-auto px-4 mt-4">
      <div className="bg-white rounded-lg p-4 shadow-sm sm:p-5">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="text-xl font-bold text-gray-900 sm:text-2xl">{category.name}</h2>
            {category.description && <p className="mt-1 text-sm text-gray-500">{category.description}</p>}
          </div>
          <Link to={`/search?category=${encodeURIComponent(category.name)}`} className="text-sm text-blue-600 hover:underline">View category</Link>
        </div>
        {products.length ? (
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
            {products.map((product) => <ProductCard key={product.id} product={product} />)}
          </div>
        ) : (
          <div className="rounded-md bg-gray-50 px-4 py-6 text-center">
            <p className="text-sm font-medium text-gray-700">No products in this category yet</p>
            <p className="mt-1 text-xs text-gray-500">Check back soon for new arrivals.</p>
          </div>
        )}
      </div>
    </div>
  );
}

// changes are there for git testing