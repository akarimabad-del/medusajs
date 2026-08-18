import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { MagnifyingGlass, X } from "@phosphor-icons/react";
import { api, dkk } from "@/lib/api";
import { mediaUrl } from "@/lib/api";
import ProductCard from "@/components/store/ProductCard";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

const SORTS = {
  newest: (a, b) => new Date(b.created_at) - new Date(a.created_at),
  price_asc: (a, b) => (a.sale_price || a.price) - (b.sale_price || b.price),
  price_desc: (a, b) => (b.sale_price || b.price) - (a.sale_price || a.price),
  name: (a, b) => a.name.localeCompare(b.name, "da"),
};

const COLS = {
  "2": "sm:grid-cols-2",
  "3": "sm:grid-cols-2 lg:grid-cols-3",
  "4": "sm:grid-cols-2 lg:grid-cols-4",
};

function ShopBanner({ settings }) {
  const hasImage = !!settings.shop_banner_image;
  return (
    <section
      data-testid="shop-banner"
      className={`relative overflow-hidden mb-14 ${hasImage ? "text-white" : "bg-accent"}`}
    >
      {hasImage && (
        <>
          <img src={mediaUrl(settings.shop_banner_image)} alt="" className="absolute inset-0 w-full h-full object-cover" />
          <div className="absolute inset-0 bg-black/45" />
        </>
      )}
      <div className="relative px-8 py-16 sm:px-14 sm:py-20 max-w-2xl">
        {settings.shop_banner_heading && (
          <h2 data-testid="shop-banner-heading" className="font-serif text-3xl sm:text-4xl tracking-tighter font-light mb-3">
            {settings.shop_banner_heading}
          </h2>
        )}
        {settings.shop_banner_text && (
          <p data-testid="shop-banner-text" className={`text-sm sm:text-base leading-relaxed ${hasImage ? "text-white/85" : "text-muted-foreground"}`}>
            {settings.shop_banner_text}
          </p>
        )}
        {settings.shop_banner_button_text && (
          <Link
            to={settings.shop_banner_button_url || "/shop"}
            data-testid="shop-banner-button"
            className={`inline-block mt-6 px-6 py-2.5 text-sm tracking-wide transition-colors ${
              hasImage
                ? "bg-white text-stone-900 hover:bg-white/90"
                : "bg-primary text-primary-foreground hover:opacity-90"
            }`}
          >
            {settings.shop_banner_button_text}
          </Link>
        )}
      </div>
    </section>
  );
}

