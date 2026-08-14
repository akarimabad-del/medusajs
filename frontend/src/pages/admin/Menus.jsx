import { useEffect, useState } from "react";
import { Plus, Trash, ArrowLeft } from "@phosphor-icons/react";
import { api, formatApiError } from "@/lib/api";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { toast } from "sonner";

const PLACEMENTS = [
  { id: "header", label: "Header" },
  { id: "footer", label: "Footer" },
  { id: "mobile", label: "Mobilmenu" },
];

const uid = () => Math.random().toString(36).slice(2, 10);

export default function Menus() {
  const [menus, setMenus] = useState(null);
  const [editing, setEditing] = useState(null);

  const load = () => api.get("/admin/menus").catch(() => ({ data: [] }));

  useEffect(() => {
    // menus are public; reuse the public endpoint for the list
    api.get("/menus").then((r) => setMenus(r.data)).catch(() => setMenus([]));
  }, []);

  const createNew = () => {
    setEditing({ id: null, name: "Ny menu", placements: ["header"], items: [{ id: uid(), label: "Forside", url: "/", children: [] }] });
  };

  const save = async () => {
    try {
      if (editing.id) {
        await api.put(`/admin/menus/${editing.id}`, editing);
        toast.success("Menu gemt");
      } else {
        await api.post("/admin/menus", editing);
        toast.success("Menu oprettet");
      }
      setEditing(null);
      api.get("/menus").then((r) => setMenus(r.data));
    } catch (err) {
      toast.error(formatApiError(err));
    }
  };

  const del = async (m) => {
    if (!window.confirm(`Slet menuen "${m.name}"?`)) return;
    await api.delete(`/admin/menus/${m.id}`);
    toast.success("Menu slettet");
    api.get("/menus").then((r) => setMenus(r.data));
  };

  const updateItem = (i, patch) =>
    setEditing((m) => ({ ...m, items: m.items.map((it, idx) => (idx === i ? { ...it, ...patch } : it)) }));

  const updateChild = (i, j, patch) =>
    setEditing((m) => ({
      ...m,
      items: m.items.map((it, idx) =>
        idx === i ? { ...it, children: it.children.map((c, cidx) => (cidx === j ? { ...c, ...patch } : c)) } : it
      ),
    }));

  if (editing) {
    return (
      <div className="max-w-3xl" data-testid="menu-editor">
        <button onClick={() => setEditing(null)} data-testid="menu-editor-back" className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground mb-4 transition-colors">
          <ArrowLeft className="w-4 h-4" /> Tilbage til menuer
        </button>
        <h1 className="text-2xl font-semibold mb-6">{editing.id ? "Rediger menu" : "Ny menu"}</h1>

        <div className="bg-card border border-border p-6 space-y-6">
          <div>
            <Label>Menunavn</Label>
            <Input data-testid="menu-name" value={editing.name} onChange={(e) => setEditing((m) => ({ ...m, name: e.target.value }))} className="mt-1.5 rounded-sm max-w-sm" />
          </div>
          <div>
            <Label className="mb-2 block">Placering</Label>
            <div className="flex gap-6">
              {PLACEMENTS.map((p) => (
                <label key={p.id} className="flex items-center gap-2 text-sm" data-testid={`placement-${p.id}`}>
                  <Checkbox
                    checked={editing.placements.includes(p.id)}
                    onCheckedChange={(v) =>
                      setEditing((m) => ({
                        ...m,
                        placements: v ? [...m.placements, p.id] : m.placements.filter((x) => x !== p.id),
                      }))
                    }
                  />
                  {p.label}
                </label>
              ))}
            </div>
          </div>

          <div>
            <Label className="mb-2 block">Menupunkter <span className="text-muted-foreground font-normal">(underpunkter vises som megamenu-dropdown i headeren)</span></Label>
            <div className="space-y-3">
              {editing.items.map((item, i) => (
                <div key={item.id} className="border border-border p-4" data-testid={`menu-item-edit-${i}`}>
                  <div className="flex gap-3 items-center">
                    <Input placeholder="Label" data-testid={`menu-item-label-${i}`} value={item.label} onChange={(e) => updateItem(i, { label: e.target.value })} className="rounded-sm max-w-[200px]" />
                    <Input placeholder="URL (fx /shop eller /side/om-os)" data-testid={`menu-item-url-${i}`} value={item.url} onChange={(e) => updateItem(i, { url: e.target.value })} className="rounded-sm flex-1" />
                    <Button type="button" variant="outline" size="sm" data-testid={`menu-item-add-child-${i}`} onClick={() => updateItem(i, { children: [...item.children, { id: uid(), label: "", url: "/" }] })} className="rounded-sm whitespace-nowrap">
                      + Underpunkt
                    </Button>
                    <button type="button" data-testid={`menu-item-delete-${i}`} onClick={() => setEditing((m) => ({ ...m, items: m.items.filter((_, idx) => idx !== i) }))} className="p-2 text-muted-foreground hover:text-destructive transition-colors">
                      <Trash className="w-4 h-4" />
                    </button>
                  </div>
                  {item.children.length > 0 && (
                    <div className="mt-3 ml-6 space-y-2 border-l-2 border-border pl-4">
                      {item.children.map((c, j) => (
                        <div key={c.id} className="flex gap-3 items-center">
                          <Input placeholder="Label" data-testid={`menu-child-label-${i}-${j}`} value={c.label} onChange={(e) => updateChild(i, j, { label: e.target.value })} className="rounded-sm max-w-[200px] h-9 text-sm" />
                          <Input placeholder="URL" data-testid={`menu-child-url-${i}-${j}`} value={c.url} onChange={(e) => updateChild(i, j, { url: e.target.value })} className="rounded-sm flex-1 h-9 text-sm" />
                          <button type="button" data-testid={`menu-child-delete-${i}-${j}`} onClick={() => updateItem(i, { children: item.children.filter((_, cidx) => cidx !== j) })} className="p-2 text-muted-foreground hover:text-destructive transition-colors">
                            <Trash className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
            <Button
              type="button"
              variant="outline"
              data-testid="menu-add-item"
              onClick={() => setEditing((m) => ({ ...m, items: [...m.items, { id: uid(), label: "", url: "/", children: [] }] }))}
              className="rounded-sm mt-3"
            >
              <Plus className="w-4 h-4 mr-2" /> Tilføj menupunkt
            </Button>
          </div>

          <Button data-testid="menu-save" onClick={save} className="rounded-sm">Gem menu</Button>
        </div>
      </div>
    );
  }

  return (
    <div data-testid="admin-menus-page">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-semibold">Menuer</h1>
        <Button data-testid="new-menu-button" onClick={createNew} className="rounded-sm">
          <Plus className="w-4 h-4 mr-2" /> Ny menu
        </Button>
      </div>
      <p className="text-sm text-muted-foreground mb-6">Opret flere menuer og vælg hvor de vises. Menupunkter med underpunkter bliver til megamenu i headeren.</p>

      {menus === null ? (
        <p className="text-sm text-muted-foreground">Indlæser…</p>
      ) : menus.length === 0 ? (
        <div className="bg-card border border-border p-12 text-center text-sm text-muted-foreground" data-testid="no-menus-text">Ingen menuer endnu.</div>
      ) : (
        <div className="space-y-3">
          {menus.map((m) => (
            <div key={m.id} className="bg-card border border-border p-5 flex items-center justify-between" data-testid={`menu-row-${m.id}`}>
              <div>
                <p className="font-semibold text-sm">{m.name}</p>
                <div className="flex gap-2 mt-1.5">
                  {m.placements?.map((p) => (
                    <Badge key={p} variant="secondary">{PLACEMENTS.find((x) => x.id === p)?.label || p}</Badge>
                  ))}
                  <span className="text-xs text-muted-foreground self-center">{m.items?.length || 0} punkter</span>
                </div>
              </div>
              <div className="flex gap-2">
                <Button variant="outline" size="sm" data-testid={`menu-edit-${m.id}`} onClick={() => setEditing(JSON.parse(JSON.stringify(m)))} className="rounded-sm">Rediger</Button>
                <button data-testid={`menu-delete-${m.id}`} onClick={() => del(m)} className="p-2 text-muted-foreground hover:text-destructive transition-colors">
                  <Trash className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
