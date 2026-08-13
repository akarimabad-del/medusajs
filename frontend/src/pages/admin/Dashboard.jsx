import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Package, ShoppingCart, Money, Envelope, FileText } from "@phosphor-icons/react";
import { api, dkk, ORDER_STATUS_LABELS } from "@/lib/api";
import { Card, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";

export default function Dashboard() {
  const [stats, setStats] = useState(null);

  useEffect(() => {
    api.get("/admin/stats").then((r) => setStats(r.data)).catch(() => {});
  }, []);

  const cards = stats
    ? [
        { label: "Omsætning", value: dkk(stats.revenue), icon: Money, testid: "stat-revenue" },
        { label: "Ordrer i alt", value: stats.orders_total, icon: ShoppingCart, testid: "stat-orders" },
        { label: "Produkter", value: stats.products, icon: Package, testid: "stat-products" },
        { label: "Ulæste beskeder", value: stats.unread_messages, icon: Envelope, testid: "stat-messages" },
      ]
    : [];

  return (
    <div data-testid="admin-dashboard">
      <h1 className="text-2xl font-semibold mb-6">Dashboard</h1>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
        {stats === null
          ? [1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-28" />)
          : cards.map((c) => (
              <Card key={c.label} data-testid={c.testid} className="border shadow-none hover:shadow-sm hover:-translate-y-0.5 transition-all duration-200">
                <CardContent className="p-5 flex items-start justify-between">
                  <div>
                    <p className="text-xs tracking-[0.15em] uppercase text-muted-foreground mb-2">{c.label}</p>
                    <p className="text-2xl font-semibold">{c.value}</p>
                  </div>
                  <c.icon weight="light" className="w-8 h-8 text-muted-foreground" />
                </CardContent>
              </Card>
            ))}
      </div>

      <div className="bg-card border border-border">
        <div className="flex items-center justify-between px-5 py-4 border-b border-border">
          <h2 className="font-semibold">Seneste ordrer</h2>
          <Link to="/admin/ordrer" data-testid="view-all-orders" className="text-sm text-muted-foreground hover:text-foreground">Se alle</Link>
        </div>
        {stats === null ? (
          <div className="p-5 space-y-3">{[1, 2, 3].map((i) => <Skeleton key={i} className="h-8" />)}</div>
        ) : stats.recent_orders.length === 0 ? (
          <p className="p-8 text-sm text-muted-foreground text-center" data-testid="no-orders-text">Ingen ordrer endnu.</p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Ordre</TableHead>
                <TableHead>Kunde</TableHead>
                <TableHead>Total</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {stats.recent_orders.map((o) => (
                <TableRow key={o.id} data-testid={`recent-order-${o.order_number}`}>
                  <TableCell className="font-medium">{o.order_number}</TableCell>
                  <TableCell>{o.customer?.name}</TableCell>
                  <TableCell>{dkk(o.total)}</TableCell>
                  <TableCell><Badge variant="secondary">{ORDER_STATUS_LABELS[o.status] || o.status}</Badge></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </div>
    </div>
  );
}
