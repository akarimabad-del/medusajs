import { useEffect, useState } from "react";
import { Plus, PencilSimple, Trash, X } from "@phosphor-icons/react";
import { api, dkk, formatApiError } from "@/lib/api";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { toast } from "sonner";

const EMPTY = { name: "", active: true, type: "buy_x_get_free", applies_to: "all", category: "", product_ids: [], buy_quantity: 3, free_quantity: 1, percent: "" };

function describe(c) {
  const target = c.applies_to === "category" ? `kategorien "${c.category}"` : c.applies_to === "products" ? `${(c.product_ids || []).length} valgte produkter` : "alle produkter";
  if (c.type === "percent_off") return `${c.percent}% rabat ved køb af min. ${c.buy_quantity} stk. af ${target}`;
  return `Køb ${c.buy_quantity}, få ${c.free_quantity} gratis (billigste) — ${target}`;
}

export default function Campaigns() {
  const [campaigns, setCampaigns] = useState(null);
  const [editing, setEditing] = useState(null);
  const [categories, setCategories] = useState([]);
  const [products, setProducts] = useState([]);

  const load = () => api.get("/admin/campaigns").then((r) => setCampaigns(r.data)).catch(() => setCampaigns([]));

  useEffect(() => {
    load();
    api.get("/categories").then((r) => setCategories(r.data)).catch(() => {});
    api.get("/admin/products").then((r) => setProducts(r.data)).catch(() => {});
  }, []);

  const save = async (e) => {
    e.preventDefault();
    const payload = {
      ...editing,
      buy_quantity: parseInt(editing.buy_quantity) || 3,
      free_quantity: parseInt(editing.free_quantity) || 1,
      percent: parseFloat(editing.percent) || 0,
      category: editing.applies_to === "category" ? editing.category : "",
      product_ids: editing.applies_to === "products" ? editing.product_ids : [],
    };
    try {
      if (editing.id) {
        await api.put(`/admin/campaigns/${editing.id}`, payload);
        toast.success("Kampagne opdateret");
      } else {
        await api.post("/admin/campaigns", payload);
        toast.success("Kampagne oprettet");
      }
      setEditing(null);
      load();
    } catch (err) {
      toast.error(formatApiError(err));
    }
  };

  const del = async (c) => {
    if (!window.confirm(`Slet kampagnen "${c.name}"?`)) return;
    await api.delete(`/admin/campaigns/${c.id}`);
    toast.success("Kampagne slettet");
    load();
  };

  const set = (k, v) => setEditing((f) => ({ ...f, [k]: v }));
  const selectedProducts = products.filter((p) => (editing?.product_ids || []).includes(p.id));
  const selectableProducts = products.filter((p) => !(editing?.product_ids || []).includes(p.id));

  return (
    <div data-testid="admin-campaigns-page">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-semibold">Kampagner</h1>
          <p className="text-sm text-muted-foreground mt-1">Automatiske tilbud uden rabatkode — fx "køb 3 spell kits, betal for 2".</p>
        </div>
        <Button data-testid="new-campaign-button" onClick={() => setEditing({ ...EMPTY })} className="rounded-sm">
          <Plus className="w-4 h-4 mr-2" /> Ny kampagne
        </Button>
      </div>

      <div className="bg-card border border-border">
        {campaigns === null ? (
          <div className="p-5 space-y-3">{[1, 2].map((i) => <Skeleton key={i} className="h-12" />)}</div>
        ) : campaigns.length === 0 ? (
          <p className="p-12 text-sm text-muted-foreground text-center" data-testid="no-campaigns-text">Ingen kampagner endnu.</p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Navn</TableHead>
                <TableHead>Regel</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="w-24 text-right">Handlinger</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {campaigns.map((c) => (
                <TableRow key={c.id} data-testid={`campaign-row-${c.id}`}>
                  <TableCell className="font-semibold">{c.name}</TableCell>
                  <TableCell className="text-sm text-muted-foreground">{describe(c)}</TableCell>
                  <TableCell><Badge variant={c.active ? "default" : "secondary"}>{c.active ? "Aktiv" : "Inaktiv"}</Badge></TableCell>
                  <TableCell className="text-right">
                    <div className="flex justify-end gap-1">
                      <button data-testid={`edit-campaign-${c.id}`} onClick={() => setEditing({ ...c, percent: c.percent || "" })} className="p-2 text-muted-foreground hover:text-foreground transition-colors">
                        <PencilSimple className="w-4 h-4" />
                      </button>
                      <button data-testid={`delete-campaign-${c.id}`} onClick={() => del(c)} className="p-2 text-muted-foreground hover:text-destructive transition-colors">
                        <Trash className="w-4 h-4" />
                      </button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </div>

      <Dialog open={!!editing} onOpenChange={() => setEditing(null)}>
        <DialogContent data-testid="campaign-dialog" className="max-h-[90vh] overflow-y-auto">
          {editing && (
            <>
              <DialogHeader><DialogTitle>{editing.id ? "Rediger kampagne" : "Ny kampagne"}</DialogTitle></DialogHeader>
              <form onSubmit={save} className="space-y-4">
                <div>
                  <Label>Kampagnenavn</Label>
                  <Input data-testid="campaign-name-input" required value={editing.name} onChange={(e) => set("name", e.target.value)} placeholder="Fx 3 for 2 på spell kits" className="mt-1.5 rounded-sm" />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label>Type</Label>
                    <Select value={editing.type} onValueChange={(v) => set("type", v)}>
                      <SelectTrigger data-testid="campaign-type-select" className="mt-1.5 rounded-sm"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="buy_x_get_free">Køb X, få Y gratis (billigste)</SelectItem>
                        <SelectItem value="percent_off">Procentrabat ved min. antal</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label>Gælder for</Label>
                    <Select value={editing.applies_to} onValueChange={(v) => set("applies_to", v)}>
                      <SelectTrigger data-testid="campaign-applies-select" className="mt-1.5 rounded-sm"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">Alle produkter</SelectItem>
                        <SelectItem value="category">En kategori</SelectItem>
                        <SelectItem value="products">Valgte produkter</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                {editing.applies_to === "category" && (
                  <div>
                    <Label>Kategori</Label>
                    <Select value={editing.category} onValueChange={(v) => set("category", v)}>
                      <SelectTrigger data-testid="campaign-category-select" className="mt-1.5 rounded-sm"><SelectValue placeholder="Vælg kategori" /></SelectTrigger>
                      <SelectContent>
                        {categories.map((c) => (
                          <SelectItem key={c.id} value={c.slug} data-testid={`campaign-category-${c.slug}`}>{c.name}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                )}
                {editing.applies_to === "products" && (
                  <div data-testid="campaign-products-picker">
                    <Label>Produkter</Label>
                    {selectedProducts.length > 0 && (
                      <ul className="space-y-2 my-2">
                        {selectedProducts.map((p) => (
                          <li key={p.id} className="flex items-center justify-between gap-2 border border-border px-3 py-2 text-sm" data-testid={`campaign-chip-${p.slug}`}>
                            <span className="truncate">{p.name}</span>
                            <button type="button" data-testid={`campaign-remove-${p.slug}`} onClick={() => set("product_ids", editing.product_ids.filter((x) => x !== p.id))} className="text-muted-foreground hover:text-destructive transition-colors" aria-label={`Fjern ${p.name}`}>
                              <X className="w-4 h-4" />
                            </button>
                          </li>
                        ))}
                      </ul>
                    )}
                    <Select value="" onValueChange={(v) => v && set("product_ids", [...editing.product_ids, v])}>
                      <SelectTrigger data-testid="campaign-product-select" className="mt-1.5 rounded-sm"><SelectValue placeholder="Tilføj produkt…" /></SelectTrigger>
                      <SelectContent>
                        {selectableProducts.length === 0 ? (
                          <SelectItem value="__none" disabled>Ingen flere produkter</SelectItem>
                        ) : (
                          selectableProducts.map((p) => (
                            <SelectItem key={p.id} value={p.id} data-testid={`campaign-option-${p.slug}`}>{p.name}</SelectItem>
                          ))
                        )}
                      </SelectContent>
                    </Select>
                  </div>
                )}
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label>{editing.type === "percent_off" ? "Min. antal stk." : "Køb antal (X)"}</Label>
                    <Input type="number" min="2" data-testid="campaign-buy-quantity" value={editing.buy_quantity} onChange={(e) => set("buy_quantity", e.target.value)} className="mt-1.5 rounded-sm" />
                  </div>
                  {editing.type === "buy_x_get_free" ? (
                    <div>
                      <Label>Gratis antal (Y)</Label>
                      <Input type="number" min="1" data-testid="campaign-free-quantity" value={editing.free_quantity} onChange={(e) => set("free_quantity", e.target.value)} className="mt-1.5 rounded-sm" />
                    </div>
                  ) : (
                    <div>
                      <Label>Rabat (%)</Label>
                      <Input type="number" step="0.1" min="0" max="100" data-testid="campaign-percent" value={editing.percent} onChange={(e) => set("percent", e.target.value)} className="mt-1.5 rounded-sm" />
                    </div>
                  )}
                </div>
                <div className="flex items-center justify-between">
                  <Label>Aktiv</Label>
                  <Switch data-testid="campaign-active-switch" checked={!!editing.active} onCheckedChange={(v) => set("active", v)} />
                </div>
                <Button type="submit" data-testid="campaign-save" className="w-full rounded-sm">Gem kampagne</Button>
              </form>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
