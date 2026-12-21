"use client";
import { useState } from "react";
import type { PaymentAccount, PaymentAccountType } from "@/lib/cms-types";
import {
  useCollection,
  addItem,
  updateItem,
  deleteItem,
} from "@/lib/hooks/useFirestore";
import {
  BANK_PROVIDER_PRESETS,
  EWALLET_PROVIDER_PRESETS,
  defaultInvoicePaymentInfo,
} from "@/lib/invoice-utils";
import { toast } from "@/components/admin/Toast";
import ConfirmModal from "@/components/admin/ConfirmModal";
import {
  X,
  Plus,
  Landmark,
  Wallet,
  Pencil,
  Trash2,
  Save,
  Loader2,
  Sparkles,
  ArrowLeft,
} from "lucide-react";

interface PaymentAccountsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const inputClass =
  "w-full rounded-xl px-4 py-2.5 text-xs font-mono text-white bg-[#0a0a0a] border border-neutral-800 focus:border-white focus:outline-none transition";

export default function PaymentAccountsModal({
  isOpen,
  onClose,
}: PaymentAccountsModalProps) {
  const { data: accounts, loading } =
    useCollection<PaymentAccount>("paymentAccounts");

  // Form view state (list vs add/edit)
  const [isFormView, setIsFormView] = useState(false);
  const [editingAccount, setEditingAccount] = useState<PaymentAccount | null>(
    null
  );

  // Form fields
  const [type, setType] = useState<PaymentAccountType>("bank");
  const [providerName, setProviderName] = useState("");
  const [accountNumber, setAccountNumber] = useState("");
  const [accountHolder, setAccountHolder] = useState("");
  const [notes, setNotes] = useState("");
  const [enabled, setEnabled] = useState(true);

  // Action states
  const [saving, setSaving] = useState(false);
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [deleteTargetId, setDeleteTargetId] = useState<string | null>(null);
  const [seedingSample, setSeedingSample] = useState(false);

  if (!isOpen) return null;

  const activeCount = accounts.filter((a) => a.enabled).length;
  const inactiveCount = accounts.length - activeCount;

  const resetForm = () => {
    setType("bank");
    setProviderName("");
    setAccountNumber("");
    setAccountHolder("");
    setNotes("");
    setEnabled(true);
    setEditingAccount(null);
  };

  const openAddForm = () => {
    resetForm();
    setIsFormView(true);
  };

  const openEditForm = (acc: PaymentAccount) => {
    setEditingAccount(acc);
    setType(acc.type || "bank");
    setProviderName(acc.providerName || "");
    setAccountNumber(acc.accountNumber || "");
    setAccountHolder(acc.accountHolder || "");
    setNotes(acc.notes || "");
    setEnabled(acc.enabled !== false);
    setIsFormView(true);
  };

  const closeFormView = () => {
    setIsFormView(false);
    resetForm();
  };

  const handleToggleEnabled = async (acc: PaymentAccount) => {
    if (togglingId === acc.id) return;
    setTogglingId(acc.id);
    const nextEnabled = !acc.enabled;
    try {
      await updateItem("paymentAccounts", acc.id, { enabled: nextEnabled });
      toast(
        `${acc.providerName} ${
          nextEnabled ? "diaktifkan" : "dinonaktifkan"
        } untuk invoice.`,
        "success"
      );
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Terjadi kesalahan";
      toast(`Gagal mengubah status: ${msg}`, "error");
    } finally {
      setTogglingId(null);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!providerName.trim()) {
      toast(
        `Nama ${type === "ewallet" ? "E-Wallet" : "Bank"} wajib diisi.`,
        "error"
      );
      return;
    }
    if (!accountNumber.trim()) {
      toast(
        `Nomor ${type === "ewallet" ? "E-Wallet" : "Rekening"} wajib diisi.`,
        "error"
      );
      return;
    }
    if (!accountHolder.trim()) {
      toast("Nama pemilik / Atas Nama wajib diisi.", "error");
      return;
    }

    setSaving(true);
    try {
      const payload = {
        type,
        providerName: providerName.trim(),
        accountNumber: accountNumber.trim(),
        accountHolder: accountHolder.trim(),
        notes: notes.trim(),
        enabled,
        order: editingAccount?.order ?? accounts.length,
      };

      if (editingAccount?.id) {
        await updateItem("paymentAccounts", editingAccount.id, payload);
        toast("Rekening / E-Wallet berhasil diperbarui!", "success");
      } else {
        await addItem("paymentAccounts", payload);
        toast("Rekening / E-Wallet baru berhasil ditambahkan!", "success");
      }

      closeFormView();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Terjadi kesalahan";
      toast(`Gagal menyimpan: ${msg}`, "error");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTargetId) return;
    try {
      await deleteItem("paymentAccounts", deleteTargetId);
      toast("Rekening / E-Wallet berhasil dihapus.", "success");
      setDeleteTargetId(null);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Terjadi kesalahan";
      toast(`Gagal menghapus: ${msg}`, "error");
    }
  };

  const handleSeedDefault = async () => {
    setSeedingSample(true);
    try {
      await addItem("paymentAccounts", {
        type: "bank" as PaymentAccountType,
        providerName: defaultInvoicePaymentInfo.bankName,
        accountNumber: defaultInvoicePaymentInfo.accountNumber,
        accountHolder: defaultInvoicePaymentInfo.accountHolder,
        notes: defaultInvoicePaymentInfo.notes || "",
        enabled: true,
        order: 0,
      });
      toast("Contoh rekening BCA berhasil ditambahkan!", "success");
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Terjadi kesalahan";
      toast(`Gagal menambahkan contoh: ${msg}`, "error");
    } finally {
      setSeedingSample(false);
    }
  };

  const presets =
    type === "bank" ? BANK_PROVIDER_PRESETS : EWALLET_PROVIDER_PRESETS;

  return (
    <>
      <div
        className="fixed inset-0 z-[60] overflow-y-auto bg-black/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6"
        onClick={onClose}
      >
        <div
          className="bg-[#141414] border border-neutral-800 text-white rounded-2xl w-full max-w-2xl overflow-hidden shadow-2xl flex flex-col max-h-[90vh]"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Modal Header */}
          <div className="flex items-center justify-between px-6 py-5 border-b border-neutral-800 bg-black/40">
            <div className="flex items-center gap-3">
              {isFormView ? (
                <button
                  type="button"
                  onClick={closeFormView}
                  className="w-8 h-8 rounded-lg bg-neutral-900 border border-neutral-700 hover:border-white flex items-center justify-center text-neutral-300 hover:text-white transition cursor-pointer"
                  aria-label="Kembali ke daftar"
                >
                  <ArrowLeft className="w-4 h-4" />
                </button>
              ) : (
                <div className="w-8 h-8 rounded-lg bg-neutral-900 border border-neutral-700 flex items-center justify-center text-white">
                  <Wallet className="w-4 h-4" />
                </div>
              )}
              <div>
                <h2 className="text-sm font-mono font-bold uppercase tracking-wider text-white">
                  {isFormView
                    ? editingAccount
                      ? "Edit Rekening / E-Wallet"
                      : "Tambah Rekening / E-Wallet"
                    : "Pengaturan Rekening & E-Wallet"}
                </h2>
                <p className="text-[11px] font-mono text-neutral-400">
                  {isFormView
                    ? "Lengkapi informasi metode pembayaran klien"
                    : `${activeCount} aktif • ${inactiveCount} nonaktif — semua akun aktif tampil di invoice`}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-neutral-400 hover:text-white hover:bg-neutral-800 transition cursor-pointer"
              aria-label="Tutup pop-up"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Modal Body */}
          {isFormView ? (
            <form
              onSubmit={handleSave}
              className="flex-1 overflow-y-auto p-6 space-y-5 font-mono text-xs"
            >
              {/* Type Selector */}
              <div className="space-y-1.5">
                <label className="block text-[10px] uppercase tracking-wider text-neutral-400">
                  Tipe Metode Pembayaran
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setType("bank")}
                    className={`flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl border text-xs font-bold transition cursor-pointer ${
                      type === "bank"
                        ? "bg-white text-black border-white"
                        : "bg-[#0a0a0a] text-neutral-400 border-neutral-800 hover:text-white hover:border-neutral-600"
                    }`}
                  >
                    <Landmark className="w-4 h-4" />
                    <span>Bank Transfer</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setType("ewallet")}
                    className={`flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl border text-xs font-bold transition cursor-pointer ${
                      type === "ewallet"
                        ? "bg-white text-black border-white"
                        : "bg-[#0a0a0a] text-neutral-400 border-neutral-800 hover:text-white hover:border-neutral-600"
                    }`}
                  >
                    <Wallet className="w-4 h-4" />
                    <span>E-Wallet</span>
                  </button>
                </div>
              </div>

              {/* Quick Provider Presets */}
              <div className="space-y-1.5">
                <label className="block text-[10px] uppercase tracking-wider text-neutral-400">
                  Pilih Cepat {type === "bank" ? "Bank" : "E-Wallet"}
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {presets.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setProviderName(preset)}
                      className={`px-2.5 py-1 rounded-lg text-[10px] border transition cursor-pointer ${
                        providerName === preset
                          ? "bg-white text-black border-white font-bold"
                          : "bg-[#0a0a0a] text-neutral-400 border-neutral-800 hover:text-white hover:border-neutral-600"
                      }`}
                    >
                      {preset}
                    </button>
                  ))}
                </div>
              </div>

              {/* Provider Name */}
              <div>
                <label className="block text-[10px] uppercase tracking-wider text-neutral-400 mb-1.5">
                  Nama {type === "bank" ? "Bank" : "E-Wallet"} *
                </label>
                <input
                  type="text"
                  value={providerName}
                  onChange={(e) => setProviderName(e.target.value)}
                  placeholder={
                    type === "bank"
                      ? "cth. Bank Central Asia (BCA)"
                      : "cth. GoPay / DANA / OVO"
                  }
                  className={inputClass}
                  required
                />
              </div>

              {/* Account Number */}
              <div>
                <label className="block text-[10px] uppercase tracking-wider text-neutral-400 mb-1.5">
                  {type === "bank" ? "Nomor Rekening" : "Nomor E-Wallet / HP"} *
                </label>
                <input
                  type="text"
                  value={accountNumber}
                  onChange={(e) => setAccountNumber(e.target.value)}
                  placeholder={
                    type === "bank" ? "cth. 8410928312" : "cth. 0812-3456-7890"
                  }
                  className={inputClass}
                  required
                />
              </div>

              {/* Account Holder */}
              <div>
                <label className="block text-[10px] uppercase tracking-wider text-neutral-400 mb-1.5">
                  Atas Nama *
                </label>
                <input
                  type="text"
                  value={accountHolder}
                  onChange={(e) => setAccountHolder(e.target.value)}
                  placeholder="cth. Funtastic Four Studio"
                  className={inputClass}
                  required
                />
              </div>

              {/* Notes */}
              <div>
                <label className="block text-[10px] uppercase tracking-wider text-neutral-400 mb-1.5">
                  Catatan Tambahan (Opsional)
                </label>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="cth. Sertakan nomor invoice pada berita transfer"
                  className={inputClass}
                />
              </div>

              {/* Enabled Toggle */}
              <div className="flex items-center justify-between p-3.5 rounded-xl bg-[#0a0a0a] border border-neutral-800">
                <div>
                  <div className="text-xs font-bold text-white">
                    Aktifkan di Invoice
                  </div>
                  <div className="text-[10px] text-neutral-500 mt-0.5">
                    Jika aktif, akun ini otomatis ditampilkan di cetakan invoice
                    & teks WA.
                  </div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={enabled}
                  onClick={() => setEnabled((prev) => !prev)}
                  className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition cursor-pointer ${
                    enabled
                      ? "bg-emerald-500 border-emerald-400"
                      : "bg-neutral-800 border-neutral-700"
                  }`}
                >
                  <span
                    className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition ${
                      enabled ? "translate-x-6" : "translate-x-1"
                    }`}
                  />
                </button>
              </div>

              {/* Form Actions */}
              <div className="flex items-center justify-end gap-2.5 pt-4 border-t border-neutral-800">
                <button
                  type="button"
                  onClick={closeFormView}
                  className="px-4 py-2.5 rounded-xl border border-neutral-700 text-neutral-300 hover:text-white hover:bg-neutral-800 transition cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-white text-black font-bold hover:bg-neutral-200 transition disabled:opacity-50 cursor-pointer shadow"
                >
                  {saving ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Menyimpan...</span>
                    </>
                  ) : (
                    <>
                      <Save className="w-4 h-4" />
                      <span>
                        {editingAccount ? "Simpan Perubahan" : "Simpan Akun"}
                      </span>
                    </>
                  )}
                </button>
              </div>
            </form>
          ) : (
            <div className="flex-1 overflow-y-auto p-6 space-y-4 font-mono text-xs">
              {/* Top Action Bar */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <p className="text-[11px] text-neutral-400 leading-relaxed">
                  Gunakan toggle untuk mengaktifkan atau menonaktifkan metode
                  pembayaran yang tampil di invoice klien.
                </p>
                <button
                  type="button"
                  onClick={openAddForm}
                  className="flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-white text-black font-bold hover:bg-neutral-200 transition cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Plus className="w-4 h-4" />
                  <span>Tambah Akun</span>
                </button>
              </div>

              {/* Accounts List */}
              {loading ? (
                <div className="py-16 flex flex-col items-center justify-center gap-3 text-neutral-400">
                  <Loader2 className="w-5 h-5 animate-spin text-white" />
                  <span>Memuat rekening & e-wallet...</span>
                </div>
              ) : accounts.length === 0 ? (
                <div className="p-8 text-center bg-[#0a0a0a] border border-neutral-800 rounded-2xl space-y-4">
                  <div className="w-11 h-11 rounded-2xl bg-neutral-900 border border-neutral-800 flex items-center justify-center mx-auto text-neutral-400">
                    <Wallet className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="text-xs font-bold uppercase tracking-wider text-white">
                      Belum Ada Rekening / E-Wallet
                    </div>
                    <p className="text-[11px] text-neutral-500 mt-1 max-w-xs mx-auto">
                      Tambahkan rekening bank atau nomor e-wallet agar otomatis
                      muncul pada invoice tagihan klien.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center justify-center gap-2">
                    <button
                      type="button"
                      onClick={handleSeedDefault}
                      disabled={seedingSample}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-neutral-700 bg-neutral-900 text-neutral-300 hover:text-white hover:border-white transition cursor-pointer disabled:opacity-50"
                    >
                      <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                      <span>
                        {seedingSample ? "Menambahkan..." : "+ Contoh BCA"}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={openAddForm}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white text-black font-bold hover:bg-neutral-200 transition cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Tambah Pertama</span>
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {accounts.map((acc) => {
                    const isEnabled = acc.enabled !== false;
                    const isEwallet = acc.type === "ewallet";
                    const isToggling = togglingId === acc.id;

                    return (
                      <div
                        key={acc.id}
                        className={`p-4 rounded-xl border transition flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                          isEnabled
                            ? "bg-[#0a0a0a] border-neutral-700 hover:border-neutral-500"
                            : "bg-[#0a0a0a]/50 border-neutral-800/70 opacity-65"
                        }`}
                      >
                        <div className="flex items-start gap-3 min-w-0">
                          <div
                            className={`w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 mt-0.5 ${
                              isEwallet
                                ? "bg-cyan-950/40 border-cyan-800/40 text-cyan-400"
                                : "bg-indigo-950/40 border-indigo-800/40 text-indigo-400"
                            }`}
                          >
                            {isEwallet ? (
                              <Wallet className="w-4 h-4" />
                            ) : (
                              <Landmark className="w-4 h-4" />
                            )}
                          </div>
                          <div className="min-w-0 space-y-0.5">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-bold text-white text-xs truncate">
                                {acc.providerName}
                              </span>
                              <span
                                className={`text-[9px] px-1.5 py-0.5 rounded uppercase tracking-wider font-bold border ${
                                  isEwallet
                                    ? "bg-cyan-500/10 border-cyan-500/30 text-cyan-400"
                                    : "bg-indigo-500/10 border-indigo-500/30 text-indigo-400"
                                }`}
                              >
                                {isEwallet ? "E-WALLET" : "BANK"}
                              </span>
                              <span
                                className={`text-[9px] px-1.5 py-0.5 rounded uppercase tracking-wider font-bold border ${
                                  isEnabled
                                    ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-400"
                                    : "bg-neutral-800 border-neutral-700 text-neutral-500"
                                }`}
                              >
                                {isEnabled ? "AKTIF" : "NONAKTIF"}
                              </span>
                            </div>
                            <div className="text-sm font-bold text-neutral-100 tracking-wider">
                              {acc.accountNumber}
                            </div>
                            <div className="text-[11px] text-neutral-400">
                              a.n. {acc.accountHolder}
                            </div>
                            {acc.notes && (
                              <div className="text-[10px] text-neutral-500 italic pt-0.5">
                                {acc.notes}
                              </div>
                            )}
                          </div>
                        </div>

                        {/* Controls: Toggle + Edit + Delete */}
                        <div className="flex items-center justify-end gap-2 shrink-0">
                          <button
                            type="button"
                            role="switch"
                            aria-checked={isEnabled}
                            aria-label={`${
                              isEnabled ? "Nonaktifkan" : "Aktifkan"
                            } ${acc.providerName}`}
                            disabled={isToggling}
                            onClick={() => handleToggleEnabled(acc)}
                            className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition cursor-pointer disabled:opacity-50 ${
                              isEnabled
                                ? "bg-emerald-500 border-emerald-400"
                                : "bg-neutral-800 border-neutral-700"
                            }`}
                            title={
                              isEnabled
                                ? "Aktif — klik untuk menonaktifkan"
                                : "Nonaktif — klik untuk mengaktifkan"
                            }
                          >
                            <span
                              className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition ${
                                isEnabled ? "translate-x-6" : "translate-x-1"
                              }`}
                            />
                          </button>

                          <button
                            type="button"
                            onClick={() => openEditForm(acc)}
                            className="p-2 rounded-lg bg-neutral-900 border border-neutral-700 hover:border-white text-neutral-300 hover:text-white transition cursor-pointer"
                            title="Edit rekening / e-wallet"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>

                          <button
                            type="button"
                            onClick={() => setDeleteTargetId(acc.id)}
                            className="p-2 rounded-lg bg-neutral-900 border border-neutral-700 hover:border-red-500 text-neutral-400 hover:text-red-400 transition cursor-pointer"
                            title="Hapus rekening / e-wallet"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Footer */}
              <div className="flex items-center justify-end pt-4 border-t border-neutral-800">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-5 py-2.5 rounded-xl bg-neutral-900 border border-neutral-700 hover:border-white text-neutral-200 hover:text-white transition cursor-pointer"
                >
                  Selesai
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Delete Confirmation Modal */}
      <ConfirmModal
        open={!!deleteTargetId}
        title="Hapus Rekening / E-Wallet"
        message="Apakah Anda yakin ingin menghapus metode pembayaran ini? Akun yang dihapus tidak akan lagi tampil pada invoice."
        confirmLabel="Hapus Sekarang"
        danger={true}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTargetId(null)}
      />
    </>
  );
}
