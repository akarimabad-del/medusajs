import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { LockKey, Truck, MapPin } from "@phosphor-icons/react";
import { api, dkk, mediaUrl, formatApiError } from "@/lib/api";
import { useCart } from "@/store/CartContext";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";

export default function CheckoutPage() {
  const { items, subtotal, clear, bundle } = useCart();
  const navigate = useNavigate();
  const [settings, setSettings] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [form, setForm] = useState({ name: "", email: "", phone: "", address: "", postal_code: "", city: "" });
  const [method, setMethod] = useState("home");
  const [zipSearch, setZipSearch] = useState("");
  const [shops, setShops] = useState(null);
  const [selectedShop, setSelectedShop] = useState(null);
  const [searchingShops, setSearchingShops] = useState(false);
  const [discountInput, setDiscountInput] = useState("");
  const [appliedDiscount, setAppliedDiscount] = useState(null);
  const [campaign, setCampaign] = useState({ discount: 0, campaign_name: "", bundle_discount: 0, bundle_title: "" });
  const [giftInput, setGiftInput] = useState("");
  const [appliedGift, setAppliedGift] = useState(null);
  const [giftBusy, setGiftBusy] = useState(false);
  const [applyingDiscount, setApplyingDiscount] = useState(false);

  const applyDiscount = async () => {
    setApplyingDiscount(true);
    try {
      const r = await api.post("/discounts/validate", { code: discountInput.trim(), subtotal: Math.max(0, subtotal - campaign.discount) });
      setAppliedDiscount(r.data);
      toast.success(`Rabatkode ${r.data.code} anvendt`);
    } catch (err) {
      toast.error(formatApiError(err));
    } finally {
      setApplyingDiscount(false);
    }
  };

  const findShops = async () => {
    setSearchingShops(true);
    try {
      const r = await api.get("/pakkeshops", { params: { postal_code: zipSearch } });
      setShops(r.data);
      if (r.data.length === 0) toast.error("Ingen pakkeshops fundet i nærheden");
    } catch (err) {
      toast.error(formatApiError(err));
    } finally {
      setSearchingShops(false);
    }
  };

  useEffect(() => {
    api.get("/settings/public").then((r) => setSettings(r.data)).catch(() => {});
  }, []);

  useEffect(() => {
    if (items.length === 0) return;
    const t = setTimeout(() => {
      api
        .post("/campaigns/calculate", { items: items.map((i) => ({ product_id: i.product.id, quantity: i.quantity })), bundle_id: bundle?.id || "" })
        .then((r) => setCampaign(r.data))
        .catch(() => setCampaign({ discount: 0, campaign_name: "", bundle_discount: 0, bundle_title: "" }));
    }, 250);
    return () => clearTimeout(t);
  }, [items, bundle]);

  useEffect(() => {
    if (!settings) return;
    if (method === "home" && settings.shipping_home_enabled === false && settings.shipping_pakkeshop_enabled !== false) setMethod("pakkeshop");
    if (method === "pakkeshop" && settings.shipping_pakkeshop_enabled === false && settings.shipping_home_enabled !== false) setMethod("home");
  }, [settings]);

  const discountAmount = appliedDiscount?.discount || 0;
  const discountedSubtotal = Math.max(0, subtotal - campaign.discount - discountAmount);
  const homeEnabled = settings?.shipping_home_enabled !== false;
  const pakkeshopEnabled = settings?.shipping_pakkeshop_enabled !== false;
  const freeOver = settings?.free_shipping_over ?? 499;
  const shipping = !settings
    ? null
    : method === "pakkeshop"
      ? discountedSubtotal >= freeOver ? 0 : (settings.shipping_pakkeshop_price ?? 49)
      : (settings.shipping_home_price ?? 69);
  const applyGift = async () => {
    if (!giftInput.trim()) return;
    setGiftBusy(true);
    try {
      const r = await api.post("/giftcards/validate", { code: giftInput.trim() });
      setAppliedGift(r.data);
      toast.success(`Gavekort anvendt — saldo ${dkk(r.data.balance)}`);
    } catch (err) {
      toast.error(formatApiError(err));
    } finally {
      setGiftBusy(false);
    }
  };

  const giftApplied = appliedGift ? Math.min(appliedGift.balance, discountedSubtotal + (shipping || 0)) : 0;
  const total = shipping === null ? Math.max(0, discountedSubtotal - giftApplied) : Math.max(0, discountedSubtotal + shipping - giftApplied);

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    if (method === "pakkeshop" && !selectedShop) {
      setError("Vælg venligst en GLS Pakkeshop");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const r = await api.post("/checkout", {
        customer: form,
        items: items.map((i) => ({ product_id: i.product.id, quantity: i.quantity })),
        shipping_method: method,
        pakkeshop: method === "pakkeshop" ? selectedShop : null,
        discount_code: appliedDiscount?.code || undefined,
        bundle_id: bundle?.id || "",
        giftcard_code: appliedGift?.code || "",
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

          <p className="text-xs tracking-[0.2em] uppercase font-semibold pt-4">Levering</p>
          <div className="grid sm:grid-cols-2 gap-4" data-testid="shipping-methods">
            {homeEnabled && (
              <button
                type="button"
                data-testid="shipping-home"
                onClick={() => setMethod("home")}
                className={`border p-5 text-left transition-colors ${method === "home" ? "border-primary bg-accent/50" : "border-border hover:bg-accent/30"}`}
              >
                <p className="font-medium text-sm flex items-center gap-2"><Truck weight="light" className="w-5 h-5" /> Hjemmelevering</p>
                <p className="text-xs text-muted-foreground mt-1">Leveret til din adresse · <span data-testid="shipping-home-price">{dkk(settings?.shipping_home_price ?? 69)}</span></p>
              </button>
            )}
            {pakkeshopEnabled && (
              <button
                type="button"
                data-testid="shipping-pakkeshop"
                onClick={() => setMethod("pakkeshop")}
                className={`border p-5 text-left transition-colors ${method === "pakkeshop" ? "border-primary bg-accent/50" : "border-border hover:bg-accent/30"}`}
              >
                <p className="font-medium text-sm flex items-center gap-2"><MapPin weight="light" className="w-5 h-5" /> GLS Pakkeshop</p>
                <p className="text-xs text-muted-foreground mt-1" data-testid="shipping-pakkeshop-price">
                  {discountedSubtotal >= freeOver
                    ? "Gratis"
                    : `${dkk(settings?.shipping_pakkeshop_price ?? 49)} · Gratis ved køb over ${dkk(freeOver)}`}
                </p>
              </button>
            )}
          </div>
          {pakkeshopEnabled && discountedSubtotal < freeOver && (
            <p className="text-xs text-muted-foreground mt-3" data-testid="free-shipping-hint">
              Køb for {dkk(freeOver - discountedSubtotal)} mere, og få gratis pakkeshop-levering
            </p>
          )}

          {method === "pakkeshop" && (
            <div className="space-y-4" data-testid="pakkeshop-picker">
              <div className="flex gap-2">
                <Input
                  data-testid="pakkeshop-zip"
                  placeholder="Postnummer, fx 2100"
                  inputMode="numeric"
                  maxLength={4}
                  value={zipSearch}
                  onChange={(e) => setZipSearch(e.target.value)}
                  className="rounded-sm max-w-[200px]"
                />
                <button
                  type="button"
                  data-testid="pakkeshop-search"
                  onClick={findShops}
                  disabled={searchingShops || zipSearch.length !== 4}
                  className="px-5 py-2 text-sm border border-border hover:bg-accent transition-colors disabled:opacity-50"
                >
                  {searchingShops ? "Søger…" : "Find pakkeshops"}
                </button>
              </div>
              {shops && shops.length > 0 && (
                <div className="space-y-2 max-h-72 overflow-y-auto">
                  {shops.map((s) => (
                    <button
                      type="button"
                      key={s.number}
                      data-testid={`shop-option-${s.number}`}
                      onClick={() => setSelectedShop(s)}
                      className={`w-full border p-4 text-left text-sm transition-colors ${selectedShop?.number === s.number ? "border-primary bg-accent/50" : "border-border hover:bg-accent/30"}`}
                    >
                      <p className="font-medium">{s.name}</p>
                      <p className="text-muted-foreground text-xs mt-0.5">{s.street}, {s.zip_code} {s.city}</p>
                    </button>
                  ))}
                </div>
              )}
              {selectedShop && (
                <p className="text-sm" data-testid="selected-pakkeshop">Valgt: <strong>{selectedShop.name}</strong>, {selectedShop.street}, {selectedShop.zip_code} {selectedShop.city}</p>
              )}
            </div>
          )}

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
            <div className="mb-6">
              <Label htmlFor="discount">Rabatkode</Label>
              <div className="flex gap-2 mt-1.5">
                <Input id="discount" data-testid="discount-input" placeholder="Fx SOMMER20" value={discountInput} onChange={(e) => setDiscountInput(e.target.value)} disabled={!!appliedDiscount} className="rounded-sm" />
                {appliedDiscount ? (
                  <button type="button" data-testid="discount-remove" onClick={() => { setAppliedDiscount(null); setDiscountInput(""); }} className="px-4 py-2 text-sm border border-border hover:bg-accent transition-colors">Fjern</button>
                ) : (
                  <button type="button" data-testid="discount-apply" onClick={applyDiscount} disabled={!discountInput.trim() || applyingDiscount} className="px-4 py-2 text-sm border border-border hover:bg-accent transition-colors disabled:opacity-50">
                    {applyingDiscount ? "…" : "Anvend"}
                  </button>
                )}
              </div>
              {appliedDiscount && <p className="text-xs text-green-700 mt-2" data-testid="discount-applied">Rabatkode {appliedDiscount.code} anvendt</p>}
            </div>
            <div className="border-t border-border pt-5" data-testid="giftcard-box">
              <Label htmlFor="giftcard">Gavekort</Label>
              <div className="flex gap-2 mt-1.5">
                <Input id="giftcard" data-testid="giftcard-input" placeholder="DM-XXXX-XXXX-XXXX" value={giftInput} onChange={(e) => setGiftInput(e.target.value)} disabled={!!appliedGift} className="rounded-sm font-mono" />
                <Button type="button" variant="outline" data-testid="giftcard-apply" onClick={applyGift} disabled={giftBusy || !!appliedGift} className="rounded-sm">
                  {giftBusy ? "…" : "Anvend"}
                </Button>
              </div>
              {appliedGift && (
                <p className="text-xs text-green-700 mt-2" data-testid="giftcard-applied">
                  Gavekort {appliedGift.code} anvendt — {dkk(giftApplied)} trækkes fra{" "}
                  <button type="button" data-testid="giftcard-remove" onClick={() => setAppliedGift(null)} className="underline underline-offset-2 hover:text-destructive transition-colors">fjern</button>
                </p>
              )}
            </div>
            <div className="border-t border-border pt-4 space-y-2 text-sm">
              <div className="flex justify-between"><span className="text-muted-foreground">Subtotal</span><span>{dkk(subtotal)}</span></div>
              {campaign.bundle_discount > 0 && (
                <div className="flex justify-between text-green-700"><span>Pakke ({campaign.bundle_title})</span><span data-testid="bundle-discount">-{dkk(campaign.bundle_discount)}</span></div>
              )}
              {campaign.discount > 0 && (
                <div className="flex justify-between text-green-700"><span>Kampagne ({campaign.campaign_name})</span><span data-testid="campaign-discount">-{dkk(campaign.discount)}</span></div>
              )}
              {giftApplied > 0 && (
                <div className="flex justify-between text-green-700"><span>Gavekort</span><span data-testid="giftcard-discount">-{dkk(giftApplied)}</span></div>
              )}
              {appliedDiscount && (
                <div className="flex justify-between text-green-700"><span>Rabat ({appliedDiscount.code})</span><span data-testid="discount-amount">-{dkk(discountAmount)}</span></div>
              )}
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
