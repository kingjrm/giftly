"use client";

import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import Image from "next/image";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowLeft,
  Calendar,
  Check,
  ChevronDown,
  ChevronRight,
  Copy,
  Download,
  Eye,
  EyeOff,
  Gift,
  KeyRound,
  Link2,
  LoaderCircle,
  LockKeyhole,
  Pencil,
  Plus,
  Printer,
  RefreshCw,
  Share2,
  Sparkles,
  Trash2,
  Upload,
  UserCheck,
  Users,
  X,
} from "lucide-react";
import { Snowfall } from "@/components/Snowfall";
import { FestiveGift } from "@/components/FestiveGift";
import { Wish, WishlistCard } from "@/components/WishlistCard";

type Person = { id: string; name: string };
type Exchange = {
  event: { code: string; name: string; partyDate: string | null; status: "setup" | "drawn" };
  participants: Person[];
  role: "organizer" | "participant" | "visitor";
  participant: Person | null;
  assignedRecipient: Person | null;
  ownWishlist: Wish[] | null;
  recipientWishlist: Wish[] | null;
};
type Invite = { name: string; token: string };
type WishForm = {
  title: string;
  description: string;
  productUrl: string;
  price: string;
  imagePath: string;
  imageUrl: string;
};

const emptyWish: WishForm = {
  title: "",
  description: "",
  productUrl: "",
  price: "",
  imagePath: "",
  imageUrl: "",
};

function displayDate(value: string) {
  return new Date(value).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function daysUntil(value: string) {
  const delta = new Date(value).getTime() - Date.now();
  return Math.max(0, Math.ceil(delta / 86400000));
}

function eventUrl(code: string) {
  return `${window.location.origin}${window.location.pathname}?event=${encodeURIComponent(code)}`;
}

function parseCodeOrUrl(raw: string): { code: string; access: string; organizer: string } | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (trimmed.includes("?") || trimmed.startsWith("http")) {
    try {
      const url = new URL(trimmed.startsWith("http") ? trimmed : `https://example.com/${trimmed.replace(/^\//, "")}`);
      const event = url.searchParams.get("event")?.trim().toUpperCase() || "";
      if (!event) return null;
      return {
        code: event,
        access: url.searchParams.get("access") || "",
        organizer: url.searchParams.get("organizer") || "",
      };
    } catch {
      return null;
    }
  }
  return { code: trimmed.toUpperCase(), access: "", organizer: "" };
}

async function requestJson(url: string, token?: string, init?: RequestInit) {
  const response = await fetch(url, {
    ...init,
    headers: {
      ...(init?.body instanceof FormData ? {} : { "Content-Type": "application/json" }),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...init?.headers,
    },
  });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || "Something went wrong. Please try again.");
  return result;
}

