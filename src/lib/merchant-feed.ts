/**
 * Google Merchant Center (ve Meta katalog) ürün feed'i üretici.
 *
 * Bu dosya bilinçli olarak saf (DB/Next bağımsız) tutuldu: veriyi route handler
 * çeker, burada yalnızca XML'e dönüştürülür.
 *
 * Veri modeli notları:
 *  - Her `Product` satırı tek bir renktir (`color`); aynı modelin farklı renkleri
 *    `groupCode` ile gruplanır. Ürün sayfası: /urun/{slug}
 *  - Bedenler ve stok `ProductVariant` (productId bağlı) satırlarındadır.
 *  - Fiyatlar TL cinsinden tam sayıdır (kuruş değil) — iyzico'ya da TL gönderiliyor.
 *  - `oldPrice > price` ise ürün indirimlidir (sitede eski fiyat üstü çizili).
 */

import { createHash } from "node:crypto"
import { foldKey, normalizeCaps } from "./text"
import { productPath } from "./product-url"

export { normalizeCaps }

export const MERCHANT_BRAND = "Bedir Kahveci Styling"

// Yeni yazılan katalog metinlerini Google'a doğru kaynak etiketiyle gönder.
// Metin sonradan düzenlenirse eski parmak izi yeni metni işaretlemez.
const generatedDescriptions: Record<string, string> = {
  "baggy-kumas-krem-pantolon": "a81f6093886922b538ce57bb14423843a004f2c3f60549fb45b128d2cb0d5f26",
  "kumas-baggy-pantolon-beyaz": "80bd2873937ef58092ad4a06711fc3328a81b932374f39b823fa9a0b7153004f",
  "kumas-baggy-pantolon-siyah": "38c9290bd730d29c446312e26298b122ef300065322ff6ffc27103f6c964034b",
  "lacivert-baggy-kumas-pantolon-2": "cee4189ddcb4afe242deafd727b31fc9ef3ac058544d90ced6924a40b2270be7",
  "oversize-tisort-beyaz": "7369d85b45a59d32afe1313548621684ed13e6869847a4e2d9b3ab4a24de44d9",
  "oversize-tisort-kahverengi": "3a483a12f0e2868adf6b70ad0d7253814af3bad4840ea1c41ff9b437da3f29d3",
  "oversize-tisort-lacivert": "3de4350d22cfdd3fb8f39210cfd6bce50080485f211216f5ab1b1e3b334ce150",
  "oversize-tisort-siyah": "ba86ed9c7873555d94257bdd51b27ea1b081d3a955d9ffe68602005bfdc56036",
  "rtr-cizgili-muslim-keten-gomlek-bordo": "9499507d0aab830883229a421ec0b644c291e35265a99c76a17349b95eac5f14",
}
const generatedTitles = new Set([
  "Erkek Lacivert Pileli Baggy Kumaş Pantolon",
  "Erkek Lacivert Baggy Kumaş Pantolon RETRO1",
  "Erkek Oversize Tişört",
])

export function getSiteBaseUrl() {
  const raw = (process.env.NEXT_PUBLIC_SITE_URL || "").trim().replace(/\/+$/, "")
  if (raw && /^https?:\/\//i.test(raw)) return raw
  return "https://www.bedirkahvecistyling.com"
}

export type FeedVariant = {
  size: string
  stock: number
}

export type FeedImage = {
  url: string
  isCover: boolean
  sortOrder: number
}

export type FeedProduct = {
  id: number
  slug: string
  productCode: string
  name: string
  color: string | null
  groupCode: string | null
  price: number
  oldPrice: number | null
  image: string
  category: string
  description: string
  stock: number
  images: FeedImage[]
  productVariants: FeedVariant[]
}

export type FeedShipping = {
  fee: number
  freeAbove: number | null
} | null

export type FeedOptions = {
  baseUrl: string
  shipping: FeedShipping
  /** Site kategori adları (Category tablosu) — product_type'ta düzgün yazım için */
  categoryNames?: string[]
}

// ── Metin yardımcıları ───────────────────────────────────────────────────────

/** XML 1.0'da geçersiz kontrol karakterlerini atar ve & < > " ' kaçışlarını yapar. */
export function escapeXml(value: string): string {
  return value
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g, "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;")
}

