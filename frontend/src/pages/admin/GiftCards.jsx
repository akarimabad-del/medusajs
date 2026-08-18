import { useEffect, useState } from "react";
import { Plus, Trash } from "@phosphor-icons/react";
import { api, dkk, formatApiError } from "@/lib/api";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { toast } from "sonner";

const EMPTY = { amount: "", recipient_name: "", recipient_email: "", message: "" };

export default function GiftCards() {
  const [cards, setCards] = useState(null);
  const [editing, setEditing] = useState(null);
  const [amounts, setAmounts] = useState("");

  const load = () => {
    api.get("/admin/giftcards").then((r) => setCards(r.data)).catch(() => setCards([]));
    api.get("/admin/settings").then((r) => setAmounts((r.data.giftcard_amounts || []).join(", "))).catch(() => {});
  };

  useEffect(() => {
    load();
  }, []);

  const saveAmounts = async () => {
    try {
      const settings = (await api.get("/admin/settings")).data;
      settings.giftcard_amounts = amounts.split(",").map((s) => parseFloat(s.trim())).filter((n) => !isNaN(n) && n > 0);
      await api.put("/admin/settings", settings);
      toast.success("Beløb gemt");
    } catch (err) {
      toast.error(formatApiError(err));
    }
  };

  const save = async (e) => {
    e.preventDefault();
    try {
      await api.post("/admin/giftcards", { ...editing, amount: parseFloat(editing.amount) || 0 });
      toast.success("Gavekort oprettet" + (editing.recipient_email ? " og sendt på e-mail" : ""));
      setEditing(null);
      load();
    } catch (err) {
      toast.error(formatApiError(err));
    }
  };

  const toggle = async (gc) => {
    await api.patch(`/admin/giftcards/${gc.id}`, { active: !gc.active });
    load();
  };

  return (
    <div data-testid="admin-giftcards-page">
      <div className="flex items-center justify-between mb-6 flex-wrap gap-4">
        <div>
          <h1 className="text-2xl font-semibold">Gavekort</h1>
          <p className="text-sm text-muted-foreground mt-1">Gavekort købes på /gavekort — koden sendes på e-mail ved gennemført betaling og kan bruges over flere køb.</p>
        </div>
        <Button data-testid="new-giftcard-button" onClick={() => setEditing({ ...EMPTY })} className="rounded-sm">
          <Plus className="w-4 h-4 mr-2" /> Opret gavekort manuelt
        </Button>
      </div>

      <div className="bg-card border border-border p-4 mb-6 flex items-end gap-3 flex-wrap" data-testid="giftcard-amounts-box">
        <div className="flex-1 min-w-[220px]">
          <Label htmlFor="gcamounts">Beløb kunder kan vælge (kommasepareret, DKK)</Label>
          <Input id="gcamounts" data-testid="giftcard-amounts" value={amounts} onChange={(e) => setAmounts(e.target.value)} placeholder="100, 250, 500" className="mt-1.5 rounded-sm" />
        </div>
        <Button data-testid="giftcard-amounts-save" onClick={saveAmounts} variant="outline" className="rounded-sm">Gem beløb</Button>
      </div>

      <div className="bg-card border border-border">
        {cards === null ? (
          <div className="p-5 space-y-3">{[1, 2].map((i) => <Skeleton key={i} className="h-12" />)}</div>
        ) : cards.length === 0 ? (
          <p className="p-12 text-sm text-muted-foreground text-center" data-testid="no-giftcards">Ingen gavekort endnu.</p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Kode</TableHead>
                <TableHead>Værdi / saldo</TableHead>
                <TableHead>Modtager</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="w-24 text-right">Aktiv</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {cards.map((gc) => (
                <TableRow key={gc.id} data-testid={`giftcard-row-${gc.id}`}>
                  <TableCell className="font-mono text-sm">{gc.code}</TableCell>
                  <TableCell className="text-sm">{dkk(gc.initial_amount)} / <span className={gc.balance < gc.initial_amount ? "text-primary font-medium" : ""}>{dkk(gc.balance)}</span></TableCell>
                  <TableCell className="text-sm text-muted-foreground">{gc.recipient_name || gc.recipient_email || gc.buyer_email || "—"}</TableCell>
                  <TableCell><Badge variant={gc.active && gc.balance > 0 ? "default" : "secondary"}>{!gc.active ? "Deaktiveret" : gc.balance <= 0 ? "Opbrugt" : "Aktiv"}</Badge></TableCell>
                  <TableCell className="text-right"><Switch data-testid={`giftcard-toggle-${gc.id}`} checked={!!gc.active} onCheckedChange={() => toggle(gc)} /></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </div>

      <Dialog open={!!editing} onOpenChange={() => setEditing(null)}>
        <DialogContent data-testid="giftcard-dialog">
          {editing && (
            <>
              <DialogHeader><DialogTitle>Opret gavekort</DialogTitle></DialogHeader>
              <p className="text-xs text-muted-foreground -mt-2">Til fx konkurrencer eller personlige gaver — kræver ingen betaling. Hvis modtagerens e-mail udfyldes, sendes gavekortet med det samme (kræver SMTP).</p>
              <form onSubmit={save} className="space-y-4">
                <div>
                  <Label>Beløb (DKK)</Label>
                  <Input type="number" step="0.01" min="1" data-testid="giftcard-amount-input" required value={editing.amount} onChange={(e) => setEditing((f) => ({ ...f, amount: e.target.value }))} className="mt-1.5 rounded-sm" />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label>Modtagers navn (valgfri)</Label>
                    <Input data-testid="giftcard-recipient-name" value={editing.recipient_name} onChange={(e) => setEditing((f) => ({ ...f, recipient_name: e.target.value }))} className="mt-1.5 rounded-sm" />
                  </div>
                  <div>
                    <Label>Modtagers e-mail (valgfri)</Label>
                    <Input type="email" data-testid="giftcard-recipient-email" value={editing.recipient_email} onChange={(e) => setEditing((f) => ({ ...f, recipient_email: e.target.value }))} className="mt-1.5 rounded-sm" />
                  </div>
                </div>
                <div>
                  <Label>Hilsen (valgfri)</Label>
                  <Textarea data-testid="giftcard-message" rows={2} value={editing.message} onChange={(e) => setEditing((f) => ({ ...f, message: e.target.value }))} className="mt-1.5 rounded-sm" />
                </div>
                <Button type="submit" data-testid="giftcard-save" className="w-full rounded-sm">Opret gavekort</Button>
              </form>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
