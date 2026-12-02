import { NextResponse } from "next/server"
import { revalidatePath } from "next/cache"
import { prisma } from "@/lib/prisma"
import { getAdminUserFromCookie } from "@/lib/get-admin-user"
import { cleanSeoText } from "@/lib/seo"

type Context = { params: Promise<{ id: string }> }

export async function GET(_: Request, context: Context) {
  try {
    const { id } = await context.params
    const collection = await prisma.collection.findUnique({
      where: { id: Number(id) },
      include: {
        products: {
          include: {
            product: {
              select: { id: true, name: true, image: true, price: true, category: true },
            },
          },
        },
      },
    })
    if (!collection) return NextResponse.json({ error: "Koleksiyon bulunamadı" }, { status: 404 })
    return NextResponse.json(collection)
  } catch (error) {
    console.error("Koleksiyon getirme hatası:", error)
    return NextResponse.json({ error: "Koleksiyon getirilemedi" }, { status: 500 })
  }
}

export async function PATCH(request: Request, context: Context) {
  try {
    const currentUser = await getAdminUserFromCookie()
    if (!currentUser || !currentUser.canManageProducts) {
      return NextResponse.json({ error: "Yetkisiz" }, { status: 403 })
    }

    const { id } = await context.params
    const body = await request.json()
    const { name, slug, eyebrow, description, image, video, buttonText, buttonLink, discount, isActive, showOnHome, displayOrder, productIds, metaTitle, metaDescription } = body

    const safeProductIds: number[] = Array.isArray(productIds) ? productIds.map(Number).filter(Number.isFinite) : []

    const collection = await prisma.collection.update({
      where: { id: Number(id) },
      data: {
        name: String(name).trim(),
        slug: String(slug).trim(),
        eyebrow: eyebrow || null,
        description: description || null,
        image: image || null,
        video: video || null,
        buttonText: buttonText || null,
        buttonLink: buttonLink || null,
        discount: discount != null && discount !== "" ? Number(discount) : null,
        isActive: Boolean(isActive),
        showOnHome: Boolean(showOnHome),
        displayOrder: Number(displayOrder || 0),
        metaTitle: metaTitle !== undefined ? cleanSeoText(metaTitle, 200) : undefined,
        metaDescription: metaDescription !== undefined ? cleanSeoText(metaDescription, 500) : undefined,
        products: {
          deleteMany: {},
          create: safeProductIds.map((productId) => ({ productId })),
        },
      },
      include: {
        products: { include: { product: { select: { id: true, name: true, image: true, price: true, category: true } } } },
      },
    })

    revalidatePath("/")
    revalidatePath("/sitemap.xml")
    revalidatePath("/collections/[slug]", "page")
    return NextResponse.json(collection)
  } catch (error) {
    console.error("Koleksiyon güncelleme hatası:", error)
    return NextResponse.json({ error: "Koleksiyon güncellenemedi" }, { status: 500 })
  }
}

export async function DELETE(_: Request, context: Context) {
  try {
    const currentUser = await getAdminUserFromCookie()
    if (!currentUser || !currentUser.canManageProducts) {
      return NextResponse.json({ error: "Yetkisiz" }, { status: 403 })
    }

    const { id } = await context.params
    await prisma.collection.delete({ where: { id: Number(id) } })

    revalidatePath("/")
    revalidatePath("/sitemap.xml")
    revalidatePath("/collections/[slug]", "page")
    return NextResponse.json({ success: true })
  } catch (error) {
    console.error("Koleksiyon silme hatası:", error)
    return NextResponse.json({ error: "Koleksiyon silinemedi" }, { status: 500 })
  }
}
