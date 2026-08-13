import { useEffect, useState } from "react";
import { api, formatApiError } from "@/lib/api";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";

export default function SettingsPage() {
  const [form, setForm] = useState(null);

  useEffect(() => {
    api.get("/admin/settings").then((r) => setForm(r.data)).catch(() => {});
  }, []);

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    try {
      await api.put("/admin/settings", {
        ...form,
        shipping_price: parseFloat(form.shipping_price) || 0,
        free_shipping_over: parseFloat(form.free_shipping_over) || 0,
      });
      toast.success("Indstillinger gemt");
    } catch (err) {
      toast.error(formatApiError(err));
    }
  };

  if (!form) return <p className="text-sm text-muted-foreground">Indlæser…</p>;

  return (
    <div className="max-w-2xl" data-testid="admin-settings-page">
      <h1 className="text-2xl font-semibold mb-6">Indstillinger</h1>

      {!form.quickpay_enabled && (
        <div data-testid="quickpay-warning" className="border border-amber-300 bg-amber-50 text-amber-900 text-sm p-4 mb-6">
          <strong>QuickPay er ikke konfigureret.</strong> Tilføj <code>QUICKPAY_API_KEY</code> og <code>QUICKPAY_PRIVATE_KEY</code> i backendens <code>.env</code>-fil (findes i QuickPay Manager → Settings → Integration), og genstart backenden.
        </div>
      )}

      <form onSubmit={submit} className="bg-card border border-border p-6 space-y-5">
        <div>
          <Label htmlFor="sname">Shopnavn</Label>
          <Input id="sname" data-testid="settings-shop-name" value={form.shop_name} onChange={set("shop_name")} className="mt-1.5 rounded-sm" />
        </div>
        <div>
          <Label htmlFor="semail">Kontakt e-mail</Label>
          <Input id="semail" type="email" data-testid="settings-contact-email" value={form.contact_email} onChange={set("contact_email")} className="mt-1.5 rounded-sm" />
        </div>
        <div className="grid grid-cols-2 gap-5">
          <div>
            <Label htmlFor="sship">Fragtpris (DKK)</Label>
            <Input id="sship" type="number" step="0.01" min="0" data-testid="settings-shipping-price" value={form.shipping_price} onChange={set("shipping_price")} className="mt-1.5 rounded-sm" />
          </div>
          <div>
            <Label htmlFor="sfree">Fri fragt over (DKK)</Label>
            <Input id="sfree" type="number" step="0.01" min="0" data-testid="settings-free-shipping" value={form.free_shipping_over} onChange={set("free_shipping_over")} className="mt-1.5 rounded-sm" />
          </div>
        </div>
        <div>
          <Label htmlFor="sann">Topbanner-tekst (valgfri)</Label>
          <Input id="sann" data-testid="settings-announcement" placeholder="Fx: Fri fragt på alle ordrer i december" value={form.announcement} onChange={set("announcement")} className="mt-1.5 rounded-sm" />
        </div>
        <Button type="submit" data-testid="settings-save" className="rounded-sm">Gem indstillinger</Button>
      </form>
    </div>
  );
}
