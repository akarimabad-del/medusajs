import { useEffect, useState } from "react";
import { Plus, PencilSimple, Trash } from "@phosphor-icons/react";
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

const EMPTY = { code: "", type: "percent", value: "", min_order: "", usage_limit: "", active: true };

export default function Discounts() {
  const [codes, setCodes] = useState(null);
  const [editing, setEditing] = useState(null);

  const load = () => api.get("/admin/discounts").then((r) => setCodes(r.data)).catch(() => setCodes([]));

  useEffect(() => { load(); }, []);

  const save = async (e) => {
    e.preventDefault();
    const payload = {
      code: editing.code,
      type: editing.type,
      value: parseFloat(editing.value) || 0,
      min_order: parseFloat(editing.min_order) || 0,
      usage_limit: editing.usage_limit === "" ? null : parseInt(editing.usage_limit),
      active: !!editing.active,
    };
    try {
      if (editing.id) {
        await api.put(`/admin/discounts/${editing.id}`, payload);
        toast.success("Rabatkode opdateret");
      } else {
        await api.post("/admin/discounts", payload);
        toast.success("Rabatkode oprettet");
      }
      setEditing(null);
      load();
    } catch (err) {
      toast.error(formatApiError(err));
    }
  };

  const del = async (d) => {
    if (!window.confirm(`Slet rabatkoden "${d.code}"?`)) return;
    await api.delete(`/admin/discounts/${d.id}`);
    toast.success("Rabatkode slettet");
    load();
  };

  return (
    <div data-testid="admin-discounts-page">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-semibold">Rabatkoder</h1>
        <Button data-testid="new-discount-button" onClick={() => setEditing({ ...EMPTY })} className="rounded-sm">
          <Plus className="w-4 h-4 mr-2" /> Ny rabatkode
        </Button>
      </div>

      <div className="bg-card border border-border">
        {codes === null ? (
          <div className="p-5 space-y-3">{[1, 2].map((i) => <Skeleton key={i} className="h-12" />)}</div>
        ) : codes.length === 0 ? (
          <p className="p-12 text-sm text-muted-foreground text-center" data-testid="no-discounts-text">Ingen rabatkoder endnu.</p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Kode</TableHead>
                <TableHead>Rabat</TableHead>
                <TableHead>Min. køb</TableHead>
                <TableHead>Brugt</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="w-24 text-right">Handlinger</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {codes.map((d) => (
                <TableRow key={d.id} data-testid={`discount-row-${d.code}`}>
                  <TableCell className="font-mono font-semibold">{d.code}</TableCell>
                  <TableCell>{d.type === "percent" ? `${d.value}%` : dkk(d.value)}</TableCell>
                  <TableCell>{d.min_order ? dkk(d.min_order) : "—"}</TableCell>
                  <TableCell>{d.used_count || 0}{d.usage_limit ? ` / ${d.usage_limit}` : ""}</TableCell>
                  <TableCell><Badge variant={d.active ? "default" : "secondary"}>{d.active ? "Aktiv" : "Inaktiv"}</Badge></TableCell>
                  <TableCell className="text-right">
                    <div className="flex justify-end gap-1">
                      <button data-testid={`edit-discount-${d.code}`} onClick={() => setEditing({ ...d, usage_limit: d.usage_limit ?? "", value: d.value, min_order: d.min_order })} className="p-2 text-muted-foreground hover:text-foreground transition-colors">
                        <PencilSimple className="w-4 h-4" />
                      </button>
                      <button data-testid={`delete-discount-${d.code}`} onClick={() => del(d)} className="p-2 text-muted-foreground hover:text-destructive transition-colors">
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
        <DialogContent data-testid="discount-dialog">
          {editing && (
            <>
              <DialogHeader><DialogTitle>{editing.id ? "Rediger rabatkode" : "Ny rabatkode"}</DialogTitle></DialogHeader>
              <form onSubmit={save} className="space-y-4">
                <div>
                  <Label>Kode</Label>
                  <Input data-testid="discount-code-input" required value={editing.code} onChange={(e) => setEditing((f) => ({ ...f, code: e.target.value.toUpperCase() }))} placeholder="FX SOMMER20" className="mt-1.5 rounded-sm font-mono" />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label>Type</Label>
                    <Select value={editing.type} onValueChange={(v) => setEditing((f) => ({ ...f, type: v }))}>
                      <SelectTrigger data-testid="discount-type-select" className="mt-1.5 rounded-sm"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="percent">Procent (%)</SelectItem>
                        <SelectItem value="fixed">Fast beløb (kr.)</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label>Værdi</Label>
                    <Input type="number" step="0.01" min="0" data-testid="discount-value-input" required value={editing.value} onChange={(e) => setEditing((f) => ({ ...f, value: e.target.value }))} className="mt-1.5 rounded-sm" />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label>Min. køb (kr., valgfri)</Label>
                    <Input type="number" step="0.01" min="0" data-testid="discount-min-order-input" value={editing.min_order} onChange={(e) => setEditing((f) => ({ ...f, min_order: e.target.value }))} className="mt-1.5 rounded-sm" />
                  </div>
                  <div>
                    <Label>Maks. antal anvendelser (valgfri)</Label>
                    <Input type="number" min="1" data-testid="discount-usage-limit-input" value={editing.usage_limit} onChange={(e) => setEditing((f) => ({ ...f, usage_limit: e.target.value }))} className="mt-1.5 rounded-sm" />
                  </div>
                </div>
                <div className="flex items-center justify-between">
                  <Label>Aktiv</Label>
                  <Switch data-testid="discount-active-switch" checked={editing.active} onCheckedChange={(v) => setEditing((f) => ({ ...f, active: v }))} />
                </div>
                <Button type="submit" data-testid="discount-save" className="w-full rounded-sm">Gem rabatkode</Button>
              </form>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
