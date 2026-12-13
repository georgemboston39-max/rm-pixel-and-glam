"use client";

import React, { useState, useMemo } from "react";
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
  category: Exclude<Category, "All">;
  price: number;
  size: string;
  badge?: string;
  accentColor: string;
}

interface CartItem extends Product {
  quantity: number;
}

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

// Starter catalog (we will connect this to Supabase in the next phase)
const SAMPLE_PRODUCTS: Product[] = [
  {
    id: "1",
    name: "Velvet Oud Royale Eau de Parfum",
    category: "Box Perfumes",
    price: 280,
    size: "100ml",
    badge: "Bestseller",
    accentColor: "bg-amber-50 text-amber-800 border-amber-200",
  },
  {
    id: "2",
    name: "Blush Rose & Vanilla Mist Can",
    category: "Can Perfumes",
    price: 95,
    size: "200ml",
    badge: "Popular",
    accentColor: "bg-rose-50 text-rose-800 border-rose-200",
  },
  {
    id: "3",
    name: "Vitamin C Glow Brightening Serum",
    category: "Facial Products",
    price: 140,
    size: "50ml",
    badge: "New",
    accentColor: "bg-orange-50 text-orange-800 border-orange-200",
  },
  {
    id: "4",
    name: "Rosemary & Chebe Scalp Elixir",
    category: "Hair Growth Products",
    price: 120,
    size: "120ml",
    badge: "Top Rated",
    accentColor: "bg-emerald-50 text-emerald-800 border-emerald-200",
  },
  {
    id: "5",
    name: "24H Fresh Silk Roll-On & Spray",
    category: "Deodorants",
    price: 65,
    size: "150ml",
    accentColor: "bg-sky-50 text-sky-800 border-sky-200",
  },
  {
    id: "6",
    name: "Honey & Shea Radiance Body Wash",
    category: "Shower Gel",
    price: 110,
    size: "500ml",
    badge: "Value Size",
    accentColor: "bg-yellow-50 text-yellow-800 border-yellow-200",
  },
  {
    id: "7",
    name: "Argan & Cocoa Butter Edge Pomade",
    category: "Pomade",
    price: 75,
    size: "150g",
    accentColor: "bg-purple-50 text-purple-800 border-purple-200",
  },
  {
    id: "8",
    name: "Midnight Amber Intense Box Edition",
    category: "Box Perfumes",
    price: 320,
    size: "100ml",
    accentColor: "bg-stone-100 text-stone-800 border-stone-200",
  },
];

export default function HomePage() {
  const [selectedCategory, setSelectedCategory] = useState<Category>("All");
  const [searchQuery, setSearchQuery] = useState("");
  const [cart, setCart] = useState<CartItem[]>([]);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 2500);
  };

  const filteredProducts = useMemo(() => {
    return SAMPLE_PRODUCTS.filter((product) => {
      const matchesCategory =
        selectedCategory === "All" || product.category === selectedCategory;
      const matchesSearch =
        product.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        product.category.toLowerCase().includes(searchQuery.toLowerCase());
      return matchesCategory && matchesSearch;
    });
  }, [selectedCategory, searchQuery]);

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
    (sum, item) => sum + item.price * item.quantity,
    0
  );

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
          {/* Brand Logo */}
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

          {/* Search Input (Desktop) */}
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

          {/* Cart Button */}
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

        {/* Search Input (Mobile) */}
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
      <section className="relative overflow-hidden bg-gradient-to-br from-rose-50 via-amber-50/60 to-white border-b border-stone-200/70">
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
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2 text-sm font-semibold text-stone-700">
            <SlidersHorizontal className="h-4 w-4 text-rose-700" />
            <span>Shop by Category</span>
          </div>
          <span className="text-xs text-stone-500">
            Showing {filteredProducts.length}{" "}
            {filteredProducts.length === 1 ? "item" : "items"}
          </span>
        </div>

        <div className="flex gap-2 overflow-x-auto pb-3 scrollbar-none">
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
        {filteredProducts.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-stone-300 bg-white p-12 text-center">
            <p className="text-base font-semibold text-stone-800">
              No products matched your filter.
            </p>
            <p className="mt-1 text-sm text-stone-500">
              Try clearing your search or selecting &ldquo;All&rdquo; categories.
            </p>
            <button
              onClick={() => {
                setSelectedCategory("All");
                setSearchQuery("");
              }}
              className="mt-4 rounded-full bg-rose-700 px-5 py-2 text-sm font-semibold text-white hover:bg-rose-800"
            >
              Reset Filters
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {filteredProducts.map((product) => (
              <div
                key={product.id}
                className="group flex flex-col justify-between overflow-hidden rounded-2xl border border-stone-200/90 bg-white shadow-xs transition hover:-translate-y-0.5 hover:shadow-md"
              >
                <div>
                  {/* Visual Placeholder Area (Ready for Supabase product images) */}
                  <div
                    className={`relative flex h-48 items-center justify-center border-b p-6 ${product.accentColor}`}
                  >
                    {product.badge && (
                      <span className="absolute left-3 top-3 rounded-full bg-white/95 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wide text-stone-800 shadow-2xs">
                        {product.badge}
                      </span>
                    )}
                    <div className="text-center">
                      <span className="inline-block rounded-xl bg-white/80 px-3 py-1.5 text-xs font-semibold tracking-wide uppercase shadow-2xs">
                        {product.category}
                      </span>
                      <p className="mt-2 text-xs opacity-75">{product.size}</p>
                    </div>
                  </div>

                  {/* Product Details */}
                  <div className="p-4">
                    <p className="text-xs font-medium text-rose-700">
                      {product.category}
                    </p>
                    <h3 className="mt-1 line-clamp-2 text-base font-bold text-stone-900">
                      {product.name}
                    </h3>
                  </div>
                </div>

                {/* Price & Add Button */}
                <div className="flex items-center justify-between border-t border-stone-100 px-4 py-3.5">
                  <div>
                    <span className="text-lg font-extrabold text-stone-900">
                      ₵{product.price.toFixed(2)}
                    </span>
                  </div>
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
            RM Pixel &amp; Glam © {new Date().getFullYear()}
          </p>
          <p>Box &amp; Can Perfumes • Facial Care • Hair Growth • Body Care</p>
        </div>
      </footer>

      {/* Slide-Over Shopping Bag Drawer */}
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
                          {item.category} • ₵{item.price.toFixed(2)} each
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
                          ₵{(item.price * item.quantity).toFixed(2)}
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
                </div>
              )}
            </div>

            {cart.length > 0 && (
              <div className="border-t border-stone-200 bg-stone-50 p-5">
                <div className="mb-4 flex items-center justify-between">
                  <span className="text-sm font-medium text-stone-600">
                    Subtotal
                  </span>
                  <span className="text-xl font-extrabold text-stone-900">
                    ₵{totalAmount.toFixed(2)}
                  </span>
                </div>
                <button
                  onClick={() =>
                    showToast("Next step: Connect Supabase checkout!")
                  }
                  className="w-full rounded-full bg-rose-700 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-rose-800"
                >
                  Proceed to Checkout
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}