import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { CheckCircle, Clock, XCircle } from "@phosphor-icons/react";
import { api, dkk } from "@/lib/api";

export default function ThanksPage() {
  const { orderId } = useParams();
  const [order, setOrder] = useState(null);
  const [error, setError] = useState(false);
  const [courseLinks, setCourseLinks] = useState([]);

  useEffect(() => {
    let tries = 0;
    const fetchStatus = () => {
      api.get(`/orders/${orderId}/status`)
        .then((r) => {
          setOrder(r.data);
          if (["paid", "shipped", "completed", "processing"].includes(r.data.status)) {
            api.get(`/orders/${orderId}/courses`).then((c) => setCourseLinks(c.data)).catch(() => {});
          }
          tries += 1;
          if (r.data.status === "pending" && tries < 6) setTimeout(fetchStatus, 2500);
        })
        .catch(() => setError(true));
    };
    fetchStatus();
  }, [orderId]);

  if (error) {
    return (
      <div className="max-w-2xl mx-auto px-6 py-32 text-center" data-testid="order-not-found">
        <p className="font-serif text-3xl mb-4">Ordren blev ikke fundet</p>
        <Link to="/" className="text-muted-foreground underline underline-offset-4">Til forsiden</Link>
      </div>
    );
  }

  if (!order) {
    return <div className="max-w-2xl mx-auto px-6 py-32 text-center text-muted-foreground" data-testid="order-loading">Henter ordrestatus…</div>;
  }

  const paid = ["paid", "shipped", "completed"].includes(order.status);

  return (
    <div className="max-w-2xl mx-auto px-6 py-24 text-center" data-testid="thanks-page">
      {paid ? (
        <>
          <CheckCircle weight="light" className="w-16 h-16 mx-auto mb-6 text-green-700" />
          <h1 className="font-serif text-4xl sm:text-5xl tracking-tighter font-light mb-4">Tak for din ordre!</h1>
          <p className="text-muted-foreground leading-relaxed mb-2">Din betaling er gennemført, og vi har modtaget din ordre.</p>
        </>
      ) : order.status === "payment_failed" || order.status === "cancelled" ? (
        <>
          <XCircle weight="light" className="w-16 h-16 mx-auto mb-6 text-destructive" />
          <h1 className="font-serif text-4xl sm:text-5xl tracking-tighter font-light mb-4">Betalingen gik ikke igennem</h1>
          <p className="text-muted-foreground leading-relaxed mb-2">Din ordre er oprettet, men betalingen blev ikke gennemført. Prøv gerne igen.</p>
        </>
      ) : (
        <>
          <Clock weight="light" className="w-16 h-16 mx-auto mb-6 text-amber-700" />
          <h1 className="font-serif text-4xl sm:text-5xl tracking-tighter font-light mb-4">Vi afventer din betaling</h1>
          <p className="text-muted-foreground leading-relaxed mb-2">Siden opdateres automatisk, når betalingen er bekræftet.</p>
        </>
      )}
      <div className="border border-border bg-card p-6 mt-8 text-sm">
        <div className="flex justify-between mb-2">
          <span className="text-muted-foreground">Ordrenummer</span>
          <span data-testid="order-number" className="font-semibold">{order.order_number}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-muted-foreground">Total</span>
          <span data-testid="order-total">{dkk(order.total)}</span>
        </div>
      </div>
      {courseLinks.length > 0 && (
        <div className="border border-border bg-card p-6 mt-4 text-sm" data-testid="course-access-box">
          <p className="text-xs tracking-[0.2em] uppercase font-semibold mb-3">Dine kurser</p>
          {courseLinks.map((c) => (
            <Link key={c.slug} to={`/kursus/${c.slug}?adgang=${c.token}`} data-testid={`course-access-${c.slug}`} className="block py-2 font-medium hover:underline underline-offset-4">
              Åbn "{c.title}" →
            </Link>
          ))}
        </div>
      )}
      <Link to="/shop" data-testid="continue-shopping" className="inline-block mt-10 bg-primary text-primary-foreground px-8 py-3.5 text-sm tracking-wide hover:-translate-y-0.5 hover:shadow-md transition-all duration-300">
        Fortsæt med at handle
      </Link>
    </div>
  );
}
