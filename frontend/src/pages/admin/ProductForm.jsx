import { useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, Upload, X } from "@phosphor-icons/react";
import { api, mediaUrl, formatApiError } from "@/lib/api";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";

const EMPTY = { name: "", slug: "", description: "", price: "", sale_price: "", stock: 0, category: "", images: [], featured: false, active: true, related_ids: [] };

export default function ProductForm() {
  const { id } = useParams();
  const navigate = useNavigate();
  const fileRef = useRef(null);
  const [form, setForm] = useState(EMPTY);
  const [categories, setCategories] = useState([]);
  const [allProducts, setAllProducts] = useState([]);
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [imgUrl, setImgUrl] = useState("");

  useEffect(() => {
    api.get("/categories").then((r) => setCategories(r.data)).catch(() => {});
    api.get("/admin/products").then((r) => {
      setAllProducts(r.data);
      if (id) {
        const p = r.data.find((x) => x.id === id);
        if (p) {
          setForm({
            name: p.name, slug: p.slug, description: p.description || "",
            price: p.price, sale_price: p.sale_price ?? "", stock: p.stock,
            category: p.category || "", images: p.images || [],
            featured: !!p.featured, active: !!p.active, related_ids: p.related_ids || [],
          });
        }
      }
    });
  }, [id]);

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  const upload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const data = new FormData();
      data.append("file", file);
      const r = await api.post("/admin/upload", data);
      set("images", [...form.images, r.data.url]);
      toast.success("Billede uploadet");
    } catch (err) {
      toast.error(formatApiError(err));
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  };

  const addUrl = () => {
    if (!imgUrl.trim()) return;
    set("images", [...form.images, imgUrl.trim()]);
    setImgUrl("");
  };

  const relatedProducts = allProducts.filter((p) => form.related_ids.includes(p.id));
  const selectableProducts = allProducts.filter((p) => p.id !== id && !form.related_ids.includes(p.id));

  const addRelated = (pid) => {
    if (!pid) return;
    set("related_ids", [...form.related_ids, pid]);
  };

  const removeRelated = (pid) => {
    set("related_ids", form.related_ids.filter((x) => x !== pid));
  };

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    const payload = {
      ...form,
      price: parseFloat(form.price) || 0,
      sale_price: form.sale_price === "" ? null : parseFloat(form.sale_price),
      stock: parseInt(form.stock) || 0,
      slug: form.slug || undefined,
    };
    try {
      if (id) {
        await api.put(`/admin/products/${id}`, payload);
        toast.success("Produkt opdateret");
      } else {
        await api.post("/admin/products", payload);
        toast.success("Produkt oprettet");
      }
      navigate("/admin/produkter");
    } catch (err) {
      toast.error(formatApiError(err));
      setBusy(false);
    }
  };

  return (
    <div data-testid="product-form-page" className="max-w-4xl">
      <button onClick={() => navigate("/admin/produkter")} data-testid="back-to-products" className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground mb-4 transition-colors">
        <ArrowLeft className="w-4 h-4" /> Tilbage til produkter
      </button>
      <h1 className="text-2xl font-semibold mb-6">{id ? "Rediger produkt" : "Nyt produkt"}</h1>

      <form onSubmit={submit} className="grid md:grid-cols-3 gap-6">
        <div className="md:col-span-2 space-y-5 bg-card border border-border p-6">
          <div>
            <Label htmlFor="pname">Navn</Label>
            <Input id="pname" data-testid="product-name-input" required value={form.name} onChange={(e) => set("name", e.target.value)} className="mt-1.5 rounded-sm" />
          </div>
          <div>
            <Label htmlFor="pslug">Slug (URL)</Label>
            <Input id="pslug" data-testid="product-slug-input" value={form.slug} onChange={(e) => set("slug", e.target.value)} placeholder="genereres automatisk" className="mt-1.5 rounded-sm" />
          </div>
          <div>
            <Label htmlFor="pdesc">Beskrivelse</Label>
            <Textarea id="pdesc" data-testid="product-description-input" rows={7} value={form.description} onChange={(e) => set("description", e.target.value)} className="mt-1.5 rounded-sm" />
          </div>
          <div>
            <Label>Billeder</Label>
            <div className="flex flex-wrap gap-3 mt-2">
              {form.images.map((src, i) => (
                <div key={i} className="relative w-20 h-20 bg-muted group">
                  <img src={mediaUrl(src)} alt="" className="w-full h-full object-cover" />
                  <button
                    type="button"
                    data-testid={`remove-image-${i}`}
                    onClick={() => set("images", form.images.filter((_, j) => j !== i))}
                    className="absolute -top-2 -right-2 bg-destructive text-destructive-foreground rounded-full p-1 opacity-0 group-hover:opacity-100 transition-opacity"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              ))}
              <button
                type="button"
                data-testid="upload-image-button"
                onClick={() => fileRef.current?.click()}
                disabled={uploading}
                className="w-20 h-20 border border-dashed border-border flex flex-col items-center justify-center text-muted-foreground hover:text-foreground hover:border-foreground transition-colors text-xs gap-1"
              >
                <Upload className="w-5 h-5" />
                {uploading ? "…" : "Upload"}
              </button>
              <input ref={fileRef} type="file" accept="image/*" onChange={upload} className="hidden" data-testid="upload-image-input" />
            </div>
            <div className="flex gap-2 mt-3">
              <Input data-testid="image-url-input" placeholder="…eller indsæt billede-URL" value={imgUrl} onChange={(e) => setImgUrl(e.target.value)} className="rounded-sm" />
              <Button type="button" variant="outline" data-testid="add-image-url-button" onClick={addUrl} className="rounded-sm">Tilføj</Button>
            </div>
          </div>
        </div>

        <div className="space-y-5">
          <div className="bg-card border border-border p-6 space-y-5">
            <div>
              <Label htmlFor="pprice">Pris (DKK)</Label>
              <Input id="pprice" type="number" step="0.01" min="0" data-testid="product-price-input" required value={form.price} onChange={(e) => set("price", e.target.value)} className="mt-1.5 rounded-sm" />
            </div>
            <div>
              <Label htmlFor="psale">Tilbudspris (valgfri)</Label>
              <Input id="psale" type="number" step="0.01" min="0" data-testid="product-sale-price-input" value={form.sale_price} onChange={(e) => set("sale_price", e.target.value)} className="mt-1.5 rounded-sm" />
            </div>
            <div>
              <Label htmlFor="pstock">Lagerantal</Label>
              <Input id="pstock" type="number" min="0" data-testid="product-stock-input" value={form.stock} onChange={(e) => set("stock", e.target.value)} className="mt-1.5 rounded-sm" />
            </div>
            <div>
              <Label>Kategori</Label>
              <Select value={form.category} onValueChange={(v) => set("category", v)}>
                <SelectTrigger data-testid="product-category-select" className="mt-1.5 rounded-sm">
                  <SelectValue placeholder="Vælg kategori" />
                </SelectTrigger>
                <SelectContent>
                  {categories.map((c) => (
                    <SelectItem key={c.id} value={c.slug} data-testid={`category-option-${c.slug}`}>{c.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="bg-card border border-border p-6 space-y-4" data-testid="related-products-picker">
            <div>
              <Label>Mersalg (relaterede produkter)</Label>
              <p className="text-xs text-muted-foreground mt-1">Vises under produktet som "Købes ofte sammen med".</p>
            </div>
            {relatedProducts.length > 0 && (
              <ul className="space-y-2">
                {relatedProducts.map((p) => (
                  <li key={p.id} data-testid={`related-chip-${p.slug}`} className="flex items-center justify-between gap-2 border border-border px-3 py-2 text-sm">
                    <span className="truncate">{p.name}</span>
                    <button type="button" data-testid={`related-remove-${p.slug}`} onClick={() => removeRelated(p.id)} className="text-muted-foreground hover:text-destructive transition-colors" aria-label={`Fjern ${p.name}`}>
                      <X className="w-4 h-4" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
            <Select value="" onValueChange={addRelated}>
              <SelectTrigger data-testid="related-products-select" className="rounded-sm">
                <SelectValue placeholder="Tilføj produkt…" />
              </SelectTrigger>
              <SelectContent>
                {selectableProducts.length === 0 ? (
                  <SelectItem value="__none" disabled>Ingen flere produkter</SelectItem>
                ) : (
                  selectableProducts.map((p) => (
                    <SelectItem key={p.id} value={p.id} data-testid={`related-option-${p.slug}`}>{p.name}</SelectItem>
                  ))
                )}
              </SelectContent>
            </Select>
          </div>

          <div className="bg-card border border-border p-6 space-y-4">
            <div className="flex items-center justify-between">
              <Label htmlFor="pactive">Aktiv (synlig i shop)</Label>
              <Switch id="pactive" data-testid="product-active-switch" checked={form.active} onCheckedChange={(v) => set("active", v)} />
            </div>
            <div className="flex items-center justify-between">
              <Label htmlFor="pfeat">Fremhævet på forsiden</Label>
              <Switch id="pfeat" data-testid="product-featured-switch" checked={form.featured} onCheckedChange={(v) => set("featured", v)} />
            </div>
          </div>
          <Button type="submit" data-testid="save-product-button" disabled={busy} className="w-full rounded-sm">
            {busy ? "Gemmer…" : id ? "Gem ændringer" : "Opret produkt"}
          </Button>
        </div>
      </form>
    </div>
  );
}
