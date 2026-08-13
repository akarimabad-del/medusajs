import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Plus, Trash, PaintBrush, Eye } from "@phosphor-icons/react";
import { api } from "@/lib/api";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { toast } from "sonner";

export default function Pages() {
  const [pages, setPages] = useState(null);
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const navigate = useNavigate();

  const load = () => api.get("/admin/pages").then((r) => setPages(r.data)).catch(() => setPages([]));

  useEffect(() => { load(); }, []);

  const create = async (e) => {
    e.preventDefault();
    if (!title.trim()) return;
    const r = await api.post("/admin/pages", { title: title.trim() });
    toast.success("Side oprettet");
    setOpen(false);
    navigate(`/admin/sider/${r.data.id}/rediger`);
  };

  const toggle = async (p, key, value) => {
    await api.put(`/admin/pages/${p.id}`, { ...p, [key]: value });
    load();
  };

  const del = async (p) => {
    if (!window.confirm(`Slet siden "${p.title}"?`)) return;
    await api.delete(`/admin/pages/${p.id}`);
    toast.success("Side slettet");
    load();
  };

  return (
    <div data-testid="admin-pages-page">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-semibold">Sider</h1>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button data-testid="new-page-button" className="rounded-sm"><Plus className="w-4 h-4 mr-2" /> Ny side</Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader><DialogTitle>Opret ny side</DialogTitle></DialogHeader>
            <form onSubmit={create} className="space-y-4">
              <div>
                <Label htmlFor="ptitle">Titel</Label>
                <Input id="ptitle" data-testid="new-page-title" required value={title} onChange={(e) => setTitle(e.target.value)} className="mt-1.5 rounded-sm" />
              </div>
              <Button type="submit" data-testid="create-page-submit" className="w-full rounded-sm">Opret og åbn builder</Button>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      <div className="bg-card border border-border">
        {pages === null ? (
          <div className="p-5 space-y-3">{[1, 2].map((i) => <Skeleton key={i} className="h-12" />)}</div>
        ) : pages.length === 0 ? (
          <p className="p-12 text-sm text-muted-foreground text-center" data-testid="no-pages-text">Ingen sider endnu. Opret din første side med drag & drop builderen.</p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Titel</TableHead>
                <TableHead>URL</TableHead>
                <TableHead>Udgivet</TableHead>
                <TableHead>Vis i menu</TableHead>
                <TableHead className="w-36 text-right">Handlinger</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {pages.map((p) => (
                <TableRow key={p.id} data-testid={`page-row-${p.slug}`}>
                  <TableCell className="font-medium">{p.title}</TableCell>
                  <TableCell className="text-muted-foreground text-sm">/side/{p.slug}</TableCell>
                  <TableCell>
                    <Switch data-testid={`page-published-${p.slug}`} checked={p.published} onCheckedChange={(v) => toggle(p, "published", v)} />
                  </TableCell>
                  <TableCell>
                    <Switch data-testid={`page-in-menu-${p.slug}`} checked={p.in_menu} onCheckedChange={(v) => toggle(p, "in_menu", v)} />
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex justify-end gap-1">
                      {p.published && (
                        <a href={`/side/${p.slug}`} target="_blank" rel="noreferrer" data-testid={`view-page-${p.slug}`} className="p-2 text-muted-foreground hover:text-foreground transition-colors" title="Se side">
                          <Eye className="w-4 h-4" />
                        </a>
                      )}
                      <button data-testid={`edit-page-${p.slug}`} onClick={() => navigate(`/admin/sider/${p.id}/rediger`)} className="p-2 text-muted-foreground hover:text-foreground transition-colors" title="Åbn builder">
                        <PaintBrush className="w-4 h-4" />
                      </button>
                      <button data-testid={`delete-page-${p.slug}`} onClick={() => del(p)} className="p-2 text-muted-foreground hover:text-destructive transition-colors" title="Slet">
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
