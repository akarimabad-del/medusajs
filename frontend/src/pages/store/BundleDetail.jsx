import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, Check } from "@phosphor-icons/react";
import { api, dkk, mediaUrl } from "@/lib/api";
import { useCart } from "@/store/CartContext";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "sonner";

export default function BundleDetail() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const { addBundle } = useCart();
  const [bundle, setBundle] = useState(null);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    api.get(`/bundles/${slug}`).then((r) => setBundle(r.data)).catch(() => setNotFound(true));
  }, [slug]);

  const add = () => {
    addBundle(bundle);
    toast.success(`"${bundle.title}" er lagt i kurven`);
    navigate("/kurv");
  };

  if (notFound) {
    return (
      <div className="max-w-3xl mx-auto px-6 py-24 text-center">
        <p className="font-serif text-2xl mb-4">Pakken blev ikke fundet</p>
        <Link to="/pakker" className="text-sm underline underline-offset-4">Se alle pakker</Link>
      </div>
    );
  }
  if (!bundle) return <div className="max-w-5xl mx-auto px-6 py-16"><Skeleton className="h-96 w-full" /></div>;

  return (
    <div className="max-w-5xl mx-auto px-6 lg:px-12 py-14" data-testid="bundle-detail-page">
      <Link to="/pakker" className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground mb-8 transition-colors" data-testid="bundle-back">
        <ArrowLeft className="w-4 h-4" /> Alle pakker
      </Link>
      <div className="grid md:grid-cols-2 gap-12">
        <div className="aspect-[4/3] bg-muted overflow-hidden">
          {(bundle.image || bundle.products?.[0]?.images?.[0]) && (
            <img src={mediaUrl(bundle.image || bundle.products[0].images[0])} alt={bundle.title} className="w-full h-full object-cover" />
          )}
        </div>
        <div>
          <h1 className="font-serif text-4xl tracking-tighter font-light mb-4" data-testid="bundle-title">{bundle.title}</h1>
          {bundle.description && <p className="text-muted-foreground leading-relaxed mb-6">{bundle.description}</p>}
          <div className="flex items-baseline gap-3 mb-8">
            <span className="font-serif text-3xl" data-testid="bundle-price">{dkk(bundle.final_price)}</span>
            {bundle.saving > 0 && (
              <>
                <span className="text-muted-foreground line-through">{dkk(bundle.normal_price)}</span>
                <span className="text-sm text-green-700 font-medium" data-testid="bundle-saving">Spar {dkk(bundle.saving)}</span>
              </>
            )}
          </div>
          <button onClick={add} data-testid="bundle-add-to-cart" className="w-full bg-primary text-primary-foreground px-8 py-3.5 text-sm tracking-wide hover:opacity-90 transition-opacity mb-8">
            Læg pakke i kurv
          </button>
          <div className="border-t border-border pt-6">
            <p className="text-xs tracking-[0.2em] uppercase font-semibold mb-4">Pakken indeholder</p>
            <ul className="space-y-2">
              {(bundle.products || []).map((p) => (
                <li key={p.id} className="flex items-center gap-2 text-sm" data-testid={`bundle-product-${p.slug}`}>
                  <Check weight="light" className="w-4 h-4 text-green-700 shrink-0" />
                  <span className="flex-1">{p.name}</span>
                  <span className="text-muted-foreground">{dkk(p.sale_price || p.price)}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
