"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  CheckCircle,
  CreditCard,
  DeviceMobile,
  Bank,
  LockKey,
  X,
  Receipt,
  Copy,
} from "@phosphor-icons/react";
import { toast } from "sonner";
import { useApp } from "@/components/providers/AppProvider";
import { formatMoney, formatPaymentMethod } from "@/modules/i18n/format";
import type { PaymentMethod, PaymentReceipt } from "@/modules/payments/gateway";
import { cn } from "@/lib/utils";

const METHODS: {
  id: PaymentMethod;
  label: string;
  subtitle: string;
  placeholder: string;
  icon: React.ComponentType<{ size?: number; weight?: "bold" | "duotone" | "regular" }>;
}[] = [
  {
    id: "BKASH",
    label: "bKash",
    subtitle: "Instant MFS Wallet",
    placeholder: "017XX-XXXXXX",
    icon: DeviceMobile,
  },
  {
    id: "NAGAD",
    label: "Nagad",
    subtitle: "Instant MFS Wallet",
    placeholder: "018XX-XXXXXX",
    icon: DeviceMobile,
  },
  {
    id: "SSLCOMMERZ_CARD",
    label: "SSLCommerz",
    subtitle: "Visa / Mastercard / Amex",
    placeholder: "4532 **** **** 8810",
    icon: CreditCard,
  },
  {
    id: "BANK_RTGS",
    label: "Bank RTGS / NPSB",
    subtitle: "Corporate Treasury Transfer",
    placeholder: "EBL / City Bank A/C Ref",
    icon: Bank,
  },
];

