import { useEffect, useRef, useState } from "react";
import { useParams, Link } from "react-router-dom";
import { createPortal } from "react-dom";
import { api } from "@/lib/api";
import BlockRenderer from "@/components/store/BlockRenderer";
import ProductGridBlock from "@/components/store/ProductGridBlock";
import { Skeleton } from "@/components/ui/skeleton";

export default function DynamicPage() {
  const { slug } = useParams();
  const [page, setPage] = useState(null);
  const [notFound, setNotFound] = useState(false);
  const [grids, setGrids] = useState([]);
  const contentRef = useRef(null);

  useEffect(() => {
    setPage(null);
    setNotFound(false);
    setGrids([]);
    api.get(`/pages/${slug}`).then((r) => setPage(r.data)).catch(() => setNotFound(true));
  }, [slug]);

  useEffect(() => {
    if (!page || page.blocks?.length || !contentRef.current) return;
    contentRef.current.innerHTML = page.html || "";
    const els = [...contentRef.current.querySelectorAll("[data-product-grid]")];
    setGrids(
      els.map((el) => ({
        el,
        category: el.getAttribute("data-category") || "all",
        limit: parseInt(el.getAttribute("data-limit")) || 6,
        columns: el.getAttribute("data-columns") || "3",
      }))
    );
  }, [page]);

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
      {page.blocks?.length ? (
        <BlockRenderer blocks={page.blocks} />
      ) : (
        <>
          {page.css && <style>{page.css}</style>}
          <div ref={contentRef} />
          {grids.map((g, i) =>
            createPortal(
              <ProductGridBlock key={i} category={g.category} limit={g.limit} columns={g.columns} />,
              g.el
            )
          )}
        </>
      )}
    </div>
  );
}
