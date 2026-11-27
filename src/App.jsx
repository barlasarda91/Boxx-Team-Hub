import { useState, useEffect, useCallback } from "react";
import { THEMES } from "./themes.js";
import { api } from "./lib/api.js";
import { BX, label, serifH } from "./lib/boxx.js";
import LoginView from "./views/LoginView.jsx";
import PinChangeView from "./views/PinChangeView.jsx";
import HubOverview from "./views/HubOverview.jsx";
import DomainView from "./views/DomainView.jsx";
import TeamView from "./views/TeamView.jsx";
import TeamBoard from "./views/TeamBoard.jsx";
import DirectView from "./views/DirectView.jsx";
import MyScheduleModal from "./components/MyScheduleModal.jsx";
import SettingsModal from "./modals/SettingsModal.jsx";
import GuideModal from "./components/GuideModal.jsx";

// ─── Local storage — UI preferences only ──────────────────────────────────────
function lsGet(key, fallback) {
  try { const v = localStorage.getItem(key); return v ? JSON.parse(v) : fallback; } catch { return fallback; }
}
function lsSet(key, val) {
  try { localStorage.setItem(key, JSON.stringify(val)); } catch {}
}

const HUB_NAV = [
  { id: "overview", label: "Overview",  ownerOnly: true },
  { id: "mydomain", label: "My Domain", memberOnly: true },
  { id: "team",     label: "Team" },
  { id: "board",    label: "Board" },
  { id: "direct",   label: "Direct" },
];

const SHOW_BIRTHDAY_BANNER = true;

