import { useEffect, useState } from "react";
import { Trash } from "@phosphor-icons/react";
import { api, dkk, ORDER_STATUS_LABELS } from "@/lib/api";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { toast } from "sonner";

const STATUS_VARIANT = { paid: "default", shipped: "default", completed: "default", pending: "secondary", processing: "secondary", payment_failed: "destructive", cancelled: "destructive", refunded: "destructive" };

export default function Orders() {
  const [orders, setOrders] = useState(null);
  const [selected, setSelected] = useState(null);
  const [labelBusy, setLabelBusy] = useState(false);
  const [refundBusy, setRefundBusy] = useState(false);

  const load = () => api.get("/admin/orders").then((r) => setOrders(r.data)).catch(() => setOrders([]));

  useEffect(() => { load(); }, []);

  const setStatus = async (o, status) => {
    try {
      const r = await api.patch(`/admin/orders/${o.id}/status`, { status });
      toast.success(`Ordre ${o.order_number} opdateret`);
      if (r.data?.warning) toast.warning(r.data.warning);
      load();
      if (selected?.id === o.id) setSelected((s) => ({ ...s, status }));
    } catch {
      toast.error("Kunne ikke opdatere status");
    }
  };

  const del = async (o) => {
    if (!window.confirm(`Slet ordre ${o.order_number}?`)) return;
    await api.delete(`/admin/orders/${o.id}`);
    toast.success("Ordre slettet");
    setSelected(null);
    load();
  };

  const createLabel = async (o) => {
    setLabelBusy(true);
    try {
      const r = await api.post(`/admin/orders/${o.id}/label`);
      toast.success(r.data.already_created ? "Label findes allerede" : "GLS-label oprettet");
      setSelected((s) => (s ? { ...s, label_data: "ok", tracking_id: r.data.tracking_id } : s));
      load();
    } catch (e) {
      toast.error(e?.response?.data?.detail || "Kunne ikke oprette label");
    } finally {
      setLabelBusy(false);
    }
  };

  const printLabel = async (o) => {
    try {
      const r = await api.get(`/admin/orders/${o.id}/label`, { responseType: "blob" });
      const url = URL.createObjectURL(new Blob([r.data], { type: "application/pdf" }));
      const iframe = document.createElement("iframe");
      iframe.style.display = "none";
      iframe.src = url;
      document.body.appendChild(iframe);
      iframe.onload = () => iframe.contentWindow?.print();
    } catch {
      toast.error("Ingen label at printe");
    }
  };

  const downloadLabel = async (o) => {
    try {
      const r = await api.get(`/admin/orders/${o.id}/label`, { responseType: "blob" });
      const url = URL.createObjectURL(new Blob([r.data], { type: "application/pdf" }));
      window.open(url, "_blank");
    } catch {
      toast.error("Ingen label at downloade");
    }
  };

  const refund = async (o) => {
    if (!window.confirm(`Refunder ${dkk(o.total)} til kunden via QuickPay?`)) return;
    setRefundBusy(true);
    try {
      await api.post(`/admin/orders/${o.id}/refund`, {});
      toast.success(`Ordre ${o.order_number} er refunderet`);
      setSelected((s) => ({ ...s, status: "refunded", refunded_amount: o.total }));
      load();
    } catch (e) {
      toast.error(e?.response?.data?.detail || "Refusion fejlede");
    } finally {
      setRefundBusy(false);
    }
  };

  return (
    <div data-testid="admin-orders-page">
      <h1 className="text-2xl font-semibold mb-6">Ordrer</h1>
      <div className="bg-card border border-border">
        {orders === null ? (
          <div className="p-5 space-y-3">{[1, 2, 3].map((i) => <Skeleton key={i} className="h-12" />)}</div>
        ) : orders.length === 0 ? (
          <p className="p-12 text-sm text-muted-foreground text-center" data-testid="no-orders-text">Ingen ordrer endnu.</p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Ordre</TableHead>
                <TableHead>Kunde</TableHead>
                <TableHead>Dato</TableHead>
                <TableHead>Total</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="w-16 text-right">Slet</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {orders.map((o) => (
                <TableRow key={o.id} data-testid={`order-row-${o.order_number}`} className="cursor-pointer" onClick={() => setSelected(o)}>
                  <TableCell className="font-medium">{o.order_number}</TableCell>
                  <TableCell>{o.customer?.name}</TableCell>
                  <TableCell className="text-muted-foreground">{new Date(o.created_at).toLocaleDateString("da-DK")}</TableCell>
                  <TableCell>{dkk(o.total)}</TableCell>
                  <TableCell onClick={(e) => e.stopPropagation()}>
                    <Select value={o.status} onValueChange={(v) => setStatus(o, v)}>
                      <SelectTrigger data-testid={`order-status-${o.order_number}`} className="h-8 w-44 rounded-sm">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {Object.entries(ORDER_STATUS_LABELS).map(([k, v]) => (
                          <SelectItem key={k} value={k}>{v}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </TableCell>
                  <TableCell className="text-right" onClick={(e) => e.stopPropagation()}>
                    <button data-testid={`delete-order-${o.order_number}`} onClick={() => del(o)} className="p-2 text-muted-foreground hover:text-destructive transition-colors">
                      <Trash className="w-4 h-4" />
                    </button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </div>

      <Dialog open={!!selected} onOpenChange={() => setSelected(null)}>
        <DialogContent className="max-w-lg" data-testid="order-detail-dialog">
          {selected && (
            <>
              <DialogHeader>
                <DialogTitle className="flex items-center gap-3">
                  Ordre {selected.order_number}
                  <Badge variant={STATUS_VARIANT[selected.status] || "secondary"}>{ORDER_STATUS_LABELS[selected.status]}</Badge>
                </DialogTitle>
              </DialogHeader>
              <div className="text-sm space-y-6">
                <div>
                  <p className="text-xs tracking-[0.15em] uppercase text-muted-foreground mb-2">Kunde</p>
                  <p>{selected.customer?.name}</p>
                  <p className="text-muted-foreground">{selected.customer?.email}{selected.customer?.phone && ` · ${selected.customer.phone}`}</p>
                  <p className="text-muted-foreground">{selected.customer?.address}, {selected.customer?.postal_code} {selected.customer?.city}</p>
                </div>
                <div>
                  <p className="text-xs tracking-[0.15em] uppercase text-muted-foreground mb-2">Produkter</p>
                  <div className="divide-y divide-border border-t border-b border-border">
                    {selected.items?.map((i, idx) => (
                      <div key={idx} className="py-2 flex justify-between">
                        <span>{i.name} × {i.quantity}</span>
                        <span>{dkk(i.price * i.quantity)}</span>
                      </div>
                    ))}
                  </div>
                  <div className="mt-3 space-y-1">
                    <div className="flex justify-between text-muted-foreground"><span>Subtotal</span><span>{dkk(selected.subtotal)}</span></div>
                    <div className="flex justify-between text-muted-foreground"><span>Fragt</span><span>{selected.shipping === 0 ? "Gratis" : dkk(selected.shipping)}</span></div>
                    <div className="flex justify-between font-semibold"><span>Total</span><span>{dkk(selected.total)}</span></div>
                  </div>
                </div>
                {selected.pakkeshop && (
                  <div>
                    <p className="text-xs tracking-[0.15em] uppercase text-muted-foreground mb-2">GLS Pakkeshop</p>
                    <p>{selected.pakkeshop.name}</p>
                    <p className="text-muted-foreground">{selected.pakkeshop.street}, {selected.pakkeshop.zip_code} {selected.pakkeshop.city}</p>
                  </div>
                )}
                <div className="border-t border-border pt-4">
                  <p className="text-xs tracking-[0.15em] uppercase text-muted-foreground mb-3">Forsendelse (GLS)</p>
                  {selected.label_data ? (
                    <div className="flex items-center gap-3">
                      <button data-testid="download-label" onClick={() => downloadLabel(selected)} className="text-sm px-4 py-2 border border-border rounded-sm hover:bg-accent transition-colors">
                        Download label (PDF)
                      </button>
                      <button data-testid="print-label" onClick={() => printLabel(selected)} className="text-sm px-4 py-2 bg-primary text-primary-foreground rounded-sm hover:opacity-90 transition-opacity">
                        Print label
                      </button>
                      {selected.tracking_id && <span className="text-sm text-muted-foreground">Tracking: {selected.tracking_id}</span>}
                    </div>
                  ) : (
                    <button
                      data-testid="create-label"
                      onClick={() => createLabel(selected)}
                      disabled={labelBusy}
                      className="text-sm px-4 py-2 bg-primary text-primary-foreground rounded-sm hover:opacity-90 transition-opacity disabled:opacity-50"
                    >
                      {labelBusy ? "Opretter…" : "Opret GLS-label"}
                    </button>
                  )}
                </div>
                {["paid", "shipped", "completed"].includes(selected.status) && selected.quickpay_id && (
                  <div className="border-t border-border pt-4">
                    <p className="text-xs tracking-[0.15em] uppercase text-muted-foreground mb-3">Betaling</p>
                    <button data-testid="refund-order" onClick={() => refund(selected)} disabled={refundBusy} className="text-sm px-4 py-2 border border-destructive/40 text-destructive rounded-sm hover:bg-destructive/10 transition-colors disabled:opacity-50">
                      {refundBusy ? "Refunderer…" : `Refunder ${dkk(selected.total)} via QuickPay`}
                    </button>
                  </div>
                )}
                {selected.status === "refunded" && (
                  <div className="border-t border-border pt-4">
                    <p className="text-sm text-muted-foreground" data-testid="refunded-note">Ordren er refunderet{selected.refunded_amount ? ` (${dkk(selected.refunded_amount)})` : ""}.</p>
                  </div>
                )}
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
