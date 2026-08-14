import { useEffect, useState } from "react";
import { PencilSimple } from "@phosphor-icons/react";
import { api, formatApiError } from "@/lib/api";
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

const PLACEHOLDERS = "{navn}, {email}, {ordrenummer}, {subtotal}, {rabat}, {fragt}, {total}, {sporingsnummer}, {pakkeshop}, {shop_navn}, {produkter}, {produkter_html}";

export default function Emails() {
  const [templates, setTemplates] = useState(null);
  const [editing, setEditing] = useState(null);

  const load = () => api.get("/admin/mail-templates").then((r) => setTemplates(r.data)).catch(() => setTemplates([]));

  useEffect(() => { load(); }, []);

  const save = async (e) => {
    e.preventDefault();
    try {
      await api.put(`/admin/mail-templates/${editing.key}`, {
        subject: editing.subject,
        body: editing.body,
        active: editing.active,
      });
      toast.success("Skabelon gemt");
      setEditing(null);
      load();
    } catch (err) {
      toast.error(formatApiError(err));
    }
  };

  const toggle = async (t) => {
    try {
      await api.put(`/admin/mail-templates/${t.key}`, { subject: t.subject, body: t.body, active: !t.active });
      load();
    } catch (err) {
      toast.error(formatApiError(err));
    }
  };

  return (
    <div data-testid="admin-emails-page">
      <h1 className="text-2xl font-semibold mb-2">E-mailskabeloner</h1>
      <p className="text-sm text-muted-foreground mb-6">
        Disse mails sendes automatisk til kunden, når en ordre skifter status. Kræver at SMTP er sat op under Indstillinger → Integrationer.
      </p>

      <div className="bg-card border border-border">
        {templates === null ? (
          <div className="p-5 space-y-3">{[1, 2, 3].map((i) => <Skeleton key={i} className="h-12" />)}</div>
        ) : templates.length === 0 ? (
          <p className="p-12 text-sm text-muted-foreground text-center" data-testid="no-templates-text">Ingen skabeloner fundet.</p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Skabelon</TableHead>
                <TableHead>Emne</TableHead>
                <TableHead>Aktiv</TableHead>
                <TableHead className="w-20 text-right">Rediger</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {templates.map((t) => (
                <TableRow key={t.key} data-testid={`template-row-${t.key}`}>
                  <TableCell className="font-medium">{t.name}</TableCell>
                  <TableCell className="text-muted-foreground text-sm">{t.subject}</TableCell>
                  <TableCell>
                    <Switch data-testid={`template-active-${t.key}`} checked={t.active} onCheckedChange={() => toggle(t)} />
                  </TableCell>
                  <TableCell className="text-right">
                    <button data-testid={`edit-template-${t.key}`} onClick={() => setEditing({ ...t })} className="p-2 text-muted-foreground hover:text-foreground transition-colors">
                      <PencilSimple className="w-4 h-4" />
                    </button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </div>

      <Dialog open={!!editing} onOpenChange={() => setEditing(null)}>
        <DialogContent className="max-w-2xl" data-testid="template-editor-dialog">
          {editing && (
            <>
              <DialogHeader>
                <DialogTitle className="flex items-center gap-3">
                  {editing.name}
                  <Badge variant={editing.active ? "default" : "secondary"}>{editing.active ? "Aktiv" : "Inaktiv"}</Badge>
                </DialogTitle>
              </DialogHeader>
              <form onSubmit={save} className="space-y-4">
                <div>
                  <Label>Emne</Label>
                  <Input data-testid="template-subject-input" required value={editing.subject} onChange={(e) => setEditing((f) => ({ ...f, subject: e.target.value }))} className="mt-1.5 rounded-sm" />
                </div>
                <div>
                  <Label>Indhold (HTML tilladt)</Label>
                  <Textarea data-testid="template-body-input" rows={14} required value={editing.body} onChange={(e) => setEditing((f) => ({ ...f, body: e.target.value }))} className="mt-1.5 rounded-sm font-mono text-xs" />
                </div>
                <div className="bg-muted p-3 text-xs text-muted-foreground rounded-sm" data-testid="template-placeholders">
                  <strong>Tilgængelige placeholders:</strong><br />{PLACEHOLDERS}
                </div>
                <div className="flex items-center justify-between">
                  <Label>Aktiv (send mails ved denne status)</Label>
                  <Switch data-testid="template-active-switch" checked={editing.active} onCheckedChange={(v) => setEditing((f) => ({ ...f, active: v }))} />
                </div>
                <Button type="submit" data-testid="template-save" className="w-full rounded-sm">Gem skabelon</Button>
              </form>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
