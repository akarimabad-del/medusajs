import { useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, ArrowUp, ArrowDown, Trash, Plus, Upload, X, Eye } from "@phosphor-icons/react";
import { api, mediaUrl, formatApiError } from "@/lib/api";
import { BLOCK_TYPES } from "@/pages/admin/blockDefs";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { toast } from "sonner";

const uid = () => Math.random().toString(36).slice(2, 10);

function ImageField({ value, onChange, testid }) {
  const fileRef = useRef(null);
  const [busy, setBusy] = useState(false);
  const upload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setBusy(true);
    try {
      const data = new FormData();
      data.append("file", file);
      const r = await api.post("/admin/upload", data);
      onChange(r.data.url);
      toast.success("Billede uploadet");
    } catch (err) {
      toast.error(formatApiError(err));
    } finally {
      setBusy(false);
      e.target.value = "";
    }
  };
  return (
    <div className="flex items-center gap-3 mt-1.5">
      {value ? (
        <img src={mediaUrl(value)} alt="" className="w-16 h-16 object-cover bg-muted" />
      ) : (
        <div className="w-16 h-16 bg-muted border border-dashed border-border" />
      )}
      <div className="flex-1 space-y-2">
        <Input data-testid={`${testid}-url`} placeholder="Billede-URL" value={value || ""} onChange={(e) => onChange(e.target.value)} className="rounded-sm h-9 text-sm" />
        <div className="flex gap-2">
          <Button type="button" variant="outline" size="sm" data-testid={`${testid}-upload`} disabled={busy} onClick={() => fileRef.current?.click()} className="rounded-sm">
            <Upload className="w-3.5 h-3.5 mr-1" /> {busy ? "…" : "Upload"}
          </Button>
          {value && <Button type="button" variant="ghost" size="sm" onClick={() => onChange("")}>Fjern</Button>}
        </div>
      </div>
      <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={upload} />
    </div>
  );
}

function Field({ def, value, onChange, categories, testid }) {
  if (def.type === "textarea") {
    return <Textarea data-testid={testid} rows={5} value={value || ""} onChange={(e) => onChange(e.target.value)} className="mt-1.5 rounded-sm" />;
  }
  if (def.type === "number") {
    return <Input data-testid={testid} type="number" value={value ?? ""} onChange={(e) => onChange(e.target.value)} className="mt-1.5 rounded-sm max-w-[160px]" />;
  }
  if (def.type === "toggle") {
    return <div className="mt-1.5"><Switch data-testid={testid} checked={!!value} onCheckedChange={onChange} /></div>;
  }
  if (def.type === "select") {
    return (
      <Select value={String(value ?? "")} onValueChange={onChange}>
        <SelectTrigger data-testid={testid} className="mt-1.5 rounded-sm max-w-[240px]"><SelectValue /></SelectTrigger>
        <SelectContent>
          {def.options.map((o) => <SelectItem key={o.id} value={o.id}>{o.name}</SelectItem>)}
        </SelectContent>
      </Select>
    );
  }
  if (def.type === "category") {
    return (
      <Select value={value || "all"} onValueChange={onChange}>
        <SelectTrigger data-testid={testid} className="mt-1.5 rounded-sm max-w-[240px]"><SelectValue /></SelectTrigger>
        <SelectContent>
          <SelectItem value="all">Alle produkter</SelectItem>
          {categories.map((c) => <SelectItem key={c.id} value={c.slug}>{c.name}</SelectItem>)}
        </SelectContent>
      </Select>
    );
  }
  if (def.type === "image") {
    return <ImageField value={value} onChange={onChange} testid={testid} />;
  }
  if (def.type === "images") {
    const images = value || [];
    return (
      <div className="mt-1.5 space-y-3">
        <div className="flex flex-wrap gap-3">
          {images.map((src, i) => (
            <div key={i} className="relative w-20 h-20 bg-muted group">
              <img src={mediaUrl(src)} alt="" className="w-full h-full object-cover" />
              <button type="button" onClick={() => onChange(images.filter((_, j) => j !== i))} className="absolute -top-2 -right-2 bg-destructive text-destructive-foreground rounded-full p-1 opacity-0 group-hover:opacity-100 transition-opacity">
                <X className="w-3 h-3" />
              </button>
            </div>
          ))}
        </div>
        <ImageField value="" onChange={(url) => url && onChange([...images, url])} testid={`${testid}-add`} />
      </div>
    );
  }
  if (def.type === "list") {
    const items = value || [];
    return (
      <div className="mt-1.5 space-y-3">
        {items.map((item, i) => (
          <div key={i} className="border border-border p-3 space-y-2 relative">
            <button type="button" onClick={() => onChange(items.filter((_, j) => j !== i))} className="absolute top-2 right-2 p-1 text-muted-foreground hover:text-destructive transition-colors">
              <Trash className="w-3.5 h-3.5" />
            </button>
            {def.itemFields.map((f) => (
              <div key={f.key}>
                <Label className="text-xs">{f.label}</Label>
                {f.textarea ? (
                  <Textarea rows={2} value={item[f.key] || ""} onChange={(e) => onChange(items.map((x, j) => (j === i ? { ...x, [f.key]: e.target.value } : x)))} className="mt-1 rounded-sm text-sm" />
                ) : (
                  <Input value={item[f.key] || ""} onChange={(e) => onChange(items.map((x, j) => (j === i ? { ...x, [f.key]: e.target.value } : x)))} className="mt-1 rounded-sm h-9 text-sm" />
                )}
              </div>
            ))}
          </div>
        ))}
        <Button type="button" variant="outline" size="sm" onClick={() => onChange([...items, { ...def.itemDefaults }])} className="rounded-sm">
          <Plus className="w-3.5 h-3.5 mr-1" /> Tilføj
        </Button>
      </div>
    );
  }
  return <Input data-testid={testid} value={value || ""} onChange={(e) => onChange(e.target.value)} className="mt-1.5 rounded-sm" />;
}