const NAMED_ENTITIES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
}

/** HTML etiketlerini temizler, entity'leri çözer, boşlukları sadeleştirir. */
export function stripHtml(value: string): string {
  return value
    .replace(/<(script|style)[^>]*>[\s\S]*?<\/\1>/gi, " ")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|div|li|h[1-6])>/gi, "\n")
    .replace(/<[^>]*>/g, " ")
    .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code)))
    .replace(/&#x([0-9a-f]+);/gi, (_, code) => String.fromCodePoint(parseInt(code, 16)))
    .replace(/&([a-z]+);/gi, (match, name) => NAMED_ENTITIES[name.toLowerCase()] ?? match)
    .replace(/[ \t\u00A0]+/g, " ")
    .replace(/\s*\n\s*/g, "\n")
    .replace(/\n{2,}/g, "\n")
    .trim()
}

function truncate(value: string, max: number): string {
  const chars = Array.from(value)
  if (chars.length <= max) return value
  return chars.slice(0, max - 1).join("").trimEnd() + "…"
}

/** g:id / item_group_id için güvenli (ASCII, ≤50 karakter) kimlik parçası. */
function idPart(value: string): string {
  return foldKey(value).replace(/\s+/g, "-").toUpperCase() || "X"
}

export function merchantGroupId(product: Pick<FeedProduct, "groupCode" | "productCode">): string {
  return truncate(idPart(product.groupCode || product.productCode), 50)
}

export function merchantItemId(productCode: string, size?: string): string {
  const code = idPart(productCode)
  return truncate(size ? `${code}-${idPart(size)}` : code, 50)
}

// ── URL yardımcıları ─────────────────────────────────────────────────────────

