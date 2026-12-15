"use client";

import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import Image from "next/image";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowDown, ArrowLeft, ArrowUpRight, Check, ChevronRight, Copy, Gift,
  Link2, LoaderCircle, LockKeyhole, Pencil, Plus, Printer, RefreshCw,
  Sparkles, Trash2, Upload, Users, X,
} from "lucide-react";

type Person = { id: string; name: string };
type Wish = {
  id: string; title: string; description: string; productUrl: string | null;
  price: number | null; imageUrl: string | null;
};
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
type WishForm = { title: string; description: string; productUrl: string; price: string; imagePath: string; imageUrl: string };
const emptyWish: WishForm = { title: "", description: "", productUrl: "", price: "", imagePath: "", imageUrl: "" };

function displayDate(value: string) {
  return new Date(value).toLocaleDateString(undefined, { month: "long", day: "numeric", year: "numeric" });
}

function daysUntil(value: string) {
  const delta = new Date(value).getTime() - Date.now();
  return Math.max(0, Math.ceil(delta / 86400000));
}

function eventUrl(code: string) {
  return `${window.location.origin}${window.location.pathname}?event=${encodeURIComponent(code)}`;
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
  const [code, setCode] = useState("");
  const [accessToken, setAccessToken] = useState("");
  const [organizerToken, setOrganizerToken] = useState("");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [showCreate, setShowCreate] = useState(false);
  const [eventName, setEventName] = useState("The Christmas Exchange");
  const [partyDate, setPartyDate] = useState("");
  const [draftNames, setDraftNames] = useState<string[]>([]);
  const [newName, setNewName] = useState("");
  const [inviteLinks, setInviteLinks] = useState<Invite[]>([]);
  const [editingPerson, setEditingPerson] = useState<Person | null>(null);
  const [editName, setEditName] = useState("");
  const [showDraw, setShowDraw] = useState(false);
  const [drawing, setDrawing] = useState(false);
  const [wishForm, setWishForm] = useState<WishForm>(emptyWish);
  const [editingWishId, setEditingWishId] = useState<string | null>(null);

  const loadExchange = useCallback(async (eventCode: string, participantToken = "", managerToken = "") => {
    setBusy(true);
    setError("");
    try {
      const data: Exchange = await requestJson(`/api/events/${encodeURIComponent(eventCode)}`, managerToken || participantToken || undefined);
      setExchange(data);
      setCode(data.event.code);
      setAccessToken(participantToken);
      setOrganizerToken(managerToken);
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
      if (managerToken) {
        try {
          const savedLinks = window.localStorage.getItem(`merrymaker-invites-${eventCode}`);
          if (savedLinks) setInviteLinks(JSON.parse(savedLinks) as Invite[]);
        } catch {
          setError("Saved private invitations could not be read from this browser.");
        }
      }
      void loadExchange(eventCode, participantToken, managerToken);
    }
  }, [loadExchange]);

  const updateQuery = (eventCode: string, values: Record<string, string>) => {
    const params = new URLSearchParams({ event: eventCode, ...values });
    window.history.replaceState({}, "", `${window.location.pathname}?${params.toString()}`);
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
    if (draftNames.length < 2) {
      setError("Add at least two participants to start an exchange.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const result = await requestJson("/api/events", undefined, {
        method: "POST",
        body: JSON.stringify({ name: eventName, partyDate: partyDate || null, participants: draftNames }),
      });
      setInviteLinks(result.participantLinks);
      window.localStorage.setItem(`merrymaker-invites-${result.code}`, JSON.stringify(result.participantLinks));
      setOrganizerToken(result.organizerToken);
      updateQuery(result.code, { organizer: result.organizerToken });
      await loadExchange(result.code, "", result.organizerToken);
      setShowCreate(false);
      setNotice("Your exchange is ready. Save the private participant links below to share them.");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not create the exchange.");
    } finally {
      setBusy(false);
    }
  };

  const manage = async (action: string, body: Record<string, unknown>) => {
    if (!exchange) return;
    setError("");
    setBusy(true);
    try {
      const result = await requestJson(`/api/events/${exchange.event.code}`, organizerToken, {
        method: "PATCH", body: JSON.stringify({ action, ...body }),
      });
      if (result.participantLink) {
        setInviteLinks((current) => {
          const updated = [...current, result.participantLink];
          window.localStorage.setItem(`merrymaker-invites-${exchange.event.code}`, JSON.stringify(updated));
          return updated;
        });
      } else if (action === "edit" || action === "remove") {
        setInviteLinks((current) => {
          const updated = action === "remove"
            ? current.filter((invite) => invite.name !== body.name && invite.name !== exchange.participants.find((person) => person.id === body.id)?.name)
            : current.map((invite) => invite.name === exchange.participants.find((person) => person.id === body.id)?.name ? { ...invite, name: String(body.name) } : invite);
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

  const runDraw = async () => {
    if (!exchange) return;
    setDrawing(true);
    setError("");
    try {
      await new Promise((resolve) => setTimeout(resolve, 1250));
      await requestJson(`/api/events/${exchange.event.code}/draw`, organizerToken, { method: "POST" });
      await loadExchange(exchange.event.code, accessToken, organizerToken);
      setShowDraw(false);
      setNotice("The names are drawn. Each participant can open their own private link to see their match.");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "The draw could not be completed.");
    } finally {
      setDrawing(false);
    }
  };

  const resetDraw = async () => {
    if (!exchange || !window.confirm("Reset this draw? All assignments will be cleared and the draw can be run again.")) return;
    setBusy(true);
    setError("");
    try {
      await requestJson(`/api/events/${exchange.event.code}/reset`, organizerToken, { method: "POST" });
      await loadExchange(exchange.event.code, accessToken, organizerToken);
      setNotice("The draw has been reset. No assignment has been changed until you draw again.");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not reset the draw.");
    } finally {
      setBusy(false);
    }
  };

  const copyText = async (value: string, success = "Copied to clipboard.") => {
    try {
      await navigator.clipboard.writeText(value);
      setNotice(success);
    } catch {
      setError("Clipboard access was blocked. Select and copy the link instead.");
    }
  };

  const guestUrl = (token: string) => `${eventUrl(exchange!.event.code)}&access=${encodeURIComponent(token)}`;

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
        `/api/events/${exchange.event.code}/wishlist`, accessToken,
        { method: editingWishId ? "PATCH" : "POST", body: JSON.stringify(body) },
      );
      setExchange((current) => current ? { ...current, ownWishlist: data.items } : current);
      setWishForm(emptyWish);
      setEditingWishId(null);
      setNotice("Wishlist saved.");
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
      const result = await requestJson(`/api/events/${exchange.event.code}/images`, accessToken, { method: "POST", body: form });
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
        `/api/events/${exchange.event.code}/wishlist`, accessToken,
        { method: "DELETE", body: JSON.stringify({ id: wishId }) },
      );
      setExchange((current) => current ? { ...current, ownWishlist: data.items } : current);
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
      title: wish.title, description: wish.description, productUrl: wish.productUrl || "",
      price: wish.price?.toString() || "", imagePath: "", imageUrl: wish.imageUrl || "",
    });
    document.getElementById("wishlist-form")?.scrollIntoView({ behavior: "smooth", block: "center" });
  };

  const exportNames = () => {
    if (!exchange) return;
    const csv = ["Participant", ...exchange.participants.map((person) => `"${person.name.replace(/"/g, '""')}"`)].join("\n");
    const anchor = document.createElement("a");
    anchor.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    anchor.download = `${exchange.event.code}-participants.csv`;
    anchor.click();
    URL.revokeObjectURL(anchor.href);
  };

  const openPublicEvent = async (event: FormEvent) => {
    event.preventDefault();
    const cleaned = code.trim().toUpperCase();
    if (!cleaned) return;
    updateQuery(cleaned, {});
    await loadExchange(cleaned);
  };

  const daysLeft = useMemo(() => exchange?.event.partyDate ? daysUntil(exchange.event.partyDate) : null, [exchange?.event.partyDate]);

  return (
    <main>
      <header className="topbar">
        <button className="brand" onClick={() => { setExchange(null); setError(""); setNotice(""); window.history.replaceState({}, "", window.location.pathname); }}>
          <span className="brand-mark"><Gift size={19} strokeWidth={1.7} /></span>
          <span>MERRYMAKER</span>
        </button>
        <a className="top-link" href="#how-it-works">A little more thoughtful <ArrowDown size={14} /></a>
      </header>

      <AnimatePresence mode="wait">
        {!exchange ? (
          <motion.div key="home" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <section className="hero">
              <div className="hero-copy">
                <p className="eyebrow"><span className="eyebrow-line" /> A CHRISTMAS TRADITION, MADE PERSONAL</p>
                <h1>Give a little<br /><em>more magic.</em></h1>
                <p className="hero-description">Bring your favorite people together for a gift exchange full of good surprises, thoughtful wishlists, and just the right amount of mystery.</p>
                <div className="hero-actions">
                  <button className="button button-green" onClick={() => { setShowCreate(true); setError(""); }}>
                    Plan your exchange <ChevronRight size={17} />
                  </button>
                  <a className="text-link" href="#how-it-works">See how it works <ArrowDown size={14} /></a>
                </div>
                <div className="hero-footnote"><LockKeyhole size={14} /> No accounts. Private recipient links. Made for your people.</div>
              </div>
              <div className="hero-art" aria-label="Illustration of a wrapped Christmas gift">
                <div className="art-sprig sprig-one" aria-hidden="true" /><div className="art-sprig sprig-two" aria-hidden="true" />
                <div className="art-note"><span>THE JOY OF GIVING</span><strong>starts here</strong></div>
                <div className="gift-scene">
                  <div className="gift-shadow" />
                  <div className="gift-lid"><span /></div>
                  <div className="gift-box"><span className="gift-ribbon" /><span className="gift-bow bow-left" /><span className="gift-bow bow-right" /></div>
                  <div className="gift-tag">a little<br />something</div>
                </div>
                <span className="art-caption">a better kind of secret</span>
              </div>
            </section>

            <section className="intro-strip" id="how-it-works">
              <div><span className="section-index">01</span><div><h2>Gather your people</h2><p>Make an exchange, add your names, and set the party date.</p></div></div>
              <div><span className="section-index">02</span><div><h2>Let the magic happen</h2><p>One fair draw gives everyone a secret recipient.</p></div></div>
              <div><span className="section-index">03</span><div><h2>Make it personal</h2><p>Share wishlists privately, so every gift feels just right.</p></div></div>
            </section>

            <section className="find-event">
              <div><p className="eyebrow">ALREADY INVITED?</p><h2>Your exchange is waiting.</h2><p>Open your personal invitation link, or enter the event code to see the gathering details.</p></div>
              <form className="find-form" onSubmit={openPublicEvent}>
                <label htmlFor="event-code">Event code</label>
                <div className="input-with-button"><input id="event-code" placeholder="e.g. C7A91F2D" value={code} onChange={(e) => setCode(e.target.value)} />
                  <button className="button button-red" type="submit" disabled={busy}>Open exchange <ChevronRight size={16} /></button></div>
              </form>
            </section>
          </motion.div>
        ) : (
          <motion.div key="event" className="event-page" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
            <button className="back-link" onClick={() => { setExchange(null); setError(""); setNotice(""); window.history.replaceState({}, "", window.location.pathname); }}>
              <ArrowLeft size={15} /> All exchanges
            </button>
            <section className="event-heading">
              <div>
                <p className="eyebrow"><span className="eyebrow-line" /> CHRISTMAS GIFT EXCHANGE <span className="event-code">#{exchange.event.code}</span></p>
                <h1>{exchange.event.name}</h1>
                {exchange.event.partyDate && <p className="event-date">{displayDate(exchange.event.partyDate)}{daysLeft !== null && <span className="date-count"> · {daysLeft === 0 ? "The day is here" : `${daysLeft} days to go`}</span>}</p>}
              </div>
              <div className={`status-mark ${exchange.event.status === "drawn" ? "is-drawn" : ""}`}>
                <span className="status-icon">{exchange.event.status === "drawn" ? <Check size={17} /> : <Sparkles size={16} />}</span>
                <span>{exchange.event.status === "drawn" ? "Names are drawn" : "Getting ready"}</span>
              </div>
            </section>

            <AnimatePresence>
              {(notice || error) && <motion.div className={`notice ${error ? "notice-error" : ""}`} initial={{ opacity: 0, y: -7 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
                <span>{error || notice}</span><button aria-label="Dismiss message" onClick={() => { setError(""); setNotice(""); }}><X size={15} /></button>
              </motion.div>}
            </AnimatePresence>

            {exchange.role === "organizer" ? (
              <section className="organizer-layout">
                <div className="organizer-main">
                  <div className="section-title-row"><div><p className="eyebrow">YOUR LITTLE GATHERING</p><h2>The guest list</h2></div>
                    <span className="guest-count">{exchange.participants.length} people</span></div>
                  <div className="participant-list">
                    {exchange.participants.map((person, index) => <div className="participant-row" key={person.id}>
                      <span className="participant-number">{String(index + 1).padStart(2, "0")}</span>
                      {editingPerson?.id === person.id ? <form className="inline-edit" onSubmit={(e) => { e.preventDefault(); void manage("edit", { id: person.id, name: editName }); setEditingPerson(null); }}>
                        <input autoFocus value={editName} onChange={(e) => setEditName(e.target.value)} aria-label="Edit participant name" />
                        <button className="icon-button" aria-label="Save name"><Check size={17} /></button>
                        <button className="icon-button" type="button" aria-label="Cancel edit" onClick={() => setEditingPerson(null)}><X size={17} /></button>
                      </form> : <><span className="participant-name">{person.name}</span>
                        {exchange.event.status === "setup" && <div className="row-actions">
                          <button className="icon-button" title="Edit name" onClick={() => { setEditingPerson(person); setEditName(person.name); }}><Pencil size={15} /></button>
                          <button className="icon-button danger-icon" title="Remove participant" onClick={() => { if (window.confirm(`Remove ${person.name} from the exchange?`)) void manage("remove", { id: person.id }); }}><Trash2 size={15} /></button>
                        </div>}
                      </>}
                    </div>)}
                  </div>
                  {exchange.event.status === "setup" && <form className="add-person" onSubmit={(e) => { e.preventDefault(); void manage("add", { name: newName }); setNewName(""); }}>
                    <Plus size={17} /><input placeholder="Add someone to the list" value={newName} onChange={(e) => setNewName(e.target.value)} aria-label="New participant name" />
                    <button className="text-link" type="submit">Add person <ChevronRight size={15} /></button>
                  </form>}
                  <div className="export-row"><button className="text-link" onClick={exportNames}><ArrowDown size={14} /> Download guest list</button><button className="text-link" onClick={() => window.print()}><Printer size={15} /> Print</button></div>
                </div>

                <aside className="organizer-aside">
                  {exchange.event.status === "setup" ? <div className="draw-panel">
                    <div className="draw-art"><div className="mini-gift"><span /></div><div className="draw-spark" aria-hidden="true" /></div>
                    <p className="eyebrow">THE BIG REVEAL</p><h3>Ready to draw names?</h3>
                    <p>Everyone gets one person to surprise. The draw is fair, private, and nobody gets themselves.</p>
                    <button className="button button-red full-button" onClick={() => setShowDraw(true)} disabled={exchange.participants.length < 2}>
                      Draw the names <Sparkles size={16} />
                    </button>
                    <span className="small-note"><LockKeyhole size={13} /> Matches stay hidden from the organizer.</span>
                  </div> : <div className="draw-panel drawn-panel">
                    <div className="draw-art draw-art-done"><Check size={28} /></div>
                    <p className="eyebrow">THE SECRET IS SET</p><h3>Everyone has a match.</h3>
                    <p>Share each person&apos;s private invitation link so they can find their recipient and wishlist.</p>
                    <button className="button button-green full-button" onClick={() => void copyText(eventUrl(exchange.event.code), "Event link copied.")}><Link2 size={16} /> Copy event link</button>
                    <button className="text-link reset-link" onClick={() => void resetDraw()}><RefreshCw size={14} /> Reset the draw</button>
                  </div>}
                  <div className="share-card"><p className="eyebrow">KEEP THIS SAFE</p><p>Your organizer link controls this event. Don&apos;t share it with participants.</p>
                    <button className="text-link" onClick={() => void copyText(`${eventUrl(exchange.event.code)}&organizer=${encodeURIComponent(organizerToken)}`, "Private organizer link copied.")}><Copy size={14} /> Copy organizer link</button>
                  </div>
                </aside>

                {inviteLinks.length > 0 && <div className="invite-panel">
                  <div><p className="eyebrow">PRIVATE INVITATIONS</p><h2>Pass the secret, one at a time.</h2><p>Each private link reveals only that guest&apos;s recipient and wishlist. Send it directly to them.</p></div>
                  <div className="invite-list">{inviteLinks.map((invite, index) => <div className="invite-item" key={`${invite.token}-${index}`}>
                    <span>{invite.name}</span><button className="text-link" onClick={() => void copyText(guestUrl(invite.token), `Private link for ${invite.name} copied.`)}><Copy size={14} /> Copy private link</button>
                  </div>)}</div>
                </div>}
              </section>
            ) : exchange.role === "participant" ? (
              <section className="participant-dashboard">
                <div className="recipient-panel">
                  <p className="eyebrow"><span className="eyebrow-line" /> YOUR SECRET RECIPIENT</p>
                  {exchange.event.status === "drawn" && exchange.assignedRecipient ? <>
                    <h2>You&apos;re giving a gift to...</h2>
                    <motion.p className="recipient-name" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}>{exchange.assignedRecipient.name}</motion.p>
                    <p className="recipient-caption">A little something thoughtful is on its way.</p>
                  </> : <><h2>The names haven&apos;t been drawn yet.</h2><p>Your organizer will let you know when the secret is ready. Keep this link close.</p></>}
                </div>
                {exchange.event.status === "drawn" && exchange.assignedRecipient && <>
                  <div className="wishlist-heading">
                    <div><p className="eyebrow">A FEW IDEAS FROM {exchange.assignedRecipient.name.toLocaleUpperCase()}</p><h2>Their wishlist</h2></div>
                    <button className="text-link" onClick={() => window.print()}><Printer size={15} /> Print wishlist</button>
                  </div>
                  <WishlistItems wishes={exchange.recipientWishlist || []} emptyText="No gift ideas just yet. Check back later for inspiration." />
                </>}
                <div className="own-wishlist-section">
                  <div className="wishlist-heading">
                    <div><p className="eyebrow">MAKE THEIR GIFT A LITTLE EASIER</p><h2>Your wishlist</h2><p>Only your assigned Secret Santa can see these ideas.</p></div>
                  </div>
                  <div className="own-wishlist-grid">
                    <form id="wishlist-form" className="wish-form" onSubmit={saveWish}>
                      <h3>{editingWishId ? "Edit this gift idea" : "Add a gift idea"}</h3>
                      <label>What would you love? <input required maxLength={120} value={wishForm.title} onChange={(e) => setWishForm({ ...wishForm, title: e.target.value })} placeholder="A book, a cozy scarf..." /></label>
                      <label>A few details <textarea maxLength={1000} rows={3} value={wishForm.description} onChange={(e) => setWishForm({ ...wishForm, description: e.target.value })} placeholder="Color, size, a little extra detail..." /></label>
                      <div className="form-two-col">
                        <label>Product link <input type="url" value={wishForm.productUrl} onChange={(e) => setWishForm({ ...wishForm, productUrl: e.target.value })} placeholder="https://" /></label>
                        <label>Estimated price <input type="number" min="0" max="1000000" step="0.01" value={wishForm.price} onChange={(e) => setWishForm({ ...wishForm, price: e.target.value })} placeholder="$ optional" /></label>
                      </div>
                      <label className="upload-field"><span><Upload size={15} /> {wishForm.imageUrl ? "Replace picture" : "Add a picture"} <small>JPG, PNG or WebP · up to 5 MB</small></span><input type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => void uploadPicture(e.target.files?.[0])} /></label>
                      {wishForm.imageUrl && <Image className="upload-preview" src={wishForm.imageUrl} alt="Preview of your gift idea" width={180} height={150} sizes="90px" />}
                      <div className="wish-form-actions"><button className="button button-green" disabled={busy}>{busy ? <LoaderCircle className="spin" size={16} /> : <Plus size={16} />}{editingWishId ? "Save changes" : "Add to wishlist"}</button>
                        {editingWishId && <button className="text-link" type="button" onClick={() => { setWishForm(emptyWish); setEditingWishId(null); }}>Cancel</button>}</div>
                    </form>
                    <div className="own-wishes"><h3>Your gift ideas <span>{exchange.ownWishlist?.length || 0}</span></h3>
                      <WishlistItems wishes={exchange.ownWishlist || []} emptyText="Your wishlist is a little blank. Add an idea to help your Secret Santa." own onEdit={editWish} onDelete={removeWish} />
                    </div>
                  </div>
                </div>
              </section>
            ) : (
              <section className="visitor-panel">
                <div className="visitor-lock"><LockKeyhole size={23} /></div>
                <p className="eyebrow">A PRIVATE LITTLE SECRET</p>
                <h2>{exchange.event.status === "drawn" ? "Your match is waiting." : "The guest list is taking shape."}</h2>
                <p>{exchange.event.status === "drawn"
                  ? "Open the personal invitation sent directly to you. Only your link can reveal your recipient and their wishlist."
                  : "The host is getting things ready. When the names are drawn, your personal invitation will reveal your recipient."}</p>
                <div className="visitor-roster"><Users size={16} /> {exchange.participants.length} people are joining this exchange</div>
              </section>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      <footer className="footer"><div className="footer-brand"><Gift size={16} /> MERRYMAKER</div><span>A little more magic, shared.</span><span className="footer-privacy"><LockKeyhole size={13} /> Private by design</span></footer>

      <AnimatePresence>
        {showCreate && <Modal onClose={() => setShowCreate(false)}>
          <div className="modal-top"><span className="modal-icon"><Gift size={20} /></span><button className="icon-button" aria-label="Close dialog" onClick={() => setShowCreate(false)}><X size={18} /></button></div>
          <p className="eyebrow">LET&apos;S MAKE A LITTLE MAGIC</p><h2>Start your exchange.</h2>
          <p className="modal-intro">Name your gathering, add your people, and we&apos;ll take care of the secret part.</p>
          <form onSubmit={createExchange} className="create-form">
            <label>Exchange name<input required maxLength={100} value={eventName} onChange={(e) => setEventName(e.target.value)} /></label>
            <label>Party date <span className="optional">optional</span><input type="date" value={partyDate} onChange={(e) => setPartyDate(e.target.value)} /></label>
            <label>Who&apos;s joining? <span className="optional">at least 2</span></label>
            <div className="draft-list">{draftNames.map((name, index) => <div className="draft-person" key={`${name}-${index}`}><span>{String(index + 1).padStart(2, "0")}</span>{name}<button type="button" aria-label={`Remove ${name}`} onClick={() => setDraftNames(draftNames.filter((_, i) => i !== index))}><X size={14} /></button></div>)}</div>
            <div className="draft-add"><input value={newName} onChange={(e) => setNewName(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addDraftName(); } }} placeholder="Add a name" aria-label="Participant name" /><button type="button" className="text-link" onClick={addDraftName}><Plus size={15} /> Add</button></div>
            {error && <p className="inline-error">{error}</p>}
            <button className="button button-green full-button create-submit" disabled={busy}>{busy ? <LoaderCircle className="spin" size={16} /> : null}Create the exchange <ChevronRight size={16} /></button>
            <p className="form-footnote"><LockKeyhole size={13} /> No account needed. Your private organizer link is the key.</p>
          </form>
        </Modal>}
      </AnimatePresence>

      <AnimatePresence>
        {showDraw && <Modal onClose={() => !drawing && setShowDraw(false)}>
          <div className="modal-top"><span className="modal-icon"><Sparkles size={20} /></span><button className="icon-button" aria-label="Close dialog" onClick={() => setShowDraw(false)} disabled={drawing}><X size={18} /></button></div>
          <p className="eyebrow">ONE LITTLE MOMENT</p><h2>{drawing ? "Let the magic happen..." : "Ready to draw?"}</h2>
          <p className="modal-intro">{drawing ? "Making a fair, private match for everyone." : `This will draw ${exchange?.participants.length} names. Nobody gets themselves, and only each guest can see their match.`}</p>
          <motion.div className="draw-modal-art" animate={drawing ? { rotateY: [0, 360, 720] } : { y: [0, -4, 0] }} transition={drawing ? { duration: 1.2, ease: "easeInOut" } : { duration: 2.4, repeat: Infinity }}>
            <div className="mini-gift"><span /></div>
          </motion.div>
          {error && <p className="inline-error">{error}</p>}
          <div className="modal-actions"><button className="button button-green full-button" onClick={() => void runDraw()} disabled={drawing}>{drawing ? <LoaderCircle className="spin" size={16} /> : <Sparkles size={16} />}{drawing ? "Drawing names" : "Draw the names"}</button><button className="text-link" onClick={() => setShowDraw(false)} disabled={drawing}>Not yet</button></div>
        </Modal>}
      </AnimatePresence>

      {busy && !showCreate && !showDraw && <div className="page-loading" aria-label="Loading"><LoaderCircle className="spin" size={19} /></div>}
    </main>
  );
}

function WishlistItems({ wishes, emptyText, own = false, onEdit, onDelete }: {
  wishes: Wish[]; emptyText: string; own?: boolean; onEdit?: (wish: Wish) => void; onDelete?: (id: string) => void;
}) {
  if (wishes.length === 0) return <div className="wishlist-empty"><span className="empty-gift"><Gift size={18} /></span><p>{emptyText}</p></div>;
  return <div className="wish-cards">{wishes.map((wish, index) => <article className="wish-card" key={wish.id}>
    <div className="wish-image">{wish.imageUrl ? <Image src={wish.imageUrl} alt={wish.title} width={720} height={480} sizes="(max-width: 620px) 100vw, 50vw" /> : <div className="wish-placeholder"><Gift size={24} strokeWidth={1.3} /><span>IDEA {String(index + 1).padStart(2, "0")}</span></div>}</div>
    <div className="wish-card-content"><div className="wish-card-top"><span className="wish-number">{String(index + 1).padStart(2, "0")} / {String(wishes.length).padStart(2, "0")}</span>{wish.price !== null && <span className="wish-price">${Number(wish.price).toFixed(2)}</span>}</div>
      <h3>{wish.title}</h3>{wish.description && <p>{wish.description}</p>}
      <div className="wish-card-actions">{wish.productUrl && <a className="product-link" href={wish.productUrl} target="_blank" rel="noopener noreferrer">See the details <ArrowUpRight size={14} /></a>}
        {own && <span className="own-actions"><button className="icon-button" aria-label={`Edit ${wish.title}`} onClick={() => onEdit?.(wish)}><Pencil size={14} /></button><button className="icon-button danger-icon" aria-label={`Delete ${wish.title}`} onClick={() => onDelete?.(wish.id)}><Trash2 size={14} /></button></span>}</div>
    </div>
  </article>)}</div>;
}

function Modal({ children, onClose }: { children: React.ReactNode; onClose: () => void }) {
  return <motion.div className="modal-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
    <motion.div className="modal" role="dialog" aria-modal="true" initial={{ opacity: 0, y: 16, scale: .98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 10, scale: .98 }} transition={{ duration: .2 }}>
      {children}
    </motion.div>
  </motion.div>;
}
