"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import DashboardLayout from "@/components/layout/DashboardLayout";
import api from "@/lib/api";
import { useAuth } from "@/context/auth-context";
import {
  ArrowUpRight,
  ArrowDownLeft,
  History,
  TrendingUp,
  ArrowRightLeft,
  Download,
  Camera,
  Copy,
  X,
  CheckCircle,
  Clock,
  Plus,
  Wallet,
} from "lucide-react";
import Link from "next/link";

interface Account {
  id: string;
  account_number: string;
  account_type: string;
  balance: number;
  currency: string;
}

interface Transaction {
  id: string;
  sender_account_id: string | null;
  receiver_account_id: string | null;
  amount: number;
  description: string | null;
  reference: string | null;
  status: string;
  timestamp: string;
}

interface CheckDeposit {
  id: string;
  account_id: string;
  amount: number;
  status: string;
}

interface VirtualCard {
  id: string;
  label: string;
  card_number: string;
  expiry: string;
  frozen: boolean;
}

interface AccountRequest {
  id: string;
  account_type: string;
  currency: string;
  purpose: string;
  expected_activity: string;
  status: string;
  reviewer_note: string | null;
  submitted_at: string;
  reviewed_at: string | null;
}

const EXPECTED_ACTIVITY_OPTIONS = [
  "Under $1,000/mo",
  "$1,000 – $10,000/mo",
  "Over $10,000/mo",
];

function cn(...c: (string | boolean | undefined)[]) {
  return c.filter(Boolean).join(" ");
}

const ALL_ACCOUNT_TYPES = ["Checking", "Savings", "Non-Resident Account", "Offshore Account"];

