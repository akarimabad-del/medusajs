import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { Plus } from "@phosphor-icons/react";
import { dkk, mediaUrl } from "@/lib/api";
import { useCart } from "@/store/CartContext";
import { toast } from "sonner";

export default function ProductCard({ product, index = 0 }) {
  const { add } = useCart();
  const price = product.sale_price || product.price;

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true }}
      transition={{ duration: 0.5, delay: index * 0.08, ease: "easeOut" }}
      className="group"
      data-testid={`product-card-${product.slug}`}
    >
      <div className="relative overflow-hidden bg-muted">
        <Link to={`/produkt/${product.slug}`} data-testid={`product-link-${product.slug}`}>
          <img
            src={mediaUrl(product.images?.[0])}
            alt={product.name}
            className="w-full aspect-[4/5] object-cover transition-transform duration-500 ease-out group-hover:scale-105"
          />
        </Link>
        {product.sale_price && (
          <span className="absolute top-3 left-3 bg-destructive text-destructive-foreground text-xs px-2 py-1 tracking-wide">Tilbud</span>
        )}
        {product.stock <= 0 ? (
          <span className="absolute bottom-3 right-3 bg-secondary text-secondary-foreground text-xs px-3 py-2">Udsolgt</span>
        ) : (
          <button
            data-testid={`add-to-cart-${product.slug}`}
            onClick={() => {
              add(product);
              toast.success(`${product.name} lagt i kurven`);
            }}
            className="absolute bottom-3 right-3 bg-white/90 backdrop-blur p-3 rounded-full opacity-100 translate-y-0 md:opacity-0 md:translate-y-2 md:group-hover:opacity-100 md:group-hover:translate-y-0 transition-all duration-300 hover:bg-primary hover:text-primary-foreground"
            aria-label="Læg i kurv"
          >
            <Plus weight="light" className="w-5 h-5" />
          </button>
        )}
      </div>
      <div className="pt-4 pb-2">
        <Link to={`/produkt/${product.slug}`} className="font-medium hover:underline underline-offset-4">
          {product.name}
        </Link>
        <div className="mt-1 text-sm">
          {product.sale_price ? (
            <span className="flex items-center gap-2">
              <span className="text-destructive font-semibold">{dkk(product.sale_price)}</span>
              <span className="text-muted-foreground line-through">{dkk(product.price)}</span>
            </span>
          ) : (
            <span className="text-muted-foreground">{dkk(price)}</span>
          )}
        </div>
      </div>
    </motion.div>
  );
}
