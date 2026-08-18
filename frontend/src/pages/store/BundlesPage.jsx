import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api, dkk, mediaUrl } from "@/lib/api";
import { Skeleton } from "@/components/ui/skeleton";

export default function BundlesPage() {
  const [bundles, setBundles] = useState(null);

  useEffect(() => {
    api.get("/bundles").then((r) => setBundles(r.data)).catch(() => setBundles([]));
  }, []);

  return (
    <div className="max-w-7xl mx-auto px-6 lg:px-12 py-16" data-testid="bundles-page">
      <p className="text-xs tracking-[0.2em] uppercase font-semibold text-primary mb-2">Pakkeløsninger</p>
      <h1 className="font-serif text-4xl sm:text-5xl tracking-tighter font-light mb-4">Sammensatte pakker</h1>
      <p className="text-muted-foreground leading-relaxed max-w-2xl mb-12">Kuraterede sæt af produkter der hører sammen — til en bedre pris end enkeltvis.</p>

      {bundles === null ? (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">{[1, 2, 3].map((i) => <Skeleton key={i} className="aspect-[4/3] w-full" />)}</div>
      ) : bundles.length === 0 ? (
        <p className="text-sm text-muted-foreground" data-testid="no-bundles">Ingen pakker lige nu.</p>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6 lg:gap-8">
          {bundles.map((b) => (
            <Link key={b.id} to={`/pakker/${b.slug}`} data-testid={`bundle-card-${b.slug}`} className="group border border-border bg-card hover:shadow-lg transition-shadow">
              <div className="aspect-[4/3] bg-muted overflow-hidden">
                {b.image ? (
                  <img src={mediaUrl(b.image)} alt={b.title} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
                ) : b.products?.[0]?.images?.[0] ? (
                  <img src={mediaUrl(b.products[0].images[0])} alt={b.title} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-muted-foreground text-sm">Pakke</div>
                )}
              </div>
              <div className="p-5">
                <h2 className="font-serif text-xl tracking-tight mb-1">{b.title}</h2>
                <p className="text-xs text-muted-foreground mb-3">{b.products?.length || 0} produkter</p>
                <div className="flex items-baseline gap-3">
                  <span className="font-semibold">{dkk(b.final_price)}</span>
                  {b.saving > 0 && <span className="text-sm text-muted-foreground line-through">{dkk(b.normal_price)}</span>}
                  {b.saving > 0 && <span className="text-xs text-green-700 font-medium">Spar {dkk(b.saving)}</span>}
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
