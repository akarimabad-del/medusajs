import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { ArrowRight } from "@phosphor-icons/react";
import { api } from "@/lib/api";
import BlockRenderer from "@/components/store/BlockRenderer";
import ProductCard from "@/components/store/ProductCard";
import { Skeleton } from "@/components/ui/skeleton";

const HERO_IMG = "https://images.unsplash.com/photo-1724582586529-62622e50c0b3?w=1600&q=80";

export default function Home() {
  const [homePage, setHomePage] = useState(undefined);
  const [featured, setFeatured] = useState(null);
  const [categories, setCategories] = useState([]);

  useEffect(() => {
    api.get("/pages/forside").then((r) => setHomePage(r.data)).catch(() => setHomePage(null));
    api.get("/products", { params: { featured: true } }).then((r) => setFeatured(r.data)).catch(() => setFeatured([]));
    api.get("/categories").then((r) => setCategories(r.data)).catch(() => {});
  }, []);

  if (homePage?.blocks?.length) {
    return (
      <div data-testid="home-page">
        <BlockRenderer blocks={homePage.blocks} />
      </div>
    );
  }

  return (
    <div data-testid="home-page">
      <section className="relative max-h-[80vh] overflow-hidden">
        <img src={HERO_IMG} alt="Darius Moon" className="w-full h-[60vh] md:h-[80vh] object-cover" />
        <div className="absolute inset-0 bg-gradient-to-t from-black/30 via-transparent to-transparent" />
        <div className="absolute inset-0 flex items-end">
          <div className="max-w-7xl mx-auto px-6 lg:px-12 pb-16 md:pb-24 w-full">
            <motion.div initial={{ opacity: 0, y: 32 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8, ease: "easeOut" }}>
              <p className="text-xs tracking-[0.2em] uppercase font-semibold text-white/90 mb-4">Kurateret til dit hjem</p>
              <h1 className="font-serif text-4xl sm:text-5xl lg:text-6xl tracking-tighter font-light text-white max-w-2xl leading-[1.05]">
                Skønhed i de små ting
              </h1>
              <Link
                to="/shop"
                data-testid="hero-shop-button"
                className="inline-flex items-center gap-2 mt-8 bg-white text-foreground px-8 py-3.5 text-sm tracking-wide hover:-translate-y-0.5 hover:shadow-md transition-all duration-300"
              >
                Se kollektionen <ArrowRight weight="light" className="w-4 h-4" />
              </Link>
            </motion.div>
          </div>
        </div>
      </section>

      <section className="max-w-7xl mx-auto px-6 lg:px-12 py-16 md:py-24">
        <div className="flex items-end justify-between mb-12">
          <div>
            <p className="text-xs tracking-[0.2em] uppercase font-semibold text-primary mb-2">Udvalgt</p>
            <h2 className="font-serif text-2xl sm:text-3xl lg:text-4xl tracking-tight">Populære produkter</h2>
          </div>
          <Link to="/shop" data-testid="view-all-link" className="text-sm text-muted-foreground hover:text-foreground transition-colors hidden sm:flex items-center gap-1">
            Se alle <ArrowRight weight="light" className="w-4 h-4" />
          </Link>
        </div>
        {featured === null ? (
          <div className="grid grid-cols-2 lg:grid-cols-3 gap-6 lg:gap-8">
            {[1, 2, 3].map((i) => <Skeleton key={i} className="aspect-[4/5] w-full" />)}
          </div>
        ) : featured.length === 0 ? (
          <p className="text-muted-foreground" data-testid="no-featured-text">Ingen fremhævede produkter endnu.</p>
        ) : (
          <div className="grid grid-cols-2 lg:grid-cols-3 gap-6 lg:gap-8">
            {featured.map((p, i) => <ProductCard key={p.id} product={p} index={i} />)}
          </div>
        )}
      </section>

      {categories.length > 0 && (
        <section className="border-t border-border">
          <div className="max-w-7xl mx-auto px-6 lg:px-12 py-16 md:py-24">
            <p className="text-xs tracking-[0.2em] uppercase font-semibold text-primary mb-2">Kategorier</p>
            <h2 className="font-serif text-2xl sm:text-3xl lg:text-4xl tracking-tight mb-12">Udforsk sortimentet</h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {categories.map((c, i) => (
                <motion.div key={c.id} initial={{ opacity: 0, y: 24 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: i * 0.1, duration: 0.5 }}>
                  <Link
                    to={`/shop?kategori=${c.slug}`}
                    data-testid={`category-card-${c.slug}`}
                    className="block border border-border p-10 hover:-translate-y-1 hover:shadow-md transition-all duration-300 bg-card"
                  >
                    <p className="font-serif text-2xl">{c.name}</p>
                    <p className="text-sm text-muted-foreground mt-2 flex items-center gap-1">Se produkter <ArrowRight weight="light" className="w-4 h-4" /></p>
                  </Link>
                </motion.div>
              ))}
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
