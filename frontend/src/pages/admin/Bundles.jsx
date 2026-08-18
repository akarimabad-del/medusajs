import { useEffect, useRef, useState } from "react";
import { Plus, PencilSimple, Trash, Upload, X } from "@phosphor-icons/react";
import { api, dkk, mediaUrl, formatApiError } from "@/lib/api";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { toast } from "sonner";

const EMPTY = { title: "", slug: "", description: "", image: "", product_ids: [], price_type: "fixed", bundle_price: "", discount_percent: "", active: true };

export default function Bundles() {
  const [bundles, setBundles] = useState(null);
  const [products, setProducts] = useState([]);
  const [editing, setEditing] = useState(null);
  const imageRef = useRef(null);

  const load = () => api.get("/admin/bundles").then((r) => setBundles(r.data)).catch(() => setBundles([]));

  useEffect(() => {
    load();
    api.get("/admin/products").then((r) => setProducts(r.data)).catch(() => {});
  }, []);

  const set = (k, v) => setEditing((f) => ({ ...f, [k]: v }));
  const selectedProducts = products.filter((p) => (editing?.product_ids || []).includes(p.id));
  const selectableProducts = products.filter((p) => !(editing?.product_ids || []).includes(p.id));

  const uploadImage = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const data = new FormData();
      data.append("file", file);
      const r = await api.post("/admin/upload", data);
      set("image", r.data.url);
      toast.success("Billede uploadet");
    } catch (err) {
      toast.error(formatApiError(err));
    }
    e.target.value = "";
  };

  const save = async (e) => {
    e.preventDefault();
    const payload = {
      ...editing,
      bundle_price: parseFloat(editing.bundle_price) || 0,
      discount_percent: parseFloat(editing.discount_percent) || 0,
    };
    try {
      if (editing.id) {
        await api.put(`/admin/bundles/${editing.id}`, payload);
        toast.success("Pakke opdateret");
      } else {
        await api.post("/admin/bundles", payload);
        toast.success("Pakke oprettet");
      }
      setEditing(null);
      load();
    } catch (err) {
      toast.error(formatApiError(err));
    }
  };

  const del = async (b) => {
    if (!window.confirm(`Slet pakken "${b.title}"?`)) return;
    await api.delete(`/admin/bundles/${b.id}`);
    toast.success("Pakke slettet");
    load();
  };

  return (
    <div data-testid="admin-bundles-page">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-semibold">Pakkeløsninger</h1>
          <p className="text-sm text-muted-foreground mt-1">Saml produkter som en pakke med fast pris eller procentrabat.</p>
        </div>
        <Button data-testid="new-bundle-button" onClick={() => setEditing({ ...EMPTY })} className="rounded-sm">
          <Plus className="w-4 h-4 mr-2" /> Ny pakke
        </Button>
      </div>

      <div className="bg-card border border-border">
        {bundles === null ? (
          <div className="p-5 space-y-3">{[1, 2].map((i) => <Skeleton key={i} className="h-12" />)}</div>
        ) : bundles.length === 0 ? (
          <p className="p-12 text-sm text-muted-foreground text-center" data-testid="no-bundles">Ingen pakker endnu.</p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Pakke</TableHead>
                <TableHead>Produkter</TableHead>
                <TableHead>Pris</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="w-24 text-right">Handlinger</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {bundles.map((b) => (
                <TableRow key={b.id} data-testid={`bundle-row-${b.id}`}>
                  <TableCell className="font-semibold">{b.title}</TableCell>
                  <TableCell className="text-sm text-muted-foreground">{(b.product_ids || []).length} stk.</TableCell>
                  <TableCell className="text-sm">{b.price_type === "percent" ? `${b.discount_percent}% rabat` : dkk(b.bundle_price)}</TableCell>
                  <TableCell><Badge variant={b.active ? "default" : "secondary"}>{b.active ? "Aktiv" : "Inaktiv"}</Badge></TableCell>
                  <TableCell className="text-right">
                    <div className="flex justify-end gap-1">
                      <button data-testid={`edit-bundle-${b.id}`} onClick={() => setEditing({ ...b, bundle_price: b.bundle_price || "", discount_percent: b.discount_percent || "" })} className="p-2 text-muted-foreground hover:text-foreground transition-colors">
                        <PencilSimple className="w-4 h-4" />
                      </button>
                      <button data-testid={`delete-bundle-${b.id}`} onClick={() => del(b)} className="p-2 text-muted-foreground hover:text-destructive transition-colors">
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
        <DialogContent data-testid="bundle-dialog" className="max-h-[90vh] overflow-y-auto">
          {editing && (
            <>
              <DialogHeader><DialogTitle>{editing.id ? "Rediger pakke" : "Ny pakke"}</DialogTitle></DialogHeader>
              <form onSubmit={save} className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label>Pakkenavn</Label>
                    <Input data-testid="bundle-title-input" required value={editing.title} onChange={(e) => set("title", e.target.value)} placeholder="Fx Ritual-startpakke" className="mt-1.5 rounded-sm" />
                  </div>
                  <div>
                    <Label>Slug (URL)</Label>
                    <Input data-testid="bundle-slug-input" value={editing.slug} onChange={(e) => set("slug", e.target.value)} placeholder="genereres automatisk" className="mt-1.5 rounded-sm" />
                  </div>
                </div>
                <div>
                  <Label>Beskrivelse</Label>
                  <Textarea data-testid="bundle-description" rows={3} value={editing.description} onChange={(e) => set("description", e.target.value)} className="mt-1.5 rounded-sm" />
                </div>
                <div>
                  <Label>Billede (valgfri — ellers bruges første produkts billede)</Label>
                  <div className="flex items-center gap-3 mt-1.5">
                    {editing.image && <img src={mediaUrl(editing.image)} alt="" className="w-16 h-16 object-cover bg-muted" />}
                    <Button type="button" variant="outline" size="sm" data-testid="bundle-image-upload" onClick={() => imageRef.current?.click()} className="rounded-sm">
                      <Upload className="w-3.5 h-3.5 mr-1" /> Upload
                    </Button>
                    <input ref={imageRef} type="file" accept="image/*" className="hidden" onChange={uploadImage} />
                  </div>
                </div>
                <div data-testid="bundle-products-picker">
                  <Label>Produkter i pakken (min. 2)</Label>
                  {selectedProducts.length > 0 && (
                    <ul className="space-y-2 my-2">
                      {selectedProducts.map((p) => (
                        <li key={p.id} className="flex items-center justify-between gap-2 border border-border px-3 py-2 text-sm" data-testid={`bundle-chip-${p.slug}`}>
                          <span className="truncate">{p.name} — {dkk(p.sale_price || p.price)}</span>
                          <button type="button" data-testid={`bundle-remove-${p.slug}`} onClick={() => set("product_ids", editing.product_ids.filter((x) => x !== p.id))} className="text-muted-foreground hover:text-destructive transition-colors" aria-label={`Fjern ${p.name}`}>
                            <X className="w-4 h-4" />
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                  <Select value="" onValueChange={(v) => v && set("product_ids", [...editing.product_ids, v])}>
                    <SelectTrigger data-testid="bundle-product-select" className="mt-1.5 rounded-sm"><SelectValue placeholder="Tilføj produkt…" /></SelectTrigger>
                    <SelectContent>
                      {selectableProducts.length === 0 ? (
                        <SelectItem value="__none" disabled>Ingen flere produkter</SelectItem>
                      ) : (
                        selectableProducts.map((p) => (
                          <SelectItem key={p.id} value={p.id} data-testid={`bundle-option-${p.slug}`}>{p.name}</SelectItem>
                        ))
                      )}
                    </SelectContent>
                  </Select>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label>Rabattype</Label>
                    <Select value={editing.price_type} onValueChange={(v) => set("price_type", v)}>
                      <SelectTrigger data-testid="bundle-price-type" className="mt-1.5 rounded-sm"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="fixed">Fast pakkepris</SelectItem>
                        <SelectItem value="percent">Procentrabat</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  {editing.price_type === "fixed" ? (
                    <div>
                      <Label>Pakkepris (DKK)</Label>
                      <Input type="number" step="0.01" min="0" data-testid="bundle-price-input" value={editing.bundle_price} onChange={(e) => set("bundle_price", e.target.value)} className="mt-1.5 rounded-sm" />
                    </div>
                  ) : (
                    <div>
                      <Label>Rabat (%)</Label>
                      <Input type="number" step="0.1" min="0" max="90" data-testid="bundle-percent-input" value={editing.discount_percent} onChange={(e) => set("discount_percent", e.target.value)} className="mt-1.5 rounded-sm" />
                    </div>
                  )}
                </div>
                <div className="flex items-center justify-between">
                  <Label>Aktiv</Label>
                  <Switch data-testid="bundle-active-switch" checked={!!editing.active} onCheckedChange={(v) => set("active", v)} />
                </div>
                <Button type="submit" data-testid="bundle-save" disabled={(editing.product_ids || []).length < 2} className="w-full rounded-sm">Gem pakke</Button>
              </form>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
