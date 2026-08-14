import { useEffect, useState } from "react";
import { Plus, PencilSimple, Trash } from "@phosphor-icons/react";
import { api, formatApiError } from "@/lib/api";
import { useAuth } from "@/store/AuthContext";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { toast } from "sonner";

const EMPTY = { name: "", email: "", password: "" };

export default function Users() {
  const { user: me } = useAuth();
  const [users, setUsers] = useState(null);
  const [editing, setEditing] = useState(null);

  const load = () => api.get("/admin/users").then((r) => setUsers(r.data)).catch(() => setUsers([]));

  useEffect(() => { load(); }, []);

  const save = async (e) => {
    e.preventDefault();
    try {
      if (editing.id) {
        await api.put(`/admin/users/${editing.id}`, {
          name: editing.name,
          email: editing.email,
          password: editing.password || undefined,
        });
        toast.success("Bruger opdateret");
      } else {
        await api.post("/admin/users", editing);
        toast.success("Bruger oprettet");
      }
      setEditing(null);
      load();
    } catch (err) {
      toast.error(formatApiError(err));
    }
  };

  const del = async (u) => {
    if (!window.confirm(`Slet brugeren "${u.name}" (${u.email})?`)) return;
    try {
      await api.delete(`/admin/users/${u.id}`);
      toast.success("Bruger slettet");
      load();
    } catch (err) {
      toast.error(formatApiError(err));
    }
  };

  return (
    <div data-testid="admin-users-page">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-semibold">Brugerkartotek</h1>
        <Button data-testid="new-user-button" onClick={() => setEditing({ ...EMPTY })} className="rounded-sm">
          <Plus className="w-4 h-4 mr-2" /> Ny bruger
        </Button>
      </div>
      <p className="text-sm text-muted-foreground mb-6">Brugere her har adgang til adminpanelet.</p>

      <div className="bg-card border border-border">
        {users === null ? (
          <div className="p-5 space-y-3">{[1].map((i) => <Skeleton key={i} className="h-12" />)}</div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Navn</TableHead>
                <TableHead>E-mail</TableHead>
                <TableHead>Oprettet</TableHead>
                <TableHead className="w-24 text-right">Handlinger</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {users.map((u) => (
                <TableRow key={u.id} data-testid={`user-row-${u.id}`}>
                  <TableCell className="font-medium">
                    {u.name} {u.id === me?.id && <span className="text-xs text-muted-foreground">(dig)</span>}
                  </TableCell>
                  <TableCell>{u.email}</TableCell>
                  <TableCell className="text-muted-foreground">{u.created_at ? new Date(u.created_at).toLocaleDateString("da-DK") : "—"}</TableCell>
                  <TableCell className="text-right">
                    <div className="flex justify-end gap-1">
                      <button data-testid={`edit-user-${u.id}`} onClick={() => setEditing({ ...u, password: "" })} className="p-2 text-muted-foreground hover:text-foreground transition-colors">
                        <PencilSimple className="w-4 h-4" />
                      </button>
                      {u.id !== me?.id && (
                        <button data-testid={`delete-user-${u.id}`} onClick={() => del(u)} className="p-2 text-muted-foreground hover:text-destructive transition-colors">
                          <Trash className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </div>

      <Dialog open={!!editing} onOpenChange={() => setEditing(null)}>
        <DialogContent data-testid="user-dialog">
          {editing && (
            <>
              <DialogHeader><DialogTitle>{editing.id ? "Rediger bruger" : "Ny bruger"}</DialogTitle></DialogHeader>
              <form onSubmit={save} className="space-y-4">
                <div>
                  <Label>Navn</Label>
                  <Input data-testid="user-name-input" required value={editing.name} onChange={(e) => setEditing((f) => ({ ...f, name: e.target.value }))} className="mt-1.5 rounded-sm" />
                </div>
                <div>
                  <Label>E-mail</Label>
                  <Input type="email" data-testid="user-email-input" required value={editing.email} onChange={(e) => setEditing((f) => ({ ...f, email: e.target.value }))} className="mt-1.5 rounded-sm" />
                </div>
                <div>
                  <Label>{editing.id ? "Ny adgangskode (lad tom for uændret)" : "Adgangskode (min. 8 tegn)"}</Label>
                  <Input type="password" data-testid="user-password-input" required={!editing.id} value={editing.password} onChange={(e) => setEditing((f) => ({ ...f, password: e.target.value }))} className="mt-1.5 rounded-sm" />
                </div>
                <Button type="submit" data-testid="user-save" className="w-full rounded-sm">Gem bruger</Button>
              </form>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
