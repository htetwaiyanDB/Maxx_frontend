import {
  getStoreCategories,
  getStoreProducts,
  getStoreRegion,
  type MaxxRegion,
  type StoreProduct,
  type StoreProductVariant,
} from './maxx-api'
import type { CategoryView, ProductOptionView, ProductView, ProductVariantView } from '../types/maxx'

/**
 * Catalog reads: one cached region lookup, category list, and paginated product
 * pages merged per filter combination. Home, catalog and product pages share the
 * cache, so a normal visit costs one product request per filter change.
 */
let regionPromise: Promise<MaxxRegion> | null = null

export function getRegion(): Promise<MaxxRegion> {
  if (!regionPromise) {
    regionPromise = getStoreRegion().catch((error: unknown) => {
      regionPromise = null
      throw error
    })
  }
  return regionPromise
}

export type CatalogParams = { q?: string; categoryId?: string; order?: string }

export type CatalogResult = {
  products: ProductView[]
  categories: CategoryView[]
  total: number
}

const PAGE_SIZE = 100
const MAX_PRODUCTS = 500
const CACHE_TTL_MS = 60_000
const cache = new Map<string, { at: number; value: CatalogResult }>()
const inflight = new Map<string, Promise<CatalogResult>>()

const cacheKey = (params: CatalogParams) =>
  `${params.q?.trim() ?? ''}|${params.categoryId ?? ''}|${params.order ?? ''}`

export function fetchCatalog(params: CatalogParams = {}): Promise<CatalogResult> {
  const key = cacheKey(params)
  const hit = cache.get(key)
  if (hit && Date.now() - hit.at < CACHE_TTL_MS) return Promise.resolve(hit.value)

  const pending = inflight.get(key)
  if (pending) return pending

  const task = loadCatalog(params)
    .then((value) => {
      cache.set(key, { at: Date.now(), value })
      inflight.delete(key)
      return value
    })
    .catch((error: unknown) => {
      inflight.delete(key)
      throw error
    })

  inflight.set(key, task)
  return task
}

export function invalidateCatalog(): void {
  cache.clear()
  categoriesPromise = null
}

let categoriesPromise: Promise<CategoryView[]> | null = null

/** Category list is fetched once per session; the header and pages share it. */
export function fetchCategories(): Promise<CategoryView[]> {
  if (!categoriesPromise) {
    categoriesPromise = getStoreCategories()
      .then((categories) =>
        categories.map((category) => ({
          id: category.id,
          name: category.name,
          handle: category.handle ?? null,
          parentId: category.parent_category_id ?? null,
        })),
      )
      .catch((error: unknown) => {
        categoriesPromise = null
        throw error
      })
  }
  return categoriesPromise
}

async function loadCatalog(params: CatalogParams): Promise<CatalogResult> {
  const [region, categories] = await Promise.all([getRegion(), getStoreCategories().catch(() => [])])
  const first = await getStoreProducts({ ...params, regionId: region.id, limit: PAGE_SIZE, offset: 0 })
  let raw = first.products
  const total = first.count

  while (raw.length < Math.min(total, MAX_PRODUCTS)) {
    const next = await getStoreProducts({ ...params, regionId: region.id, limit: PAGE_SIZE, offset: raw.length })
    if (!next.products.length) break
    raw = raw.concat(next.products)
  }

  return {
    products: raw.map(mapStoreProduct).filter((product) => product.variants.length > 0),
    categories: categories.map((category) => ({
      id: category.id,
      name: category.name,
      handle: category.handle ?? null,
      parentId: category.parent_category_id ?? null,
    })),
    total,
  }
}

function variantPrice(variant: StoreProductVariant): { price: number; original: number | null } {
  const calculated = variant.calculated_price
  const price = Number(calculated?.calculated_amount ?? variant.prices?.[0]?.amount ?? 0)
  const original = calculated?.original_amount == null ? null : Number(calculated.original_amount)
  return {
    price: Number.isFinite(price) ? price : 0,
    original: original != null && Number.isFinite(original) && original > price ? original : null,
  }
}

