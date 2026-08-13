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

  useEffect(() => {
    localStorage.setItem("dm_cart", JSON.stringify(items));
  }, [items]);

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

  const remove = (productId) => setItems((prev) => prev.filter((i) => i.product.id !== productId));

  const setQuantity = (productId, quantity) => {
    if (quantity < 1) return remove(productId);
    setItems((prev) => prev.map((i) => (i.product.id === productId ? { ...i, quantity } : i)));
  };

  const clear = () => setItems([]);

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
    <CartContext.Provider value={{ items, add, remove, setQuantity, clear, subtotal, count }}>
      {children}
    </CartContext.Provider>
  );
}

export const useCart = () => useContext(CartContext);