// ─── 1:1 reminder strips ─────────────────────────────────────────────────────────
// Members: from T-3 a prep box pins to their dashboard, its background filling
// in a step darker each day until meeting day; publishing swaps it for an
// olive confirmation. Owner: an olive strip per published agenda, until close.
const PREP_TIERS = {
  3: { bg: "rgba(138,90,31,0.07)", border: BX.LINEN, text: BX.GRAPHITE, accent: BX.AMBER, weight: 400 },
  2: { bg: "rgba(138,90,31,0.16)", border: BX.AMBER, text: BX.GRAPHITE, accent: BX.AMBER, weight: 400 },
  1: { bg: "rgba(138,90,31,0.30)", border: BX.AMBER, text: BX.INK,      accent: BX.AMBER, weight: 500 },
  0: { bg: "rgba(142,59,44,0.42)", border: BX.RUST,  text: BX.INK,      accent: BX.RUST,  weight: 500 },
};
function OneOnOneReminderStrip({ isMobile, onOpen, activeNav }) {
  const [reminders, setReminders] = useState([]);
  useEffect(() => {
    api.get("/api/oneonone-reminders").then(d => setReminders(d.reminders)).catch(() => {});
  }, [activeNav]);
  if (reminders.length === 0) return null;

  const fmt12 = (t) => {
    if (!t) return "";
    const [h, m] = t.split(":").map(Number);
    return `${((h + 11) % 12) + 1}:${String(m).padStart(2, "0")} ${h >= 12 ? "PM" : "AM"}`;
  };
  const urgency = (n) => n === 0 ? "TODAY" : n === 1 ? "TOMORROW" : `IN ${n} DAYS`;
  const btn = {
    padding: "7px 12px", background: BX.PARCHMENT, border: `1px solid ${BX.INK}`, color: BX.INK,
    fontFamily: BX.MONO, fontSize: 8, letterSpacing: "0.16em", textTransform: "uppercase",
    cursor: "pointer", flexShrink: 0,
  };

  return (
    <>
      {reminders.map(r => {
        if (r.kind === "prepare") {
          const t = PREP_TIERS[Math.min(3, Math.max(0, r.days_out))];
          return (
            <div key={`prep-${r.domain_id}`} style={{ background: t.bg, border: `1px solid ${t.border}`,
              padding: "12px 16px", marginBottom: 12, display: "flex", gap: 12, alignItems: "center",
              flexWrap: isMobile ? "wrap" : "nowrap" }}>
              <span style={{ fontFamily: BX.MONO, fontSize: 8, letterSpacing: "0.14em", flexShrink: 0,
                color: t.accent, border: `1px solid ${t.accent}`, background: BX.PARCHMENT,
                padding: "3px 8px" }}>{urgency(r.days_out)}</span>
              <span style={{ fontFamily: BX.MONO, fontSize: 12, color: t.text, fontWeight: t.weight, flexGrow: 1, minWidth: 0 }}>
                Your meeting with Arda is coming up — build and publish the agenda
                <span style={{ fontWeight: 400, color: t.text, opacity: 0.75 }}>{` · ${r.day} ${fmt12(r.time)}`}</span>
              </span>
              <button onClick={() => onOpen(r)} style={btn}>Open the agenda</button>
            </div>
          );
        }
        if (r.kind === "published") {
          return (
            <div key={`pub-${r.domain_id}`} style={{ background: BX.PARCHMENT, border: `1px solid ${BX.OLIVE}`,
              padding: "12px 16px", marginBottom: 12, display: "flex", gap: 12, alignItems: "center",
              flexWrap: isMobile ? "wrap" : "nowrap" }}>
              <span style={{ fontFamily: BX.MONO, fontSize: 8, letterSpacing: "0.14em", flexShrink: 0,
                color: BX.OLIVE, border: `1px solid ${BX.OLIVE}`, padding: "3px 8px" }}>AGENDA PUBLISHED</span>
              <span style={{ fontFamily: BX.MONO, fontSize: 12, color: BX.GRAPHITE, flexGrow: 1, minWidth: 0 }}>
                {`Your 1:1 is ${urgency(r.days_out).toLowerCase()} · ${r.day} ${fmt12(r.time)}`}
                {r.items != null ? ` · ${r.items} item${r.items === 1 ? "" : "s"} on the agenda` : ""}
              </span>
              <button onClick={() => onOpen(r)} style={btn}>Open the agenda</button>
            </div>
          );
        }
        // owner prep
        return (
          <div key={`own-${r.domain_id}`} style={{ background: BX.PARCHMENT, border: `1px solid ${BX.OLIVE}`,
            padding: "12px 16px", marginBottom: 12, display: "flex", gap: 12, alignItems: "center",
            flexWrap: isMobile ? "wrap" : "nowrap" }}>
            <span style={{ fontFamily: BX.MONO, fontSize: 8, letterSpacing: "0.14em", flexShrink: 0,
              color: BX.OLIVE, border: `1px solid ${BX.OLIVE}`, padding: "3px 8px" }}>
              {r.auto_published ? "AGENDA AUTO-PUBLISHED" : "AGENDA IN"}
            </span>
            <span style={{ fontFamily: BX.MONO, fontSize: 12, color: BX.GRAPHITE, flexGrow: 1, minWidth: 0 }}>
              <span style={{ fontWeight: 500, color: BX.INK }}>{r.member_name}</span>
              {`'s agenda for ${urgency(r.days_out).toLowerCase() === "today" ? "today" : `${r.day}`} is ready`}
              {r.items != null ? ` · ${r.items} item${r.items === 1 ? "" : "s"}` : ""}
            </span>
            <button onClick={() => onOpen(r)} style={btn}>Open &amp; prep</button>
          </div>
        );
      })}
    </>
  );
}

