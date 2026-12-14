"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  Download,
  Share2,
  MessageCircle,
  Printer,
  CheckCircle2,
  X,
  Copy,
  Sparkles,
  Receipt,
} from "lucide-react";

export interface CustomerReceiptData {
  orderId: string;
  createdAt: string;
  customerName: string;
  customerPhone: string;
  deliveryZone: string;
  deliveryAddress: string;
  paymentMethod: string;
  items: {
    name: string;
    price: number;
    quantity: number;
  }[];
  subtotal: number;
  deliveryFee: number;
  totalAmount: number;
}

interface FlyerModalProps {
  isOpen: boolean;
  onClose: () => void;
  storeUrl?: string;
}

export function StoreFlyerModal({
  isOpen,
  onClose,
  storeUrl,
}: FlyerModalProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [flyerDataUrl, setFlyerDataUrl] = useState<string>("");
  const [copiedNotice, setCopiedNotice] = useState<string | null>(null);

  const liveUrl =
    storeUrl ||
    (typeof window !== "undefined"
      ? window.location.origin
      : "https://rmpixelandglam.vercel.app");

  const promoCaption = `✨ RM PIXEL & GLAM — Cape Coast's Home of Luxury Scents & Skincare! ✨\n\n🌸 Authentic Arabian & Designer Box Perfumes\n💧 Glowing Facial Serums & Skincare\n🌿 Hair Growth Oils, Shower Gels & Deodorants\n\n🚚 Same-Day Delivery in Cape Coast\n💳 MTN MoMo & Pay on Delivery Available\n\n🛍️ Shop Online Now: ${liveUrl}\n📲 WhatsApp Orders: 024 648 7063\n\n#RMPixelAndGlam #CapeCoast #GhanaPerfumes #ArabianPerfumes #SkincareGhana #CapeCoastBusiness`;

  useEffect(() => {
    if (!isOpen) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const W = 1080;
    const H = 1350;
    canvas.width = W;
    canvas.height = H;

    // 1. Background luxury gradient
    const bgGrad = ctx.createLinearGradient(0, 0, W, H);
    bgGrad.addColorStop(0, "#1C1917"); // stone-900
    bgGrad.addColorStop(0.5, "#4C0519"); // rose-950
    bgGrad.addColorStop(1, "#1C1917");
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, W, H);

    // 2. Subtle decorative glow circles
    const glow1 = ctx.createRadialGradient(220, 220, 20, 220, 220, 380);
    glow1.addColorStop(0, "rgba(244, 63, 94, 0.30)");
    glow1.addColorStop(1, "rgba(244, 63, 94, 0)");
    ctx.fillStyle = glow1;
    ctx.fillRect(0, 0, W, H);

    const glow2 = ctx.createRadialGradient(860, 1080, 20, 860, 1080, 420);
    glow2.addColorStop(0, "rgba(251, 191, 36, 0.22)");
    glow2.addColorStop(1, "rgba(251, 191, 36, 0)");
    ctx.fillStyle = glow2;
    ctx.fillRect(0, 0, W, H);

    // 3. Gold inner border frame
    ctx.strokeStyle = "rgba(253, 224, 71, 0.45)";
    ctx.lineWidth = 3;
    ctx.strokeRect(44, 44, W - 88, H - 88);

    ctx.strokeStyle = "rgba(255, 255, 255, 0.14)";
    ctx.lineWidth = 1.5;
    ctx.strokeRect(60, 60, W - 120, H - 120);

    // 4. Top pill badge
    ctx.fillStyle = "rgba(255, 255, 255, 0.12)";
    roundRect(ctx, W / 2 - 220, 96, 440, 52, 26);
    ctx.fill();

    ctx.fillStyle = "#FDE68A";
    ctx.font = "bold 22px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("CAPE COAST • GHANA", W / 2, 130);

    // 5. Brand Name
    ctx.fillStyle = "#FFFFFF";
    ctx.font = "900 76px sans-serif";
    ctx.fillText("RM PIXEL & GLAM", W / 2, 245);

    ctx.fillStyle = "#FDA4AF";
    ctx.font = "600 30px sans-serif";
    ctx.fillText("Authentic Fragrances • Skincare • Beauty Essentials", W / 2, 300);

    // Divider line
    ctx.strokeStyle = "rgba(253, 230, 138, 0.4)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(240, 340);
    ctx.lineTo(840, 340);
    ctx.stroke();

    // 6. Feature Cards (2x2 Grid)
    const highlights = [
      {
        title: "ARABIAN & BOX PERFUMES",
        sub: "Lattafa, Club de Nuit, Oud & Long-Lasting Scents",
      },
      {
        title: "GLOWING FACIAL CARE",
        sub: "Vitamin C Serums, Cleansers, Toners & Moisturizers",
      },
      {
        title: "HAIR GROWTH & BODY",
        sub: "Organic Hair Oils, Shower Gels, Deodorants & Pomades",
      },
      {
        title: "100% SEALED & ORIGINAL",
        sub: "Curated Quality Products at Friendly Prices",
      },
    ];

    const cardW = 450;
    const cardH = 195;
    const startX = 75;
    const startY = 390;
    const gapX = 30;
    const gapY = 28;

    highlights.forEach((item, index) => {
      const col = index % 2;
      const row = Math.floor(index / 2);
      const x = startX + col * (cardW + gapX);
      const y = startY + row * (cardH + gapY);

      ctx.fillStyle = "rgba(255, 255, 255, 0.08)";
      roundRect(ctx, x, y, cardW, cardH, 24);
      ctx.fill();

      ctx.strokeStyle = "rgba(253, 164, 175, 0.28)";
      ctx.lineWidth = 1.5;
      roundRect(ctx, x, y, cardW, cardH, 24);
      ctx.stroke();

      ctx.fillStyle = "#FDE68A";
      ctx.font = "800 24px sans-serif";
      ctx.textAlign = "left";
      ctx.fillText(`✦ ${item.title}`, x + 28, y + 62);

      ctx.fillStyle = "#F5F5F4";
      ctx.font = "500 22px sans-serif";
      wrapCanvasText(ctx, item.sub, x + 28, y + 108, cardW - 56, 32);
    });

    // 7. Delivery & Payment Banner
    ctx.fillStyle = "#BE123C"; // rose-700
    roundRect(ctx, 75, 855, W - 150, 150, 28);
    ctx.fill();

    ctx.textAlign = "center";
    ctx.fillStyle = "#FFFFFF";
    ctx.font = "900 32px sans-serif";
    ctx.fillText("🚚 SAME-DAY DELIVERY ACROSS CAPE COAST", W / 2, 916);

    ctx.fillStyle = "#FFE4E6";
    ctx.font = "700 25px sans-serif";
    ctx.fillText(
      "Pay Easily via MTN MoMo or Pay on Delivery",
      W / 2,
      966
    );

    // 8. Website & WhatsApp Callout Box
    ctx.fillStyle = "#FAF8F5";
    roundRect(ctx, 75, 1040, W - 150, 215, 28);
    ctx.fill();

    ctx.fillStyle = "#881337";
    ctx.font = "800 24px sans-serif";
    ctx.fillText("ORDER ONLINE 24/7 AT OUR STOREFRONT:", W / 2, 1096);

    ctx.fillStyle = "#1C1917";
    ctx.font = "900 34px sans-serif";
    const cleanDisplayUrl = liveUrl.replace(/^https?:\/\//, "");
    ctx.fillText(cleanDisplayUrl, W / 2, 1148);

    ctx.fillStyle = "#065F46";
    ctx.font = "800 28px sans-serif";
    ctx.fillText("📲 WhatsApp / Call: 024 648 7063", W / 2, 1206);

    setFlyerDataUrl(canvas.toDataURL("image/png"));
  }, [isOpen, liveUrl]);

  const showNotice = (msg: string) => {
    setCopiedNotice(msg);
    setTimeout(() => setCopiedNotice(null), 3000);
  };

  const handleDownloadFlyer = () => {
    if (!flyerDataUrl) return;
    const link = document.createElement("a");
    link.href = flyerDataUrl;
    link.download = "RM-Pixel-and-Glam-Flyer.png";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showNotice("Flyer saved! Ready to post on TikTok, WhatsApp & Facebook.");
  };

  const handleNativeOrImageShare = async () => {
    try {
      if (
        flyerDataUrl &&
        typeof navigator !== "undefined" &&
        navigator.share &&
        navigator.canShare
      ) {
        const res = await fetch(flyerDataUrl);
        const blob = await res.blob();
        const file = new File([blob], "RM-Pixel-and-Glam-Flyer.png", {
          type: "image/png",
        });

        if (navigator.canShare({ files: [file] })) {
          await navigator.share({
            title: "RM Pixel & Glam — Cape Coast",
            text: promoCaption,
            files: [file],
          });
          return;
        }
      }
      await navigator.clipboard.writeText(promoCaption);
      showNotice("Promo caption & store link copied! Paste in TikTok or Facebook.");
    } catch {
      // user cancelled share sheet
    }
  };

  const handleShareWhatsApp = () => {
    const url = `https://wa.me/?text=${encodeURIComponent(promoCaption)}`;
    window.open(url, "_blank", "noopener,noreferrer");
  };

  const handleShareFacebook = () => {
    const fbUrl = `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(
      liveUrl
    )}&quote=${encodeURIComponent(promoCaption)}`;
    window.open(fbUrl, "_blank", "noopener,noreferrer");
  };

  const handleShareTikTok = async () => {
    handleDownloadFlyer();
    try {
      await navigator.clipboard.writeText(promoCaption);
      showNotice(
        "Flyer downloaded & TikTok hashtags copied! Upload the image on TikTok."
      );
    } catch {
      showNotice("Flyer downloaded! Upload it to TikTok.");
    }
    setTimeout(() => {
      window.open("https://www.tiktok.com/upload", "_blank", "noopener,noreferrer");
    }, 900);
  };

  if (!isOpen) return null;

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-xs"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-3xl bg-white p-5 shadow-2xl sm:p-6"
      >
        <div className="flex items-center justify-between border-b border-stone-200 pb-3">
          <div className="flex items-center gap-2 text-rose-700">
            <Sparkles className="h-4 w-4" />
            <span className="text-xs font-extrabold uppercase tracking-wider">
              Official Store Flyer
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-1.5 text-stone-500 hover:bg-stone-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="mt-2 text-xs text-stone-500">
          Download our store flyer or share it directly with friends on
          WhatsApp, Facebook, and TikTok.
        </p>

        {/* Hidden canvas used to render high-res PNG */}
        <canvas ref={canvasRef} className="hidden" />

        {/* Preview Image */}
        <div className="mt-3 overflow-hidden rounded-2xl border border-stone-200 bg-stone-900 shadow-inner">
          {flyerDataUrl ? (
            <img
              src={flyerDataUrl}
              alt="RM Pixel & Glam Promotional Flyer"
              className="mx-auto max-h-[360px] w-auto object-contain"
            />
          ) : (
            <div className="flex h-64 items-center justify-center text-xs text-stone-300">
              Generating flyer...
            </div>
          )}
        </div>

        {copiedNotice && (
          <div className="mt-3 flex items-center justify-center gap-1.5 rounded-xl bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-800">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{copiedNotice}</span>
          </div>
        )}

        {/* Primary Download & Mobile Share */}
        <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
          <button
            type="button"
            onClick={handleDownloadFlyer}
            className="inline-flex items-center justify-center gap-2 rounded-full bg-rose-700 px-4 py-3 text-xs font-extrabold text-white shadow-sm transition hover:bg-rose-800"
          >
            <Download className="h-4 w-4" />
            <span>Download Flyer (PNG)</span>
          </button>

          <button
            type="button"
            onClick={handleNativeOrImageShare}
            className="inline-flex items-center justify-center gap-2 rounded-full border border-stone-300 bg-stone-900 px-4 py-3 text-xs font-extrabold text-white transition hover:bg-stone-800"
          >
            <Share2 className="h-4 w-4" />
            <span>Share Image / Link</span>
          </button>
        </div>

        {/* Social Platform Buttons */}
        <div className="mt-3 grid grid-cols-3 gap-2">
          <button
            type="button"
            onClick={handleShareWhatsApp}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-emerald-300 bg-emerald-50 px-3 py-2.5 text-xs font-extrabold text-emerald-900 transition hover:bg-emerald-100"
          >
            <MessageCircle className="h-3.5 w-3.5 text-emerald-700" />
            <span>WhatsApp</span>
          </button>

          <button
            type="button"
            onClick={handleShareFacebook}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-blue-200 bg-blue-50 px-3 py-2.5 text-xs font-extrabold text-blue-900 transition hover:bg-blue-100"
          >
            <span>Facebook</span>
          </button>

          <button
            type="button"
            onClick={handleShareTikTok}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-stone-300 bg-stone-100 px-3 py-2.5 text-xs font-extrabold text-stone-900 transition hover:bg-stone-200"
          >
            <span>TikTok</span>
          </button>
        </div>
      </div>
    </div>
  );
}

