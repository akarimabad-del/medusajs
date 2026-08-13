import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { api } from "@/lib/api";
import ProductCard from "@/components/store/ProductCard";
import { Skeleton } from "@/components/ui/skeleton";

export default function Shop() {
  const [searchParams, setSearchParams] = useSearchParams();
  const category = searchParams.get("kategori") || "";
  const [products, setProducts] = useState(null);
  const [categories, setCategories] = useState([]);

  useEffect(() => {
    api.get("/categories").then((r) => setCategories(r.data)).catch(() => {});
  }, []);

  useEffect(() => {
    setProducts(null);
    api.get("/products", { params: category ? { category } : {} }).then((r) => setProducts(r.data)).catch(() => setProducts([]));
  }, [category]);

  return (
    <div className="max-w-7xl mx-auto px-6 lg:px-12 py-16" data-testid="shop-page">
      <p className="text-xs tracking-[0.2em] uppercase font-semibold text-primary mb-2">Sortiment</p>
      <h1 className="font-serif text-4xl sm:text-5xl tracking-tighter font-light mb-10">Shop</h1>

      <div className="flex flex-wrap gap-2 mb-12" data-testid="category-filters">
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

      {products === null ? (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-6 lg:gap-8">
          {[1, 2, 3, 4].map((i) => <Skeleton key={i} className="aspect-[4/5] w-full" />)}
        </div>
      ) : products.length === 0 ? (
        <div className="text-center py-24" data-testid="empty-products">
          <p className="font-serif text-2xl mb-2">Ingen produkter her endnu</p>
          <p className="text-muted-foreground text-sm">Kom snart tilbage – vi tilføjer løbende nye varer.</p>
        </div>
      ) : (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-6 lg:gap-8">
          {products.map((p, i) => <ProductCard key={p.id} product={p} index={i} />)}
        </div>
      )}
    </div>
  );
}