// ─── Schedule push strip ───────────────────────────────────────────────────────
// Pins after a new schedule version publishes (whole team) or an approved swap
// lands (just the two people in it). Opening My Schedule clears it — the
// server records that as "seen" for the publisher's list.
function ScheduleStrip({ isMobile, activeNav, meName }) {
  const [notices, setNotices] = useState([]);
  const [showSched, setShowSched] = useState(false);
  const load = useCallback(() => {
    api.get("/api/schedule-ping").then(d => setNotices(d.notices)).catch(() => {});
  }, []);
  useEffect(() => { load(); }, [load, activeNav]);
  if (notices.length === 0 && !showSched) return null;

  const fmtEff = (d) => d ? new Date(`${d}T12:00:00Z`).toLocaleDateString("en-US",
    { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" }) : "";

  return (
    <>
      {notices.map(n => (
        <div key={n.id} style={{ background: "rgba(107,110,74,0.10)", border: `1px solid ${BX.OLIVE}`,
          padding: "12px 16px", marginBottom: 12, display: "flex", gap: 12, alignItems: "center",
          flexWrap: isMobile ? "wrap" : "nowrap" }}>
          <span style={{ fontFamily: BX.MONO, fontSize: 8, letterSpacing: "0.14em", flexShrink: 0,
            color: BX.OLIVE, border: `1px solid ${BX.OLIVE}`, background: BX.PARCHMENT, padding: "3px 8px" }}>
            {n.kind === "swap" ? "SWAP APPLIED" : "NEW SCHEDULE"}
          </span>
          <span style={{ fontFamily: BX.MONO, fontSize: 12, color: BX.GRAPHITE, flexGrow: 1, minWidth: 0 }}>
            {n.kind === "swap" ? n.detail : (
              <><span style={{ fontWeight: 500, color: BX.INK }}>Effective {fmtEff(n.effective_date)}</span>{` · ${n.detail}`}</>
            )}
          </span>
          <button onClick={() => setShowSched(true)}
            style={{ padding: "7px 12px", background: BX.PARCHMENT, border: `1px solid ${BX.INK}`, color: BX.INK,
              fontFamily: BX.MONO, fontSize: 8, letterSpacing: "0.16em", textTransform: "uppercase",
              cursor: "pointer", flexShrink: 0 }}>
            View my week
          </button>
        </div>
      ))}
      {showSched && <MyScheduleModal meName={meName} onClose={() => { setShowSched(false); load(); }} />}
    </>
  );
}

// ─── Waiting-on holder strip ───────────────────────────────────────────────────
// The moment someone signs in they see who they're holding. "Done" marks it
// delivered (the requester still confirms); "Reply on board" jumps to Team.
function WaitingStrip({ me, isMobile, onGoTeam }) {
  const [onMe, setOnMe] = useState([]);
  const load = useCallback(() => {
    api.get("/api/waiting").then(d => setOnMe(d.on_me.filter(b => !b.delivered_at))).catch(() => {});
  }, []);
  useEffect(() => { load(); }, [load]);
  if (onMe.length === 0) return null;

  const ageOf = (iso) => {
    const d = Math.floor((Date.now() - new Date(iso).getTime()) / 86400000);
    return d >= 1 ? `${d}D` : `${Math.max(1, Math.floor((Date.now() - new Date(iso).getTime()) / 3600000))}H`;
  };
  const deliver = async (id) => {
    try { await api.post(`/api/board/${id}/delivered`); load(); } catch {}
  };

  return (
    <div style={{ background: BX.PARCHMENT, border: `1px solid ${BX.AMBER}`, padding: "11px 16px", marginBottom: 12 }}>
      <div style={label({ color: BX.AMBER, letterSpacing: "0.2em", marginBottom: 4 })}>
        {onMe.length === 1 ? "1 person is" : `${onMe.length} people are`} waiting on you
      </div>
      {onMe.map(b => (
        <div key={b.id} style={{ display: "flex", gap: 10, alignItems: "center", padding: "7px 0",
          borderTop: `1px solid ${BX.STONE}`, flexWrap: isMobile ? "wrap" : "nowrap" }}>
          <span style={{ fontFamily: BX.MONO, fontSize: 9, letterSpacing: "0.1em", color: BX.AMBER, flexShrink: 0 }}>{ageOf(b.created_at)}</span>
          <span style={{ fontFamily: BX.MONO, fontSize: 12, color: BX.GRAPHITE, flexGrow: 1, minWidth: 0 }}>
            <span style={{ fontWeight: 500, color: BX.INK }}>{b.author_name}</span> — {b.text}
            {b.need_by ? ` · need by ${b.need_by.slice(5).replace("-", "/")}` : ""}
          </span>
          <span style={{ display: "flex", gap: 6, flexShrink: 0 }}>
            <button onClick={() => deliver(b.id)}
              style={{ padding: "7px 12px", background: "transparent", border: `1px solid ${BX.INK}`, color: BX.INK,
                fontFamily: BX.MONO, fontSize: 8, letterSpacing: "0.16em", textTransform: "uppercase", cursor: "pointer" }}>
              Done — handing over
            </button>
            <button onClick={onGoTeam}
              style={{ padding: "7px 12px", background: "transparent", border: `1px solid ${BX.LINEN}`, color: BX.DRIFTWOOD,
                fontFamily: BX.MONO, fontSize: 8, letterSpacing: "0.16em", textTransform: "uppercase", cursor: "pointer" }}>
              Reply on board
            </button>
          </span>
        </div>
      ))}
    </div>
  );
}

// ─── Alex's birthday banner ────────────────────────────────────────────────────
// Pins at T-30 on everyone's dashboard except Alex's; anyone can tick the
// three boxes. The server never returns it to Alex.
function BirthdayBanner({ isMobile }) {
  const [pin, setPin] = useState(null);
  const load = useCallback(() => {
    api.get("/api/team-banner").then(d => setPin(d.banner)).catch(() => {});
  }, []);
  useEffect(() => { load(); }, [load]);
  if (!pin) return null;

  const toggle = async (field) => {
    try { await api.post("/api/team-banner/toggle", { field }); load(); }
    catch { /* stale pin — refresh */ load(); }
  };
  const box = (done, field, text) => (
    <button key={field} onClick={() => toggle(field)}
      style={{ display: "flex", gap: 7, alignItems: "center", cursor: "pointer", background: "none",
        border: "none", padding: 0, fontFamily: BX.MONO, fontSize: 10, letterSpacing: "0.08em",
        color: done ? BX.DRIFTWOOD : BX.INK }}>
      <span style={{ width: 13, height: 13, display: "inline-flex", alignItems: "center", justifyContent: "center",
        border: `1px solid ${done ? BX.LINEN : BX.INK}`, fontSize: 10, flexShrink: 0 }}>{done ? "✓" : " "}</span>
      {text}
    </button>
  );
  const when = new Date(`${pin.date}T12:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
  const out = pin.days_out > 0 ? `${pin.days_out} days out` : pin.days_out === 0 ? "TODAY" : `${-pin.days_out} days ago`;

  return (
    <div style={{ background: BX.PARCHMENT, border: `1px solid ${pin.all_done ? BX.LINEN : BX.AMBER}`,
      padding: "11px 16px", marginBottom: 12, display: "flex", gap: isMobile ? 10 : 16,
      alignItems: isMobile ? "flex-start" : "center", flexDirection: isMobile ? "column" : "row" }}>
      <div style={{ display: "flex", gap: 12, alignItems: "baseline" }}>
        <span style={label({ color: pin.days_out === 0 ? BX.RUST : BX.AMBER, letterSpacing: "0.2em" })}>
          Alex's birthday
        </span>
        <span style={{ fontFamily: BX.SERIF, fontSize: 15, color: BX.INK }}>{when}</span>
        <span style={{ fontFamily: BX.MONO, fontSize: 10, color: BX.DRIFTWOOD }}>{out}</span>
      </div>
      <div style={{ display: "flex", gap: 14, marginLeft: isMobile ? 0 : "auto", flexWrap: "wrap", alignItems: "center" }}>
        {box(pin.cake_done_at, "cake", "CAKE")}
        {box(pin.event_done_at, "event", "EVENT")}
        {box(pin.gift_done_at, "gift", "GIFT")}
        <span style={label({ fontSize: 7, color: BX.DRIFTWOOD })}>ALEX CAN'T SEE THIS</span>
      </div>
    </div>
  );
}

function useIsMobile() {
  const [mobile, setMobile] = useState(() => window.matchMedia("(max-width: 700px)").matches);
  useEffect(() => {
    const mq = window.matchMedia("(max-width: 700px)");
    const fn = e => setMobile(e.matches);
    mq.addEventListener("change", fn);
    return () => mq.removeEventListener("change", fn);
  }, []);
  return mobile;
}

// Every member's card is a tabbed workspace (DomainView); the hub shell here
// only handles auth, navigation between cards, and settings.
export default function App() {
  const [me, setMe] = useState(null);                 // { user, domain } | null
  const [authChecked, setAuthChecked] = useState(false);
  const isMobile = useIsMobile();

  const [settings,     setSettingsState] = useState(() => lsGet("crumbs:settings", { storeName: "Boxx Coffee" }));
  const [pinGate,      setPinGate]       = useState(null);   // { pinUsed? } while a PIN change is required
  const [activeNav,    setActiveNav]     = useState("team");
  const [openDomainId, setOpenDomainId]  = useState(null);   // domain drill-down
  const [showSettings, setShowSettings]  = useState(false);
  const [showGuide,    setShowGuide]     = useState(false);
  const [showMore,     setShowMore]      = useState(false);

  const T = THEMES.boxx;
  const isOwner = me?.user?.role === "owner";

  // ── Auth boot ────────────────────────────────────────────────────────────────
  const afterLogin = useCallback(async (user, loginInfo) => {
    let domain = null, mustChange = loginInfo?.mustChangePin;
    try {
      const d = await api.get("/api/auth/me");
      domain = d.domain;
      if (mustChange === undefined) mustChange = d.must_change_pin;
    } catch {}
    setMe({ user, domain });
    setPinGate(mustChange ? { pinUsed: loginInfo?.pinUsed } : null);
    setActiveNav(user.role === "owner" ? "overview" : "mydomain");
    setOpenDomainId(null);
  }, []);

  useEffect(() => {
    (async () => {
      try {
        const d = await api.get("/api/auth/me");
        await afterLogin(d.user);
      } catch { /* not signed in */ }
      setAuthChecked(true);
    })();
    const onAuthRequired = () => setMe(null);
    window.addEventListener("boxx:auth-required", onAuthRequired);
    return () => window.removeEventListener("boxx:auth-required", onAuthRequired);
  }, []);

  const logout = async () => {
    try { await api.post("/api/auth/logout"); } catch {}
    setMe(null);
    setShowMore(false);
  };

  // Board nav badge: every unread post counts as a notification. Polled — 8
  // people, no websockets needed. Clears when the board is opened.
  const [boardBadge, setBoardBadge] = useState(0);
  const [directBadge, setDirectBadge] = useState(0);
  useEffect(() => {
    if (!me) return;
    let alive = true;
    const poll = () => {
      api.get("/api/board/status").then(d => { if (alive) setBoardBadge(d.unseen || 0); }).catch(() => {});
      api.get("/api/direct/unseen").then(d => { if (alive) setDirectBadge(d.unseen || 0); }).catch(() => {});
    };
    poll();
    const t = setInterval(poll, 30000);
    return () => { alive = false; clearInterval(t); };
  }, [me, activeNav]);

  const handleSaveSettings = s => { setSettingsState(s); lsSet("crumbs:settings", s); };

  // Orientation: the field guide opens once per device, reopenable anytime
  // from Guide (sidebar) or More (phone).
  useEffect(() => {
    if (!me || pinGate) return;
    if (!lsGet("boxx:guide-seen", false)) {
      setShowGuide(true);
      lsSet("boxx:guide-seen", true);
    }
  }, [me, pinGate]);
  const [jumpTab, setJumpTab] = useState(null);   // deep-link a DomainView tab (1:1 reminders)
  const openDomain = (id) => { setOpenDomainId(id); setActiveNav("domain"); setJumpTab(null); };
  const openOneOnOne = (r) => {
    if (r.role === "owner") { setOpenDomainId(r.domain_id); setActiveNav("domain"); }
    else { setOpenDomainId(null); setActiveNav("mydomain"); }
    setJumpTab("oneonone");
  };

  if (!authChecked) return <div style={{ minHeight: "100vh", background: BX.PARCHMENT }} />;
  if (!me) return <LoginView onLogin={afterLogin} />;
  if (pinGate) return (
    <PinChangeView userName={me.user.name} currentPin={pinGate.pinUsed} forced
      onDone={() => setPinGate(null)} />
  );

  const titleFor = (id) =>
    id === "overview" ? "Overview"
    : id === "mydomain" ? (me.domain?.name || "My Domain")
    : id === "team" ? "Team"
    : id === "board" ? "Board"
    : id === "direct" ? "Direct"
    : "";

  const content = (
    <>
      {SHOW_BIRTHDAY_BANNER && me.user.name !== "Alex" && <BirthdayBanner isMobile={isMobile} />}
      <ScheduleStrip isMobile={isMobile} activeNav={activeNav} meName={me.user.name} />
      <OneOnOneReminderStrip isMobile={isMobile} onOpen={openOneOnOne} activeNav={activeNav} />
      <WaitingStrip me={me} isMobile={isMobile}
        onGoTeam={() => { setOpenDomainId(null); setActiveNav("board"); }} />
      {activeNav === "overview" && isOwner && (
        <HubOverview onOpenDomain={openDomain} onOpenOneOnOne={openOneOnOne} isMobile={isMobile} T={T} meName={me.user.name} />
      )}
      {activeNav === "mydomain" && me.domain && (
        <DomainView domainId={me.domain.id} me={me} isMobile={isMobile} initialTab={jumpTab} />
      )}
      {activeNav === "domain" && openDomainId && (
        <>
          <button onClick={() => { setOpenDomainId(null); setActiveNav("team"); }}
            style={{ background: "none", border: `1px solid ${BX.LINEN}`, cursor: "pointer",
              padding: "8px 14px", marginBottom: 14, ...label({ fontSize: 9, color: BX.GRAPHITE }) }}>
            ← Team
          </button>
          <DomainView domainId={openDomainId} me={me} isMobile={isMobile} initialTab={jumpTab} />
        </>
      )}
      {activeNav === "team" && <TeamView onOpenDomain={openDomain} isMobile={isMobile} />}
      {activeNav === "board" && <TeamBoard me={me} isMobile={isMobile} />}
      {activeNav === "direct" && <DirectView me={me} isMobile={isMobile} />}
    </>
  );

  // ── Mobile: header + content + bottom tabs ───────────────────────────────────
  if (isMobile) {
    const tabs = isOwner
      ? [{ id: "overview", label: "OVERVIEW" }, { id: "team", label: "TEAM" }, { id: "board", label: "BOARD" }, { id: "direct", label: "DIRECT" }, { id: "more", label: "MORE" }]
      : [{ id: "mydomain", label: "DOMAIN" }, { id: "direct", label: "DIRECT" }, { id: "team", label: "TEAM" }, { id: "board", label: "BOARD" }, { id: "more", label: "MORE" }];
    const tapTab = (id) => {
      if (id === "more") return setShowMore(true);
      setOpenDomainId(null);
      setActiveNav(id);
      setJumpTab(null);
    };
    const activeTab = activeNav === "domain" ? (isOwner ? "team" : "mydomain") : activeNav;

    return (
      <div style={{ minHeight: "100vh", background: BX.PARCHMENT, display: "flex", flexDirection: "column", fontFamily: BX.MONO }}>
        <div style={{ padding: "16px 20px 12px", borderBottom: `1px solid ${BX.LINEN}`, display: "flex",
          justifyContent: "space-between", alignItems: "baseline", position: "sticky", top: 0, background: BX.PARCHMENT, zIndex: 50 }}>
          <span style={serifH(18)}>{activeNav === "domain" ? "Team" : titleFor(activeNav) || "Boxx Hub"}</span>
          <span style={label({ fontSize: 8 })}>{me.user.name.toUpperCase()}</span>
        </div>
        <div style={{ flexGrow: 1, padding: "16px 16px 90px" }}>{content}</div>

        <div style={{ position: "fixed", bottom: 0, left: 0, right: 0, height: 64, background: BX.PARCHMENT,
          borderTop: `1px solid ${BX.LINEN}`, display: "flex", zIndex: 100 }}>
          {tabs.map(t => (
            <button key={t.id} onClick={() => tapTab(t.id)}
              style={{ flexGrow: 1, background: "none", border: "none", cursor: "pointer",
                borderTop: activeTab === t.id ? `2px solid ${BX.INK}` : "2px solid transparent", marginTop: -1,
                fontFamily: BX.MONO, fontWeight: 400, fontSize: 9, letterSpacing: "0.14em",
                color: activeTab === t.id ? BX.INK : BX.DRIFTWOOD }}>
              {t.label}
              {t.id === "board" && boardBadge > 0 && (
                <span style={{ marginLeft: 5, color: BX.AMBER, fontWeight: 500 }}>{boardBadge}</span>
              )}
              {t.id === "direct" && directBadge > 0 && (
                <span style={{ marginLeft: 5, color: BX.RUST, fontWeight: 500 }}>{directBadge}</span>
              )}
            </button>
          ))}
        </div>

        {showMore && (
          <div style={{ position: "fixed", inset: 0, background: "rgba(26,25,22,0.5)", zIndex: 300,
            display: "flex", alignItems: "flex-end" }} onClick={e => e.target === e.currentTarget && setShowMore(false)}>
            <div style={{ background: BX.PARCHMENT, width: "100%", padding: "20px 20px 32px", borderTop: `1px solid ${BX.LINEN}` }}>
              <button onClick={() => { setShowGuide(true); setShowMore(false); }}
                style={{ display: "block", width: "100%", textAlign: "left", padding: "13px 4px", background: "none",
                  border: "none", borderBottom: `1px solid ${BX.STONE}`, cursor: "pointer",
                  fontFamily: BX.MONO, fontWeight: 400, fontSize: 14, color: BX.INK }}>
                Guide
              </button>
              <button onClick={() => { setShowSettings(true); setShowMore(false); }}
                style={{ display: "block", width: "100%", textAlign: "left", padding: "13px 4px", background: "none",
                  border: "none", borderBottom: `1px solid ${BX.STONE}`, cursor: "pointer",
                  fontFamily: BX.MONO, fontWeight: 400, fontSize: 14, color: BX.INK }}>
                Settings
              </button>
              <button onClick={logout}
                style={{ display: "block", width: "100%", textAlign: "left", padding: "13px 4px", background: "none",
                  border: "none", cursor: "pointer", fontFamily: BX.MONO, fontWeight: 400, fontSize: 12,
                  letterSpacing: "0.12em", textTransform: "uppercase", color: BX.RUST }}>
                Sign out
              </button>
            </div>
          </div>
        )}

        {showSettings && <SettingsModal settings={settings} me={me} onSave={handleSaveSettings} onClose={() => setShowSettings(false)} T={T} />}
        {showGuide && <GuideModal me={me} onClose={() => setShowGuide(false)} />}
      </div>
    );
  }

  // ── Desktop: sidebar layout ──────────────────────────────────────────────────
  return (
    <div style={{ display: "flex", minHeight: "100vh", background: T.BG, color: T.TEXT, fontFamily: "'IBM Plex Mono', monospace" }}>
      <style>{`@keyframes pulse{0%,100%{opacity:1}50%{opacity:0.3}} * { box-sizing: border-box; }`}</style>

      {/* Sidebar */}
      <aside style={{ width: 224, background: T.SIDEBAR, borderRight: `1px solid ${T.BORDER}`, display: "flex", flexDirection: "column", flexShrink: 0 }}>
        <div style={{ padding: "24px 22px 18px", borderBottom: `1px solid ${T.BORDER}` }}>
          <div style={{ fontFamily: "'Libre Baskerville', serif", fontSize: 20, color: T.TEXT }}>Boxx Hub</div>
          <div style={{ color: T.DIM, fontSize: 9, letterSpacing: "0.22em", textTransform: "uppercase", marginTop: 5, fontWeight: 400 }}>
            Coffee Roasters Co.
          </div>
        </div>

        <nav style={{ padding: "14px 12px 4px" }}>
          <div style={{ color: T.DIM, fontSize: 9, letterSpacing: "0.18em", textTransform: "uppercase", padding: "0 12px 8px", fontWeight: 400 }}>Hub</div>
          {HUB_NAV.filter(n => (!n.ownerOnly || isOwner) && (!n.memberOnly || !isOwner)).map(({ id, label: lbl }) => (
            <div key={id} onClick={() => { setOpenDomainId(null); setActiveNav(id); setJumpTab(null); }}
              style={{ padding: "10px 12px", cursor: "pointer", fontSize: 11, letterSpacing: "0.16em", textTransform: "uppercase",
                fontWeight: 400, background: activeNav === id ? T.TEXT : "transparent",
                color: activeNav === id ? T.BG : T.DIM, marginBottom: 2 }}>
              {lbl}
              {id === "board" && boardBadge > 0 && (
                <span style={{ marginLeft: 8, color: BX.AMBER, fontWeight: 500 }}>{boardBadge}</span>
              )}
              {id === "direct" && directBadge > 0 && (
                <span style={{ marginLeft: 8, color: BX.RUST, fontWeight: 500 }}>{directBadge}</span>
              )}
            </div>
          ))}
        </nav>

        <div style={{ marginTop: "auto", padding: "12px 12px", borderTop: `1px solid ${T.BORDER}` }}>
          <div onClick={() => setShowGuide(true)} style={{ padding: "9px 12px", cursor: "pointer", color: T.DIM, fontSize: 12 }}>
            Guide
          </div>
          <div onClick={() => setShowSettings(true)} style={{ padding: "9px 12px", cursor: "pointer", color: T.DIM, fontSize: 12 }}>
            Settings
          </div>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "9px 12px" }}>
            <span style={{ color: T.DIM, fontSize: 11 }}>{me.user.name}</span>
            <button onClick={logout} style={{ background: "none", border: "none", cursor: "pointer", color: BX.RUST,
              fontFamily: "'IBM Plex Mono', monospace", fontSize: 9, letterSpacing: "0.14em", textTransform: "uppercase", fontWeight: 400 }}>
              Sign out
            </button>
          </div>
        </div>
      </aside>

      {/* Main */}
      <div style={{ flex: 1, display: "flex", flexDirection: "column", overflow: "hidden" }}>
        <div style={{ borderBottom: `1px solid ${T.BORDER}`, padding: "0 32px", height: 58,
          display: "flex", alignItems: "center", justifyContent: "space-between", flexShrink: 0, background: T.CARD }}>
          <div style={{ fontFamily: "'Libre Baskerville', serif", fontSize: 19, color: T.TEXT }}>
            {activeNav === "domain" ? "Team / Domain" : titleFor(activeNav)}
          </div>
        </div>

        <div style={{ flex: 1, overflow: "auto", padding: 28 }}>
          {content}
        </div>
      </div>

      {showSettings && <SettingsModal settings={settings} me={me} onSave={handleSaveSettings} onClose={() => setShowSettings(false)} T={T} />}
      {showGuide && <GuideModal me={me} onClose={() => setShowGuide(false)} />}
    </div>
  );
}