interface CustomerReceiptModalProps {
  receipt: CustomerReceiptData | null;
  onClose: () => void;
}

export function CustomerReceiptModal({
  receipt,
  onClose,
}: CustomerReceiptModalProps) {
  const [receiptPngUrl, setReceiptPngUrl] = useState<string>("");
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!receipt) return;
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const W = 800;
    const dynamicHeight = 640 + receipt.items.length * 46;
    canvas.width = W;
    canvas.height = dynamicHeight;

    // White receipt paper
    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(0, 0, W, dynamicHeight);

    // Top rose accent bar
    ctx.fillStyle = "#BE123C";
    ctx.fillRect(0, 0, W, 18);

    // Header
    ctx.fillStyle = "#1C1917";
    ctx.font = "900 36px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("RM PIXEL & GLAM", W / 2, 78);

    ctx.fillStyle = "#78716C";
    ctx.font = "600 20px sans-serif";
    ctx.fillText("Cape Coast, Ghana • Tel / WhatsApp: 024 648 7063", W / 2, 112);

    ctx.fillStyle = "#BE123C";
    ctx.font = "800 20px sans-serif";
    ctx.fillText(
      `OFFICIAL CUSTOMER RECEIPT • #${receipt.orderId.slice(0, 8).toUpperCase()}`,
      W / 2,
      150
    );

    // Dashed divider
    drawDashedLine(ctx, 50, 178, W - 50);

    // Customer details
    ctx.textAlign = "left";
    ctx.fillStyle = "#292524";
    ctx.font = "700 20px sans-serif";
    ctx.fillText(`Date: ${receipt.createdAt}`, 55, 218);
    ctx.fillText(`Customer: ${receipt.customerName}`, 55, 252);
    ctx.fillText(`Phone: ${receipt.customerPhone}`, 55, 286);
    ctx.fillText(
      `Delivery: ${receipt.deliveryZone} — ${receipt.deliveryAddress}`,
      55,
      320
    );
    ctx.fillText(`Payment: ${receipt.paymentMethod}`, 55, 354);

    drawDashedLine(ctx, 50, 382, W - 50);

    // Items header
    ctx.fillStyle = "#78716C";
    ctx.font = "800 18px sans-serif";
    ctx.fillText("ITEM", 55, 416);
    ctx.textAlign = "right";
    ctx.fillText("AMOUNT", W - 55, 416);

    let y = 458;
    receipt.items.forEach((item) => {
      ctx.textAlign = "left";
      ctx.fillStyle = "#1C1917";
      ctx.font = "600 20px sans-serif";
      ctx.fillText(`${item.quantity}x ${item.name}`, 55, y);

      ctx.textAlign = "right";
      ctx.font = "700 20px sans-serif";
      ctx.fillText(
        `₵${(Number(item.price) * item.quantity).toFixed(2)}`,
        W - 55,
        y
      );
      y += 44;
    });

    drawDashedLine(ctx, 50, y + 6, W - 50);
    y += 46;

    // Totals
    ctx.textAlign = "left";
    ctx.fillStyle = "#57534E";
    ctx.font = "600 20px sans-serif";
    ctx.fillText("Items Subtotal", 55, y);
    ctx.textAlign = "right";
    ctx.fillText(`₵${receipt.subtotal.toFixed(2)}`, W - 55, y);
    y += 38;

    ctx.textAlign = "left";
    ctx.fillText(`Delivery (${receipt.deliveryZone})`, 55, y);
    ctx.textAlign = "right";
    ctx.fillText(
      receipt.deliveryFee === 0
        ? "FREE"
        : `₵${receipt.deliveryFee.toFixed(2)}`,
      W - 55,
      y
    );
    y += 48;

    ctx.textAlign = "left";
    ctx.fillStyle = "#1C1917";
    ctx.font = "900 28px sans-serif";
    ctx.fillText("TOTAL PAID / DUE", 55, y);
    ctx.textAlign = "right";
    ctx.fillStyle = "#BE123C";
    ctx.fillText(`₵${receipt.totalAmount.toFixed(2)}`, W - 55, y);

    // Footer thank you
    ctx.textAlign = "center";
    ctx.fillStyle = "#78716C";
    ctx.font = "600 18px sans-serif";
    ctx.fillText(
      "Thank you for shopping with RM Pixel & Glam!",
      W / 2,
      dynamicHeight - 36
    );

    setReceiptPngUrl(canvas.toDataURL("image/png"));
  }, [receipt]);

  if (!receipt) return null;

  const receiptTextSummary = [
    `🧾 RM Pixel & Glam Receipt #${receipt.orderId.slice(0, 8).toUpperCase()}`,
    `Date: ${receipt.createdAt}`,
    `Customer: ${receipt.customerName} (${receipt.customerPhone})`,
    `Delivery: ${receipt.deliveryZone} — ${receipt.deliveryAddress}`,
    `Payment: ${receipt.paymentMethod}`,
    ``,
    ...receipt.items.map(
      (i) =>
        `• ${i.quantity}x ${i.name} — ₵${(Number(i.price) * i.quantity).toFixed(2)}`
    ),
    ``,
    `Subtotal: ₵${receipt.subtotal.toFixed(2)}`,
    `Delivery: ₵${receipt.deliveryFee.toFixed(2)}`,
    `Total: ₵${receipt.totalAmount.toFixed(2)}`,
  ].join("\n");

  const handleDownloadReceiptPng = () => {
    if (!receiptPngUrl) return;
    const link = document.createElement("a");
    link.href = receiptPngUrl;
    link.download = `RM-Pixel-Glam-Receipt-${receipt.orderId.slice(0, 8)}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setStatusMsg("Receipt downloaded to your device!");
    setTimeout(() => setStatusMsg(null), 3000);
  };

  const handleCopyReceipt = async () => {
    try {
      await navigator.clipboard.writeText(receiptTextSummary);
      setStatusMsg("Receipt copied to clipboard!");
      setTimeout(() => setStatusMsg(null), 3000);
    } catch {
      // ignore
    }
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative max-h-[92vh] w-full max-w-md overflow-y-auto rounded-3xl bg-white p-5 shadow-2xl sm:p-6"
      >
        <div className="flex items-center justify-between border-b border-stone-200 pb-3">
          <div className="flex items-center gap-2 text-emerald-700">
            <Receipt className="h-4 w-4" />
            <span className="text-xs font-extrabold uppercase tracking-wider">
              Order Confirmed • Customer Receipt
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-1.5 text-stone-500 hover:bg-stone-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Receipt Card */}
        <div className="mt-4 rounded-2xl border border-stone-200 bg-[#FAF8F5] p-4 text-xs text-stone-800">
          <div className="border-b border-dashed border-stone-300 pb-3 text-center">
            <p className="text-base font-extrabold text-stone-900">
              RM Pixel &amp; Glam
            </p>
            <p className="text-[11px] text-stone-500">
              Cape Coast, Ghana • WhatsApp: 024 648 7063
            </p>
            <p className="mt-1 font-mono text-[11px] font-bold text-rose-700">
              Receipt #{receipt.orderId.slice(0, 8).toUpperCase()} •{" "}
              {receipt.createdAt}
            </p>
          </div>

          <div className="mt-3 space-y-1 border-b border-dashed border-stone-300 pb-3">
            <p>
              <span className="font-bold">Name:</span> {receipt.customerName}
            </p>
            <p>
              <span className="font-bold">Phone:</span> {receipt.customerPhone}
            </p>
            <p>
              <span className="font-bold">Delivery:</span>{" "}
              {receipt.deliveryZone} — {receipt.deliveryAddress}
            </p>
            <p>
              <span className="font-bold">Payment:</span>{" "}
              {receipt.paymentMethod}
            </p>
          </div>

          <div className="mt-3 space-y-1.5 border-b border-dashed border-stone-300 pb-3">
            {receipt.items.map((item, idx) => (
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
            <div className="flex justify-between text-stone-600">
              <span>Subtotal</span>
              <span>₵{receipt.subtotal.toFixed(2)}</span>
            </div>
            <div className="flex justify-between text-stone-600">
              <span>Delivery ({receipt.deliveryZone})</span>
              <span>
                {receipt.deliveryFee === 0
                  ? "FREE"
                  : `₵${receipt.deliveryFee.toFixed(2)}`}
              </span>
            </div>
            <div className="flex justify-between pt-1.5 text-sm font-extrabold text-stone-950">
              <span>Total</span>
              <span className="text-rose-700">
                ₵{receipt.totalAmount.toFixed(2)}
              </span>
            </div>
          </div>
        </div>

        {statusMsg && (
          <p className="mt-3 rounded-xl bg-emerald-50 px-3 py-2 text-center text-xs font-bold text-emerald-800">
            {statusMsg}
          </p>
        )}

        {/* Action Buttons */}
        <div className="mt-4 grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={handleDownloadReceiptPng}
            className="inline-flex items-center justify-center gap-1.5 rounded-full bg-rose-700 px-4 py-3 text-xs font-extrabold text-white shadow-sm transition hover:bg-rose-800"
          >
            <Download className="h-4 w-4" />
            <span>Download Receipt</span>
          </button>

          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center justify-center gap-1.5 rounded-full border border-stone-200 bg-white px-4 py-3 text-xs font-extrabold text-stone-800 hover:bg-stone-50"
          >
            <Printer className="h-4 w-4" />
            <span>Print / PDF</span>
          </button>
        </div>

        <div className="mt-2 grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={handleCopyReceipt}
            className="inline-flex items-center justify-center gap-1.5 rounded-full border border-stone-200 bg-stone-50 px-3 py-2.5 text-xs font-bold text-stone-700 hover:bg-stone-100"
          >
            <Copy className="h-3.5 w-3.5" />
            <span>Copy Text</span>
          </button>

          <a
            href={`https://wa.me/233246487063?text=${encodeURIComponent(
              receiptTextSummary
            )}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center gap-1.5 rounded-full border border-emerald-300 bg-emerald-50 px-3 py-2.5 text-xs font-extrabold text-emerald-900 hover:bg-emerald-100"
          >
            <MessageCircle className="h-3.5 w-3.5 text-emerald-700" />
            <span>Confirm on WhatsApp</span>
          </a>
        </div>
      </div>
    </div>
  );
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawDashedLine(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y: number,
  x2: number
) {
  ctx.save();
  ctx.strokeStyle = "#D6D3D1";
  ctx.lineWidth = 2;
  ctx.setLineDash([8, 6]);
  ctx.beginPath();
  ctx.moveTo(x1, y);
  ctx.lineTo(x2, y);
  ctx.stroke();
  ctx.restore();
}

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number
) {
  const words = text.split(" ");
  let line = "";
  let currentY = y;

  for (let n = 0; n < words.length; n++) {
    const testLine = line + words[n] + " ";
    const metrics = ctx.measureText(testLine);
    if (metrics.width > maxWidth && n > 0) {
      ctx.fillText(line.trim(), x, currentY);
      line = words[n] + " ";
      currentY += lineHeight;
    } else {
      line = testLine;
    }
  }
  ctx.fillText(line.trim(), x, currentY);
}