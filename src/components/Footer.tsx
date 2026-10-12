import { Link } from '@/context/RouterContext';
import { useStore } from '@/context/StoreContext';
import { BrandLogo } from '@/components/BrandLogo';

export function Footer() {
  const { categories } = useStore();

  return (
    <footer className="mt-12">
      {/* Back to top */}
      <button
        onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
        className="w-full bg-[#286b68] hover:bg-[#245957] text-white text-sm py-3 transition-colors"
      >
        Back to top
      </button>

      {/* Main footer */}
      <div className="bg-[#245957] text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 sm:py-10 grid grid-cols-2 md:grid-cols-4 gap-x-4 gap-y-7 sm:gap-8">
          <div>
            <h3 className="font-bold text-base mb-3">Get to Know Us</h3>
            <ul className="break-words space-y-2 text-sm text-gray-300">
              <li><a href="#/" className="hover:underline">About ShinePro</a></li>
              <li><a href="#/" className="hover:underline">Careers</a></li>
              <li><a href="#/" className="hover:underline">Press Releases</a></li>
              <li><a href="#/" className="hover:underline">ShinePro Science</a></li>
            </ul>
          </div>
          <div>
            <h3 className="font-bold text-base mb-3">Shop with Us</h3>
            <ul className="break-words space-y-2 text-sm text-gray-300">
              {categories.map((c) => (
                <li key={c.id || c.name}>
                  <Link to={`/search?category=${encodeURIComponent(c.name)}`} className="break-words hover:underline">{c.name}</Link>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <h3 className="font-bold text-base mb-3">Customer Service</h3>
            <ul className="break-words space-y-2 text-sm text-gray-300">
              <li><a href="#/" className="hover:underline">Your Account</a></li>
              <li><a href="#/" className="hover:underline">Your Orders</a></li>
              <li><a href="#/" className="hover:underline">Shipping Rates</a></li>
              <li><a href="#/" className="hover:underline">Returns & Replacements</a></li>
              <li><a href="#/" className="hover:underline">Help Center</a></li>
            </ul>
          </div>
          <div>
            <h3 className="font-bold text-base mb-3">Let Us Help You</h3>
            <ul className="break-words space-y-2 text-sm text-gray-300">
              <li><a href="#/" className="hover:underline">ShinePro and COVID-19</a></li>
              <li><a href="#/" className="hover:underline">Your Orders</a></li>
              <li><a href="#/" className="hover:underline">Track Package</a></li>
              <li><a href="#/" className="hover:underline">Shipping Policies</a></li>
            </ul>
          </div>
        </div>
      </div>

      {/* Logo bar */}
      <div className="bg-[#123735] text-white py-6 px-4 text-center border-t border-[#286b68]">
        <BrandLogo className="mx-auto h-20 w-20" />
        <p className="mx-auto max-w-3xl break-words text-xs text-gray-400 mt-2">
          Conditions of Use & Sale | Privacy Notice | Interest-Based Ads | © 2025, ShinePro.com
        </p>
      </div>
    </footer>
  );
}
