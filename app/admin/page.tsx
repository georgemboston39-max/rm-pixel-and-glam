"use client";

import React, { useState, useEffect, useCallback, useMemo } from "react";
import Link from "next/link";
import { supabase } from "../../lib/supabase";
import {
  Plus,
  Minus,
  Pencil,
  Trash2,
  Package,
  ShoppingBag,
  Image as ImageIcon,
  CheckCircle2,
  X,
  ArrowLeft,
  RefreshCw,
  Loader2,
  ExternalLink,
  Search,
  Lock,
  LogOut,
  Eye,
  EyeOff,
  ShieldCheck,
  KeyRound,
  MessageCircle,
  Send,
  Copy,
  RotateCcw,
  Download,
  AlertTriangle,
  Clock,
  CreditCard,
  Truck,
  Users,
  Calendar,
  Star,
  Printer,
  ClipboardList,
  Megaphone,
  BadgeCheck,
} from "lucide-react";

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

interface OrderItem {
  id?: string;
  name: string;
  price: number;
  quantity: number;
}

interface OrderRecord {
  id: string;
  customer_name: string;
  customer_phone: string;
  delivery_address: string;
  items: OrderItem[];
  total_amount: number;
  delivery_fee?: number | null;
  payment_method?: string | null;
  status: string;
  created_at: string;
}

interface ReviewRecord {
  id: string;
  reviewer_name: string;
  location?: string | null;
  product_name?: string | null;
  rating: number;
  comment: string;
  approved: boolean;
  created_at?: string;
}

interface CustomerSummary {
  phoneKey: string;
  displayPhone: string;
  name: string;
  orderCount: number;
  deliveredCount: number;
  totalSpent: number;
  lastOrderDate: string;
  lastAddress: string;
}

type SalesPeriod = "today" | "week" | "month" | "all";
type AdminTab = "products" | "orders" | "customers" | "reviews";

const DEFAULT_ADMIN_PIN = process.env.NEXT_PUBLIC_ADMIN_PASSCODE || "2468";
const ADMIN_WHATSAPP_E164 = "233246487063";
const RECOVERY_PHONE_DIGITS = "0246487063";
const PIN_HASH_STORAGE_KEY = "rm_pixel_glam_admin_pin_hash_v2";
const LEGACY_PIN_STORAGE_KEY = "rm_pixel_glam_admin_passcode_v1";
const AUTH_SESSION_KEY = "rm_pixel_glam_admin_unlocked_v1";
const ADMIN_SETTINGS_ID = "rm_pixel_glam";
const PIN_HASH_SALT = "rm-pixel-glam-salt-2026";
const OTP_TTL_MS = 5 * 60 * 1000;
const LOW_STOCK_THRESHOLD = 3;

const ADMIN_CATEGORIES = [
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
  "Confirmed",
  "Out for Delivery",
  "Delivered",
  "Cancelled",
];

const STORAGE_BUCKET = "product-images";

const emptyFormState = {
  name: "",
  category: "Box Perfumes",
  price: "",
  compare_price: "",
  size: "",
  badge: "",
  description: "",
  image_url: "",
  stock_qty: "10",
  in_stock: true,
};

async function hashPin(rawPin: string): Promise<string> {
  const clean = rawPin.trim();
  if (typeof window !== "undefined" && window.crypto?.subtle) {
    const encoder = new TextEncoder();
    const data = encoder.encode(`${PIN_HASH_SALT}:${clean}`);
    const digest = await window.crypto.subtle.digest("SHA-256", data);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
  }
  return clean;
}

function normalizeGhanaPhone(input: string): string {
  const digits = input.replace(/\D/g, "");
  if (digits.startsWith("233") && digits.length === 12) {
    return "0" + digits.slice(3);
  }
  return digits;
}

function toWhatsAppPhone(rawPhone: string): string {
  const digits = rawPhone.replace(/\D/g, "");
  if (digits.startsWith("0") && digits.length === 10) {
    return "233" + digits.slice(1);
  }
  return digits;
}

function generateSixDigitOtp(): string {
  const num = Math.floor(100000 + Math.random() * 900000);
  return String(num);
}

