import "@/App.css";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { Toaster } from "@/components/ui/sonner";
import { CartProvider } from "@/store/CartContext";
import { AuthProvider } from "@/store/AuthContext";
import StoreLayout from "@/components/store/StoreLayout";
import Home from "@/pages/store/Home";
import Shop from "@/pages/store/Shop";
import ProductPage from "@/pages/store/ProductPage";
import CartPage from "@/pages/store/CartPage";
import CheckoutPage from "@/pages/store/CheckoutPage";
import ThanksPage from "@/pages/store/ThanksPage";
import ContactPage from "@/pages/store/ContactPage";
import Courses from "@/pages/store/Courses";
import CourseDetail from "@/pages/store/CourseDetail";
import DynamicPage from "@/pages/store/DynamicPage";
import Login from "@/pages/admin/Login";
import AdminLayout from "@/pages/admin/AdminLayout";
import Dashboard from "@/pages/admin/Dashboard";
import Products from "@/pages/admin/Products";
import ProductForm from "@/pages/admin/ProductForm";
import Orders from "@/pages/admin/Orders";
import Messages from "@/pages/admin/Messages";
import Pages from "@/pages/admin/Pages";
import BlockEditor from "@/pages/admin/BlockEditor";
import SettingsPage from "@/pages/admin/SettingsPage";
import Menus from "@/pages/admin/Menus";
import Customers from "@/pages/admin/Customers";
import Discounts from "@/pages/admin/Discounts";
import Users from "@/pages/admin/Users";
import Emails from "@/pages/admin/Emails";
import Newsletter from "@/pages/admin/Newsletter";
import Campaigns from "@/pages/admin/Campaigns";
import AccountPage from "@/pages/store/AccountPage";
import OrderDetailPage from "@/pages/store/OrderDetailPage";
import ResetPasswordPage from "@/pages/store/ResetPasswordPage";
import GiftCardPage from "@/pages/store/GiftCardPage";
import BundlesPage from "@/pages/store/BundlesPage";
import BundleDetail from "@/pages/store/BundleDetail";
import Bundles from "@/pages/admin/Bundles";
import GiftCards from "@/pages/admin/GiftCards";
import { CustomerAuthProvider } from "@/store/CustomerAuthContext";
import AdminCourses from "@/pages/admin/Courses";
import CourseEditor from "@/pages/admin/CourseEditor";

function App() {
  return (
    <div className="App">
      <AuthProvider>
        <CartProvider>
          <CustomerAuthProvider>
          <BrowserRouter>
            <Routes>
              <Route element={<StoreLayout />}>
                <Route path="/" element={<Home />} />
                <Route path="/shop" element={<Shop />} />
                <Route path="/produkt/:slug" element={<ProductPage />} />
                <Route path="/kurv" element={<CartPage />} />
                <Route path="/checkout" element={<CheckoutPage />} />
                <Route path="/tak/:orderId" element={<ThanksPage />} />
                <Route path="/kontakt" element={<ContactPage />} />
                <Route path="/kurser" element={<Courses />} />
                <Route path="/kursus/:slug" element={<CourseDetail />} />
                <Route path="/side/:slug" element={<DynamicPage />} />
                <Route path="/min-konto" element={<AccountPage />} />
                <Route path="/min-konto/ordre/:id" element={<OrderDetailPage />} />
                <Route path="/nulstil-adgangskode" element={<ResetPasswordPage />} />
                <Route path="/gavekort" element={<GiftCardPage />} />
                <Route path="/pakker" element={<BundlesPage />} />
                <Route path="/pakker/:slug" element={<BundleDetail />} />
              </Route>
              <Route path="/admin/login" element={<Login />} />
              <Route path="/admin" element={<AdminLayout />}>
                <Route index element={<Dashboard />} />
                <Route path="produkter" element={<Products />} />
                <Route path="produkter/ny" element={<ProductForm />} />
                <Route path="produkter/:id" element={<ProductForm />} />
                <Route path="ordrer" element={<Orders />} />
                <Route path="beskeder" element={<Messages />} />
                <Route path="sider" element={<Pages />} />
                <Route path="sider/:id" element={<BlockEditor />} />
                <Route path="indstillinger" element={<SettingsPage />} />
                <Route path="menuer" element={<Menus />} />
                <Route path="kunder" element={<Customers />} />
                <Route path="rabatkoder" element={<Discounts />} />
                <Route path="brugere" element={<Users />} />
                <Route path="emails" element={<Emails />} />
                <Route path="nyhedsbrev" element={<Newsletter />} />
                <Route path="kampagner" element={<Campaigns />} />
                <Route path="pakker" element={<Bundles />} />
                <Route path="gavekort" element={<GiftCards />} />
                <Route path="kurser" element={<AdminCourses />} />
                <Route path="kurser/:id" element={<CourseEditor />} />
              </Route>
            </Routes>
          </BrowserRouter>
          <Toaster position="top-center" richColors />
          </CustomerAuthProvider>
        </CartProvider>
      </AuthProvider>
    </div>
  );
}

export default App;
