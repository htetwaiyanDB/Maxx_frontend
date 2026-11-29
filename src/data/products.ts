export type Product = {
  id: string
  variantId?: string
  name: string
  category: string
  brand: string
  price: number
  image: string
  images?: string[]
  soldOut?: boolean
  tag?: string
  isBestSeller?: boolean
}

export const formatPrice = (price: number) => `${price.toLocaleString('en-US')} Ks`
