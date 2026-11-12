import { Link } from '@/context/RouterContext';

type InformationPagePath =
  | '/about'
  | '/careers'
  | '/press'
  | '/blog'
  | '/help'
  | '/shipping'
  | '/returns'
  | '/contact'
  | '/terms'
  | '/privacy';

type InformationSection = {
  heading: string;
  paragraphs: string[];
};

type InformationPageContent = {
  title: string;
  introduction: string;
  sections: InformationSection[];
  callToAction?: { label: string; href: InformationPagePath; text: string };
};

const informationPages: Record<InformationPagePath, InformationPageContent> = {
  '/about': {
    title: 'About New Shine Line Pro',
    introduction:
      'We make it easier to find cleaning essentials for everyday spaces. Explore our store to discover products for your home and routine.',
    sections: [
      {
        heading: 'A cleaner everyday',
        paragraphs: [
          'New Shine Line Pro brings cleaning products together in one convenient place, with product details to help you choose what works for you.',
        ],
      },
      {
        heading: 'Shop with confidence',
        paragraphs: [
          'Review each product listing and the delivery and order information shown during checkout before placing an order.',
        ],
      },
    ],
  },
  '/careers': {
    title: 'Careers',
    introduction:
      'Help us make everyday shopping for cleaning essentials simpler and more convenient.',
    sections: [
      {
        heading: 'Opportunities at New Shine Line Pro',
        paragraphs: [
          'We are growing our team. When roles are available, details about the position and how to apply will be shared on this page.',
          'Please check back for future opportunities.',
        ],
      },
    ],
  },
  '/press': {
    title: 'Press Releases',
    introduction:
      'Find company news and announcements from New Shine Line Pro here.',
    sections: [
      {
        heading: 'Company updates',
        paragraphs: [
          'There are no press releases to share right now. Please check back for future announcements.',
        ],
      },
    ],
  },
  '/blog': {
    title: 'Blog',
    introduction:
      'Ideas, product guidance, and useful tips for keeping your spaces clean.',
    sections: [
      {
        heading: 'Latest articles',
        paragraphs: [
          'We are preparing articles for the New Shine Line Pro blog. New posts will appear here when they are ready.',
        ],
      },
    ],
  },
  '/help': {
    title: 'Help Center',
    introduction:
      'We are here to help you find information about shopping with New Shine Line Pro.',
    sections: [
      {
        heading: 'Orders and delivery',
        paragraphs: [
          'Check the information shown during checkout for delivery options and timing. For a question about a specific order, include your order details when contacting us.',
        ],
      },
      {
        heading: 'Returns and product questions',
        paragraphs: [
          'Return or replacement options can depend on the product and order. Review the applicable details and contact us if you need help.',
        ],
      },
    ],
    callToAction: {
      label: 'Contact Us',
      href: '/contact',
      text: 'Still need help? Get in touch with our team.',
    },
  },
  '/shipping': {
    title: 'Shipping & Delivery',
    introduction:
      'Delivery options are shown for your order during checkout.',
    sections: [
      {
        heading: 'Delivery information',
        paragraphs: [
          'Available delivery services, charges, and estimated timing may vary by order and destination. Review the details shown before you place your order.',
          'After placing an order, use the order information available in your account to check its status.',
        ],
      },
    ],
    callToAction: {
      label: 'Help Center',
      href: '/help',
      text: 'Have a question about delivery? Visit our Help Center.',
    },
  },
  '/returns': {
    title: 'Returns & Replacements',
    introduction:
      'If something is not right with your order, contact us for help with the available next steps.',
    sections: [
      {
        heading: 'Requesting help',
        paragraphs: [
          'Return and replacement options depend on the product and order. Check the terms provided with your purchase and contact us with your order details so we can assist.',
        ],
      },
    ],
    callToAction: {
      label: 'Contact Us',
      href: '/contact',
      text: 'Need help with a return or replacement? Contact us.',
    },
  },
  '/contact': {
    title: 'Contact Us',
    introduction:
      'Tell us how we can help and include the details needed to understand your question.',
    sections: [
      {
        heading: 'How to get support',
        paragraphs: [
          'For an order-related question, include your order number and a short description of the issue. For product questions, include the product name.',
          'Visit the Help Center for guidance on orders, delivery, returns, and replacements.',
        ],
      },
    ],
    callToAction: {
      label: 'Help Center',
      href: '/help',
      text: 'Looking for quick answers? Visit our Help Center.',
    },
  },
  '/terms': {
    title: 'Conditions of Use',
    introduction:
      'These conditions describe general expectations for using the New Shine Line Pro store.',
    sections: [
      {
        heading: 'Using the store',
        paragraphs: [
          'Use the store lawfully and provide accurate information when creating an account or placing an order. Keep your account sign-in details secure.',
        ],
      },
      {
        heading: 'Products and orders',
        paragraphs: [
          'Product details, availability, pricing, and delivery information are presented on the site and during checkout. Review the information shown for your order before completing your purchase.',
        ],
      },
      {
        heading: 'Questions',
        paragraphs: [
          'For questions about these conditions or a purchase, contact New Shine Line Pro through the Help Center.',
        ],
      },
    ],
    callToAction: {
      label: 'Help Center',
      href: '/help',
      text: 'Have a question about these conditions? Visit our Help Center.',
    },
  },
  '/privacy': {
    title: 'Privacy Notice',
    introduction:
      'We value your privacy and aim to handle your information responsibly when you use our store.',
    sections: [
      {
        heading: 'Information you provide',
        paragraphs: [
          'When you shop or contact us, you may provide information such as account, contact, and order details. This information is used to support the store experience and respond to your requests.',
        ],
      },
      {
        heading: 'Your choices and questions',
        paragraphs: [
          'Please provide only the information needed for your request. If you have a question about information associated with your account or order, contact us through the Help Center.',
        ],
      },
    ],
    callToAction: {
      label: 'Help Center',
      href: '/help',
      text: 'Have a privacy question? Visit our Help Center.',
    },
  },
};

