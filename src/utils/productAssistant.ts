import type { Product } from '../types';
import { formatINR } from './format.ts';

export type ProductAssistantLink = {
  label: string;
  href: string;
};

export type ProductAssistantReply = {
  text: string;
  products: Product[];
  link?: ProductAssistantLink;
};

const stopWords = new Set([
  'a', 'an', 'and', 'any', 'are', 'can', 'do', 'does', 'for', 'have', 'i',
  'in', 'is', 'it', 'me', 'my', 'of', 'on', 'or', 'please', 'product',
  'products', 'show', 'tell', 'that', 'the', 'these', 'this', 'to', 'what',
  'which', 'with', 'you', 'your', 'stock', 'available', 'availability', 'out', 'currently',
  'price', 'cost', 'much', 'cheap', 'discount', 'offer', 'mrp', 'rating',
  'review', 'reviews', 'sale', 'deals',
]);

function normalizedText(value: string) {
  return value.toLocaleLowerCase().replace(/[^\p{L}\p{N}\s]/gu, ' ').replace(/\s+/g, ' ').trim();
}

function searchTokens(query: string) {
  return normalizedText(query).split(' ').filter((token) => token.length > 1 && !stopWords.has(token));
}

function productScore(product: Product, tokens: string[], query: string) {
  const name = normalizedText(product.name);
  const brand = normalizedText(product.brand);
  const category = normalizedText(product.category);
  const details = normalizedText(`${product.description} ${product.features.join(' ')}`);
  const fullName = name && normalizedText(query).includes(name) ? 8 : 0;
  const tokenScore = tokens.reduce((score, token) => {
    const singular = token.endsWith('s') ? token.slice(0, -1) : token;
    const matches = (text: string) => text.includes(token) || (singular !== token && text.includes(singular));
    return score
      + (matches(name) ? 4 : 0)
      + (matches(brand) ? 3 : 0)
      + (matches(category) ? 2 : 0)
      + (matches(details) ? 1 : 0);
  }, 0);

  return fullName + tokenScore;
}

function productFacts(product: Product, query: string) {
  const normalizedQuery = normalizedText(query);
  const facts: string[] = [];

  if (/\b(price|cost|much|cheap|discount|offer|mrp)\b/.test(normalizedQuery)) {
    facts.push(`The listed price is ${formatINR(product.price)}${product.mrp > product.price ? ` (MRP ${formatINR(product.mrp)})` : ''}.`);
  }
  if (/\b(stock|available|availability)\b/.test(normalizedQuery)) {
    facts.push(product.stock > 0 ? 'The listing currently shows this item as in stock.' : 'The listing currently shows this item as out of stock.');
  }
  if (/\b(rating|review|reviews)\b/.test(normalizedQuery)) {
    facts.push(product.reviewCount > 0
      ? `It has a ${product.rating.toFixed(1)} out of 5 rating from ${product.reviewCount} reviews.`
      : 'There are no customer reviews listed for this product yet.');
  }

  if (facts.length === 0) {
    facts.push(product.description || 'The product listing does not include a description.');
    if (product.features.length > 0) facts.push(`Listed features: ${product.features.join(', ')}.`);
  }

  return facts.join(' ');
}

function productListReply(text: string, matches: Product[]): ProductAssistantReply {
  return { text, products: matches.slice(0, 5) };
}

export function answerProductQuestion(query: string, products: Product[], catalogLoading = false): ProductAssistantReply {
  const normalizedQuery = normalizedText(query);

  if (/\b(shipping|delivery|deliver)\b/.test(normalizedQuery)) {
    return {
      text: 'Delivery options, charges, and estimated timing are shown during checkout and may vary by order and destination.',
      products: [],
      link: { label: 'Shipping & Delivery', href: '/shipping' },
    };
  }
  if (/\b(return|returns|replacement|replace|refund)\b/.test(normalizedQuery)) {
    return {
      text: 'Return and replacement options depend on the product and order. Check the terms provided with your purchase or contact us for help.',
      products: [],
      link: { label: 'Returns & Replacements', href: '/returns' },
    };
  }
  if (/\b(contact|support|help|human|person)\b/.test(normalizedQuery)) {
    return {
      text: 'For help from the team, visit our Help Center or contact us with your order details.',
      products: [],
      link: { label: 'Help Center', href: '/help' },
    };
  }
  if (/\b(order|orders|tracking|track|account|payment)\b/.test(normalizedQuery)) {
    return {
      text: 'I can’t access private account or order details here. Sign in to view your orders, or contact support for help.',
      products: [],
      link: { label: 'Help Center', href: '/help' },
    };
  }
  if (/\b(category|categories)\b/.test(normalizedQuery)) {
    const categories = [...new Set(products.map((product) => product.category).filter(Boolean))];
    return {
      text: categories.length ? `Product categories in the current catalog: ${categories.join(', ')}.` : 'There are no product categories available right now.',
      products: [],
    };
  }

  const tokens = searchTokens(query);
  const inStockQuestion = /\b(in stock|available|availability)\b/.test(normalizedQuery);
  const outOfStockQuestion = /\b(out of stock|unavailable)\b/.test(normalizedQuery);
  const discountQuestion = /\b(discount|offer|sale|deals)\b/.test(normalizedQuery);

  if (tokens.length === 0 && (inStockQuestion || outOfStockQuestion || discountQuestion)) {
    const matches = products.filter((product) => (
      inStockQuestion ? product.stock > 0
        : outOfStockQuestion ? product.stock === 0
          : product.mrp > product.price
    ));
    return productListReply(
      matches.length ? `Here are ${matches.length} matching products from the current catalog.` : 'I couldn’t find matching products in the current catalog.',
      matches,
    );
  }

  const matches = products
    .map((product) => ({ product, score: productScore(product, tokens, query) }))
    .filter(({ score }) => score > 0)
    .sort((left, right) => right.score - left.score)
    .map(({ product }) => product);

  if (matches.length === 0) {
    return {
      text: products.length
        ? 'I couldn’t match that to a product in the catalog. Try a product name, brand, category, or keyword.'
        : catalogLoading
          ? 'The product catalog is still loading. Please try again in a moment.'
          : 'I can’t access the product catalog right now. Please try again later or visit the Help Center.',
      products: [],
      link: products.length || catalogLoading ? undefined : { label: 'Help Center', href: '/help' },
    };
  }

  const product = matches[0];
  return productListReply(
    matches.length === 1
      ? `${product.name}: ${productFacts(product, query)}`
      : `I found ${matches.length} products that may match. ${product.name}: ${productFacts(product, query)}`,
    matches,
  );
}