export function PaymentCheckoutDialog() {
  const {
    checkoutIntent,
    closeCheckout,
    currency,
    locale,
    user,
    refreshUser,
    platformSettings,
  } = useApp();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const receiptRef = useRef<PaymentReceipt | null>(null);
  const intentRef = useRef(checkoutIntent);
  intentRef.current = checkoutIntent;

  const usdRate = platformSettings.usd_exchange_rate;

  const [method, setMethod] = useState<PaymentMethod>("BKASH");
  const [account, setAccount] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [receipt, setReceipt] = useState<PaymentReceipt | null>(null);

  useEffect(() => {
    receiptRef.current = receipt;
  }, [receipt]);

  useEffect(() => {
    const dlg = dialogRef.current;
    if (!dlg) return;
    if (checkoutIntent && !dlg.open) {
      setReceipt(null);
      receiptRef.current = null;
      setMethod("BKASH");
      setAccount(user?.phone || "");
      dlg.showModal();
    } else if (!checkoutIntent && dlg.open) {
      dlg.close();
    }
  }, [checkoutIntent, user]);

  useEffect(() => {
    const dlg = dialogRef.current;
    if (!dlg) return;
    const onClose = () => {
      dlg.returnValue = "";
      const doneCallback = receiptRef.current ? intentRef.current?.onDone : undefined;
      closeCheckout();
      doneCallback?.();
    };
    dlg.addEventListener("close", onClose);
    return () => dlg.removeEventListener("close", onClose);
  }, [closeCheckout]);

  function selectMethod(nextMethod: PaymentMethod) {
    setMethod(nextMethod);
    if (nextMethod === "BKASH" || nextMethod === "NAGAD") {
      setAccount((prev) => prev || user?.phone || "");
    } else {
      setAccount((prev) => (prev === user?.phone ? "" : prev));
    }
  }

  async function handlePay(e: React.FormEvent) {
    e.preventDefault();
    if (!checkoutIntent) return;
    setSubmitting(true);
    try {
      const res = await fetch("/api/payments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          paymentType: checkoutIntent.paymentType,
          method,
          amountBdt: checkoutIntent.amountBdt,
          spaceId: checkoutIntent.spaceId ?? null,
          dealId: checkoutIntent.dealId ?? null,
          payerPhoneOrAccount: account,
          description: checkoutIntent.description,
          metadata: checkoutIntent.metadata,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Payment authorization failed.");
        return;
      }
      setReceipt(data.receipt);
      receiptRef.current = data.receipt;
      await refreshUser();
      toast.success(`Payment verified (${data.receipt.referenceCode})`);
      checkoutIntent.onSuccess?.();
    } catch {
      toast.error("Network error while authorizing transaction.");
    } finally {
      setSubmitting(false);
    }
  }

  const activeMethod = METHODS.find((m) => m.id === method) ?? METHODS[0];

  const handleDoneAndClose = () => {
    const dlg = dialogRef.current;
    if (dlg?.open) {
      dlg.close();
    } else {
      const doneCallback = receipt ? checkoutIntent?.onDone : undefined;
      closeCheckout();
      doneCallback?.();
    }
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="checkout-heading"
      {...({ closedby: "closerequest" } as Record<string, string>)}
      className="w-[min(520px,94vw)] rounded-[24px] border border-[var(--border-strong)] bg-[var(--bg-elevated)] shadow-2xl"
    >
      {checkoutIntent && (
        <div className="p-6">
          <div className="flex items-start justify-between gap-4 border-b border-[var(--border)] pb-4">
            <div>
              <h2 id="checkout-heading" className="text-xl font-medium text-[var(--fg)]">
                {checkoutIntent.title}
              </h2>
              <p className="mt-1 text-sm text-[var(--fg-muted)]">
                {receipt ? "Transaction Confirmed" : checkoutIntent.description}
              </p>
            </div>
            <button
              type="button"
              onClick={handleDoneAndClose}
              aria-label="Close payment window"
              className="pressable flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--bg-subtle)] text-[var(--fg-muted)] hover:text-[var(--fg)]"
            >
              <X size={15} />
            </button>
          </div>

          {receipt ? (
            <div className="mt-5 space-y-5">
              <div className="flex items-center justify-between gap-3 rounded-2xl border border-[var(--emerald)]/30 bg-[var(--emerald-soft)] p-4">
                <div className="flex items-center gap-3">
                  <CheckCircle size={30} weight="fill" className="shrink-0 text-[var(--emerald)]" />
                  <div>
                    <div className="text-sm font-semibold text-[var(--fg)]">
                      Authorized via {formatPaymentMethod(receipt.method)}
                    </div>
                    <div className="tabular mt-0.5 text-xs text-[var(--fg-muted)]">
                      Ref: {receipt.referenceCode}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(receipt.referenceCode);
                      toast.success("Reference copied.");
                    } catch {
                      toast.info(receipt.referenceCode);
                    }
                  }}
                  aria-label="Copy payment reference"
                  className="btn-pill-secondary px-3 py-1.5 text-xs"
                >
                  <Copy size={13} />
                  Copy Ref
                </button>
              </div>

              <div className="space-y-2 rounded-2xl border border-[var(--border)] bg-[var(--bg-card)] p-4 text-sm">
                <div className="flex justify-between">
                  <span className="text-[var(--fg-muted)]">Amount Settled</span>
                  <span className="tabular font-semibold text-[var(--fg)]">
                    {formatMoney(receipt.amountBdt, currency, locale, false, usdRate)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[var(--fg-muted)]">Status</span>
                  <span className="font-semibold text-[var(--emerald)]">Completed</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[var(--fg-muted)]">Ledger Entry</span>
                  <span className="tabular text-[var(--fg)]">{receipt.referenceCode}</span>
                </div>
              </div>

              <button
                type="button"
                onClick={handleDoneAndClose}
                className="btn-pill-primary w-full py-3 text-sm"
              >
                <Receipt size={17} weight="bold" />
                Done &amp; Return
              </button>
            </div>
          ) : (
            <form onSubmit={handlePay} className="mt-5 space-y-5">
              {/* Amount Summary */}
              <div className="flex items-center justify-between rounded-2xl border border-[var(--border)] bg-[var(--bg-card)] px-4 py-3.5">
                <span className="text-sm text-[var(--fg-muted)]">Total Payable</span>
                <div className="text-right">
                  <div className="tabular text-2xl font-semibold text-[var(--fg)]">
                    {formatMoney(checkoutIntent.amountBdt, currency, locale, false, usdRate)}
                  </div>
                  {currency === "USD" && (
                    <div className="tabular text-xs text-[var(--fg-subtle)]">
                      {formatMoney(checkoutIntent.amountBdt, "BDT", "en", false, usdRate)} BDT
                    </div>
                  )}
                </div>
              </div>

              {/* Bangladesh Payment Channels */}
              <div>
                <div className="mb-2 text-xs font-medium text-[var(--fg-muted)]">
                  Select Bangladesh Payment Channel
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  {METHODS.map((m) => {
                    const Icon = m.icon;
                    const active = method === m.id;
                    return (
                      <button
                        key={m.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => selectMethod(m.id)}
                        className={cn(
                          "pressable flex items-center gap-2.5 rounded-2xl border p-3 text-left",
                          active
                            ? "border-[var(--cta)] bg-[var(--bg-elevated)] ring-1 ring-[var(--cta)] text-[var(--fg)]"
                            : "border-[var(--border)] bg-[var(--bg-card)] text-[var(--fg-muted)] hover:border-[var(--border-strong)]"
                        )}
                      >
                        <Icon size={20} weight={active ? "bold" : "regular"} />
                        <div className="min-w-0">
                          <div className="text-sm font-medium text-[var(--fg)]">{m.label}</div>
                          <div className="truncate text-xs text-[var(--fg-muted)]">
                            {m.subtitle}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Account Input */}
              <div>
                <label htmlFor="payer-account" className="mb-1 block text-sm font-medium text-[var(--fg)]">
                  {activeMethod.label} Account / Reference
                </label>
                <span id="payer-hint" className="mb-1.5 block text-xs text-[var(--fg-muted)]">
                  Instant payment authorization with verified digital ledger receipt and refund protection.
                </span>
                <input
                  id="payer-account"
                  type="text"
                  required
                  minLength={6}
                  aria-describedby="payer-hint"
                  value={account}
                  onChange={(e) => setAccount(e.target.value)}
                  placeholder={activeMethod.placeholder}
                  className="field-input"
                />
                <div className="field-error">
                  Enter a valid wallet phone number, card reference, or bank account.
                </div>
              </div>

              <div className="flex items-center justify-between gap-3 pt-1">
                <span className="flex items-center gap-1.5 text-xs text-[var(--fg-muted)]">
                  <LockKey size={15} className="text-[var(--emerald)]" />
                  Escrow-protected ledger · Refundable on audit failure
                </span>
                <button
                  type="submit"
                  disabled={submitting}
                  className="btn-pill-primary shrink-0 px-5 py-2.5 text-sm disabled:opacity-60"
                >
                  {submitting
                    ? "Authorizing..."
                    : `Authorize ${formatMoney(checkoutIntent.amountBdt, currency, locale, true, usdRate)}`}
                </button>
              </div>
            </form>
          )}
        </div>
      )}
    </dialog>
  );
}
