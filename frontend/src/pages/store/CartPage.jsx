import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Minus, Plus, Trash, ArrowRight } from "@phosphor-icons/react";
import { api, dkk, mediaUrl } from "@/lib/api";
import { useCart } from "@/store/CartContext";

export default function CartPage() {
  const { items, setQuantity, remove, subtotal, bundle, removeBundle } = useCart();
  const [campaign, setCampaign] = useState({ discount: 0, campaign_name: "", bundle_discount: 0, bundle_title: "", total_discount: 0 });

  useEffect(() => {
    if (items.length === 0) return;
    const t = setTimeout(() => {
      api
        .post("/campaigns/calculate", { items: items.map((i) => ({ product_id: i.product.id, quantity: i.quantity })), bundle_id: bundle?.id || "" })
        .then((r) => setCampaign(r.data))
        .catch(() => setCampaign({ discount: 0, campaign_name: "", bundle_discount: 0, bundle_title: "", total_discount: 0 }));
    }, 250);
    return () => clearTimeout(t);
  }, [items, bundle]);

  if (items.length === 0) {
    return (
      <div className="max-w-7xl mx-auto px-6 py-32 text-center" data-testid="cart-empty">
        <p className="font-serif text-3xl mb-3">Din kurv er tom</p>
        <p className="text-muted-foreground mb-8">Udforsk vores sortiment og find noget du elsker.</p>
        <Link to="/shop" data-testid="cart-empty-shop-link" className="inline-flex items-center gap-2 bg-primary text-primary-foreground px-8 py-3.5 text-sm tracking-wide hover:-translate-y-0.5 hover:shadow-md transition-all duration-300">
          Gå til shoppen <ArrowRight weight="light" className="w-4 h-4" />
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto px-6 lg:px-12 py-16" data-testid="cart-page">
      <h1 className="font-serif text-4xl sm:text-5xl tracking-tighter font-light mb-12">Din kurv</h1>
      <div className="grid lg:grid-cols-3 gap-12">
        <div className="lg:col-span-2 divide-y divide-border border-t border-b border-border">
          {items.map((i) => {
            const price = i.product.sale_price || i.product.price;
            return (
              <div key={i.product.id} className="py-6 flex gap-6" data-testid={`cart-item-${i.product.slug}`}>
                <Link to={`/produkt/${i.product.slug}`} className="w-24 shrink-0 bg-muted">
                  <img src={mediaUrl(i.product.images?.[0])} alt={i.product.name} className="w-full aspect-square object-cover" />
                </Link>
                <div className="flex-1 min-w-0">
                  <Link to={`/produkt/${i.product.slug}`} className="font-medium hover:underline underline-offset-4 line-clamp-1">{i.product.name}</Link>
                  <p className="text-sm text-muted-foreground mt-1">{dkk(price)}</p>
                  <div className="flex items-center gap-4 mt-4">
                    <div className="flex items-center border border-border">
                      <button data-testid={`cart-minus-${i.product.slug}`} onClick={() => setQuantity(i.product.id, i.quantity - 1)} className="p-2 hover:bg-accent transition-colors" aria-label="Færre">
                        <Minus weight="light" className="w-3.5 h-3.5" />
                      </button>
                      <span className="w-8 text-center text-sm">{i.quantity}</span>
                      <button data-testid={`cart-plus-${i.product.slug}`} onClick={() => setQuantity(i.product.id, i.quantity + 1)} className="p-2 hover:bg-accent transition-colors" aria-label="Flere">
                        <Plus weight="light" className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <button data-testid={`cart-remove-${i.product.slug}`} onClick={() => remove(i.product.id)} className="p-2 text-muted-foreground hover:text-destructive transition-colors" aria-label="Fjern">
                      <Trash weight="light" className="w-4.5 h-4.5 w-[18px] h-[18px]" />
                    </button>
                  </div>
                </div>
                <p className="font-medium whitespace-nowrap">{dkk(price * i.quantity)}</p>
              </div>
            );
          })}
        </div>
        <div>
          <div className="border border-border p-8 bg-card sticky top-24">
            <p className="text-xs tracking-[0.2em] uppercase font-semibold mb-6">Oversigt</p>
            <div className="flex justify-between text-sm mb-3">
              <span className="text-muted-foreground">Subtotal</span>
              <span data-testid="cart-subtotal">{dkk(subtotal)}</span>
            </div>
            {campaign.bundle_discount > 0 && (
              <div className="flex justify-between text-sm mb-3 text-green-700" data-testid="cart-bundle">
                <span className="flex items-center gap-2">Pakke ({campaign.bundle_title})
                  <button type="button" data-testid="cart-remove-bundle" onClick={removeBundle} className="text-xs text-muted-foreground underline underline-offset-2 hover:text-destructive transition-colors">fjern</button>
                </span>
                <span>-{dkk(campaign.bundle_discount)}</span>
              </div>
            )}
            {campaign.discount > 0 && (
              <div className="flex justify-between text-sm mb-3 text-green-700" data-testid="cart-campaign">
                <span>Kampagne ({campaign.campaign_name})</span>
                <span>-{dkk(campaign.discount)}</span>
              </div>
            )}
            <div className="flex justify-between text-sm mb-6">
              <span className="text-muted-foreground">Fragt</span>
              <span>Beregnes ved checkout</span>
            </div>
            <div className="border-t border-border pt-4 flex justify-between font-semibold mb-8">
              <span>Total</span>
              <span data-testid="cart-total">{dkk(Math.max(0, subtotal - (campaign.total_discount ?? campaign.discount)))}</span>
            </div>
            <Link
              to="/checkout"
              data-testid="go-to-checkout"
              className="block text-center bg-primary text-primary-foreground px-8 py-3.5 text-sm tracking-wide hover:-translate-y-0.5 hover:shadow-md transition-all duration-300"
            >
              Gå til checkout
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
