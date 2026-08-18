import { useEffect, useState } from "react";
import { api, dkk } from "@/lib/api";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Skeleton } from "@/components/ui/skeleton";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { toast } from "sonner";

export default function Customers() {
  const [customers, setCustomers] = useState(null);
  const [selected, setSelected] = useState(null);

  const load = () => api.get("/admin/customers").then((r) => setCustomers(r.data)).catch(() => setCustomers([]));

  useEffect(() => {
    load();
  }, []);

  const exportGdpr = async (c) => {
    try {
      const r = await api.get(`/admin/customers/${encodeURIComponent(c.email)}/export`);
      const blob = new Blob([JSON.stringify(r.data, null, 2)], { type: "application/json" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = `gdpr-eksport-${c.email}.json`;
      a.click();
      URL.revokeObjectURL(a.href);
      toast.success("Data eksporteret som JSON");
    } catch {
      toast.error("Eksport fejlede");
    }
  };

  const gdprDelete = async (c) => {
    if (!window.confirm(`Slet ALLE persondata for ${c.email}?\n\nKonto, beskeder, nyhedsbrev og kursustilmeldinger slettes. Ordrer anonymiseres (bogføringsloven kræver opbevaring af selve handlen). Handlingen kan ikke fortrydes.`)) return;
    try {
      await api.post(`/admin/customers/${encodeURIComponent(c.email)}/gdpr-delete`);
      toast.success("Alle persondata er slettet/anonymiseret");
      setSelected(null);
      load();
    } catch {
      toast.error("Sletning fejlede");
    }
  };

  return (
    <div data-testid="admin-customers-page">
      <h1 className="text-2xl font-semibold mb-6">Kunder</h1>
      <div className="bg-card border border-border">
        {customers === null ? (
          <div className="p-5 space-y-3">{[1, 2, 3].map((i) => <Skeleton key={i} className="h-12" />)}</div>
        ) : customers.length === 0 ? (
          <p className="p-12 text-sm text-muted-foreground text-center" data-testid="no-customers-text">Ingen kunder endnu. Kunder oprettes automatisk ved checkout eller WooCommerce-import.</p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Navn</TableHead>
                <TableHead>E-mail</TableHead>
                <TableHead>Telefon</TableHead>
                <TableHead>Ordrer</TableHead>
                <TableHead>Total købt</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {customers.map((c) => (
                <TableRow key={c.id} data-testid={`customer-row-${c.id}`} className="cursor-pointer" onClick={() => setSelected(c)}>
                  <TableCell className="font-medium">{c.name}</TableCell>
                  <TableCell>{c.email}</TableCell>
                  <TableCell className="text-muted-foreground">{c.phone || "—"}</TableCell>
                  <TableCell>{c.orders_count ?? 0}</TableCell>
                  <TableCell>{dkk(c.total_spent || 0)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </div>

      <Dialog open={!!selected} onOpenChange={() => setSelected(null)}>
        <DialogContent data-testid="customer-detail-dialog">
          {selected && (
            <>
              <DialogHeader><DialogTitle>{selected.name}</DialogTitle></DialogHeader>
              <div className="text-sm space-y-3">
                <div>
                  <p className="text-xs tracking-[0.15em] uppercase text-muted-foreground mb-1">Kontakt</p>
                  <p>{selected.email}</p>
                  {selected.phone && <p className="text-muted-foreground">{selected.phone}</p>}
                </div>
                {(selected.address || selected.city) && (
                  <div>
                    <p className="text-xs tracking-[0.15em] uppercase text-muted-foreground mb-1">Adresse</p>
                    <p>{selected.address}{selected.address && ", "}{selected.postal_code} {selected.city}</p>
                  </div>
                )}
                <div className="flex gap-8 pt-2 border-t border-border">
                  <div>
                    <p className="text-xs text-muted-foreground">Ordrer</p>
                    <p className="font-semibold">{selected.orders_count ?? 0}</p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Total købt</p>
                    <p className="font-semibold">{dkk(selected.total_spent || 0)}</p>
                  </div>
                </div>
                <div className="border-t border-border pt-4 space-y-2">
                  <p className="text-xs tracking-[0.15em] uppercase text-muted-foreground">GDPR — kundens data</p>
                  <div className="flex gap-2 flex-wrap">
                    <button data-testid="gdpr-export" onClick={() => exportGdpr(selected)} className="text-sm px-4 py-2 border border-border rounded-sm hover:bg-accent transition-colors">
                      Eksportér data (JSON)
                    </button>
                    <button data-testid="gdpr-delete" onClick={() => gdprDelete(selected)} className="text-sm px-4 py-2 border border-destructive/40 text-destructive rounded-sm hover:bg-destructive/10 transition-colors">
                      Slet alle data
                    </button>
                  </div>
                  <p className="text-xs text-muted-foreground">Eksport opfylder indsigtsretten. Sletning fjerner konto, beskeder, nyhedsbrev og kurser — ordrer anonymiseres (bogføringsloven).</p>
                </div>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
