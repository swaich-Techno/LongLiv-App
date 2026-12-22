"use client";
import { Journey, Inbox } from "./pilot/journey";
import catalog from "./pilot/services.json";
import { Localized, punjabi } from "./locale/translate";
import { useState, useEffect, useRef } from "react";
import {
  ArrowLeftRight,
  HeartHandshake,
  Stethoscope,
  Car,
  KeyRound,
  TestTubeDiagonal,
  CalendarDays,
  Sparkles,
  ShieldCheck,
  Users,
  Leaf,
  LogOut,
  Wallet,
  Bell,
  MessageCircle,
  Settings,
  ChevronRight,
  Search,
} from "lucide-react";
import { Collections, Checkout } from "./collections";
import {
  DispatchControls,
  PayoutWorkspace,
  PlaceWorkspace,
} from "./pilot/workspaces";
import { CoverageMap, CoverageReference, PilotLanding } from "./pilot/landing";
import { skills, allowed } from "./skills";
type Row = Record<string, any>;
const money = (n: number) =>
  "₹" + (n / 100).toLocaleString("en-IN", { maximumFractionDigits: 2 });
const when = (s: string) =>
  new Date(s).toLocaleString("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  });
const sum = (rows: Row[], key = "amount") =>
  rows.reduce((n, row) => n + row[key], 0);
const list = catalog.map((entry) => entry.name);
function serviceName(title: string) {
  return title === "Day Care Helper"
    ? "Day Carer"
    : (list.find((name) => name.toLowerCase() === title.toLowerCase()) ??
        title);
}
function visitKinds(title: string, minutes: number) {
  switch (title) {
    case "Day Carer":
      return [minutes === 480 ? "Daily care" : "Hourly"];
    case "Physiotherapy":
      return ["Consultation", "Follow-up"];
    case "Driver with Taxi":
      return ["One-way", "Round trip"];
    case "Driver Only":
      return minutes === 480
        ? ["Daily hire", "Journey"]
        : ["Hourly", "Journey"];
    case "Blood Sample Collection":
      return ["Collection"];
    default:
      return [];
  }
}
function reviewRequirement(title: string) {
  switch (title) {
    case "Driver with Taxi":
      return "Driving licence, registration, insurance, permit and passenger capacity";
    case "Driver Only":
      return "Driving licence for the customer's vehicle";
    case "Physiotherapy":
      return "Professional qualification and registration";
    case "Blood Sample Collection":
      return "Collection qualification and laboratory approval";
    default:
      return "Non-clinical care and experience";
  }
}
const checks = [
  "Aadhaar Card",
  "PAN Card",
  "Blank cheque • unsigned only",
  "Notary-attested mishap affidavit",
  "Experience letter",
  "Applicable professional qualifications / licence",
];
const icons = [HeartHandshake, Stethoscope, Car, KeyRound, TestTubeDiagonal];
const field = (
  name: string,
  label: string,
  type = "text",
  value?: any,
  required = true,
) => (
  <label>
    {label}
    <input
      name={name}
      type={type}
      required={required}
      defaultValue={value}
      step={type === "number" ? "0.1" : undefined}
    />
  </label>
);
const notice =
  "Use company payments. Never share phone numbers or arrange private payments. Messages use words only. For emergencies call local services directly.";
export default function Portal({ management: m }: { management: boolean }) {
  const [unconfigured, offline] = useState(false);
  const [pa, P] = useState(false),
    [mode, M] = useState("login"),
    [workspace, W] = useState("client"),
    [page, G] = useState("Home"),
    [info, I] = useState<Row>(),
    [msg, E] = useState(""),
    [busy, B] = useState(false),
    [term, T] = useState(""),
    [service, S] = useState(""),
    [reply, A] = useState(""),
    [recovery, R] = useState("");
  const [setupCode, setSetupCode] = useState("");
  const [identityAdmin, setIdentityAdmin] = useState<Row>();
  const [large, setLarge] = useState(false);
  useEffect(() => {
    setLarge(localStorage.getItem("ll-large") === "yes");
  }, []);
  const verifiedMail = process.env.NEXT_PUBLIC_MAIL_TESTED === "1";
  const [authOpen, setAuthOpen] = useState(false);
  const [bookingScope, setBookingScope] = useState("all");
  const [bookingSearch, setBookingSearch] = useState("");
  const sequence = useRef(0),
    pending = useRef(false);
  const t = (en: string, punjabi: string) => (pa ? punjabi : en);
  const elapsed = (value: string) => {
    const minutes = Math.max(
      0,
      Math.floor((Date.now() - Date.parse(value)) / 60000),
    );
    if (!Number.isFinite(minutes)) return "";
    const formatter = new Intl.RelativeTimeFormat(pa ? "pa-IN" : "en-IN", {
      numeric: "auto",
    });
    if (minutes < 60) return formatter.format(-minutes, "minute");
    if (minutes < 1440)
      return formatter.format(-Math.floor(minutes / 60), "hour");
    return formatter.format(-Math.floor(minutes / 1440), "day");
  };
  const titles = catalog.map((entry) => (pa ? entry.pa : entry.name));
  async function api(op: string, d: Row = {}, quiet = false) {
    if (pending.current) return;
    const id = ++sequence.current;
    if (!quiet) {
      pending.current = true;
      B(true);
      E("");
    }
    try {
      const response = await fetch("/api", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(op === "password" ? { Authorization: "Bearer " + recovery } : {}),
        },
        body: JSON.stringify({ op, d, management: m, workspace }),
      });
      const payload = await response.json();
      if (id !== sequence.current) return;
      if (!response.ok) {
        if (payload.error === "Staging connection unavailable") offline(true);
        if ([401, 403].includes(response.status)) {
          I(undefined);
          A("");
        }
        if (op === "mfa_verify" && response.status === 403) M("login");
        if (!quiet || info || response.status === 503) E(payload.error);
        return;
      }
      if (op === "logout" || op === "revoke") {
        I(undefined);
        setAuthOpen(false);
        setIdentityAdmin(undefined);
        G("Home");
        A("");
        return;
      }
      if (op === "assistant") {
        A(payload.reply);
        return;
      }
      if (op === "disclose") {
        window.alert(payload.phone);
        return;
      }
      if (payload.identityAdmin) {
        setIdentityAdmin(payload.identityAdmin);
        if (payload.notice) E(payload.notice);
        return;
      }
      if (payload.enrollment?.qrCode) {
        setSetupCode(payload.enrollment.qrCode);
        M("mfa_verify");
        return;
      }
      if (typeof payload.mfaRequired === "boolean") {
        setSetupCode("");
        M(
          payload.setupRequired
            ? "mfa_enroll"
            : payload.mfaRequired
              ? "mfa_verify"
              : "login",
        );
        if (op === "mfa_status" && !payload.mfaRequired)
          E(
            t(
              "Verification expired. Sign in again.",
              "ਤਸਦੀਕ ਦੀ ਮਿਆਦ ਮੁੱਕ ਗਈ ਹੈ। ਦੁਬਾਰਾ ਸਾਈਨ ਇਨ ਕਰੋ।",
            ),
          );
        return;
      }
      if (payload.codeSent) {
        M("email_verify");
        E(
          t(
            "If eligible, check your inbox for a six-digit code.",
            "ਜੇ ਖਾਤਾ ਯੋਗ ਹੈ ਤਾਂ ਈਮੇਲ ਵਿੱਚ ਛੇ ਅੰਕਾਂ ਦਾ ਕੋਡ ਦੇਖੋ।",
          ),
        );
        return;
      }
      if (payload.notice) {
        M("login");
        E(payload.notice);
        return;
      }
      I(payload);
      setSetupCode("");
      if (!quiet && op !== "login" && op !== "mfa_verify")
        E(t("Saved", "ਸੰਭਾਲਿਆ"));
      if (op === "book") G("Bookings");
    } catch {
      E(
        t(
          "Offline. Reconnect and refresh to check the latest changes.",
          "ਇੰਟਰਨੈੱਟ ਨਾਲ ਮੁੜ ਜੁੜੋ।",
        ),
      );
    } finally {
      if (!quiet) {
        pending.current = false;
        B(false);
      }
    }
  }
  useEffect(() => {
    const prompt = new URLSearchParams(location.search).get("auth");
    const prior = sessionStorage.getItem("longliv-selected-service");
    if (prior && list.includes(prior)) S(prior);
    if (prompt) {
      history.replaceState({}, "", location.pathname);
      if (prompt === "otp" && m) {
        setAuthOpen(true);
        void api("mfa_status");
        return;
      }
      if (prompt === "reset" || prompt === "recover") {
        M(prompt === "reset" ? "password" : "reset");
        setAuthOpen(true);
        return;
      }
      if (prompt !== "signed-in") {
        setAuthOpen(true);
        const messages: Record<string, string> = {
          approval: t(
            "Google identity submitted. Wait for Super Admin approval.",
            "ਗੂਗਲ ਪਛਾਣ ਭੇਜ ਦਿੱਤੀ ਹੈ। ਮੁੱਖ ਪ੍ਰਬੰਧਕ ਦੀ ਮਨਜ਼ੂਰੀ ਦੀ ਉਡੀਕ ਕਰੋ।",
          ),
          cancelled: t(
            "Google sign-in was cancelled. You can try again.",
            "ਗੂਗਲ ਸਾਈਨ ਇਨ ਰੱਦ ਹੋ ਗਿਆ ਹੈ। ਤੁਸੀਂ ਦੁਬਾਰਾ ਕੋਸ਼ਿਸ਼ ਕਰ ਸਕਦੇ ਹੋ।",
          ),
          denied: t(
            "This Google account does not have access to LongLiv. Check the account you selected.",
            "ਇਸ ਗੂਗਲ ਖਾਤੇ ਕੋਲ ਲੌਂਗਲਿਵ ਦੀ ਪਹੁੰਚ ਨਹੀਂ ਹੈ। ਚੁਣਿਆ ਖਾਤਾ ਜਾਂਚੋ।",
          ),
          expired: t(
            "The sign-in link expired or opened in another browser. Start again in this browser.",
            "ਲਿੰਕ ਦੀ ਮਿਆਦ ਮੁੱਕ ਗਈ ਹੈ ਜਾਂ ਇਹ ਕਿਸੇ ਹੋਰ ਬ੍ਰਾਊਜ਼ਰ ਵਿੱਚ ਖੁੱਲ੍ਹਿਆ ਹੈ। ਇਸੇ ਬ੍ਰਾਊਜ਼ਰ ਤੋਂ ਦੁਬਾਰਾ ਸ਼ੁਰੂ ਕਰੋ।",
          ),
          "mfa-setup": t(
            "Authenticator setup is unavailable. Contact your administrator.",
            "ਪ੍ਰਮਾਣਕ ਸੈਟਅੱਪ ਉਪਲਬਧ ਨਹੀਂ ਹੈ। ਆਪਣੇ ਪ੍ਰਬੰਧਕ ਨਾਲ ਸੰਪਰਕ ਕਰੋ।",
          ),
          "app-link": t(
            "Android did not open the app. Enable supported links in its app settings and try again, or sign in here.",
            "ਐਂਡਰਾਇਡ ਨੇ ਐਪ ਨਹੀਂ ਖੋਲ੍ਹੀ। ਐਪ ਦੀਆਂ ਸੈਟਿੰਗਾਂ ਵਿੱਚ ਸਮਰਥਿਤ ਲਿੰਕ ਚਾਲੂ ਕਰੋ ਜਾਂ ਇੱਥੇ ਸਾਈਨ ਇਨ ਕਰੋ।",
          ),
          retry: t(
            "Too many sign-in attempts. Wait a few minutes and try again.",
            "ਸਾਈਨ ਇਨ ਦੀਆਂ ਬਹੁਤ ਕੋਸ਼ਿਸ਼ਾਂ ਹੋ ਗਈਆਂ ਹਨ। ਕੁਝ ਮਿੰਟਾਂ ਬਾਅਦ ਦੁਬਾਰਾ ਕੋਸ਼ਿਸ਼ ਕਰੋ।",
          ),
          unavailable: t(
            "Google sign-in is temporarily unavailable. Try again or sign in by email.",
            "ਗੂਗਲ ਸਾਈਨ ਇਨ ਹਾਲੇ ਉਪਲਬਧ ਨਹੀਂ ਹੈ। ਦੁਬਾਰਾ ਕੋਸ਼ਿਸ਼ ਕਰੋ ਜਾਂ ਈਮੇਲ ਨਾਲ ਸਾਈਨ ਇਨ ਕਰੋ।",
          ),
        };
        E(
          messages[prompt] ||
            t(
              "Sign-in did not finish. Start again.",
              "ਸਾਈਨ ਇਨ ਪੂਰਾ ਨਹੀਂ ਹੋਇਆ। ਮੁੜ ਸ਼ੁਰੂ ਕਰੋ।",
            ),
        );
        return;
      }
    }
    const hash = new URLSearchParams(location.hash.slice(1));
    if (hash.get("type") === "recovery") {
      R(hash.get("access_token") || "");
      M("password");
      setAuthOpen(true);
      history.replaceState({}, "", location.pathname);
    } else void api("read", {}, true);
  }, []);
  useEffect(() => {
    if (!info) return;
    let live = true;
    async function listen() {
      while (live) {
        try {
          const res = await fetch("/api", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ op: "watch", management: m }),
          });
          if (!res.ok || (await res.json()).poll)
            await new Promise((r) => setTimeout(r, 5000));
        } catch {
          await new Promise((r) => setTimeout(r, 6000));
        }
        if (live && !document.hidden) await api("read", {}, true);
      }
    }
    listen();
    return () => {
      live = false;
    };
  }, [info?.me.id]);
  const form = (
    op: string,
    children: React.ReactNode,
    title: string,
    fixed: Row = {},
  ) => (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const d: Row = {
          ...Object.fromEntries(new FormData(e.currentTarget)),
          ...fixed,
        };
        if (d.amount !== undefined && !fixed.amount)
          d.amount = Math.round(Number(d.amount) * 100);
        for (const k of ["starts", "ends"])
          if (d[k]) d[k] = new Date(d[k]).toISOString();
        if (op === "offer") d.daily = !!d.daily;
        if (op === "verify") d.scope = "simulation";
        if (
          [
            "book",
            "pay",
            "approve",
            "request",
            "start",
            "finish",
            "confirm",
            "verify",
            "suspend",
            "cancel",
            "agree",
          ].includes(op) &&
          !window.confirm((pa ? punjabi(title) : title) + "?")
        )
          return;
        if (op === "book") {
          const form = e.currentTarget;
          const snapshot = JSON.stringify(d);
          if (form.dataset.snapshot !== snapshot) {
            form.dataset.snapshot = snapshot;
            form.dataset.requestId = crypto.randomUUID();
          }
          d.requestId = form.dataset.requestId;
        }
        void api(op, d);
      }}
    >
      {children}
      <button disabled={busy}>
        {title}
        <ChevronRight size={16} />
      </button>
    </form>
  );
  const act = (op: string, title: string, id?: string, value?: string) =>
    form(op, null, title, { id, value });
  const hero = (
    <section className="hero">
      <small>{m ? "LL MANAGEMENT" : t("LONG​LIV ASSIST", "ਲੌਂਗਲਿਵ ਅਸਿਸਟ")}</small>
      <h1>
        {m
          ? t("Operations centre", "ਪ੍ਰਬੰਧ ਕੇਂਦਰ")
          : t("Everyday support.", "ਹਰ ਰੋਜ਼ ਸਹਾਇਤਾ।")}
      </h1>
      {m ? (
        <p>
          {t(
            "Private workspace for invited partners.",
            "ਸਿਰਫ਼ ਸੱਦੇ ਗਏ ਭਾਈਵਾਲਾਂ ਲਈ।",
          )}
        </p>
      ) : (
        <div className="services">
          {icons.map((Icon, i) => (
            <div key={i}>
              <Icon />
              {titles[i]}
            </div>
          ))}
        </div>
      )}
    </section>
  );
  const role = info?.me.role,
    client = role === "client",
    provider = role === "provider",
    superuser = role === "super",
    p = info?.providers[0];
  const financial = m && info?.me.operationalOnly !== true;
  const sections: any[] = [
    ["Home", t("Overview", "ਮੁੱਖ"), Leaf],
    ["Bookings", t("Bookings", "ਬੁਕਿੰਗਾਂ"), CalendarDays],
    ...(m
      ? [
          ["Team", t("Operations", "ਸੰਚਾਲਨ"), Users],
          ...(financial
            ? [
                ["Finance", t("Finance", "ਵਿੱਤ"), Wallet],
                [
                  "Collections",
                  t("UPI & closing", "ਯੂਪੀਆਈ ਅਤੇ ਹਿਸਾਬ"),
                  ArrowLeftRight,
                ],
              ]
            : []),
        ]
      : [["Profile", t("Profile", "ਪ੍ਰੋਫ਼ਾਈਲ"), Users]]),
    ["Support", t("Support", "ਸਹਾਇਤਾ"), MessageCircle],
    ["Assistant", m ? "ATLAS" : "LIVA", Sparkles],
    ["Alerts", t("Alerts", "ਸੂਚਨਾਵਾਂ"), Bell],
    ...(superuser ? [["System", t("System", "ਸਿਸਟਮ"), Settings]] : []),
  ];
  if (info?.pilot12) {
    if (financial || provider)
      sections.push(["ProviderPayouts", t("Payouts", "ਅਦਾਇਗੀਆਂ"), Wallet]);
    if (m || client)
      sections.push(["Coverage", t("Coverage", "ਸੇਵਾ ਖੇਤਰ"), Users]);
  }
  const pilotSend = (operation: string, data: Row = {}) => {
    if (confirm(t("Confirm this action?", "ਕੀ ਤੁਸੀਂ ਇਹ ਕਾਰਵਾਈ ਪੱਕੀ ਕਰਦੇ ਹੋ?")))
      void api(operation, data);
  };
  const metrics =
    m && info
      ? [
          [
            "Collections",
            sum(info.journal.filter((j: Row) => j.credit === "Service escrow")),
          ],
          [
            "Liabilities",
            sum(
              info.bookings.filter((b: Row) => b.status === "Confirmed"),
              "fee",
            ),
          ],
          [
            "Pending",
            sum(
              info.requests.filter(
                (f: Row) => !f.checker && f.kind === "Payout",
              ),
            ),
          ],
          ["Released payouts", sum(info.payouts)],
          ["Company gross", sum(info.ledger, "gross")],
          ["Harkirat Singh", sum(info.ledger, "harkirat")],
          ["Gurpreet Singh Benipal", sum(info.ledger, "gurpreet")],
          ...["Expense", "Refund", "Adjustment"].map((k) => [
            k,
            sum(info.requests.filter((f: Row) => f.kind === k && f.checker)),
          ]),
          [
            "Discrepancies",
            sum(info.reconciliation, "expected") -
              sum(info.reconciliation, "actual"),
          ],
        ]
      : [];
  const members = info?.providers.filter(
    (a: Row) =>
      (!service || serviceName(a.title) === service) &&
      [a.code, a.name, a.title, punjabi(a.title)]
        .join(" ")
        .toLowerCase()
        .includes(term.toLowerCase()),
  );
  const dispatch = new Map<string, Row>(
    (info?.dispatch ?? []).map((row: Row) => [row.booking, row]),
  );
  const activeBookings = (info?.bookings ?? []).filter(
    (booking: Row) =>
      !["Released", "Cancelled", "Rejected"].includes(booking.status) &&
      dispatch.get(booking.id)?.stage !== "Provider Released",
  );
  const releaseQueue = activeBookings.filter((booking: Row) => {
    const assignment = dispatch.get(booking.id);
    return (
      assignment?.help || assignment?.stage === "Awaiting Management Release"
    );
  });
  const activeId = provider
    ? (
        activeBookings.find((booking: Row) => booking.status !== "Requested") ??
        activeBookings[0]
      )?.id
    : activeBookings[0]?.id;
  const visibleBookings = (info?.bookings ?? []).filter(
    (booking: Row) =>
      (bookingScope !== "active" || activeBookings.includes(booking)) &&
      (bookingScope !== "release" || releaseQueue.includes(booking)) &&
      (bookingScope !== "current" || booking.id === activeId) &&
      [
        booking.id,
        booking.title,
        booking.client_code,
        booking.provider_code,
      ].some((value) =>
        String(value ?? "")
          .toLowerCase()
          .includes(bookingSearch.toLowerCase().trim()),
      ),
  );
  function openBookings(scope: string) {
    setBookingScope(scope);
    setBookingSearch("");
    G("Bookings");
  }
  const dashboard = info && (
    <div className={"workspace" + (m ? " management-workspace" : "")}>
      <nav
        className="workspace-nav"
        aria-label={t("Workspace navigation", "ਖਾਤੇ ਦਾ ਮੀਨੂ")}
      >
        {sections.map(([key, title, Icon]) => (
          <button
            key={key}
            aria-current={page === key}
            onClick={() => {
              if (key === "Bookings") openBookings("all");
              else G(key);
              E("");
            }}
          >
            <Icon size={17} aria-hidden="true" />
            {title}
          </button>
        ))}
      </nav>
      <div className="workspace-body">
        <div className="intro">
          <div>
            <small>
              {provider
                ? t("Service provider", "ਸੇਵਾ ਪ੍ਰਦਾਤਾ")
                : superuser
                  ? t("Super Admin", "ਮੁੱਖ ਪ੍ਰਬੰਧਕ")
                  : m
                    ? t("Admin", "ਪ੍ਰਬੰਧਕ")
                    : t("Client", "ਗਾਹਕ")}{" "}
              · {info.me.code}
            </small>
            <h1>
              {page === "Home" ? (
                <>
                  {t("Welcome, ", "ਜੀ ਆਇਆਂ ਨੂੰ, ")}
                  <bdi translate="no">{info.me.name}</bdi>
                </>
              ) : (
                sections.find((a) => a[0] === page)?.[1]
              )}
            </h1>
          </div>
          <button className="light" onClick={() => api("read")}>
            {t("Refresh", "ਤਾਜ਼ਾ ਕਰੋ")}
          </button>
        </div>
        {page === "Home" && !m && (
          <article className="action-panel">
            <h2>
              {provider
                ? t("Current assignment", "ਮੌਜੂਦਾ ਕੰਮ")
                : t("Current booking", "ਮੌਜੂਦਾ ਬੁਕਿੰਗ")}
            </h2>
            {activeId ? (
              <>
                <p>
                  {
                    activeBookings.find(
                      (booking: Row) => booking.id === activeId,
                    )?.title
                  }{" "}
                  ·{" "}
                  {dispatch.get(activeId)?.stage ??
                    activeBookings.find(
                      (booking: Row) => booking.id === activeId,
                    )?.status}
                </p>
                <button onClick={() => openBookings("current")}>
                  {t("View details", "ਵੇਰਵੇ ਵੇਖੋ")}
                </button>
              </>
            ) : (
              <p>
                {provider
                  ? t(
                      "You have no active assignments.",
                      "ਇਸ ਵੇਲੇ ਤੁਹਾਡੇ ਕੋਲ ਕੋਈ ਕੰਮ ਨਹੀਂ ਹੈ।",
                    )
                  : t(
                      "You have no active bookings. Choose a service to get started.",
                      "ਇਸ ਵੇਲੇ ਕੋਈ ਬੁਕਿੰਗ ਨਹੀਂ ਹੈ। ਸ਼ੁਰੂ ਕਰਨ ਲਈ ਸੇਵਾ ਚੁਣੋ।",
                    )}
              </p>
            )}
          </article>
        )}
        {page === "Home" && client && (
          <>
            <div className="grid service-options">
              {catalog.map(
                (entry, i) =>
                  info.services.some(
                    (row: Row) => serviceName(row.title) === entry.name,
                  ) && (
                    <button
                      className="tile"
                      aria-pressed={service === list[i]}
                      key={i}
                      onClick={() => S(service === list[i] ? "" : list[i])}
                    >
                      <img
                        src={"/services/" + entry.art + ".webp"}
                        width="86"
                        height="69"
                        alt=""
                      />
                      {titles[i]}
                    </button>
                  ),
              )}
            </div>
            <label className="search">
              <Search />
              <input
                aria-label="Search"
                placeholder={t(
                  "Search providers or services",
                  "ਸੇਵਾ ਜਾਂ ਪ੍ਰਦਾਤਾ ਲੱਭੋ",
                )}
                value={term}
                onChange={(e) => T(e.target.value)}
              />
            </label>
            {!members.length && (
              <article>
                {t(
                  "No providers match this search. Try changing the service or removing your search term.",
                  "ਇਸ ਖੋਜ ਨਾਲ ਕੋਈ ਪ੍ਰਦਾਤਾ ਨਹੀਂ ਮਿਲਿਆ। ਸੇਵਾ ਬਦਲੋ ਜਾਂ ਖੋਜ ਸ਼ਬਦ ਹਟਾਓ।",
                )}
              </article>
            )}
            <div className="grid">
              {members.map((a: Row) => (
                <article key={a.id}>
                  <small>
                    <ShieldCheck size={16} /> {t("Test approval", "ਟੈਸਟ ਮਨਜ਼ੂਰੀ")}{" "}
                    · {a.state}
                  </small>
                  <h2>
                    <bdi translate="no">{a.name}</bdi>
                  </h2>
                  {a.code} · {a.title}
                  <p>
                    {a.experience} years · {a.radius} km
                  </p>
                  <p>
                    Fee {money(a.fee)} + 20% {money(a.fee / 5)}
                  </p>
                  <h2>{money(a.fee + a.fee / 5)}</h2>
                  {info.hours
                    .filter((h: Row) => h.provider === a.id)
                    .map((h: Row) => (
                      <p key={h.id}>
                        {when(h.starts)} – {when(h.ends)}
                      </p>
                    ))}
                  {a.state === "Available" &&
                    info.config.bookings_open &&
                    form(
                      "book",
                      <>
                        {info.pilot13 && (
                          <>
                            <label>
                              {t("Visit type", "ਮੁਲਾਕਾਤ ਦੀ ਕਿਸਮ")} · {a.minutes}{" "}
                              {t("minutes", "ਮਿੰਟ")}
                              <select name="kind" required>
                                {visitKinds(a.title, a.minutes).map((kind) => (
                                  <option key={kind} value={kind}>
                                    {kind}
                                  </option>
                                ))}
                              </select>
                            </label>
                            {a.title === "Blood Sample Collection" && (
                              <p>
                                {t(
                                  "Benipal Laboratory · Simulation only. No tests or reports are processed.",
                                  "ਬੈਨੀਪਾਲ ਲੈਬ · ਕੇਵਲ ਪਰਖ। ਅਸਲ ਟੈਸਟ ਜਾਂ ਰਿਪੋਰਟਾਂ ਨਹੀਂ।",
                                )}
                              </p>
                            )}
                          </>
                        )}
                        {field(
                          "starts",
                          t("Appointment", "ਮੁਲਾਕਾਤ"),
                          "datetime-local",
                        )}
                        {info.pilot12 &&
                          [
                            "pickup",
                            ...(["Driver Only", "Driver with Taxi"].includes(
                              serviceName(a.title),
                            )
                              ? ["destination"]
                              : []),
                          ].map((key) => (
                            <label key={key}>
                              {key === "pickup"
                                ? t("Verified pickup", "ਤਸਦੀਕਸ਼ੁਦਾ ਪਿਕਅੱਪ")
                                : t("Verified destination", "ਤਸਦੀਕਸ਼ੁਦਾ ਮੰਜ਼ਿਲ")}
                              <select name={key} required>
                                <option value="">
                                  {t(
                                    "Choose a reviewed address",
                                    "ਤਸਦੀਕਸ਼ੁਦਾ ਪਤਾ ਚੁਣੋ",
                                  )}
                                </option>
                                {info.places
                                  .filter((place: Row) => place.eligible)
                                  .map((place: Row) => (
                                    <option
                                      translate="no"
                                      key={place.id}
                                      value={place.id}
                                    >
                                      {place.address}
                                    </option>
                                  ))}
                              </select>
                            </label>
                          ))}
                      </>,
                      t("Confirm booking", "ਬੁਕਿੰਗ ਪੱਕੀ ਕਰੋ") +
                        " · " +
                        money(a.fee + a.fee / 5),
                      {
                        id: a.id,
                        amount: a.fee,
                        confirm: "yes",
                        service: a.service,
                        minutes: a.minutes,
                      },
                    )}
                </article>
              ))}
            </div>
          </>
        )}
        {page === "Profile" && (
          <div className="grid">
            <article>
              <h2>{info.me.code}</h2>
              {form(
                "profile",
                <>
                  {field("value", t("Name", "ਨਾਮ"), "text", info.me.name)}
                  {field("phone", "Private phone (optional)", "tel", "", false)}
                </>,
                t("Save profile", "ਸੰਭਾਲੋ"),
              )}
            </article>
            {provider && (
              <>
                <article>
                  <h2>{t("Service offers", "ਸੇਵਾ ਪੇਸ਼ਕਸ਼ਾਂ")}</h2>
                  {info.savedOffers?.map((entry: Row) => (
                    <p key={entry.service}>
                      {
                        info.services.find(
                          (service: Row) => service.id === entry.service,
                        )?.title
                      }{" "}
                      · {entry.minutes} minutes · {money(entry.fee)} ·{" "}
                      {entry.reviewed ? "Approved" : "Pending"}
                    </p>
                  ))}
                  <p>
                    {t(
                      "Save one offer at a time. The latest selection is active for your next shift.",
                      "ਇੱਕ ਵਾਰ ਇੱਕ ਪੇਸ਼ਕਸ਼ ਸੰਭਾਲੋ। ਆਖਰੀ ਚੋਣ ਅਗਲੀ ਸ਼ਿਫ਼ਟ ਲਈ ਹੈ।",
                    )}
                  </p>
                  {form(
                    "offer",
                    <>
                      <label>
                        Service
                        <select name="id" defaultValue={p?.service}>
                          {info.services.map((a: Row) => (
                            <option key={a.id} value={a.id}>
                              {a.title}
                            </option>
                          ))}
                        </select>
                      </label>
                      {field(
                        "years",
                        "Experience in years",
                        "number",
                        p?.experience,
                      )}
                      {field(
                        "amount",
                        t("Total visit fee ₹", "ਮੁਲਾਕਾਤ ਦੀ ਕੁੱਲ ਫ਼ੀਸ ₹"),
                        "number",
                        p && p.fee / 100,
                      )}
                      {info.pilot13 && (
                        <label>
                          {t(
                            "Visit duration in minutes · 60 for therapy or collection",
                            "ਮਿੰਟਾਂ ਵਿੱਚ ਸਮਾਂ · ਥੈਰੇਪੀ ਜਾਂ ਨਮੂਨੇ ਲਈ ੬੦",
                          )}
                          <select
                            name="minutes"
                            defaultValue={p?.minutes ?? 60}
                          >
                            {[60, 120, 240, 480].map((minutes) => (
                              <option value={minutes} key={minutes}>
                                {minutes}
                              </option>
                            ))}
                          </select>
                        </label>
                      )}
                      {field("radius", "Radius km", "number", p?.radius)}
                      <label>
                        <input
                          type="checkbox"
                          name="daily"
                          defaultChecked={p?.daily}
                        />
                        Daily payout preference
                      </label>
                    </>,
                    "Save offer",
                  )}
                </article>
                {p && (
                  <article>
                    <h2>
                      Verification · {p.verified ? "Approved" : "Pending"}
                    </h2>
                    {checks.map((x) => (
                      <p key={x}>{x}</p>
                    ))}
                    Signed blank cheques are unsafe. Seek legal advice on
                    alternatives. Never upload identity records.
                  </article>
                )}
              </>
            )}
          </div>
        )}
        {provider && page === "Profile" && p && (
          <article>
            <h2>{t("Provider agreement", "ਸੇਵਾ ਪ੍ਰਦਾਤਾ ਸਮਝੌਤਾ")} · 1.0</h2>
            <iframe title="Agreement" src={"/" + (pa ? "PA" : "EN") + ".pdf"} />
            <div className="row">
              {info.agreements.map((a: Row) => (
                <div key={a.lang}>
                  <a download href={"/" + a.lang + ".pdf"}>
                    Download {a.lang}
                  </a>
                  {!p.agreed &&
                    act("agree", "I agree · " + a.lang, undefined, a.hash)}
                </div>
              ))}
            </div>
            {p.agreed && "Accepted"}
          </article>
        )}
        {page === "Home" && provider && (
          <div className="grid">
            <article>
              <small>{t("Service provider", "ਸੇਵਾ ਪ੍ਰਦਾਤਾ")}</small>
              <h2>{p?.state || "Set up your profile"}</h2>
              {!p?.verified ? (
                <button onClick={() => G("Profile")}>
                  Complete verification
                </button>
              ) : !p.shift ? (
                act(
                  "shift",
                  t("Start shift without GPS", "ਬਿਨਾਂ ਟਿਕਾਣੇ ਸ਼ਿਫ਼ਟ ਸ਼ੁਰੂ ਕਰੋ"),
                )
              ) : (
                <>
                  {form(
                    "state",
                    <select name="value">
                      {[
                        "Available",
                        "Assigned",
                        "Travelling",
                        "Arrived",
                        "On break",
                      ].map((x) => (
                        <option key={x}>{x}</option>
                      ))}
                    </select>,
                    "Set status",
                  )}
                  {act("offline", t("End shift", "ਸ਼ਿਫ਼ਟ ਖਤਮ ਕਰੋ"))}
                </>
              )}
              {info.pilot12 && !info.providerUpi?.verified && (
                <button className="light" onClick={() => G("ProviderPayouts")}>
                  {t("Set up verified UPI", "ਤਸਦੀਕਸ਼ੁਦਾ ਯੂਪੀਆਈ ਸੈੱਟ ਕਰੋ")}
                </button>
              )}
            </article>
            {p && (
              <article>
                <h2>{t("Availability", "ਉਪਲਬਧਤਾ")}</h2>
                {form(
                  "hours",
                  <>
                    {field("starts", "From", "datetime-local")}
                    {field("ends", "Until", "datetime-local")}
                  </>,
                  "Add availability",
                )}
                {info.hours.map((h: Row) => (
                  <p key={h.id}>
                    {when(h.starts)} – {when(h.ends)}
                  </p>
                ))}
              </article>
            )}
            <article>
              <small>Simulated earnings</small>
              <h2>{money(sum(info.payouts))} released</h2>
              {info.payouts.map((f: Row) => (
                <p key={f.request}>
                  {when(f.created)} · {money(f.amount)}
                </p>
              ))}
            </article>
          </div>
        )}
        {page === "Home" && m && (
          <>
            <section
              className="summary"
              aria-label={t("Operational workload", "ਸੰਚਾਲਨ ਦਾ ਕੰਮ")}
            >
              <h2>{t("Live operations", "ਚੱਲ ਰਿਹਾ ਸੰਚਾਲਨ")}</h2>
              <div className="command">
                <CoverageMap
                  pa={pa}
                  locations={(info.locations ?? []).flatMap((loc: Row) => {
                    const owner = info.providers.find(
                      (p: Row) => p.id === loc.provider,
                    );
                    return owner
                      ? [
                          {
                            lat: Number(loc.lat),
                            lon: Number(loc.lon),
                            stale: !!loc.stale,
                            code: owner.code,
                          },
                        ]
                      : [];
                  })}
                />
                <Inbox
                  data={info}
                  pa={pa}
                  financial={financial}
                  go={(key) =>
                    key === "release"
                      ? openBookings("release")
                      : key === "Bookings"
                        ? openBookings("all")
                        : G(key)
                  }
                />
              </div>
              <div className="ops-counts">
                <div>
                  <b>{activeBookings.length}</b>
                  {t("Active bookings", "ਚੱਲ ਰਹੀਆਂ ਬੁਕਿੰਗਾਂ")}
                </div>
                <div>
                  <b>
                    {
                      info.providers.filter(
                        (row: Row) => row.state === "Available",
                      ).length
                    }
                  </b>
                  {t("Available providers", "ਉਪਲਬਧ ਪ੍ਰਦਾਤਾ")}
                </div>
                <div>
                  <b>{releaseQueue.length}</b>
                  {t("Release queue", "ਰਿਹਾਈ ਦੀ ਕਤਾਰ")}
                </div>
              </div>
              <button className="light" onClick={() => openBookings("active")}>
                {t("View active bookings", "ਚੱਲ ਰਹੀਆਂ ਬੁਕਿੰਗਾਂ ਵੇਖੋ")}
              </button>
            </section>
            <article className="action-panel">
              <h2>{t("Management release queue", "ਪ੍ਰਬੰਧਕੀ ਰਿਹਾਈ ਦੀ ਕਤਾਰ")}</h2>
              {!releaseQueue.length && (
                <p>
                  {t(
                    "No assignments are waiting for release or assistance.",
                    "ਕੋਈ ਕੰਮ ਰਿਹਾਈ ਜਾਂ ਸਹਾਇਤਾ ਦੀ ਉਡੀਕ ਵਿੱਚ ਨਹੀਂ ਹੈ।",
                  )}
                </p>
              )}
              {releaseQueue.slice(0, 4).map((booking: Row) => {
                const assignment = dispatch.get(booking.id);
                return (
                  <p className="queue-row" key={booking.id}>
                    <span
                      className="queue-status"
                      data-urgent={!!assignment?.help}
                    >
                      {assignment?.help || assignment?.stage}
                    </span>
                    {" · "}
                    {booking.provider_code}
                    {" · "}
                    {assignment?.payment}
                    {" · "}
                    {assignment?.updated && (
                      <time
                        dateTime={assignment.updated}
                        title={when(assignment.updated)}
                      >
                        {elapsed(assignment.updated)}
                      </time>
                    )}
                  </p>
                );
              })}
              <button className="light" onClick={() => openBookings("release")}>
                {t("Open release queue", "ਰਿਹਾਈ ਦੀ ਕਤਾਰ ਖੋਲ੍ਹੋ")}
              </button>
            </article>
          </>
        )}
        {(page === "Home" || page === "Finance") && financial && (
          <section aria-labelledby="finance-summary">
            <h2 id="finance-summary">{t("Financial summary", "ਵਿੱਤੀ ਸਾਰ")}</h2>
            <div className="surface-table">
              <table>
                <thead>
                  <tr>
                    <th scope="col">{t("Account", "ਖਾਤਾ")}</th>
                    <th scope="col">{t("Amount · simulation", "ਰਕਮ · ਪਰਖ")}</th>
                  </tr>
                </thead>
                <tbody>
                  {metrics.map(([label, value]) => (
                    <tr key={label}>
                      <th scope="row">{label}</th>
                      <td className="monetary">{money(value)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}
        {page === "Collections" && financial && (
          <Collections data={info} send={api} pa={pa} />
        )}
        {info.pilot12 && page === "ProviderPayouts" && (m || provider) && (
          <PayoutWorkspace data={info} manager={m} send={pilotSend} pa={pa} />
        )}
        {info.pilot12 && page === "Coverage" && (m || client) && (
          <PlaceWorkspace data={info} manager={m} send={pilotSend} pa={pa} />
        )}
        {page === "Bookings" && (
          <>
            {m && (
              <div className="booking-filters">
                <label>
                  {t("Show bookings", "ਬੁਕਿੰਗਾਂ ਵੇਖੋ")}
                  <select
                    value={bookingScope}
                    onChange={(event) => setBookingScope(event.target.value)}
                  >
                    <option value="all">
                      {t("All bookings", "ਸਾਰੀਆਂ ਬੁਕਿੰਗਾਂ")}
                    </option>
                    <option value="active">
                      {t("Active assignments", "ਚੱਲ ਰਹੇ ਕੰਮ")}
                    </option>
                    <option value="release">
                      {t("Release and assistance", "ਰਿਹਾਈ ਅਤੇ ਸਹਾਇਤਾ")}
                    </option>
                  </select>
                </label>
                <label>
                  {t(
                    "Search by booking, service or participant ID",
                    "ਬੁਕਿੰਗ, ਸੇਵਾ ਜਾਂ ਮੈਂਬਰ ਆਈਡੀ ਨਾਲ ਲੱਭੋ",
                  )}
                  <input
                    type="search"
                    value={bookingSearch}
                    onChange={(event) => setBookingSearch(event.target.value)}
                  />
                </label>
              </div>
            )}
            {!m && bookingScope !== "all" && (
              <button className="light" onClick={() => openBookings("all")}>
                {t("Show booking history", "ਬੁਕਿੰਗਾਂ ਦਾ ਇਤਿਹਾਸ ਵੇਖੋ")}
              </button>
            )}
            {!m && <p>{notice}</p>}
            {!visibleBookings.length && (
              <article>
                {bookingScope === "release"
                  ? t(
                      "No assignments in the release queue.",
                      "ਰਿਹਾਈ ਦੀ ਕਤਾਰ ਵਿੱਚ ਕੋਈ ਕੰਮ ਨਹੀਂ ਹੈ।",
                    )
                  : t("No bookings to show.", "ਦਿਖਾਉਣ ਲਈ ਕੋਈ ਬੁਕਿੰਗ ਨਹੀਂ ਹੈ।")}
              </article>
            )}
            {visibleBookings.map((b: Row) => (
              <article key={b.id}>
                <Journey booking={b} assignment={dispatch.get(b.id)} pa={pa} />
                <small>
                  {b.status} · {b.id.slice(0, 8)}
                </small>
                <h2>
                  {b.title} · {money(b.total)}
                </h2>
                <p>
                  {b.kind && (
                    <>
                      {b.kind} · {b.minutes} minutes ·{" "}
                    </>
                  )}
                  {when(b.starts)} · {b.client_code} / {b.provider_code}
                </p>
                <p>
                  Provider {money(b.fee)} · Company {money(b.charge)}
                </p>
                {client &&
                  dispatch.get(b.id)?.payment === "Verified Simulation" && (
                    <a
                      download={"LongLiv-" + b.id + ".txt"}
                      href={
                        "data:text/plain;charset=utf-8," +
                        encodeURIComponent(
                          [
                            t("LongLiv · SIMULATION ONLY", "ਲੌਂਗਲਿਵ · ਕੇਵਲ ਪਰਖ"),
                            b.id,
                            b.title,
                            when(b.starts),
                            t("Fee", "ਫ਼ੀਸ") + " " + money(b.fee),
                            t("Company charge", "ਕੰਪਨੀ ਦਾ ਚਾਰਜ") +
                              " " +
                              money(b.charge),
                            t("Total", "ਕੁੱਲ") + " " + money(b.total),
                          ].join("\n"),
                        )
                      }
                    >
                      {t("Download simulated receipt", "ਪਰਖ ਰਸੀਦ ਡਾਊਨਲੋਡ ਕਰੋ")}
                    </a>
                  )}
                {info.pilot12 && (
                  <DispatchControls
                    assignment={info.dispatch.find(
                      (row: Row) => row.booking === b.id,
                    )}
                    booking={b}
                    provider={provider}
                    manager={m}
                    send={pilotSend}
                  />
                )}
                <div className="row">
                  {b.sample && (
                    <div>
                      <p>
                        {b.laboratory} · {t("Simulation only", "ਸਿਰਫ਼ ਪਰਖ")} ·{" "}
                        {b.sample}
                      </p>
                      {b.custody.map((item: Row) => (
                        <p key={item.stage}>
                          {item.stage} · {when(item.recorded)}
                        </p>
                      ))}
                      {provider &&
                        b.status === "Working" &&
                        !b.custody.length &&
                        act(
                          "collect_sample",
                          t("Record collection", "ਨਮੂਨਾ ਦਰਜ ਕਰੋ"),
                          b.id,
                        )}
                      {provider &&
                        b.status === "Working" &&
                        b.custody.length === 1 &&
                        act(
                          "handover_sample",
                          t("Record handover", "ਲੈਬ ਨੂੰ ਸੌਂਪਣਾ ਦਰਜ ਕਰੋ"),
                          b.id,
                        )}
                    </div>
                  )}
                  {client &&
                    info.locations
                      ?.filter((point: Row) => point.booking === b.id)
                      .map((point: Row) => (
                        <div key={b.id}>
                          <p>
                            {point.stale
                              ? t("Stale position", "ਪੁਰਾਣਾ ਟਿਕਾਣਾ")
                              : t("Provider location", "ਪ੍ਰਦਾਤਾ ਦਾ ਟਿਕਾਣਾ")}{" "}
                            · {when(point.recorded)} ±{point.accuracy} m
                          </p>
                          <CoverageMap
                            pa={pa}
                            locations={[
                              {
                                lat: point.lat,
                                lon: point.lon,
                                code: b.provider_code,
                                stale: point.stale,
                              },
                            ]}
                          />
                        </div>
                      ))}
                  {client && b.status === "Accepted" && (
                    <Checkout data={info} send={api} pa={pa} b={b} />
                  )}
                  {client &&
                    b.status === "Review" &&
                    act("confirm", "Confirm completion", b.id)}
                  {b.status === "Confirmed" && info.signals.includes(b.id) && (
                    <small>Payout requested</small>
                  )}
                  {provider &&
                    !info.pilot12 &&
                    b.status === "Confirmed" &&
                    !info.signals.includes(b.id) &&
                    act("payout_signal", "Request payout", b.id)}
                  {provider && b.status === "Requested" && (
                    <>
                      {act("accept", "Accept", b.id)}
                      {act("reject", "Reject", b.id)}
                    </>
                  )}
                  {provider &&
                    b.status === "Paid" &&
                    (!info.pilot12 ||
                      info.dispatch.some(
                        (row: Row) =>
                          row.booking === b.id && row.stage === "Arrived",
                      )) &&
                    act("start", "Start service", b.id)}
                  {provider &&
                    b.status === "Working" &&
                    (!b.sample || b.custody.length === 2) &&
                    act("finish", "Finish service", b.id)}
                  {!m && ["Requested", "Accepted"].includes(b.status) && (
                    <>
                      {act("cancel", "Cancel", b.id)}
                      {client &&
                        form(
                          "reschedule",
                          field("starts", "New time", "datetime-local"),
                          "Reschedule",
                          { id: b.id },
                        )}
                    </>
                  )}
                  {m &&
                    (info.pilot12
                      ? b.status === "Paid"
                      : ["Confirmed", "Paid"].includes(b.status)) &&
                    !info.requests.some((x: Row) => x.booking === b.id) &&
                    form(
                      "request",
                      null,
                      b.status === "Paid" ? "Request refund" : "Request payout",
                      {
                        id: b.id,
                        kind: b.status === "Paid" ? "Refund" : "Payout",
                        value: "Booking settlement",
                      },
                    )}
                </div>
                <details>
                  <summary>Activity</summary>
                  {info.events
                    .filter((a: Row) => a.booking === b.id)
                    .map((a: Row) => (
                      <p key={a.id}>
                        {when(a.created)} · {a.status}
                      </p>
                    ))}
                </details>
                {!m && (
                  <details>
                    <summary>Messages, rating and support</summary>
                    {info.messages
                      .filter((x: Row) => x.booking === b.id)
                      .map((x: Row, i: number) => (
                        <p key={i}>
                          {x.mine ? "You" : "Participant"} ·{" "}
                          <bdi translate="no">{x.body}</bdi>
                        </p>
                      ))}
                    {form("message", field("value", "Message"), "Send", {
                      id: b.id,
                    })}
                    {form(
                      "complain",
                      field("value", "Complaint"),
                      "Request human review",
                      { id: b.id },
                    )}
                    {client &&
                      !b.stars &&
                      ["Confirmed", "Released"].includes(b.status) &&
                      form(
                        "rate",
                        <select name="value">
                          {[5, 4, 3, 2, 1].map((x) => (
                            <option key={x}>{x}</option>
                          ))}
                        </select>,
                        "Rate",
                        { id: b.id },
                      )}
                  </details>
                )}
              </article>
            ))}
          </>
        )}

        {page === "Team" && (
          <>
            <article className="operations-map">
              <div>
                <h2>{t("Provider locations", "ਪ੍ਰਦਾਤਾਵਾਂ ਦੇ ਟਿਕਾਣੇ")}</h2>
                <p>
                  {t(
                    "Locations appear only during authorised sharing. Grey markers are stale.",
                    "ਟਿਕਾਣੇ ਸਿਰਫ਼ ਮਨਜ਼ੂਰ ਸਾਂਝ ਦੌਰਾਨ ਦਿਸਦੇ ਹਨ। ਸਲੇਟੀ ਨਿਸ਼ਾਨ ਪੁਰਾਣੇ ਹਨ।",
                  )}
                </p>
                <label>
                  {t("Search providers", "ਪ੍ਰਦਾਤਾ ਲੱਭੋ")}
                  <input
                    type="search"
                    value={term}
                    onChange={(event) => T(event.target.value)}
                  />
                </label>
              </div>
              <CoverageMap
                pa={pa}
                locations={info.locations.flatMap((loc: Row) => {
                  const member = members.find(
                    (row: Row) => row.id === loc.provider,
                  );
                  return member
                    ? [
                        {
                          lat: Number(loc.lat),
                          lon: Number(loc.lon),
                          code: member.code,
                          stale: !!loc.stale,
                        },
                      ]
                    : [];
                })}
              />
            </article>
            <div className="grid">
              {members.map((a: Row) => {
                const loc = info.locations.find(
                  (l: Row) => l.provider === a.id,
                );
                return (
                  <article key={a.id}>
                    <small>
                      {a.code} · {a.state}
                    </small>
                    <h2>
                      <bdi translate="no">{a.name}</bdi>
                    </h2>
                    <p>
                      {a.title} · {money(a.fee)}
                    </p>
                    <p>
                      {loc
                        ? (loc.stale ? "Stale · " : "") +
                          loc.lat +
                          ", " +
                          loc.lon +
                          " ±" +
                          loc.accuracy +
                          " m " +
                          when(loc.recorded)
                        : "No location shared"}
                    </p>
                    {a.verified
                      ? "Prototype approval only"
                      : !a.agreed
                        ? "Agreement pending"
                        : form(
                            "verify",
                            <>
                              <label>
                                <input
                                  required
                                  type="checkbox"
                                  name="review"
                                  value="category_checked"
                                />{" "}
                                {reviewRequirement(serviceName(a.title))} ·
                                Prototype approval only. No real documents or
                                professional credentials are verified.
                              </label>
                            </>,
                            "Approve for testing",
                            { id: a.id, service: a.service },
                          )}
                  </article>
                );
              })}
              {info.people.map((x: Row) => (
                <article key={x.id}>
                  <small>
                    {x.code} · {x.role}
                  </small>
                  <h2>{x.name}</h2>
                  {x.masked && (
                    <details>
                      <summary>{x.masked} · Audited disclosure</summary>
                      {form(
                        "disclose",
                        <select name="value">
                          <option>Support escalation</option>
                          <option>Emergency safety</option>
                        </select>,
                        "Reveal for support",
                        { id: x.id },
                      )}
                    </details>
                  )}
                  {superuser &&
                    ["provider", "client"].includes(x.role) &&
                    act("suspend", x.active ? "Suspend" : "Reactivate", x.id)}
                </article>
              ))}
            </div>
          </>
        )}
        {page === "Finance" && financial && (
          <>
            <a
              download="longliv-simulation.csv"
              href={
                "data:text/csv;charset=utf-8," +
                encodeURIComponent(
                  "Simulation reference,Date,Debit,Credit,Paise\n" +
                    info.journal
                      .map((a: Row) =>
                        [a.ref, a.created, a.debit, a.credit, a.amount].join(
                          ",",
                        ),
                      )
                      .join("\n"),
                )
              }
            >
              Download simulated journal · CSV
            </a>
            <article>
              <h2>New joint request</h2>
              {form(
                "request",
                <>
                  <select name="kind">
                    {[
                      "Expense",
                      "Withdrawal",
                      "Distribution",
                      "Beneficiary",
                      "Adjustment",
                    ].map((x) => (
                      <option key={x}>{x}</option>
                    ))}
                  </select>
                  {field("amount", "Value or limit ₹", "number")}
                  {field("value", "Reason · no bank details")}
                </>,
                "Request approval",
              )}
            </article>
            {info.requests.map((a: Row) => (
              <article key={a.id}>
                <small>
                  {a.checker ? "Settled · simulation" : "Pending"} ·{" "}
                  {a.id.slice(0, 8)}
                </small>
                <h2>
                  {a.kind} · {money(a.amount)}
                </h2>
                <bdi translate="no">{a.memo}</bdi> · {when(a.created)}
                {!a.checker &&
                  (a.maker === info.me.id ? (
                    <p>Waiting for your partner</p>
                  ) : (
                    act("approve", "Approve simulation", a.id)
                  ))}
              </article>
            ))}
          </>
        )}
        {page === "Support" && (
          <>
            <p>{notice}</p>
            {info.complaints.map((a: Row) => (
              <article key={a.id}>
                <bdi translate="no">{a.body}</bdi> ·{" "}
                {a.resolved ? "Resolved" : "Open"}
                {m && !a.resolved && act("resolve", "Resolve", a.id)}
              </article>
            ))}
            {(m
              ? info.people.filter((a: Row) =>
                  info.messages.some((b: Row) => b.owner === a.id),
                )
              : [info.me]
            ).map((a: Row) => (
              <article key={a.id}>
                <h2>{m ? a.code : "Company support"}</h2>
                {info.messages
                  .filter((x: Row) => x.owner === a.id)
                  .map((x: Row, i: number) => (
                    <p key={i}>
                      {x.mine ? "You" : "Reply"} ·{" "}
                      <bdi translate="no">{x.body}</bdi>
                    </p>
                  ))}
                {form("support", field("value", "Message"), "Send", {
                  id: a.id,
                })}
              </article>
            ))}
          </>
        )}
        {page === "Assistant" && (
          <article>
            <small>
              {t(
                "Deterministic · Read only · Live data",
                "ਨਿਯਮ ਅਧਾਰਿਤ · ਕੇਵਲ ਪੜ੍ਹਨ ਲਈ · ਮੌਜੂਦਾ ਡਾਟਾ",
              )}
            </small>
            {m && (
              <section>
                <h2>{t("Bookings by service", "ਸੇਵਾ ਅਨੁਸਾਰ ਬੁਕਿੰਗਾਂ")}</h2>
                {info.services.map((row: Row) => (
                  <p key={row.id}>
                    {serviceName(row.title)} ·{" "}
                    {
                      info.bookings.filter(
                        (b: Row) =>
                          serviceName(b.title) === serviceName(row.title),
                      ).length
                    }
                  </p>
                ))}
                <p>
                  {t("Release queue", "ਰਿਹਾਈ ਦੀ ਕਤਾਰ")} · {releaseQueue.length}
                </p>
              </section>
            )}
            {form(
              "assistant",
              <select name="value">
                {skills
                  .filter(
                    ([n, s]) =>
                      allowed(role, s) &&
                      !info.config.disabled_skills.includes(n),
                  )
                  .map(([n]) => (
                    <option key={n}>{n}</option>
                  ))}
              </select>,
              m ? "Ask ATLAS" : "Ask LIVA",
            )}
            <h2 aria-live="polite">{reply}</h2>
          </article>
        )}
        {page === "Alerts" &&
          info.alerts.map((a: Row) => (
            <article key={a.id}>
              {when(a.created)} · {a.event}
            </article>
          ))}
        {page === "System" && superuser && (
          <>
            <article>
              <small>Database connected · authenticated</small>
              {act(
                "toggle",
                info.config.bookings_open
                  ? "Pause new bookings"
                  : "Resume bookings",
              )}
              <details>
                <summary>Manage skills</summary>
                {skills.map(([n]) => (
                  <div key={n}>
                    {act(
                      "skill",
                      (info.config.disabled_skills.includes(n)
                        ? "Enable "
                        : "Disable ") + n,
                      undefined,
                      n,
                    )}
                  </div>
                ))}
              </details>
            </article>
            <article>
              <h2>Benipal Laboratory</h2>
              {form(
                "lab",
                <>
                  <select name="value">
                    <option>Blood</option>
                    <option>Urine</option>
                  </select>
                  {field("amount", "Pickup fee ₹", "number")}
                </>,
                "Record simulation",
              )}
              {info.lab.map((a: Row) => (
                <p key={a.id}>
                  {a.sample} · {money(a.fee)} · {money(a.amount)} for {a.owner}
                </p>
              ))}
            </article>
            <article>
              <h2>Management access</h2>
              <button className="light" onClick={() => api("admin_identities")}>
                Review management invitations
              </button>
              {identityAdmin?.seat && (
                <button
                  className="light"
                  onClick={() =>
                    identityAction(
                      identityAdmin.seat.id,
                      identityAdmin.seat.active
                        ? "suspend_seat"
                        : "restore_seat",
                    )
                  }
                >
                  {identityAdmin.seat.active
                    ? "Suspend Admin seat"
                    : "Restore Admin seat"}
                </button>
              )}
              {identityAdmin?.identities.map((entry: Row) => (
                <div key={entry.subject || entry.email}>
                  <p>
                    <bdi translate="no">{entry.email}</bdi> · {entry.state}
                  </p>
                  {entry.state === "pending" && (
                    <button
                      onClick={() => identityAction(entry.subject, "approve")}
                    >
                      Approve Admin identity
                    </button>
                  )}
                  {entry.state === "approved" && (
                    <button
                      onClick={() => identityAction(entry.subject, "suspend")}
                    >
                      Suspend Admin identity
                    </button>
                  )}
                  {entry.state === "suspended" && (
                    <button
                      onClick={() => identityAction(entry.subject, "restore")}
                    >
                      Restore Admin identity
                    </button>
                  )}
                  {entry.subject && entry.state !== "revoked" && (
                    <button
                      className="light"
                      onClick={() => identityAction(entry.subject, "revoke")}
                    >
                      Revoke Admin identity
                    </button>
                  )}
                </div>
              ))}
              <h2>Security audit</h2>
              {info.audit.map((a: Row) => (
                <p key={a.id}>
                  {when(a.created)} · {a.op} · {a.actor.slice(0, 8)} {a.reason}
                </p>
              ))}
            </article>
          </>
        )}
      </div>
    </div>
  );
  const identityAction = (id: string, value: string) => {
    if (
      confirm(
        t(
          "Confirm management access change?",
          "ਪ੍ਰਬੰਧਕੀ ਪਹੁੰਚ ਵਿੱਚ ਤਬਦੀਲੀ ਪੱਕੀ ਕਰੀਏ?",
        ),
      )
    )
      void api("admin_control", { id, value });
  };
  const action: Row = {
    mfa_verify: t("Verify authenticator", "ਪ੍ਰਮਾਣਕ ਕੋਡ ਤਸਦੀਕ ਕਰੋ"),
    mfa_enroll: t("Set up your authenticator", "ਆਪਣਾ ਪ੍ਰਮਾਣਕ ਸੈੱਟ ਕਰੋ"),
    email_send: t("Send email code", "ਈਮੇਲ ਕੋਡ ਭੇਜੋ"),
    email_verify: t("Verify email code", "ਈਮੇਲ ਕੋਡ ਤਸਦੀਕ ਕਰੋ"),
    login: t("Sign in", "ਸਾਈਨ ਇਨ"),
    register: t("Create account", "ਖਾਤਾ ਬਣਾਓ"),
    reset: t("Send reset link", "ਲਿੰਕ ਭੇਜੋ"),
    password: t("Save new password", "ਨਵਾਂ ਪਾਸਵਰਡ ਸੰਭਾਲੋ"),
  };
  return (
    <Localized pa={pa}>
      <main
        data-large={large}
        lang={pa ? "pa" : "en"}
        className={m ? "is-management" : undefined}
      >
        <a className="skip-link" href="#main-content">
          {t("Skip to content", "ਸਿੱਧੇ ਸਮੱਗਰੀ ਤੇ ਜਾਓ")}
        </a>
        <header>
          <a
            className="brand-lockup"
            href={m ? "/management" : "/"}
            aria-label={m ? "LL Management home" : "LongLiv Assist home"}
          >
            <img
              className="brand-symbol"
              src={
                m ? "/brand/management-icon.webp" : "/brand/assist-icon.webp"
              }
              alt=""
            />
            <img
              className="brand-wordmark"
              src={
                m
                  ? "/brand/management-wordmark.webp"
                  : "/brand/assist-wordmark.webp"
              }
              alt={m ? "LL Management" : "LongLiv Assist"}
            />
          </a>
          <div className="row">
            <button
              className="light"
              aria-pressed={large}
              aria-label={t("Large text", "ਵੱਡੇ ਅੱਖਰ")}
              onClick={() => {
                localStorage.setItem("ll-large", large ? "no" : "yes");
                setLarge(!large);
              }}
            >
              {large ? "A−" : "A+"}
            </button>
            <button className="light" onClick={() => P(!pa)}>
              {pa ? "English" : "ਪੰਜਾਬੀ"}
            </button>
            {info && (
              <button aria-label="Logout" onClick={() => api("logout")}>
                <LogOut size={18} />
              </button>
            )}
          </div>
        </header>
        {(msg || busy) && (
          <aside role="status">
            {busy ? t("Connecting…", "ਜੁੜ ਰਿਹਾ ਹੈ…") : msg}
          </aside>
        )}
        <div id="main-content" tabIndex={-1}>
          {info ? (
            dashboard
          ) : !m && !authOpen ? (
            <PilotLanding
              pa={pa}
              openAuth={(selected, provider) => {
                S(selected || "");
                if (selected)
                  sessionStorage.setItem("longliv-selected-service", selected);
                W(provider ? "provider" : "client");
                M(provider && verifiedMail ? "register" : "login");
                setAuthOpen(true);
              }}
            />
          ) : (
            <div className="welcome">
              {hero}
              {unconfigured ? (
                <article className="login">
                  <small>PROTOTYPE 1.3</small>
                  <h2>{t("Staging is offline", "ਸਰਵਰ ਬੰਦ ਹੈ")}</h2>
                  <p>
                    {t(
                      "Sign-in and bookings are paused until the staging database is connected.",
                      "ਡਾਟਾਬੇਸ ਜੁੜਨ ਤੱਕ ਸਾਈਨ ਇਨ ਅਤੇ ਬੁਕਿੰਗਾਂ ਬੰਦ ਹਨ।",
                    )}
                  </p>
                  <button onClick={() => location.reload()}>Retry</button>
                </article>
              ) : (
                <article className="login">
                  <small>
                    <ShieldCheck size={17} />{" "}
                    {m ? "INVITATION ONLY" : t("SECURE ACCESS", "ਸੁਰੱਖਿਅਤ ਪਹੁੰਚ")}
                  </small>
                  <h2>
                    {mode === "login"
                      ? t("Welcome back", "ਜੀ ਆਇਆਂ ਨੂੰ")
                      : action[mode]}
                  </h2>
                  {!m && service && (
                    <p>
                      {t("Selected service", "ਚੁਣੀ ਹੋਈ ਸੇਵਾ")} ·{" "}
                      {titles[list.indexOf(service)]}
                    </p>
                  )}
                  {!m && mode === "register" && (
                    <div className="row">
                      {["client", "provider"].map((x) => (
                        <button
                          key={x}
                          className={workspace === x ? "" : "light"}
                          onClick={() => W(x)}
                        >
                          {x === "client"
                            ? t("Client", "ਗਾਹਕ")
                            : t("Service provider", "ਸੇਵਾ ਪ੍ਰਦਾਤਾ")}
                        </button>
                      ))}
                    </div>
                  )}
                  {mode === "mfa_enroll" && (
                    <p>
                      {t(
                        "Add a verification code in your authenticator app to finish management access.",
                        "ਪ੍ਰਬੰਧਕੀ ਪਹੁੰਚ ਪੂਰੀ ਕਰਨ ਲਈ ਆਪਣੀ ਪ੍ਰਮਾਣਕ ਐਪ ਵਿੱਚ ਤਸਦੀਕੀ ਕੋਡ ਸ਼ਾਮਲ ਕਰੋ।",
                      )}
                    </p>
                  )}
                  {mode === "mfa_verify" && setupCode && (
                    <figure>
                      <img
                        src={setupCode}
                        width={176}
                        height={176}
                        alt={t(
                          "Scan with your authenticator app",
                          "ਆਪਣੀ ਪ੍ਰਮਾਣਕ ਐਪ ਨਾਲ ਸਕੈਨ ਕਰੋ",
                        )}
                      />
                      <figcaption>
                        {t(
                          "Scan this code in your authenticator app, then enter its six-digit code.",
                          "ਕੋਡ ਨੂੰ ਆਪਣੀ ਪ੍ਰਮਾਣਕ ਐਪ ਨਾਲ ਸਕੈਨ ਕਰੋ, ਫਿਰ ਛੇ ਅੰਕਾਂ ਦਾ ਕੋਡ ਭਰੋ।",
                        )}
                      </figcaption>
                    </figure>
                  )}
                  {mode === "mfa_verify" && (
                    <p>
                      {t(
                        "Enter the six-digit code from your authenticator app.",
                        "ਆਪਣੀ ਪ੍ਰਮਾਣਕ ਐਪ ਤੋਂ ਛੇ ਅੰਕਾਂ ਦਾ ਕੋਡ ਭਰੋ।",
                      )}
                    </p>
                  )}
                  {mode === "register" && workspace === "provider" && (
                    <CoverageReference pa={pa} collapsible />
                  )}
                  {form(
                    mode,
                    <>
                      {mode !== "password" &&
                        mode !== "mfa_verify" &&
                        mode !== "mfa_enroll" &&
                        field("email", t("Email", "ਈਮੇਲ"), "email")}
                      {m && mode === "mfa_verify" && (
                        <label>
                          {t("Authenticator code", "ਪ੍ਰਮਾਣਕ ਐਪ ਦਾ ਛੇ ਅੰਕਾਂ ਦਾ ਕੋਡ")}
                          <input
                            name="otp"
                            autoComplete="one-time-code"
                            inputMode="numeric"
                            required
                            pattern="[0-9]{6}"
                            maxLength={6}
                            autoFocus
                          />
                        </label>
                      )}
                      {mode === "email_verify" && (
                        <label>
                          {t("Email code", "ਈਮੇਲ ਕੋਡ")}
                          <input
                            name="emailCode"
                            required
                            autoComplete="one-time-code"
                            inputMode="numeric"
                            maxLength={6}
                            pattern="[0-9]{6}"
                          />
                        </label>
                      )}
                      {mode !== "email_send" &&
                        mode !== "email_verify" &&
                        mode !== "reset" &&
                        mode !== "mfa_verify" &&
                        mode !== "mfa_enroll" &&
                        field(
                          "password",
                          t("Password", "ਪਾਸਵਰਡ") +
                            (mode === "register" ? " · 12+" : ""),
                          "password",
                        )}
                    </>,
                    action[mode],
                  )}
                  {mode === "login" && (
                    <form method="post" action="/auth/start">
                      {process.env.NEXT_PUBLIC_PILOT13_READY === "1" && (
                        <button
                          type="button"
                          className="light"
                          onClick={() => M("email_send")}
                        >
                          {t(
                            "Sign in with an email code",
                            "ਈਮੇਲ ਕੋਡ ਨਾਲ ਸਾਈਨ ਇਨ ਕਰੋ",
                          )}
                        </button>
                      )}
                      <input
                        type="hidden"
                        name="workspace"
                        value={m ? "management" : "public"}
                      />
                      {process.env.NEXT_PUBLIC_GOOGLE_TESTED === "1" && (
                        <button className="google-sign-in" disabled={busy}>
                          <img
                            src="/brand/google.svg"
                            width={20}
                            height={20}
                            alt=""
                          />
                          <span>
                            {t("Continue with Google", "ਗੂਗਲ ਨਾਲ ਜਾਰੀ ਰੱਖੋ")}
                          </span>
                        </button>
                      )}
                    </form>
                  )}
                  {!m && mode !== "password" && (
                    <button className="link" onClick={() => setAuthOpen(false)}>
                      {t("Back to services", "ਸੇਵਾਵਾਂ ਵੱਲ ਵਾਪਸ ਜਾਓ")}
                    </button>
                  )}
                  <div className="row">
                    {mode === "login" ? (
                      verifiedMail && (
                        <>
                          {!m && (
                            <button
                              className="link"
                              onClick={() => M("register")}
                            >
                              {action.register}
                            </button>
                          )}
                          <button className="link" onClick={() => M("reset")}>
                            {t("Forgot password?", "ਪਾਸਵਰਡ ਭੁੱਲ ਗਏ?")}
                          </button>
                        </>
                      )
                    ) : (
                      <button
                        className="link"
                        onClick={() =>
                          mode.startsWith("mfa_")
                            ? void api("mfa_cancel")
                            : M("login")
                        }
                      >
                        {mode.startsWith("mfa_")
                          ? t("Back to sign in", "ਸਾਈਨ ਇਨ ਵੱਲ ਵਾਪਸ ਜਾਓ")
                          : action.login}
                      </button>
                    )}
                  </div>
                </article>
              )}
            </div>
          )}
        </div>
        {info && (
          <button
            className="link"
            onClick={() => {
              if (
                confirm(
                  t(
                    "End all sessions and stop your shift?",
                    "ਕੀ ਸਾਰੇ ਸੈਸ਼ਨ ਅਤੇ ਸ਼ਿਫ਼ਟ ਬੰਦ ਕਰੀਏ?",
                  ),
                )
              )
                void api("revoke");
            }}
          >
            {t("Sign out everywhere", "ਸਾਰੇ ਡਿਵਾਈਸਾਂ ਤੋਂ ਸਾਈਨ ਆਊਟ ਕਰੋ")}
          </button>
        )}
        <footer>
          {t(
            "Staging 1.3 · All payments are simulated",
            "ਪਰਖ 1.3 · ਸਾਰੇ ਭੁਗਤਾਨ ਸਿਰਫ਼ ਪਰਖ ਲਈ ਹਨ",
          )}
        </footer>
      </main>
    </Localized>
  );
}