function escapeCsvCell(value: unknown): string {
  const str = String(value ?? "");
  const escaped = str.replace(/"/g, '""');
  return `"${escaped}"`;
}

function formatOrderTimestamp(isoString?: string): string {
  if (!isoString) return "Recent order";
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return isoString;
  return date.toLocaleString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function isOrderInPeriod(createdAt: string, period: SalesPeriod): boolean {
  if (period === "all") return true;
  const orderDate = new Date(createdAt);
  if (Number.isNaN(orderDate.getTime())) return false;

  const now = new Date();
  if (period === "today") {
    return (
      orderDate.getFullYear() === now.getFullYear() &&
      orderDate.getMonth() === now.getMonth() &&
      orderDate.getDate() === now.getDate()
    );
  }

  if (period === "week") {
    const startOfWeek = new Date(now);
    const day = startOfWeek.getDay();
    const diffToMonday = day === 0 ? 6 : day - 1;
    startOfWeek.setDate(startOfWeek.getDate() - diffToMonday);
    startOfWeek.setHours(0, 0, 0, 0);
    return orderDate >= startOfWeek;
  }

  if (period === "month") {
    return (
      orderDate.getFullYear() === now.getFullYear() &&
      orderDate.getMonth() === now.getMonth()
    );
  }

  return true;
}

export default function AdminPage() {
  // Multi-device hashed PIN state
  const [activePinHash, setActivePinHash] = useState<string>("");
  const [pinSyncedFromCloud, setPinSyncedFromCloud] = useState(false);
  const [isUnlocked, setIsUnlocked] = useState(false);
  const [authChecked, setAuthChecked] = useState(false);
  const [pinInput, setPinInput] = useState("");
  const [showPin, setShowPin] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  // Change PIN via WhatsApp OTP
  const [isChangeModalOpen, setIsChangeModalOpen] = useState(false);
  const [changeStep, setChangeStep] = useState<"phone" | "otp">("phone");
  const [phoneInput, setPhoneInput] = useState("");
  const [nextPinInput, setNextPinInput] = useState("");
  const [confirmNextPinInput, setConfirmNextPinInput] = useState("");
  const [generatedOtp, setGeneratedOtp] = useState<string | null>(null);
  const [otpExpiresAt, setOtpExpiresAt] = useState<number>(0);
  const [otpInput, setOtpInput] = useState("");
  const [sendingOtp, setSendingOtp] = useState(false);
  const [savingPin, setSavingPin] = useState(false);
  const [changePinError, setChangePinError] = useState<string | null>(null);
  const [changePinInfo, setChangePinInfo] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<AdminTab>("products");

  // Summary strip date filter
  const [salesPeriod, setSalesPeriod] = useState<SalesPeriod>("all");

  // Products state
  const [products, setProducts] = useState<Product[]>([]);
  const [loadingProducts, setLoadingProducts] = useState(true);
  const [productSearch, setProductSearch] = useState("");
  const [productCategoryFilter, setProductCategoryFilter] = useState("All");
  const [stockFilter, setStockFilter] = useState<"all" | "low" | "out">("all");
  const [editingProductId, setEditingProductId] = useState<string | null>(null);
  const [formState, setFormState] = useState(emptyFormState);
  const [savingProduct, setSavingProduct] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [togglingStockId, setTogglingStockId] = useState<string | null>(null);
  const [adjustingQtyId, setAdjustingQtyId] = useState<string | null>(null);

  // Orders state
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [loadingOrders, setLoadingOrders] = useState(true);
  const [updatingOrderId, setUpdatingOrderId] = useState<string | null>(null);
  const [orderStatusFilter, setOrderStatusFilter] = useState<string>("All");
  const [orderSearch, setOrderSearch] = useState("");
  const [printableOrder, setPrintableOrder] = useState<OrderRecord | null>(null);

  // Customers directory & broadcast message state
  const [customerSearch, setCustomerSearch] = useState("");
  const [broadcastMessage, setBroadcastMessage] = useState(
    "Hello from RM Pixel & Glam! ✨ Fresh stock of authentic Arabian & Designer Box Perfumes, Facial Serums, and Hair Growth Oils has just arrived in Cape Coast with same-day delivery. Reply to reserve yours!"
  );

  // Reviews moderation state
  const [reviews, setReviews] = useState<ReviewRecord[]>([]);
  const [loadingReviews, setLoadingReviews] = useState(true);
  const [moderatingReviewId, setModeratingReviewId] = useState<string | null>(
    null
  );

  // Toast
  const [toast, setToast] = useState<string | null>(null);

  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  };

  // Load PIN hash from Supabase first, falling back to localStorage / DEFAULT_ADMIN_PIN
  useEffect(() => {
    let cancelled = false;

    async function initAuth() {
      const defaultHash = await hashPin(DEFAULT_ADMIN_PIN);
      let resolvedHash = defaultHash;

      try {
        const legacyRaw = localStorage.getItem(LEGACY_PIN_STORAGE_KEY);
        const localSavedHash = localStorage.getItem(PIN_HASH_STORAGE_KEY);

        if (localSavedHash && localSavedHash.length >= 16) {
          resolvedHash = localSavedHash;
        } else if (legacyRaw && legacyRaw.trim().length >= 4) {
          resolvedHash = await hashPin(legacyRaw.trim());
          localStorage.setItem(PIN_HASH_STORAGE_KEY, resolvedHash);
        }

        const savedSession = sessionStorage.getItem(AUTH_SESSION_KEY);
        if (!cancelled && savedSession === "true") {
          setIsUnlocked(true);
        }
      } catch {
        // ignore storage errors
      }

      try {
        const { data, error } = await supabase
          .from("admin_settings")
          .select("pin_hash")
          .eq("id", ADMIN_SETTINGS_ID)
          .maybeSingle();

        if (!error && data && data.pin_hash && data.pin_hash.trim().length >= 16) {
          resolvedHash = data.pin_hash.trim();
          if (!cancelled) setPinSyncedFromCloud(true);
          try {
            localStorage.setItem(PIN_HASH_STORAGE_KEY, resolvedHash);
          } catch {
            // ignore
          }
        }
      } catch {
        // Table may not exist yet; local fallback stays active
      }

      if (!cancelled) {
        setActivePinHash(resolvedHash);
        setAuthChecked(true);
      }
    }

    initAuth();
    return () => {
      cancelled = true;
    };
  }, []);

  const resetChangePinModal = () => {
    setChangeStep("phone");
    setPhoneInput("");
    setNextPinInput("");
    setConfirmNextPinInput("");
    setGeneratedOtp(null);
    setOtpExpiresAt(0);
    setOtpInput("");
    setChangePinError(null);
    setChangePinInfo(null);
  };

  const handleUnlockSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const enteredHash = await hashPin(pinInput);
    const defaultHash = await hashPin(DEFAULT_ADMIN_PIN);

    if (
      enteredHash === activePinHash ||
      (!activePinHash && enteredHash === defaultHash)
    ) {
      setIsUnlocked(true);
      setAuthError(null);
      setPinInput("");
      try {
        sessionStorage.setItem(AUTH_SESSION_KEY, "true");
      } catch {
        // ignore
      }
    } else {
      setAuthError("Incorrect PIN. Please try again.");
    }
  };

  const handleSendOtpToLine = async (e: React.FormEvent) => {
    e.preventDefault();
    setChangePinError(null);
    setChangePinInfo(null);

    const normalized = normalizeGhanaPhone(phoneInput);
    if (normalized !== RECOVERY_PHONE_DIGITS) {
      setChangePinError(
        "Enter the registered admin number or WhatsApp line (024 648 7063)."
      );
      return;
    }

    const trimmedNext = nextPinInput.trim();
    if (trimmedNext.length < 4) {
      setChangePinError("New PIN must be at least 4 characters.");
      return;
    }

    if (trimmedNext !== confirmNextPinInput.trim()) {
      setChangePinError("New PINs do not match.");
      return;
    }

    const code = generateSixDigitOtp();
    const expires = Date.now() + OTP_TTL_MS;

    setSendingOtp(true);
    try {
      const res = await fetch("/api/admin/reset-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          phone: phoneInput.trim(),
          otp: code,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setChangePinError(data?.error || "Could not send WhatsApp OTP.");
        setSendingOtp(false);
        return;
      }

      setGeneratedOtp(code);
      setOtpExpiresAt(expires);
      setChangeStep("otp");

      if (data?.sentViaApi) {
        setChangePinInfo(
          "A 6-digit OTP was sent to your WhatsApp. Enter it below within 5 minutes to save your new PIN."
        );
      } else {
        setChangePinInfo(
          "OTP ready. Tap 'Open WhatsApp with OTP' if WhatsApp Cloud API isn't configured yet, then enter the OTP below."
        );
      }
    } catch {
      setChangePinError("Network error while sending WhatsApp OTP.");
    } finally {
      setSendingOtp(false);
    }
  };

  const handleVerifyOtpAndSavePin = async (e: React.FormEvent) => {
    e.preventDefault();
    setChangePinError(null);

    if (!generatedOtp || Date.now() > otpExpiresAt) {
      setChangePinError("OTP has expired. Go back and send a new OTP.");
      return;
    }

    if (otpInput.trim() !== generatedOtp) {
      setChangePinError("Invalid OTP code. Check WhatsApp and try again.");
      return;
    }

    setSavingPin(true);
    try {
      const newHash = await hashPin(nextPinInput.trim());
      setActivePinHash(newHash);
      setIsUnlocked(true);
      setAuthError(null);
      setPinInput("");

      try {
        localStorage.setItem(PIN_HASH_STORAGE_KEY, newHash);
        localStorage.removeItem(LEGACY_PIN_STORAGE_KEY);
        sessionStorage.setItem(AUTH_SESSION_KEY, "true");
      } catch {
        // ignore
      }

      let syncedCloud = false;
      try {
        const { error } = await supabase.from("admin_settings").upsert(
          {
            id: ADMIN_SETTINGS_ID,
            pin_hash: newHash,
            updated_at: new Date().toISOString(),
          },
          { onConflict: "id" }
        );
        if (!error) {
          syncedCloud = true;
          setPinSyncedFromCloud(true);
        }
      } catch {
        // fallback to localStorage if admin_settings table hasn't been created
      }

      setIsChangeModalOpen(false);
      resetChangePinModal();
      notify(
        syncedCloud
          ? "Admin PIN updated & synced across devices"
          : "Admin PIN updated on this device"
      );
    } finally {
      setSavingPin(false);
    }
  };

  const handleLockAdmin = () => {
    setIsUnlocked(false);
    setPinInput("");
    setAuthError(null);
    setIsChangeModalOpen(false);
    resetChangePinModal();
    try {
      sessionStorage.removeItem(AUTH_SESSION_KEY);
    } catch {
      // ignore
    }
  };

  const loadProducts = useCallback(async () => {
    setLoadingProducts(true);
    try {
      const { data, error } = await supabase
        .from("products")
        .select("*")
        .order("created_at", { ascending: false });

      if (!error && data) {
        setProducts(data);
      } else {
        setProducts([]);
      }
    } catch {
      setProducts([]);
    }
    setLoadingProducts(false);
  }, []);

  const loadOrders = useCallback(async () => {
    setLoadingOrders(true);
    try {
      const { data, error } = await supabase
        .from("orders")
        .select("*")
        .order("created_at", { ascending: false });

      if (!error && data) {
        setOrders(data);
      } else {
        setOrders([]);
      }
    } catch {
      setOrders([]);
    }
    setLoadingOrders(false);
  }, []);

  const loadReviews = useCallback(async () => {
    setLoadingReviews(true);
    try {
      const { data, error } = await supabase
        .from("reviews")
        .select("*")
        .order("created_at", { ascending: false });

      if (!error && data) {
        setReviews(data);
      } else {
        setReviews([]);
      }
    } catch {
      setReviews([]);
    }
    setLoadingReviews(false);
  }, []);

  useEffect(() => {
    if (!isUnlocked) return;
    loadProducts();
    loadOrders();
    loadReviews();
  }, [isUnlocked, loadProducts, loadOrders, loadReviews]);

  const handleImageFileChange = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 5 * 1024 * 1024) {
      notify("Image must be 5MB or smaller");
      e.target.value = "";
      return;
    }

    setUploadingImage(true);
    try {
      const ext = file.name.split(".").pop()?.toLowerCase() || "jpg";
      const filePath = `rm-pixel-glam/${Date.now()}-${Math.random()
        .toString(36)
        .slice(2, 8)}.${ext}`;

      const { error: uploadError } = await supabase.storage
        .from(STORAGE_BUCKET)
        .upload(filePath, file, {
          cacheControl: "3600",
          upsert: false,
        });

      if (uploadError) {
        notify(`Upload failed: ${uploadError.message}`);
        setUploadingImage(false);
        return;
      }

      const { data: publicUrlData } = supabase.storage
        .from(STORAGE_BUCKET)
        .getPublicUrl(filePath);

      if (publicUrlData?.publicUrl) {
        setFormState((prev) => ({ ...prev, image_url: publicUrlData.publicUrl }));
        notify("Image uploaded from gallery");
      }
    } catch {
      notify("Could not upload image. Check your storage bucket permissions.");
    } finally {
      setUploadingImage(false);
      e.target.value = "";
    }
  };

  const handleEditClick = (product: Product) => {
    setEditingProductId(product.id);
    setFormState({
      name: product.name,
      category: product.category || "Box Perfumes",
      price: String(product.price ?? ""),
      compare_price:
        product.compare_price !== null && product.compare_price !== undefined
          ? String(product.compare_price)
          : "",
      size: product.size || "",
      badge: product.badge || "",
      description: product.description || "",
      image_url: product.image_url || "",
      stock_qty:
        product.stock_qty !== null && product.stock_qty !== undefined
          ? String(product.stock_qty)
          : product.in_stock
          ? "10"
          : "0",
      in_stock: Boolean(product.in_stock),
    });
    setActiveTab("products");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleDuplicateClick = (product: Product) => {
    setEditingProductId(null);
    setFormState({
      name: `${product.name} (Copy)`,
      category: product.category || "Box Perfumes",
      price: String(product.price ?? ""),
      compare_price:
        product.compare_price !== null && product.compare_price !== undefined
          ? String(product.compare_price)
          : "",
      size: product.size || "",
      badge: product.badge || "",
      description: product.description || "",
      image_url: product.image_url || "",
      stock_qty:
        product.stock_qty !== null && product.stock_qty !== undefined
          ? String(product.stock_qty)
          : product.in_stock
          ? "10"
          : "0",
      in_stock: Boolean(product.in_stock),
    });
    setActiveTab("products");
    notify(`Duplicated "${product.name}" into form`);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleResetForm = () => {
    setEditingProductId(null);
    setFormState(emptyFormState);
  };

  const handleQuickToggleStock = async (product: Product) => {
    const nextStock = !product.in_stock;
    const nextQty =
      nextStock && (product.stock_qty === 0 || product.stock_qty === null)
        ? 5
        : !nextStock
        ? 0
        : product.stock_qty;

    setTogglingStockId(product.id);
    try {
      const { error } = await supabase
        .from("products")
        .update({ in_stock: nextStock, stock_qty: nextQty })
        .eq("id", product.id);

      if (error) {
        const { error: fallbackError } = await supabase
          .from("products")
          .update({ in_stock: nextStock })
          .eq("id", product.id);

        if (fallbackError) {
          notify(`Stock update failed: ${fallbackError.message}`);
          return;
        }
      }

      setProducts((prev) =>
        prev.map((p) =>
          p.id === product.id
            ? { ...p, in_stock: nextStock, stock_qty: nextQty }
            : p
        )
      );
      notify(`${product.name} marked ${nextStock ? "In Stock" : "Sold Out"}`);
    } catch {
      notify("Could not update stock status");
    } finally {
      setTogglingStockId(null);
    }
  };

  const handleInlineAdjustStock = async (product: Product, delta: number) => {
    const currentQty =
      product.stock_qty !== null && product.stock_qty !== undefined
        ? Number(product.stock_qty)
        : product.in_stock
        ? 10
        : 0;
    const nextQty = Math.max(0, currentQty + delta);
    if (nextQty === currentQty) return;

    const nextInStock = nextQty > 0;

    setAdjustingQtyId(product.id);
    try {
      const { error } = await supabase
        .from("products")
        .update({ stock_qty: nextQty, in_stock: nextInStock })
        .eq("id", product.id);

      if (error) {
        if (error.message.toLowerCase().includes("stock_qty")) {
          notify("Run the stock_qty SQL in Supabase first to adjust counts.");
        } else {
          notify(`Stock update failed: ${error.message}`);
        }
        return;
      }

      setProducts((prev) =>
        prev.map((p) =>
          p.id === product.id
            ? { ...p, stock_qty: nextQty, in_stock: nextInStock }
            : p
        )
      );
      notify(`${product.name}: ${nextQty} in stock`);
    } catch {
      notify("Could not update stock quantity");
    } finally {
      setAdjustingQtyId(null);
    }
  };

  const handleCopyRestockList = async () => {
    const itemsToRestock = products.filter((p) => {
      const qty =
        p.stock_qty !== null && p.stock_qty !== undefined
          ? Number(p.stock_qty)
          : null;
      return !p.in_stock || qty === 0 || (qty !== null && qty <= LOW_STOCK_THRESHOLD);
    });

    if (itemsToRestock.length === 0) {
      notify("All items are well stocked!");
      return;
    }

    const lines = itemsToRestock.map((p, idx) => {
      const qty =
        p.stock_qty !== null && p.stock_qty !== undefined
          ? Number(p.stock_qty)
          : 0;
      const statusTag =
        !p.in_stock || qty === 0 ? "SOLD OUT" : `Only ${qty} left`;
      return `${idx + 1}. ${p.name} (${p.size || p.category}) — [${statusTag}]`;
    });

    const dateStr = new Date().toLocaleDateString("en-GB", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });

    const checklistText = `RM Pixel & Glam Restock Checklist (${dateStr}):\n\n${lines.join(
      "\n"
    )}`;

    try {
      await navigator.clipboard.writeText(checklistText);
      notify(`Copied ${itemsToRestock.length} restock items to clipboard`);
    } catch {
      notify("Could not copy restock list");
    }
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formState.name.trim() || !formState.price) return;

    const numericPrice = Number(formState.price);
    if (Number.isNaN(numericPrice) || numericPrice < 0) {
      notify("Enter a valid price");
      return;
    }

    const numericCompare =
      formState.compare_price.trim() !== ""
        ? Number(formState.compare_price)
        : null;

    const parsedQty =
      formState.stock_qty.trim() !== ""
        ? Math.max(0, Math.floor(Number(formState.stock_qty)))
        : formState.in_stock
        ? 10
        : 0;

    const computedInStock = parsedQty === 0 ? false : formState.in_stock;

    const basePayload = {
      name: formState.name.trim(),
      category: formState.category,
      price: numericPrice,
      compare_price:
        numericCompare !== null && !Number.isNaN(numericCompare)
          ? numericCompare
          : null,
      size: formState.size.trim() || "Standard",
      badge: formState.badge.trim() || null,
      description: formState.description.trim() || null,
      image_url: formState.image_url.trim() || null,
      in_stock: computedInStock,
    };

    const fullPayload = {
      ...basePayload,
      stock_qty: Number.isNaN(parsedQty) ? 10 : parsedQty,
    };

    setSavingProduct(true);
    try {
      if (editingProductId) {
        let { error } = await supabase
          .from("products")
          .update(fullPayload)
          .eq("id", editingProductId);

        if (error && error.message.toLowerCase().includes("stock_qty")) {
          const fallback = await supabase
            .from("products")
            .update(basePayload)
            .eq("id", editingProductId);
          error = fallback.error;
        }

        if (error) {
          notify(`Update failed: ${error.message}`);
        } else {
          notify("Product updated");
          setEditingProductId(null);
          setFormState(emptyFormState);
          await loadProducts();
        }
      } else {
        let { error } = await supabase.from("products").insert([fullPayload]);

        if (error && error.message.toLowerCase().includes("stock_qty")) {
          const fallback = await supabase
            .from("products")
            .insert([basePayload]);
          error = fallback.error;
        }

        if (error) {
          notify(`Save failed: ${error.message}`);
        } else {
          notify("Product added to catalog");
          setFormState(emptyFormState);
          await loadProducts();
        }
      }
    } catch {
      notify("Error saving product");
    } finally {
      setSavingProduct(false);
    }
  };

  const handleDeleteProduct = async (product: Product) => {
    const confirmed = window.confirm(`Delete "${product.name}"?`);
    if (!confirmed) return;

    try {
      const { error } = await supabase
        .from("products")
        .delete()
        .eq("id", product.id);

      if (error) {
        notify(`Delete failed: ${error.message}`);
      } else {
        notify(`Deleted ${product.name}`);
        if (editingProductId === product.id) {
          handleResetForm();
        }
        setProducts((prev) => prev.filter((p) => p.id !== product.id));
      }
    } catch {
      notify("Could not delete product");
    }
  };

  const handleOrderStatusChange = async (orderId: string, nextStatus: string) => {
    setUpdatingOrderId(orderId);
    try {
      const { error } = await supabase
        .from("orders")
        .update({ status: nextStatus })
        .eq("id", orderId);

      if (error) {
        notify(`Status update failed: ${error.message}`);
      } else {
        setOrders((prev) =>
          prev.map((o) => (o.id === orderId ? { ...o, status: nextStatus } : o))
        );
        notify(`Order marked as ${nextStatus}`);
      }
    } catch {
      notify("Error updating order status");
    } finally {
      setUpdatingOrderId(null);
    }
  };

  const handleCopyOrderSummary = async (order: OrderRecord) => {
    const itemsText =
      Array.isArray(order.items) && order.items.length > 0
        ? order.items
            .map(
              (item) =>
                `- ${item.quantity}x ${item.name} (₵${Number(
                  item.price
                ).toFixed(2)})`
            )
            .join("\n")
        : "- Items not listed";

    const deliveryFee = Number(order.delivery_fee || 0);
    const totalAmount = Number(order.total_amount || 0);
    const subtotal = Math.max(0, totalAmount - deliveryFee);

    const receiptLines = [
      `RM Pixel & Glam Order #${order.id.slice(0, 8)}`,
      `Date: ${formatOrderTimestamp(order.created_at)}`,
      `Customer: ${order.customer_name}`,
      `Phone: ${order.customer_phone}`,
      `Address: ${order.delivery_address}`,
      order.payment_method ? `Payment: ${order.payment_method}` : null,
      `Status: ${order.status}`,
      `Items:`,
      itemsText,
      deliveryFee > 0 ? `Subtotal: ₵${subtotal.toFixed(2)}` : null,
      deliveryFee > 0 ? `Delivery Fee: ₵${deliveryFee.toFixed(2)}` : null,
      `Total: ₵${totalAmount.toFixed(2)}`,
    ].filter(Boolean);

    try {
      await navigator.clipboard.writeText(receiptLines.join("\n"));
      notify("Order details copied");
    } catch {
      notify("Could not copy order details");
    }
  };

  const handleToggleReviewApproval = async (review: ReviewRecord) => {
    const nextApproved = !review.approved;
    setModeratingReviewId(review.id);
    try {
      const { error } = await supabase
        .from("reviews")
        .update({ approved: nextApproved })
        .eq("id", review.id);

      if (error) {
        notify(`Update failed: ${error.message}`);
      } else {
        setReviews((prev) =>
          prev.map((r) =>
            r.id === review.id ? { ...r, approved: nextApproved } : r
          )
        );
        notify(
          nextApproved
            ? "Review approved & visible on store"
            : "Review hidden from store"
        );
      }
    } catch {
      notify("Could not update review visibility");
    } finally {
      setModeratingReviewId(null);
    }
  };

  const handleDeleteReview = async (review: ReviewRecord) => {
    const confirmed = window.confirm(
      `Delete review by "${review.reviewer_name}"?`
    );
    if (!confirmed) return;

    setModeratingReviewId(review.id);
    try {
      const { error } = await supabase
        .from("reviews")
        .delete()
        .eq("id", review.id);

      if (error) {
        notify(`Delete failed: ${error.message}`);
      } else {
        setReviews((prev) => prev.filter((r) => r.id !== review.id));
        notify("Review deleted");
      }
    } catch {
      notify("Could not delete review");
    } finally {
      setModeratingReviewId(null);
    }
  };

  const handleCopyBroadcastMessage = async () => {
    if (!broadcastMessage.trim()) return;
    try {
      await navigator.clipboard.writeText(broadcastMessage.trim());
      notify("New stock broadcast message copied");
    } catch {
      notify("Could not copy broadcast message");
    }
  };

  const filteredProducts = products.filter((p) => {
    const matchesCategory =
      productCategoryFilter === "All" || p.category === productCategoryFilter;
    if (!matchesCategory) return false;

    const qty =
      p.stock_qty !== null && p.stock_qty !== undefined ? Number(p.stock_qty) : null;
    const isLow =
      p.in_stock && qty !== null && qty > 0 && qty <= LOW_STOCK_THRESHOLD;
    const isOut = !p.in_stock || qty === 0;

    if (stockFilter === "low" && !isLow) return false;
    if (stockFilter === "out" && !isOut) return false;

    const q = productSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      p.name.toLowerCase().includes(q) ||
      p.category.toLowerCase().includes(q) ||
      (p.size && p.size.toLowerCase().includes(q))
    );
  });

  const outOfStockCount = products.filter(
    (p) => !p.in_stock || (p.stock_qty !== null && p.stock_qty === 0)
  ).length;

  const lowStockCount = products.filter(
    (p) =>
      p.in_stock &&
      p.stock_qty !== null &&
      p.stock_qty !== undefined &&
      p.stock_qty > 0 &&
      p.stock_qty <= LOW_STOCK_THRESHOLD
  ).length;

  const periodOrders = useMemo(
    () => orders.filter((o) => isOrderInPeriod(o.created_at, salesPeriod)),
    [orders, salesPeriod]
  );

  const activeOrdersCount = periodOrders.filter(
    (o) => o.status === "Pending" || o.status === "Confirmed"
  ).length;

  const deliveredRevenue = periodOrders
    .filter((o) => o.status === "Delivered")
    .reduce((sum, o) => sum + Number(o.total_amount || 0), 0);

  const customersList = useMemo<CustomerSummary[]>(() => {
    const map = new Map<string, CustomerSummary>();

    for (const order of orders) {
      const rawPhone = (order.customer_phone || "").trim();
      const key = normalizeGhanaPhone(rawPhone) || rawPhone || order.customer_name;
      if (!key) continue;

      const amount = Number(order.total_amount || 0);
      const isCancelled = order.status === "Cancelled";
      const isDelivered = order.status === "Delivered";

      const existing = map.get(key);
      if (!existing) {
        map.set(key, {
          phoneKey: key,
          displayPhone: rawPhone || key,
          name: order.customer_name || "Customer",
          orderCount: 1,
          deliveredCount: isDelivered ? 1 : 0,
          totalSpent: isCancelled ? 0 : amount,
          lastOrderDate: order.created_at,
          lastAddress: order.delivery_address || "",
        });
      } else {
        existing.orderCount += 1;
        if (isDelivered) existing.deliveredCount += 1;
        if (!isCancelled) existing.totalSpent += amount;
      }
    }

    return Array.from(map.values()).sort(
      (a, b) => b.totalSpent - a.totalSpent || b.orderCount - a.orderCount
    );
  }, [orders]);

  const filteredCustomers = useMemo(() => {
    const q = customerSearch.trim().toLowerCase();
    if (!q) return customersList;
    return customersList.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.displayPhone.toLowerCase().includes(q) ||
        c.lastAddress.toLowerCase().includes(q)
    );
  }, [customersList, customerSearch]);

  const filteredOrders = orders.filter((o) => {
    const matchesStatus =
      orderStatusFilter === "All" || o.status === orderStatusFilter;
    if (!matchesStatus) return false;

    const q = orderSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      (o.customer_name && o.customer_name.toLowerCase().includes(q)) ||
      (o.customer_phone && o.customer_phone.toLowerCase().includes(q)) ||
      (o.delivery_address && o.delivery_address.toLowerCase().includes(q)) ||
      (o.payment_method && o.payment_method.toLowerCase().includes(q)) ||
      o.id.toLowerCase().includes(q)
    );
  });

  const handleExportOrdersCsv = () => {
    if (filteredOrders.length === 0) {
      notify("No orders to export");
      return;
    }

    const headers = [
      "Order ID",
      "Date & Time",
      "Customer Name",
      "Customer Phone",
      "Delivery Address",
      "Payment Method",
      "Status",
      "Items",
      "Subtotal (GHS)",
      "Delivery Fee (GHS)",
      "Total (GHS)",
    ];

    const rows = filteredOrders.map((order) => {
      const itemsSummary =
        Array.isArray(order.items) && order.items.length > 0
          ? order.items
              .map(
                (item) =>
                  `${item.quantity}x ${item.name} (${Number(item.price).toFixed(
                    2
                  )})`
              )
              .join("; ")
          : "";

      const deliveryFee = Number(order.delivery_fee || 0);
      const totalAmount = Number(order.total_amount || 0);
      const subtotal = Math.max(0, totalAmount - deliveryFee);

      return [
        order.id,
        formatOrderTimestamp(order.created_at),
        order.customer_name || "",
        order.customer_phone || "",
        order.delivery_address || "",
        order.payment_method || "Not specified",
        order.status || "",
        itemsSummary,
        subtotal.toFixed(2),
        deliveryFee.toFixed(2),
        totalAmount.toFixed(2),
      ]
        .map(escapeCsvCell)
        .join(",");
    });

    const csvContent =
      "\uFEFF" + [headers.map(escapeCsvCell).join(","), ...rows].join("\r\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);

    const dateStamp = new Date().toISOString().slice(0, 10);
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute("download", `rm-pixel-glam-orders-${dateStamp}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    notify(`Exported ${filteredOrders.length} orders to CSV`);
  };

  const whatsappOtpShareUrl = generatedOtp
    ? `https://wa.me/${ADMIN_WHATSAPP_E164}?text=${encodeURIComponent(
        `RM Pixel & Glam Admin PIN OTP: ${generatedOtp}`
      )}`
    : null;

  const changePinModalElement = isChangeModalOpen ? (
    <div
      onClick={() => {
        setIsChangeModalOpen(false);
        resetChangePinModal();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-sm rounded-3xl bg-white p-6 shadow-2xl"
      >
        <button
          type="button"
          onClick={() => {
            setIsChangeModalOpen(false);
            resetChangePinModal();
          }}
          className="absolute right-4 top-4 rounded-full p-2 text-stone-400 hover:bg-stone-100 hover:text-stone-700"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="flex items-center gap-2 text-rose-700">
          <KeyRound className="h-5 w-5" />
          <span className="text-xs font-extrabold uppercase tracking-wider">
            WhatsApp OTP
          </span>
        </div>
        <h2 className="mt-1 text-lg font-extrabold text-stone-900">
          Change Admin PIN
        </h2>
        <p className="mt-1 text-xs text-stone-500">
          Type your number or WhatsApp line to get an OTP on WhatsApp and set
          your new PIN across devices.
        </p>

        {changeStep === "phone" ? (
          <form onSubmit={handleSendOtpToLine} className="mt-4 space-y-3">
            <div>
              <label className="mb-1 block text-xs font-bold text-stone-700">
                Number or WhatsApp Line *
              </label>
              <input
                type="tel"
                required
                autoFocus
                value={phoneInput}
                onChange={(e) => {
                  setPhoneInput(e.target.value);
                  if (changePinError) setChangePinError(null);
                }}
                placeholder="024 648 7063"
                className="w-full rounded-xl border border-stone-200 px-3.5 py-2.5 text-sm font-semibold focus:border-rose-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-stone-700">
                New PIN (min. 4 characters) *
              </label>
              <input
                type="password"
                required
                value={nextPinInput}
                onChange={(e) => {
                  setNextPinInput(e.target.value);
                  if (changePinError) setChangePinError(null);
                }}
                placeholder="Enter new PIN"
                className="w-full rounded-xl border border-stone-200 px-3.5 py-2.5 text-sm focus:border-rose-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-stone-700">
                Confirm New PIN *
              </label>
              <input
                type="password"
                required
                value={confirmNextPinInput}
                onChange={(e) => {
                  setConfirmNextPinInput(e.target.value);
                  if (changePinError) setChangePinError(null);
                }}
                placeholder="Confirm new PIN"
                className="w-full rounded-xl border border-stone-200 px-3.5 py-2.5 text-sm focus:border-rose-500 focus:outline-none"
              />
            </div>

            {changePinError && (
              <p className="rounded-xl bg-red-50 px-3 py-2 text-center text-xs font-bold text-red-700">
                {changePinError}
              </p>
            )}

            <button
              type="submit"
              disabled={sendingOtp}
              className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-rose-700 py-3 text-sm font-extrabold text-white shadow-sm transition hover:bg-rose-800 disabled:opacity-60"
            >
              {sendingOtp ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Sending OTP...</span>
                </>
              ) : (
                <>
                  <Send className="h-4 w-4" />
                  <span>Send OTP to WhatsApp</span>
                </>
              )}
            </button>
          </form>
        ) : (
          <form onSubmit={handleVerifyOtpAndSavePin} className="mt-4 space-y-3">
            {changePinInfo && (
              <p className="rounded-xl bg-rose-50 px-3 py-2 text-[11px] font-semibold leading-relaxed text-rose-900">
                {changePinInfo}
              </p>
            )}

            {whatsappOtpShareUrl && (
              <a
                href={whatsappOtpShareUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-emerald-300 bg-emerald-50 px-3 py-2.5 text-xs font-extrabold text-emerald-900 transition hover:bg-emerald-100"
              >
                <MessageCircle className="h-4 w-4 text-emerald-700" />
                <span>Open WhatsApp with OTP</span>
              </a>
            )}

            <div>
              <label className="mb-1 block text-xs font-bold text-stone-700">
                6-Digit WhatsApp OTP *
              </label>
              <input
                type="text"
                inputMode="numeric"
                maxLength={6}
                required
                autoFocus
                value={otpInput}
                onChange={(e) => {
                  setOtpInput(e.target.value.replace(/\D/g, ""));
                  if (changePinError) setChangePinError(null);
                }}
                placeholder="Enter 6-digit OTP"
                className="w-full rounded-xl border border-stone-200 px-3.5 py-2.5 text-center text-sm font-extrabold tracking-[0.25em] focus:border-rose-500 focus:outline-none"
              />
            </div>

            {changePinError && (
              <p className="rounded-xl bg-red-50 px-3 py-2 text-center text-xs font-bold text-red-700">
                {changePinError}
              </p>
            )}

            <button
              type="submit"
              disabled={savingPin}
              className="w-full rounded-full bg-rose-700 py-3 text-sm font-extrabold text-white shadow-sm transition hover:bg-rose-800 disabled:opacity-60"
            >
              {savingPin ? "Saving New PIN..." : "Verify OTP & Save New PIN"}
            </button>

            <div className="pt-1 text-center">
              <button
                type="button"
                onClick={() => {
                  setChangeStep("phone");
                  setOtpInput("");
                  setChangePinError(null);
                }}
                className="text-xs font-bold text-stone-500 hover:text-stone-800"
              >
                ← Back to Number &amp; PIN
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  ) : null;

  if (!authChecked) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#FAF8F5]">
        <Loader2 className="h-6 w-6 animate-spin text-rose-700" />
      </div>
    );
  }

  // Locked Screen
  if (!isUnlocked) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#FAF8F5] px-4 text-stone-900">
        {changePinModalElement}

        <div className="w-full max-w-sm rounded-3xl border border-stone-200 bg-white p-7 shadow-xl shadow-rose-950/5">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-rose-700 to-stone-950 text-white shadow-sm">
            <Lock className="h-5 w-5" />
          </div>

          <div className="mt-4 text-center">
            <p className="text-[11px] font-extrabold uppercase tracking-[0.2em] text-rose-700">
              RM Pixel &amp; Glam
            </p>
            <h1 className="mt-1 text-xl font-extrabold text-stone-900">
              Dashboard Locked
            </h1>
            <p className="mt-1 text-xs text-stone-500">
              Enter your PIN to unlock, or change your PIN via WhatsApp OTP.
            </p>
          </div>

          <form onSubmit={handleUnlockSubmit} className="mt-6 space-y-3.5">
            <div className="relative">
              <input
                type={showPin ? "text" : "password"}
                required
                autoFocus
                value={pinInput}
                onChange={(e) => {
                  setPinInput(e.target.value);
                  if (authError) setAuthError(null);
                }}
                placeholder="Enter admin PIN"
                className="w-full rounded-xl border border-stone-200 bg-stone-50 py-3 pl-4 pr-11 text-sm font-bold tracking-wider text-stone-900 placeholder-stone-400 focus:border-rose-500 focus:bg-white focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowPin((prev) => !prev)}
                className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-stone-400 hover:text-stone-700"
                title={showPin ? "Hide PIN" : "Show PIN"}
              >
                {showPin ? (
                  <EyeOff className="h-4 w-4" />
                ) : (
                  <Eye className="h-4 w-4" />
                )}
              </button>
            </div>

            {authError && (
              <p className="rounded-xl bg-red-50 px-3 py-2 text-center text-xs font-bold text-red-700">
                {authError}
              </p>
            )}

            <button
              type="submit"
              className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-rose-700 py-3 text-sm font-extrabold text-white shadow-sm transition hover:bg-rose-800"
            >
              <ShieldCheck className="h-4 w-4" />
              <span>Unlock Dashboard</span>
            </button>

            <button
              type="button"
              onClick={() => {
                resetChangePinModal();
                setIsChangeModalOpen(true);
              }}
              className="inline-flex w-full items-center justify-center gap-2 rounded-full border border-stone-200 bg-stone-50 py-2.5 text-xs font-extrabold text-stone-800 transition hover:border-rose-300 hover:bg-rose-50/70 hover:text-rose-800"
            >
              <KeyRound className="h-3.5 w-3.5 text-rose-700" />
              <span>Change PIN via WhatsApp OTP</span>
            </button>
          </form>

          <div className="mt-5 border-t border-stone-100 pt-4 text-center">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 text-xs font-bold text-stone-500 transition hover:text-rose-700"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Back to RM Pixel &amp; Glam Store</span>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#FAF8F5] text-stone-900">
      {changePinModalElement}

      {/* Printable Delivery Rider Order Receipt Modal */}
      {printableOrder && (
        <div
          onClick={() => setPrintableOrder(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl"
          >
            <div className="mb-4 flex items-center justify-between border-b border-stone-200 pb-3">
              <div className="flex items-center gap-2 text-rose-700">
                <Printer className="h-4 w-4" />
                <span className="text-xs font-extrabold uppercase tracking-wider">
                  Cape Coast Rider Slip
                </span>
              </div>
              <button
                type="button"
                onClick={() => setPrintableOrder(null)}
                className="rounded-full p-1.5 text-stone-500 hover:bg-stone-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="rounded-2xl border border-stone-200 bg-stone-50/60 p-4 text-xs text-stone-800">
              <div className="border-b border-dashed border-stone-300 pb-3 text-center">
                <p className="text-base font-extrabold tracking-tight text-stone-900">
                  RM Pixel &amp; Glam
                </p>
                <p className="text-[11px] font-semibold text-stone-500">
                  Cape Coast, Ghana • Tel: 024 648 7063
                </p>
                <p className="mt-1 font-mono text-[11px] text-stone-500">
                  Order #{printableOrder.id.slice(0, 8).toUpperCase()} •{" "}
                  {formatOrderTimestamp(printableOrder.created_at)}
                </p>
              </div>

              <div className="mt-3 space-y-1 border-b border-dashed border-stone-300 pb-3">
                <p>
                  <span className="font-bold">Customer:</span>{" "}
                  {printableOrder.customer_name}
                </p>
                <p>
                  <span className="font-bold">Phone:</span>{" "}
                  {printableOrder.customer_phone}
                </p>
                <p>
                  <span className="font-bold">Location:</span>{" "}
                  {printableOrder.delivery_address}
                </p>
                {printableOrder.payment_method && (
                  <p>
                    <span className="font-bold">Payment:</span>{" "}
                    {printableOrder.payment_method}
                  </p>
                )}
              </div>

              <div className="mt-3 space-y-1.5 border-b border-dashed border-stone-300 pb-3">
                <p className="font-extrabold uppercase tracking-wider text-stone-500">
                  Items
                </p>
                {Array.isArray(printableOrder.items) &&
                  printableOrder.items.map((item, idx) => (
                    <div key={idx} className="flex justify-between gap-2">
                      <span>
                        {item.quantity}x {item.name}
                      </span>
                      <span className="font-bold">
                        ₵{(Number(item.price) * item.quantity).toFixed(2)}
                      </span>
                    </div>
                  ))}
              </div>

              <div className="mt-3 space-y-1">
                {Number(printableOrder.delivery_fee || 0) > 0 && (
                  <>
                    <div className="flex justify-between text-stone-600">
                      <span>Items Subtotal</span>
                      <span>
                        ₵
                        {Math.max(
                          0,
                          Number(printableOrder.total_amount) -
                            Number(printableOrder.delivery_fee || 0)
                        ).toFixed(2)}
                      </span>
                    </div>
                    <div className="flex justify-between text-stone-600">
                      <span>Delivery Fee</span>
                      <span>
                        ₵{Number(printableOrder.delivery_fee || 0).toFixed(2)}
                      </span>
                    </div>
                  </>
                )}
                <div className="flex justify-between pt-1 text-sm font-extrabold text-stone-950">
                  <span>TOTAL</span>
                  <span>₵{Number(printableOrder.total_amount).toFixed(2)}</span>
                </div>
              </div>
            </div>

            <div className="mt-4 flex items-center gap-2">
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex flex-1 items-center justify-center gap-2 rounded-full bg-rose-700 py-3 text-xs font-extrabold text-white shadow-sm transition hover:bg-rose-800"
              >
                <Printer className="h-4 w-4" />
                <span>Print / Save PDF</span>
              </button>
              <button
                type="button"
                onClick={() => handleCopyOrderSummary(printableOrder)}
                className="inline-flex items-center justify-center gap-1.5 rounded-full border border-stone-200 px-4 py-3 text-xs font-extrabold text-stone-800 hover:bg-stone-50"
              >
                <Copy className="h-4 w-4" />
                <span>Copy</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Toast */}
      {toast && (
        <div className="fixed bottom-4 left-4 right-4 z-50 mx-auto flex max-w-md items-center justify-center gap-2 rounded-full bg-stone-900 px-5 py-3 text-xs font-bold text-white shadow-xl sm:left-auto sm:right-5 sm:mx-0">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-rose-400" />
          <span className="truncate">{toast}</span>
        </div>
      )}

      {/* Top Admin Bar */}
      <header className="sticky top-0 z-30 border-b border-stone-200 bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-rose-700 to-stone-950 text-xs font-extrabold text-white">
              RM
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-base font-extrabold tracking-tight text-stone-900 sm:text-lg">
                  RM Pixel &amp; Glam Admin
                </h1>
                {pinSyncedFromCloud && (
                  <span className="hidden rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-800 sm:inline-block">
                    PIN Synced
                  </span>
                )}
              </div>
              <p className="text-[11px] font-semibold text-stone-500">
                Catalog, Customers, Reviews &amp; Cape Coast Orders
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={() => {
                loadProducts();
                loadOrders();
                loadReviews();
              }}
              className="inline-flex items-center gap-1.5 rounded-full border border-stone-200 bg-white px-3 py-2 text-xs font-bold text-stone-700 hover:bg-stone-50"
            >
              <RefreshCw className="h-3.5 w-3.5 text-rose-700" />
              <span className="hidden sm:inline">Refresh</span>
            </button>

            <button
              type="button"
              onClick={() => {
                resetChangePinModal();
                setIsChangeModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-full border border-stone-200 bg-white px-3 py-2 text-xs font-bold text-stone-700 hover:border-rose-300 hover:text-rose-700"
              title="Change PIN with WhatsApp OTP"
            >
              <KeyRound className="h-3.5 w-3.5 text-rose-700" />
              <span>Change PIN</span>
            </button>

            <button
              type="button"
              onClick={handleLockAdmin}
              className="inline-flex items-center gap-1.5 rounded-full border border-stone-200 bg-stone-50 px-3 py-2 text-xs font-bold text-stone-700 hover:border-rose-300 hover:text-rose-700"
              title="Lock admin dashboard"
            >
              <LogOut className="h-3.5 w-3.5 text-rose-700" />
              <span>Lock</span>
            </button>

            <Link
              href="/"
              className="inline-flex items-center gap-1.5 rounded-full bg-stone-900 px-3.5 py-2 text-xs font-bold text-white transition hover:bg-rose-700"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Storefront</span>
              <ExternalLink className="h-3 w-3 opacity-75" />
            </Link>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="mx-auto flex max-w-7xl gap-2 overflow-x-auto border-t border-stone-100 px-4 py-2.5 sm:px-6 lg:px-8">
          <button
            type="button"
            onClick={() => setActiveTab("products")}
            className={`inline-flex shrink-0 items-center gap-2 rounded-full px-4 py-2 text-xs font-extrabold transition sm:text-sm ${
              activeTab === "products"
                ? "bg-rose-700 text-white shadow-xs"
                : "bg-stone-100 text-stone-700 hover:bg-stone-200"
            }`}
          >
            <Package className="h-4 w-4" />
            <span>Products ({products.length})</span>
            {lowStockCount > 0 && (
              <span className="rounded-full bg-amber-300 px-2 py-0.5 text-[10px] font-extrabold text-stone-950">
                {lowStockCount} low
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("orders")}
            className={`inline-flex shrink-0 items-center gap-2 rounded-full px-4 py-2 text-xs font-extrabold transition sm:text-sm ${
              activeTab === "orders"
                ? "bg-rose-700 text-white shadow-xs"
                : "bg-stone-100 text-stone-700 hover:bg-stone-200"
            }`}
          >
            <ShoppingBag className="h-4 w-4" />
            <span>Orders ({orders.length})</span>
            {orders.filter(
              (o) => o.status === "Pending" || o.status === "Confirmed"
            ).length > 0 && (
              <span className="rounded-full bg-amber-400 px-2 py-0.5 text-[10px] font-extrabold text-stone-950">
                {
                  orders.filter(
                    (o) => o.status === "Pending" || o.status === "Confirmed"
                  ).length
                }{" "}
                active
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("customers")}
            className={`inline-flex shrink-0 items-center gap-2 rounded-full px-4 py-2 text-xs font-extrabold transition sm:text-sm ${
              activeTab === "customers"
                ? "bg-rose-700 text-white shadow-xs"
                : "bg-stone-100 text-stone-700 hover:bg-stone-200"
            }`}
          >
            <Users className="h-4 w-4" />
            <span>Customers ({customersList.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("reviews")}
            className={`inline-flex shrink-0 items-center gap-2 rounded-full px-4 py-2 text-xs font-extrabold transition sm:text-sm ${
              activeTab === "reviews"
                ? "bg-rose-700 text-white shadow-xs"
                : "bg-stone-100 text-stone-700 hover:bg-stone-200"
            }`}
          >
            <Star className="h-4 w-4" />
            <span>Reviews ({reviews.length})</span>
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
        {/* Sales Date Range Filter + Store Summary Strip */}
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex items-center gap-1.5 text-xs font-bold text-stone-600">
            <Calendar className="h-3.5 w-3.5 text-rose-700" />
            <span>Sales Window:</span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                { id: "today", label: "Today" },
                { id: "week", label: "This Week" },
                { id: "month", label: "This Month" },
                { id: "all", label: "All Time" },
              ] as { id: SalesPeriod; label: string }[]
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setSalesPeriod(opt.id)}
                className={`rounded-full px-3 py-1 text-[11px] font-extrabold transition ${
                  salesPeriod === opt.id
                    ? "bg-stone-900 text-white"
                    : "border border-stone-200 bg-white text-stone-600 hover:border-rose-300 hover:text-rose-700"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-2xl border border-stone-200 bg-white p-4 shadow-2xs">
            <p className="text-[11px] font-bold uppercase tracking-wider text-stone-400">
              Active Orders
            </p>
            <p className="mt-1 text-xl font-extrabold text-stone-900">
              {activeOrdersCount}
            </p>
          </div>

          <div className="rounded-2xl border border-stone-200 bg-white p-4 shadow-2xs">
            <p className="text-[11px] font-bold uppercase tracking-wider text-stone-400">
              Delivered Sales
            </p>
            <p className="mt-1 text-xl font-extrabold text-rose-700">
              ₵{deliveredRevenue.toFixed(2)}
            </p>
          </div>

          <div className="rounded-2xl border border-stone-200 bg-white p-4 shadow-2xs">
            <p className="text-[11px] font-bold uppercase tracking-wider text-stone-400">
              Low Stock (≤{LOW_STOCK_THRESHOLD})
            </p>
            <p className="mt-1 text-xl font-extrabold text-amber-700">
              {lowStockCount}
            </p>
          </div>

          <div className="rounded-2xl border border-stone-200 bg-white p-4 shadow-2xs">
            <p className="text-[11px] font-bold uppercase tracking-wider text-stone-400">
              Sold Out
            </p>
            <p className="mt-1 text-xl font-extrabold text-stone-900">
              {outOfStockCount}
            </p>
          </div>
        </div>

        {activeTab === "products" ? (
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
            {/* Add / Edit Product Form */}
            <div className="lg:col-span-5">
              <div className="rounded-3xl border border-stone-200 bg-white p-5 shadow-xs sm:p-6">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-lg font-extrabold text-stone-900">
                    {editingProductId ? "Edit Product" : "Add New Product"}
                  </h2>
                  <button
                    type="button"
                    onClick={handleResetForm}
                    className="inline-flex items-center gap-1 rounded-full bg-stone-100 px-3 py-1.5 text-xs font-bold text-stone-600 hover:bg-stone-200"
                    title="Clear or cancel form"
                  >
                    {editingProductId ? (
                      <>
                        <X className="h-3.5 w-3.5" />
                        <span>Cancel</span>
                      </>
                    ) : (
                      <>
                        <RotateCcw className="h-3 w-3" />
                        <span>Clear</span>
                      </>
                    )}
                  </button>
                </div>

                <form onSubmit={handleSaveProduct} className="mt-4 space-y-3.5">
                  <div>
                    <label className="mb-1 block text-xs font-bold text-stone-700">
                      Product Name *
                    </label>
                    <input
                      type="text"
                      required
                      value={formState.name}
                      onChange={(e) =>
                        setFormState((prev) => ({
                          ...prev,
                          name: e.target.value,
                        }))
                      }
                      placeholder="e.g., Lattafa Khamrah 100ml"
                      className="w-full rounded-xl border border-stone-200 px-3.5 py-2.5 text-sm focus:border-rose-500 focus:outline-none"
                    />
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-xs font-bold text-stone-700">
                        Category *
                      </label>
                      <select
                        value={formState.category}
                        onChange={(e) =>
                          setFormState((prev) => ({
                            ...prev,
                            category: e.target.value,
                          }))
                        }
                        className="w-full rounded-xl border border-stone-200 bg-white px-3.5 py-2.5 text-sm focus:border-rose-500 focus:outline-none"
                      >
                        {ADMIN_CATEGORIES.map((cat) => (
                          <option key={cat} value={cat}>
                            {cat}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-bold text-stone-700">
                        Size / Volume
                      </label>
                      <input
                        type="text"
                        value={formState.size}
                        onChange={(e) =>
                          setFormState((prev) => ({
                            ...prev,
                            size: e.target.value,
                          }))
                        }
                        placeholder="e.g., 100ml, 250ml"
                        className="w-full rounded-xl border border-stone-200 px-3.5 py-2.5 text-sm focus:border-rose-500 focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-xs font-bold text-stone-700">
                        Price (₵) *
                      </label>
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        required
                        value={formState.price}
                        onChange={(e) =>
                          setFormState((prev) => ({
                            ...prev,
                            price: e.target.value,
                          }))
                        }
                        placeholder="0.00"
                        className="w-full rounded-xl border border-stone-200 px-3.5 py-2.5 text-sm focus:border-rose-500 focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-bold text-stone-700">
                        Compare Price (₵)
                      </label>
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        value={formState.compare_price}
                        onChange={(e) =>
                          setFormState((prev) => ({
                            ...prev,
                            compare_price: e.target.value,
                          }))
                        }
                        placeholder="Optional"
                        className="w-full rounded-xl border border-stone-200 px-3.5 py-2.5 text-sm focus:border-rose-500 focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-xs font-bold text-stone-700">
                        Stock Quantity
                      </label>
                      <input
                        type="number"
                        min="0"
                        step="1"
                        value={formState.stock_qty}
                        onChange={(e) => {
                          const val = e.target.value;
                          const num = Number(val);
                          setFormState((prev) => ({
                            ...prev,
                            stock_qty: val,
                            in_stock:
                              val.trim() === ""
                                ? prev.in_stock
                                : !Number.isNaN(num) && num > 0,
                          }));
                        }}
                        placeholder="10"
                        className="w-full rounded-xl border border-stone-200 px-3.5 py-2.5 text-sm focus:border-rose-500 focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-bold text-stone-700">
                        Badge (Optional)
                      </label>
                      <input
                        type="text"
                        value={formState.badge}
                        onChange={(e) =>
                          setFormState((prev) => ({
                            ...prev,
                            badge: e.target.value,
                          }))
                        }
                        placeholder="e.g., Best Seller, New"
                        className="w-full rounded-xl border border-stone-200 px-3.5 py-2.5 text-sm focus:border-rose-500 focus:outline-none"
                      />
                    </div>
                  </div>

                  {/* Gallery Photo Upload */}
                  <div>
                    <label className="mb-1 block text-xs font-bold text-stone-700">
                      Product Photo (Choose from Gallery)
                    </label>
                    <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-rose-300 bg-rose-50/60 px-4 py-3 text-xs font-bold text-rose-800 transition hover:bg-rose-100/70">
                      {uploadingImage ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin text-rose-700" />
                          <span>Uploading photo...</span>
                        </>
                      ) : (
                        <>
                          <ImageIcon className="h-4 w-4 text-rose-700" />
                          <span>Select Image from Phone / Computer</span>
                        </>
                      )}
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleImageFileChange}
                        disabled={uploadingImage}
                        className="hidden"
                      />
                    </label>

                    <input
                      type="url"
                      value={formState.image_url}
                      onChange={(e) =>
                        setFormState((prev) => ({
                          ...prev,
                          image_url: e.target.value,
                        }))
                      }
                      placeholder="Or paste image URL..."
                      className="mt-2 w-full rounded-xl border border-stone-200 px-3.5 py-2 text-xs focus:border-rose-500 focus:outline-none"
                    />

                    {formState.image_url && (
                      <div className="mt-2.5 flex items-center gap-3 rounded-xl border border-stone-200 bg-stone-50 p-2">
                        <img
                          src={formState.image_url}
                          alt="Preview"
                          className="h-12 w-12 rounded-lg object-cover"
                        />
                        <span className="flex-1 truncate text-[11px] text-stone-600">
                          {formState.image_url}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setFormState((prev) => ({ ...prev, image_url: "" }))
                          }
                          className="rounded-lg p-1.5 text-stone-400 hover:bg-stone-200 hover:text-stone-700"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    )}
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-bold text-stone-700">
                      Description
                    </label>
                    <textarea
                      rows={3}
                      value={formState.description}
                      onChange={(e) =>
                        setFormState((prev) => ({
                          ...prev,
                          description: e.target.value,
                        }))
                      }
                      placeholder="Scent notes, skin/hair benefits, or usage details..."
                      className="w-full rounded-xl border border-stone-200 px-3.5 py-2.5 text-sm focus:border-rose-500 focus:outline-none"
                    />
                  </div>

                  <label className="flex cursor-pointer items-center gap-2 pt-1 text-xs font-bold text-stone-800">
                    <input
                      type="checkbox"
                      checked={formState.in_stock}
                      onChange={(e) =>
                        setFormState((prev) => ({
                          ...prev,
                          in_stock: e.target.checked,
                        }))
                      }
                      className="accent-rose-700"
                    />
                    <span>In Stock &amp; Available for Order</span>
                  </label>

                  <button
                    type="submit"
                    disabled={savingProduct || uploadingImage}
                    className="mt-2 inline-flex w-full items-center justify-center gap-2 rounded-full bg-rose-700 py-3 text-sm font-extrabold text-white shadow-sm transition hover:bg-rose-800 disabled:opacity-60"
                  >
                    {savingProduct ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        <span>Saving...</span>
                      </>
                    ) : (
                      <>
                        <Plus className="h-4 w-4" />
                        <span>
                          {editingProductId ? "Save Changes" : "Add Product"}
                        </span>
                      </>
                    )}
                  </button>
                </form>
              </div>
            </div>

            {/* Product List */}
            <div className="lg:col-span-7">
              <div className="rounded-3xl border border-stone-200 bg-white p-5 shadow-xs sm:p-6">
                <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <h2 className="text-lg font-extrabold text-stone-900">
                      Catalog Inventory ({filteredProducts.length})
                    </h2>

                    <button
                      type="button"
                      onClick={handleCopyRestockList}
                      className="inline-flex items-center gap-1.5 rounded-full border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-extrabold text-amber-950 transition hover:bg-amber-100"
                      title="Copy all low-stock and sold-out items for supplier restocking"
                    >
                      <ClipboardList className="h-3.5 w-3.5 text-amber-700" />
                      <span>Copy Restock List</span>
                    </button>
                  </div>

                  <div className="relative w-full sm:w-56">
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-stone-400" />
                    <input
                      type="text"
                      value={productSearch}
                      onChange={(e) => setProductSearch(e.target.value)}
                      placeholder="Filter inventory..."
                      className="w-full rounded-full border border-stone-200 bg-stone-50 py-2 pl-9 pr-3 text-xs focus:border-rose-400 focus:bg-white focus:outline-none"
                    />
                  </div>
                </div>

                {/* Stock Alert Filter Pills */}
                <div className="mt-3 flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => setStockFilter("all")}
                    className={`rounded-full px-3 py-1 text-[11px] font-bold transition ${
                      stockFilter === "all"
                        ? "bg-stone-900 text-white"
                        : "bg-stone-100 text-stone-600 hover:bg-stone-200"
                    }`}
                  >
                    All Stock
                  </button>
                  <button
                    type="button"
                    onClick={() => setStockFilter("low")}
                    className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-[11px] font-bold transition ${
                      stockFilter === "low"
                        ? "bg-amber-500 text-stone-950"
                        : "bg-amber-50 text-amber-800 hover:bg-amber-100"
                    }`}
                  >
                    <AlertTriangle className="h-3 w-3" />
                    <span>Low Stock ({lowStockCount})</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setStockFilter("out")}
                    className={`rounded-full px-3 py-1 text-[11px] font-bold transition ${
                      stockFilter === "out"
                        ? "bg-red-700 text-white"
                        : "bg-red-50 text-red-700 hover:bg-red-100"
                    }`}
                  >
                    Sold Out ({outOfStockCount})
                  </button>
                </div>

                {/* Category Filter Pills */}
                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  {["All", ...ADMIN_CATEGORIES].map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setProductCategoryFilter(cat)}
                      className={`rounded-full px-3 py-1 text-[11px] font-bold transition ${
                        productCategoryFilter === cat
                          ? "bg-rose-700 text-white"
                          : "bg-stone-100 text-stone-600 hover:bg-stone-200"
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>

                {loadingProducts ? (
                  <div className="flex items-center justify-center py-12 text-xs text-stone-500">
                    <Loader2 className="mr-2 h-4 w-4 animate-spin text-rose-700" />
                    <span>Loading products...</span>
                  </div>
                ) : filteredProducts.length === 0 ? (
                  <div className="mt-6 rounded-2xl border border-dashed border-stone-300 p-8 text-center text-xs text-stone-500">
                    No products match this filter.
                  </div>
                ) : (
                  <div className="mt-5 divide-y divide-stone-100">
                    {filteredProducts.map((product) => {
                      const hasDiscount =
                        product.compare_price !== null &&
                        product.compare_price !== undefined &&
                        Number(product.compare_price) > Number(product.price);
                      const savings = hasDiscount
                        ? Number(product.compare_price) - Number(product.price)
                        : 0;

                      const qty =
                        product.stock_qty !== null &&
                        product.stock_qty !== undefined
                          ? Number(product.stock_qty)
                          : null;
                      const isLowStock =
                        product.in_stock &&
                        qty !== null &&
                        qty > 0 &&
                        qty <= LOW_STOCK_THRESHOLD;

                      const isAdjusting = adjustingQtyId === product.id;

                      return (
                        <div
                          key={product.id}
                          className="flex flex-col justify-between gap-3 py-3.5 sm:flex-row sm:items-center"
                        >
                          <div className="flex items-center gap-3.5">
                            <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-rose-50">
                              {product.image_url ? (
                                <img
                                  src={product.image_url}
                                  alt={product.name}
                                  className="h-full w-full object-cover"
                                />
                              ) : (
                                <span className="text-[10px] font-extrabold text-rose-800">
                                  RM
                                </span>
                              )}
                            </div>

                            <div>
                              <div className="flex flex-wrap items-center gap-1.5">
                                <p className="text-sm font-extrabold text-stone-900">
                                  {product.name}
                                </p>
                                <button
                                  type="button"
                                  disabled={togglingStockId === product.id}
                                  onClick={() => handleQuickToggleStock(product)}
                                  className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold transition ${
                                    product.in_stock
                                      ? "bg-emerald-50 text-emerald-800 hover:bg-emerald-100"
                                      : "bg-red-50 text-red-700 hover:bg-red-100"
                                  }`}
                                  title="Click to toggle stock status"
                                >
                                  {togglingStockId === product.id
                                    ? "Updating..."
                                    : product.in_stock
                                    ? qty !== null
                                      ? `In Stock (${qty})`
                                      : "In Stock"
                                    : "Sold Out"}
                                </button>

                                {isLowStock && (
                                  <span className="inline-flex items-center gap-0.5 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-extrabold text-amber-900">
                                    <AlertTriangle className="h-2.5 w-2.5" />
                                    <span>Low Stock</span>
                                  </span>
                                )}

                                {hasDiscount && (
                                  <span className="rounded-full bg-rose-50 px-2 py-0.5 text-[10px] font-extrabold text-rose-700">
                                    Save ₵{savings.toFixed(2)}
                                  </span>
                                )}
                              </div>
                              <p className="mt-0.5 text-xs text-stone-500">
                                {product.category} • {product.size} •{" "}
                                <span className="font-extrabold text-stone-900">
                                  ₵{Number(product.price).toFixed(2)}
                                </span>
                              </p>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-1.5 self-end sm:self-center">
                            {/* Inline - / + Stock Stepper */}
                            <div
                              className="inline-flex items-center rounded-full border border-stone-200 bg-stone-50 p-0.5"
                              title="Quick-adjust stock quantity"
                            >
                              <button
                                type="button"
                                disabled={isAdjusting || qty === 0}
                                onClick={() =>
                                  handleInlineAdjustStock(product, -1)
                                }
                                className="rounded-full p-1.5 text-stone-700 transition hover:bg-white hover:text-rose-700 disabled:opacity-40"
                                title="Decrease stock by 1"
                              >
                                <Minus className="h-3 w-3" />
                              </button>
                              <span className="min-w-[1.75rem] px-1 text-center text-[11px] font-extrabold text-stone-900">
                                {qty !== null ? qty : product.in_stock ? "10" : "0"}
                              </span>
                              <button
                                type="button"
                                disabled={isAdjusting}
                                onClick={() =>
                                  handleInlineAdjustStock(product, 1)
                                }
                                className="rounded-full p-1.5 text-stone-700 transition hover:bg-white hover:text-emerald-700 disabled:opacity-40"
                                title="Increase stock by 1"
                              >
                                <Plus className="h-3 w-3" />
                              </button>
                            </div>

                            <button
                              type="button"
                              onClick={() => handleEditClick(product)}
                              className="inline-flex items-center gap-1 rounded-full border border-stone-200 px-3 py-1.5 text-xs font-bold text-stone-700 hover:border-rose-300 hover:text-rose-700"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                              <span>Edit</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDuplicateClick(product)}
                              className="inline-flex items-center gap-1 rounded-full border border-stone-200 px-3 py-1.5 text-xs font-bold text-stone-700 hover:border-rose-300 hover:text-rose-700"
                              title="Duplicate product"
                            >
                              <Copy className="h-3.5 w-3.5" />
                              <span>Copy</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteProduct(product)}
                              className="inline-flex items-center gap-1 rounded-full border border-stone-200 px-3 py-1.5 text-xs font-bold text-stone-600 hover:border-red-200 hover:bg-red-50 hover:text-red-700"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                              <span>Delete</span>
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </div>
        ) : activeTab === "orders" ? (
          /* Orders Tab */
          <div className="rounded-3xl border border-stone-200 bg-white p-5 shadow-xs sm:p-6">
            <div className="flex flex-col justify-between gap-3 lg:flex-row lg:items-center">
              <div className="flex flex-wrap items-center gap-3">
                <h2 className="text-lg font-extrabold text-stone-900">
                  Customer Orders ({filteredOrders.length})
                </h2>

                <button
                  type="button"
                  onClick={handleExportOrdersCsv}
                  className="inline-flex items-center gap-1.5 rounded-full border border-stone-200 bg-stone-50 px-3.5 py-1.5 text-xs font-extrabold text-stone-800 transition hover:border-rose-300 hover:bg-rose-50 hover:text-rose-800"
                  title="Download filtered orders as CSV for Excel"
                >
                  <Download className="h-3.5 w-3.5 text-rose-700" />
                  <span>Export CSV</span>
                </button>
              </div>

              <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
                <div className="relative w-full sm:w-60">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-stone-400" />
                  <input
                    type="text"
                    value={orderSearch}
                    onChange={(e) => setOrderSearch(e.target.value)}
                    placeholder="Name, phone, MoMo, ID..."
                    className="w-full rounded-full border border-stone-200 bg-stone-50 py-2 pl-9 pr-3 text-xs focus:border-rose-400 focus:bg-white focus:outline-none"
                  />
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {["All", ...ORDER_STATUSES].map((statusOption) => (
                    <button
                      key={statusOption}
                      type="button"
                      onClick={() => setOrderStatusFilter(statusOption)}
                      className={`rounded-full px-3 py-1 text-[11px] font-bold transition ${
                        orderStatusFilter === statusOption
                          ? "bg-stone-900 text-white"
                          : "bg-stone-100 text-stone-600 hover:bg-stone-200"
                      }`}
                    >
                      {statusOption}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {loadingOrders ? (
              <div className="flex items-center justify-center py-12 text-xs text-stone-500">
                <Loader2 className="mr-2 h-4 w-4 animate-spin text-rose-700" />
                <span>Loading orders...</span>
              </div>
            ) : filteredOrders.length === 0 ? (
              <div className="mt-6 rounded-2xl border border-dashed border-stone-300 p-8 text-center text-xs text-stone-500">
                No orders match this filter.
              </div>
            ) : (
              <div className="mt-5 space-y-4">
                {filteredOrders.map((order) => {
                  const waPhone = toWhatsAppPhone(order.customer_phone || "");
                  const summaryText =
                    Array.isArray(order.items) && order.items.length > 0
                      ? order.items
                          .map((item) => `${item.quantity}x ${item.name}`)
                          .join(", ")
                      : "your items";
                  const customerWaUrl = waPhone
                    ? `https://wa.me/${waPhone}?text=${encodeURIComponent(
                        `Hello ${order.customer_name}, update from RM Pixel & Glam regarding your order (${summaryText} — ₵${Number(
                          order.total_amount
                        ).toFixed(2)}). Status: ${order.status}.`
                      )}`
                    : null;

                  const deliveryFee = Number(order.delivery_fee || 0);
                  const totalAmount = Number(order.total_amount || 0);
                  const subtotal = Math.max(0, totalAmount - deliveryFee);

                  return (
                    <div
                      key={order.id}
                      className="rounded-2xl border border-stone-200 bg-stone-50/50 p-4"
                    >
                      <div className="flex flex-col justify-between gap-3 lg:flex-row lg:items-start">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="text-sm font-extrabold text-stone-900">
                              {order.customer_name}{" "}
                              <span className="font-semibold text-stone-500">
                                • {order.customer_phone}
                              </span>
                            </p>

                            {order.payment_method && (
                              <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2.5 py-0.5 text-[10px] font-extrabold text-rose-800">
                                <CreditCard className="h-3 w-3" />
                                <span>{order.payment_method}</span>
                              </span>
                            )}
                          </div>

                          <p className="mt-0.5 text-xs text-stone-600">
                            {order.delivery_address}
                          </p>

                          <div className="mt-1.5 flex flex-wrap items-center gap-3 text-[11px] font-semibold text-stone-500">
                            <span className="inline-flex items-center gap-1">
                              <Clock className="h-3 w-3 text-stone-400" />
                              <span>
                                {formatOrderTimestamp(order.created_at)}
                              </span>
                            </span>

                            {deliveryFee > 0 && (
                              <span className="inline-flex items-center gap-1 text-stone-600">
                                <Truck className="h-3 w-3 text-stone-400" />
                                <span>
                                  Items ₵{subtotal.toFixed(2)} + Delivery ₵
                                  {deliveryFee.toFixed(2)}
                                </span>
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-base font-extrabold text-stone-900">
                            ₵{totalAmount.toFixed(2)}
                          </span>

                          <button
                            type="button"
                            onClick={() => setPrintableOrder(order)}
                            className="inline-flex items-center gap-1 rounded-full border border-stone-200 bg-white px-3 py-1.5 text-xs font-bold text-stone-700 transition hover:border-rose-300 hover:text-rose-700"
                            title="Open printable rider receipt"
                          >
                            <Printer className="h-3.5 w-3.5" />
                            <span>Receipt</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => handleCopyOrderSummary(order)}
                            className="inline-flex items-center gap-1 rounded-full border border-stone-200 bg-white px-3 py-1.5 text-xs font-bold text-stone-700 transition hover:border-rose-300 hover:text-rose-700"
                            title="Copy order receipt summary"
                          >
                            <Copy className="h-3.5 w-3.5" />
                            <span>Copy</span>
                          </button>

                          {customerWaUrl && (
                            <a
                              href={customerWaUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 rounded-full border border-emerald-300 bg-emerald-50 px-3 py-1.5 text-xs font-extrabold text-emerald-900 transition hover:bg-emerald-100"
                            >
                              <MessageCircle className="h-3.5 w-3.5 text-emerald-700" />
                              <span>WhatsApp</span>
                            </a>
                          )}

                          <select
                            value={order.status}
                            disabled={updatingOrderId === order.id}
                            onChange={(e) =>
                              handleOrderStatusChange(order.id, e.target.value)
                            }
                            className="rounded-full border border-stone-300 bg-white px-3.5 py-1.5 text-xs font-extrabold text-stone-800 focus:border-rose-500 focus:outline-none"
                          >
                            {ORDER_STATUSES.map((st) => (
                              <option key={st} value={st}>
                                {st}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>

                      {Array.isArray(order.items) && order.items.length > 0 && (
                        <div className="mt-3 flex flex-wrap gap-2 border-t border-stone-200/80 pt-3">
                          {order.items.map((item, index) => (
                            <span
                              key={index}
                              className="rounded-full bg-white px-3 py-1 text-xs font-semibold text-stone-700 ring-1 ring-stone-200"
                            >
                              {item.quantity}x {item.name} (₵
                              {Number(item.price).toFixed(2)})
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        ) : activeTab === "customers" ? (
          /* Customers Directory & New Stock Broadcast Helper Tab */
          <div className="space-y-6">
            {/* WhatsApp Broadcast / New Stock Alert Helper */}
            <div className="rounded-3xl border border-rose-200/80 bg-white p-5 shadow-xs sm:p-6">
              <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                <div className="flex items-center gap-2">
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-rose-100 text-rose-700">
                    <Megaphone className="h-4 w-4" />
                  </div>
                  <div>
                    <h2 className="text-base font-extrabold text-stone-900">
                      New Stock WhatsApp Promo Helper
                    </h2>
                    <p className="text-xs text-stone-500">
                      Edit your announcement below, copy it for WhatsApp Status /
                      Broadcast, or send directly to any customer.
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleCopyBroadcastMessage}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-rose-700 px-4 py-2 text-xs font-extrabold text-white shadow-2xs transition hover:bg-rose-800"
                >
                  <Copy className="h-3.5 w-3.5" />
                  <span>Copy Broadcast Message</span>
                </button>
              </div>

              <textarea
                rows={2}
                value={broadcastMessage}
                onChange={(e) => setBroadcastMessage(e.target.value)}
                className="mt-3 w-full rounded-2xl border border-stone-200 bg-stone-50/70 px-3.5 py-2.5 text-xs leading-relaxed text-stone-800 focus:border-rose-500 focus:bg-white focus:outline-none"
              />
            </div>

            {/* Customer Directory List */}
            <div className="rounded-3xl border border-stone-200 bg-white p-5 shadow-xs sm:p-6">
              <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                <div>
                  <h2 className="text-lg font-extrabold text-stone-900">
                    Customer Directory ({filteredCustomers.length})
                  </h2>
                  <p className="mt-0.5 text-xs text-stone-500">
                    Grouped by phone number, ranked by total spend in Cape
                    Coast.
                  </p>
                </div>

                <div className="relative w-full sm:w-64">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-stone-400" />
                  <input
                    type="text"
                    value={customerSearch}
                    onChange={(e) => setCustomerSearch(e.target.value)}
                    placeholder="Search customer or phone..."
                    className="w-full rounded-full border border-stone-200 bg-stone-50 py-2 pl-9 pr-3 text-xs focus:border-rose-400 focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              {loadingOrders ? (
                <div className="flex items-center justify-center py-12 text-xs text-stone-500">
                  <Loader2 className="mr-2 h-4 w-4 animate-spin text-rose-700" />
                  <span>Loading customer directory...</span>
                </div>
              ) : filteredCustomers.length === 0 ? (
                <div className="mt-6 rounded-2xl border border-dashed border-stone-300 p-8 text-center text-xs text-stone-500">
                  No customers found yet.
                </div>
              ) : (
                <div className="mt-5 divide-y divide-stone-100">
                  {filteredCustomers.map((cust) => {
                    const waPhone = toWhatsAppPhone(cust.displayPhone);
                    const personalizedAlert = `Hi ${cust.name}! ${broadcastMessage.trim()}`;
                    const promoWaUrl = waPhone
                      ? `https://wa.me/${waPhone}?text=${encodeURIComponent(
                          personalizedAlert
                        )}`
                      : null;

                    return (
                      <div
                        key={cust.phoneKey}
                        className="flex flex-col justify-between gap-3 py-4 sm:flex-row sm:items-center"
                      >
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="text-sm font-extrabold text-stone-900">
                              {cust.name}
                            </p>
                            <span className="text-xs font-semibold text-stone-500">
                              {cust.displayPhone}
                            </span>
                            {cust.orderCount > 1 && (
                              <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[10px] font-extrabold text-amber-950">
                                Repeat Buyer ({cust.orderCount} orders)
                              </span>
                            )}
                          </div>

                          <p className="mt-1 truncate text-xs text-stone-500">
                            Last order:{" "}
                            {formatOrderTimestamp(cust.lastOrderDate)}
                            {cust.lastAddress
                              ? ` • ${cust.lastAddress.split(" [")[0]}`
                              : ""}
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-3 self-end sm:self-center">
                          <div className="text-right">
                            <p className="text-sm font-extrabold text-rose-700">
                              ₵{cust.totalSpent.toFixed(2)}
                            </p>
                            <p className="text-[11px] font-semibold text-stone-500">
                              {cust.orderCount}{" "}
                              {cust.orderCount === 1 ? "order" : "orders"} (
                              {cust.deliveredCount} delivered)
                            </p>
                          </div>

                          {promoWaUrl && (
                            <a
                              href={promoWaUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1.5 rounded-full border border-emerald-300 bg-emerald-50 px-3.5 py-2 text-xs font-extrabold text-emerald-900 transition hover:bg-emerald-100"
                              title="Send new stock promo message on WhatsApp"
                            >
                              <MessageCircle className="h-3.5 w-3.5 text-emerald-700" />
                              <span>Send Stock Alert</span>
                            </a>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        ) : (
          /* Reviews Moderation Tab */
          <div className="rounded-3xl border border-stone-200 bg-white p-5 shadow-xs sm:p-6">
            <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
              <div>
                <h2 className="text-lg font-extrabold text-stone-900">
                  Customer Reviews Moderation ({reviews.length})
                </h2>
                <p className="mt-0.5 text-xs text-stone-500">
                  Approve or hide reviews displayed publicly on your RM Pixel
                  &amp; Glam storefront.
                </p>
              </div>
            </div>

            {loadingReviews ? (
              <div className="flex items-center justify-center py-12 text-xs text-stone-500">
                <Loader2 className="mr-2 h-4 w-4 animate-spin text-rose-700" />
                <span>Loading reviews...</span>
              </div>
            ) : reviews.length === 0 ? (
              <div className="mt-6 rounded-2xl border border-dashed border-stone-300 p-8 text-center text-xs text-stone-500">
                No customer reviews submitted yet.
              </div>
            ) : (
              <div className="mt-5 divide-y divide-stone-100">
                {reviews.map((rev) => {
                  const isBusy = moderatingReviewId === rev.id;
                  return (
                    <div
                      key={rev.id}
                      className="flex flex-col justify-between gap-3 py-4 sm:flex-row sm:items-start"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="text-sm font-extrabold text-stone-900">
                            {rev.reviewer_name}
                          </p>
                          {rev.location && (
                            <span className="text-xs font-semibold text-stone-500">
                              • {rev.location}
                            </span>
                          )}
                          <span
                            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-extrabold ${
                              rev.approved
                                ? "bg-emerald-50 text-emerald-800"
                                : "bg-stone-200 text-stone-700"
                            }`}
                          >
                            <BadgeCheck className="h-3 w-3" />
                            <span>
                              {rev.approved ? "Visible on Store" : "Hidden"}
                            </span>
                          </span>
                        </div>

                        <div className="mt-1 flex items-center gap-2">
                          <div className="flex items-center gap-0.5">
                            {Array.from({ length: 5 }).map((_, idx) => (
                              <Star
                                key={idx}
                                className={`h-3.5 w-3.5 ${
                                  idx < Number(rev.rating || 5)
                                    ? "fill-amber-400 text-amber-400"
                                    : "text-stone-300"
                                }`}
                              />
                            ))}
                          </div>
                          {rev.product_name && (
                            <span className="text-[11px] font-bold text-rose-700">
                              {rev.product_name}
                            </span>
                          )}
                        </div>

                        <p className="mt-2 text-xs leading-relaxed text-stone-700 sm:text-sm">
                          &ldquo;{rev.comment}&rdquo;
                        </p>
                      </div>

                      <div className="flex shrink-0 items-center gap-2 self-end sm:self-center">
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleToggleReviewApproval(rev)}
                          className={`rounded-full px-3.5 py-1.5 text-xs font-extrabold transition ${
                            rev.approved
                              ? "border border-stone-200 bg-stone-50 text-stone-700 hover:bg-stone-100"
                              : "bg-emerald-700 text-white hover:bg-emerald-800"
                          }`}
                        >
                          {rev.approved ? "Hide" : "Approve"}
                        </button>

                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleDeleteReview(rev)}
                          className="inline-flex items-center gap-1 rounded-full border border-stone-200 px-3 py-1.5 text-xs font-bold text-stone-600 hover:border-red-200 hover:bg-red-50 hover:text-red-700"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          <span>Delete</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
}