export default function Home() {
  const [exchange, setExchange] = useState<Exchange | null>(null);
  const [codeInput, setCodeInput] = useState("");
  const [accessToken, setAccessToken] = useState("");
  const [organizerToken, setOrganizerToken] = useState("");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  // Landing tabs
  const [homeTab, setHomeTab] = useState<"create" | "open">("create");
  const [eventName, setEventName] = useState("Christmas Gift Exchange");
  const [partyDate, setPartyDate] = useState("");
  const [draftNames, setDraftNames] = useState<string[]>([]);
  const [newName, setNewName] = useState("");

  // Organizer state
  const [inviteLinks, setInviteLinks] = useState<Invite[]>([]);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [editingPerson, setEditingPerson] = useState<Person | null>(null);
  const [editName, setEditName] = useState("");
  const [editingEvent, setEditingEvent] = useState(false);
  const [editEventName, setEditEventName] = useState("");
  const [editEventDate, setEditEventDate] = useState("");
  const [showDraw, setShowDraw] = useState(false);
  const [drawing, setDrawing] = useState(false);

  // Participant state
  const [participantTab, setParticipantTab] = useState<"match" | "wishlist">("match");
  const [matchRevealed, setMatchRevealed] = useState(false);
  const [wishForm, setWishForm] = useState<WishForm>(emptyWish);
  const [editingWishId, setEditingWishId] = useState<string | null>(null);
  const [selectedCandidate, setSelectedCandidate] = useState<Person | null>(null);
  const [showIndividualLinks, setShowIndividualLinks] = useState(false);

  const loadExchange = useCallback(async (eventCode: string, participantToken = "", managerToken = "") => {
    setBusy(true);
    setError("");
    try {
      const data: Exchange = await requestJson(
        `/api/events/${encodeURIComponent(eventCode)}`,
        managerToken || participantToken || undefined,
      );
      setExchange(data);
      setCodeInput(data.event.code);
      setAccessToken(participantToken);
      setOrganizerToken(managerToken);
      setParticipantTab(data.event.status === "drawn" ? "match" : "wishlist");
      setMatchRevealed(false);

      if (managerToken) {
        try {
          const savedLinks = window.localStorage.getItem(`merrymaker-invites-${data.event.code}`);
          if (savedLinks) setInviteLinks(JSON.parse(savedLinks) as Invite[]);
        } catch {
          // Ignore unreadable localStorage
        }
      }
    } catch (caught) {
      setExchange(null);
      setError(caught instanceof Error ? caught.message : "Could not open this exchange.");
    } finally {
      setBusy(false);
    }
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const eventCode = params.get("event");
    const participantToken = params.get("access") || "";
    const managerToken = params.get("organizer") || "";
    if (eventCode) {
      void loadExchange(eventCode, participantToken, managerToken);
    }
  }, [loadExchange]);

  const updateQuery = (eventCode: string, values: Record<string, string>) => {
    const cleaned = Object.fromEntries(Object.entries(values).filter(([, v]) => Boolean(v)));
    const params = new URLSearchParams({ event: eventCode, ...cleaned });
    window.history.replaceState({}, "", `${window.location.pathname}?${params.toString()}`);
  };

  const resetToHome = () => {
    setExchange(null);
    setError("");
    setNotice("");
    setCodeInput("");
    setAccessToken("");
    setOrganizerToken("");
    setEditingEvent(false);
    window.history.replaceState({}, "", window.location.pathname);
  };

  const markCopied = (key: string) => {
    setCopiedKey(key);
    window.setTimeout(() => {
      setCopiedKey((current) => (current === key ? null : current));
    }, 1800);
  };

  const copyText = async (value: string, key: string, success = "Copied to clipboard!") => {
    try {
      await navigator.clipboard.writeText(value);
      markCopied(key);
      setNotice(success);
    } catch {
      setError("Clipboard access was blocked. Please copy the link manually.");
    }
  };

  const addDraftName = () => {
    const cleaned = newName.trim();
    if (!cleaned) return;
    if (draftNames.some((name) => name.toLocaleLowerCase() === cleaned.toLocaleLowerCase())) {
      setError("That name is already on the list.");
      return;
    }
    setDraftNames((current) => [...current, cleaned]);
    setNewName("");
    setError("");
  };

  const createExchange = async (event: FormEvent) => {
    event.preventDefault();
    const pending = newName.trim();
    const finalNames =
      pending && !draftNames.some((n) => n.toLocaleLowerCase() === pending.toLocaleLowerCase())
        ? [...draftNames, pending]
        : draftNames;

    if (finalNames.length < 2) {
      setError("Add at least 2 participants to start an exchange.");
      return;
    }

    setBusy(true);
    setError("");
    try {
      const result = await requestJson("/api/events", undefined, {
        method: "POST",
        body: JSON.stringify({ name: eventName, partyDate: partyDate || null, participants: finalNames }),
      });
      setInviteLinks(result.participantLinks);
      window.localStorage.setItem(`merrymaker-invites-${result.code}`, JSON.stringify(result.participantLinks));
      setDraftNames([]);
      setNewName("");
      updateQuery(result.code, { organizer: result.organizerToken });
      await loadExchange(result.code, "", result.organizerToken);
      setNotice("Exchange created! Share your single group link with everyone, or draw names now.");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not create the exchange.");
    } finally {
      setBusy(false);
    }
  };

  const openFromInput = async (event: FormEvent) => {
    event.preventDefault();
    const parsed = parseCodeOrUrl(codeInput);
    if (!parsed) {
      setError("Enter an event code or paste a private invite link.");
      return;
    }
    updateQuery(parsed.code, { access: parsed.access, organizer: parsed.organizer });
    await loadExchange(parsed.code, parsed.access, parsed.organizer);
  };

  const manage = async (action: string, body: Record<string, unknown>) => {
    if (!exchange) return;
    setError("");
    setBusy(true);
    try {
      const result = await requestJson(`/api/events/${exchange.event.code}`, organizerToken, {
        method: "PATCH",
        body: JSON.stringify({ action, ...body }),
      });
      if (result.participantLink) {
        setInviteLinks((current) => {
          const updated = [...current, result.participantLink];
          window.localStorage.setItem(`merrymaker-invites-${exchange.event.code}`, JSON.stringify(updated));
          return updated;
        });
      } else if (action === "edit" || action === "remove") {
        setInviteLinks((current) => {
          const oldName = exchange.participants.find((person) => person.id === body.id)?.name;
          const updated =
            action === "remove"
              ? current.filter((invite) => invite.name !== body.name && invite.name !== oldName)
              : current.map((invite) => (invite.name === oldName ? { ...invite, name: String(body.name) } : invite));
          window.localStorage.setItem(`merrymaker-invites-${exchange.event.code}`, JSON.stringify(updated));
          return updated;
        });
      }
      await loadExchange(exchange.event.code, accessToken, organizerToken);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not update the exchange.");
    } finally {
      setBusy(false);
    }
  };

  const selectSelf = async (person: Person) => {
    if (!exchange) return;
    setBusy(true);
    setError("");
    try {
      const result: { accessToken: string } = await requestJson(
        `/api/events/${exchange.event.code}/select`,
        undefined,
        { method: "POST", body: JSON.stringify({ participantId: person.id }) },
      );
      setSelectedCandidate(null);
      updateQuery(exchange.event.code, { access: result.accessToken });
      await loadExchange(exchange.event.code, result.accessToken, "");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not open your view.");
    } finally {
      setBusy(false);
    }
  };

  const switchPerson = () => {
    if (!exchange) return;
    setSelectedCandidate(null);
    updateQuery(exchange.event.code, {});
    void loadExchange(exchange.event.code, "", "");
  };

  const runDraw = async () => {
    if (!exchange) return;
    setDrawing(true);
    setError("");
    try {
      await new Promise((resolve) => setTimeout(resolve, 1200));
      await requestJson(`/api/events/${exchange.event.code}/draw`, organizerToken, { method: "POST" });
      await loadExchange(exchange.event.code, accessToken, organizerToken);
      setShowDraw(false);
      setNotice("Names are drawn! Anyone with the shared link can now pick their name to unwrap their match.");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "The draw could not be completed.");
    } finally {
      setDrawing(false);
    }
  };

  const resetDraw = async () => {
    if (!exchange || !window.confirm("Reset this draw? All current matches will be cleared.")) return;
    setBusy(true);
    setError("");
    try {
      await requestJson(`/api/events/${exchange.event.code}/reset`, organizerToken, { method: "POST" });
      await loadExchange(exchange.event.code, accessToken, organizerToken);
      setNotice("Draw reset. You can edit the list or draw again.");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not reset the draw.");
    } finally {
      setBusy(false);
    }
  };

  const guestUrl = (token: string) => `${eventUrl(exchange!.event.code)}&access=${encodeURIComponent(token)}`;

  const copyAllInvites = () => {
    if (!exchange || inviteLinks.length === 0) return;
    const text = [
      `${exchange.event.name} — Private Secret Santa Links`,
      ...inviteLinks.map((inv) => `${inv.name}: ${guestUrl(inv.token)}`),
    ].join("\n");
    void copyText(text, "all-invites", "All private invite links copied!");
  };

  const saveWish = async (event: FormEvent) => {
    event.preventDefault();
    if (!exchange) return;
    setBusy(true);
    setError("");
    try {
      const body = {
        ...(editingWishId ? { id: editingWishId } : {}),
        title: wishForm.title,
        description: wishForm.description,
        productUrl: wishForm.productUrl,
        price: wishForm.price,
        ...(editingWishId && !wishForm.imagePath ? {} : { imagePath: wishForm.imagePath }),
      };
      const data: { items: Wish[] } = await requestJson(
        `/api/events/${exchange.event.code}/wishlist`,
        accessToken,
        { method: editingWishId ? "PATCH" : "POST", body: JSON.stringify(body) },
      );
      setExchange((current) => (current ? { ...current, ownWishlist: data.items } : current));
      setWishForm(emptyWish);
      setEditingWishId(null);
      setNotice(editingWishId ? "Gift idea updated!" : "Added to your wishlist!");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not save your wishlist.");
    } finally {
      setBusy(false);
    }
  };

  const uploadPicture = async (file?: File) => {
    if (!file || !exchange) return;
    setBusy(true);
    setError("");
    try {
      const form = new FormData();
      form.append("file", file);
      const result = await requestJson(`/api/events/${exchange.event.code}/images`, accessToken, {
        method: "POST",
        body: form,
      });
      setWishForm((current) => ({ ...current, imagePath: result.path, imageUrl: result.imageUrl }));
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not upload this picture.");
    } finally {
      setBusy(false);
    }
  };

  const removeWish = async (wishId: string) => {
    if (!exchange || !window.confirm("Remove this gift idea from your wishlist?")) return;
    setBusy(true);
    try {
      const data: { items: Wish[] } = await requestJson(
        `/api/events/${exchange.event.code}/wishlist`,
        accessToken,
        { method: "DELETE", body: JSON.stringify({ id: wishId }) },
      );
      setExchange((current) => (current ? { ...current, ownWishlist: data.items } : current));
      if (editingWishId === wishId) {
        setEditingWishId(null);
        setWishForm(emptyWish);
      }
      setNotice("Gift idea removed.");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not remove this gift idea.");
    } finally {
      setBusy(false);
    }
  };

  const editWish = (wish: Wish) => {
    setEditingWishId(wish.id);
    setWishForm({
      title: wish.title,
      description: wish.description,
      productUrl: wish.productUrl || "",
      price: wish.price?.toString() || "",
      imagePath: "",
      imageUrl: wish.imageUrl || "",
    });
  };

  const exportNames = () => {
    if (!exchange) return;
    const csv = ["Participant", ...exchange.participants.map((p) => `"${p.name.replace(/"/g, '""')}"`)].join("\n");
    const anchor = document.createElement("a");
    anchor.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    anchor.download = `${exchange.event.code}-participants.csv`;
    anchor.click();
    URL.revokeObjectURL(anchor.href);
  };

  const daysLeft = useMemo(
    () => (exchange?.event.partyDate ? daysUntil(exchange.event.partyDate) : null),
    [exchange?.event.partyDate],
  );

  return (
    <div className="relative min-h-screen flex flex-col">
      <Snowfall />

      {/* Compact Top Navigation */}
      <header className="no-print relative z-10 mx-auto flex h-16 w-full max-w-6xl items-center justify-between px-4 sm:px-6">
        <button
          type="button"
          onClick={resetToHome}
          className="group inline-flex items-center gap-2.5 rounded-full py-1 pr-3 text-left transition hover:opacity-85"
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-full bg-holly text-white shadow-sm transition group-hover:scale-105 group-hover:rotate-6">
            <Gift size={18} strokeWidth={2.1} />
          </span>
          <span className="font-display text-2xl tracking-wide text-pine-dark">Merrymaker</span>
        </button>

        <div className="flex items-center gap-2">
          {exchange ? (
            <button
              type="button"
              onClick={resetToHome}
              className="inline-flex items-center gap-1.5 rounded-full border border-stone-200 bg-white/85 px-3.5 py-1.5 text-xs font-bold text-stone-600 shadow-sm backdrop-blur transition hover:border-pine/40 hover:text-pine"
            >
              <ArrowLeft size={14} /> Home
            </button>
          ) : (
            <span className="hidden sm:inline-flex items-center gap-1.5 rounded-full border border-gold/30 bg-gold-soft/80 px-3 py-1 text-xs font-bold text-pine-dark">
              <LockKeyhole size={12} className="text-pine" /> Private &amp; account-free
            </span>
          )}
        </div>
      </header>

      {/* Main Content */}
      <main className="relative z-10 mx-auto flex w-full max-w-6xl flex-1 flex-col justify-center px-4 pb-6 pt-2 sm:px-6">
        {/* Global Alert Banner */}
        <AnimatePresence>
          {(notice || error) && (
            <motion.div
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              className={`no-print mb-4 flex items-center justify-between gap-3 rounded-2xl border px-4 py-2.5 text-sm font-semibold shadow-sm ${
                error
                  ? "border-holly/30 bg-holly-soft text-holly-dark"
                  : "border-pine/25 bg-pine-soft text-pine-dark"
              }`}
            >
              <span>{error || notice}</span>
              <button
                type="button"
                aria-label="Dismiss message"
                onClick={() => {
                  setError("");
                  setNotice("");
                }}
                className="rounded-lg p-1 opacity-70 transition hover:bg-black/5 hover:opacity-100"
              >
                <X size={15} />
              </button>
            </motion.div>
          )}
        </AnimatePresence>

        <AnimatePresence mode="wait">
          {/* ================= LANDING VIEW (SINGLE SCREEN, NO SCROLL) ================= */}
          {!exchange ? (
            <motion.section
              key="landing"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              transition={{ duration: 0.25 }}
              className="grid items-center gap-8 lg:grid-cols-12 lg:gap-10"
            >
              {/* Left Column: Festive Hero */}
              <div className="text-center lg:col-span-6 lg:text-left">
                <motion.div
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ delay: 0.05 }}
                  className="mb-3 inline-flex items-center gap-1.5 rounded-full bg-holly-soft px-3.5 py-1 text-xs font-extrabold uppercase tracking-wider text-holly"
                >
                  <Sparkles size={13} /> Christmas Gift Exchange
                </motion.div>

                <h1 className="font-display text-5xl leading-[1.06] text-pine-dark sm:text-6xl">
                  Secret Santa, <span className="text-holly">made simple.</span>
                </h1>

                <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-stone-600 sm:text-base lg:mx-0">
                  Add your group, draw names with one click, and share private wishlist links. No sign-ups, no clutter.
                </p>

                <div className="mt-5 flex items-center justify-center gap-6 lg:justify-start">
                  <FestiveGift size="md" />
                  <ol className="space-y-2 text-left text-xs font-bold text-stone-600 sm:text-sm">
                    <li className="flex items-center gap-2.5">
                      <span className="flex h-6 w-6 items-center justify-center rounded-full bg-pine text-xs text-white">1</span>
                      Add your friends or family
                    </li>
                    <li className="flex items-center gap-2.5">
                      <span className="flex h-6 w-6 items-center justify-center rounded-full bg-holly text-xs text-white">2</span>
                      Draw secret matches fairly
                    </li>
                    <li className="flex items-center gap-2.5">
                      <span className="flex h-6 w-6 items-center justify-center rounded-full bg-gold text-xs text-white">3</span>
                      Share one link with everyone
                    </li>
                  </ol>
                </div>
              </div>

              {/* Right Column: Single Unified Card */}
              <div className="lg:col-span-6">
                <div className="rounded-3xl border border-stone-200/90 bg-white/90 p-5 shadow-xl shadow-pine/5 backdrop-blur-md sm:p-6">
                  {/* Tab Switcher */}
                  <div className="mb-5 grid grid-cols-2 rounded-2xl bg-cream p-1">
                    {[
                      { id: "create", label: "Start New Exchange" },
                      { id: "open", label: "Open with Code / Link" },
                    ].map((tab) => {
                      const active = homeTab === tab.id;
                      return (
                        <button
                          key={tab.id}
                          type="button"
                          onClick={() => {
                            setHomeTab(tab.id as "create" | "open");
                            setError("");
                          }}
                          className={`relative rounded-xl py-2.5 text-xs font-extrabold transition sm:text-sm ${
                            active ? "text-pine-dark" : "text-stone-500 hover:text-stone-700"
                          }`}
                        >
                          {active && (
                            <motion.span
                              layoutId="home-tab-pill"
                              transition={{ type: "spring", stiffness: 360, damping: 28 }}
                              className="absolute inset-0 rounded-xl bg-white shadow-sm"
                            />
                          )}
                          <span className="relative z-10">{tab.label}</span>
                        </button>
                      );
                    })}
                  </div>

                  <AnimatePresence mode="wait">
                    {homeTab === "create" ? (
                      <motion.form
                        key="create-form"
                        initial={{ opacity: 0, x: -8 }}
                        animate={{ opacity: 1, x: 0 }}
                        exit={{ opacity: 0, x: 8 }}
                        transition={{ duration: 0.18 }}
                        onSubmit={createExchange}
                        className="space-y-3.5"
                      >
                        <div className="grid gap-3 sm:grid-cols-2">
                          <label className="block text-xs font-bold text-stone-600">
                            Exchange Name
                            <input
                              required
                              maxLength={100}
                              value={eventName}
                              onChange={(e) => setEventName(e.target.value)}
                              placeholder="Family Secret Santa"
                              className="mt-1 w-full rounded-xl border border-stone-200 bg-snow px-3 py-2 text-sm font-semibold text-stone-800 outline-none transition focus:border-pine focus:ring-2 focus:ring-pine/15"
                            />
                          </label>
                          <label className="block text-xs font-bold text-stone-600">
                            Party Date <span className="font-normal text-stone-400">(optional)</span>
                            <input
                              type="date"
                              value={partyDate}
                              onChange={(e) => setPartyDate(e.target.value)}
                              className="mt-1 w-full rounded-xl border border-stone-200 bg-snow px-3 py-2 text-sm font-semibold text-stone-800 outline-none transition focus:border-pine focus:ring-2 focus:ring-pine/15"
                            />
                          </label>
                        </div>

                        <div>
                          <div className="flex items-center justify-between text-xs font-bold text-stone-600">
                            <span>Participants ({draftNames.length} added — min 2)</span>
                          </div>
                          <div className="mt-1.5 flex gap-2">
                            <input
                              value={newName}
                              onChange={(e) => setNewName(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === "Enter") {
                                  e.preventDefault();
                                  addDraftName();
                                }
                              }}
                              placeholder="Type a name & press Enter..."
                              aria-label="Participant name"
                              className="flex-1 rounded-xl border border-stone-200 bg-snow px-3 py-2 text-sm font-semibold text-stone-800 outline-none transition focus:border-pine focus:ring-2 focus:ring-pine/15"
                            />
                            <button
                              type="button"
                              onClick={addDraftName}
                              className="inline-flex items-center gap-1 rounded-xl bg-pine-soft px-3.5 py-2 text-xs font-extrabold text-pine transition hover:bg-pine hover:text-white"
                            >
                              <Plus size={15} /> Add
                            </button>
                          </div>

                          {/* Compact pill box so long lists never stretch page */}
                          <div className="nice-scroll mt-2.5 flex max-h-24 min-h-[44px] flex-wrap items-start gap-1.5 overflow-y-auto rounded-xl border border-dashed border-stone-200 bg-snow/70 p-2">
                            {draftNames.length === 0 ? (
                              <span className="m-auto text-xs text-stone-400">
                                Names will appear here as chips
                              </span>
                            ) : (
                              <AnimatePresence>
                                {draftNames.map((name, index) => (
                                  <motion.span
                                    key={`${name}-${index}`}
                                    initial={{ opacity: 0, scale: 0.85 }}
                                    animate={{ opacity: 1, scale: 1 }}
                                    exit={{ opacity: 0, scale: 0.8 }}
                                    className="inline-flex items-center gap-1.5 rounded-full bg-white px-2.5 py-1 text-xs font-bold text-pine-dark shadow-sm ring-1 ring-stone-200"
                                  >
                                    {name}
                                    <button
                                      type="button"
                                      aria-label={`Remove ${name}`}
                                      onClick={() => setDraftNames(draftNames.filter((_, i) => i !== index))}
                                      className="rounded-full p-0.5 text-stone-400 hover:bg-holly-soft hover:text-holly"
                                    >
                                      <X size={12} />
                                    </button>
                                  </motion.span>
                                ))}
                              </AnimatePresence>
                            )}
                          </div>
                        </div>

                        <button
                          type="submit"
                          disabled={busy}
                          className="shimmer-sweep flex w-full items-center justify-center gap-2 rounded-2xl bg-pine py-3 text-sm font-extrabold text-white shadow-md shadow-pine/20 transition hover:bg-pine-dark active:scale-[0.99] disabled:opacity-60"
                        >
                          {busy ? <LoaderCircle size={17} className="animate-spin" /> : <Sparkles size={17} />}
                          Create Exchange
                        </button>
                      </motion.form>
                    ) : (
                      <motion.form
                        key="open-form"
                        initial={{ opacity: 0, x: 8 }}
                        animate={{ opacity: 1, x: 0 }}
                        exit={{ opacity: 0, x: -8 }}
                        transition={{ duration: 0.18 }}
                        onSubmit={openFromInput}
                        className="space-y-4 py-2"
                      >
                        <div className="rounded-2xl bg-cream/70 p-3.5 text-xs leading-relaxed text-stone-600">
                          Paste your <strong>8-character event code</strong> (like <code className="rounded bg-white px-1.5 py-0.5 font-bold text-pine">C7A91F2D</code>) or your <strong>full private invite link</strong> from the host.
                        </div>

                        <label className="block text-xs font-bold text-stone-600">
                          Event Code or Private Link
                          <input
                            required
                            value={codeInput}
                            onChange={(e) => setCodeInput(e.target.value)}
                            placeholder="e.g. C7A91F2D or https://...?event=..."
                            className="mt-1.5 w-full rounded-xl border border-stone-200 bg-snow px-3.5 py-2.5 text-sm font-semibold text-stone-800 outline-none transition focus:border-pine focus:ring-2 focus:ring-pine/15"
                          />
                        </label>

                        <button
                          type="submit"
                          disabled={busy}
                          className="shimmer-sweep flex w-full items-center justify-center gap-2 rounded-2xl bg-holly py-3 text-sm font-extrabold text-white shadow-md shadow-holly/20 transition hover:bg-holly-dark active:scale-[0.99] disabled:opacity-60"
                        >
                          {busy ? <LoaderCircle size={17} className="animate-spin" /> : <KeyRound size={17} />}
                          Open Exchange
                        </button>
                      </motion.form>
                    )}
                  </AnimatePresence>
                </div>
              </div>
            </motion.section>
          ) : (
            /* ================= ACTIVE EVENT VIEW ================= */
            <motion.section
              key="event-view"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.22 }}
              className="space-y-4"
            >
              {/* Compact Event Header */}
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-stone-200/90 bg-white/90 px-5 py-4 shadow-sm backdrop-blur">
                <div className="min-w-0 flex-1">
                  {editingEvent ? (
                    <form
                      className="flex flex-wrap items-center gap-2"
                      onSubmit={(e) => {
                        e.preventDefault();
                        void manage("event", { name: editEventName, partyDate: editEventDate || null });
                        setEditingEvent(false);
                      }}
                    >
                      <input
                        autoFocus
                        required
                        maxLength={100}
                        value={editEventName}
                        onChange={(e) => setEditEventName(e.target.value)}
                        className="rounded-xl border border-pine px-3 py-1 text-base font-bold text-pine-dark outline-none"
                      />
                      <input
                        type="date"
                        value={editEventDate}
                        onChange={(e) => setEditEventDate(e.target.value)}
                        className="rounded-xl border border-stone-200 px-2.5 py-1 text-xs font-semibold text-stone-700 outline-none"
                      />
                      <button
                        type="submit"
                        className="rounded-xl bg-pine px-3 py-1.5 text-xs font-bold text-white hover:bg-pine-dark"
                      >
                        Save
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingEvent(false)}
                        className="rounded-xl px-2.5 py-1.5 text-xs font-bold text-stone-500 hover:bg-stone-100"
                      >
                        Cancel
                      </button>
                    </form>
                  ) : (
                    <div className="flex flex-wrap items-center gap-2.5">
                      <h1 className="font-display text-3xl text-pine-dark sm:text-4xl">
                        {exchange.event.name}
                      </h1>
                      {exchange.role === "organizer" && exchange.event.status === "setup" && (
                        <button
                          type="button"
                          title="Edit event name & date"
                          onClick={() => {
                            setEditEventName(exchange.event.name);
                            setEditEventDate(exchange.event.partyDate || "");
                            setEditingEvent(true);
                          }}
                          className="no-print rounded-lg p-1.5 text-stone-400 transition hover:bg-pine-soft hover:text-pine"
                        >
                          <Pencil size={15} />
                        </button>
                      )}
                    </div>
                  )}

                  <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs font-bold text-stone-500">
                    <button
                      type="button"
                      onClick={() => void copyText(exchange.event.code, "code", "Event code copied!")}
                      className="inline-flex items-center gap-1 rounded-full bg-cream px-2.5 py-0.5 text-stone-700 transition hover:bg-gold-soft"
                      title="Copy event code"
                    >
                      #{exchange.event.code}
                      {copiedKey === "code" ? <Check size={12} className="text-pine" /> : <Copy size={11} />}
                    </button>

                    {exchange.event.partyDate && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-stone-100 px-2.5 py-0.5">
                        <Calendar size={12} className="text-holly" />
                        {displayDate(exchange.event.partyDate)}
                        {daysLeft !== null && (
                          <span className="text-holly">
                            · {daysLeft === 0 ? "Today!" : `${daysLeft}d left`}
                          </span>
                        )}
                      </span>
                    )}

                    <span className="inline-flex items-center gap-1 rounded-full bg-stone-100 px-2.5 py-0.5">
                      <Users size={12} className="text-pine" />
                      {exchange.participants.length} guests
                    </span>
                  </div>
                </div>

                <div
                  className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-extrabold ${
                    exchange.event.status === "drawn"
                      ? "bg-pine-soft text-pine-dark"
                      : "bg-gold-soft text-amber-900"
                  }`}
                >
                  {exchange.event.status === "drawn" ? <Check size={14} /> : <Sparkles size={14} />}
                  {exchange.event.status === "drawn" ? "Names Drawn" : "Getting Ready"}
                </div>
              </div>

              {/* ================= ORGANIZER DASHBOARD ================= */}
              {exchange.role === "organizer" && (
                <div className="grid gap-4 lg:grid-cols-12">
                  {/* Left Panel: Guest List & Draw */}
                  <div className="flex flex-col rounded-3xl border border-stone-200/90 bg-white/90 p-5 shadow-sm backdrop-blur lg:col-span-5">
                    <div className="mb-3 flex items-center justify-between">
                      <div>
                        <h2 className="font-display text-2xl text-pine-dark">Guest List</h2>
                        <p className="text-xs text-stone-500">
                          {exchange.event.status === "setup"
                            ? "Add everyone first, then draw secret matches."
                            : "Matches are locked so every secret stays safe."}
                        </p>
                      </div>
                      <div className="no-print flex items-center gap-1">
                        <button
                          type="button"
                          onClick={exportNames}
                          title="Download guest list CSV"
                          className="rounded-xl p-2 text-stone-400 transition hover:bg-stone-100 hover:text-stone-700"
                        >
                          <Download size={16} />
                        </button>
                        <button
                          type="button"
                          onClick={() => window.print()}
                          title="Print guest list"
                          className="rounded-xl p-2 text-stone-400 transition hover:bg-stone-100 hover:text-stone-700"
                        >
                          <Printer size={16} />
                        </button>
                      </div>
                    </div>

                    {/* Inline Add Person right at top */}
                    {exchange.event.status === "setup" && (
                      <form
                        className="no-print mb-3 flex gap-2"
                        onSubmit={(e) => {
                          e.preventDefault();
                          if (!newName.trim()) return;
                          void manage("add", { name: newName });
                          setNewName("");
                        }}
                      >
                        <input
                          value={newName}
                          onChange={(e) => setNewName(e.target.value)}
                          placeholder="Add someone to the list..."
                          aria-label="New participant name"
                          className="flex-1 rounded-xl border border-stone-200 bg-snow px-3 py-2 text-sm font-semibold outline-none transition focus:border-pine"
                        />
                        <button
                          type="submit"
                          disabled={busy || !newName.trim()}
                          className="inline-flex items-center gap-1 rounded-xl bg-pine-soft px-3 py-2 text-xs font-extrabold text-pine transition hover:bg-pine hover:text-white disabled:opacity-50"
                        >
                          <Plus size={15} /> Add
                        </button>
                      </form>
                    )}

                    {/* Scrollable Compact List */}
                    <div className="nice-scroll max-h-[260px] flex-1 divide-y divide-stone-100 overflow-y-auto pr-1">
                      {exchange.participants.map((person, index) => (
                        <div key={person.id} className="flex min-h-[44px] items-center gap-2.5 py-1.5">
                          <span className="w-6 text-xs font-extrabold text-stone-400">
                            {String(index + 1).padStart(2, "0")}
                          </span>

                          {editingPerson?.id === person.id ? (
                            <form
                              className="flex flex-1 items-center gap-1.5"
                              onSubmit={(e) => {
                                e.preventDefault();
                                void manage("edit", { id: person.id, name: editName });
                                setEditingPerson(null);
                              }}
                            >
                              <input
                                autoFocus
                                value={editName}
                                onChange={(e) => setEditName(e.target.value)}
                                className="flex-1 rounded-lg border border-pine px-2.5 py-1 text-sm font-semibold outline-none"
                              />
                              <button type="submit" aria-label="Save" className="rounded-lg p-1.5 text-pine hover:bg-pine-soft">
                                <Check size={15} />
                              </button>
                              <button
                                type="button"
                                aria-label="Cancel"
                                onClick={() => setEditingPerson(null)}
                                className="rounded-lg p-1.5 text-stone-400 hover:bg-stone-100"
                              >
                                <X size={15} />
                              </button>
                            </form>
                          ) : (
                            <>
                              <span className="flex-1 truncate text-sm font-bold text-stone-800">
                                {person.name}
                              </span>
                              {exchange.event.status === "setup" && (
                                <div className="no-print flex items-center gap-1">
                                  <button
                                    type="button"
                                    title="Edit name"
                                    onClick={() => {
                                      setEditingPerson(person);
                                      setEditName(person.name);
                                    }}
                                    className="rounded-lg p-1.5 text-stone-400 transition hover:bg-pine-soft hover:text-pine"
                                  >
                                    <Pencil size={14} />
                                  </button>
                                  <button
                                    type="button"
                                    title="Remove guest"
                                    onClick={() => {
                                      if (window.confirm(`Remove ${person.name} from the exchange?`)) {
                                        void manage("remove", { id: person.id });
                                      }
                                    }}
                                    className="rounded-lg p-1.5 text-stone-400 transition hover:bg-holly-soft hover:text-holly"
                                  >
                                    <Trash2 size={14} />
                                  </button>
                                </div>
                              )}
                            </>
                          )}
                        </div>
                      ))}
                    </div>

                    {/* Primary Draw Action */}
                    <div className="no-print mt-4 border-t border-stone-100 pt-4">
                      {exchange.event.status === "setup" ? (
                        <>
                          <button
                            type="button"
                            disabled={exchange.participants.length < 2}
                            onClick={() => setShowDraw(true)}
                            className="shimmer-sweep flex w-full items-center justify-center gap-2 rounded-2xl bg-holly py-3 text-sm font-extrabold text-white shadow-md shadow-holly/20 transition hover:bg-holly-dark disabled:opacity-50"
                          >
                            <Sparkles size={17} /> Draw Names
                          </button>
                          <p className="mt-2 flex items-center justify-center gap-1.5 text-[11px] font-semibold text-stone-400">
                            <LockKeyhole size={12} className="text-pine" /> Matches remain secret even from the host
                          </p>
                        </>
                      ) : (
                        <div className="flex items-center justify-between gap-2 rounded-2xl bg-pine-soft p-3">
                          <div className="text-xs font-bold text-pine-dark">
                            Everyone has a secret match!
                          </div>
                          <button
                            type="button"
                            onClick={() => void resetDraw()}
                            className="inline-flex items-center gap-1.5 rounded-xl bg-white px-3 py-1.5 text-xs font-extrabold text-stone-600 shadow-sm transition hover:text-holly"
                          >
                            <RefreshCw size={13} /> Reset Draw
                          </button>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Right Panel: One Shared Link (Plus optional individual links) */}
                  <div className="no-print flex flex-col justify-between rounded-3xl border border-stone-200/90 bg-white/90 p-5 shadow-sm backdrop-blur lg:col-span-7">
                    <div>
                      <div className="mb-3 flex items-center gap-2">
                        <span className="flex h-9 w-9 items-center justify-center rounded-2xl bg-pine-soft text-pine">
                          <Share2 size={18} />
                        </span>
                        <div>
                          <h2 className="font-display text-2xl text-pine-dark">Share One Link</h2>
                          <p className="text-xs text-stone-500">
                            Send this single link to your group—each person picks their name to see their match &amp; wishlist.
                          </p>
                        </div>
                      </div>

                      <div className="rounded-2xl border border-pine/20 bg-pine-soft/45 p-4">
                        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
                          <div className="flex-1 truncate rounded-xl border border-stone-200 bg-white px-3.5 py-2.5 text-xs font-bold text-stone-700">
                            {typeof window !== "undefined" ? eventUrl(exchange.event.code) : `?event=${exchange.event.code}`}
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              void copyText(
                                eventUrl(exchange.event.code),
                                "shared-link",
                                "Shared group link copied! Send it to your group.",
                              )
                            }
                            className="shimmer-sweep inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-pine px-4 py-2.5 text-xs font-extrabold text-white shadow-sm transition hover:bg-pine-dark"
                          >
                            {copiedKey === "shared-link" ? <Check size={15} /> : <Copy size={15} />}
                            {copiedKey === "shared-link" ? "Copied Link!" : "Copy Shared Link"}
                          </button>
                        </div>
                      </div>

                      {/* Optional individual links toggle */}
                      {inviteLinks.length > 0 && (
                        <div className="mt-4">
                          <button
                            type="button"
                            onClick={() => setShowIndividualLinks((prev) => !prev)}
                            className="inline-flex items-center gap-1.5 text-xs font-extrabold text-stone-500 transition hover:text-pine"
                          >
                            {showIndividualLinks ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                            Or send individual links per person ({inviteLinks.length})
                          </button>

                          <AnimatePresence>
                            {showIndividualLinks && (
                              <motion.div
                                initial={{ opacity: 0, height: 0 }}
                                animate={{ opacity: 1, height: "auto" }}
                                exit={{ opacity: 0, height: 0 }}
                                className="overflow-hidden"
                              >
                                <div className="mt-2 flex items-center justify-between pb-1.5">
                                  <span className="text-[11px] font-semibold text-stone-400">
                                    Direct links skip the name picker:
                                  </span>
                                  <button
                                    type="button"
                                    onClick={copyAllInvites}
                                    className="inline-flex items-center gap-1 rounded-lg bg-cream px-2.5 py-1 text-[11px] font-extrabold text-pine-dark hover:bg-pine-soft"
                                  >
                                    {copiedKey === "all-invites" ? <Check size={12} /> : <Copy size={12} />}
                                    {copiedKey === "all-invites" ? "Copied All" : "Copy All"}
                                  </button>
                                </div>
                                <div className="nice-scroll max-h-[160px] divide-y divide-stone-100 overflow-y-auto rounded-2xl border border-stone-100 bg-snow/70 px-3">
                                  {inviteLinks.map((invite, index) => {
                                    const key = `invite-${index}`;
                                    const isCopied = copiedKey === key;
                                    return (
                                      <div
                                        key={`${invite.token}-${index}`}
                                        className="flex items-center justify-between gap-3 py-2"
                                      >
                                        <span className="truncate text-xs font-bold text-stone-800">
                                          {invite.name}
                                        </span>
                                        <button
                                          type="button"
                                          onClick={() =>
                                            void copyText(
                                              guestUrl(invite.token),
                                              key,
                                              `Private link for ${invite.name} copied!`,
                                            )
                                          }
                                          className={`inline-flex shrink-0 items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-extrabold transition ${
                                            isCopied
                                              ? "bg-pine text-white"
                                              : "bg-white text-pine-dark shadow-sm hover:bg-pine-soft"
                                          }`}
                                        >
                                          {isCopied ? <Check size={12} /> : <Link2 size={12} />}
                                          {isCopied ? "Copied" : "Copy"}
                                        </button>
                                      </div>
                                    );
                                  })}
                                </div>
                              </motion.div>
                            )}
                          </AnimatePresence>
                        </div>
                      )}
                    </div>

                    {/* Compact Host Link Strip */}
                    <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-gold/30 bg-gold-soft/60 px-4 py-2.5">
                      <div className="text-xs font-bold text-stone-700">
                        <span className="text-amber-900">Your Host Link:</span> Keep private—bookmark it to manage or draw names.
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          void copyText(
                            `${eventUrl(exchange.event.code)}&organizer=${encodeURIComponent(organizerToken)}`,
                            "host-link",
                            "Private host link copied! Keep it safe.",
                          )
                        }
                        className="inline-flex items-center gap-1.5 rounded-xl bg-white px-3 py-1.5 text-xs font-extrabold text-pine-dark shadow-sm transition hover:bg-pine hover:text-white"
                      >
                        {copiedKey === "host-link" ? <Check size={13} /> : <Copy size={13} />}
                        {copiedKey === "host-link" ? "Copied!" : "Copy Host Link"}
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* ================= PARTICIPANT DASHBOARD ================= */}
              {exchange.role === "participant" && (
                <div className="space-y-4">
                  {/* Welcome + Tab Switcher */}
                  <div className="no-print flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-stone-200/80 bg-white/85 px-4 py-2.5 shadow-sm backdrop-blur">
                    <div className="flex items-center gap-2.5">
                      <p className="text-sm font-bold text-stone-700">
                        Welcome, <span className="font-display text-xl text-holly">{exchange.participant?.name}</span>!
                      </p>
                      <button
                        type="button"
                        onClick={switchPerson}
                        className="rounded-full border border-stone-200 bg-snow px-2.5 py-0.5 text-[11px] font-bold text-stone-500 transition hover:border-pine/40 hover:text-pine"
                      >
                        Switch person
                      </button>
                    </div>

                    <div className="grid grid-cols-2 rounded-xl bg-cream p-1">
                      {[
                        { id: "match", label: "My Secret Match" },
                        { id: "wishlist", label: `My Wishlist (${exchange.ownWishlist?.length || 0})` },
                      ].map((tab) => {
                        const active = participantTab === tab.id;
                        return (
                          <button
                            key={tab.id}
                            type="button"
                            onClick={() => setParticipantTab(tab.id as "match" | "wishlist")}
                            className={`relative rounded-lg px-4 py-1.5 text-xs font-extrabold transition ${
                              active ? "text-pine-dark" : "text-stone-500 hover:text-stone-700"
                            }`}
                          >
                            {active && (
                              <motion.span
                                layoutId="participant-tab-pill"
                                transition={{ type: "spring", stiffness: 360, damping: 28 }}
                                className="absolute inset-0 rounded-lg bg-white shadow-sm"
                              />
                            )}
                            <span className="relative z-10 flex items-center gap-1.5">
                              {tab.label}
                              {tab.id === "match" && exchange.event.status === "drawn" && (
                                <span className="h-2 w-2 rounded-full bg-holly" />
                              )}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <AnimatePresence mode="wait">
                    {participantTab === "match" ? (
                      <motion.div
                        key="tab-match"
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -8 }}
                        transition={{ duration: 0.2 }}
                      >
                        {exchange.event.status === "drawn" && exchange.assignedRecipient ? (
                          <div className="grid gap-4 lg:grid-cols-12">
                            {/* Left: Interactive Unwrap Card */}
                            <div className="flex flex-col items-center justify-center rounded-3xl border border-stone-200/90 bg-gradient-to-b from-white to-cream/70 p-6 text-center shadow-sm lg:col-span-4">
                              <FestiveGift size="md" opened={matchRevealed} />

                              <span className="mt-2 text-xs font-extrabold uppercase tracking-wider text-pine">
                                Your Secret Match
                              </span>

                              <AnimatePresence mode="wait">
                                {matchRevealed ? (
                                  <motion.div
                                    key="revealed"
                                    initial={{ opacity: 0, scale: 0.85, y: 8 }}
                                    animate={{ opacity: 1, scale: 1, y: 0 }}
                                    exit={{ opacity: 0, scale: 0.9 }}
                                    transition={{ type: "spring", stiffness: 260, damping: 18 }}
                                    className="mt-2"
                                  >
                                    <p className="text-xs font-semibold text-stone-500">You&apos;re gifting to</p>
                                    <h2 className="mt-1 font-display text-4xl text-holly sm:text-5xl">
                                      {exchange.assignedRecipient.name}
                                    </h2>
                                    <div className="no-print mt-4 flex items-center justify-center gap-2">
                                      <button
                                        type="button"
                                        onClick={() => setMatchRevealed(false)}
                                        className="inline-flex items-center gap-1.5 rounded-xl bg-stone-100 px-3 py-1.5 text-xs font-bold text-stone-600 transition hover:bg-stone-200"
                                      >
                                        <EyeOff size={13} /> Hide name
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => window.print()}
                                        className="inline-flex items-center gap-1.5 rounded-xl bg-pine-soft px-3 py-1.5 text-xs font-bold text-pine transition hover:bg-pine hover:text-white"
                                      >
                                        <Printer size={13} /> Print
                                      </button>
                                    </div>
                                  </motion.div>
                                ) : (
                                  <motion.div
                                    key="hidden"
                                    initial={{ opacity: 0 }}
                                    animate={{ opacity: 1 }}
                                    exit={{ opacity: 0 }}
                                    className="mt-3"
                                  >
                                    <p className="mb-3 text-xs text-stone-500">
                                      Make sure nobody is peeking at your screen!
                                    </p>
                                    <button
                                      type="button"
                                      onClick={() => setMatchRevealed(true)}
                                      className="shimmer-sweep inline-flex items-center gap-2 rounded-2xl bg-holly px-5 py-2.5 text-sm font-extrabold text-white shadow-md shadow-holly/20 transition hover:bg-holly-dark"
                                    >
                                      <Eye size={16} /> Tap to Unwrap Match
                                    </button>
                                  </motion.div>
                                )}
                              </AnimatePresence>
                            </div>

                            {/* Right: Recipient's Wishlist */}
                            <div className="rounded-3xl border border-stone-200/90 bg-white/90 p-5 shadow-sm backdrop-blur lg:col-span-8">
                              <div className="mb-3 flex items-center justify-between">
                                <div>
                                  <h2 className="font-display text-2xl text-pine-dark">
                                    {matchRevealed
                                      ? `${exchange.assignedRecipient.name}'s Wishlist`
                                      : "Their Wishlist"}
                                  </h2>
                                  <p className="text-xs text-stone-500">
                                    Gift ideas they added to help you pick something thoughtful.
                                  </p>
                                </div>
                                <span className="rounded-full bg-cream px-3 py-1 text-xs font-bold text-stone-600">
                                  {exchange.recipientWishlist?.length || 0} items
                                </span>
                              </div>

                              {exchange.recipientWishlist && exchange.recipientWishlist.length > 0 ? (
                                <div className="nice-scroll grid max-h-[360px] gap-3 overflow-y-auto pr-1 sm:grid-cols-2">
                                  {exchange.recipientWishlist.map((wish, index) => (
                                    <WishlistCard key={wish.id} wish={wish} index={index} />
                                  ))}
                                </div>
                              ) : (
                                <div className="flex min-h-[200px] flex-col items-center justify-center rounded-2xl border border-dashed border-stone-200 bg-snow p-6 text-center">
                                  <Gift size={28} className="mb-2 text-gold" />
                                  <p className="text-sm font-bold text-stone-700">No gift ideas added yet</p>
                                  <p className="mt-1 text-xs text-stone-500">
                                    Check back later—your match can update their wishlist anytime!
                                  </p>
                                </div>
                              )}
                            </div>
                          </div>
                        ) : (
                          /* Waiting for draw */
                          <div className="flex flex-col items-center justify-center rounded-3xl border border-stone-200/90 bg-white/90 p-8 text-center shadow-sm">
                            <FestiveGift size="md" />
                            <h2 className="mt-2 font-display text-3xl text-pine-dark">
                              Names haven&apos;t been drawn yet!
                            </h2>
                            <p className="mt-2 max-w-md text-sm text-stone-500">
                              Your organizer is still getting the group ready. While you wait, add a few gift ideas so your Secret Santa knows what you love.
                            </p>
                            <button
                              type="button"
                              onClick={() => setParticipantTab("wishlist")}
                              className="mt-5 inline-flex items-center gap-2 rounded-2xl bg-pine px-5 py-2.5 text-sm font-extrabold text-white shadow-md shadow-pine/20 transition hover:bg-pine-dark"
                            >
                              <Plus size={16} /> Add to My Wishlist
                            </button>
                          </div>
                        )}
                      </motion.div>
                    ) : (
                      /* Tab 2: My Wishlist */
                      <motion.div
                        key="tab-wishlist"
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -8 }}
                        transition={{ duration: 0.2 }}
                        className="grid gap-4 lg:grid-cols-12"
                      >
                        {/* Left: Compact Form */}
                        <form
                          onSubmit={saveWish}
                          className="space-y-3 rounded-3xl border border-stone-200/90 bg-white/90 p-5 shadow-sm backdrop-blur lg:col-span-5"
                        >
                          <div className="flex items-center justify-between">
                            <h2 className="font-display text-2xl text-pine-dark">
                              {editingWishId ? "Edit Gift Idea" : "Add Gift Idea"}
                            </h2>
                            {editingWishId && (
                              <button
                                type="button"
                                onClick={() => {
                                  setWishForm(emptyWish);
                                  setEditingWishId(null);
                                }}
                                className="text-xs font-bold text-stone-400 hover:text-holly"
                              >
                                Cancel edit
                              </button>
                            )}
                          </div>

                          <label className="block text-xs font-bold text-stone-600">
                            Gift Title *
                            <input
                              required
                              maxLength={120}
                              value={wishForm.title}
                              onChange={(e) => setWishForm({ ...wishForm, title: e.target.value })}
                              placeholder="Cozy wool scarf, hardcover book..."
                              className="mt-1 w-full rounded-xl border border-stone-200 bg-snow px-3 py-2 text-sm font-semibold outline-none focus:border-pine"
                            />
                          </label>

                          <label className="block text-xs font-bold text-stone-600">
                            Notes <span className="font-normal text-stone-400">(size, color, preferences)</span>
                            <textarea
                              rows={2}
                              maxLength={1000}
                              value={wishForm.description}
                              onChange={(e) => setWishForm({ ...wishForm, description: e.target.value })}
                              placeholder="Forest green, medium, or any favorite brand..."
                              className="mt-1 w-full resize-none rounded-xl border border-stone-200 bg-snow px-3 py-2 text-sm font-semibold outline-none focus:border-pine"
                            />
                          </label>

                          <div className="grid grid-cols-2 gap-2.5">
                            <label className="block text-xs font-bold text-stone-600">
                              Link <span className="font-normal text-stone-400">(optional)</span>
                              <input
                                type="url"
                                value={wishForm.productUrl}
                                onChange={(e) => setWishForm({ ...wishForm, productUrl: e.target.value })}
                                placeholder="https://..."
                                className="mt-1 w-full rounded-xl border border-stone-200 bg-snow px-3 py-2 text-xs font-semibold outline-none focus:border-pine"
                              />
                            </label>
                            <label className="block text-xs font-bold text-stone-600">
                              Price <span className="font-normal text-stone-400">(optional)</span>
                              <input
                                type="number"
                                min="0"
                                max="1000000"
                                step="0.01"
                                value={wishForm.price}
                                onChange={(e) => setWishForm({ ...wishForm, price: e.target.value })}
                                placeholder="$25"
                                className="mt-1 w-full rounded-xl border border-stone-200 bg-snow px-3 py-2 text-xs font-semibold outline-none focus:border-pine"
                              />
                            </label>
                          </div>

                          <div className="flex items-center gap-3">
                            <label className="flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-stone-300 bg-snow px-3 py-2 text-xs font-bold text-pine transition hover:border-pine hover:bg-pine-soft/40">
                              <Upload size={14} />
                              {wishForm.imageUrl ? "Change Photo" : "Add Photo (JPG/PNG)"}
                              <input
                                type="file"
                                accept="image/jpeg,image/png,image/webp"
                                className="hidden"
                                onChange={(e) => void uploadPicture(e.target.files?.[0])}
                              />
                            </label>
                            {wishForm.imageUrl && (
                              <div className="relative h-11 w-11 shrink-0 overflow-hidden rounded-xl border border-stone-200">
                                <Image
                                  src={wishForm.imageUrl}
                                  alt="Gift preview"
                                  fill
                                  sizes="44px"
                                  className="object-cover"
                                />
                              </div>
                            )}
                          </div>

                          <button
                            type="submit"
                            disabled={busy}
                            className="shimmer-sweep flex w-full items-center justify-center gap-2 rounded-2xl bg-pine py-2.5 text-sm font-extrabold text-white shadow-md shadow-pine/20 transition hover:bg-pine-dark disabled:opacity-60"
                          >
                            {busy ? <LoaderCircle size={16} className="animate-spin" /> : <Plus size={16} />}
                            {editingWishId ? "Save Changes" : "Add to Wishlist"}
                          </button>
                        </form>

                        {/* Right: Own Wishlist Items */}
                        <div className="rounded-3xl border border-stone-200/90 bg-white/90 p-5 shadow-sm backdrop-blur lg:col-span-7">
                          <div className="mb-3 flex items-center justify-between">
                            <div>
                              <h2 className="font-display text-2xl text-pine-dark">Your Gift Ideas</h2>
                              <p className="text-xs text-stone-500">
                                Only your Secret Santa can see these ideas.
                              </p>
                            </div>
                            <span className="rounded-full bg-pine-soft px-3 py-1 text-xs font-extrabold text-pine">
                              {exchange.ownWishlist?.length || 0} saved
                            </span>
                          </div>

                          {exchange.ownWishlist && exchange.ownWishlist.length > 0 ? (
                            <div className="nice-scroll grid max-h-[340px] gap-3 overflow-y-auto pr-1">
                              <AnimatePresence>
                                {exchange.ownWishlist.map((wish, index) => (
                                  <WishlistCard
                                    key={wish.id}
                                    wish={wish}
                                    index={index}
                                    own
                                    onEdit={editWish}
                                    onDelete={removeWish}
                                  />
                                ))}
                              </AnimatePresence>
                            </div>
                          ) : (
                            <div className="flex min-h-[240px] flex-col items-center justify-center rounded-2xl border border-dashed border-stone-200 bg-snow p-6 text-center">
                              <Gift size={28} className="mb-2 text-gold" />
                              <p className="text-sm font-bold text-stone-700">Your wishlist is empty</p>
                              <p className="mt-1 max-w-xs text-xs text-stone-500">
                                Add a few gift ideas on the left so your Secret Santa knows what would make you smile!
                              </p>
                            </div>
                          )}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              )}

              {/* ================= SHARED LINK: CHOOSE YOUR NAME ================= */}
              {exchange.role === "visitor" && (
                <div className="mx-auto max-w-2xl rounded-3xl border border-stone-200/90 bg-white/90 p-6 shadow-sm backdrop-blur sm:p-7">
                  <div className="text-center">
                    <div className="mx-auto mb-2.5 flex h-12 w-12 items-center justify-center rounded-full bg-holly-soft text-holly">
                      <UserCheck size={22} />
                    </div>
                    <h2 className="font-display text-3xl text-pine-dark">
                      Who are you?
                    </h2>
                    <p className="mt-1 text-sm text-stone-500">
                      Tap your name below to {exchange.event.status === "drawn" ? "reveal your Secret Santa match and update your wishlist." : "add gift ideas to your wishlist."}
                    </p>
                  </div>

                  {/* Name Grid */}
                  <div className="nice-scroll mt-5 grid max-h-[240px] grid-cols-2 gap-2.5 overflow-y-auto pr-1 sm:grid-cols-3">
                    {exchange.participants.map((person) => {
                      const isSelected = selectedCandidate?.id === person.id;
                      return (
                        <motion.button
                          key={person.id}
                          type="button"
                          whileHover={{ y: -2 }}
                          whileTap={{ scale: 0.98 }}
                          onClick={() => setSelectedCandidate(person)}
                          className={`flex items-center justify-between gap-2 rounded-2xl border px-3.5 py-3 text-left text-sm font-bold transition ${
                            isSelected
                              ? "border-holly bg-holly-soft text-holly-dark shadow-sm ring-2 ring-holly/20"
                              : "border-stone-200 bg-snow text-stone-800 hover:border-pine/40 hover:bg-pine-soft/40"
                          }`}
                        >
                          <span className="truncate">{person.name}</span>
                          <ChevronRight size={15} className={isSelected ? "text-holly" : "text-stone-400"} />
                        </motion.button>
                      );
                    })}
                  </div>

                  {/* 1-Click Confirmation Box to avoid accidental peeking */}
                  <AnimatePresence>
                    {selectedCandidate && (
                      <motion.div
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: 6 }}
                        className="mt-4 flex flex-col items-center justify-between gap-3 rounded-2xl border border-gold/40 bg-gold-soft/75 p-4 text-center sm:flex-row sm:text-left"
                      >
                        <div className="text-xs text-stone-700">
                          <strong className="text-sm text-pine-dark">Continue as {selectedCandidate.name}?</strong>
                          <p className="mt-0.5 text-stone-600">
                            Please only open your own name so you don&apos;t spoil someone else&apos;s secret!
                          </p>
                        </div>
                        <div className="flex shrink-0 items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setSelectedCandidate(null)}
                            className="rounded-xl px-3 py-2 text-xs font-bold text-stone-500 hover:bg-white/70"
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void selectSelf(selectedCandidate)}
                            className="shimmer-sweep inline-flex items-center gap-1.5 rounded-xl bg-pine px-4 py-2 text-xs font-extrabold text-white shadow-sm transition hover:bg-pine-dark disabled:opacity-60"
                          >
                            {busy ? <LoaderCircle size={14} className="animate-spin" /> : <Check size={14} />}
                            Yes, I&apos;m {selectedCandidate.name}
                          </button>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              )}
            </motion.section>
          )}
        </AnimatePresence>
      </main>

      {/* ================= DRAW NAMES MODAL ================= */}
      <AnimatePresence>
        {showDraw && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onMouseDown={(e) => {
              if (e.target === e.currentTarget && !drawing) setShowDraw(false);
            }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-stone-900/45 p-4 backdrop-blur-sm"
          >
            <motion.div
              role="dialog"
              aria-modal="true"
              initial={{ opacity: 0, scale: 0.94, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.94, y: 12 }}
              className="w-full max-w-md rounded-3xl border border-stone-200 bg-white p-6 text-center shadow-2xl"
            >
              <div className="flex justify-end">
                <button
                  type="button"
                  disabled={drawing}
                  onClick={() => setShowDraw(false)}
                  aria-label="Close dialog"
                  className="rounded-full p-1.5 text-stone-400 hover:bg-stone-100 hover:text-stone-700"
                >
                  <X size={18} />
                </button>
              </div>

              <div className="mx-auto flex justify-center">
                <FestiveGift size="lg" shaking={drawing} />
              </div>

              <h2 className="mt-2 font-display text-3xl text-pine-dark">
                {drawing ? "Shuffling names..." : "Ready to draw names?"}
              </h2>
              <p className="mt-2 text-sm text-stone-500">
                {drawing
                  ? "Picking a fair, secret match for everyone in the group."
                  : `All ${exchange?.participants.length} guests will get 1 secret recipient. Nobody can draw themselves.`}
              </p>

              {error && <p className="mt-3 text-xs font-bold text-holly">{error}</p>}

              <div className="mt-5 flex flex-col gap-2">
                <button
                  type="button"
                  disabled={drawing}
                  onClick={() => void runDraw()}
                  className="shimmer-sweep flex w-full items-center justify-center gap-2 rounded-2xl bg-holly py-3 text-sm font-extrabold text-white shadow-md shadow-holly/20 transition hover:bg-holly-dark disabled:opacity-60"
                >
                  {drawing ? <LoaderCircle size={17} className="animate-spin" /> : <Sparkles size={17} />}
                  {drawing ? "Drawing..." : "Draw Names Now"}
                </button>
                <button
                  type="button"
                  disabled={drawing}
                  onClick={() => setShowDraw(false)}
                  className="rounded-xl py-2 text-xs font-bold text-stone-400 hover:text-stone-600"
                >
                  Not yet
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Subtle Loading Pill */}
      {busy && !showDraw && (
        <div
          aria-label="Loading"
          className="fixed bottom-4 right-4 z-40 flex h-10 w-10 items-center justify-center rounded-full border border-stone-200 bg-white/95 text-pine shadow-md"
        >
          <LoaderCircle size={18} className="animate-spin" />
        </div>
      )}
    </div>
  );
}
