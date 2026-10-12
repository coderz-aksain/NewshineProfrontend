import { BrandLogo } from '@/components/BrandLogo';

export function Footer() {
  return (
    <footer className="mt-12">
      {/* Back to top */}
      <button
        onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
        className="w-full bg-[#286b68] hover:bg-[#245957] text-white text-sm py-3 transition-colors"
      >
        Back to top
      </button>

      <div className="bg-[#123735] text-white py-6 px-4 text-center border-t border-[#286b68]">
        <BrandLogo className="mx-auto h-20 w-20" />
        <p className="mt-3 text-sm text-gray-300">
          Developed with <span aria-label="love" role="img">❤️</span> by{' '}
          <a
            href="https://www.nexoraai.world"
            target="_blank"
            rel="noopener noreferrer"
            className="font-semibold text-white hover:underline"
          >
            Nexora
          </a>
          {' '}— Led by Ayush Kumar Sain
        </p>
        <p className="mx-auto mt-2 max-w-3xl break-words text-xs text-gray-400">
          © 2026 New Shine Line Pro. All rights reserved.
        </p>
      </div>
    </footer>
  );
}
