import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { LockKey } from "@phosphor-icons/react";
import { api, dkk, mediaUrl, formatApiError } from "@/lib/api";
import { useCart } from "@/store/CartContext";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export default function CheckoutPage() {
  const { items, subtotal, clear } = useCart();
  const navigate = useNavigate();
  const [settings, setSettings] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [form, setForm] = useState({ name: "", email: "", phone: "", address: "", postal_code: "", city: "" });

  useEffect(() => {
    api.get("/settings/public").then((r) => setSettings(r.data)).catch(() => {});
  }, []);

  const shipping = settings ? (subtotal >= settings.free_shipping_over ? 0 : settings.shipping_price) : null;
  const total = shipping === null ? subtotal : subtotal + shipping;

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const r = await api.post("/checkout", {
        customer: form,
        items: items.map((i) => ({ product_id: i.product.id, quantity: i.quantity })),
      });
      clear();
      window.location.assign(r.data.payment_url);
    } catch (err) {
      setError(formatApiError(err));
      setBusy(false);
    }
  };

  if (items.length === 0) {
    return (
      <div className="max-w-7xl mx-auto px-6 py-32 text-center" data-testid="checkout-empty">
        <p className="font-serif text-3xl mb-6">Din kurv er tom</p>
        <Link to="/shop" className="text-muted-foreground underline underline-offset-4">Gå til shoppen</Link>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto px-6 lg:px-12 py-16" data-testid="checkout-page">
      <h1 className="font-serif text-4xl sm:text-5xl tracking-tighter font-light mb-12">Checkout</h1>
      <form onSubmit={submit} className="grid lg:grid-cols-5 gap-12">
        <div className="lg:col-span-3 space-y-6">
          <p className="text-xs tracking-[0.2em] uppercase font-semibold">Dine oplysninger</p>
          <div className="grid sm:grid-cols-2 gap-5">
            <div className="sm:col-span-2">
              <Label htmlFor="name">Fulde navn</Label>
              <Input id="name" data-testid="checkout-name" required value={form.name} onChange={set("name")} className="mt-1.5 rounded-sm" />
            </div>
            <div>
              <Label htmlFor="email">E-mail</Label>
              <Input id="email" type="email" data-testid="checkout-email" required value={form.email} onChange={set("email")} className="mt-1.5 rounded-sm" />
            </div>
            <div>
              <Label htmlFor="phone">Telefon</Label>
              <Input id="phone" data-testid="checkout-phone" value={form.phone} onChange={set("phone")} className="mt-1.5 rounded-sm" />
            </div>
            <div className="sm:col-span-2">
              <Label htmlFor="address">Adresse</Label>
              <Input id="address" data-testid="checkout-address" required value={form.address} onChange={set("address")} className="mt-1.5 rounded-sm" />
            </div>
            <div>
              <Label htmlFor="postal">Postnummer</Label>
              <Input id="postal" data-testid="checkout-postal" required value={form.postal_code} onChange={set("postal_code")} className="mt-1.5 rounded-sm" />
            </div>
            <div>
              <Label htmlFor="city">By</Label>
              <Input id="city" data-testid="checkout-city" required value={form.city} onChange={set("city")} className="mt-1.5 rounded-sm" />
            </div>
          </div>
          {error && (
            <div data-testid="checkout-error" className="border border-destructive/30 bg-destructive/5 text-destructive text-sm p-4">
              {error}
            </div>
          )}
        </div>

        <div className="lg:col-span-2">
          <div className="border border-border p-8 bg-card sticky top-24">
            <p className="text-xs tracking-[0.2em] uppercase font-semibold mb-6">Din ordre</p>
            <div className="space-y-4 mb-6">
              {items.map((i) => (
                <div key={i.product.id} className="flex gap-4 text-sm">
                  <img src={mediaUrl(i.product.images?.[0])} alt="" className="w-12 h-12 object-cover bg-muted" />
                  <div className="flex-1 min-w-0">
                    <p className="line-clamp-1">{i.product.name}</p>
                    <p className="text-muted-foreground">× {i.quantity}</p>
                  </div>
                  <span>{dkk((i.product.sale_price || i.product.price) * i.quantity)}</span>
                </div>
              ))}
            </div>
            <div className="border-t border-border pt-4 space-y-2 text-sm">
              <div className="flex justify-between"><span className="text-muted-foreground">Subtotal</span><span>{dkk(subtotal)}</span></div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Fragt</span>
                <span data-testid="checkout-shipping">{shipping === null ? "…" : shipping === 0 ? "Gratis" : dkk(shipping)}</span>
              </div>
              <div className="flex justify-between font-semibold text-base pt-2 border-t border-border">
                <span>Total</span>
                <span data-testid="checkout-total">{dkk(total)}</span>
              </div>
            </div>
            <button
              type="submit"
              data-testid="checkout-submit"
              disabled={busy}
              className="mt-8 w-full bg-primary text-primary-foreground px-8 py-3.5 text-sm tracking-wide flex items-center justify-center gap-2 hover:-translate-y-0.5 hover:shadow-md transition-all duration-300 disabled:opacity-50"
            >
              <LockKey weight="light" className="w-4 h-4" />
              {busy ? "Opretter betaling…" : "Gå til sikker betaling"}
            </button>
            <p className="text-xs text-muted-foreground text-center mt-4">Sikker betaling via QuickPay · Dankort, Visa, Mastercard</p>
          </div>
        </div>
      </form>
    </div>
  );
}
