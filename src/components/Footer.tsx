// // import { BrandLogo } from '@/components/BrandLogo';

// // export function Footer() {
// //   return (
// //     <footer className="mt-12">
// //       {/* Back to top */}
// //       <button
// //         onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
// //         className="w-full bg-[#286b68] hover:bg-[#245957] text-black text-sm py-3 transition-colors"
// //       >
// //         Back to top
// //       </button>

// //       <div className="bg-[#123735] text-black py-6 px-4 text-center border-t border-[#286b68]">
// //         <BrandLogo className="mx-auto h-20 w-20" />
// //         <p className="mt-3 text-sm text-gray-300">
// //           Developed with <span aria-label="love" role="img">❤️</span> by{' '}
// //           <a
// //             href="https://www.nexoraai.world"
// //             target="_blank"
// //             rel="noopener noreferrer"
// //             className="font-semibold text-black hover:underline"
// //           >
// //             Nexora
// //           </a>
// //           {' '}— Led by Ayush Kumar Sain
// //         </p>
// //         <p className="mx-auto mt-2 max-w-3xl break-words text-xs text-gray-400">
// //           © 2026 New Shine Line Pro. All rights reserved.
// //         </p>
// //       </div>
// //     </footer>
// //   );
// // }


// import { BrandLogo } from '@/components/BrandLogo';

// type FooterLink = { label: string; href: string };
// type FooterColumn = { title: string; links: FooterLink[] };

// const columns: FooterColumn[] = [
//   {
//     title: 'Get to Know Us',
//     links: [
//       { label: 'About New Shine Line Pro', href: '/about' },
//       { label: 'Careers', href: '/careers' },
//       { label: 'Press Releases', href: '/press' },
//       { label: 'Blog', href: '/blog' },
//     ],
//   },
//   {
//     title: 'Shop With Us',
//     links: [
//       { label: 'Your Account', href: '/account' },
//       { label: 'Your Orders', href: '/orders' },
//       { label: 'Wishlist', href: '/wishlist' },
//       { label: 'Track Package', href: '/track' },
//       { label: 'Gift Cards', href: '/gift-cards' },
//     ],
//   },
//   {
//     title: 'Sell With Us',
//     links: [
//       { label: 'Become a Seller', href: '/sell' },
//       { label: 'Seller Dashboard', href: '/seller/dashboard' },
//       { label: 'Advertise Your Products', href: '/advertise' },
//       { label: 'Become an Affiliate', href: '/affiliate' },
//     ],
//   },
//   {
//     title: 'Let Us Help You',
//     links: [
//       { label: 'Help Center', href: '/help' },
//       { label: 'Shipping & Delivery', href: '/shipping' },
//       { label: 'Returns & Replacements', href: '/returns' },
//       { label: 'Contact Us', href: '/contact' },
//       { label: 'Conditions of Use', href: '/terms' },
//       { label: 'Privacy Notice', href: '/privacy' },
//     ],
//   },
// ];

// const linkClass =
//   'rounded-sm text-sm text-gray-300 transition-colors hover:text-black hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300';

// export function Footer() {
//   return (
//     <footer className="mt-12 font-sans">
//       {/* Back to top */}
//       <button
//         type="button"
//         onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
//         className="w-full bg-[#286b68] py-3 text-sm text-black transition-colors hover:bg-[#245957] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-amber-300"
//       >
//         Back to top
//       </button>

//       <div className="bg-[#123735] px-4 py-10 text-black">
//         <div className="mx-auto max-w-6xl">
//           {/* Logo left, links right */}
//           <div className="flex flex-col items-center gap-10 md:flex-row md:items-start md:justify-between">
//             <a href="/" aria-label="New Shine Line Pro home" className="shrink-0">
//               <BrandLogo className="h-44 w-44" />
//             </a>

//             <nav
//               aria-label="Footer"
//               className="grid w-full grid-cols-2 gap-x-6 gap-y-8 md:w-auto md:grid-cols-4 md:gap-x-12"
//             >
//               {columns.map((col) => (
//                 <div key={col.title}>
//                   <h3 className="mb-3 text-base font-bold text-black">
//                     {col.title}
//                   </h3>
//                   <ul className="space-y-2">
//                     {col.links.map((link) => (
//                       <li key={link.label}>
//                         <a href={link.href} className={linkClass}>
//                           {link.label}
//                         </a>
//                       </li>
//                     ))}
//                   </ul>
//                 </div>
//               ))}
//             </nav>
//           </div>

