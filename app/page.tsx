"use client";

import React, { useState, useEffect, useMemo } from "react";
import { supabase } from "../lib/supabase";
import {
  Search,
  ShoppingBag,
  Sparkles,
  Plus,
  Minus,
  X,
  Trash2,
  CheckCircle2,
  SlidersHorizontal,
  Loader2,
} from "lucide-react";

type Category =
  | "All"
  | "Box Perfumes"
  | "Can Perfumes"
  | "Facial Products"
  | "Hair Growth Products"
  | "Deodorants"
  | "Shower Gel"
  | "Pomade";

interface Product {
  id: string;
  name: string;
  category: string;
  price: number;
  size: string;
  badge?: string | null;
  image_url?: string | null;
}

interface CartItem extends Product {
  quantity: number;
}

// Replace with your WhatsApp number in international format without '+' (e.g. 233241234567)
const STORE_WHATSAPP = "233500000000";

const CATEGORIES: Category[] = [
  "All",
  "Box Perfumes",
  "Can Perfumes",
  "Facial Products",
  "Hair Growth Products",
  "Deodorants",
  "Shower Gel",
  "Pomade",
];

export default function HomePage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedCategory, setSelectedCategory] = useState<Category>("All");
  const [searchQuery, setSearchQuery] = useState("");
  const [cart, setCart] = useState<CartItem[]>([]);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Checkout fields
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [deliveryAddress, setDeliveryAddress] = useState("");
  const [placingOrder, setPlacingOrder] = useState(false);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  useEffect(() => {
    const fetchProducts = async () => {
      setLoading(true);
      const { data, error } = await supabase
        .from("products")
        .select("*")
        .eq("in_stock", true)
        .order("created_at", { ascending: false });

      if (!error && data) {
        setProducts(data);
      }
      setLoading(false);
    };

    fetchProducts();
  }, []);

  const filteredProducts = useMemo(() => {
    return products.filter((product) => {
      const matchesCategory =
        selectedCategory === "All" || product.category === selectedCategory;
      const matchesSearch =
        product.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        product.category.toLowerCase().includes(searchQuery.toLowerCase());
      return matchesCategory && matchesSearch;
    });
  }, [products, selectedCategory, searchQuery]);

  const addToCart = (product: Product) => {
    setCart((prev) => {
      const existing = prev.find((item) => item.id === product.id);
      if (existing) {
        return prev.map((item) =>
          item.id === product.id
            ? { ...item, quantity: item.quantity + 1 }
            : item
        );
      }
      return [...prev, { ...product, quantity: 1 }];
    });
    showToast(`Added ${product.name} to bag`);
  };

  const updateQuantity = (id: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((item) =>
          item.id === id
            ? { ...item, quantity: Math.max(0, item.quantity + delta) }
            : item
        )
        .filter((item) => item.quantity > 0)
    );
  };

  const removeFromCart = (id: string) => {
    setCart((prev) => prev.filter((item) => item.id !== id));
  };

  const totalItems = cart.reduce((sum, item) => sum + item.quantity, 0);
  const totalAmount = cart.reduce(
    (sum, item) => sum + Number(item.price) * item.quantity,
    0
  );

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (
      !customerName.trim() ||
      !customerPhone.trim() ||
      !deliveryAddress.trim() ||
      cart.length === 0
    ) {
      return;
    }

    setPlacingOrder(true);
    const { error } = await supabase.from("orders").insert([
      {
        customer_name: customerName.trim(),
        customer_phone: customerPhone.trim(),
        delivery_address: deliveryAddress.trim(),
        items: cart.map((item) => ({
          id: item.id,
          name: item.name,
          price: item.price,
          quantity: item.quantity,
        })),
        total_amount: totalAmount,
        status: "Pending",
      },
    ]);

    setPlacingOrder(false);

    if (error) {
      alert("Could not place order: " + error.message);
      return;
    }

    const itemLines = cart
      .map(
        (item) =>
          `• ${item.quantity}x ${item.name} — ₵${(
            Number(item.price) * item.quantity
          ).toFixed(2)}`
      )
      .join("\n");

    const whatsappText =
      `Hello RM Pixel & Glam! ✨ New order received:\n\n` +
      `*Customer:* ${customerName.trim()}\n` +
      `*Phone:* ${customerPhone.trim()}\n` +
      `*Delivery Location:* ${deliveryAddress.trim()}\n\n` +
      `*Items:*\n${itemLines}\n\n` +
      `*Total:* ₵${totalAmount.toFixed(2)}`;

    const whatsappUrl = `https://wa.me/${STORE_WHATSAPP}?text=${encodeURIComponent(
      whatsappText
    )}`;

    setCart([]);
    setCustomerName("");
    setCustomerPhone("");
    setDeliveryAddress("");
    setIsCartOpen(false);
    showToast("Order placed! Opening WhatsApp...");
    window.open(whatsappUrl, "_blank");
  };

  return (
    <div className="min-h-screen bg-[#FAF8F5] text-stone-900">
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed bottom-5 right-5 z-50 flex items-center gap-2 rounded-full bg-stone-900 px-4 py-2.5 text-sm font-medium text-white shadow-lg">
          <CheckCircle2 className="h-4 w-4 text-rose-400" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Top Announcement Bar */}
      <div className="bg-rose-950 px-4 py-2 text-center text-xs font-medium tracking-wide text-rose-100">
        ✨ Authentic Scents &amp; Daily Glam Essentials — Fast Delivery Available
      </div>

      {/* Sticky Header */}
      <header className="sticky top-0 z-30 border-b border-stone-200/80 bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-4 sm:px-6 lg:px-8">
          <div
            onClick={() => {
              setSelectedCategory("All");
              setSearchQuery("");
            }}
            className="cursor-pointer"
          >
            <span className="text-xl font-bold tracking-tight text-stone-900 sm:text-2xl">
              RM <span className="text-rose-700">Pixel &amp; Glam</span>
            </span>
            <p className="hidden text-[11px] font-medium uppercase tracking-widest text-stone-400 sm:block">
              Fragrance • Skincare • Hair &amp; Body
            </p>
          </div>

          <div className="relative hidden max-w-md flex-1 md:block">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search perfumes, serums, shower gel..."
              className="w-full rounded-full border border-stone-200 bg-stone-50 py-2 pl-10 pr-4 text-sm text-stone-800 placeholder-stone-400 transition focus:border-rose-400 focus:bg-white focus:outline-none"
            />
          </div>

          <button
            onClick={() => setIsCartOpen(true)}
            className="relative flex items-center gap-2 rounded-full bg-rose-700 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-rose-800 active:scale-95"
          >
            <ShoppingBag className="h-4 w-4" />
            <span>Bag</span>
            {totalItems > 0 && (
              <span className="ml-0.5 rounded-full bg-white px-2 py-0.5 text-xs font-bold text-rose-700">
                {totalItems}
              </span>
            )}
          </button>
        </div>

        <div className="border-t border-stone-100 px-4 py-2.5 md:hidden">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search perfumes, facial care, pomade..."
              className="w-full rounded-full border border-stone-200 bg-stone-50 py-2 pl-10 pr-4 text-sm text-stone-800 placeholder-stone-400 focus:border-rose-400 focus:bg-white focus:outline-none"
            />
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative overflow-hidden border-b border-stone-200/70 bg-gradient-to-br from-rose-50 via-amber-50/60 to-white">
        <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
          <div className="max-w-2xl">
            <div className="mb-4 inline-flex items-center gap-1.5 rounded-full border border-rose-200 bg-white px-3.5 py-1 text-xs font-semibold text-rose-800 shadow-xs">
              <Sparkles className="h-3.5 w-3.5 text-rose-600" />
              <span>Signature Scents &amp; Everyday Self-Care</span>
            </div>
            <h1 className="text-3xl font-extrabold tracking-tight text-stone-900 sm:text-5xl">
              Elevate Your Scent &amp;{" "}
              <span className="text-rose-700">Daily Glow.</span>
            </h1>
            <p className="mt-4 text-base leading-relaxed text-stone-600 sm:text-lg">
              Explore curated box and can perfumes, nourishing facial care,
              hair growth formulas, refreshing shower gels, deodorants, and
              pomades—all in one place.
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <a
                href="#catalog"
                className="rounded-full bg-stone-900 px-6 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-stone-800"
              >
                Shop Collection
              </a>
              <button
                onClick={() => setSelectedCategory("Box Perfumes")}
                className="rounded-full border border-stone-300 bg-white px-6 py-3 text-sm font-semibold text-stone-800 transition hover:border-rose-300 hover:bg-rose-50"
              >
                Explore Box Perfumes
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Category Filter Bar */}
      <section
        id="catalog"
        className="mx-auto max-w-7xl px-4 pt-8 sm:px-6 lg:px-8"
      >
        <div className="mb-3 flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm font-semibold text-stone-700">
            <SlidersHorizontal className="h-4 w-4 text-rose-700" />
            <span>Shop by Category</span>
          </div>
          <span className="text-xs text-stone-500">
            Showing {filteredProducts.length}{" "}
            {filteredProducts.length === 1 ? "item" : "items"}
          </span>
        </div>

        <div className="flex gap-2 overflow-x-auto pb-3">
          {CATEGORIES.map((category) => {
            const isActive = selectedCategory === category;
            return (
              <button
                key={category}
                onClick={() => setSelectedCategory(category)}
                className={`whitespace-nowrap rounded-full px-4 py-2 text-sm font-medium transition ${
                  isActive
                    ? "bg-rose-700 text-white shadow-xs"
                    : "border border-stone-200 bg-white text-stone-700 hover:border-rose-300 hover:bg-rose-50/60"
                }`}
              >
                {category}
              </button>
            );
          })}
        </div>
      </section>

      {/* Product Grid */}
      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        {loading ? (
          <div className="flex items-center justify-center py-20 text-stone-500">
            <Loader2 className="mr-2 h-5 w-5 animate-spin text-rose-700" />
            <span>Loading RM Pixel &amp; Glam collection...</span>
          </div>
        ) : filteredProducts.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-stone-300 bg-white p-12 text-center">
            <p className="text-base font-semibold text-stone-800">
              No products found here yet.
            </p>
            <p className="mt-1 text-sm text-stone-500">
              Add items from your Admin page or reset your search filters.
            </p>
            {(selectedCategory !== "All" || searchQuery) && (
              <button
                onClick={() => {
                  setSelectedCategory("All");
                  setSearchQuery("");
                }}
                className="mt-4 rounded-full bg-rose-700 px-5 py-2 text-sm font-semibold text-white hover:bg-rose-800"
              >
                Reset Filters
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {filteredProducts.map((product) => (
              <div
                key={product.id}
                className="group flex flex-col justify-between overflow-hidden rounded-2xl border border-stone-200/90 bg-white shadow-xs transition hover:-translate-y-0.5 hover:shadow-md"
              >
                <div>
                  <div className="relative flex h-56 items-center justify-center overflow-hidden border-b border-stone-100 bg-rose-50/40">
                    {product.badge && (
                      <span className="absolute left-3 top-3 z-10 rounded-full bg-white/95 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wide text-stone-800 shadow-2xs">
                        {product.badge}
                      </span>
                    )}
                    {product.image_url ? (
                      <img
                        src={product.image_url}
                        alt={product.name}
                        className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                      />
                    ) : (
                      <div className="p-6 text-center">
                        <span className="inline-block rounded-xl bg-white px-3 py-1.5 text-xs font-semibold uppercase tracking-wide text-rose-800 shadow-2xs">
                          {product.category}
                        </span>
                        <p className="mt-2 text-xs text-stone-500">
                          {product.size}
                        </p>
                      </div>
                    )}
                  </div>

                  <div className="p-4">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-rose-700">
                        {product.category}
                      </span>
                      {product.size && (
                        <span className="text-stone-400">{product.size}</span>
                      )}
                    </div>
                    <h3 className="mt-1 line-clamp-2 text-base font-bold text-stone-900">
                      {product.name}
                    </h3>
                  </div>
                </div>

                <div className="flex items-center justify-between border-t border-stone-100 px-4 py-3.5">
                  <span className="text-lg font-extrabold text-stone-900">
                    ₵{Number(product.price).toFixed(2)}
                  </span>
                  <button
                    onClick={() => addToCart(product)}
                    className="inline-flex items-center gap-1.5 rounded-full bg-stone-900 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-rose-700 active:scale-95"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>Add</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>

      {/* Footer */}
      <footer className="mt-16 border-t border-stone-200 bg-white">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-4 py-8 text-sm text-stone-500 sm:flex-row sm:px-6 lg:px-8">
          <p className="font-semibold text-stone-800">
            RM Pixel &amp; Glam © 2026
          </p>
          <p>Box &amp; Can Perfumes • Facial Care • Hair Growth • Body Care</p>
        </div>
      </footer>

      {/* Slide-Over Shopping Bag & Checkout Drawer */}
      {isCartOpen && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/40 backdrop-blur-xs">
          <div className="flex h-full w-full max-w-md flex-col bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-stone-200 px-5 py-4">
              <div className="flex items-center gap-2">
                <ShoppingBag className="h-5 w-5 text-rose-700" />
                <h2 className="text-lg font-bold text-stone-900">
                  Your Glam Bag ({totalItems})
                </h2>
              </div>
              <button
                onClick={() => setIsCartOpen(false)}
                className="rounded-full p-1.5 text-stone-500 hover:bg-stone-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5">
              {cart.length === 0 ? (
                <div className="flex h-full flex-col items-center justify-center text-center">
                  <ShoppingBag className="h-12 w-12 text-stone-300" />
                  <p className="mt-3 text-base font-semibold text-stone-800">
                    Your bag is empty
                  </p>
                  <p className="mt-1 text-sm text-stone-500">
                    Add your favorite perfumes or skincare items to get started.
                  </p>
                </div>
              ) : (
                <div className="space-y-4">
                  {cart.map((item) => (
                    <div
                      key={item.id}
                      className="flex items-center justify-between gap-3 rounded-xl border border-stone-200 p-3.5"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-bold text-stone-900">
                          {item.name}
                        </p>
                        <p className="text-xs text-stone-500">
                          {item.category} • ₵{Number(item.price).toFixed(2)}{" "}
                          each
                        </p>
                        <div className="mt-2.5 flex items-center gap-2">
                          <button
                            onClick={() => updateQuantity(item.id, -1)}
                            className="rounded-md border border-stone-200 p-1 hover:bg-stone-100"
                          >
                            <Minus className="h-3 w-3" />
                          </button>
                          <span className="w-6 text-center text-xs font-bold">
                            {item.quantity}
                          </span>
                          <button
                            onClick={() => updateQuantity(item.id, 1)}
                            className="rounded-md border border-stone-200 p-1 hover:bg-stone-100"
                          >
                            <Plus className="h-3 w-3" />
                          </button>
                        </div>
                      </div>
                      <div className="flex flex-col items-end gap-2">
                        <span className="text-sm font-bold text-stone-900">
                          ₵{(Number(item.price) * item.quantity).toFixed(2)}
                        </span>
                        <button
                          onClick={() => removeFromCart(item.id)}
                          className="text-stone-400 hover:text-red-600"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  ))}

                  <form
                    id="checkout-form"
                    onSubmit={handlePlaceOrder}
                    className="mt-6 space-y-3 border-t border-stone-200 pt-4"
                  >
                    <p className="text-xs font-bold uppercase tracking-wider text-stone-500">
                      Delivery Details
                    </p>
                    <input
                      type="text"
                      required
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      placeholder="Your Full Name *"
                      className="w-full rounded-xl border border-stone-200 px-3.5 py-2 text-sm focus:border-rose-500 focus:outline-none"
                    />
                    <input
                      type="tel"
                      required
                      value={customerPhone}
                      onChange={(e) => setCustomerPhone(e.target.value)}
                      placeholder="Phone / WhatsApp Number *"
                      className="w-full rounded-xl border border-stone-200 px-3.5 py-2 text-sm focus:border-rose-500 focus:outline-none"
                    />
                    <input
                      type="text"
                      required
                      value={deliveryAddress}
                      onChange={(e) => setDeliveryAddress(e.target.value)}
                      placeholder="Delivery Location / Digital Address *"
                      className="w-full rounded-xl border border-stone-200 px-3.5 py-2 text-sm focus:border-rose-500 focus:outline-none"
                    />
                  </form>
                </div>
              )}
            </div>

            {cart.length > 0 && (
              <div className="border-t border-stone-200 bg-stone-50 p-5">
                <div className="mb-4 flex items-center justify-between">
                  <span className="text-sm font-medium text-stone-600">
                    Total
                  </span>
                  <span className="text-xl font-extrabold text-stone-900">
                    ₵{totalAmount.toFixed(2)}
                  </span>
                </div>
                <button
                  type="submit"
                  form="checkout-form"
                  disabled={placingOrder}
                  className="w-full rounded-full bg-rose-700 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-rose-800 disabled:opacity-60"
                >
                  {placingOrder
                    ? "Placing Order..."
                    : "Confirm & Send via WhatsApp"}
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}