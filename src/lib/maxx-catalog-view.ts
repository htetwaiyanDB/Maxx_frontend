import { mapStoreProduct } from './catalog'
import type { MaxxCatalogProduct } from './maxx-api'
import type { ProductView } from '../types/maxx'

export function mapMaxxCatalogProduct(product: MaxxCatalogProduct): ProductView {
  const mapped = mapStoreProduct(product)
  const price = product.min_price_mmk != null && product.min_price_mmk > 0 ? product.min_price_mmk : mapped.price
  const primary = mapped.variants.find((variant) => variant.price === price) ?? mapped.variants[0]
  return {
    ...mapped,
    brand: product.product_brand || mapped.brand,
    price,
    originalPrice: product.is_discounted && primary?.price === price ? primary.originalPrice : null,
    inStock: product.in_stock,
    compatibility: product.compatibility,
  }
}
