import type { Metadata } from "next"
import Link from "next/link"
import CategoryShowcase from "@/components/store/CategoryShowcase"
import CollectionSection from "@/components/store/CollectionSection"
import HeroSection from "@/components/store/HeroSection"
import ProductSection from "@/components/store/ProductSection"
import DiscountedProducts from "@/components/store/DiscountedProducts"
import StoreFooter from "@/components/store/StoreFooter"
import { prisma } from "@/lib/prisma"
import JsonLd from "@/components/seo/JsonLd"
import { categoryPath, organizationJsonLd, pageMetadata, SITE_DESCRIPTION, SITE_NAME, websiteJsonLd } from "@/lib/seo"

export const revalidate = 60

const primaryCategories = [
  { slug: "pantolon", label: "Baggy Pantolon" },
  { slug: "tisort", label: "Oversize Tişört" },
  { slug: "gomlek", label: "Erkek Gömlek" },
  { slug: "muslin-gomlek", label: "Müslin Gömlek" },
]

export const metadata: Metadata = {
  ...pageMetadata({
    title: SITE_NAME,
    description: SITE_DESCRIPTION,
    path: "/",
  }),
  title: { absolute: `${SITE_NAME} | Modern Erkek Giyim` },
}

export default async function Home() {
  const [settings, rawCollections, social, activeCategories] = await Promise.all([
    prisma.homepageSettings.findFirst({
      where: { isActive: true },
      orderBy: { id: "asc" },
    }),
    prisma.collection.findMany({
      where: { isActive: true, showOnHome: true },
      orderBy: [{ displayOrder: "asc" }, { id: "desc" }],
      // Açık select: yeni eklenen SEO kolonları (metaTitle/metaDescription) anasayfa için gerekmez.
      select: {
        id: true,
        name: true,
        slug: true,
        eyebrow: true,
        description: true,
        image: true,
        video: true,
        buttonText: true,
        buttonLink: true,
        discount: true,
        products: {
          where: { product: { isActive: true } },
          select: { productId: true },
        },
      },
    }),
    prisma.socialSettings
      .findFirst({
        where: { isActive: true },
        orderBy: { id: "asc" },
        select: {
          instagramEnabled: true,
          instagramUrl: true,
          tiktokEnabled: true,
          tiktokUrl: true,
          youtubeEnabled: true,
          youtubeUrl: true,
          twitterEnabled: true,
          twitterUrl: true,
          facebookEnabled: true,
          facebookUrl: true,
        },
      })
      .catch(() => null),
    prisma.category.findMany({
      where: { isActive: true, slug: { in: primaryCategories.map(({ slug }) => slug) } },
      select: { slug: true },
    }),
  ])

  const activeSlugs = new Set(activeCategories.map(({ slug }) => slug))
  const featuredCategories = primaryCategories.filter(({ slug }) => activeSlugs.has(slug))

  const sameAs = social
    ? [
        social.instagramEnabled && social.instagramUrl,
        social.tiktokEnabled && social.tiktokUrl,
        social.youtubeEnabled && social.youtubeUrl,
        social.twitterEnabled && social.twitterUrl,
        social.facebookEnabled && social.facebookUrl,
      ].filter((url): url is string => typeof url === "string" && /^https?:\/\//i.test(url.trim()))
    : []

  const collections = rawCollections.map((col) => ({
    id: col.id,
    name: col.name,
    slug: col.slug,
    eyebrow: col.eyebrow,
    description: col.description,
    image: col.image,
    video: col.video,
    buttonText: col.buttonText,
    buttonLink: col.buttonLink,
    discount: col.discount,
    products: col.products.map((cp) => ({ id: cp.productId })),
  }))

  return (
    <main className="min-h-screen bg-white text-black">
      <JsonLd data={[organizationJsonLd(sameAs), websiteJsonLd()]} />
      <HeroSection initialSettings={settings} />

      {featuredCategories.length > 0 && (
        <nav aria-label="Öne çıkan kategoriler" className="mx-auto flex max-w-7xl flex-wrap gap-3 px-4 py-6">
          {featuredCategories.map(({ slug, label }) => (
            <Link key={slug} href={categoryPath(slug)} className="border border-black/15 px-4 py-2 text-sm font-medium hover:border-black">
              {label}
            </Link>
          ))}
        </nav>
      )}

      {(settings?.collectionsEnabled ?? true) && collections.length > 0 && (
        <CollectionSection collections={collections} />
      )}

      {settings?.featuredCategoriesEnabled && (
        <CategoryShowcase />
      )}

      {settings?.featuredProductsEnabled && (
        <ProductSection
          title={settings.featuredProductsTitle ?? "Haftanın Ürünleri"}
          weeklyMode
        />
      )}

      {settings?.newProductsEnabled && (
        <ProductSection
          title={settings.newProductsTitle ?? "En Yeniler"}
          viewAllHref="/category/en-yeniler"
          newOnly
        />
      )}

      {settings?.discountedProductsEnabled && (
        <DiscountedProducts
          title={settings.discountedProductsTitle ?? "İndirimdekiler"}
          viewAllHref="/category/indirimdekiler"
        />
      )}

      <StoreFooter />
    </main>
  )
}