function absoluteUrl(url: string | null | undefined, baseUrl: string): string | null {
  const value = (url || "").trim()
  if (!value) return null
  if (value.startsWith("//")) return `https:${value}`
  if (/^http:\/\//i.test(value)) return value.replace(/^http:\/\//i, "https://")
  if (/^https:\/\//i.test(value)) return value
  if (value.startsWith("/")) return `${baseUrl}${value}`
  return `${baseUrl}/${value}`
}

// ── Kategori eşlemesi ────────────────────────────────────────────────────────

/**
 * Site kategorisi → Google ürün kategorisi (taxonomy ID).
 *  1604 Apparel & Accessories > Clothing
 *  212  … > Clothing > Shirts & Tops (gömlek, tişört, sweatshirt, hırka, kazak)
 *  204  … > Clothing > Pants (pantolon, jean, eşofman altı)
 *  207  … > Clothing > Shorts
 *  5598 … > Clothing > Outerwear > Coats & Jackets (ceket, mont, kaban)
 *  203  … > Clothing > Outerwear (yelek vb.)
 *  1594 … > Clothing > Suits (takım elbise)
 *  5322 … > Clothing > Activewear (eşofman takımı)
 *  167  Apparel & Accessories > Clothing Accessories
 */
const CATEGORY_RULES: Array<{ match: RegExp; id: string }> = [
  { match: /esofman takim|esofman seti|spor takim/, id: "5322" },
  { match: /takim elbise|takim/, id: "1594" },
  { match: /esofman alti|pantolon|jean|denim|jogger|kargo/, id: "204" },
  { match: /(^| )sort( |$)|bermuda/, id: "207" },
  { match: /ceket|mont|kaban|blazer|parka|palto|trenckot|yagmurluk/, id: "5598" },
  { match: /yelek/, id: "203" },
  {
    match: /gomlek|musli[mn]|tisort|t shirt|tshirt|sweat|hirka|kazak|triko|polo|atlet|bluz|hoodie|kapson|body/,
    id: "212",
  },
  { match: /aksesuar|kemer|sapka|bere|atki|kravat|cuzdan|canta|corap/, id: "167" },
]

export function mapGoogleCategory(category: string): string {
  const key = foldKey(category)
  for (const rule of CATEGORY_RULES) {
    if (rule.match.test(key)) return rule.id
  }
  return "1604"
}

// ── Beden sıralaması (ürün sayfasıyla aynı mantık) ───────────────────────────

const LETTER_ORDER = ["XXS", "XS", "S", "M", "L", "XL", "XXL", "2XL", "XXXL", "3XL", "4XL", "5XL"]

function sizeRank(size: string): number {
  const upper = size.trim().toUpperCase()
  const idx = LETTER_ORDER.indexOf(upper)
  if (idx >= 0) return idx
  const num = Number(upper)
  if (Number.isFinite(num)) return 100 + num
  return 1000
}

// ── Feed üretimi ─────────────────────────────────────────────────────────────

function formatPrice(amount: number): string {
  return `${amount.toFixed(2)} TRY`
}

function tag(name: string, value: string | number | null | undefined): string {
  if (value === null || value === undefined || value === "") return ""
  return `      <g:${name}>${escapeXml(String(value))}</g:${name}>\n`
}

function contentTag(field: "title" | "description", value: string, generated: boolean): string {
  if (!generated) return tag(field, value)
  return `      <g:structured_${field}>\n` +
    tag("digital_source_type", "trained_algorithmic_media") +
    tag("content", value) +
    `      </g:structured_${field}>\n`
}

type ItemInput = {
  id: string
  groupId: string
  title: string
  description: string
  generatedTitle: boolean
  generatedDescription: boolean
  link: string
  imageLink: string
  additionalImages: string[]
  inStock: boolean
  price: number
  oldPrice: number | null
  googleCategory: string
  productType: string
  color: string | null
  size: string | null
  shippingPrice: number | null
}

function renderItem(item: ItemInput): string {
  const onSale = item.oldPrice !== null && item.oldPrice > item.price
  let xml = "    <item>\n"
  xml += tag("id", item.id)
  xml += tag("item_group_id", item.groupId)
  xml += contentTag("title", item.title, item.generatedTitle)
  xml += contentTag("description", item.description, item.generatedDescription)
  xml += tag("link", item.link)
  xml += tag("image_link", item.imageLink)
  for (const extra of item.additionalImages) {
    xml += tag("additional_image_link", extra)
  }
  xml += tag("availability", item.inStock ? "in_stock" : "out_of_stock")
  if (onSale) {
    xml += tag("price", formatPrice(item.oldPrice as number))
    xml += tag("sale_price", formatPrice(item.price))
  } else {
    xml += tag("price", formatPrice(item.price))
  }
  xml += tag("brand", MERCHANT_BRAND)
  xml += tag("condition", "new")
  xml += tag("google_product_category", item.googleCategory)
  xml += tag("product_type", item.productType)
  xml += tag("gender", "male")
  xml += tag("age_group", "adult")
  xml += tag("color", item.color)
  if (item.size) {
    xml += tag("size", item.size)
  }
  if (item.shippingPrice !== null) {
    xml += "      <g:shipping>\n"
    xml += `        <g:country>TR</g:country>\n`
    xml += `        <g:price>${escapeXml(formatPrice(item.shippingPrice))}</g:price>\n`
    xml += "      </g:shipping>\n"
  }
  xml += "    </item>\n"
  return xml
}

export function buildMerchantFeedXml(products: FeedProduct[], options: FeedOptions): string {
  const baseUrl = options.baseUrl.replace(/\/+$/, "")
  const categoryLookup = new Map<string, string>()
  for (const name of options.categoryNames ?? []) {
    categoryLookup.set(foldKey(name), name)
  }

  const items: string[] = []

  for (const product of products) {
    if (!Number.isFinite(product.price) || product.price <= 0) continue

    const sortedImages = [...product.images].sort(
      (a, b) => Number(b.isCover) - Number(a.isCover) || a.sortOrder - b.sortOrder
    )
    const allImages: string[] = []
    for (const url of [product.image, ...sortedImages.map((img) => img.url)]) {
      const abs = absoluteUrl(url, baseUrl)
      if (abs && !allImages.includes(abs)) allImages.push(abs)
    }
    const imageLink = allImages[0]
    if (!imageLink) continue // image_link zorunlu
    const additionalImages = allImages.slice(1, 11)

    const name = normalizeCaps(product.name)
    const color = product.color ? normalizeCaps(product.color) : null
    const categoryName = normalizeCaps(categoryLookup.get(foldKey(product.category)) ?? product.category)
    const productType = categoryName ? `Erkek Giyim > ${categoryName}` : "Erkek Giyim"
    const categoryId = mapGoogleCategory(product.category)
    const googleCategory = categoryId === "1604" ? mapGoogleCategory(name) : categoryId

    const baseTitle =
      color && !foldKey(name).includes(foldKey(color)) ? `${name} - ${color}` : name

    const rawDescription = stripHtml(product.description || "")
    const description = truncate(
      rawDescription ||
        `${baseTitle}. ${MERCHANT_BRAND} erkek ${
          categoryName ? categoryName.toLocaleLowerCase("tr-TR") : "giyim"
        } koleksiyonundan.`,
      5000
    )

    const groupId = merchantGroupId(product)
    const productLink = `${baseUrl}${productPath(product.slug, product.id)}`

    // Aynı beden birden fazla kez girilmişse stokları birleştir
    const sizeMap = new Map<string, { size: string; stock: number }>()
    for (const variant of product.productVariants) {
      const size = (variant.size || "").trim()
      if (!size) continue
      const key = size.toUpperCase()
      const existing = sizeMap.get(key)
      if (existing) {
        existing.stock += Math.max(0, variant.stock || 0)
      } else {
        sizeMap.set(key, { size, stock: Math.max(0, variant.stock || 0) })
      }
    }
    const variants = [...sizeMap.values()].sort((a, b) => sizeRank(a.size) - sizeRank(b.size))

    const shippingPrice = options.shipping
      ? options.shipping.freeAbove !== null && product.price >= options.shipping.freeAbove
        ? 0
        : Math.max(0, options.shipping.fee)
      : null

    const originalDescriptionHash = generatedDescriptions[product.slug]
    const common = {
      groupId,
      description,
      generatedTitle: generatedTitles.has(product.name.trim()),
      generatedDescription: Boolean(originalDescriptionHash) &&
        createHash("sha256").update(product.description.trim()).digest("hex") === originalDescriptionHash,
      imageLink,
      additionalImages,
      price: product.price,
      oldPrice: product.oldPrice,
      googleCategory,
      productType,
      color,
      shippingPrice,
    }

    if (variants.length === 0) {
      items.push(
        renderItem({
          ...common,
          id: merchantItemId(product.productCode),
          title: truncate(baseTitle, 150),
          link: productLink,
          inStock: product.stock > 0,
          size: null,
        })
      )
      continue
    }

    for (const variant of variants) {
      items.push(
        renderItem({
          ...common,
          id: merchantItemId(product.productCode, variant.size),
          title: truncate(`${baseTitle} - Beden ${variant.size}`, 150),
          link: `${baseUrl}${productPath(product.slug, product.id, { size: variant.size })}`,
          inStock: variant.stock > 0,
          size: variant.size,
        })
      )
    }
  }

  return (
    `<?xml version="1.0" encoding="UTF-8"?>\n` +
    `<rss version="2.0" xmlns:g="http://base.google.com/ns/1.0">\n` +
    `  <channel>\n` +
    `    <title>${escapeXml(MERCHANT_BRAND)}</title>\n` +
    `    <link>${escapeXml(baseUrl)}</link>\n` +
    `    <description>${escapeXml(`${MERCHANT_BRAND} erkek giyim ürün feed'i`)}</description>\n` +
    items.join("") +
    `  </channel>\n` +
    `</rss>\n`
  )
}
