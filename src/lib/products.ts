import catalog from "@/data/catalog.json";
import collectionData from "@/data/collections.json";

export type ProductImage = { src: string; width: number; height: number; alt: string };

export type ProductMedia = { type: string; src: string | null; sources: string[] };

export type Variant = {
  id: number;
  title: string;
  options: string[];
  price: number;
  compareAtPrice: number | null;
  available: boolean;
  image: string | null;
};

export type Product = {
  id: number;
  handle: string;
  title: string;
  type: string;
  tags: string[];
  bodyHtml: string;
  options: { name: string; values: string[] }[];
  variants: Variant[];
  images: ProductImage[];
  /** Images and videos in gallery order (videos carry their mp4 in `sources`). */
  media: ProductMedia[];
};

export type Collection = {
  handle: string;
  title: string;
  description: string;
  image: string | null;
  products: string[];
};

export const products = catalog as Product[];

/** Includes Shopify's automatic "all" collection (built by scripts/prepare.py). */
export const collections = collectionData as Collection[];

export const getProduct = (handle: string) => products.find((product) => product.handle === handle);

export const getCollection = (handle: string) =>
  collections.find((collection) => collection.handle === handle);

export const getCollectionProducts = (collection: Collection) =>
  collection.products.map(getProduct).filter((product): product is Product => Boolean(product));

/** Lowest variant price, used for "From £39.95" on cards. */
export const minPrice = (product: Product) => Math.min(...product.variants.map((v) => v.price));

export const hasPriceRange = (product: Product) =>
  new Set(product.variants.map((v) => v.price)).size > 1;

export const formatPrice = (amount: number) => `£${amount.toFixed(2)}`;

/** "SAVE 26%" badge from the first variant's compare-at price. */
export const savePercent = (variant: Variant) =>
  variant.compareAtPrice && variant.compareAtPrice > variant.price
    ? Math.floor(((variant.compareAtPrice - variant.price) * 100) / variant.compareAtPrice + 1e-9)
    : 0;

export const productUrl = (handle: string) => `/products/${handle}`;
export const collectionUrl = (handle: string) => `/collections/${handle}`;
