"use client";
import { Localized, punjabi } from "./locale/translate";
import { useState, useEffect, useRef } from "react";
import {
  ArrowLeftRight,
  HeartHandshake,
  Stethoscope,
  Car,
  KeyRound,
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
import { PilotLanding } from "./pilot/landing";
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
const list = [
  "Day Care Helper",
  "Physiotherapy",
  "Driver with taxi",
  "Driver only",
];
const checks = [
  "Aadhaar Card",
  "PAN Card",
  "Blank cheque • unsigned only",
  "Notary-attested mishap affidavit",
  "Experience letter",
  "Applicable professional qualifications / licence",
];
const icons = [HeartHandshake, Stethoscope, Car, KeyRound];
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
  const [identityAdmin, setIdentityAdmin] = useState<Row>();
  const [authOpen, setAuthOpen] = useState(false);
  const sequence = useRef(0),
    pending = useRef(false);
  const t = (en: string, punjabi: string) => (pa ? punjabi : en);
  const titles = pa
    ? ["ਦਿਨ ਦੀ ਦੇਖਭਾਲ", "ਫਿਜ਼ੀਓਥੈਰੇਪੀ", "ਟੈਕਸੀ ਸਮੇਤ ਡਰਾਈਵਰ", "ਸਿਰਫ਼ ਡਰਾਈਵਰ"]
    : list;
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
      if (payload.notice) {
        M("login");
        E(payload.notice);
        return;
      }
      I(payload);
      if (!quiet && op !== "login") E(t("Saved", "ਸੰਭਾਲਿਆ"));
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
      if (prompt === "otp" || prompt === "reset" || prompt === "recover") {
        M(
          prompt === "otp"
            ? "oauth_otp"
            : prompt === "reset"
              ? "password"
              : "reset",
        );
        setAuthOpen(true);
        return;
      }
      if (prompt !== "signed-in") {
        setAuthOpen(true);
        E(
          prompt === "approval"
            ? t(
                "Google identity submitted. Wait for Super Admin approval.",
                "ਗੂਗਲ ਪਛਾਣ ਭੇਜ ਦਿੱਤੀ ਹੈ। ਮੁੱਖ ਪ੍ਰਬੰਧਕ ਦੀ ਮਨਜ਼ੂਰੀ ਦੀ ਉਡੀਕ ਕਰੋ।",
              )
            : t(
                "Google sign-in did not finish. Try again or sign in by email.",
                "ਗੂਗਲ ਸਾਈਨ ਇਨ ਪੂਰਾ ਨਹੀਂ ਹੋਇਆ। ਮੁੜ ਕੋਸ਼ਿਸ਼ ਕਰੋ ਜਾਂ ਈਮੇਲ ਨਾਲ ਸਾਈਨ ਇਨ ਕਰੋ।",
              ),
        );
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
      <svg viewBox="0 0 220 260" aria-hidden="true">
        <g fill="none" stroke="currentColor" strokeWidth="2">
          {[
            0, 25, 50, 75, 100, 125, 150, 175, 200, 225, 250, 275, 300, 325,
          ].map((a) => (
            <path
              key={a}
              transform={"rotate(" + a + " 110 130)"}
              d="M110 130Q40 70 110 12Q180 70 110 130Z"
            />
          ))}
        </g>
      </svg>
    </section>
  );
  const role = info?.me.role,
    client = role === "client",
    provider = role === "provider",
    superuser = role === "super",
    p = info?.providers[0];
  const sections: any[] = [
    ["Home", t("Overview", "ਮੁੱਖ"), Leaf],
    ["Bookings", t("Bookings", "ਬੁਕਿੰਗਾਂ"), CalendarDays],
    ...(m
      ? [
          ["Team", t("Operations", "ਸੰਚਾਲਨ"), Users],
          ["Finance", t("Finance", "ਵਿੱਤ"), Wallet],
          ["Collections", t("UPI & closing", "ਯੂਪੀਆਈ ਅਤੇ ਹਿਸਾਬ"), ArrowLeftRight],
        ]
      : [["Profile", t("Profile", "ਪ੍ਰੋਫ਼ਾਈਲ"), Users]]),
    ["Support", t("Support", "ਸਹਾਇਤਾ"), MessageCircle],
    ["Assistant", m ? "ATLAS" : "LIVA", Sparkles],
    ["Alerts", t("Alerts", "ਸੂਚਨਾਵਾਂ"), Bell],
    ...(superuser ? [["System", t("System", "ਸਿਸਟਮ"), Settings]] : []),
  ];
  if (info?.pilot12) {
    if (m || provider)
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
          ["Released", sum(info.payouts)],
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
      (!service || a.title === service) &&
      [a.code, a.name, a.title, punjabi(a.title)]
        .join(" ")
        .toLowerCase()
        .includes(term.toLowerCase()),
  );
  const dashboard = info && (
    <>
      <nav>
        {sections.map(([key, title, Icon]) => (
          <button
            key={key}
            aria-current={page === key}
            onClick={() => {
              G(key);
              E("");
            }}
          >
            <Icon size={19} />
            {title}
          </button>
        ))}
      </nav>
      <div className="intro">
        <div>
          <small>
            TEST · {role === "provider" ? "DAY CARE" : role.toUpperCase()}　/　
            {info.me.code}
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
      {page === "Home" && client && (
        <>
          <div className="grid">
            {icons.map((Icon, i) => (
              <button
                className="tile"
                aria-pressed={service === list[i]}
                key={i}
                onClick={() => S(service === list[i] ? "" : list[i])}
              >
                <Icon />
                {titles[i]}
              </button>
            ))}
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
                "No approved test providers yet. Complete a provider agreement and request a test review.",
                "ਹਾਲੇ ਕੋਈ ਪ੍ਰਦਾਤਾ ਮਨਜ਼ੂਰ ਨਹੀਂ। ਪਹਿਲਾਂ ਸੇਵਾ ਸਮਝੌਤਾ ਪੂਰਾ ਕਰੋ ਅਤੇ ਪਰਖ ਲਈ ਤਸਦੀਕ ਦੀ ਬੇਨਤੀ ਕਰੋ।",
              )}
            </article>
          )}
          <div className="grid">
            {members.map((a: Row) => (
              <article key={a.id}>
                <small>
                  <ShieldCheck size={16} /> {t("Test approval", "ਟੈਸਟ ਮਨਜ਼ੂਰੀ")} ·{" "}
                  {a.state}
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
                <h2>{money(a.fee * 1.2)} / hour</h2>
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
                      {field(
                        "starts",
                        t("Appointment", "ਮੁਲਾਕਾਤ"),
                        "datetime-local",
                      )}
                      {info.pilot12 &&
                        [
                          "pickup",
                          ...(["Driver only", "Driver with taxi"].includes(
                            a.title,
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
                      money(a.fee * 1.2),
                    { id: a.id, amount: a.fee, confirm: "yes" },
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
                <h2>Day Care</h2>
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
                      "Hourly fee ₹",
                      "number",
                      p && p.fee / 100,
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
                  <h2>Verification · {p.verified ? "Approved" : "Pending"}</h2>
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
            <small>Day Care</small>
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
      {(page === "Home" || page === "Finance") && m && (
        <>
          <section className="summary">
            <small>LIVE DATABASE · SIMULATED MONEY</small>
            <h2>
              {info.bookings.length} bookings　·　
              {
                info.providers.filter((x: Row) => x.state === "Available")
                  .length
              }{" "}
              available
            </h2>
            {info.complaints.filter((x: Row) => !x.resolved).length} open
            complaints
          </section>
          <div className="grid">
            {metrics.map(([k, v]) => (
              <article key={k}>
                <small>{k}</small>
                <h2>{money(v)}</h2>
              </article>
            ))}
          </div>
        </>
      )}
      {page === "Collections" && m && (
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
          <p>{notice}</p>
          {!info.bookings.length && <article>No bookings yet</article>}
          {info.bookings.map((b: Row) => (
            <article key={b.id}>
              <small>
                {b.status} · {b.id.slice(0, 8)}
              </small>
              <h2>
                {b.title} · {money(b.total)}
              </h2>
              <p>
                {when(b.starts)} · {b.client_code} / {b.provider_code}
              </p>
              <p>
                Provider {money(b.fee)} · Company {money(b.charge)}
              </p>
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
        <div className="grid">
          {members.map((a: Row) => {
            const loc = info.locations.find((l: Row) => l.provider === a.id);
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
                            <input required type="checkbox" /> Prototype
                            approval only. No real documents or professional
                            credentials are verified.
                          </label>
                        </>,
                        "Approve for testing",
                        { id: a.id },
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
      )}
      {page === "Finance" && (
        <>
          <a
            download="longliv-simulation.csv"
            href={
              "data:text/csv;charset=utf-8," +
              encodeURIComponent(
                "Simulation reference,Date,Debit,Credit,Paise\n" +
                  info.journal
                    .map((a: Row) =>
                      [a.ref, a.created, a.debit, a.credit, a.amount].join(","),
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
              {form("support", field("value", "Message"), "Send", { id: a.id })}
            </article>
          ))}
        </>
      )}
      {page === "Assistant" && (
        <article>
          <small>Deterministic · Read only · Live data</small>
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
              Review Google identities
            </button>
            {identityAdmin?.seat && (
              <button
                className="light"
                onClick={() =>
                  identityAction(
                    identityAdmin.seat.id,
                    identityAdmin.seat.active ? "suspend_seat" : "restore_seat",
                  )
                }
              >
                {identityAdmin.seat.active
                  ? "Suspend Admin seat"
                  : "Restore Admin seat"}
              </button>
            )}
            {identityAdmin?.identities.map((entry: Row) => (
              <div key={entry.subject}>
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
                {entry.state !== "revoked" && (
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
    </>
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
    oauth_otp: t("Verify authenticator", "ਪ੍ਰਮਾਣਕ ਕੋਡ ਤਸਦੀਕ ਕਰੋ"),
    login: t("Sign in", "ਸਾਈਨ ਇਨ"),
    register: t("Create account", "ਖਾਤਾ ਬਣਾਓ"),
    reset: t("Send reset link", "ਲਿੰਕ ਭੇਜੋ"),
    password: t("Save new password", "ਨਵਾਂ ਪਾਸਵਰਡ ਸੰਭਾਲੋ"),
  };
  return (
    <Localized pa={pa}>
      <main lang={pa ? "pa" : "en"}>
        <header>
          <strong>
            <span>{m ? <ShieldCheck /> : <HeartHandshake />}</span>
            {m ? "LL" : "LongLiv"} <em>{m ? "Management" : "Assist"}</em>
          </strong>
          <div className="row">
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
              M(provider ? "register" : "login");
              setAuthOpen(true);
            }}
          />
        ) : (
          <div className="welcome">
            {hero}
            {unconfigured ? (
              <article className="login">
                <small>PROTOTYPE 1.2</small>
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
                          : t("Day Care", "ਡੇਅ ਕੇਅਰ")}
                      </button>
                    ))}
                  </div>
                )}
                {form(
                  mode,
                  <>
                    {mode !== "password" &&
                      mode !== "oauth_otp" &&
                      field("email", t("Email", "ਈਮੇਲ"), "email")}
                    {m && ["login", "oauth_otp"].includes(mode) && (
                      <label>
                        {t("Authenticator code", "ਪ੍ਰਮਾਣਕ ਐਪ ਦਾ ਛੇ ਅੰਕਾਂ ਦਾ ਕੋਡ")}
                        <input
                          name="otp"
                          autoComplete="one-time-code"
                          inputMode="numeric"
                          required
                          pattern="[0-9]{6}"
                          maxLength={6}
                        />
                      </label>
                    )}
                    {mode !== "reset" &&
                      mode !== "oauth_otp" &&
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
                    <input
                      type="hidden"
                      name="workspace"
                      value={m ? "management" : "public"}
                    />
                    <button className="light">
                      {t("Continue with Google", "ਗੂਗਲ ਨਾਲ ਜਾਰੀ ਰੱਖੋ")}
                    </button>
                  </form>
                )}
                {!m && mode !== "password" && (
                  <button className="link" onClick={() => setAuthOpen(false)}>
                    {t("Back to services", "ਸੇਵਾਵਾਂ ਵੱਲ ਵਾਪਸ ਜਾਓ")}
                  </button>
                )}
                <div className="row">
                  {mode === "login" ? (
                    <>
                      {!m && (
                        <button className="link" onClick={() => M("register")}>
                          {action.register}
                        </button>
                      )}
                      <button className="link" onClick={() => M("reset")}>
                        {t("Forgot password?", "ਪਾਸਵਰਡ ਭੁੱਲ ਗਏ?")}
                      </button>
                    </>
                  ) : (
                    <button className="link" onClick={() => M("login")}>
                      {action.login}
                    </button>
                  )}
                </div>
              </article>
            )}
          </div>
        )}
        {info && (
          <button
            className="link"
            onClick={() => {
              if (
                confirm(
                  t(
                    "End all 1.1.1 sessions and stop your shift?",
                    "ਕੀ ਸਾਰੇ 1.1.1 ਸੈਸ਼ਨ ਅਤੇ ਸ਼ਿਫ਼ਟ ਬੰਦ ਕਰੀਏ?",
                  ),
                )
              )
                void api("revoke");
            }}
          >
            {t(
              "Sign out everywhere in 1.1.1",
              "1.1.1 ਵਿੱਚ ਸਾਰੇ ਡਿਵਾਈਸਾਂ ਤੋਂ ਸਾਈਨ ਆਊਟ ਕਰੋ",
            )}
          </button>
        )}
        <footer>
          {t(
            "Prototype 1.2　 /　 Synthetic accounts only　 /　 All payments simulated",
            "ਨਮੂਨਾ 1.2　 /　 ਸਿਰਫ਼ ਟੈਸਟ ਖਾਤੇ　 /　 ਸਾਰੇ ਭੁਗਤਾਨ ਨਕਲੀ ਹਨ",
          )}
        </footer>
      </main>
    </Localized>
  );
}
