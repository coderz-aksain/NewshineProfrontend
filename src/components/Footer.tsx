import { BrandLogo } from '@/components/BrandLogo';
import { Link } from '@/context/RouterContext';
import { ArrowUp } from 'lucide-react';

type FooterLink = { label: string; href: string };
type FooterColumn = { id: string; title: string; links: FooterLink[] };

const columns: FooterColumn[] = [
  {
    id: 'get-to-know-us',
    title: 'Get to Know Us',
    links: [
      { label: 'About New Shine Line Pro', href: '/about' },
      { label: 'Careers', href: '/careers' },
      { label: 'Press Releases', href: '/press' },
      { label: 'Blog', href: '/blog' },
    ],
  },
  {
    id: 'let-us-help-you',
    title: 'Let Us Help You',
    links: [
      { label: 'Help Center', href: '/help' },
      { label: 'Shipping & Delivery', href: '/shipping' },
      { label: 'Returns & Replacements', href: '/returns' },
      { label: 'Contact Us', href: '/contact' },
      { label: 'Conditions of Use', href: '/terms' },
      { label: 'Privacy Notice', href: '/privacy' },
    ],
  },
];

export function Footer() {
  return (
    <footer className="relative mt-12 border-t border-slate-200 bg-white text-gray-900">
      <div className="px-4 py-10 sm:py-12">
        <div className="mx-auto max-w-7xl">
          <nav aria-label="Footer" className="grid gap-10 sm:grid-cols-2 lg:grid-cols-3 lg:gap-12">
            <div className="flex flex-col items-center gap-3 text-center sm:col-span-2 lg:col-span-1 lg:items-start lg:text-left">
              <Link to="/" aria-label="New Shine Line Pro home" className="shrink-0">
                <BrandLogo className="h-32 w-32" />
              </Link>
              <p className="max-w-xs text-sm leading-6 text-gray-600">
                Everyday cleaning essentials, all in one place.
              </p>
            </div>

            {columns.map((column) => (
              <section key={column.id} aria-labelledby={`footer-${column.id}`}>
                <h2
                  id={`footer-${column.id}`}
                  className="mb-4 text-base font-bold text-gray-900"
                >
                  {column.title}
                </h2>
                <ul className="grid gap-x-6 gap-y-3 sm:grid-cols-1">
                  {column.links.map((link) => (
                    <li key={link.href}>
                      <Link
                        to={link.href}
                        className="rounded-sm text-sm text-gray-700 transition-colors hover:text-[#195f5a] hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#247c75]"
                      >
                        {link.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </nav>

          <div className="mt-10 border-t border-slate-200 pt-6 text-center">
            <p className="text-sm text-gray-700">
              Developed & Managed  <span aria-label="love" role="img">❤️</span> by{' '}
              <a
                href="https://www.nexoraai.world/"
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold text-gray-900 hover:text-[#195f5a] hover:underline"
              >
                Nexora
              </a>{' '}
              — Led by <strong className="font-bold text-gray-900">Ayush Kumar Sain</strong>
            </p>
            <p className="mt-2 text-xs text-gray-500">
              © 2026 New Shine Line Pro. All rights reserved.
            </p>
          </div>
        </div>
      </div>

      <button
        type="button"
        onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
        aria-label="Back to top"
        title="Back to top"
        className="fixed bottom-5 right-5 z-40 flex h-12 w-12 items-center justify-center rounded-full bg-[#247c75] text-white shadow-lg transition-colors hover:bg-[#195f5a] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#247c75] sm:bottom-7 sm:right-7"
      >
        <ArrowUp size={20} aria-hidden="true" />
      </button>
    </footer>
  );
}
