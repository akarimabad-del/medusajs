import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, Printer, Truck } from "@phosphor-icons/react";
import { api, dkk, formatApiError } from "@/lib/api";
import { useCustomerAuth } from "@/store/CustomerAuthContext";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";

const STATUS_DA = {
  pending: "Afventer betaling",
  paid: "Betalt",
  processing: "Under behandling",
  shipped: "Afsendt",
  completed: "Gennemført",
  cancelled: "Annulleret",
  refunded: "Refunderet",
  payment_failed: "Betaling fejlet",
};

const CANCELLABLE = ["pending", "paid", "processing"];

export default function OrderDetailPage() {
  const { id } = useParams();
  const { customer, loading, authHeaders } = useCustomerAuth();
  const navigate = useNavigate();
  const [order, setOrder] = useState(null);
  const [cancelling, setCancelling] = useState(false);

  useEffect(() => {
    if (loading) return;
    if (!customer) {
      navigate("/min-konto");
      return;
    }
    api.get(`/shop/my/orders/${id}`, { headers: authHeaders() }).then((r) => setOrder(r.data)).catch(() => setOrder(false));
  }, [customer, loading, id]);

  const cancel = async () => {
    if (!window.confirm("Er du sikker på, at du vil annullere ordren? Betalingen frigives automatisk.")) return;
    setCancelling(true);
    try {
      await api.post(`/shop/my/orders/${id}/cancel`, {}, { headers: authHeaders() });
      toast.success("Ordren er annulleret");
      const r = await api.get(`/shop/my/orders/${id}`, { headers: authHeaders() });
      setOrder(r.data);
    } catch (err) {
      toast.error(formatApiError(err));
    }
    setCancelling(false);
  };

  if (loading || order === null) return <div className="max-w-3xl mx-auto px-6 py-24 text-center text-muted-foreground">Indlæser…</div>;
  if (order === false) return <div className="max-w-3xl mx-auto px-6 py-24 text-center"><p className="font-serif text-2xl mb-4">Ordren blev ikke fundet</p><Link to="/min-konto" className="text-sm underline underline-offset-4">Tilbage til Min konto</Link></div>;

  const c = order.customer || {};
  const canCancel = CANCELLABLE.includes(order.status);

  return (
    <div className="max-w-3xl mx-auto px-6 py-14" data-testid="order-detail-page">
      <Link to="/min-konto" className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground mb-6 transition-colors" data-testid="order-back">
        <ArrowLeft className="w-4 h-4" /> Tilbage til Min konto
      </Link>
      <div className="flex items-start justify-between flex-wrap gap-4 mb-8">
        <div>
          <h1 className="font-serif text-4xl tracking-tighter font-light">Ordre {order.order_number}</h1>
          <p className="text-sm text-muted-foreground mt-1">{new Date(order.created_at).toLocaleDateString("da-DK")}</p>
        </div>
        <Badge variant={order.status === "cancelled" ? "destructive" : order.status === "shipped" || order.status === "completed" ? "default" : "secondary"} data-testid="order-status">
          {STATUS_DA[order.status] || order.status}
        </Badge>
      </div>

      {order.tracking_id && (
        <div className="border border-border p-5 mb-8 flex items-center justify-between gap-4 flex-wrap" data-testid="tracking-box">
          <div className="flex items-center gap-3">
            <Truck weight="light" className="w-6 h-6" />
            <div>
              <p className="text-sm font-medium">Pakken er undervejs</p>
              <p className="text-xs text-muted-foreground">Pakkenummer: {order.tracking_id}</p>
            </div>
          </div>
          <a href={`https://gls-group.com/DK/da/follow?match=${order.tracking_id}`} target="_blank" rel="noopener noreferrer" data-testid="tracking-link" className="text-sm underline underline-offset-4 hover:text-foreground text-muted-foreground transition-colors">
            Føjlg pakken hos GLS
          </a>
        </div>
      )}

      <div className="border border-border mb-8" data-testid="invoice">
        <div className="px-6 py-4 border-b border-border flex items-center justify-between">
          <p className="text-xs tracking-[0.2em] uppercase font-semibold">Faktura</p>
          <button onClick={() => window.print()} data-testid="invoice-print" className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors">
            <Printer className="w-4 h-4" /> Udskriv / gem som PDF
          </button>
        </div>
        <div className="px-6 py-5 grid sm:grid-cols-2 gap-6 text-sm">
          <div>
            <p className="text-xs text-muted-foreground mb-1">Kunde</p>
            <p>{c.name}</p>
            <p className="text-muted-foreground">{c.address}, {c.postal_code} {c.city}</p>
            <p className="text-muted-foreground">{c.email}</p>
          </div>
          {order.pakkeshop && (
            <div>
              <p className="text-xs text-muted-foreground mb-1">Pakkeshop</p>
              <p>{order.pakkeshop.name}</p>
              <p className="text-muted-foreground">{order.pakkeshop.street}, {order.pakkeshop.zip_code} {order.pakkeshop.city}</p>
            </div>
          )}
        </div>
        <div className="px-6 pb-5">
          <div className="divide-y divide-border border-t border-b border-border">
            {order.items.map((i, idx) => (
              <div key={idx} className="py-3 flex justify-between text-sm" data-testid={`invoice-item-${idx}`}>
                <span>{i.name} × {i.quantity}</span>
                <span>{dkk(i.price * i.quantity)}</span>
              </div>
            ))}
          </div>
          <div className="pt-4 space-y-1.5 text-sm">
            <div className="flex justify-between"><span className="text-muted-foreground">Subtotal</span><span>{dkk(order.subtotal)}</span></div>
            {order.discount > 0 && (
              <div className="flex justify-between text-green-700"><span>Rabat{order.campaign_name ? ` (${order.campaign_name})` : ""}</span><span>-{dkk(order.discount)}</span></div>
            )}
            <div className="flex justify-between"><span className="text-muted-foreground">Fragt</span><span>{order.shipping === 0 ? "Gratis" : dkk(order.shipping)}</span></div>
            <div className="flex justify-between font-semibold text-base pt-2 border-t border-border"><span>Total</span><span data-testid="invoice-total">{dkk(order.total)}</span></div>
            <p className="text-xs text-muted-foreground pt-1">Moms udgør 25% af totalen: {dkk(order.total * 0.2)}</p>
          </div>
        </div>
      </div>

      {canCancel && (
        <div className="border border-destructive/30 bg-destructive/5 p-5" data-testid="cancel-box">
          <p className="text-sm font-medium mb-1">Annuller ordre</p>
          <p className="text-xs text-muted-foreground mb-4">Du kan annullere så længe ordren ikke er afsendt. En eventuel betalingsreservation frigives automatisk.</p>
          <button onClick={cancel} disabled={cancelling} data-testid="cancel-order-button" className="px-5 py-2.5 text-sm bg-destructive text-destructive-foreground hover:opacity-90 transition-opacity disabled:opacity-50">
            {cancelling ? "Annullerer…" : "Annuller ordren"}
          </button>
        </div>
      )}
      {order.status === "cancelled" && (
        <p className="text-sm text-muted-foreground" data-testid="cancelled-note">Ordren er annulleret{order.cancelled_by === "customer" ? " af dig" : ""}.</p>
      )}
    </div>
  );
}
