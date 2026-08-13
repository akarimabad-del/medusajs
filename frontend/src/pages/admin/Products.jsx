import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Plus, PencilSimple, Trash, Tag } from "@phosphor-icons/react";
import { api, dkk, mediaUrl } from "@/lib/api";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { toast } from "sonner";

export default function Products() {
  const [products, setProducts] = useState(null);
  const [categories, setCategories] = useState([]);
  const [catOpen, setCatOpen] = useState(false);
  const [newCat, setNewCat] = useState("");

  const load = () => {
    api.get("/admin/products").then((r) => setProducts(r.data)).catch(() => setProducts([]));
    api.get("/categories").then((r) => setCategories(r.data)).catch(() => {});
  };

  useEffect(load, []);

  const del = async (p) => {
    if (!window.confirm(`Slet "${p.name}"?`)) return;
    await api.delete(`/admin/products/${p.id}`);
    toast.success("Produkt slettet");
    load();
  };

  const addCategory = async (e) => {
    e.preventDefault();
    if (!newCat.trim()) return;
    try {
      await api.post("/admin/categories", { name: newCat.trim() });
      toast.success("Kategori oprettet");
      setNewCat("");
      load();
    } catch {
      toast.error("Kategorien findes allerede");
    }
  };

  const deleteCategory = async (c) => {
    if (!window.confirm(`Slet kategorien "${c.name}"?`)) return;
    await api.delete(`/admin/categories/${c.id}`);
    toast.success("Kategori slettet");
    load();
  };

  return (
    <div data-testid="admin-products-page">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-semibold">Produkter</h1>
        <div className="flex gap-2">
          <Dialog open={catOpen} onOpenChange={setCatOpen}>
            <DialogTrigger asChild>
              <Button variant="outline" data-testid="manage-categories-button" className="rounded-sm">
                <Tag className="w-4 h-4 mr-2" /> Kategorier
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader><DialogTitle>Kategorier</DialogTitle></DialogHeader>
              <form onSubmit={addCategory} className="flex gap-2 mb-4">
                <Input data-testid="new-category-input" placeholder="Ny kategori…" value={newCat} onChange={(e) => setNewCat(e.target.value)} />
                <Button type="submit" data-testid="add-category-button" className="rounded-sm">Tilføj</Button>
              </form>
              <div className="divide-y divide-border">
                {categories.map((c) => (
                  <div key={c.id} className="flex items-center justify-between py-2.5 text-sm" data-testid={`category-row-${c.slug}`}>
                    <span>{c.name}</span>
                    <button data-testid={`delete-category-${c.slug}`} onClick={() => deleteCategory(c)} className="text-muted-foreground hover:text-destructive transition-colors">
                      <Trash className="w-4 h-4" />
                    </button>
                  </div>
                ))}
                {categories.length === 0 && <p className="text-sm text-muted-foreground py-4">Ingen kategorier endnu.</p>}
              </div>
            </DialogContent>
          </Dialog>
          <Link to="/admin/produkter/ny" data-testid="new-product-button" className="inline-flex items-center bg-primary text-primary-foreground px-4 py-2 text-sm rounded-sm hover:opacity-90 transition-opacity">
            <Plus className="w-4 h-4 mr-2" /> Nyt produkt
          </Link>
        </div>
      </div>

      <div className="bg-card border border-border">
        {products === null ? (
          <div className="p-5 space-y-3">{[1, 2, 3].map((i) => <Skeleton key={i} className="h-12" />)}</div>
        ) : products.length === 0 ? (
          <p className="p-12 text-sm text-muted-foreground text-center" data-testid="no-products-text">Ingen produkter endnu. Opret dit første produkt.</p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-16">Billede</TableHead>
                <TableHead>Navn</TableHead>
                <TableHead>Pris</TableHead>
                <TableHead>Lager</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="w-24 text-right">Handlinger</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {products.map((p) => (
                <TableRow key={p.id} data-testid={`product-row-${p.slug}`}>
                  <TableCell>
                    {p.images?.[0] ? (
                      <img src={mediaUrl(p.images[0])} alt="" className="w-10 h-10 object-cover bg-muted" />
                    ) : (
                      <div className="w-10 h-10 bg-muted" />
                    )}
                  </TableCell>
                  <TableCell>
                    <span className="font-medium">{p.name}</span>
                    {p.featured && <Badge variant="outline" className="ml-2 text-[10px]">Fremhævet</Badge>}
                  </TableCell>
                  <TableCell>
                    {p.sale_price ? (
                      <span>{dkk(p.sale_price)} <span className="text-muted-foreground line-through text-xs">{dkk(p.price)}</span></span>
                    ) : dkk(p.price)}
                  </TableCell>
                  <TableCell>{p.stock <= 0 ? <span className="text-destructive">Udsolgt</span> : p.stock}</TableCell>
                  <TableCell>
                    <Badge variant={p.active ? "default" : "secondary"}>{p.active ? "Aktiv" : "Skjult"}</Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex justify-end gap-1">
                      <Link to={`/admin/produkter/${p.id}`} data-testid={`edit-product-${p.slug}`} className="p-2 text-muted-foreground hover:text-foreground transition-colors">
                        <PencilSimple className="w-4 h-4" />
                      </Link>
                      <button data-testid={`delete-product-${p.slug}`} onClick={() => del(p)} className="p-2 text-muted-foreground hover:text-destructive transition-colors">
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
    </div>
  );
}
