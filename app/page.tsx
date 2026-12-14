"use client";

import React, { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import { supabase } from "../lib/supabase";
import {
  ShoppingBag,
  Plus,
  Minus,
  Trash2,
  X,
  Search,
  Sparkles,
  CheckCircle2,
  MessageCircle,
  MapPin,
  ShieldCheck,
  Star,
  ArrowUpRight,
  ChevronRight,
  Send,
} from "lucide-react";
import {
  StoreFlyerModal,
  CustomerReceiptModal,
  CustomerReceiptData,
} from "../components/StoreFlyerAndReceipt";

interface Product {
  id: string;
  name: string;
  category: string;
  price: number;
  compare_price?: number | null;
  size: string;
  badge?: string | null;
  description?: string | null;
  image_url?: string | null;
  in_stock: boolean;
  stock_qty?: number | null;
  created_at?: string;
}

interface CartItem {
  id: string;
  name: string;
  price: number;
  size: string;
  image_url?: string | null;
  quantity: number;
  maxQty?: number | null;
}

interface ReviewItem {
  id: string;
  reviewer_name: string;
  location?: string | null;
  product_name?: string | null;
  rating: number;
  comment: string;
  approved: boolean;
  created_at?: string;
}

const CATEGORIES = [
  "All",
  "Box Perfumes",
  "Can Perfumes",
  "Facial Products",
  "Hair Growth Products",
  "Deodorants",
  "Shower Gel",
  "Pomade",
];

const DELIVERY_ZONES = [
  { label: "Central Cape Coast / Kotokuraba", fee: 15 },
  { label: "UCC / Ayensu / Apewosika", fee: 20 },
  { label: "Pedu / Abura / Ola", fee: 20 },
  { label: "Elmina / Moree / Outskirts", fee: 35 },
];

const PAYMENT_METHODS = [
  "MTN Mobile Money (MoMo)",
  "Cash / MoMo on Delivery",
];

const WHATSAPP_NUMBER = "233246487063";
const SAVED_CUSTOMER_KEY = "rm_pixel_glam_repeat_buyer_v1";

const FALLBACK_REVIEWS: ReviewItem[] = [
  {
    id: "rev-1",
    reviewer_name: "Akosua Mensah",
    location: "Kotokuraba, Cape Coast",
    product_name: "Lattafa Khamrah 100ml",
    rating: 5,
    comment:
      "Original scent and lasts all day! Delivered to Kotokuraba the same afternoon.",
    approved: true,
  },
  {
    id: "rev-2",
    reviewer_name: "Kwame Boateng",
    location: "UCC Campus",
    product_name: "Vitamin C Brightening Serum",
    rating: 5,
    comment:
      "My skin feels smoother and brighter after two weeks. Clean packaging and great service.",
    approved: true,
  },
  {
    id: "rev-3",
    reviewer_name: "Esi Quansah",
    location: "Pedu, Cape Coast",
    product_name: "Herbal Hair Growth Oil",
    rating: 5,
    comment:
      "Easy to order on WhatsApp and pay on delivery. Will definitely order again.",
    approved: true,
  },
];

export default function HomePage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedCategory, setSelectedCategory] = useState<string>("All");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [inStockOnly, setInStockOnly] = useState<boolean>(false);

  // Glam Bag & Checkout state
  const [cart, setCart] = useState<CartItem[]>([]);
  const [isBagOpen, setIsBagOpen] = useState<boolean>(false);
  const [customerName, setCustomerName] = useState<string>("");
  const [customerPhone, setCustomerPhone] = useState<string>("");
  const [deliveryZone, setDeliveryZone] = useState<string>(
    DELIVERY_ZONES[0].label
  );
  const [deliveryAddress, setDeliveryAddress] = useState<string>("");
  const [paymentMethod, setPaymentMethod] = useState<string>(
    PAYMENT_METHODS[0]
  );
  const [submittingOrder, setSubmittingOrder] = useState<boolean>(false);
  const [orderSuccess, setOrderSuccess] = useState<string | null>(null);
  const [orderError, setOrderError] = useState<string | null>(null);

  // Repeat-buyer auto-fill state
  const [isRepeatBuyerLoaded, setIsRepeatBuyerLoaded] =
    useState<boolean>(false);

  // Customer Receipt & Store Flyer state
  const [customerReceipt, setCustomerReceipt] =
    useState<CustomerReceiptData | null>(null);
  const [isFlyerOpen, setIsFlyerOpen] = useState<boolean>(false);

  // Quick view modal
  const [activeProduct, setActiveProduct] = useState<Product | null>(null);

  // Customer reviews state
  const [reviews, setReviews] = useState<ReviewItem[]>(FALLBACK_REVIEWS);
  const [reviewerName, setReviewerName] = useState<string>("");
  const [reviewerLocation, setReviewerLocation] = useState<string>("");
  const [reviewerProduct, setReviewerProduct] = useState<string>("");
  const [reviewerRating, setReviewerRating] = useState<number>(5);
  const [reviewerComment, setReviewerComment] = useState<string>("");
  const [submittingReview, setSubmittingReview] = useState<boolean>(false);
  const [reviewNotice, setReviewNotice] = useState<string | null>(null);

  // Toast notification
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 2800);
  };

  // Repeat-buyer auto-fill from localStorage on mount
  useEffect(() => {
    try {
      const raw = localStorage.getItem(SAVED_CUSTOMER_KEY);
      if (!raw) return;
      const saved = JSON.parse(raw);
      if (saved && typeof saved === "object") {
        if (saved.customerName) setCustomerName(String(saved.customerName));
        if (saved.customerPhone) setCustomerPhone(String(saved.customerPhone));
        if (
          saved.deliveryZone &&
          DELIVERY_ZONES.some((z) => z.label === saved.deliveryZone)
        ) {
          setDeliveryZone(String(saved.deliveryZone));
        }
        if (saved.deliveryAddress)
          setDeliveryAddress(String(saved.deliveryAddress));
        if (saved.customerName || saved.customerPhone) {
          setIsRepeatBuyerLoaded(true);
        }
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  useEffect(() => {
    let isMounted = true;

    async function fetchProducts() {
      setLoading(true);
      try {
        const { data, error } = await supabase
          .from("products")
          .select("*")
          .order("created_at", { ascending: false });

        if (!isMounted) return;
        if (!error && Array.isArray(data)) {
          setProducts(data);
        } else {
          setProducts([]);
        }
      } catch {
        if (isMounted) setProducts([]);
      } finally {
        if (isMounted) setLoading(false);
      }
    }

    async function fetchReviews() {
      try {
        const { data, error } = await supabase
          .from("reviews")
          .select("*")
          .eq("approved", true)
          .order("created_at", { ascending: false })
          .limit(12);

        if (!isMounted) return;
        if (!error && Array.isArray(data) && data.length > 0) {
          setReviews(data);
        }
      } catch {
        // keep fallback reviews if table isn't created yet
      }
    }

    fetchProducts();
    fetchReviews();

    return () => {
      isMounted = false;
    };
  }, []);

  const getProductMaxQty = (product: Product): number | null => {
    if (product.stock_qty !== null && product.stock_qty !== undefined) {
      return Math.max(0, Number(product.stock_qty));
    }
    return null;
  };

  const isProductAvailable = (product: Product): boolean => {
    if (!product.in_stock) return false;
    const maxQty = getProductMaxQty(product);
    if (maxQty !== null && maxQty <= 0) return false;
    return true;
  };

  const handleAddToCart = (product: Product) => {
    if (!isProductAvailable(product)) {
      showToast(`${product.name} is currently sold out`);
      return;
    }

    const maxQty = getProductMaxQty(product);

    setCart((prev) => {
      const existing = prev.find((item) => item.id === product.id);
      if (existing) {
        if (maxQty !== null && existing.quantity >= maxQty) {
          showToast(`Only ${maxQty} left in stock for ${product.name}`);
          return prev;
        }
        return prev.map((item) =>
          item.id === product.id
            ? { ...item, quantity: item.quantity + 1, maxQty }
            : item
        );
      }
      return [
        ...prev,
        {
          id: product.id,
          name: product.name,
          price: Number(product.price),
          size: product.size,
          image_url: product.image_url,
          quantity: 1,
          maxQty,
        },
      ];
    });

    showToast(`Added ${product.name} to Glam Bag`);
  };

  const handleUpdateQuantity = (id: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((item) => {
          if (item.id !== id) return item;
          const nextQty = item.quantity + delta;
          if (
            delta > 0 &&
            item.maxQty !== null &&
            item.maxQty !== undefined &&
            nextQty > item.maxQty
          ) {
            showToast(`Only ${item.maxQty} available in stock`);
            return item;
          }
          return { ...item, quantity: nextQty };
        })
        .filter((item) => item.quantity > 0)
    );
  };

  const handleRemoveItem = (id: string) => {
    setCart((prev) => prev.filter((item) => item.id !== id));
  };

  const handleClearSavedBuyerInfo = () => {
    try {
      localStorage.removeItem(SAVED_CUSTOMER_KEY);
    } catch {
      // ignore
    }
    setCustomerName("");
    setCustomerPhone("");
    setDeliveryAddress("");
    setIsRepeatBuyerLoaded(false);
    showToast("Cleared saved delivery info");
  };

  const totalCartCount = useMemo(
    () => cart.reduce((sum, item) => sum + item.quantity, 0),
    [cart]
  );

  const subtotal = useMemo(
    () =>
      cart.reduce((sum, item) => sum + Number(item.price) * item.quantity, 0),
    [cart]
  );

  const deliveryFee = useMemo(() => {
    if (cart.length === 0) return 0;
    const found = DELIVERY_ZONES.find((z) => z.label === deliveryZone);
    return found ? found.fee : 20;
  }, [cart.length, deliveryZone]);

  const grandTotal = subtotal + deliveryFee;

  const filteredProducts = useMemo(() => {
    return products.filter((product) => {
      const matchesCategory =
        selectedCategory === "All" || product.category === selectedCategory;
      const matchesStock = !inStockOnly || isProductAvailable(product);
      const q = searchQuery.trim().toLowerCase();
      const matchesSearch =
        !q ||
        product.name.toLowerCase().includes(q) ||
        product.category.toLowerCase().includes(q) ||
        (product.description &&
          product.description.toLowerCase().includes(q)) ||
        (product.size && product.size.toLowerCase().includes(q));

      return matchesCategory && matchesStock && matchesSearch;
    });
  }, [products, selectedCategory, inStockOnly, searchQuery]);

  const buildWhatsAppOrderUrl = (
    orderRefId?: string,
    itemsSnapshot?: CartItem[],
    subtotalSnapshot?: number,
    deliveryFeeSnapshot?: number,
    totalSnapshot?: number
  ) => {
    const activeItems = itemsSnapshot && itemsSnapshot.length > 0 ? itemsSnapshot : cart;
    const activeSubtotal =
      typeof subtotalSnapshot === "number" ? subtotalSnapshot : subtotal;
    const activeDelivery =
      typeof deliveryFeeSnapshot === "number" ? deliveryFeeSnapshot : deliveryFee;
    const activeTotal =
      typeof totalSnapshot === "number" ? totalSnapshot : grandTotal;

    const lines = activeItems.map(
      (item, idx) =>
        `${idx + 1}. ${item.name} (${item.size}) x${item.quantity} — ₵${(
          Number(item.price) * item.quantity
        ).toFixed(2)}`
    );

    const message = [
      `Hello RM Pixel & Glam! I would like to place an order${
        orderRefId ? ` (#${orderRefId.slice(0, 8).toUpperCase()})` : ""
      }:`,
      ``,
      ...lines,
      ``,
      `Items Subtotal: ₵${activeSubtotal.toFixed(2)}`,
      `Delivery (${deliveryZone}): ₵${activeDelivery.toFixed(2)}`,
      `Total: ₵${activeTotal.toFixed(2)}`,
      `Payment Method: ${paymentMethod}`,
      ``,
      `Customer Name: ${customerName || "N/A"}`,
      `Phone: ${customerPhone || "N/A"}`,
      `Landmark / Address: ${deliveryAddress || "N/A"}`,
    ].join("\n");

    return `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(message)}`;
  };

  const handleCheckoutSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setOrderError(null);
    setOrderSuccess(null);

    if (cart.length === 0) {
      setOrderError("Your Glam Bag is empty.");
      return;
    }

    if (!customerName.trim() || !customerPhone.trim() || !deliveryAddress.trim()) {
      setOrderError(
        "Please enter your name, phone number, and Cape Coast delivery landmark/address."
      );
      return;
    }

    const itemsSnapshot = cart.map((i) => ({ ...i }));
    const subtotalSnapshot = subtotal;
    const deliveryFeeSnapshot = deliveryFee;
    const totalSnapshot = grandTotal;
    const fullAddress = `${deliveryZone} — ${deliveryAddress.trim()}`;

    const orderPayload = {
      customer_name: customerName.trim(),
      customer_phone: customerPhone.trim(),
      delivery_address: fullAddress,
      items: itemsSnapshot.map((item) => ({
        id: item.id,
        name: item.name,
        price: Number(item.price),
        quantity: item.quantity,
      })),
      total_amount: totalSnapshot,
      delivery_fee: deliveryFeeSnapshot,
      payment_method: paymentMethod,
      status: "Pending",
    };

    setSubmittingOrder(true);
    let createdOrderId = `RM-${Date.now().toString().slice(-6)}`;

    try {
      const { data: insertedRows, error } = await supabase
        .from("orders")
        .insert([orderPayload])
        .select("id")
        .limit(1);

      if (error) {
        const { data: fallbackRows, error: fallbackError } = await supabase
          .from("orders")
          .insert([
            {
              customer_name: orderPayload.customer_name,
              customer_phone: orderPayload.customer_phone,
              delivery_address: orderPayload.delivery_address,
              items: orderPayload.items,
              total_amount: orderPayload.total_amount,
              status: orderPayload.status,
            },
          ])
          .select("id")
          .limit(1);

        if (fallbackError) {
          setOrderError(
            "Could not save order online right now. You can still send your order directly on WhatsApp below."
          );
          setSubmittingOrder(false);
          return;
        }
        if (fallbackRows?.[0]?.id) createdOrderId = String(fallbackRows[0].id);
      } else if (insertedRows?.[0]?.id) {
        createdOrderId = String(insertedRows[0].id);
      }

      // Decrement stock_qty safely if tracked
      for (const item of itemsSnapshot) {
        if (item.maxQty !== null && item.maxQty !== undefined) {
          const nextStock = Math.max(0, Number(item.maxQty) - item.quantity);
          await supabase
            .from("products")
            .update({
              stock_qty: nextStock,
              in_stock: nextStock > 0,
            })
            .eq("id", item.id);
        }
      }

      // Save repeat-buyer details in localStorage
      try {
        localStorage.setItem(
          SAVED_CUSTOMER_KEY,
          JSON.stringify({
            customerName: customerName.trim(),
            customerPhone: customerPhone.trim(),
            deliveryZone,
            deliveryAddress: deliveryAddress.trim(),
          })
        );
        setIsRepeatBuyerLoaded(true);
      } catch {
        // ignore
      }

      // Open downloadable & printable customer receipt
      setCustomerReceipt({
        orderId: createdOrderId,
        createdAt: new Date().toLocaleString("en-GB", {
          day: "2-digit",
          month: "short",
          year: "numeric",
          hour: "2-digit",
          minute: "2-digit",
        }),
        customerName: customerName.trim(),
        customerPhone: customerPhone.trim(),
        deliveryZone,
        deliveryAddress: deliveryAddress.trim(),
        paymentMethod,
        items: itemsSnapshot.map((item) => ({
          name: item.name,
          price: Number(item.price),
          quantity: item.quantity,
        })),
        subtotal: subtotalSnapshot,
        deliveryFee: deliveryFeeSnapshot,
        totalAmount: totalSnapshot,
      });

      setOrderSuccess(
        "Order received! Your receipt is ready to download or print."
      );
      setCart([]);
      setIsBagOpen(false);
    } catch {
      setOrderError(
        "Network issue while submitting order. Please try again or order via WhatsApp."
      );
    } finally {
      setSubmittingOrder(false);
    }
  };

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setReviewNotice(null);

    if (!reviewerName.trim() || !reviewerComment.trim()) {
      setReviewNotice("Please enter your name and review comment.");
      return;
    }

    setSubmittingReview(true);
    try {
      const payload = {
        reviewer_name: reviewerName.trim(),
        location: reviewerLocation.trim() || "Cape Coast",
        product_name: reviewerProduct.trim() || null,
        rating: reviewerRating,
        comment: reviewerComment.trim(),
        approved: true,
      };

      const { data, error } = await supabase
        .from("reviews")
        .insert([payload])
        .select("*")
        .limit(1);

      if (!error && data && data[0]) {
        setReviews((prev) => [data[0], ...prev]);
      } else {
        setReviews((prev) => [
          {
            id: `local-${Date.now()}`,
            ...payload,
          },
          ...prev,
        ]);
      }

      setReviewerName("");
      setReviewerLocation("");
      setReviewerProduct("");
      setReviewerRating(5);
      setReviewerComment("");
      setReviewNotice("Thank you! Your review has been posted.");
    } catch {
      setReviewNotice("Could not submit review right now.");
    } finally {
      setSubmittingReview(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FAF8F5] pb-24 text-stone-900 md:pb-0">
      {/* Toast Banner */}
      {toastMessage && (
        <div className="fixed bottom-20 left-4 right-4 z-50 mx-auto flex max-w-sm items-center justify-center gap-2 rounded-full bg-stone-900 px-4 py-2.5 text-xs font-bold text-white shadow-xl md:bottom-5">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-rose-400" />
          <span className="truncate">{toastMessage}</span>
        </div>
      )}

      {/* Top Navigation Bar */}
      <header className="sticky top-0 z-30 border-b border-stone-200/80 bg-[#FAF8F5]/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3.5 sm:px-6 lg:px-8">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-rose-700 to-stone-950 text-xs font-extrabold tracking-wider text-white shadow-sm">
              RM
            </div>
            <div>
              <span className="block text-base font-extrabold tracking-tight text-stone-900 sm:text-lg">
                RM Pixel &amp; Glam
              </span>
              <span className="block text-[11px] font-medium text-stone-500">
                Perfumes • Skincare • Beauty Essentials
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setIsFlyerOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-full border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-extrabold text-rose-800 transition hover:bg-rose-100"
              title="Download or share store flyer on WhatsApp, Facebook & TikTok"
            >
              <Sparkles className="h-3.5 w-3.5 text-rose-700" />
              <span className="hidden sm:inline">Store Flyer</span>
              <span className="sm:hidden">Flyer</span>
            </button>

            <Link
              href="/admin"
              className="hidden rounded-full border border-stone-200 bg-white px-3.5 py-2 text-xs font-bold text-stone-700 transition hover:border-rose-300 hover:text-rose-700 sm:inline-flex"
            >
              Admin
            </Link>

            <button
              type="button"
              onClick={() => setIsBagOpen(true)}
              className="relative inline-flex items-center gap-2 rounded-full bg-rose-700 px-4 py-2.5 text-xs font-extrabold text-white shadow-sm transition hover:bg-rose-800 sm:text-sm"
            >
              <ShoppingBag className="h-4 w-4" />
              <span>Glam Bag</span>
              {totalCartCount > 0 && (
                <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-white px-1.5 text-[11px] font-extrabold text-rose-800">
                  {totalCartCount}
                </span>
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative overflow-hidden border-b border-stone-200/70 bg-gradient-to-b from-rose-50/70 via-[#FAF8F5] to-[#FAF8F5]">
        <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 sm:py-14 lg:px-8">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-rose-100/80 px-3.5 py-1 text-xs font-bold text-rose-800">
              <Sparkles className="h-3.5 w-3.5" />
              <span>Curated Scents &amp; Daily Glow Essentials</span>
            </div>

            <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-stone-900 sm:text-5xl">
              Signature Fragrances &amp; Radiant Skin,{" "}
              <span className="text-rose-700">Delivered with Care.</span>
            </h1>

            <p className="mt-4 text-sm leading-relaxed text-stone-600 sm:text-base">
              Explore authentic box &amp; can perfumes, nourishing facial care,
              hair growth oils, deodorants, shower gels, and pomades—built for
              effortless everyday luxury.
            </p>

            <div className="mt-6 flex flex-wrap items-center gap-3">
              <a
                href="#catalog"
                className="inline-flex items-center gap-2 rounded-full bg-stone-900 px-6 py-3 text-xs font-extrabold text-white shadow-sm transition hover:bg-rose-700 sm:text-sm"
              >
                <span>Shop Collection</span>
                <ChevronRight className="h-4 w-4" />
              </a>

              <button
                type="button"
                onClick={() => setIsFlyerOpen(true)}
                className="inline-flex items-center gap-2 rounded-full border border-stone-300 bg-white px-5 py-3 text-xs font-extrabold text-stone-800 shadow-2xs transition hover:border-rose-300 hover:text-rose-700 sm:text-sm"
              >
                <Sparkles className="h-4 w-4 text-rose-700" />
                <span>Download &amp; Share Flyer</span>
              </button>

              <div className="inline-flex items-center gap-1.5 px-2 py-2 text-xs font-semibold text-stone-500">
                <MapPin className="h-3.5 w-3.5 text-rose-700" />
                <span>Cape Coast Delivery &amp; MoMo / Pay on Delivery</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Catalog Section */}
      <main
        id="catalog"
        className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-10 lg:px-8"
      >
        {orderSuccess && (
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3.5 text-xs font-bold text-emerald-900 sm:text-sm">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-700" />
              <span>{orderSuccess}</span>
            </div>
            {customerReceipt && (
              <button
                type="button"
                onClick={() => setCustomerReceipt(customerReceipt)}
                className="rounded-full bg-emerald-700 px-3.5 py-1.5 text-xs font-extrabold text-white hover:bg-emerald-800"
              >
                View Receipt
              </button>
            )}
          </div>
        )}

        {/* Search & Category Filter Bar */}
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative w-full sm:w-80">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search perfumes, serums, hair oil..."
                className="w-full rounded-full border border-stone-200 bg-white py-2.5 pl-10 pr-4 text-sm text-stone-900 placeholder-stone-400 shadow-2xs transition focus:border-rose-400 focus:outline-none"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-1 text-stone-400 hover:text-stone-700"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={() => setInStockOnly((prev) => !prev)}
              className={`rounded-full border px-3.5 py-2 text-xs font-extrabold transition ${
                inStockOnly
                  ? "border-emerald-700 bg-emerald-700 text-white"
                  : "border-stone-200 bg-white text-stone-700 hover:border-rose-300"
              }`}
            >
              In Stock Only
            </button>
          </div>

          <div className="flex items-center gap-2 overflow-x-auto pb-1 md:pb-0">
            {CATEGORIES.map((category) => {
              const active = selectedCategory === category;
              return (
                <button
                  key={category}
                  type="button"
                  onClick={() => setSelectedCategory(category)}
                  className={`shrink-0 rounded-full px-4 py-2 text-xs font-bold transition sm:text-sm ${
                    active
                      ? "bg-rose-700 text-white shadow-xs"
                      : "border border-stone-200 bg-white text-stone-700 hover:border-rose-300 hover:text-rose-700"
                  }`}
                >
                  {category}
                </button>
              );
            })}
          </div>
        </div>

        {/* Product Grid */}
        {loading ? (
          <div className="mt-8 grid grid-cols-2 gap-4 sm:gap-6 lg:grid-cols-4">
            {Array.from({ length: 8 }).map((_, idx) => (
              <div
                key={idx}
                className="animate-pulse rounded-3xl border border-stone-200/80 bg-white p-3.5"
              >
                <div className="aspect-square w-full rounded-2xl bg-stone-200/70" />
                <div className="mt-3.5 h-3 w-20 rounded bg-stone-200/70" />
                <div className="mt-2 h-4 w-3/4 rounded bg-stone-200/70" />
                <div className="mt-4 h-9 w-full rounded-full bg-stone-200/70" />
              </div>
            ))}
          </div>
        ) : filteredProducts.length === 0 ? (
          <div className="mt-10 rounded-3xl border border-dashed border-stone-300 bg-white p-12 text-center">
            <p className="text-base font-bold text-stone-800">
              No products found
            </p>
            <p className="mt-1 text-sm text-stone-500">
              Try clearing your search or switching to another category.
            </p>
            <button
              type="button"
              onClick={() => {
                setSelectedCategory("All");
                setSearchQuery("");
                setInStockOnly(false);
              }}
              className="mt-4 rounded-full bg-rose-700 px-5 py-2.5 text-xs font-extrabold text-white hover:bg-rose-800"
            >
              Reset Filters
            </button>
          </div>
        ) : (
          <div className="mt-8 grid grid-cols-2 gap-4 sm:gap-6 lg:grid-cols-4">
            {filteredProducts.map((product) => {
              const available = isProductAvailable(product);
              const maxQty = getProductMaxQty(product);
              const hasDiscount =
                product.compare_price !== null &&
                product.compare_price !== undefined &&
                Number(product.compare_price) > Number(product.price);

              return (
                <article
                  key={product.id}
                  className="group flex flex-col justify-between rounded-3xl border border-stone-200/80 bg-white p-3.5 shadow-2xs transition duration-200 hover:-translate-y-0.5 hover:border-rose-200 hover:shadow-md sm:p-4"
                >
                  <div>
                    <div
                      onClick={() => setActiveProduct(product)}
                      className="relative aspect-square w-full cursor-pointer overflow-hidden rounded-2xl bg-rose-50/60"
                    >
                      {product.image_url ? (
                        <img
                          src={product.image_url}
                          alt={product.name}
                          className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                        />
                      ) : (
                        <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-rose-100 via-amber-50 to-stone-100 p-4 text-center">
                          <span className="text-xs font-extrabold uppercase tracking-widest text-rose-800">
                            RM Pixel &amp; Glam
                          </span>
                          <span className="mt-1 line-clamp-2 text-xs font-semibold text-stone-600">
                            {product.category}
                          </span>
                        </div>
                      )}

                      {product.badge && (
                        <span className="absolute left-2.5 top-2.5 rounded-full bg-stone-900/85 px-2.5 py-1 text-[10px] font-bold tracking-wide text-white backdrop-blur-xs">
                          {product.badge}
                        </span>
                      )}

                      {!available && (
                        <span className="absolute right-2.5 top-2.5 rounded-full bg-red-600/90 px-2.5 py-1 text-[10px] font-bold text-white">
                          Sold Out
                        </span>
                      )}
                    </div>

                    <div className="mt-3.5 flex items-center justify-between gap-2 text-[11px] font-semibold text-stone-500">
                      <span className="truncate">{product.category}</span>
                      <span className="shrink-0 rounded-md bg-stone-100 px-2 py-0.5 text-stone-700">
                        {product.size}
                      </span>
                    </div>

                    <h2
                      onClick={() => setActiveProduct(product)}
                      className="mt-1.5 line-clamp-1 cursor-pointer text-sm font-extrabold text-stone-900 transition group-hover:text-rose-700 sm:text-base"
                    >
                      {product.name}
                    </h2>

                    {product.description && (
                      <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-stone-500">
                        {product.description}
                      </p>
                    )}

                    {available &&
                      maxQty !== null &&
                      maxQty > 0 &&
                      maxQty <= 3 && (
                        <p className="mt-1.5 text-[11px] font-extrabold text-amber-700">
                          Only {maxQty} left in stock
                        </p>
                      )}
                  </div>

                  <div className="mt-4 pt-2">
                    <div className="mb-3 flex items-baseline gap-2">
                      <span className="text-base font-extrabold text-stone-900 sm:text-lg">
                        ₵{Number(product.price).toFixed(2)}
                      </span>
                      {hasDiscount && (
                        <span className="text-xs font-medium text-stone-400 line-through">
                          ₵{Number(product.compare_price).toFixed(2)}
                        </span>
                      )}
                    </div>

                    <button
                      type="button"
                      disabled={!available}
                      onClick={() => handleAddToCart(product)}
                      className={`inline-flex w-full items-center justify-center gap-1.5 rounded-full py-2.5 text-xs font-extrabold transition sm:text-sm ${
                        available
                          ? "bg-rose-700 text-white hover:bg-rose-800 active:scale-[0.99]"
                          : "cursor-not-allowed bg-stone-200 text-stone-500"
                      }`}
                    >
                      <Plus className="h-4 w-4" />
                      <span>{available ? "Add to Bag" : "Sold Out"}</span>
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}

        {/* Customer Reviews & Feedback Section */}
        <section
          id="reviews"
          className="mt-14 rounded-3xl border border-stone-200/80 bg-white p-5 shadow-2xs sm:p-8"
        >
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
            <div className="lg:col-span-7">
              <div className="flex items-center gap-2 text-rose-700">
                <Star className="h-4 w-4 fill-amber-400 text-amber-400" />
                <span className="text-xs font-extrabold uppercase tracking-wider">
                  Customer Reviews
                </span>
              </div>
              <h2 className="mt-1 text-xl font-extrabold text-stone-900 sm:text-2xl">
                Loved by Shoppers in Cape Coast
              </h2>
              <p className="mt-1 text-xs text-stone-500 sm:text-sm">
                Real feedback from customers who ordered perfumes, skincare, and
                hair care from RM Pixel &amp; Glam.
              </p>

              <div className="mt-5 grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                {reviews.map((rev) => (
                  <div
                    key={rev.id}
                    className="rounded-2xl border border-stone-200/80 bg-[#FAF8F5] p-4"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-0.5">
                        {Array.from({ length: 5 }).map((_, i) => (
                          <Star
                            key={i}
                            className={`h-3.5 w-3.5 ${
                              i < Number(rev.rating || 5)
                                ? "fill-amber-400 text-amber-400"
                                : "text-stone-300"
                            }`}
                          />
                        ))}
                      </div>
                      {rev.product_name && (
                        <span className="truncate text-[10px] font-bold text-rose-700">
                          {rev.product_name}
                        </span>
                      )}
                    </div>

                    <p className="mt-2.5 text-xs leading-relaxed text-stone-700">
                      &ldquo;{rev.comment}&rdquo;
                    </p>

                    <p className="mt-3 text-xs font-extrabold text-stone-900">
                      {rev.reviewer_name}
                      {rev.location ? (
                        <span className="font-semibold text-stone-500">
                          {" "}
                          • {rev.location}
                        </span>
                      ) : null}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            {/* Leave a Review Form */}
            <div className="lg:col-span-5">
              <div className="rounded-2xl border border-stone-200 bg-[#FAF8F5] p-5">
                <h3 className="text-base font-extrabold text-stone-900">
                  Leave a Review
                </h3>
                <p className="mt-0.5 text-xs text-stone-500">
                  Share your experience with your scent, skincare, or delivery.
                </p>

                <form onSubmit={handleReviewSubmit} className="mt-4 space-y-3">
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-xs font-bold text-stone-700">
                        Your Name *
                      </label>
                      <input
                        type="text"
                        required
                        value={reviewerName}
                        onChange={(e) => setReviewerName(e.target.value)}
                        placeholder="e.g., Ama Mensah"
                        className="w-full rounded-xl border border-stone-200 bg-white px-3 py-2 text-xs focus:border-rose-500 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-bold text-stone-700">
                        Area / Location
                      </label>
                      <input
                        type="text"
                        value={reviewerLocation}
                        onChange={(e) => setReviewerLocation(e.target.value)}
                        placeholder="e.g., UCC, Cape Coast"
                        className="w-full rounded-xl border border-stone-200 bg-white px-3 py-2 text-xs focus:border-rose-500 focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-xs font-bold text-stone-700">
                        Item Bought (Optional)
                      </label>
                      <input
                        type="text"
                        value={reviewerProduct}
                        onChange={(e) => setReviewerProduct(e.target.value)}
                        placeholder="e.g., Lattafa Khamrah"
                        className="w-full rounded-xl border border-stone-200 bg-white px-3 py-2 text-xs focus:border-rose-500 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-bold text-stone-700">
                        Rating
                      </label>
                      <select
                        value={reviewerRating}
                        onChange={(e) =>
                          setReviewerRating(Number(e.target.value))
                        }
                        className="w-full rounded-xl border border-stone-200 bg-white px-3 py-2 text-xs font-bold focus:border-rose-500 focus:outline-none"
                      >
                        <option value={5}>5 Stars — Excellent</option>
                        <option value={4}>4 Stars — Very Good</option>
                        <option value={3}>3 Stars — Good</option>
                        <option value={2}>2 Stars — Fair</option>
                        <option value={1}>1 Star — Poor</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-bold text-stone-700">
                      Your Comment *
                    </label>
                    <textarea
                      rows={3}
                      required
                      value={reviewerComment}
                      onChange={(e) => setReviewerComment(e.target.value)}
                      placeholder="How was the fragrance, packaging, or delivery?"
                      className="w-full rounded-xl border border-stone-200 bg-white px-3 py-2 text-xs focus:border-rose-500 focus:outline-none"
                    />
                  </div>

                  {reviewNotice && (
                    <p className="rounded-xl bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-800">
                      {reviewNotice}
                    </p>
                  )}

                  <button
                    type="submit"
                    disabled={submittingReview}
                    className="inline-flex w-full items-center justify-center gap-1.5 rounded-full bg-stone-900 py-2.5 text-xs font-extrabold text-white transition hover:bg-rose-700 disabled:opacity-60"
                  >
                    <Send className="h-3.5 w-3.5" />
                    <span>
                      {submittingReview ? "Posting..." : "Submit Review"}
                    </span>
                  </button>
                </form>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="mt-10 border-t border-stone-200 bg-white">
        <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-4 px-4 py-8 text-xs text-stone-500 sm:flex-row sm:items-center sm:px-6 lg:px-8">
          <div>
            <p className="font-extrabold text-stone-800">RM Pixel &amp; Glam</p>
            <p className="mt-0.5">
              Authentic perfumes, facial skincare, hair care &amp; daily glam
              essentials in Cape Coast.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-4">
            <button
              type="button"
              onClick={() => setIsFlyerOpen(true)}
              className="inline-flex items-center gap-1 font-bold text-rose-700 hover:underline"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>Share Store Flyer</span>
            </button>
            <a
              href={`https://wa.me/${WHATSAPP_NUMBER}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 font-bold text-emerald-700 hover:underline"
            >
              <span>WhatsApp Concierge</span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </a>
            <Link
              href="/admin"
              className="font-bold text-stone-700 hover:text-rose-700"
            >
              Admin Dashboard
            </Link>
          </div>
        </div>
      </footer>

      {/* Floating Mobile Glam Bag Bar */}
      {totalCartCount > 0 && !isBagOpen && (
        <div className="fixed bottom-4 left-4 right-4 z-40 md:hidden">
          <button
            type="button"
            onClick={() => setIsBagOpen(true)}
            className="flex w-full items-center justify-between rounded-full bg-stone-950 px-5 py-3.5 text-white shadow-2xl ring-1 ring-rose-400/40 transition active:scale-[0.99]"
          >
            <div className="flex items-center gap-2.5">
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-rose-600 text-xs font-extrabold text-white">
                {totalCartCount}
              </span>
              <span className="text-xs font-extrabold tracking-wide">
                View Glam Bag
              </span>
            </div>
            <span className="text-sm font-extrabold text-rose-300">
              ₵{subtotal.toFixed(2)} →
            </span>
          </button>
        </div>
      )}

      {/* Product Quick-View Modal */}
      {activeProduct && (
        <div
          onClick={() => setActiveProduct(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-lg overflow-hidden rounded-3xl bg-white shadow-2xl"
          >
            <button
              type="button"
              onClick={() => setActiveProduct(null)}
              className="absolute right-3.5 top-3.5 z-10 rounded-full bg-white/90 p-2 text-stone-700 shadow-xs hover:bg-white"
            >
              <X className="h-4 w-4" />
            </button>

            <div className="aspect-square max-h-80 w-full bg-rose-50">
              {activeProduct.image_url ? (
                <img
                  src={activeProduct.image_url}
                  alt={activeProduct.name}
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-rose-100 to-amber-50 text-sm font-extrabold text-rose-800">
                  RM Pixel &amp; Glam
                </div>
              )}
            </div>

            <div className="p-5 sm:p-6">
              <div className="flex items-center justify-between text-xs font-bold text-rose-700">
                <span>{activeProduct.category}</span>
                <span className="rounded-full bg-stone-100 px-2.5 py-0.5 text-stone-700">
                  {activeProduct.size}
                </span>
              </div>

              <h3 className="mt-1.5 text-xl font-extrabold text-stone-900">
                {activeProduct.name}
              </h3>

              <div className="mt-2 flex items-baseline gap-2.5">
                <span className="text-xl font-extrabold text-stone-900">
                  ₵{Number(activeProduct.price).toFixed(2)}
                </span>
                {activeProduct.compare_price &&
                  Number(activeProduct.compare_price) >
                    Number(activeProduct.price) && (
                    <span className="text-sm text-stone-400 line-through">
                      ₵{Number(activeProduct.compare_price).toFixed(2)}
                    </span>
                  )}
              </div>

              {activeProduct.description && (
                <p className="mt-3 text-sm leading-relaxed text-stone-600">
                  {activeProduct.description}
                </p>
              )}

              <div className="mt-5 flex gap-3">
                <button
                  type="button"
                  disabled={!isProductAvailable(activeProduct)}
                  onClick={() => {
                    handleAddToCart(activeProduct);
                    setActiveProduct(null);
                  }}
                  className="flex-1 rounded-full bg-rose-700 py-3 text-sm font-extrabold text-white transition hover:bg-rose-800 disabled:cursor-not-allowed disabled:bg-stone-300"
                >
                  {isProductAvailable(activeProduct)
                    ? "Add to Glam Bag"
                    : "Sold Out"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Slide-Over Glam Bag & Checkout Drawer */}
      {isBagOpen && (
        <div
          onClick={() => setIsBagOpen(false)}
          className="fixed inset-0 z-50 flex justify-end bg-black/45 backdrop-blur-xs"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="flex h-full w-full max-w-md flex-col bg-white shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-stone-200 px-5 py-4">
              <div className="flex items-center gap-2">
                <ShoppingBag className="h-5 w-5 text-rose-700" />
                <h2 className="text-base font-extrabold text-stone-900">
                  Your Glam Bag ({totalCartCount})
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setIsBagOpen(false)}
                className="rounded-full p-1.5 text-stone-500 hover:bg-stone-100 hover:text-stone-800"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-5 py-4">
              {cart.length === 0 ? (
                <div className="flex h-64 flex-col items-center justify-center text-center">
                  <ShoppingBag className="h-10 w-10 text-stone-300" />
                  <p className="mt-3 text-sm font-bold text-stone-700">
                    Your Glam Bag is empty
                  </p>
                  <p className="mt-1 text-xs text-stone-500">
                    Add perfumes, skincare, or beauty items to get started.
                  </p>
                </div>
              ) : (
                <>
                  <div className="space-y-3.5">
                    {cart.map((item) => (
                      <div
                        key={item.id}
                        className="flex items-center gap-3 rounded-2xl border border-stone-200/80 bg-[#FAF8F5] p-3"
                      >
                        <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-rose-100/70">
                          {item.image_url ? (
                            <img
                              src={item.image_url}
                              alt={item.name}
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            <span className="text-[10px] font-extrabold text-rose-800">
                              RM
                            </span>
                          )}
                        </div>

                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-extrabold text-stone-900">
                            {item.name}
                          </p>
                          <p className="text-xs text-stone-500">
                            {item.size} • ₵{Number(item.price).toFixed(2)} each
                          </p>

                          <div className="mt-2 flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => handleUpdateQuantity(item.id, -1)}
                              className="flex h-7 w-7 items-center justify-center rounded-full border border-stone-300 bg-white text-stone-700 hover:border-rose-400"
                            >
                              <Minus className="h-3.5 w-3.5" />
                            </button>
                            <span className="min-w-5 text-center text-xs font-extrabold">
                              {item.quantity}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleUpdateQuantity(item.id, 1)}
                              className="flex h-7 w-7 items-center justify-center rounded-full border border-stone-300 bg-white text-stone-700 hover:border-rose-400"
                            >
                              <Plus className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleRemoveItem(item.id)}
                              className="ml-auto rounded-full p-1.5 text-stone-400 hover:bg-red-50 hover:text-red-600"
                              title="Remove item"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Checkout Form */}
                  <form
                    id="checkout-form"
                    onSubmit={handleCheckoutSubmit}
                    className="mt-6 space-y-3 border-t border-stone-200 pt-5"
                  >
                    <div className="flex items-center justify-between">
                      <h3 className="text-sm font-extrabold text-stone-900">
                        Delivery &amp; Order Details
                      </h3>
                      {isRepeatBuyerLoaded && (
                        <button
                          type="button"
                          onClick={handleClearSavedBuyerInfo}
                          className="text-[11px] font-bold text-rose-700 underline hover:text-rose-800"
                        >
                          Clear saved info
                        </button>
                      )}
                    </div>

                    {isRepeatBuyerLoaded && (
                      <p className="rounded-xl bg-amber-50 px-3 py-1.5 text-[11px] font-bold text-amber-950">
                        Welcome back! Your saved Cape Coast details were
                        auto-filled.
                      </p>
                    )}

                    <div>
                      <label className="mb-1 block text-xs font-bold text-stone-700">
                        Full Name *
                      </label>
                      <input
                        type="text"
                        required
                        value={customerName}
                        onChange={(e) => setCustomerName(e.target.value)}
                        placeholder="e.g., Akosua Mensah"
                        className="w-full rounded-xl border border-stone-200 px-3.5 py-2.5 text-sm focus:border-rose-500 focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-bold text-stone-700">
                        Phone / WhatsApp Number *
                      </label>
                      <input
                        type="tel"
                        required
                        value={customerPhone}
                        onChange={(e) => setCustomerPhone(e.target.value)}
                        placeholder="e.g., 024 000 0000"
                        className="w-full rounded-xl border border-stone-200 px-3.5 py-2.5 text-sm focus:border-rose-500 focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-bold text-stone-700">
                        Cape Coast Delivery Zone *
                      </label>
                      <select
                        value={deliveryZone}
                        onChange={(e) => setDeliveryZone(e.target.value)}
                        className="w-full rounded-xl border border-stone-200 bg-white px-3.5 py-2.5 text-sm font-semibold focus:border-rose-500 focus:outline-none"
                      >
                        {DELIVERY_ZONES.map((z) => (
                          <option key={z.label} value={z.label}>
                            {z.label} (+₵{z.fee.toFixed(2)})
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-bold text-stone-700">
                        Landmark / Hostel / House No. *
                      </label>
                      <textarea
                        rows={2}
                        required
                        value={deliveryAddress}
                        onChange={(e) => setDeliveryAddress(e.target.value)}
                        placeholder="e.g., Near Palace / Valco Hall / Kotokuraba market"
                        className="w-full rounded-xl border border-stone-200 px-3.5 py-2.5 text-sm focus:border-rose-500 focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-bold text-stone-700">
                        Payment Preference
                      </label>
                      <select
                        value={paymentMethod}
                        onChange={(e) => setPaymentMethod(e.target.value)}
                        className="w-full rounded-xl border border-stone-200 bg-white px-3.5 py-2.5 text-sm font-semibold focus:border-rose-500 focus:outline-none"
                      >
                        {PAYMENT_METHODS.map((pm) => (
                          <option key={pm} value={pm}>
                            {pm}
                          </option>
                        ))}
                      </select>
                    </div>

                    {orderError && (
                      <p className="rounded-xl bg-red-50 px-3 py-2 text-xs font-semibold text-red-700">
                        {orderError}
                      </p>
                    )}
                  </form>
                </>
              )}
            </div>

            {cart.length > 0 && (
              <div className="border-t border-stone-200 bg-stone-50 px-5 py-4">
                <div className="space-y-1 text-xs text-stone-600">
                  <div className="flex justify-between">
                    <span>Items Subtotal</span>
                    <span className="font-bold text-stone-800">
                      ₵{subtotal.toFixed(2)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span>Delivery ({deliveryZone})</span>
                    <span className="font-bold text-stone-800">
                      ₵{deliveryFee.toFixed(2)}
                    </span>
                  </div>
                </div>

                <div className="mt-2 flex items-center justify-between border-t border-stone-200 pt-2">
                  <span className="text-sm font-bold text-stone-700">
                    Total
                  </span>
                  <span className="text-lg font-extrabold text-stone-900">
                    ₵{grandTotal.toFixed(2)}
                  </span>
                </div>

                <button
                  type="submit"
                  form="checkout-form"
                  disabled={submittingOrder}
                  className="mt-3 w-full rounded-full bg-rose-700 py-3 text-sm font-extrabold text-white shadow-sm transition hover:bg-rose-800 disabled:opacity-60"
                >
                  {submittingOrder ? "Placing Order..." : "Place Order"}
                </button>

                <a
                  href={buildWhatsAppOrderUrl()}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-2 inline-flex w-full items-center justify-center gap-2 rounded-full border border-emerald-600 bg-emerald-50 py-2.5 text-xs font-extrabold text-emerald-900 transition hover:bg-emerald-100"
                >
                  <MessageCircle className="h-4 w-4 text-emerald-700" />
                  <span>Order via WhatsApp Instead</span>
                </a>

                <p className="mt-2.5 flex items-center justify-center gap-1.5 text-[11px] text-stone-500">
                  <ShieldCheck className="h-3.5 w-3.5 text-rose-700" />
                  <span>Direct order confirmation &amp; instant receipt</span>
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Official Store Flyer Modal (Download + WhatsApp / Facebook / TikTok) */}
      <StoreFlyerModal
        isOpen={isFlyerOpen}
        onClose={() => setIsFlyerOpen(false)}
      />

      {/* Customer Receipt Modal (Download PNG + Print/PDF + WhatsApp) */}
      <CustomerReceiptModal
        receipt={customerReceipt}
        onClose={() => setCustomerReceipt(null)}
      />
    </div>
  );
}