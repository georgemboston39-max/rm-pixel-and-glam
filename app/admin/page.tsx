"use client";

import React, { useState, useEffect, useCallback } from "react";
import { supabase } from "../../lib/supabase";
import {
  PlusCircle,
  Trash2,
  Package,
  ShoppingCart,
  Upload,
  Loader2,
  ArrowLeft,
  CheckCircle2,
  Lock,
  LogOut,
} from "lucide-react";
import Link from "next/link";

const CATEGORIES = [
  "Box Perfumes",
  "Can Perfumes",
  "Facial Products",
  "Hair Growth Products",
  "Deodorants",
  "Shower Gel",
  "Pomade",
];

const ORDER_STATUSES = [
  "Pending",
  "Out for Delivery",
  "Delivered",
  "Cancelled",
];

// Change this PIN to your own secret code
const ADMIN_PIN = "1234";

interface Product {
  id: string;
  name: string;
  category: string;
  price: number;
  size: string;
  badge: string | null;
  image_url: string | null;
  in_stock: boolean;
}

interface OrderItem {
  id?: string;
  name: string;
  quantity: number;
  price: number;
}

interface Order {
  id: string;
  customer_name: string;
  customer_phone: string;
  delivery_address: string;
  items: OrderItem[];
  total_amount: number;
  status: string;
  created_at: string;
}

function createSafeStorageFileName(originalName: string): string {
  const parts = originalName.split(".");
  const rawExt = parts.length > 1 ? parts.pop() || "jpg" : "jpg";
  const baseName = parts.join(".");

  const safeBase = baseName
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40) || "product";

  const safeExt = rawExt
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "")
    .slice(0, 6) || "jpg";

  const uniqueSuffix = `${Date.now()}-${Math.random()
    .toString(36)
    .substring(2, 8)}`;

  return `${safeBase}-${uniqueSuffix}.${safeExt}`;
}

