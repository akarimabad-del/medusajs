import { createContext, useContext, useEffect, useState } from "react";
import { api } from "@/lib/api";

const CustomerAuthContext = createContext(null);

export function CustomerAuthProvider({ children }) {
  const [customer, setCustomer] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = localStorage.getItem("customer_token");
    if (!token) {
      setLoading(false);
      return;
    }
    api
      .get("/shop/auth/me", { headers: { Authorization: `Bearer ${token}` } })
      .then((r) => setCustomer(r.data))
      .catch(() => localStorage.removeItem("customer_token"))
      .finally(() => setLoading(false));
  }, []);

  const save = (data) => {
    localStorage.setItem("customer_token", data.token);
    setCustomer(data.user);
  };

  const login = async (email, password) => {
    const r = await api.post("/shop/auth/login", { email, password });
    save(r.data);
  };

  const register = async (name, email, password) => {
    const r = await api.post("/shop/auth/register", { name, email, password });
    save(r.data);
  };

  const logout = () => {
    localStorage.removeItem("customer_token");
    setCustomer(null);
  };

  const authHeaders = () => ({ Authorization: `Bearer ${localStorage.getItem("customer_token")}` });

  return (
    <CustomerAuthContext.Provider value={{ customer, loading, login, register, logout, authHeaders }}>
      {children}
    </CustomerAuthContext.Provider>
  );
}

export const useCustomerAuth = () => useContext(CustomerAuthContext);