export function InformationPage({ path }: { path: string }) {
  const page = Object.entries(informationPages).find(
    ([pagePath]) => pagePath === path,
  )?.[1];

  if (!page) {
    throw new Error(`Unknown information page: ${path}`);
  }

  return (
    <div className="min-h-screen bg-[#edf4f4] px-4 py-8 sm:py-12">
      <article className="mx-auto max-w-4xl rounded-lg bg-white p-5 shadow-sm sm:p-8 lg:p-10">
        <header className="border-b border-slate-200 pb-6">
          <p className="text-sm font-semibold text-[#247c75]">New Shine Line Pro</p>
          <h1 className="mt-2 text-3xl font-bold text-gray-900 sm:text-4xl">
            {page.title}
          </h1>
          <p className="mt-4 max-w-3xl text-base leading-7 text-gray-700">
            {page.introduction}
          </p>
        </header>

        <div className="divide-y divide-slate-200">
          {page.sections.map((section) => (
            <section key={section.heading} className="py-6 first:pt-6 last:pb-0">
              <h2 className="text-xl font-semibold text-gray-900">
                {section.heading}
              </h2>
              {section.paragraphs.map((paragraph) => (
                <p key={paragraph} className="mt-3 leading-7 text-gray-700">
                  {paragraph}
                </p>
              ))}
            </section>
          ))}
        </div>

        {page.callToAction && (
          <aside className="mt-8 flex flex-col gap-3 rounded-lg bg-[#effbfa] p-5 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-gray-800">{page.callToAction.text}</p>
            <Link
              to={page.callToAction.href}
              className="inline-flex shrink-0 items-center justify-center rounded-md bg-[#247c75] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#195f5a] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#247c75]"
            >
              {page.callToAction.label}
            </Link>
          </aside>
        )}
      </article>
    </div>
  );
}
