"use client";

import { FormEvent, ReactNode, useCallback, useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import { AnimatePresence, motion } from "framer-motion";
import {
  AlertTriangle,
  ArrowLeft,
  Calendar,
  Check,
  Copy,
  Download,
  Eye,
  EyeOff,
  Gift,
  KeyRound,
  Link2,
  LoaderCircle,
  Lock,
  LockKeyhole,
  LockOpen,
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

type Person = { id: string; name: string; claimed?: boolean };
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
      const url = new URL(
        trimmed.startsWith("http") ? trimmed : `https://example.com/${trimmed.replace(/^\//, "")}`,
      );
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

  // Landing state
  const [homeTab, setHomeTab] = useState<"create" | "open">("create");
  const [eventName, setEventName] = useState("Christmas Gift Exchange");
  const [partyDate, setPartyDate] = useState("");
  const [draftNames, setDraftNames] = useState<string[]>([]);
  const [newName, setNewName] = useState("");

  // Organizer state & modals
  const [inviteLinks, setInviteLinks] = useState<Invite[]>([]);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [editingPerson, setEditingPerson] = useState<Person | null>(null);
  const [editName, setEditName] = useState("");
  const [showEditEventModal, setShowEditEventModal] = useState(false);
  const [editEventName, setEditEventName] = useState("");
  const [editEventDate, setEditEventDate] = useState("");
  const [showShareModal, setShowShareModal] = useState(false);
  const [showDrawModal, setShowDrawModal] = useState(false);
  const [drawing, setDrawing] = useState(false);

  // Participant & Visitor state & modals
  const [participantTab, setParticipantTab] = useState<"match" | "wishlist">("match");
  const [matchRevealed, setMatchRevealed] = useState(false);
  const [wishForm, setWishForm] = useState<WishForm>(emptyWish);
  const [editingWishId, setEditingWishId] = useState<string | null>(null);
  const [showWishModal, setShowWishModal] = useState(false);
  const [selectedCandidate, setSelectedCandidate] = useState<Person | null>(null);
  const [liveConnected, setLiveConnected] = useState(false);
  const refreshingRef = useRef(false);
  const exchangeRef = useRef<Exchange | null>(null);

  useEffect(() => {
    exchangeRef.current = exchange;
  }, [exchange]);

  const loadExchange = useCallback(async (eventCode: string, participantToken = "", managerToken = "") => {
    setBusy(true);
    setError("");
    try {
      let resolvedParticipantToken = participantToken;
      if (!managerToken && !resolvedParticipantToken) {
        try {
          const savedAccess =
            window.localStorage.getItem(`giftly-access-${eventCode.toUpperCase()}`) ||
            window.localStorage.getItem(`merrymaker-access-${eventCode.toUpperCase()}`);
          if (savedAccess) resolvedParticipantToken = savedAccess;
        } catch {
          // Ignore localStorage failures
        }
      }

      const data: Exchange = await requestJson(
        `/api/events/${encodeURIComponent(eventCode)}`,
        managerToken || resolvedParticipantToken || undefined,
      );

      // If saved local token became invalid (e.g., organizer unlocked the name), clear stale token
      if (!managerToken && resolvedParticipantToken && data.role === "visitor") {
        try {
          window.localStorage.removeItem(`giftly-access-${data.event.code}`);
          window.localStorage.removeItem(`merrymaker-access-${data.event.code}`);
        } catch {
          // Ignore
        }
        resolvedParticipantToken = "";
      }

      setExchange(data);
      setCodeInput(data.event.code);
      setAccessToken(resolvedParticipantToken);
      setOrganizerToken(managerToken);
      setParticipantTab("match");
      setMatchRevealed(false);
      setSelectedCandidate(null);

      if (managerToken) {
        try {
          const savedLinks =
            window.localStorage.getItem(`giftly-invites-${data.event.code}`) ||
            window.localStorage.getItem(`merrymaker-invites-${data.event.code}`);
          if (savedLinks) setInviteLinks(JSON.parse(savedLinks) as Invite[]);
        } catch {
          // Ignore
        }
      }
    } catch (caught) {
      setExchange(null);
      setError(caught instanceof Error ? caught.message : "Could not open this exchange.");
    } finally {
      setBusy(false);
    }
  }, []);

  const syncFromLocation = useCallback(() => {
    const params = new URLSearchParams(window.location.search);
    const eventCode = params.get("event");
    const participantToken = params.get("access") || "";
    const managerToken = params.get("organizer") || "";
    if (eventCode) {
      void loadExchange(eventCode, participantToken, managerToken);
    } else {
      setExchange(null);
      setError("");
      setNotice("");
      setCodeInput("");
      setAccessToken("");
      setOrganizerToken("");
      setSelectedCandidate(null);
      setShowEditEventModal(false);
      setShowShareModal(false);
      setShowWishModal(false);
    }
  }, [loadExchange]);

  useEffect(() => {
    syncFromLocation();
    window.addEventListener("popstate", syncFromLocation);
    return () => window.removeEventListener("popstate", syncFromLocation);
  }, [syncFromLocation]);

  const refreshExchange = useCallback(async () => {
    const active = exchangeRef.current;
    if (!active || refreshingRef.current) return;
    refreshingRef.current = true;
    try {
      const token = organizerToken || accessToken || undefined;
      const data: Exchange = await requestJson(
        `/api/events/${encodeURIComponent(active.event.code)}`,
        token,
      );

      // Handle organizer unlocking this participant while they were viewing
      if (active.role === "participant" && data.role === "visitor") {
        try {
          window.localStorage.removeItem(`giftly-access-${data.event.code}`);
          window.localStorage.removeItem(`merrymaker-access-${data.event.code}`);
        } catch {
          // Ignore
        }
        setAccessToken("");
        window.history.replaceState({}, "", `${window.location.pathname}?event=${encodeURIComponent(data.event.code)}`);
        setNotice("Your name was unlocked by the organizer. Please pick your name again.");
      }

      // Notify & flip participant view automatically when draw happens or resets
      if (data.role === "participant") {
        if (active.event.status === "setup" && data.event.status === "drawn") {
          setParticipantTab("match");
          setMatchRevealed(false);
          setNotice("Names were just drawn! Tap to unwrap your Secret Santa!");
        } else if (active.event.status === "drawn" && data.event.status === "setup") {
          setMatchRevealed(false);
          setShowWishModal(false);
          setParticipantTab("match");
          setNotice("The organizer reset the draw.");
        }
      }

      setExchange(data);

      // Keep open identity-confirm modal synced if someone else claimed that name
      setSelectedCandidate((current) =>
        current ? data.participants.find((p) => p.id === current.id) ?? null : null,
      );
    } catch {
      // Ignore transient background refresh errors
    } finally {
      refreshingRef.current = false;
    }
  }, [accessToken, organizerToken]);

  useEffect(() => {
    const eventCode = exchange?.event.code;
    if (!eventCode) {
      setLiveConnected(false);
      return;
    }

    const source = new EventSource(`/api/events/${encodeURIComponent(eventCode)}/stream`);
    source.addEventListener("ready", () => setLiveConnected(true));
    source.addEventListener("update", () => {
      setLiveConnected(true);
      void refreshExchange();
    });
    source.onerror = () => {
      setLiveConnected(false);
    };

    const onFocusOrVisible = () => {
      if (document.visibilityState === "visible") {
        void refreshExchange();
      }
    };
    window.addEventListener("focus", onFocusOrVisible);
    document.addEventListener("visibilitychange", onFocusOrVisible);

    // Light fallback sync for multi-instance serverless environments
    const interval = window.setInterval(() => {
      if (document.visibilityState === "visible" && !drawing) {
        void refreshExchange();
      }
    }, 4000);

    return () => {
      source.close();
      window.removeEventListener("focus", onFocusOrVisible);
      document.removeEventListener("visibilitychange", onFocusOrVisible);
      window.clearInterval(interval);
    };
  }, [exchange?.event.code, drawing, refreshExchange]);

  const updateQuery = (eventCode: string, values: Record<string, string>, mode: "push" | "replace" = "push") => {
    const cleaned = Object.fromEntries(Object.entries(values).filter(([, v]) => Boolean(v)));
    const params = new URLSearchParams({ event: eventCode, ...cleaned });
    const nextUrl = `${window.location.pathname}?${params.toString()}`;
    if (mode === "replace") {
      window.history.replaceState({}, "", nextUrl);
    } else if (`${window.location.pathname}${window.location.search}` !== nextUrl) {
      window.history.pushState({}, "", nextUrl);
    }
  };

  const resetToHome = () => {
    setExchange(null);
    setError("");
    setNotice("");
    setCodeInput("");
    setAccessToken("");
    setOrganizerToken("");
    setSelectedCandidate(null);
    setShowEditEventModal(false);
    setShowShareModal(false);
    setShowWishModal(false);
    if (window.location.search) {
      window.history.pushState({}, "", window.location.pathname);
    }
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
      window.localStorage.setItem(`giftly-invites-${result.code}`, JSON.stringify(result.participantLinks));
      setDraftNames([]);
      setNewName("");
      updateQuery(result.code, { organizer: result.organizerToken });
      await loadExchange(result.code, "", result.organizerToken);
      setNotice("Exchange created! Share your group link with everyone, or draw names now.");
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
      setError("Enter an event code or paste a link.");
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
          const filtered = current.filter((item) => item.name !== result.participantLink.name);
          const updated = [...filtered, result.participantLink];
          window.localStorage.setItem(`giftly-invites-${exchange.event.code}`, JSON.stringify(updated));
          return updated;
        });
        if (action === "unlock") {
          setNotice(`${result.participantLink.name} has been unlocked and can pick their name again.`);
        }
      } else if (action === "edit" || action === "remove") {
        setInviteLinks((current) => {
          const oldName = exchange.participants.find((person) => person.id === body.id)?.name;
          const updated =
            action === "remove"
              ? current.filter((invite) => invite.name !== body.name && invite.name !== oldName)
              : current.map((invite) => (invite.name === oldName ? { ...invite, name: String(body.name) } : invite));
          window.localStorage.setItem(`giftly-invites-${exchange.event.code}`, JSON.stringify(updated));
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
      try {
        window.localStorage.setItem(`giftly-access-${exchange.event.code}`, result.accessToken);
      } catch {
        // Ignore
      }
      setSelectedCandidate(null);
      updateQuery(exchange.event.code, { access: result.accessToken }, "replace");
      await loadExchange(exchange.event.code, result.accessToken, "");
      setNotice(`Locked to ${person.name}! Save or bookmark this page to keep access.`);
    } catch (caught) {
      setSelectedCandidate(null);
      setError(caught instanceof Error ? caught.message : "Could not claim this name.");
      await loadExchange(exchange.event.code, "", "");
    } finally {
      setBusy(false);
    }
  };

  const runDraw = async () => {
    if (!exchange) return;
    setDrawing(true);
    setError("");
    try {
      await new Promise((resolve) => setTimeout(resolve, 1200));
      await requestJson(`/api/events/${exchange.event.code}/draw`, organizerToken, { method: "POST" });
      await loadExchange(exchange.event.code, accessToken, organizerToken);
      setShowDrawModal(false);
      setNotice("Names are drawn! Guests can open the shared link and pick their name.");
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
    void copyText(text, "all-invites", "All individual links copied!");
  };

  const openAddWishModal = () => {
    setEditingWishId(null);
    setWishForm(emptyWish);
    setShowWishModal(true);
  };

  const openEditWishModal = (wish: Wish) => {
    setEditingWishId(wish.id);
    setWishForm({
      title: wish.title,
      description: wish.description,
      productUrl: wish.productUrl || "",
      price: wish.price?.toString() || "",
      imagePath: "",
      imageUrl: wish.imageUrl || "",
    });
    setShowWishModal(true);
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
      setShowWishModal(false);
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
      setNotice("Gift idea removed.");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not remove this gift idea.");
    } finally {
      setBusy(false);
    }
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
    <div className="relative flex min-h-screen flex-col">
      <Snowfall />

      {/* Compact Top Navigation */}
      <header className="no-print relative z-10 mx-auto flex h-14 w-full max-w-5xl items-center justify-between px-4 sm:h-16 sm:px-6">
        <button
          type="button"
          onClick={resetToHome}
          className="group inline-flex items-center gap-2 rounded-full py-1 pr-2 text-left transition hover:opacity-85"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-holly text-white shadow-sm transition group-hover:scale-105 group-hover:rotate-6 sm:h-9 sm:w-9">
            <Gift size={17} strokeWidth={2.1} />
          </span>
          <span className="font-display text-2xl tracking-wide text-pine-dark">Giftly</span>
        </button>

        <div className="flex items-center gap-2">
          {exchange ? (
            <button
              type="button"
              onClick={resetToHome}
              className="inline-flex items-center gap-1.5 rounded-full border border-stone-200 bg-white/90 px-3 py-1.5 text-xs font-bold text-stone-600 shadow-sm backdrop-blur transition hover:border-pine/40 hover:text-pine"
            >
              <ArrowLeft size={14} /> Home
            </button>
          ) : (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-gold/30 bg-gold-soft/80 px-2.5 py-1 text-[11px] font-bold text-pine-dark sm:text-xs">
              <LockKeyhole size={12} className="text-pine" /> No sign-ups
            </span>
          )}
        </div>
      </header>

      {/* Main Content */}
      <main className="relative z-10 mx-auto flex w-full max-w-5xl flex-1 flex-col justify-center px-4 pb-4 pt-1 sm:px-6 sm:pb-6">
        {/* Global Alert Banner */}
        <AnimatePresence>
          {(notice || error) && (
            <motion.div
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              className={`no-print mb-3 flex items-center justify-between gap-3 rounded-2xl border px-3.5 py-2 text-xs font-bold shadow-sm sm:text-sm ${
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
                <X size={14} />
              </button>
            </motion.div>
          )}
        </AnimatePresence>

        <AnimatePresence mode="wait">
          {/* ================= LANDING VIEW (FITS 1 PHONE OR DESKTOP SCREEN) ================= */}
          {!exchange ? (
            <motion.section
              key="landing"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.22 }}
              className="grid items-center gap-5 lg:grid-cols-12 lg:gap-10"
            >
              {/* Hero: Ultra-compact on mobile so card fits above the fold */}
              <div className="text-center lg:col-span-6 lg:text-left">
                <div className="mb-1.5 inline-flex items-center gap-1.5 rounded-full bg-holly-soft px-3 py-0.5 text-[11px] font-extrabold uppercase tracking-wider text-holly sm:mb-3 sm:py-1 sm:text-xs">
                  <Sparkles size={12} /> Christmas Gift Exchange
                </div>

                <h1 className="font-display text-4xl leading-[1.06] text-pine-dark sm:text-5xl lg:text-6xl">
                  Secret Santa, <span className="text-holly">made simple.</span>
                </h1>

                <p className="mx-auto mt-1.5 max-w-md text-xs leading-relaxed text-stone-600 sm:mt-3 sm:text-sm lg:mx-0">
                  Add your group, draw names, and share one link—everyone claims their name to see their match and wishlist.
                </p>

                {/* Desktop-only decorative gift + steps so mobile stays zero-scroll */}
                <div className="mt-5 hidden items-center gap-6 lg:flex">
                  <FestiveGift size="md" />
                  <ol className="space-y-2 text-left text-sm font-bold text-stone-600">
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

              {/* Action Card */}
              <div className="lg:col-span-6">
                <div className="rounded-3xl border border-stone-200/90 bg-white/95 p-4 shadow-xl shadow-pine/5 backdrop-blur-md sm:p-6">
                  <div className="mb-4 grid grid-cols-2 rounded-2xl bg-cream p-1">
                    {[
                      { id: "create", label: "Start Exchange" },
                      { id: "open", label: "Join / Open Link" },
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
                          className={`relative rounded-xl py-2 text-xs font-extrabold transition sm:py-2.5 sm:text-sm ${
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
                        transition={{ duration: 0.16 }}
                        onSubmit={createExchange}
                        className="space-y-3"
                      >
                        <div className="grid grid-cols-2 gap-2.5">
                          <label className="block text-xs font-bold text-stone-600">
                            Exchange Name
                            <input
                              required
                              maxLength={100}
                              value={eventName}
                              onChange={(e) => setEventName(e.target.value)}
                              className="mt-1 w-full rounded-xl border border-stone-200 bg-snow px-3 py-2 text-xs font-bold text-stone-800 outline-none focus:border-pine sm:text-sm"
                            />
                          </label>
                          <label className="block text-xs font-bold text-stone-600">
                            Party Date <span className="font-normal text-stone-400">(opt.)</span>
                            <input
                              type="date"
                              value={partyDate}
                              onChange={(e) => setPartyDate(e.target.value)}
                              className="mt-1 w-full rounded-xl border border-stone-200 bg-snow px-2.5 py-2 text-xs font-bold text-stone-800 outline-none focus:border-pine sm:text-sm"
                            />
                          </label>
                        </div>

                        <div>
                          <span className="text-xs font-bold text-stone-600">
                            Participants ({draftNames.length} added — min 2)
                          </span>
                          <div className="mt-1 flex gap-2">
                            <input
                              value={newName}
                              onChange={(e) => setNewName(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === "Enter") {
                                  e.preventDefault();
                                  addDraftName();
                                }
                              }}
                              placeholder="Type a name & tap Add..."
                              aria-label="Participant name"
                              className="flex-1 rounded-xl border border-stone-200 bg-snow px-3 py-2 text-xs font-bold text-stone-800 outline-none focus:border-pine sm:text-sm"
                            />
                            <button
                              type="button"
                              onClick={addDraftName}
                              className="inline-flex items-center gap-1 rounded-xl bg-pine-soft px-3 py-2 text-xs font-extrabold text-pine transition hover:bg-pine hover:text-white"
                            >
                              <Plus size={15} /> Add
                            </button>
                          </div>

                          <div className="nice-scroll mt-2 flex max-h-20 min-h-[38px] flex-wrap items-start gap-1.5 overflow-y-auto rounded-xl border border-dashed border-stone-200 bg-snow/70 p-2">
                            {draftNames.length === 0 ? (
                              <span className="m-auto text-[11px] text-stone-400">
                                Names will appear here
                              </span>
                            ) : (
                              <AnimatePresence>
                                {draftNames.map((name, index) => (
                                  <motion.span
                                    key={`${name}-${index}`}
                                    initial={{ opacity: 0, scale: 0.85 }}
                                    animate={{ opacity: 1, scale: 1 }}
                                    exit={{ opacity: 0, scale: 0.8 }}
                                    className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-0.5 text-xs font-bold text-pine-dark shadow-sm ring-1 ring-stone-200"
                                  >
                                    {name}
                                    <button
                                      type="button"
                                      aria-label={`Remove ${name}`}
                                      onClick={() => setDraftNames(draftNames.filter((_, i) => i !== index))}
                                      className="rounded-full p-0.5 text-stone-400 hover:bg-holly-soft hover:text-holly"
                                    >
                                      <X size={11} />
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
                          className="shimmer-sweep flex w-full items-center justify-center gap-2 rounded-2xl bg-pine py-2.5 text-sm font-extrabold text-white shadow-md shadow-pine/20 transition hover:bg-pine-dark active:scale-[0.99] disabled:opacity-60 sm:py-3"
                        >
                          {busy ? <LoaderCircle size={16} className="animate-spin" /> : <Sparkles size={16} />}
                          Create Exchange
                        </button>
                      </motion.form>
                    ) : (
                      <motion.form
                        key="open-form"
                        initial={{ opacity: 0, x: 8 }}
                        animate={{ opacity: 1, x: 0 }}
                        exit={{ opacity: 0, x: -8 }}
                        transition={{ duration: 0.16 }}
                        onSubmit={openFromInput}
                        className="space-y-3.5 py-1"
                      >
                        <div className="rounded-2xl bg-cream/70 p-3 text-xs leading-relaxed text-stone-600">
                          Paste the <strong>event code</strong> (e.g. <code className="rounded bg-white px-1.5 py-0.5 font-bold text-pine">C7A91F2D</code>) or the <strong>shared link</strong> from your host.
                        </div>

                        <label className="block text-xs font-bold text-stone-600">
                          Event Code or Link
                          <input
                            required
                            value={codeInput}
                            onChange={(e) => setCodeInput(e.target.value)}
                            placeholder="e.g. C7A91F2D or https://...?event=..."
                            className="mt-1 w-full rounded-xl border border-stone-200 bg-snow px-3.5 py-2.5 text-sm font-semibold text-stone-800 outline-none focus:border-pine"
                          />
                        </label>

                        <button
                          type="submit"
                          disabled={busy}
                          className="shimmer-sweep flex w-full items-center justify-center gap-2 rounded-2xl bg-holly py-3 text-sm font-extrabold text-white shadow-md shadow-holly/20 transition hover:bg-holly-dark active:scale-[0.99] disabled:opacity-60"
                        >
                          {busy ? <LoaderCircle size={16} className="animate-spin" /> : <KeyRound size={16} />}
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
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="space-y-3"
            >
              {/* Compact Event Header */}
              <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-3xl border border-stone-200/90 bg-white/95 px-4 py-3 shadow-sm backdrop-blur sm:px-5 sm:py-3.5">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <h1 className="truncate font-display text-2xl text-pine-dark sm:text-3xl">
                      {exchange.event.name}
                    </h1>
                    {exchange.role === "organizer" && exchange.event.status === "setup" && (
                      <button
                        type="button"
                        title="Edit event details"
                        onClick={() => {
                          setEditEventName(exchange.event.name);
                          setEditEventDate(exchange.event.partyDate || "");
                          setShowEditEventModal(true);
                        }}
                        className="no-print shrink-0 rounded-lg p-1 text-stone-400 transition hover:bg-pine-soft hover:text-pine"
                      >
                        <Pencil size={14} />
                      </button>
                    )}
                  </div>

                  <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] font-bold text-stone-500">
                    <button
                      type="button"
                      onClick={() => void copyText(exchange.event.code, "code", "Event code copied!")}
                      className="inline-flex items-center gap-1 rounded-full bg-cream px-2 py-0.5 text-stone-700 transition hover:bg-gold-soft"
                    >
                      #{exchange.event.code}
                      {copiedKey === "code" ? <Check size={11} className="text-pine" /> : <Copy size={10} />}
                    </button>

                    {exchange.event.partyDate && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-stone-100 px-2 py-0.5">
                        <Calendar size={11} className="text-holly" />
                        {displayDate(exchange.event.partyDate)}
                        {daysLeft !== null && (
                          <span className="text-holly">· {daysLeft === 0 ? "Today!" : `${daysLeft}d`}</span>
                        )}
                      </span>
                    )}

                    <span className="inline-flex items-center gap-1 rounded-full bg-stone-100 px-2 py-0.5">
                      <Users size={11} className="text-pine" />
                      {exchange.participants.length}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-1.5">
                  <span
                    title={liveConnected ? "Live updates active" : "Syncing updates"}
                    className="no-print inline-flex items-center gap-1.5 rounded-full border border-stone-200 bg-snow px-2.5 py-1 text-[11px] font-bold text-stone-600"
                  >
                    <span
                      className={`h-2 w-2 rounded-full ${
                        liveConnected ? "animate-pulse bg-emerald-500" : "bg-amber-400"
                      }`}
                    />
                    Live
                  </span>
                  <div
                    className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-[11px] font-extrabold sm:text-xs ${
                      exchange.event.status === "drawn"
                        ? "bg-pine-soft text-pine-dark"
                        : "bg-gold-soft text-amber-900"
                    }`}
                  >
                    {exchange.event.status === "drawn" ? <Check size={13} /> : <Sparkles size={13} />}
                    {exchange.event.status === "drawn" ? "Drawn" : "Setup"}
                  </div>
                </div>
              </div>

              {/* ================= ORGANIZER DASHBOARD (SINGLE COMPACT CARD + MODALS) ================= */}
              {exchange.role === "organizer" && (
                <div className="mx-auto max-w-3xl rounded-3xl border border-stone-200/90 bg-white/95 p-4 shadow-sm backdrop-blur sm:p-5">
                  {/* Top Quick Actions Bar (no scrolling to find Share or Draw) */}
                  <div className="no-print mb-3.5 flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        void copyText(
                          eventUrl(exchange.event.code),
                          "shared-link",
                          "Shared group link copied! Send it to everyone.",
                        )
                      }
                      className="shimmer-sweep inline-flex flex-1 items-center justify-center gap-1.5 rounded-2xl bg-pine px-3.5 py-2.5 text-xs font-extrabold text-white shadow-sm transition hover:bg-pine-dark sm:flex-none"
                    >
                      {copiedKey === "shared-link" ? <Check size={15} /> : <Share2 size={15} />}
                      {copiedKey === "shared-link" ? "Copied Group Link!" : "Copy Group Link"}
                    </button>

                    <button
                      type="button"
                      onClick={() => setShowShareModal(true)}
                      className="inline-flex items-center justify-center gap-1.5 rounded-2xl border border-stone-200 bg-snow px-3.5 py-2.5 text-xs font-extrabold text-stone-700 transition hover:border-pine/40 hover:text-pine"
                    >
                      <Link2 size={15} /> Links &amp; Host Key
                    </button>

                    {exchange.event.status === "setup" ? (
                      <button
                        type="button"
                        disabled={exchange.participants.length < 2}
                        onClick={() => setShowDrawModal(true)}
                        className="shimmer-sweep inline-flex flex-1 items-center justify-center gap-1.5 rounded-2xl bg-holly px-4 py-2.5 text-xs font-extrabold text-white shadow-sm transition hover:bg-holly-dark disabled:opacity-50 sm:ml-auto sm:flex-none"
                      >
                        <Sparkles size={15} /> Draw Names
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => void resetDraw()}
                        className="inline-flex items-center justify-center gap-1.5 rounded-2xl border border-holly/25 bg-holly-soft px-3.5 py-2.5 text-xs font-extrabold text-holly transition hover:bg-holly hover:text-white sm:ml-auto"
                      >
                        <RefreshCw size={14} /> Reset Draw
                      </button>
                    )}
                  </div>

                  {/* Inline Add Person */}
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
                        className="flex-1 rounded-xl border border-stone-200 bg-snow px-3 py-2 text-xs font-bold outline-none focus:border-pine sm:text-sm"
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

                  {/* Guest List Header */}
                  <div className="mb-1.5 flex items-center justify-between text-xs font-bold text-stone-400">
                    <span>Guests ({exchange.participants.length})</span>
                    <div className="no-print flex items-center gap-2">
                      <button
                        type="button"
                        onClick={exportNames}
                        className="inline-flex items-center gap-1 hover:text-stone-700"
                      >
                        <Download size={12} /> CSV
                      </button>
                      <button
                        type="button"
                        onClick={() => window.print()}
                        className="inline-flex items-center gap-1 hover:text-stone-700"
                      >
                        <Printer size={12} /> Print
                      </button>
                    </div>
                  </div>

                  {/* Compact Scrollable Guest List */}
                  <div className="nice-scroll max-h-[46vh] divide-y divide-stone-100 overflow-y-auto pr-1">
                    {exchange.participants.map((person, index) => (
                      <div key={person.id} className="flex min-h-[44px] items-center gap-2.5 py-1.5">
                        <span className="w-5 text-xs font-extrabold text-stone-400">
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

                            {person.claimed ? (
                              <span className="inline-flex items-center gap-1 rounded-full bg-pine-soft px-2 py-0.5 text-[10px] font-extrabold text-pine">
                                <Lock size={10} /> Claimed
                              </span>
                            ) : (
                              <span className="rounded-full bg-stone-100 px-2 py-0.5 text-[10px] font-bold text-stone-400">
                                Unclaimed
                              </span>
                            )}

                            <div className="no-print flex items-center gap-0.5">
                              {person.claimed && (
                                <button
                                  type="button"
                                  title={`Unlock ${person.name} so they can re-claim their name`}
                                  onClick={() => {
                                    if (window.confirm(`Unlock ${person.name}? Their old browser session will lose access so they can pick their name again.`)) {
                                      void manage("unlock", { id: person.id });
                                    }
                                  }}
                                  className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-extrabold text-amber-700 transition hover:bg-gold-soft"
                                >
                                  <LockOpen size={13} /> Unlock
                                </button>
                              )}
                              {exchange.event.status === "setup" && (
                                <>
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
                                </>
                              )}
                            </div>
                          </>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* ================= PARTICIPANT DASHBOARD ================= */}
              {exchange.role === "participant" && (
                <div className="space-y-3">
                  {/* Welcome + Tab Switcher (Wishlists only appear after the draw) */}
                  <div className="no-print flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-stone-200/80 bg-white/90 px-4 py-2 shadow-sm backdrop-blur">
                    <div className="flex items-center gap-2">
                      <p className="text-xs font-bold text-stone-700 sm:text-sm">
                        Hi, <span className="font-display text-xl text-holly">{exchange.participant?.name}</span>!
                      </p>
                      <button
                        type="button"
                        onClick={() =>
                          void copyText(
                            guestUrl(accessToken),
                            "my-link",
                            "Personal link copied! Keep it safe in case you switch devices.",
                          )
                        }
                        className="inline-flex items-center gap-1 rounded-full border border-stone-200 bg-snow px-2.5 py-0.5 text-[11px] font-bold text-stone-500 transition hover:border-pine/40 hover:text-pine"
                        title="Save your personal link in case you switch phones"
                      >
                        {copiedKey === "my-link" ? <Check size={11} className="text-pine" /> : <Copy size={11} />}
                        {copiedKey === "my-link" ? "Saved!" : "My Link"}
                      </button>
                    </div>

                    {exchange.event.status === "drawn" ? (
                      <div className="grid grid-cols-2 rounded-xl bg-cream p-1">
                        {[
                          { id: "match", label: "Secret Match" },
                          { id: "wishlist", label: `My Wishlist (${exchange.ownWishlist?.length || 0})` },
                        ].map((tab) => {
                          const active = participantTab === tab.id;
                          return (
                            <button
                              key={tab.id}
                              type="button"
                              onClick={() => setParticipantTab(tab.id as "match" | "wishlist")}
                              className={`relative rounded-lg px-3 py-1.5 text-xs font-extrabold transition ${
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
                                {tab.id === "match" && (
                                  <span className="h-2 w-2 rounded-full bg-holly" />
                                )}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-gold-soft px-3 py-1 text-[11px] font-extrabold text-amber-900">
                        <Users size={12} className="text-pine" />
                        {exchange.participants.filter((p) => p.claimed).length} of {exchange.participants.length} ready
                      </span>
                    )}
                  </div>

                  {exchange.event.status !== "drawn" ? (
                    <div className="space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-gold/40 bg-gold-soft/75 px-4 py-3">
                        <div className="flex items-center gap-2.5">
                          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white text-holly shadow-sm">
                            <Sparkles size={16} />
                          </span>
                          <div className="text-xs text-stone-700">
                            <strong className="text-pine-dark">Names haven&apos;t been drawn yet.</strong>{" "}
                            Add your wishlist now—your Secret Match will appear here as soon as the organizer draws!
                          </div>
                        </div>
                      </div>

                      <div className="rounded-3xl border border-stone-200/90 bg-white/95 p-4 shadow-sm backdrop-blur sm:p-5">
                        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <h2 className="font-display text-2xl text-pine-dark">Your Wishlist</h2>
                            <p className="text-xs text-stone-500">
                              Whoever draws your name later will see these gift ideas.
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={openAddWishModal}
                            className="shimmer-sweep inline-flex items-center gap-1.5 rounded-2xl bg-pine px-4 py-2 text-xs font-extrabold text-white shadow-sm transition hover:bg-pine-dark sm:text-sm"
                          >
                            <Plus size={16} /> Add Gift Idea
                          </button>
                        </div>

                        {exchange.ownWishlist && exchange.ownWishlist.length > 0 ? (
                          <div className="nice-scroll grid max-h-[45vh] gap-2.5 overflow-y-auto pr-1 sm:grid-cols-2">
                            <AnimatePresence>
                              {exchange.ownWishlist.map((wish, index) => (
                                <WishlistCard
                                  key={wish.id}
                                  wish={wish}
                                  index={index}
                                  own
                                  onEdit={openEditWishModal}
                                  onDelete={removeWish}
                                />
                              ))}
                            </AnimatePresence>
                          </div>
                        ) : (
                          <div className="flex min-h-[160px] flex-col items-center justify-center rounded-2xl border border-dashed border-stone-200 bg-snow p-6 text-center">
                            <Gift size={28} className="mb-2 text-gold" />
                            <p className="text-sm font-bold text-stone-700">Your wishlist is empty</p>
                            <p className="mt-1 max-w-xs text-xs text-stone-500">
                              Tap &ldquo;Add Gift Idea&rdquo; above so whoever gets your name knows what you&apos;d love!
                            </p>
                          </div>
                        )}
                      </div>
                    </div>
                  ) : (
                    <AnimatePresence mode="wait">
                      {participantTab === "match" ? (
                        <motion.div
                          key="tab-match"
                          initial={{ opacity: 0, y: 8 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -8 }}
                          transition={{ duration: 0.18 }}
                        >
                          {exchange.assignedRecipient && (
                            <div className="grid gap-3 lg:grid-cols-12">
                              {/* Match Reveal Card */}
                              <div className="flex flex-col items-center justify-center rounded-3xl border border-stone-200/90 bg-gradient-to-b from-white to-cream/70 p-4 text-center shadow-sm sm:p-5 lg:col-span-4">
                                <FestiveGift size="sm" opened={matchRevealed} />

                                <span className="mt-1 text-[11px] font-extrabold uppercase tracking-wider text-pine">
                                  Your Secret Match
                                </span>

                                <AnimatePresence mode="wait">
                                  {matchRevealed ? (
                                    <motion.div
                                      key="revealed"
                                      initial={{ opacity: 0, scale: 0.85, y: 6 }}
                                      animate={{ opacity: 1, scale: 1, y: 0 }}
                                      exit={{ opacity: 0, scale: 0.9 }}
                                      transition={{ type: "spring", stiffness: 260, damping: 18 }}
                                      className="mt-1"
                                    >
                                      <h2 className="font-display text-3xl text-holly sm:text-4xl">
                                        {exchange.assignedRecipient.name}
                                      </h2>
                                      <div className="no-print mt-3 flex items-center justify-center gap-2">
                                        <button
                                          type="button"
                                          onClick={() => setMatchRevealed(false)}
                                          className="inline-flex items-center gap-1 rounded-xl bg-stone-100 px-3 py-1.5 text-xs font-bold text-stone-600 transition hover:bg-stone-200"
                                        >
                                          <EyeOff size={13} /> Hide
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => window.print()}
                                          className="inline-flex items-center gap-1 rounded-xl bg-pine-soft px-3 py-1.5 text-xs font-bold text-pine transition hover:bg-pine hover:text-white"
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
                                      className="mt-2"
                                    >
                                      <button
                                        type="button"
                                        onClick={() => setMatchRevealed(true)}
                                        className="shimmer-sweep inline-flex items-center gap-2 rounded-2xl bg-holly px-4 py-2.5 text-xs font-extrabold text-white shadow-md shadow-holly/20 transition hover:bg-holly-dark sm:text-sm"
                                      >
                                        <Eye size={15} /> Tap to Unwrap
                                      </button>
                                    </motion.div>
                                  )}
                                </AnimatePresence>
                              </div>

                              {/* Recipient Wishlist */}
                              <div className="rounded-3xl border border-stone-200/90 bg-white/95 p-4 shadow-sm backdrop-blur sm:p-5 lg:col-span-8">
                                <div className="mb-2.5 flex items-center justify-between">
                                  <h2 className="font-display text-2xl text-pine-dark">
                                    {matchRevealed
                                      ? `${exchange.assignedRecipient.name}'s Wishlist`
                                      : "Their Wishlist"}
                                  </h2>
                                  <span className="rounded-full bg-cream px-2.5 py-0.5 text-xs font-bold text-stone-600">
                                    {exchange.recipientWishlist?.length || 0} items
                                  </span>
                                </div>

                                {exchange.recipientWishlist && exchange.recipientWishlist.length > 0 ? (
                                  <div className="nice-scroll grid max-h-[38vh] gap-2.5 overflow-y-auto pr-1 sm:grid-cols-2 lg:max-h-[360px]">
                                    {exchange.recipientWishlist.map((wish, index) => (
                                      <WishlistCard key={wish.id} wish={wish} index={index} />
                                    ))}
                                  </div>
                                ) : (
                                  <div className="flex min-h-[140px] flex-col items-center justify-center rounded-2xl border border-dashed border-stone-200 bg-snow p-5 text-center">
                                    <Gift size={24} className="mb-1.5 text-gold" />
                                    <p className="text-xs font-bold text-stone-700 sm:text-sm">No gift ideas added yet</p>
                                    <p className="mt-0.5 text-[11px] text-stone-500">
                                      Check back later—your match can add ideas anytime!
                                    </p>
                                  </div>
                                )}
                              </div>
                            </div>
                          )}
                        </motion.div>
                      ) : (
                        /* Tab 2: My Wishlist (Compact list + Modal for Add/Edit so zero scrolling on mobile!) */
                        <motion.div
                          key="tab-wishlist"
                          initial={{ opacity: 0, y: 8 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -8 }}
                          transition={{ duration: 0.18 }}
                          className="rounded-3xl border border-stone-200/90 bg-white/95 p-4 shadow-sm backdrop-blur sm:p-5"
                        >
                          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                            <div>
                              <h2 className="font-display text-2xl text-pine-dark">Your Gift Ideas</h2>
                              <p className="text-xs text-stone-500">
                                Only your Secret Santa can see these ideas.
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={openAddWishModal}
                              className="shimmer-sweep inline-flex items-center gap-1.5 rounded-2xl bg-pine px-4 py-2 text-xs font-extrabold text-white shadow-sm transition hover:bg-pine-dark sm:text-sm"
                            >
                              <Plus size={16} /> Add Gift Idea
                            </button>
                          </div>

                          {exchange.ownWishlist && exchange.ownWishlist.length > 0 ? (
                            <div className="nice-scroll grid max-h-[52vh] gap-2.5 overflow-y-auto pr-1 sm:grid-cols-2">
                              <AnimatePresence>
                                {exchange.ownWishlist.map((wish, index) => (
                                  <WishlistCard
                                    key={wish.id}
                                    wish={wish}
                                    index={index}
                                    own
                                    onEdit={openEditWishModal}
                                    onDelete={removeWish}
                                  />
                                ))}
                              </AnimatePresence>
                            </div>
                          ) : (
                            <div className="flex min-h-[190px] flex-col items-center justify-center rounded-2xl border border-dashed border-stone-200 bg-snow p-6 text-center">
                              <Gift size={28} className="mb-2 text-gold" />
                              <p className="text-sm font-bold text-stone-700">Your wishlist is empty</p>
                              <p className="mt-1 max-w-xs text-xs text-stone-500">
                                Tap &ldquo;Add Gift Idea&rdquo; above so your Secret Santa knows what you&apos;d love!
                              </p>
                            </div>
                          )}
                        </motion.div>
                      )}
                    </AnimatePresence>
                  )}
                </div>
              )}

              {/* ================= SHARED LINK: PICK YOUR NAME ================= */}
              {exchange.role === "visitor" && (
                <div className="mx-auto max-w-2xl rounded-3xl border border-stone-200/90 bg-white/95 p-4 shadow-sm backdrop-blur sm:p-6">
                  <div className="text-center">
                    <div className="mx-auto mb-2 flex h-11 w-11 items-center justify-center rounded-full bg-holly-soft text-holly">
                      <UserCheck size={20} />
                    </div>
                    <h2 className="font-display text-3xl text-pine-dark">Who are you?</h2>
                    <p className="mt-1 text-xs text-stone-500 sm:text-sm">
                      Tap your name to lock it to you. Once claimed, nobody else can open your name.
                    </p>
                  </div>

                  <div className="nice-scroll mt-4 grid max-h-[48vh] grid-cols-2 gap-2 overflow-y-auto pr-1 sm:grid-cols-3">
                    {exchange.participants.map((person) => {
                      const claimed = Boolean(person.claimed);
                      return (
                        <motion.button
                          key={person.id}
                          type="button"
                          whileHover={claimed ? undefined : { y: -2 }}
                          whileTap={{ scale: 0.98 }}
                          onClick={() => setSelectedCandidate(person)}
                          className={`flex items-center justify-between gap-2 rounded-2xl border px-3 py-2.5 text-left text-xs font-bold transition sm:px-3.5 sm:py-3 sm:text-sm ${
                            claimed
                              ? "border-stone-200/70 bg-stone-100/80 text-stone-400"
                              : "border-stone-200 bg-snow text-stone-800 hover:border-holly/50 hover:bg-holly-soft/40"
                          }`}
                        >
                          <span className="truncate">{person.name}</span>
                          {claimed ? (
                            <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-white px-2 py-0.5 text-[10px] font-extrabold text-stone-400">
                              <Lock size={10} /> Taken
                            </span>
                          ) : (
                            <span className="shrink-0 rounded-full bg-pine-soft px-2 py-0.5 text-[10px] font-extrabold text-pine">
                              Pick
                            </span>
                          )}
                        </motion.button>
                      );
                    })}
                  </div>
                </div>
              )}
            </motion.section>
          )}
        </AnimatePresence>
      </main>

      {/* ================= MODAL 1: CONFIRM IDENTITY OR CLAIMED WARNING ================= */}
      <AnimatePresence>
        {selectedCandidate && (
          <Modal onClose={() => !busy && setSelectedCandidate(null)}>
            <div className="flex items-start justify-between gap-2">
              <div
                className={`flex h-11 w-11 items-center justify-center rounded-2xl ${
                  selectedCandidate.claimed ? "bg-holly-soft text-holly" : "bg-gold-soft text-amber-800"
                }`}
              >
                {selectedCandidate.claimed ? <Lock size={20} /> : <AlertTriangle size={20} />}
              </div>
              <button
                type="button"
                disabled={busy}
                onClick={() => setSelectedCandidate(null)}
                aria-label="Close"
                className="rounded-full p-1.5 text-stone-400 hover:bg-stone-100 hover:text-stone-700"
              >
                <X size={18} />
              </button>
            </div>

            {selectedCandidate.claimed ? (
              <>
                <h2 className="mt-3 font-display text-2xl text-holly-dark sm:text-3xl">
                  {selectedCandidate.name} is already claimed
                </h2>
                <p className="mt-2 text-xs leading-relaxed text-stone-600 sm:text-sm">
                  Someone already locked this name so others can&apos;t peek at their Secret Santa match or wishlist.
                </p>
                <div className="mt-3 rounded-2xl bg-cream p-3 text-xs text-stone-700">
                  <strong>Is this actually you?</strong> Open the exchange from the browser/phone you originally used, or ask your organizer to tap <strong>Unlock</strong> next to your name.
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedCandidate(null)}
                  className="mt-4 w-full rounded-2xl bg-stone-800 py-2.5 text-xs font-extrabold text-white transition hover:bg-stone-900 sm:text-sm"
                >
                  Okay, go back
                </button>
              </>
            ) : (
              <>
                <h2 className="mt-3 font-display text-2xl text-pine-dark sm:text-3xl">
                  Are you {selectedCandidate.name}?
                </h2>
                <div className="mt-2.5 rounded-2xl border border-gold/40 bg-gold-soft/75 p-3 text-xs leading-relaxed text-stone-700">
                  <strong className="text-amber-900">Warning:</strong> Once you confirm,{" "}
                  <strong>{selectedCandidate.name}</strong> will be locked to this browser so nobody else can pick it or see your Secret Santa!
                </div>
                <div className="mt-4 flex gap-2">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => setSelectedCandidate(null)}
                    className="flex-1 rounded-2xl border border-stone-200 py-2.5 text-xs font-extrabold text-stone-600 hover:bg-stone-50 sm:text-sm"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void selectSelf(selectedCandidate)}
                    className="shimmer-sweep flex flex-[1.4] items-center justify-center gap-1.5 rounded-2xl bg-pine py-2.5 text-xs font-extrabold text-white shadow-md shadow-pine/20 hover:bg-pine-dark disabled:opacity-60 sm:text-sm"
                  >
                    {busy ? <LoaderCircle size={15} className="animate-spin" /> : <Check size={15} />}
                    Yes, I&apos;m {selectedCandidate.name}
                  </button>
                </div>
              </>
            )}
          </Modal>
        )}
      </AnimatePresence>

      {/* ================= MODAL 2: ADD / EDIT WISHLIST ITEM ================= */}
      <AnimatePresence>
        {showWishModal && (
          <Modal onClose={() => !busy && setShowWishModal(false)}>
            <div className="mb-3 flex items-center justify-between">
              <h2 className="font-display text-2xl text-pine-dark sm:text-3xl">
                {editingWishId ? "Edit Gift Idea" : "Add Gift Idea"}
              </h2>
              <button
                type="button"
                disabled={busy}
                onClick={() => setShowWishModal(false)}
                aria-label="Close"
                className="rounded-full p-1.5 text-stone-400 hover:bg-stone-100 hover:text-stone-700"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={saveWish} className="space-y-3">
              <label className="block text-xs font-bold text-stone-600">
                Gift Title *
                <input
                  autoFocus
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
          </Modal>
        )}
      </AnimatePresence>

      {/* ================= MODAL 3: ORGANIZER SHARE & HOST LINKS ================= */}
      <AnimatePresence>
        {showShareModal && exchange && (
          <Modal onClose={() => setShowShareModal(false)}>
            <div className="mb-3 flex items-center justify-between">
              <h2 className="font-display text-2xl text-pine-dark sm:text-3xl">Share &amp; Links</h2>
              <button
                type="button"
                onClick={() => setShowShareModal(false)}
                aria-label="Close"
                className="rounded-full p-1.5 text-stone-400 hover:bg-stone-100 hover:text-stone-700"
              >
                <X size={18} />
              </button>
            </div>

            <div className="space-y-4">
              <div className="rounded-2xl border border-pine/20 bg-pine-soft/45 p-3.5">
                <p className="text-xs font-extrabold text-pine-dark">One Shared Group Link</p>
                <p className="mt-0.5 text-[11px] text-stone-600">
                  Send this to everyone. Each person picks &amp; locks their own name.
                </p>
                <div className="mt-2.5 flex items-center gap-2">
                  <div className="flex-1 truncate rounded-xl border border-stone-200 bg-white px-3 py-2 text-xs font-bold text-stone-700">
                    {typeof window !== "undefined" ? eventUrl(exchange.event.code) : `?event=${exchange.event.code}`}
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      void copyText(eventUrl(exchange.event.code), "modal-shared", "Shared group link copied!")
                    }
                    className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-pine px-3 py-2 text-xs font-extrabold text-white hover:bg-pine-dark"
                  >
                    {copiedKey === "modal-shared" ? <Check size={14} /> : <Copy size={14} />}
                    {copiedKey === "modal-shared" ? "Copied" : "Copy"}
                  </button>
                </div>
              </div>

              {inviteLinks.length > 0 && (
                <div>
                  <div className="mb-1.5 flex items-center justify-between">
                    <span className="text-xs font-extrabold text-stone-600">
                      Or send individual links ({inviteLinks.length})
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
                  <div className="nice-scroll max-h-40 divide-y divide-stone-100 overflow-y-auto rounded-2xl border border-stone-200 bg-snow px-3">
                    {inviteLinks.map((invite, index) => {
                      const key = `invite-${index}`;
                      const isCopied = copiedKey === key;
                      return (
                        <div key={`${invite.token}-${index}`} className="flex items-center justify-between gap-2 py-2">
                          <span className="truncate text-xs font-bold text-stone-800">{invite.name}</span>
                          <button
                            type="button"
                            onClick={() =>
                              void copyText(guestUrl(invite.token), key, `Link for ${invite.name} copied!`)
                            }
                            className={`inline-flex shrink-0 items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-extrabold transition ${
                              isCopied ? "bg-pine text-white" : "bg-white text-pine-dark shadow-sm hover:bg-pine-soft"
                            }`}
                          >
                            {isCopied ? <Check size={11} /> : <Link2 size={11} />}
                            {isCopied ? "Copied" : "Copy"}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="flex items-center justify-between gap-3 rounded-2xl border border-gold/40 bg-gold-soft/65 p-3">
                <div className="text-[11px] font-bold text-stone-700">
                  <span className="text-amber-900">Your Host Link:</span> Keep private—bookmark it to manage or unlock guests.
                </div>
                <button
                  type="button"
                  onClick={() =>
                    void copyText(
                      `${eventUrl(exchange.event.code)}&organizer=${encodeURIComponent(organizerToken)}`,
                      "host-link",
                      "Host link copied! Keep it private.",
                    )
                  }
                  className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-white px-3 py-1.5 text-xs font-extrabold text-pine-dark shadow-sm hover:bg-pine hover:text-white"
                >
                  {copiedKey === "host-link" ? <Check size={13} /> : <Copy size={13} />}
                  {copiedKey === "host-link" ? "Copied" : "Copy"}
                </button>
              </div>
            </div>
          </Modal>
        )}
      </AnimatePresence>

      {/* ================= MODAL 4: EDIT EVENT DETAILS ================= */}
      <AnimatePresence>
        {showEditEventModal && (
          <Modal onClose={() => setShowEditEventModal(false)}>
            <div className="mb-3 flex items-center justify-between">
              <h2 className="font-display text-2xl text-pine-dark">Edit Exchange</h2>
              <button
                type="button"
                onClick={() => setShowEditEventModal(false)}
                aria-label="Close"
                className="rounded-full p-1.5 text-stone-400 hover:bg-stone-100 hover:text-stone-700"
              >
                <X size={18} />
              </button>
            </div>

            <form
              className="space-y-3"
              onSubmit={(e) => {
                e.preventDefault();
                void manage("event", { name: editEventName, partyDate: editEventDate || null });
                setShowEditEventModal(false);
              }}
            >
              <label className="block text-xs font-bold text-stone-600">
                Exchange Name
                <input
                  autoFocus
                  required
                  maxLength={100}
                  value={editEventName}
                  onChange={(e) => setEditEventName(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-stone-200 bg-snow px-3 py-2 text-sm font-bold outline-none focus:border-pine"
                />
              </label>
              <label className="block text-xs font-bold text-stone-600">
                Party Date
                <input
                  type="date"
                  value={editEventDate}
                  onChange={(e) => setEditEventDate(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-stone-200 bg-snow px-3 py-2 text-sm font-bold outline-none focus:border-pine"
                />
              </label>
              <button
                type="submit"
                disabled={busy}
                className="w-full rounded-2xl bg-pine py-2.5 text-sm font-extrabold text-white hover:bg-pine-dark"
              >
                Save Changes
              </button>
            </form>
          </Modal>
        )}
      </AnimatePresence>

      {/* ================= MODAL 5: DRAW NAMES ================= */}
      <AnimatePresence>
        {showDrawModal && (
          <Modal onClose={() => !drawing && setShowDrawModal(false)}>
            <div className="text-center">
              <div className="flex justify-end">
                <button
                  type="button"
                  disabled={drawing}
                  onClick={() => setShowDrawModal(false)}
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
              <p className="mt-2 text-xs text-stone-500 sm:text-sm">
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
                  onClick={() => setShowDrawModal(false)}
                  className="rounded-xl py-2 text-xs font-bold text-stone-400 hover:text-stone-600"
                >
                  Not yet
                </button>
              </div>
            </div>
          </Modal>
        )}
      </AnimatePresence>

      {/* Subtle Loading Pill */}
      {busy && !showDrawModal && !showWishModal && !selectedCandidate && (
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

function Modal({ children, onClose }: { children: ReactNode; onClose: () => void }) {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 flex items-end justify-center bg-stone-900/45 p-3 backdrop-blur-sm sm:items-center sm:p-4"
    >
      <motion.div
        role="dialog"
        aria-modal="true"
        initial={{ opacity: 0, scale: 0.96, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.96, y: 16 }}
        transition={{ type: "spring", stiffness: 320, damping: 26 }}
        className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-3xl border border-stone-200 bg-white p-5 shadow-2xl sm:p-6"
      >
        {children}
      </motion.div>
    </motion.div>
  );
}