export default function AdminDashboard() {
  const [isUnlocked, setIsUnlocked] = useState(false);
  const [pinInput, setPinInput] = useState("");
  const [pinError, setPinError] = useState(false);

  const [activeTab, setActiveTab] = useState<"products" | "orders">("products");
  const [products, setProducts] = useState<Product[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  // Add Product Form State
  const [name, setName] = useState("");
  const [category, setCategory] = useState(CATEGORIES[0]);
  const [price, setPrice] = useState("");
  const [size, setSize] = useState("");
  const [badge, setBadge] = useState("");
  const [imageFile, setImageFile] = useState<File | null>(null);

  const notify = useCallback((msg: string) => {
    setMessage(msg);
    setTimeout(() => setMessage(null), 3000);
  }, []);

  const fetchData = useCallback(async () => {
    setLoading(true);
    const { data: prodData, error: prodError } = await supabase
      .from("products")
      .select("*")
      .order("created_at", { ascending: false });

    const { data: orderData, error: orderError } = await supabase
      .from("orders")
      .select("*")
      .order("created_at", { ascending: false });

    if (!prodError && prodData) setProducts(prodData);
    if (!orderError && orderData) setOrders(orderData);
    setLoading(false);
  }, []);

  useEffect(() => {
    const savedAuth = sessionStorage.getItem("rm_pixel_glam_admin");
    if (savedAuth === "true") {
      setIsUnlocked(true);
    }
  }, []);

  useEffect(() => {
    if (isUnlocked) {
      fetchData();
    }
  }, [isUnlocked, fetchData]);

  const handlePinSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (pinInput.trim() === ADMIN_PIN) {
      setIsUnlocked(true);
      setPinError(false);
      sessionStorage.setItem("rm_pixel_glam_admin", "true");
    } else {
      setPinError(true);
    }
  };

  const handleLock = () => {
    setIsUnlocked(false);
    setPinInput("");
    sessionStorage.removeItem("rm_pixel_glam_admin");
  };

  const handleAddProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !price) return;

    setSubmitting(true);
    let uploadedImageUrl: string | null = null;

    try {
      if (imageFile) {
        const fileName = createSafeStorageFileName(imageFile.name);

        const { error: uploadError } = await supabase.storage
          .from("product-images")
          .upload(fileName, imageFile, {
            cacheControl: "3600",
            upsert: false,
          });

        if (uploadError) throw uploadError;

        const { data: publicUrlData } = supabase.storage
          .from("product-images")
          .getPublicUrl(fileName);

        uploadedImageUrl = publicUrlData.publicUrl;
      }

      const { error: insertError } = await supabase.from("products").insert([
        {
          name: name.trim(),
          category,
          price: parseFloat(price),
          size: size.trim() || "Standard",
          badge: badge.trim() || null,
          image_url: uploadedImageUrl,
          in_stock: true,
        },
      ]);

      if (insertError) throw insertError;

      setName("");
      setPrice("");
      setSize("");
      setBadge("");
      setImageFile(null);
      notify("Product published to RM Pixel & Glam!");
      await fetchData();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Could not save product";
      alert("Error: " + msg);
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteProduct = async (id: string) => {
    if (!confirm("Delete this product permanently?")) return;
    const { error } = await supabase.from("products").delete().eq("id", id);
    if (!error) {
      notify("Product deleted.");
      setProducts((prev) => prev.filter((item) => item.id !== id));
    } else {
      alert("Delete failed: " + error.message);
    }
  };

  const handleStatusChange = async (orderId: string, newStatus: string) => {
    const { error } = await supabase
      .from("orders")
      .update({ status: newStatus })
      .eq("id", orderId);

    if (!error) {
      notify(`Order updated to ${newStatus}`);
      setOrders((prev) =>
        prev.map((ord) =>
          ord.id === orderId ? { ...ord, status: newStatus } : ord
        )
      );
    } else {
      alert("Status update failed: " + error.message);
    }
  };

  const handleDeleteOrder = async (orderId: string) => {
    if (!confirm("Delete this order?")) return;
    const { error } = await supabase.from("orders").delete().eq("id", orderId);
    if (!error) {
      notify("Order deleted.");
      setOrders((prev) => prev.filter((ord) => ord.id !== orderId));
    } else {
      alert("Delete failed: " + error.message);
    }
  };

  if (!isUnlocked) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#FAF8F5] px-4 text-stone-900">
        <div className="w-full max-w-sm rounded-2xl border border-stone-200 bg-white p-8 shadow-sm">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-rose-100 text-rose-700">
            <Lock className="h-6 w-6" />
          </div>
          <h1 className="text-center text-xl font-bold text-stone-900">
            RM Pixel &amp; Glam Admin
          </h1>
          <p className="mt-1 text-center text-xs text-stone-500">
            Enter your admin PIN to access inventory and orders
          </p>

          <form onSubmit={handlePinSubmit} className="mt-6 space-y-4">
            <input
              type="password"
              inputMode="numeric"
              value={pinInput}
              onChange={(e) => {
                setPinInput(e.target.value);
                setPinError(false);
              }}
              placeholder="Enter Admin PIN"
              className="w-full rounded-xl border border-stone-300 px-4 py-3 text-center text-lg font-bold tracking-widest focus:border-rose-600 focus:outline-none"
              autoFocus
            />
            {pinError && (
              <p className="text-center text-xs font-semibold text-red-600">
                Incorrect PIN. Try again.
              </p>
            )}
            <button
              type="submit"
              className="w-full rounded-full bg-rose-700 py-3 text-sm font-bold text-white transition hover:bg-rose-800"
            >
              Unlock Admin
            </button>
          </form>

          <div className="mt-6 text-center">
            <Link
              href="/"
              className="text-xs font-medium text-stone-500 hover:text-stone-900"
            >
              ← Back to Storefront
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#FAF8F5] text-stone-900">
      {message && (
        <div className="fixed bottom-5 right-5 z-50 flex items-center gap-2 rounded-full bg-stone-900 px-4 py-2.5 text-sm font-medium text-white shadow-lg">
          <CheckCircle2 className="h-4 w-4 text-emerald-400" />
          <span>{message}</span>
        </div>
      )}

      {/* Header */}
      <header className="border-b border-stone-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-6">
          <div>
            <h1 className="text-xl font-bold text-stone-900">
              RM <span className="text-rose-700">Pixel &amp; Glam</span> — Admin
            </h1>
            <p className="text-xs text-stone-500">
              Manage perfumes, skincare, hair care, and customer orders
            </p>
          </div>

          <div className="flex items-center gap-2">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 rounded-full border border-stone-300 bg-white px-4 py-2 text-xs font-semibold text-stone-800 hover:bg-stone-50"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Storefront</span>
            </Link>
            <button
              onClick={handleLock}
              className="inline-flex items-center gap-1.5 rounded-full bg-stone-900 px-4 py-2 text-xs font-semibold text-white hover:bg-stone-800"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Lock</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        {/* Tabs */}
        <div className="mb-6 flex gap-3">
          <button
            onClick={() => setActiveTab("products")}
            className={`inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-semibold transition ${
              activeTab === "products"
                ? "bg-rose-700 text-white"
                : "border border-stone-200 bg-white text-stone-700"
            }`}
          >
            <Package className="h-4 w-4" />
            <span>Products ({products.length})</span>
          </button>

          <button
            onClick={() => setActiveTab("orders")}
            className={`inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-semibold transition ${
              activeTab === "orders"
                ? "bg-rose-700 text-white"
                : "border border-stone-200 bg-white text-stone-700"
            }`}
          >
            <ShoppingCart className="h-4 w-4" />
            <span>Orders ({orders.length})</span>
          </button>
        </div>

        {activeTab === "products" ? (
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-3">
            {/* Add Product Form */}
            <div className="rounded-2xl border border-stone-200 bg-white p-6 shadow-xs">
              <h2 className="mb-4 flex items-center gap-2 text-base font-bold text-stone-900">
                <PlusCircle className="h-5 w-5 text-rose-700" />
                <span>Add New Product</span>
              </h2>

              <form onSubmit={handleAddProduct} className="space-y-4">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-stone-700">
                    Product Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Velvet Oud Royale"
                    className="w-full rounded-xl border border-stone-200 px-3.5 py-2 text-sm focus:border-rose-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-stone-700">
                    Category *
                  </label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full rounded-xl border border-stone-200 bg-white px-3.5 py-2 text-sm focus:border-rose-500 focus:outline-none"
                  >
                    {CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-stone-700">
                      Price (₵) *
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      required
                      value={price}
                      onChange={(e) => setPrice(e.target.value)}
                      placeholder="150.00"
                      className="w-full rounded-xl border border-stone-200 px-3.5 py-2 text-sm focus:border-rose-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-stone-700">
                      Size / Volume
                    </label>
                    <input
                      type="text"
                      value={size}
                      onChange={(e) => setSize(e.target.value)}
                      placeholder="100ml"
                      className="w-full rounded-xl border border-stone-200 px-3.5 py-2 text-sm focus:border-rose-500 focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-stone-700">
                    Badge (Optional)
                  </label>
                  <input
                    type="text"
                    value={badge}
                    onChange={(e) => setBadge(e.target.value)}
                    placeholder="e.g. Bestseller, New"
                    className="w-full rounded-xl border border-stone-200 px-3.5 py-2 text-sm focus:border-rose-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-stone-700">
                    Product Photo
                  </label>
                  <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-stone-300 bg-stone-50 px-4 py-3 text-xs font-medium text-stone-600 hover:border-rose-400 hover:bg-rose-50/40">
                    <Upload className="h-4 w-4 text-rose-700" />
                    <span>
                      {imageFile ? imageFile.name : "Choose image file..."}
                    </span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) =>
                        setImageFile(e.target.files?.[0] || null)
                      }
                      className="hidden"
                    />
                  </label>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="flex w-full items-center justify-center gap-2 rounded-full bg-rose-700 py-2.5 text-sm font-bold text-white shadow-xs transition hover:bg-rose-800 disabled:opacity-60"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>Saving...</span>
                    </>
                  ) : (
                    <span>Publish Product</span>
                  )}
                </button>
              </form>
            </div>

            {/* Product List */}
            <div className="lg:col-span-2">
              <div className="rounded-2xl border border-stone-200 bg-white p-6 shadow-xs">
                <h2 className="mb-4 text-base font-bold text-stone-900">
                  Live Store Inventory
                </h2>
                {loading ? (
                  <p className="text-sm text-stone-500">Loading products...</p>
                ) : products.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-stone-200 p-8 text-center text-sm text-stone-500">
                    No products uploaded yet. Add your first item on the left!
                  </p>
                ) : (
                  <div className="divide-y divide-stone-100">
                    {products.map((prod) => (
                      <div
                        key={prod.id}
                        className="flex items-center justify-between gap-4 py-3.5"
                      >
                        <div className="flex items-center gap-3.5">
                          {prod.image_url ? (
                            <img
                              src={prod.image_url}
                              alt={prod.name}
                              className="h-14 w-14 rounded-xl border border-stone-200 object-cover"
                            />
                          ) : (
                            <div className="flex h-14 w-14 items-center justify-center rounded-xl bg-rose-50 text-xs font-bold text-rose-700">
                              No Img
                            </div>
                          )}
                          <div>
                            <p className="text-sm font-bold text-stone-900">
                              {prod.name}
                            </p>
                            <p className="text-xs text-stone-500">
                              {prod.category} • {prod.size} •{" "}
                              <span className="font-semibold text-stone-800">
                                ₵{Number(prod.price).toFixed(2)}
                              </span>
                            </p>
                          </div>
                        </div>

                        <button
                          onClick={() => handleDeleteProduct(prod.id)}
                          className="rounded-lg p-2 text-stone-400 hover:bg-red-50 hover:text-red-600"
                          title="Delete product"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        ) : (
          /* Orders Tab */
          <div className="rounded-2xl border border-stone-200 bg-white p-6 shadow-xs">
            <h2 className="mb-4 text-base font-bold text-stone-900">
              Customer Orders
            </h2>
            {loading ? (
              <p className="text-sm text-stone-500">Loading orders...</p>
            ) : orders.length === 0 ? (
              <p className="rounded-xl border border-dashed border-stone-200 p-8 text-center text-sm text-stone-500">
                No customer orders yet.
              </p>
            ) : (
              <div className="space-y-4">
                {orders.map((order) => (
                  <div
                    key={order.id}
                    className="rounded-xl border border-stone-200 p-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-100 pb-3">
                      <div>
                        <p className="text-sm font-bold text-stone-900">
                          {order.customer_name} •{" "}
                          <a
                            href={`tel:${order.customer_phone}`}
                            className="text-rose-700 underline"
                          >
                            {order.customer_phone}
                          </a>
                        </p>
                        <p className="text-xs text-stone-500">
                          Delivery: {order.delivery_address}
                        </p>
                      </div>

                      <div className="flex items-center gap-2">
                        <span className="text-sm font-extrabold text-stone-900">
                          ₵{Number(order.total_amount).toFixed(2)}
                        </span>
                        <select
                          value={order.status}
                          onChange={(e) =>
                            handleStatusChange(order.id, e.target.value)
                          }
                          className={`rounded-full px-3 py-1 text-xs font-bold focus:outline-none ${
                            order.status === "Delivered"
                              ? "bg-emerald-100 text-emerald-800"
                              : order.status === "Out for Delivery"
                              ? "bg-sky-100 text-sky-800"
                              : order.status === "Cancelled"
                              ? "bg-red-100 text-red-800"
                              : "bg-amber-100 text-amber-800"
                          }`}
                        >
                          {ORDER_STATUSES.map((st) => (
                            <option key={st} value={st}>
                              {st}
                            </option>
                          ))}
                        </select>
                        <button
                          onClick={() => handleDeleteOrder(order.id)}
                          className="rounded-lg p-1.5 text-stone-400 hover:bg-red-50 hover:text-red-600"
                          title="Delete order"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>

                    <ul className="mt-3 space-y-1 text-xs text-stone-700">
                      {order.items?.map((item, idx) => (
                        <li key={idx}>
                          • {item.quantity}x {item.name} (₵
                          {(Number(item.price) * item.quantity).toFixed(2)})
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
}