import { useEffect, useState } from "react";
import { api, dkk } from "@/lib/api";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Skeleton } from "@/components/ui/skeleton";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";

export default function Customers() {
  const [customers, setCustomers] = useState(null);
  const [selected, setSelected] = useState(null);

  useEffect(() => {
    api.get("/admin/customers").then((r) => setCustomers(r.data)).catch(() => setCustomers([]));
  }, []);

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
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