export default function BlockEditor() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [page, setPage] = useState(null);
  const [categories, setCategories] = useState([]);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    api.get(`/admin/pages/${id}`).then((r) => setPage({ ...r.data, blocks: r.data.blocks || [] })).catch((e) => toast.error(formatApiError(e)));
    api.get("/categories").then((r) => setCategories(r.data)).catch(() => {});
  }, [id]);

  if (!page) return <p className="text-sm text-muted-foreground p-6">Indlæser…</p>;

  const setBlocks = (blocks) => setPage((p) => ({ ...p, blocks }));
  const updateBlock = (i, patch) => setBlocks(page.blocks.map((b, j) => (j === i ? { ...b, data: { ...b.data, ...patch } } : b)));
  const move = (i, dir) => {
    const j = i + dir;
    if (j < 0 || j >= page.blocks.length) return;
    const next = [...page.blocks];
    [next[i], next[j]] = [next[j], next[i]];
    setBlocks(next);
  };
  const addBlock = (type) => {
    setBlocks([...page.blocks, { id: uid(), type, data: { ...BLOCK_TYPES[type].defaults } }]);
    setPickerOpen(false);
  };

  const save = async () => {
    setSaving(true);
    try {
      await api.put(`/admin/pages/${id}`, {
        title: page.title,
        slug: page.slug,
        html: "",
        css: "",
        blocks: page.blocks,
        published: page.published,
        in_menu: page.in_menu,
      });
      toast.success("Siden er gemt");
    } catch (e) {
      toast.error(formatApiError(e));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-3xl" data-testid="block-editor">
      <div className="flex items-center justify-between mb-6">
        <button onClick={() => navigate("/admin/sider")} data-testid="editor-back" className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground transition-colors">
          <ArrowLeft className="w-4 h-4" /> Tilbage til sider
        </button>
        <div className="flex items-center gap-2">
          {page.published && page.slug !== "forside" && (
            <a href={`/side/${page.slug}`} target="_blank" rel="noreferrer" data-testid="editor-preview" className="flex items-center gap-1.5 text-sm px-4 py-2 border border-border rounded-sm hover:bg-accent transition-colors">
              <Eye className="w-4 h-4" /> Vis side
            </a>
          )}
          <Button onClick={save} disabled={saving} data-testid="editor-save" className="rounded-sm">{saving ? "Gemmer…" : "Gem"}</Button>
        </div>
      </div>

      <h1 className="text-2xl font-semibold mb-6">Rediger: {page.title}</h1>

      <div className="bg-card border border-border p-6 mb-6 grid sm:grid-cols-2 gap-5">
        <div>
          <Label>Titel</Label>
          <Input data-testid="editor-title" value={page.title} onChange={(e) => setPage((p) => ({ ...p, title: e.target.value }))} className="mt-1.5 rounded-sm" />
        </div>
        <div>
          <Label>Slug (URL)</Label>
          <Input data-testid="editor-slug" value={page.slug} disabled={page.slug === "forside"} onChange={(e) => setPage((p) => ({ ...p, slug: e.target.value }))} className="mt-1.5 rounded-sm" />
        </div>
        <div className="flex items-center justify-between">
          <Label>Udgivet</Label>
          <Switch data-testid="editor-published" checked={page.published} onCheckedChange={(v) => setPage((p) => ({ ...p, published: v }))} />
        </div>
        <div className="flex items-center justify-between">
          <Label>Vis i menu</Label>
          <Switch data-testid="editor-in-menu" checked={page.in_menu} onCheckedChange={(v) => setPage((p) => ({ ...p, in_menu: v }))} />
        </div>
      </div>

      <div className="space-y-4">
        {page.blocks.length === 0 && (
          <div className="border border-dashed border-border p-10 text-center text-sm text-muted-foreground" data-testid="no-blocks-text">
            Siden er tom. Tilføj din første blok herunder.
          </div>
        )}
        {page.blocks.map((block, i) => (
          <div key={block.id || i} className="bg-card border border-border" data-testid={`block-edit-${i}`}>
            <div className="flex items-center justify-between px-4 py-3 border-b border-border bg-muted/50">
              <span className="text-sm font-medium">{BLOCK_TYPES[block.type]?.label || block.type}</span>
              <div className="flex gap-1">
                <button data-testid={`block-up-${i}`} onClick={() => move(i, -1)} disabled={i === 0} className="p-1.5 text-muted-foreground hover:text-foreground disabled:opacity-30 transition-colors"><ArrowUp className="w-4 h-4" /></button>
                <button data-testid={`block-down-${i}`} onClick={() => move(i, 1)} disabled={i === page.blocks.length - 1} className="p-1.5 text-muted-foreground hover:text-foreground disabled:opacity-30 transition-colors"><ArrowDown className="w-4 h-4" /></button>
                <button data-testid={`block-delete-${i}`} onClick={() => setBlocks(page.blocks.filter((_, j) => j !== i))} className="p-1.5 text-muted-foreground hover:text-destructive transition-colors"><Trash className="w-4 h-4" /></button>
              </div>
            </div>
            <div className="p-4 space-y-4">
              {(BLOCK_TYPES[block.type]?.fields || []).map((f) => (
                <div key={f.key}>
                  <Label className="text-xs text-muted-foreground">{f.label}</Label>
                  <Field def={f} value={block.data?.[f.key]} categories={categories} testid={`block-${i}-${f.key}`} onChange={(v) => updateBlock(i, { [f.key]: v })} />
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>

      <Button variant="outline" data-testid="add-block-button" onClick={() => setPickerOpen(true)} className="rounded-sm mt-4 w-full">
        <Plus className="w-4 h-4 mr-2" /> Tilføj blok
      </Button>

      <Dialog open={pickerOpen} onOpenChange={setPickerOpen}>
        <DialogContent className="max-w-2xl" data-testid="block-picker">
          <DialogHeader><DialogTitle>Vælg bloktype</DialogTitle></DialogHeader>
          <DialogDescription>Vælg den type indhold, du vil tilføje til siden.</DialogDescription>
          <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
            {Object.entries(BLOCK_TYPES).map(([type, def]) => (
              <button key={type} data-testid={`pick-${type}`} onClick={() => addBlock(type)} className="border border-border p-4 text-left text-sm font-medium hover:border-foreground hover:bg-accent/50 transition-colors">
                {def.label}
              </button>
            ))}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
