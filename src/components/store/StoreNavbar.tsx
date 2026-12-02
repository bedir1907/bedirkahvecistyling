"use client"

import Link from "next/link"
import Image from "next/image"
import { useEffect, useRef, useState } from "react"
import { Menu, Search, ShoppingBag, User, X } from "lucide-react"
import { usePathname, useRouter } from "next/navigation"
import { useCartStore } from "@/store/cartStore"

type Category = {
  id: number
  name: string
  slug: string
}

type Customer = {
  id: number
  name: string
  email: string
  phone: string | null
} | null

// Bu slug'lar navbar'da sabit olarak zaten var, kategorilerden tekrar gelmesin
const VIRTUAL_SLUGS = ["new-season", "indirimdekiler"]

const FEATURED_COLLECTIONS = [
  { slug: "new-season", label: "Yeni Sezon" },
  { slug: "indirimdekiler", label: "İndirimdekiler" },
  { slug: "pantolon", label: "Baggy Pantolon" },
  { slug: "tisort", label: "Oversize Tişört" },
  { slug: "gomlek", label: "Erkek Gömlek" },
]

export default function StoreNavbar() {
  const pathname = usePathname()
  const router = useRouter()

  const [categories, setCategories] = useState<Category[] | null>(null)
  const [mounted, setMounted] = useState(false)
  const [customer, setCustomer] = useState<Customer>(null)
  const [customerLoading, setCustomerLoading] = useState(true)
  const [menuOpen, setMenuOpen] = useState(false)
  const [searchOpen, setSearchOpen] = useState(false)
  const [searchQuery, setSearchQuery] = useState("")
  const searchInputRef = useRef<HTMLInputElement>(null)
  const menuRef = useRef<HTMLDialogElement>(null)

  const cartCount = useCartStore((state) => state.getCartCount())

  useEffect(() => { setMounted(true) }, [])
  useEffect(() => { menuRef.current?.close() }, [pathname])

  useEffect(() => {
    if (!menuOpen) return
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = "hidden"
    return () => { document.body.style.overflow = previousOverflow }
  }, [menuOpen])

  useEffect(() => {
    if (searchOpen) setTimeout(() => searchInputRef.current?.focus(), 50)
    else setSearchQuery("")
  }, [searchOpen])

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setSearchOpen(false)
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [])

  useEffect(() => {
    fetch("/api/categories")
      .then(r => r.json())
      .then(data => { if (Array.isArray(data)) setCategories(data) })
      .catch(() => {})
  }, [])

  useEffect(() => {
    async function fetchCustomer() {
      try {
        setCustomerLoading(true)
        const res = await fetch("/api/customer/me", { cache: "no-store" })
        const data = await res.json()
        setCustomer(res.ok ? data.customer || null : null)
      } catch { setCustomer(null) }
      finally { setCustomerLoading(false) }
    }
    fetchCustomer()
  }, [pathname])

  // Sanal kategorileri filtrele
  const realCategories = categories?.filter(cat => !VIRTUAL_SLUGS.includes(cat.slug)) ?? []
  const featuredCollections = FEATURED_COLLECTIONS.filter(({ slug }) =>
    !categories || VIRTUAL_SLUGS.includes(slug) || categories.some(category => category.slug === slug)
  )

  function isActive(slug: string) { return pathname === `/category/${slug}` }

  function openMenu() {
    const menu = menuRef.current
    if (!menu || menu.open) return
    menu.showModal()
    setMenuOpen(true)
  }

  function closeMenu() {
    menuRef.current?.close()
  }

  function handleSearchSubmit(e: React.FormEvent) {
    e.preventDefault()
    const q = searchQuery.trim()
    if (!q) return
    setSearchOpen(false)
    router.push(`/arama?q=${encodeURIComponent(q)}`)
  }

  const iconBtn = "inline-flex items-center justify-center w-10 h-10 border border-black/10 bg-white text-black/70 hover:border-black hover:bg-black hover:text-white transition shrink-0"

  return (
    <>
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-black/10">
        <div className="max-w-7xl mx-auto px-4">
          <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-4">

            {/* Sol */}
            <div className="col-start-1 row-start-1 flex h-16 min-w-0 items-center gap-3 md:h-[72px] md:gap-6">
              <button
                type="button"
                onClick={openMenu}
                className={`${iconBtn} sm:w-auto sm:gap-2 sm:px-3`}
                aria-label="Menüyü aç"
                aria-haspopup="dialog"
                aria-expanded={menuOpen}
                aria-controls="store-navigation"
              >
                <Menu size={18} aria-hidden="true" />
                <span className="hidden text-sm font-medium sm:inline">Menü</span>
              </button>

              {/* Logo */}
              <Link href="/" className="shrink-0 inline-flex items-center" aria-label="Bedir Kahveci Styling ana sayfa">
                <Image
                  src="/bk-logo.svg"
                  alt="Bedir Kahveci Styling"
                  width={56}
                  height={56}
                  priority
                  className="h-12 w-12 md:h-14 md:w-14 object-contain"
                />
              </Link>
            </div>

            <nav
              aria-label="Öne çıkan koleksiyonlar"
              className="no-scrollbar col-span-3 row-start-2 min-w-0 overflow-x-auto pb-2 min-[900px]:col-span-1 min-[900px]:col-start-2 min-[900px]:row-start-1 min-[900px]:pb-0"
            >
              <div className="flex w-max min-w-full items-center gap-1.5 min-[900px]:justify-center">
                {featuredCollections.map(({ slug, label }) => {
                  const active = isActive(slug)
                  return (
                    <Link
                      key={slug}
                      href={`/category/${slug}`}
                      aria-current={active ? "page" : undefined}
                      className={`whitespace-nowrap border px-2.5 py-2 text-xs font-medium transition focus-visible:-outline-offset-2 min-[900px]:px-2 min-[900px]:text-[13px] lg:px-3 ${
                        active
                          ? "border-black bg-black text-white min-[900px]:border-transparent min-[900px]:bg-black/5 min-[900px]:text-black"
                          : "border-black/10 text-black/70 hover:bg-black/5 hover:text-black min-[900px]:border-transparent"
                      }`}
                    >
                      {label}
                    </Link>
                  )
                })}
              </div>
            </nav>

            {/* Sağ */}
            <div className="col-start-3 row-start-1 flex shrink-0 items-center gap-2">
              <button type="button" onClick={() => setSearchOpen(true)} className={iconBtn} aria-label="Ara">
                <Search size={17} />
              </button>
              <Link href="/cart" className={`${iconBtn} relative`} aria-label="Sepet">
                <ShoppingBag size={18} />
                {mounted && cartCount > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 bg-black text-white text-[10px] font-semibold flex items-center justify-center">
                    {cartCount}
                  </span>
                )}
              </Link>
              {!customerLoading && (
                <Link
                  href={customer ? "/hesabim" : "/giris"}
                  aria-label={customer ? "Hesabım" : "Giriş"}
                  className={`${iconBtn} md:w-auto md:gap-2 md:px-4`}
                >
                  <User size={15} aria-hidden="true" />
                  <span className="hidden text-[13px] font-medium md:inline">{customer ? "Hesabım" : "Giriş"}</span>
                </Link>
              )}
            </div>
          </div>
        </div>
      </header>

      <dialog
        ref={menuRef}
        id="store-navigation"
        aria-label="Mağaza menüsü"
        onClose={() => setMenuOpen(menuRef.current?.open ?? false)}
        onClick={(event) => { if (event.target === event.currentTarget) closeMenu() }}
        className="fixed inset-y-0 left-0 right-auto m-0 h-dvh max-h-dvh w-80 max-w-[calc(100vw_-_2rem)] overflow-hidden bg-white p-0 text-black shadow-2xl backdrop:bg-black/40"
      >
        <div className="flex h-full flex-col">
          <div className="flex items-center justify-between px-5 h-16 border-b border-black/8 shrink-0">
            <Link href="/" onClick={closeMenu} className="inline-flex items-center" aria-label="Bedir Kahveci Styling ana sayfa">
              <Image
                src="/bk-logo.svg"
                alt="Bedir Kahveci Styling"
                width={48}
                height={48}
                className="h-11 w-11 object-contain"
              />
            </Link>
            <button type="button" onClick={closeMenu} className={iconBtn} aria-label="Menüyü kapat">
              <X size={17} aria-hidden="true" />
            </button>
          </div>

          <nav aria-label="Mağaza bağlantıları" className="min-h-0 flex-1 space-y-1 overflow-y-auto overscroll-contain px-4 py-5">
            <MenuLink href="/" label="Anasayfa" active={pathname === "/"} onClick={closeMenu} />
            <MenuLink href="/category/new-season" label="Yeni Sezon" active={pathname === "/category/new-season"} onClick={closeMenu} />
            <MenuLink href="/category/indirimdekiler" label="İndirimdekiler" active={pathname === "/category/indirimdekiler"} onClick={closeMenu} />

            {realCategories.length > 0 && (
              <p className="px-3 pt-4 pb-1 text-[10px] uppercase tracking-widest text-gray-400 font-semibold">
                Kategoriler
              </p>
            )}
            {realCategories.map((cat) => (
              <MenuLink key={cat.id} href={`/category/${cat.slug}`} label={cat.name} active={isActive(cat.slug)} onClick={closeMenu} />
            ))}
          </nav>

          <div className="px-4 pb-6 pt-3 border-t border-black/8 space-y-2 shrink-0">
            <Link href={customer ? "/hesabim" : "/giris"} onClick={closeMenu} className="flex items-center justify-center gap-2 w-full h-11 border border-black/10 text-sm font-medium hover:bg-gray-50 transition">
              <User size={16} />
              {customer ? "Hesabım" : "Giriş Yap"}
            </Link>
            <Link href="/cart" onClick={closeMenu} className="flex items-center justify-center gap-2 w-full h-11 bg-black text-white text-sm font-medium hover:opacity-90 transition">
              <ShoppingBag size={16} />
              Sepetim
              {mounted && cartCount > 0 && (
                <span className="bg-white text-black text-xs font-semibold px-1.5 py-0.5">{cartCount}</span>
              )}
            </Link>
          </div>
        </div>
      </dialog>

      {/* Arama modal */}
      {searchOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm flex items-start justify-center pt-16 px-4" onClick={(e) => { if (e.target === e.currentTarget) setSearchOpen(false) }}>
          <div className="w-full max-w-xl bg-white shadow-2xl overflow-hidden">
            <form onSubmit={handleSearchSubmit} className="flex items-center gap-3 px-4 py-3.5 border-b border-black/8">
              <Search size={18} className="text-black/30 shrink-0" />
              <input
                ref={searchInputRef}
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Ürün ara..."
                className="flex-1 text-base outline-none bg-transparent placeholder:text-black/30"
              />
              <button type="button" onClick={() => setSearchOpen(false)} className="w-8 h-8 flex items-center justify-center hover:bg-gray-100 transition shrink-0">
                <X size={16} />
              </button>
            </form>
            <div className="px-4 py-3 text-sm text-black/40">
              {searchQuery.trim() ? `"${searchQuery}" için Enter'a bas` : "Aramak istediğin ürünü yaz…"}
            </div>
          </div>
        </div>
      )}
    </>
  )
}

function MenuLink({ href, label, active, onClick }: {
  href: string
  label: string
  active: boolean
  onClick: () => void
}) {
  return (
    <Link
      href={href}
      onClick={onClick}
      aria-current={active ? "page" : undefined}
      className={`block px-3 py-3 text-sm font-medium transition ${
        active ? "bg-black text-white" : "text-black/70 hover:bg-gray-50 hover:text-black"
      }`}
    >
      {label}
    </Link>
  )
}
