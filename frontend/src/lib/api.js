import axios from "axios";

export const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
export const API = `${BACKEND_URL}/api`;

export const api = axios.create({ baseURL: API });

api.interceptors.request.use((config) => {
  const token = localStorage.getItem("admin_token");
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

export const mediaUrl = (url) => {
  if (!url) return "";
  if (url.startsWith("/api")) return `${BACKEND_URL}${url}`;
  return url;
};

export const dkk = (value) =>
  new Intl.NumberFormat("da-DK", { style: "currency", currency: "DKK" }).format(value || 0);

export const formatApiError = (e) => {
  const detail = e?.response?.data?.detail;
  if (typeof detail === "string") return detail;
  if (Array.isArray(detail)) return detail.map((x) => x?.msg || JSON.stringify(x)).join(" ");
  return e?.message || "Noget gik galt";
};

export const ORDER_STATUS_LABELS = {
  pending: "Afventer betaling",
  paid: "Betalt",
  processing: "Under behandling",
  shipped: "Sendt",
  completed: "Gennemført",
  cancelled: "Annulleret",
  refunded: "Refunderet",
  payment_failed: "Betaling fejlet",
};