//           {/* Bottom credits */}
//           <div className="mt-10 border-t border-[#286b68] pt-6 text-center">
//             <p className="text-sm text-gray-300">
//               Developed with{' '}
//               <span aria-label="love" role="img">
//                 ❤️
//               </span>{' '}
//               by{' '}
//               <a
//                 href="https://www.nexoraai.world/"
//                 target="_blank"
//                 rel="noopener noreferrer"
//                 className="font-semibold text-black hover:underline"
//               >
//                 Nexora
//               </a>{' '}
//               — Led by{' '}
//               <strong className="font-bold text-black">Ayush Kumar Sain</strong>
//             </p>
//             <p className="mt-2 text-xs text-gray-400">
//               © 2026 New Shine Line Pro. All rights reserved.
//             </p>
//           </div>
//         </div>
//       </div>
//     </footer>
//   );
// }


import { BrandLogo } from '@/components/BrandLogo';

type FooterLink = { label: string; href: string };
type FooterColumn = { title: string; links: FooterLink[] };

const columns: FooterColumn[] = [
  {
    title: 'Get to Know Us',
    links: [
      { label: 'About New Shine Line Pro', href: '/about' },
      { label: 'Careers', href: '/careers' },
      { label: 'Press Releases', href: '/press' },
      { label: 'Blog', href: '/blog' },
    ],
  },
  {
    title: 'Shop With Us',
    links: [
      { label: 'Your Account', href: '/account' },
      { label: 'Your Orders', href: '/orders' },
      { label: 'Wishlist', href: '/wishlist' },
      { label: 'Track Package', href: '/track' },
      { label: 'Gift Cards', href: '/gift-cards' },
    ],
  },
  {
    title: 'Sell With Us',
    links: [
      { label: 'Become a Seller', href: '/sell' },
      { label: 'Seller Dashboard', href: '/seller/dashboard' },
      { label: 'Advertise Your Products', href: '/advertise' },
      { label: 'Become an Affiliate', href: '/affiliate' },
    ],
  },
  {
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

const linkClass =
  'rounded-sm text-sm text-black transition-colors hover:text-black hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300';

export function Footer() {
  return (
    <footer
      className="mt-12"
      style={{ fontFamily: '"Times New Roman", Times, serif' }}
    >
      {/* Back to top */}
      <button
        type="button"
        style={{ fontFamily: 'inherit' }}
        onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
        className="w-full bg-[#286b68] py-3 text-sm text-black transition-colors hover:bg-[#245957] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-amber-300"
      >
        Back to top
      </button>

      <div className="bg-[#afcfce] px-4 py-10 text-black">
        <div className="mx-auto max-w-6xl">
          {/* Logo left, links right */}
          <div className="flex flex-col items-center gap-10 md:flex-row md:items-start md:justify-between">
            <a href="/" aria-label="New Shine Line Pro home" className="shrink-0">
              <BrandLogo className="h-44 w-44" />
            </a>

            <nav
              aria-label="Footer"
              className="grid w-full grid-cols-2 gap-x-6 gap-y-8 md:w-auto md:grid-cols-4 md:gap-x-12"
            >
              {columns.map((col) => (
                <div key={col.title}>
                  <h3 className="mb-3 text-base font-bold text-black">
                    {col.title}
                  </h3>
                  <ul className="space-y-2">
                    {col.links.map((link) => (
                      <li key={link.label}>
                        <a href={link.href} className={linkClass}>
                          {link.label}
                        </a>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </nav>
          </div>

          {/* Bottom credits */}
          <div className="mt-10 border-t border-[#286b68] pt-6 text-center">
            <p className="text-sm text-black">
              Developed with{' '}
              <span aria-label="love" role="img">
                ❤️
              </span>{' '}
              by{' '}
              <a
                href="https://www.nexoraai.world/"
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold text-black hover:underline"
              >
                Nexora
              </a>{' '}
              — Led by{' '}
              <strong className="font-bold text-black">Ayush Kumar Sain</strong>
            </p>
            <p className="mt-2 text-xs text-black">
              © 2026 New Shine Line Pro. All rights reserved.
            </p>
          </div>
        </div>
      </div>
    </footer>
  );
}