export default function DashboardPage() {
  const { user, loading } = useAuth();
  const router = useRouter();
  const [kycStatus, setKycStatus] = useState("unverified");
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [cards, setCards] = useState<VirtualCard[]>([]);
  const [selectedAccountId, setSelectedAccountId] = useState<string | null>(null);
  const [profilePhoto, setProfilePhoto] = useState<string | null>(null);
  const [selectedTxn, setSelectedTxn] = useState<Transaction | null>(null);
  const [visibleCount, setVisibleCount] = useState(10);
  const [copied, setCopied] = useState<string | null>(null);
  const photoInputRef = useRef<HTMLInputElement>(null);

  // Open new account — request flow (identity verification, admin-approved)
  const [showOpenAccount, setShowOpenAccount] = useState(false);
  const [requestStep, setRequestStep] = useState<1 | 2>(1);
  const [newAccountType, setNewAccountType] = useState("");
  const [purpose, setPurpose] = useState("");
  const [expectedActivity, setExpectedActivity] = useState(EXPECTED_ACTIVITY_OPTIONS[0]);
  const [idFullName, setIdFullName] = useState("");
  const [idDob, setIdDob] = useState("");
  const [idType, setIdType] = useState("Passport");
  const [idNumber, setIdNumber] = useState("");
  const [isOpeningAccount, setIsOpeningAccount] = useState(false);
  const [openAccountError, setOpenAccountError] = useState<string | null>(null);
  const [requestSubmitted, setRequestSubmitted] = useState(false);
  const [myRequests, setMyRequests] = useState<AccountRequest[]>([]);

  const copyRef = (ref: string) => {
    navigator.clipboard.writeText(ref).then(() => {
      setCopied(ref);
      setTimeout(() => setCopied(null), 1500);
    });
  };

  // Route guard — redirect unauthenticated users to login, admins to /admin
  useEffect(() => {
    if (loading) return;
    if (!user) { router.replace("/login"); return; }
    if (user.is_admin) { router.replace("/admin"); return; }
  }, [user, loading, router]);
  const [transactionsByAccount, setTransactionsByAccount] = useState<Record<string, Transaction[]>>({});
  const [pendingByAccount, setPendingByAccount] = useState<Record<string, number>>({});
  const [isLoading, setIsLoading] = useState(true);
  const [isTransLoading, setIsTransLoading] = useState(true);
  const [greeting, setGreeting] = useState("");
  const [lastLogin, setLastLogin] = useState("");

  useEffect(() => {
    if (!user?.last_login) return;
    const loginTime = new Date(user.last_login);
    const h = loginTime.getHours();
    setGreeting(h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening");
    setLastLogin(
      loginTime.toLocaleString("en-US", {
        day: "2-digit",
        month: "short",
        year: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
      }),
    );
  }, [user?.last_login]);

  useEffect(() => {
    const fetchData = async (initial = false) => {
      try {
        const { data: fetchedAccounts } = await api.get("/accounts/");
        setAccounts(fetchedAccounts);
        setSelectedAccountId((prev) => {
          if (prev && fetchedAccounts.some((a: Account) => a.id === prev)) return prev;
          return fetchedAccounts[0]?.id ?? null;
        });
        if (initial) setIsLoading(false);

        if (fetchedAccounts.length > 0) {
          const results = await Promise.all(
            fetchedAccounts.map((a: Account) => api.get(`/transactions/${a.id}`)),
          );
          const byAccount: Record<string, Transaction[]> = {};
          fetchedAccounts.forEach((a: Account, i: number) => {
            byAccount[a.id] = [...results[i].data].sort(
              (x: Transaction, y: Transaction) =>
                new Date(y.timestamp).getTime() - new Date(x.timestamp).getTime(),
            );
          });
          setTransactionsByAccount(byAccount);
        }

        const { data: kyc } = await api.get("/kyc/status");
        setKycStatus(kyc.status);

        const { data: deposits } = await api.get("/check-deposits/");
        const pending: Record<string, number> = {};
        deposits.forEach((d: CheckDeposit) => {
          if (d.status !== "pending") return;
          pending[d.account_id] = (pending[d.account_id] || 0) + Number(d.amount);
        });
        setPendingByAccount(pending);

        const { data: requests } = await api.get("/accounts/requests");
        setMyRequests(requests);
      } catch {
        // silent
      } finally {
        if (initial) setIsTransLoading(false);
      }
    };

    fetchData(true);
    const interval = setInterval(() => fetchData(false), 15000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    api.get("/cards/").then((r) => setCards(r.data)).catch(() => {});
  }, []);

  // Load profile photo from localStorage when user is known
  useEffect(() => {
    if (!user) return;
    const saved = localStorage.getItem(`profile_photo_${user.id}`);
    if (saved) setProfilePhoto(saved);
    const handler = (e: Event) => setProfilePhoto((e as CustomEvent).detail);
    window.addEventListener("profile-photo-updated", handler);
    return () => window.removeEventListener("profile-photo-updated", handler);
  }, [user]);

  const handlePhotoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !user) return;
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = reader.result as string;
      localStorage.setItem(`profile_photo_${user.id}`, dataUrl);
      setProfilePhoto(dataUrl);
      window.dispatchEvent(new CustomEvent("profile-photo-updated", { detail: dataUrl }));
    };
    reader.readAsDataURL(file);
  };

  const resetOpenAccountForm = () => {
    setRequestStep(1);
    setNewAccountType("");
    setPurpose("");
    setExpectedActivity(EXPECTED_ACTIVITY_OPTIONS[0]);
    setIdFullName(user?.full_name || "");
    setIdDob("");
    setIdType("Passport");
    setIdNumber("");
    setOpenAccountError(null);
    setRequestSubmitted(false);
  };

  const handleAccountTypeStep = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!newAccountType) return;
    setOpenAccountError(null);
    setRequestStep(2);
  };

  const handleSubmitAccountRequest = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setOpenAccountError(null);

    if (!idFullName.trim() || !idDob.trim() || !idNumber.trim()) {
      setOpenAccountError("Please complete all identity verification fields.");
      return;
    }
    if (!purpose.trim()) {
      setOpenAccountError("Please tell us the purpose of this account.");
      return;
    }

    setIsOpeningAccount(true);
    try {
      await api.post("/accounts/requests", {
        account_type: newAccountType,
        currency: "USD",
        purpose: purpose.trim(),
        expected_activity: expectedActivity,
        full_name: idFullName.trim(),
        date_of_birth: idDob.trim(),
        id_type: idType,
        id_number: idNumber.trim(),
      });
      const { data: requests } = await api.get("/accounts/requests");
      setMyRequests(requests);
      setRequestSubmitted(true);
    } catch (err: any) {
      setOpenAccountError(err.response?.data?.detail || "Failed to submit account request.");
    } finally {
      setIsOpeningAccount(false);
    }
  };

  const pendingRequestTypes = new Set(myRequests.filter((r) => r.status === "pending").map((r) => r.account_type));
  const availableNewTypes = ALL_ACCOUNT_TYPES.filter(
    (t) => !accounts.some((a) => a.account_type === t) && !pendingRequestTypes.has(t),
  );

  const primary = accounts.find((a) => a.id === selectedAccountId) || accounts[0];
  const totalBalance = accounts.reduce((s, a) => s + a.balance, 0);
  const totalPending = accounts.reduce((s, a) => s + (pendingByAccount[a.id] || 0), 0);
  const transactions = (selectedAccountId && transactionsByAccount[selectedAccountId]) || [];

  // Real income / expenses from transaction history
  const income = transactions.reduce((sum, t) => {
    const received = accounts.some((a) => a.id === t.receiver_account_id);
    return received ? sum + t.amount : sum;
  }, 0);
  const expenses = transactions.reduce((sum, t) => {
    const sent = accounts.some((a) => a.id === t.sender_account_id);
    return sent ? sum + t.amount : sum;
  }, 0);

  const fmtCurrency = (n: number, cur = "USD") =>
    new Intl.NumberFormat("en-US", { style: "currency", currency: cur }).format(n);

  return (
    <DashboardLayout>
      <div className="min-h-full bg-[#0d0d1a] p-3 sm:p-6 space-y-4 sm:space-y-6">

        {/* ── Greeting bar ─────────────────────────────────────────── */}
        <div className="bg-[#10102a] border border-white/[0.07] rounded-2xl px-4 sm:px-8 py-4 sm:py-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 sm:gap-4">
          <div>
            <span className={cn(
              "inline-block text-[11px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full mb-2",
              user?.is_active ? "bg-green-500/15 text-green-400" : "bg-red-500/15 text-red-400",
            )}>
              Account Status: {user?.is_active ? "Active" : "Frozen"}
            </span>
            {/* Hidden until a submission exists: admin-opened accounts never need one */}
            {kycStatus !== "unverified" && (
              <Link href="/kyc" className={cn(
                "inline-flex items-center gap-1 ml-2 text-[11px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full mb-2",
                kycStatus === "approved" ? "bg-green-500/15 text-green-400" : kycStatus === "rejected" ? "bg-rose-500/15 text-rose-400" : "bg-yellow-500/15 text-yellow-400",
              )}>
                {kycStatus === "approved" && <CheckCircle className="h-3 w-3" />}
                KYC: {kycStatus === "approved" ? "Verified" : kycStatus === "rejected" ? "Rejected" : "Under review"}
              </Link>
            )}
            <h1 className="text-xl sm:text-2xl font-bold text-white">
              {greeting}, {user?.full_name?.split(" ")[0] || user?.email}
            </h1>
            <p className="text-slate-400 text-xs sm:text-sm mt-0.5">
              At a glance summary of your account!
            </p>
          </div>
          <div className="flex items-center gap-2 sm:gap-3">
            <input ref={photoInputRef} type="file" accept="image/*" className="hidden" onChange={handlePhotoChange} />
            <button
              type="button"
              onClick={() => photoInputRef.current?.click()}
              className="relative w-11 h-11 rounded-full shrink-0 group focus:outline-none"
              title="Upload a passport-size photo"
            >
              {profilePhoto ? (
                <img src={profilePhoto} alt="Profile" className="w-11 h-11 rounded-full object-cover border-2 border-dashed border-white/20" />
              ) : (
                <div className="w-11 h-11 bg-white/[0.07] rounded-full flex items-center justify-center text-sm font-bold text-slate-300 border-2 border-dashed border-white/20">
                  {(user?.full_name?.[0] || user?.email?.[0] || "U").toUpperCase()}
                </div>
              )}
              <div className="absolute inset-0 rounded-full bg-black/50 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                <Camera className="h-4 w-4 text-white" />
              </div>
            </button>
            <Link
              href="/check-deposits"
              className="flex-1 sm:flex-none flex items-center justify-center gap-2 bg-[#0E3DAA] hover:bg-red-800 text-white font-semibold px-4 sm:px-5 py-2.5 rounded-xl text-sm transition"
            >
              <Download className="h-4 w-4" />
              Deposit
            </Link>
          </div>
        </div>

        {/* ── Balance + transfer actions ───────────────────────────── */}
        <div className="bg-linear-to-br from-[#0E3DAA] via-[#0a2a78] to-[#0a1440] rounded-2xl p-6 sm:p-7 text-white relative overflow-hidden border border-white/10 shadow-xl shadow-blue-950/40">
          <div className="absolute -right-10 -top-10 w-52 h-52 rounded-full bg-sky-400/15" />
          <div className="absolute right-16 -bottom-8 w-32 h-32 rounded-full bg-sky-300/10" />

          {isLoading ? (
            <div className="h-40 bg-white/10 animate-pulse rounded-xl relative z-10" />
          ) : (
            <div className="relative z-10">
              <div className="grid grid-cols-2 gap-6">
                <div>
                  <p className="text-sky-300 text-xs uppercase tracking-wider mb-1 font-bold">Total Balance</p>
                  <p className="text-2xl sm:text-4xl font-bold leading-tight text-white">{fmtCurrency(totalBalance)}</p>
                </div>
                <div>
                  <p className="text-sky-300 text-xs uppercase tracking-wider mb-1 font-bold">Current Balance</p>
                  <p className="text-2xl sm:text-4xl font-bold leading-tight text-white">{fmtCurrency(totalBalance + totalPending)}</p>
                  {totalPending > 0 && (
                    <span className="inline-block mt-1 text-[10px] font-semibold text-amber-300 bg-amber-400/15 px-1.5 py-0.5 rounded-full">
                      +{fmtCurrency(totalPending)} uncleared
                    </span>
                  )}
                </div>
              </div>

              {accounts.length > 0 && (
                <div className="mt-5 flex flex-wrap gap-3">
                  {accounts.map((a) => (
                    <div key={a.id} className="rounded-xl border border-white/15 bg-white/10 px-4 py-2.5">
                      <p className="text-sky-300 text-[10px] uppercase tracking-wider font-bold">{a.account_type} account</p>
                      <p className="font-mono font-bold text-base tracking-wider text-white">{a.account_number}</p>
                    </div>
                  ))}
                </div>
              )}

              <div className="h-px bg-white/10 my-6" />

              <div className="grid grid-cols-2 gap-4 max-w-sm">
                <Link href="/transfer" className="flex flex-col items-center gap-2 group">
                  <div className="w-12 h-12 rounded-xl bg-white group-hover:bg-sky-100 flex items-center justify-center text-[#0E3DAA] shadow-lg shadow-black/20 transition">
                    <ArrowRightLeft className="h-5 w-5" />
                  </div>
                  <span className="text-xs font-semibold text-blue-100 text-center">Transfer to Same Bank</span>
                </Link>
                <Link href="/transfer" className="flex flex-col items-center gap-2 group">
                  <div className="w-12 h-12 rounded-xl bg-sky-400 group-hover:bg-sky-300 flex items-center justify-center text-[#0a1440] shadow-lg shadow-black/20 transition">
                    <ArrowUpRight className="h-5 w-5" />
                  </div>
                  <span className="text-xs font-semibold text-blue-100 text-center">Transfer to Other Banks</span>
                </Link>
              </div>

              <div className="grid grid-cols-2 gap-6 mt-6 pt-5 border-t border-white/10">
                <div>
                  <p className="text-sky-300 text-xs uppercase tracking-wider mb-1 font-bold">Last Login</p>
                  <p className="font-semibold text-sm text-blue-50">{lastLogin}</p>
                </div>
                <div>
                  <p className="text-sky-300 text-xs uppercase tracking-wider mb-1 font-bold">Your IP address</p>
                  <p className="font-bold text-white">{user?.last_login_ip || "Unknown"}</p>
                  {user?.last_login_location && (
                    <p className="text-blue-200/80 text-xs mt-0.5">{user.last_login_location}</p>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* ── Your Accounts + debit card ───────────────────────────── */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

          {/* Account cards */}
          <div className="lg:col-span-2">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-xs font-bold text-slate-500 uppercase tracking-widest">Your Accounts</h2>
              <button
                onClick={() => { resetOpenAccountForm(); setNewAccountType(availableNewTypes[0] || ""); setShowOpenAccount(true); }}
                className="flex items-center gap-1 text-xs text-red-400 hover:text-red-300 font-semibold"
              >
                <Plus className="h-3.5 w-3.5" /> New Account
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:gap-4">
              {accounts.map((a) => {
                const isSelected = a.id === selectedAccountId;
                return (
                  <button
                    key={a.id}
                    onClick={() => { setSelectedAccountId(a.id); setVisibleCount(10); }}
                    className={cn(
                      "text-left bg-[#10102a] border rounded-2xl p-4 transition",
                      isSelected ? "border-[#0E3DAA] bg-blue-900/10" : "border-white/[0.07] hover:border-white/20",
                    )}
                  >
                    <div className="flex items-center gap-2 mb-2">
                      <div className={cn("w-8 h-8 rounded-full flex items-center justify-center shrink-0", isSelected ? "bg-[#0E3DAA]" : "bg-white/[0.07]")}>
                        <Wallet className={cn("h-4 w-4", isSelected ? "text-white" : "text-slate-400")} />
                      </div>
                      <p className={cn("text-xs font-semibold truncate", isSelected ? "text-white" : "text-slate-300")}>{a.account_type}</p>
                    </div>
                    <p className="text-slate-500 text-[11px] font-mono">{a.account_number}</p>
                    <p className={cn("font-bold text-lg mt-1.5", isSelected ? "text-[#0E3DAA]" : "text-slate-200")}>
                      {fmtCurrency(a.balance, a.currency)}
                    </p>
                    {pendingByAccount[a.id] > 0 && (
                      <p className="text-amber-500 text-[10px] font-semibold mt-0.5">
                        +{pendingByAccount[a.id].toLocaleString("en-US")} uncleared
                      </p>
                    )}
                  </button>
                );
              })}
              {accounts.length === 0 && !isLoading && (
                <p className="text-slate-500 text-sm text-center py-4 col-span-2">No accounts yet.</p>
              )}
            </div>

            <div className="flex items-center justify-between mt-4 px-1">
              <span className="text-xs font-bold text-slate-500 uppercase tracking-widest">Available total</span>
              <span className="text-white font-bold text-sm">{fmtCurrency(totalBalance)}</span>
            </div>
            <div className="flex items-center justify-between mt-1 px-1">
              <span className="text-xs font-bold text-slate-500 uppercase tracking-widest">Current total</span>
              <span className="text-slate-300 font-bold text-sm">{fmtCurrency(totalBalance + totalPending)}</span>
            </div>
          </div>

          {/* Debit card preview */}
          <div>
            <h2 className="text-xs font-bold text-slate-500 uppercase tracking-widest mb-3">Your Card</h2>
            {cards.length > 0 ? (() => {
              const card = cards[0];
              const masked = card.card_number.replace(/(.{4})/g, "$1 ").trim().replace(/\d(?=.{4})/g, "•");
              return (
                <Link
                  href="/virtual-cards"
                  className={cn(
                    "block relative rounded-2xl overflow-hidden shadow-xl bg-linear-to-br from-[#0E3DAA] to-blue-950 p-6 text-white transition hover:shadow-2xl",
                    card.frozen && "opacity-60 grayscale",
                  )}
                >
                  <img src="/globe.svg" alt="" className="absolute inset-0 w-full h-full object-cover opacity-10 mix-blend-overlay pointer-events-none" />
                  <div className="relative z-10">
                    <div className="flex items-center justify-between mb-8">
                      <div className="w-10 h-7 rounded bg-linear-to-br from-yellow-300 to-yellow-500 grid grid-cols-3 gap-px p-0.5">
                        {Array.from({ length: 6 }).map((_, i) => <div key={i} className="bg-yellow-600/40 rounded-[1px]" />)}
                      </div>
                      {card.frozen && <span className="text-[10px] bg-white/20 px-2 py-0.5 rounded-full font-semibold">FROZEN</span>}
                    </div>
                    <p className="font-mono text-lg sm:text-xl tracking-widest font-semibold mb-6">{masked}</p>
                    <div className="flex items-end justify-between">
                      <div>
                        <p className="text-white/50 text-[10px] uppercase tracking-wider">Card Holder</p>
                        <p className="font-semibold text-sm uppercase truncate max-w-[140px]">{user?.full_name || "Card Holder"}</p>
                      </div>
                      <div>
                        <p className="text-white/50 text-[10px] uppercase tracking-wider">Valid Till</p>
                        <p className="font-semibold text-sm">{card.expiry}</p>
                      </div>
                      <div className="flex -space-x-3 shrink-0">
                        <div className="w-6 h-6 rounded-full bg-white/70" />
                        <div className="w-6 h-6 rounded-full bg-white/40" />
                      </div>
                    </div>
                  </div>
                </Link>
              );
            })() : (
              <Link
                href="/virtual-cards"
                className="flex flex-col items-center justify-center gap-2 h-full min-h-[172px] rounded-2xl border-2 border-dashed border-white/[0.15] text-slate-400 hover:text-slate-200 hover:border-white/25 transition p-6 text-center"
              >
                <Wallet className="h-6 w-6" />
                <span className="text-sm font-semibold">Create a virtual card</span>
                <span className="text-xs text-slate-500">It'll show up here once created</span>
              </Link>
            )}
          </div>
        </div>

        {/* ── Transactions + Balance Flow ───────────────────────────── */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

          {/* Recent Transactions — card style */}
          <div className="lg:col-span-2 bg-[#10102a] border border-white/[0.07] rounded-2xl overflow-hidden">
            <div className="px-6 py-5 border-b border-white/[0.07] flex items-center justify-between">
              <div>
                <h2 className="text-white font-bold text-base">Recent Transaction Activities</h2>
                <p className="text-slate-500 text-xs mt-0.5">
                  {primary ? `${primary.account_type} · latest transactions` : "Your latest transactions"}
                </p>
              </div>
              <Link href="/history" className="text-xs text-red-400 hover:text-red-300 font-semibold bg-red-500/10 px-3 py-1.5 rounded-lg">All</Link>
            </div>

            <div className="divide-y divide-white/[0.05]">
              {isTransLoading ? (
                [1,2,3].map((i) => <div key={i} className="h-24 mx-5 my-3 bg-white/[0.03] animate-pulse rounded-xl" />)
              ) : transactions.length > 0 ? (
                transactions.slice(0, visibleCount).map((t) => {
                  const isDebit = accounts.some((a) => a.id === t.sender_account_id);
                  const ref = t.reference ?? t.id.slice(0, 12).toUpperCase();
                  return (
                    <div
                      key={t.id}
                      onClick={() => setSelectedTxn(t)}
                      className="flex items-center justify-between px-3 sm:px-6 py-3 sm:py-4 hover:bg-white/[0.03] transition cursor-pointer group"
                    >
                      {/* Left: icon + info */}
                      <div className="flex items-start gap-3 min-w-0">
                        <div className={cn("w-8 h-8 sm:w-9 sm:h-9 rounded-xl flex items-center justify-center shrink-0 mt-0.5", isDebit ? "bg-rose-500/15 text-rose-400" : "bg-green-500/15 text-green-400")}>
                          {isDebit ? <ArrowUpRight className="h-4 w-4" /> : <ArrowDownLeft className="h-4 w-4" />}
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <p className="text-white font-semibold text-xs sm:text-sm font-mono truncate max-w-[100px] sm:max-w-none">{ref}</p>
                            <button onClick={(e) => { e.stopPropagation(); copyRef(ref); }} className="text-slate-600 hover:text-slate-300 transition shrink-0" title="Copy reference">
                              {copied === ref ? <CheckCircle className="h-3 w-3 text-green-400" /> : <Copy className="h-3 w-3" />}
                            </button>
                          </div>
                          <p className="text-slate-500 text-[10px] sm:text-xs mt-0.5">{new Date(t.timestamp).toLocaleDateString("en-US", { day:"2-digit", month:"short", year:"numeric" })}</p>
                          <p className="text-slate-600 text-[10px] sm:text-xs truncate max-w-[120px] sm:max-w-[240px]">{t.description || (isDebit ? "Debit Transfer" : "Credit Transfer")}</p>
                        </div>
                      </div>

                      {/* Right: amount + status */}
                      <div className="flex flex-col items-end gap-0.5 shrink-0 ml-2 sm:ml-4">
                        <span className={cn("text-sm sm:text-lg font-bold", isDebit ? "text-rose-400" : "text-green-400")}>
                          {isDebit ? "-" : "+"}{t.amount.toLocaleString("en-US")}
                        </span>
                        <span className="text-slate-500 text-[10px] sm:text-xs">USD</span>
                        <span className={cn("px-1.5 py-0.5 rounded-full text-[10px] font-bold uppercase mt-0.5", t.status === "completed" ? "bg-green-500/15 text-green-400" : "bg-yellow-500/15 text-yellow-400")}>
                          {t.status}
                        </span>
                      </div>
                    </div>
                  );
                })
              ) : (
                <div className="py-16 text-center">
                  <History className="h-12 w-12 text-slate-700 mx-auto mb-3" />
                  <p className="text-slate-400 font-medium text-sm">No recent transactions found just yet</p>
                  <p className="text-slate-600 text-xs mt-1">Get started by making your very first transfer today.</p>
                </div>
              )}
            </div>

            {!isTransLoading && transactions.length > 0 && (
              <div className="px-6 py-4 border-t border-white/[0.07] flex flex-wrap items-center justify-between gap-3">
                <p className="text-slate-500 text-xs">
                  Showing {Math.min(visibleCount, transactions.length)} of {transactions.length}
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  {visibleCount > 10 && (
                    <button type="button" onClick={() => setVisibleCount(10)} className="text-xs font-semibold text-slate-400 hover:text-white px-3 py-2 rounded-lg transition">
                      Show less
                    </button>
                  )}
                  {visibleCount < transactions.length && (
                    <button type="button" onClick={() => setVisibleCount((n) => n + 10)} className="text-xs font-bold bg-[#0E3DAA] hover:bg-red-800 text-white px-4 py-2 rounded-lg transition">
                      Show more
                    </button>
                  )}
                  <Link href="/history" className="text-xs font-semibold text-red-400 hover:text-red-300 bg-red-500/10 px-3 py-2 rounded-lg">
                    View full history
                  </Link>
                </div>
              </div>
            )}
          </div>

          {/* Balance Flow — donut chart */}
          <div className="bg-[#10102a] border border-white/[0.07] rounded-2xl p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-white font-bold text-base">Balance Flow</h2>
              <span className="text-xs text-red-400 font-semibold bg-red-500/10 px-3 py-1.5 rounded-lg">All time</span>
            </div>

            {/* Donut chart */}
            {(income + expenses) > 0 ? (() => {
              const total = income + expenses;
              const r = 54, cx = 80, cy = 80;
              const circ = 2 * Math.PI * r;
              const creditArc = (income / total) * circ;
              const debitArc = (expenses / total) * circ;
              return (
                <div className="relative flex items-center justify-center">
                  <svg viewBox="0 0 160 160" className="w-44 h-44">
                    <circle cx={cx} cy={cy} r={r} fill="none" stroke="#1a2740" strokeWidth="26" />
                    {expenses > 0 && (
                      <circle cx={cx} cy={cy} r={r} fill="none" stroke="#f43f5e" strokeWidth="26"
                        strokeDasharray={`${debitArc} ${circ - debitArc}`}
                        strokeDashoffset={-creditArc}
                        transform={`rotate(-90 ${cx} ${cy})`} />
                    )}
                    {income > 0 && (
                      <circle cx={cx} cy={cy} r={r} fill="none" stroke="#22c55e" strokeWidth="26"
                        strokeDasharray={`${creditArc} ${circ - creditArc}`}
                        strokeDashoffset={0}
                        transform={`rotate(-90 ${cx} ${cy})`} />
                    )}
                    <text x={cx} y={cy - 6} textAnchor="middle" className="fill-white text-lg font-bold" style={{fontSize:13,fontWeight:700,fill:"white"}}>{((income/(income+expenses))*100).toFixed(0)}%</text>
                    <text x={cx} y={cy + 10} textAnchor="middle" style={{fontSize:9,fill:"#94a3b8"}}>Credit</text>
                  </svg>
                </div>
              );
            })() : (
              <div className="h-44 flex items-center justify-center">
                <TrendingUp className="h-10 w-10 text-red-500/30" />
              </div>
            )}

            {/* Legend */}
            <div className="flex items-center justify-center gap-6 mb-2">
              <div className="flex items-center gap-1.5"><div className="w-3 h-3 rounded-full bg-green-500" /><span className="text-slate-400 text-xs">Credit</span></div>
              <div className="flex items-center gap-1.5"><div className="w-3 h-3 rounded-full bg-rose-500" /><span className="text-slate-400 text-xs">Debit</span></div>
            </div>

            {/* Mini stats — real inflow / outflow */}
            <div className="mt-3 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="w-2 h-2 bg-green-400 rounded-full" />
                  <span className="text-slate-400 text-xs">Income</span>
                </div>
                <span className="text-green-400 text-xs font-bold">{fmtCurrency(income)}</span>
              </div>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="w-2 h-2 bg-red-400 rounded-full" />
                  <span className="text-slate-400 text-xs">Expenses</span>
                </div>
                <span className="text-rose-400 text-xs font-bold">{fmtCurrency(expenses)}</span>
              </div>
              <div className="h-px bg-white/[0.06]" />
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="w-2 h-2 bg-red-400 rounded-full" />
                  <span className="text-slate-400 text-xs">Net Balance</span>
                </div>
                <span className="text-red-400 text-xs font-bold">
                  {fmtCurrency(totalBalance)}
                </span>
              </div>
            </div>
          </div>
        </div>

      </div>

      {/* ── Open New Account Modal ───────────────────────────────── */}
      {showOpenAccount && (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4" onClick={() => setShowOpenAccount(false)}>
          <div className="bg-[#10102a] border border-white/[0.1] rounded-2xl w-full max-w-md shadow-2xl max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <div className="px-6 py-5 border-b border-white/[0.07] flex items-center justify-between">
              <h2 className="text-lg font-bold text-white">
                {requestSubmitted ? "Request Submitted" : "Open a New Account"}
              </h2>
              <button onClick={() => setShowOpenAccount(false)} className="text-slate-400 hover:text-white"><X className="h-5 w-5" /></button>
            </div>

            {requestSubmitted ? (
              <div className="p-6 text-center">
                <div className="w-14 h-14 bg-green-500/15 rounded-full flex items-center justify-center mx-auto mb-4">
                  <Clock className="h-7 w-7 text-green-400" />
                </div>
                <p className="text-white font-semibold mb-1">Your request is now pending approval</p>
                <p className="text-slate-400 text-sm">
                  We've securely sent your {newAccountType} account request and identity details to our team for careful review.
                  Once approved, the account will be automatically and seamlessly linked to your profile.
                </p>
                <button onClick={() => setShowOpenAccount(false)} className="mt-5 w-full bg-[#0E3DAA] hover:bg-red-800 text-white font-bold py-2.5 rounded-xl transition text-sm">Done</button>
              </div>
            ) : availableNewTypes.length === 0 ? (
              <div className="p-6 text-center">
                <p className="text-slate-400 text-sm">It looks like you already have one account of every available type, or a request is already pending review.</p>
                <button onClick={() => setShowOpenAccount(false)} className="mt-4 w-full bg-white/[0.07] hover:bg-white/[0.12] text-slate-300 font-bold py-2.5 rounded-xl transition text-sm">Close</button>
              </div>
            ) : requestStep === 1 ? (
              <form onSubmit={handleAccountTypeStep} className="p-6 space-y-5">
                {openAccountError && (
                  <div className="bg-red-900/40 border border-red-700/40 text-red-200 text-xs px-3 py-2.5 rounded-lg">{openAccountError}</div>
                )}
                <div>
                  <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">Account Type</label>
                  <select
                    value={newAccountType}
                    onChange={(e) => setNewAccountType(e.target.value)}
                    className="w-full bg-[#0d0d1a] border border-white/[0.1] text-white rounded-xl px-4 py-3 text-sm focus:border-red-500 outline-none"
                  >
                    {availableNewTypes.map((t) => (
                      <option key={t} value={t}>{t}</option>
                    ))}
                  </select>
                  <p className="text-slate-500 text-xs mt-2">
                    {newAccountType === "Non-Resident Account" && "For clients who bank with us but reside outside the country."}
                    {newAccountType === "Offshore Account" && "For holding funds outside your primary country of residence."}
                    {newAccountType === "Savings" && "Earn on balances you're setting aside."}
                    {newAccountType === "Checking" && "Your everyday spending and transfers account."}
                  </p>
                </div>
                <p className="text-slate-500 text-xs">
                  Next, we'll ask you to verify your identity before this request is sent to our team for approval.
                </p>
                <div className="flex gap-3 pt-2">
                  <button type="submit" className="flex-1 bg-[#0E3DAA] hover:bg-red-800 text-white font-bold py-3 rounded-xl transition">
                    Continue
                  </button>
                  <button type="button" onClick={() => setShowOpenAccount(false)} className="flex-1 bg-white/[0.07] hover:bg-white/[0.12] text-slate-300 font-bold py-3 rounded-xl transition">
                    Cancel
                  </button>
                </div>
              </form>
            ) : (
              <form onSubmit={handleSubmitAccountRequest} className="p-6 space-y-5">
                {openAccountError && (
                  <div className="bg-red-900/40 border border-red-700/40 text-red-200 text-xs px-3 py-2.5 rounded-lg">{openAccountError}</div>
                )}

                <div>
                  <p className="text-xs font-bold text-slate-500 uppercase tracking-widest mb-3">Verify Your Identity</p>
                  <div className="space-y-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-400 mb-1.5">Full Legal Name</label>
                      <input
                        type="text"
                        required
                        value={idFullName}
                        onChange={(e) => setIdFullName(e.target.value)}
                        className="w-full bg-[#0d0d1a] border border-white/[0.1] text-white rounded-xl px-4 py-2.5 text-sm focus:border-red-500 outline-none"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-semibold text-slate-400 mb-1.5">Date of Birth</label>
                        <input
                          type="date"
                          required
                          value={idDob}
                          onChange={(e) => setIdDob(e.target.value)}
                          className="w-full bg-[#0d0d1a] border border-white/[0.1] text-white rounded-xl px-4 py-2.5 text-sm focus:border-red-500 outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-400 mb-1.5">ID Type</label>
                        <select
                          value={idType}
                          onChange={(e) => setIdType(e.target.value)}
                          className="w-full bg-[#0d0d1a] border border-white/[0.1] text-white rounded-xl px-4 py-2.5 text-sm focus:border-red-500 outline-none"
                        >
                          <option>Passport</option>
                          <option>Driver's License</option>
                          <option>National ID</option>
                        </select>
                      </div>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-400 mb-1.5">ID Number</label>
                      <input
                        type="text"
                        required
                        value={idNumber}
                        onChange={(e) => setIdNumber(e.target.value)}
                        className="w-full bg-[#0d0d1a] border border-white/[0.1] text-white rounded-xl px-4 py-2.5 text-sm focus:border-red-500 outline-none"
                      />
                    </div>
                  </div>
                </div>

                <div>
                  <p className="text-xs font-bold text-slate-500 uppercase tracking-widest mb-3">Account Purpose</p>
                  <div className="space-y-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-400 mb-1.5">Purpose of this account</label>
                      <textarea
                        required
                        rows={2}
                        value={purpose}
                        onChange={(e) => setPurpose(e.target.value)}
                        placeholder="e.g. Saving for a house deposit"
                        className="w-full bg-[#0d0d1a] border border-white/[0.1] text-white rounded-xl px-4 py-2.5 text-sm focus:border-red-500 outline-none resize-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-400 mb-1.5">Expected monthly activity</label>
                      <select
                        value={expectedActivity}
                        onChange={(e) => setExpectedActivity(e.target.value)}
                        className="w-full bg-[#0d0d1a] border border-white/[0.1] text-white rounded-xl px-4 py-2.5 text-sm focus:border-red-500 outline-none"
                      >
                        {EXPECTED_ACTIVITY_OPTIONS.map((o) => (
                          <option key={o} value={o}>{o}</option>
                        ))}
                      </select>
                    </div>
                  </div>
                </div>

                <div className="flex gap-3 pt-2">
                  <button type="button" onClick={() => setRequestStep(1)} className="flex-1 bg-white/[0.07] hover:bg-white/[0.12] text-slate-300 font-bold py-3 rounded-xl transition">
                    Back
                  </button>
                  <button type="submit" disabled={isOpeningAccount} className="flex-1 bg-[#0E3DAA] hover:bg-red-800 text-white font-bold py-3 rounded-xl transition disabled:opacity-50">
                    {isOpeningAccount ? "Submitting..." : "Submit for Approval"}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* ── Transaction Detail Modal ─────────────────────────────── */}
      {selectedTxn && (() => {
        const t = selectedTxn;
        const isDebit = accounts.some((a) => a.id === t.sender_account_id);
        const senderAcct = accounts.find((a) => a.id === t.sender_account_id);
        const receiverAcct = accounts.find((a) => a.id === t.receiver_account_id);
        const ref = t.reference ?? t.id.slice(0, 12).toUpperCase();
        return (
          <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center z-50 p-4" onClick={() => setSelectedTxn(null)}>
            <div className="bg-[#10102a] border border-white/[0.1] rounded-2xl shadow-2xl w-full max-w-md" onClick={(e) => e.stopPropagation()}>
              {/* Header */}
              <div className={cn("rounded-t-2xl px-6 py-5 flex items-center justify-between", isDebit ? "bg-rose-500/10 border-b border-rose-500/20" : "bg-green-500/10 border-b border-green-500/20")}>
                <div className="flex items-center gap-3">
                  <div className={cn("w-10 h-10 rounded-xl flex items-center justify-center", isDebit ? "bg-rose-500/20 text-rose-400" : "bg-green-500/20 text-green-400")}>
                    {isDebit ? <ArrowUpRight className="h-5 w-5" /> : <ArrowDownLeft className="h-5 w-5" />}
                  </div>
                  <div>
                    <p className={cn("text-lg font-bold", isDebit ? "text-rose-400" : "text-green-400")}>{isDebit ? "Debit" : "Credit"}</p>
                    <p className="text-slate-400 text-xs">Transaction Details</p>
                  </div>
                </div>
                <button onClick={() => setSelectedTxn(null)} className="text-slate-500 hover:text-white transition p-1"><X className="h-5 w-5" /></button>
              </div>

              {/* Amount */}
              <div className="px-6 py-5 border-b border-white/[0.07] text-center">
                <p className={cn("text-4xl font-bold", isDebit ? "text-rose-400" : "text-green-400")}>
                  {isDebit ? "-" : "+"}{fmtCurrency(t.amount)}
                </p>
                <div className="flex items-center justify-center gap-2 mt-2">
                  <span className={cn("px-2.5 py-1 rounded-full text-[11px] font-bold uppercase", t.status === "completed" ? "bg-green-500/15 text-green-400" : "bg-yellow-500/15 text-yellow-400")}>
                    {t.status === "completed" ? <CheckCircle className="h-3 w-3 inline mr-1" /> : <Clock className="h-3 w-3 inline mr-1" />}
                    {t.status}
                  </span>
                </div>
              </div>

              {/* Details list */}
              <div className="px-6 py-4 space-y-3">
                {[
                  {
                    label: "Reference",
                    value: (
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-sm text-white">{ref}</span>
                        <button onClick={() => copyRef(ref)} className="text-slate-500 hover:text-slate-300 transition">
                          {copied === ref ? <CheckCircle className="h-3.5 w-3.5 text-green-400" /> : <Copy className="h-3.5 w-3.5" />}
                        </button>
                      </div>
                    ),
                  },
                  { label: "Description", value: <span className="text-white text-sm">{t.description || "—"}</span> },
                  {
                    label: "Date & Time",
                    value: <span className="text-white text-sm">{new Date(t.timestamp).toLocaleString("en-US", { day:"2-digit", month:"short", year:"numeric", hour:"2-digit", minute:"2-digit", second:"2-digit" })}</span>,
                  },
                  {
                    label: "From",
                    value: <span className="text-white text-sm font-mono">{senderAcct ? `****${senderAcct.account_number.slice(-4)}` : "External / Admin"}</span>,
                  },
                  {
                    label: "To",
                    value: <span className="text-white text-sm font-mono">{receiverAcct ? `****${receiverAcct.account_number.slice(-4)}` : "External / Admin"}</span>,
                  },
                  { label: "Currency", value: <span className="text-white text-sm">USD</span> },
                ].map(({ label, value }) => (
                  <div key={label} className="flex items-start justify-between gap-4">
                    <span className="text-slate-500 text-xs uppercase tracking-wider shrink-0 pt-0.5">{label}</span>
                    <div className="text-right">{value}</div>
                  </div>
                ))}
              </div>

              <div className="px-6 pb-5">
                <button onClick={() => setSelectedTxn(null)} className="w-full bg-white/[0.07] hover:bg-white/[0.12] text-white font-semibold py-2.5 rounded-xl text-sm transition">
                  Close
                </button>
              </div>
            </div>
          </div>
        );
      })()}
    </DashboardLayout>
  );
}
