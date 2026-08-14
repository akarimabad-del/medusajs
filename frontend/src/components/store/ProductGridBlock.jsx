import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import ProductCard from "@/components/store/ProductCard";

const COLS = {
  "2": "sm:grid-cols-2",
  "3": "sm:grid-cols-2 lg:grid-cols-3",
  "4": "sm:grid-cols-2 lg:grid-cols-4",
};

export default function ProductGridBlock({ category, limit = 6, columns = "3" }) {
  const [products, setProducts] = useState(null);

  useEffect(() => {
    const params = {};
    if (category && category !== "all") params.category = category;
    api.get("/products", { params })
      .then((r) => setProducts(r.data.slice(0, limit)))
      .catch(() => setProducts([]));
  }, [category, limit]);

  if (!products) {
    return <p className="text-sm text-muted-foreground py-10 text-center">Henter produkter…</p>;
  }
  if (products.length === 0) {
    return <p className="text-sm text-muted-foreground py-10 text-center">Ingen produkter i denne kategori endnu.</p>;
  }

  return (
    <div data-testid={`product-grid-block-${category || "all"}`} className={`max-w-7xl mx-auto px-6 py-10 grid grid-cols-1 ${COLS[columns] || COLS["3"]} gap-6 lg:gap-8`}>
      {products.map((p, i) => <ProductCard key={p.id} product={p} index={i} />)}
    </div>
  );
}