export default function Shop() {
  const [searchParams, setSearchParams] = useSearchParams();
  const category = searchParams.get("kategori") || "";
  const [settings, setSettings] = useState(null);
  const [products, setProducts] = useState(null);
  const [bundles, setBundles] = useState([]);
  const [categories, setCategories] = useState([]);
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState("newest");

  useEffect(() => {
    api.get("/settings/public").then((r) => setSettings(r.data)).catch(() => {});
    api.get("/categories").then((r) => setCategories(r.data)).catch(() => {});
    api.get("/bundles").then((r) => setBundles(r.data)).catch(() => {});
  }, []);

  useEffect(() => {
    setProducts(null);
    const t = setTimeout(() => {
      const params = {};
      if (category) params.category = category;
      if (query.trim()) params.q = query.trim();
      api.get("/products", { params }).then((r) => setProducts(r.data)).catch(() => setProducts([]));
    }, 300);
    return () => clearTimeout(t);
  }, [category, query]);

  const sorted = useMemo(() => (products ? [...products].sort(SORTS[sort]) : null), [products, sort]);

  const heading = settings?.shop_heading || "Shop";
  const colsClass = COLS[settings?.shop_columns || "4"] || COLS["4"];

  return (
    <div data-testid="shop-page">
      {settings?.shop_banner_enabled && <ShopBanner settings={settings} />}
      <div className="max-w-7xl mx-auto px-6 lg:px-12 py-16">
        <p className="text-xs tracking-[0.2em] uppercase font-semibold text-primary mb-2">Sortiment</p>
        <h1 className="font-serif text-4xl sm:text-5xl tracking-tighter font-light mb-4">{heading}</h1>
        {settings?.shop_intro && (
          <p className="text-muted-foreground leading-relaxed max-w-2xl mb-10" data-testid="shop-intro">{settings.shop_intro}</p>
        )}

        {bundles.length > 0 && (
          <div className="mb-12" data-testid="shop-bundles">
            <p className="text-xs tracking-[0.2em] uppercase font-semibold mb-4">Pakkeløsninger — spar ved at købe samlet</p>
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {bundles.map((b) => (
                <Link key={b.id} to={`/pakker/${b.slug}`} data-testid={`shop-bundle-${b.slug}`} className="group border border-border bg-card p-5 flex items-center gap-4 hover:shadow-md transition-shadow">
                  <div className="w-16 h-16 bg-muted overflow-hidden shrink-0">
                    {(b.image || b.products?.[0]?.images?.[0]) && (
                      <img src={mediaUrl(b.image || b.products[0].images[0])} alt="" className="w-full h-full object-cover" />
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-medium text-sm truncate">{b.title}</p>
                    <p className="text-xs text-muted-foreground">{b.products?.length || 0} produkter</p>
                    <div className="flex items-baseline gap-2 mt-1">
                      <span className="font-semibold text-sm">{dkk(b.final_price)}</span>
                      {b.saving > 0 && <span className="text-xs text-green-700">Spar {dkk(b.saving)}</span>}
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        )}

        <div className="flex flex-col md:flex-row md:items-center gap-4 mb-8 mt-8">
          {settings?.shop_show_search !== false && (
            <div className="relative md:w-80">
              <MagnifyingGlass weight="light" className="w-[18px] h-[18px] absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
              <input
                type="text"
                data-testid="shop-search"
                placeholder="Søg efter produkter…"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                className="w-full border border-border bg-white pl-10 pr-9 py-2.5 text-sm outline-none focus:border-foreground transition-colors"
              />
              {query && (
                <button data-testid="shop-search-clear" onClick={() => setQuery("")} className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground" aria-label="Ryd søgning">
                  <X weight="light" className="w-4 h-4" />
                </button>
              )}
            </div>
          )}
          <div className="flex-1" />
          {settings?.shop_show_sort !== false && (
            <Select value={sort} onValueChange={setSort}>
              <SelectTrigger data-testid="shop-sort" className="w-56 rounded-sm bg-white">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="newest">Nyeste først</SelectItem>
                <SelectItem value="price_asc">Pris: lav til høj</SelectItem>
                <SelectItem value="price_desc">Pris: høj til lav</SelectItem>
                <SelectItem value="name">Navn A-Å</SelectItem>
              </SelectContent>
            </Select>
          )}
        </div>

        {settings?.shop_show_filters !== false && categories.length > 0 && (
          <div className="flex flex-wrap gap-2 mb-10" data-testid="category-filters">
            <button
              data-testid="filter-all"
              onClick={() => setSearchParams({})}
              className={`px-4 py-2 text-sm border transition-colors ${!category ? "bg-primary text-primary-foreground border-primary" : "border-border hover:bg-accent"}`}
            >
              Alle
            </button>
            {categories.map((c) => (
              <button
                key={c.id}
                data-testid={`filter-${c.slug}`}
                onClick={() => setSearchParams({ kategori: c.slug })}
                className={`px-4 py-2 text-sm border transition-colors ${category === c.slug ? "bg-primary text-primary-foreground border-primary" : "border-border hover:bg-accent"}`}
              >
                {c.name}
              </button>
            ))}
          </div>
        )}

        {sorted === null ? (
          <div className={`grid grid-cols-2 ${colsClass} gap-6 lg:gap-8`}>
            {[1, 2, 3, 4].map((i) => <Skeleton key={i} className="aspect-[4/5] w-full" />)}
          </div>
        ) : sorted.length === 0 ? (
          <div className="text-center py-24" data-testid="empty-products">
            {query ? (
              <>
                <p className="font-serif text-2xl mb-2">Ingen produkter matchede "{query}"</p>
                <p className="text-muted-foreground text-sm">Prøv et andet søgeord, eller se hele sortimentet.</p>
                <button data-testid="clear-search-empty" onClick={() => setQuery("")} className="mt-6 text-sm underline underline-offset-4 hover:text-foreground text-muted-foreground">
                  Ryd søgning
                </button>
              </>
            ) : (
              <>
                <p className="font-serif text-2xl mb-2">Ingen produkter her endnu</p>
                <p className="text-muted-foreground text-sm">Kom snart tilbage – vi tilføjer løbende nye varer.</p>
              </>
            )}
          </div>
        ) : (
          <>
            <p className="text-xs text-muted-foreground mb-6" data-testid="shop-result-count">
              {sorted.length} {sorted.length === 1 ? "produkt" : "produkter"}{query && ` for "${query}"`}{category && ` i ${categories.find((c) => c.slug === category)?.name || category}`}
            </p>
            <div className={`grid grid-cols-2 ${colsClass} gap-6 lg:gap-8`}>
              {sorted.map((p, i) => <ProductCard key={p.id} product={p} index={i} />)}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
