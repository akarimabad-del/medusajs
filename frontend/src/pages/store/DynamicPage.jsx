import { useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import { api } from "@/lib/api";
import { Skeleton } from "@/components/ui/skeleton";

export default function DynamicPage() {
  const { slug } = useParams();
  const [page, setPage] = useState(null);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    setPage(null);
    setNotFound(false);
    api.get(`/pages/${slug}`).then((r) => setPage(r.data)).catch(() => setNotFound(true));
  }, [slug]);

  if (notFound) {
    return (
      <div className="max-w-7xl mx-auto px-6 py-32 text-center" data-testid="page-not-found">
        <p className="font-serif text-3xl mb-4">Siden blev ikke fundet</p>
        <Link to="/" className="text-muted-foreground underline underline-offset-4">Til forsiden</Link>
      </div>
    );
  }

  if (!page) {
    return (
      <div className="max-w-3xl mx-auto px-6 py-24 space-y-4">
        <Skeleton className="h-10 w-1/2" />
        <Skeleton className="h-40 w-full" />
      </div>
    );
  }

  return (
    <div data-testid={`dynamic-page-${page.slug}`}>
      {page.css && <style>{page.css}</style>}
      <div dangerouslySetInnerHTML={{ __html: page.html }} />
    </div>
  );
}
