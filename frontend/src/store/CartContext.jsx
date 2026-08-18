import { createContext, useContext, useEffect, useMemo, useState } from "react";

const CartContext = createContext(null);

export function CartProvider({ children }) {
  const [items, setItems] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("dm_cart")) || [];
    } catch {
      return [];
    }
  });
  const [bundle, setBundle] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("dm_cart_bundle")) || null;
    } catch {
      return null;
    }
  });

  useEffect(() => {
    localStorage.setItem("dm_cart", JSON.stringify(items));
  }, [items]);

  useEffect(() => {
    if (bundle) localStorage.setItem("dm_cart_bundle", JSON.stringify(bundle));
    else localStorage.removeItem("dm_cart_bundle");
  }, [bundle]);

  const add = (product, quantity = 1) => {
    setItems((prev) => {
      const existing = prev.find((i) => i.product.id === product.id);
      if (existing) {
        return prev.map((i) =>
          i.product.id === product.id ? { ...i, quantity: Math.min(i.quantity + quantity, 99) } : i
        );
      }
      return [...prev, { product, quantity }];
    });
  };

  const remove = (productId) => {
    setItems((prev) => prev.filter((i) => i.product.id !== productId));
    if (bundle?.product_ids?.includes(productId)) setBundle(null);
  };

  const setQuantity = (productId, quantity) => {
    if (quantity < 1) return remove(productId);
    setItems((prev) => prev.map((i) => (i.product.id === productId ? { ...i, quantity } : i)));
  };

  const clear = () => {
    setItems([]);
    setBundle(null);
  };

  const addBundle = (b) => {
    setItems((prev) => {
      const next = [...prev];
      for (const p of b.products) {
        if (!next.find((i) => i.product.id === p.id)) next.push({ product: p, quantity: 1 });
      }
      return next;
    });
    setBundle({ id: b.id, title: b.title, product_ids: b.products.map((p) => p.id), final_price: b.final_price, saving: b.saving });
  };

  const removeBundle = () => setBundle(null);

  const { subtotal, count } = useMemo(() => {
    let sub = 0;
    let n = 0;
    for (const i of items) {
      sub += (i.product.sale_price || i.product.price) * i.quantity;
      n += i.quantity;
    }
    return { subtotal: sub, count: n };
  }, [items]);

  return (
    <CartContext.Provider value={{ items, add, remove, setQuantity, clear, subtotal, count, bundle, addBundle, removeBundle }}>
      {children}
    </CartContext.Provider>
  );
}

export const useCart = () => useContext(CartContext);