function mapVariant(variant: StoreProductVariant): ProductVariantView {
  const { price, original } = variantPrice(variant)
  const optionValues: Record<string, string> = {}
  for (const option of variant.options ?? []) {
    const key = option.option?.id ?? option.option_id ?? ''
    if (key && option.value) optionValues[key] = option.value
  }
  return {
    id: variant.id,
    title: variant.title ?? '',
    sku: variant.sku ?? null,
    price,
    originalPrice: original,
    inventoryQuantity:
      variant.inventory_quantity == null || variant.manage_inventory === false
        ? null
        : Number(variant.inventory_quantity),
    optionValues,
  }
}

export function mapStoreProduct(product: StoreProduct): ProductView {
  const variants = (product.variants ?? []).map(mapVariant)
  const options: ProductOptionView[] = (product.options ?? []).map((option) => ({
    id: option.id,
    title: option.title,
    values: (option.values ?? []).map((value) => (typeof value === 'string' ? value : value.value)),
  }))

  const images = [
    ...new Set(
      [product.thumbnail, ...(product.images ?? []).map((image) => image.url)].filter(
        (url): url is string => Boolean(url),
      ),
    ),
  ]

  const brandMetadata = product.metadata?.brand
  const rawBrand =
    typeof brandMetadata === 'string' && brandMetadata.trim()
      ? brandMetadata.trim()
      : product.collection?.title || 'MAX-X'
  const brand = /^maxx$/i.test(rawBrand) ? 'MAX-X' : rawBrand

  const tags = (product.tags ?? []).map((tag) => tag.value ?? '').filter(Boolean)
  const isBestSeller =
    product.metadata?.best_seller === true ||
    product.metadata?.best_seller === 'true' ||
    tags.some((tag) => /best.?seller/i.test(tag))

  const managedStock = variants
    .map((variant) => variant.inventoryQuantity)
    .filter((quantity): quantity is number => quantity != null)
  const inventoryQuantity = managedStock.length ? managedStock.reduce((sum, quantity) => sum + quantity, 0) : null
  const inStock = variants.some((variant) => variant.inventoryQuantity == null || variant.inventoryQuantity > 0)

  const primary = variants.find((variant) => variant.inventoryQuantity == null || variant.inventoryQuantity > 0) ?? variants[0]
  const category = product.categories?.[0]

  return {
    id: product.id,
    title: product.title,
    titleMy: typeof product.metadata?.name_my === 'string' && product.metadata.name_my.trim()
      ? product.metadata.name_my.trim() : null,
    handle: product.handle ?? null,
    description: product.description ?? null,
    brand,
    categoryId: category?.id ?? null,
    categoryName: category?.name ?? product.type?.value ?? null,
    price: primary?.price ?? 0,
    originalPrice: primary?.originalPrice ?? null,
    currencyCode: 'mmk',
    thumbnail: images[0] ?? null,
    images,
    variants,
    options,
    sku: primary?.sku ?? null,
    inStock,
    inventoryQuantity,
    isBestSeller,
    createdAt: product.created_at ?? null,
    tags,
  }
}

/** Matches a variant to the option values the customer picked. */
export function variantMatches(
  variant: ProductVariantView,
  selection: Record<string, string>,
  options: ProductOptionView[],
): boolean {
  const entries = Object.entries(selection).filter(([, value]) => Boolean(value))
  if (!entries.length) return true
  return entries.every(([optionId, value]) => {
    const fromOptions = variant.optionValues[optionId]
    if (fromOptions) return fromOptions === value
    // When the API does not expand variant options, the variant title carries
    // the value (e.g. "Black / XL").
    const title = options.find((option) => option.id === optionId)?.title
    const haystack = `${variant.title} ${Object.values(variant.optionValues).join(' ')}`.toLowerCase()
    return haystack.includes(value.toLowerCase()) || Boolean(title && variant.title === '')
  })
}

/** Picks the variant that satisfies every selected option value. */
export function findMatchingVariant(
  variants: ProductVariantView[],
  selection: Record<string, string>,
  options: ProductOptionView[],
): ProductVariantView | null {
  if (!variants.length) return null
  if (!Object.values(selection).some(Boolean)) {
    return variants.find((variant) => variant.inventoryQuantity == null || variant.inventoryQuantity > 0) ?? variants[0]
  }
  const matching = variants.filter((variant) => variantMatches(variant, selection, options))
  return matching.find((variant) => variant.inventoryQuantity == null || variant.inventoryQuantity > 0) ?? matching[0] ?? null
}

