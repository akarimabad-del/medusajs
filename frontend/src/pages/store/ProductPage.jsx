import { useEffect, useRef, useState } from "react";
import { useParams, Link } from "react-router-dom";
import { motion } from "framer-motion";
import { Minus, Plus, ShoppingBag, ArrowLeft } from "@phosphor-icons/react";
import { api, dkk, mediaUrl } from "@/lib/api";
import { useCart } from "@/store/CartContext";
import ProductCard from "@/components/store/ProductCard";
import ViaBillPriceTag from "@/components/store/ViaBillPriceTag";
import { toast } from "sonner";
import { Skeleton } from "@/components/ui/skeleton";

export default function ProductPage() {
  const { slug } = useParams();
  const { add } = useCart();
  const [product, setProduct] = useState(null);
  const [settings, setSettings] = useState(null);
  const [notFound, setNotFound] = useState(false);
  const [related, setRelated] = useState([]);
  const [qty, setQty] = useState(1);
  const [img, setImg] = useState(0);
  const galleryRef = useRef(null);

  const onGalleryScroll = (e) => {
    const i = Math.round(e.target.scrollLeft / e.target.clientWidth);
    if (i !== img) setImg(i);
  };

  const scrollToImg = (i) => {
    galleryRef.current?.scrollTo({ left: i * galleryRef.current.clientWidth, behavior: "smooth" });
  };

  useEffect(() => {
    api.get("/settings/public").then((r) => setSettings(r.data)).catch(() => {});
  }, []);

  useEffect(() => {
    setProduct(null);
    setNotFound(false);
    setQty(1);
    setImg(0);
    setRelated([]);
    api.get(`/products/${slug}`)
      .then((r) => {
        setProduct(r.data);
        if (r.data.related?.length) {
          setRelated(r.data.related);
        } else if (r.data.category) {
          api.get("/products", { params: { category: r.data.category } })
            .then((res) => setRelated(res.data.filter((x) => x.id !== r.data.id).slice(0, 4)))
            .catch(() => {});
        }
      })
      .catch(() => setNotFound(true));
  }, [slug]);

  if (notFound) {
    return (
      <div className="max-w-7xl mx-auto px-6 py-32 text-center" data-testid="product-not-found">
        <p className="font-serif text-3xl mb-4">Produktet blev ikke fundet</p>
        <Link to="/shop" className="text-muted-foreground underline underline-offset-4">Tilbage til shoppen</Link>
      </div>
    );
  }

  if (!product) {
    return (
      <div className="max-w-7xl mx-auto px-6 lg:px-12 py-16 grid md:grid-cols-2 gap-12">
        <Skeleton className="aspect-[4/5] w-full" />
        <div className="space-y-4"><Skeleton className="h-10 w-2/3" /><Skeleton className="h-6 w-1/4" /><Skeleton className="h-32 w-full" /></div>
      </div>
    );
  }

  const price = product.sale_price || product.price;
  const soldOut = product.stock <= 0;

  return (
    <div className="max-w-7xl mx-auto px-6 lg:px-12 pt-12 pb-28 md:py-16" data-testid="product-page">
      <Link to="/shop" data-testid="back-to-shop" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground transition-colors mb-8">
        <ArrowLeft weight="light" className="w-4 h-4" /> Tilbage til shoppen
      </Link>
      <div className="grid md:grid-cols-2 gap-10 lg:gap-16">
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.5 }}>
          <div className="md:hidden -mx-6" data-testid="mobile-gallery">
            <div
              ref={galleryRef}
              onScroll={onGalleryScroll}
              className="flex overflow-x-auto snap-x snap-mandatory [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
            >
              {(product.images?.length ? product.images : [""]).map((src, i) => (
                <img key={i} src={mediaUrl(src)} alt={`${product.name} — billede ${i + 1}`} className="w-full flex-shrink-0 snap-center aspect-[4/5] object-cover bg-muted" />
              ))}
            </div>
            {product.images?.length > 1 && (
              <div className="flex justify-center gap-2 mt-3" data-testid="gallery-dots">
                {product.images.map((_, i) => (
                  <button key={i} data-testid={`gallery-dot-${i}`} onClick={() => scrollToImg(i)} aria-label={`Billede ${i + 1}`} className={`w-2 h-2 rounded-full transition-colors ${i === img ? "bg-primary" : "bg-border"}`} />
                ))}
              </div>
            )}
          </div>

          <div className="hidden md:block">
            <div className="bg-muted overflow-hidden">
              <img src={mediaUrl(product.images?.[img])} alt={product.name} className="w-full aspect-[4/5] object-cover" />
            </div>
            {product.images?.length > 1 && (
              <div className="flex gap-3 mt-4">
                {product.images.map((src, i) => (
                  <button
                    key={i}
                    data-testid={`thumbnail-${i}`}
                    onClick={() => setImg(i)}
                    className={`w-20 aspect-square overflow-hidden border transition-colors ${i === img ? "border-primary" : "border-border"}`}
                  >
                    <img src={mediaUrl(src)} alt="" className="w-full h-full object-cover" />
                  </button>
                ))}
              </div>
            )}
          </div>
        </motion.div>

        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, delay: 0.1 }} className="flex flex-col">
          <p className="text-xs tracking-[0.2em] uppercase font-semibold text-muted-foreground mb-3">{product.category}</p>
          <h1 className="font-serif text-3xl sm:text-4xl lg:text-5xl tracking-tighter font-light mb-4">{product.name}</h1>
          <div className="flex items-center gap-3 mb-6">
            {product.sale_price ? (
              <>
                <span className="text-2xl text-destructive font-semibold" data-testid="product-price">{dkk(product.sale_price)}</span>
                <span className="text-lg text-muted-foreground line-through">{dkk(product.price)}</span>
              </>
            ) : (
              <span className="text-2xl" data-testid="product-price">{dkk(price)}</span>
            )}
          </div>
          {settings?.viabill_pricetag_id && (
            <div className="mb-4">
              <ViaBillPriceTag scriptId={settings.viabill_pricetag_id} price={price} />
            </div>
          )}
          <p className="text-sm mb-8" data-testid="stock-status">
            {soldOut ? (
              <span className="text-destructive">Udsolgt</span>
            ) : product.stock <= 5 ? (
              <span className="text-amber-700">Kun {product.stock} tilbage på lager</span>
            ) : (
              <span className="text-muted-foreground">På lager</span>
            )}
          </p>
          <p className="text-muted-foreground leading-relaxed whitespace-pre-line mb-10">{product.description}</p>

          <div className="flex items-center gap-4 mt-auto">
            <div className="flex items-center border border-border">
              <button data-testid="qty-minus" onClick={() => setQty(Math.max(1, qty - 1))} className="p-3 hover:bg-accent transition-colors" aria-label="Færre">
                <Minus weight="light" className="w-4 h-4" />
              </button>
              <span data-testid="qty-value" className="w-10 text-center text-sm">{qty}</span>
              <button data-testid="qty-plus" onClick={() => setQty(Math.min(99, qty + 1))} className="p-3 hover:bg-accent transition-colors" aria-label="Flere">
                <Plus weight="light" className="w-4 h-4" />
              </button>
            </div>
            <button
              data-testid="add-to-cart-button"
              disabled={soldOut}
              onClick={() => {
                add(product, qty);
                toast.success(`${product.name} lagt i kurven`);
              }}
              className="flex-1 bg-primary text-primary-foreground px-8 py-3.5 text-sm tracking-wide flex items-center justify-center gap-2 hover:-translate-y-0.5 hover:shadow-md transition-all duration-300 disabled:opacity-40 disabled:pointer-events-none"
            >
              <ShoppingBag weight="light" className="w-5 h-5" /> Læg i kurv
            </button>
          </div>
        </motion.div>
      </div>

      {related.length > 0 && (
        <section className="mt-20 border-t border-border pt-12" data-testid="related-section">
          <h2 className="font-serif text-2xl sm:text-3xl tracking-tight mb-8">Købes ofte sammen med</h2>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-6 lg:gap-8">
            {related.map((p, i) => <ProductCard key={p.id} product={p} index={i} />)}
          </div>
        </section>
      )}

      {!soldOut && (
        <div className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-card/95 backdrop-blur border-t border-border px-4 py-3 flex items-center gap-4" data-testid="mobile-buy-bar">
          <span className="font-semibold text-lg whitespace-nowrap" data-testid="mobile-buy-price">{dkk(price)}</span>
          <button
            data-testid="mobile-buy-button"
            onClick={() => {
              add(product, qty);
              toast.success(`${product.name} lagt i kurven`);
            }}
            className="flex-1 bg-primary text-primary-foreground px-6 py-3.5 text-sm tracking-wide flex items-center justify-center gap-2"
          >
            <ShoppingBag weight="light" className="w-5 h-5" /> Læg i kurv
          </button>
        </div>
      )}
    </div>
  );
}
