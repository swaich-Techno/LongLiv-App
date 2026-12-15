"use client";
import { Localized, punjabi } from "./locale/translate";
import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { ShieldCheck, CalendarDays, ArrowLeftRight } from "lucide-react";
type Props = { data: any; send: (op: string, d: any) => unknown; pa: boolean };
const cash = (n: number) =>
  "₹" + (n / 100).toLocaleString("en-IN", { maximumFractionDigits: 2 });
const name = (i: number) =>
  i === 1
    ? "Harkirat Singh"
    : i === 2
      ? "Gurpreet Singh Benipal"
      : "Not configured";
const off = "UPI payment collection is not yet activated.";
function submit(send: Props["send"], op: string, fixed = {}) {
  return (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const d: any = Object.fromEntries(new FormData(event.currentTarget));
    for (const k of ["ownership", "reviewed", "pilot"]) d[k] = d[k] === "on";
    if (d.amount) d.amount = Math.round(Number(d.amount) * 100);
    if (
      confirm(
        document.querySelector("main")?.lang === "pa"
          ? punjabi("Confirm this request?")
          : "Confirm this request?",
      )
    )
      send(op, { ...d, ...fixed });
  };
}
export function Checkout({ data, send, pa, b }: { b: any } & Props) {
  const o = data.orders.find((o: any) => o.booking === b.id);
  const [qr, set] = useState("");
  const link =
    o?.canPay && data.upiReady
      ? "upi://pay?" +
        new URLSearchParams({
          pa: o.destination,
          pn: o.holder,
          am: (o.amount / 100).toFixed(2),
          cu: "INR",
          tr: o.id,
        }).toString()
      : "";
  useEffect(() => {
    let active = true;
    set("");
    if (link)
      QRCode.toDataURL(link).then((code) => {
        if (active) set(code);
      });
    return () => {
      active = false;
    };
  }, [link]);
  return (
    <Localized pa={pa}>
      <div className="payment">
        <small>
          {data.mode} · {b.id}
        </small>
        <h3>
          {pa ? "ਕੁੱਲ ਭੁਗਤਾਨ" : "Total payable"}　{cash(b.total)}
        </h3>
        {!data.upiReady ? (
          <>
            <p>{off}</p>
            <button
              onClick={() =>
                confirm(
                  pa ? punjabi("Simulate payment?") : "Simulate payment?",
                ) && send("pay", { id: b.id })
              }
            >
              {pa ? "ਨਕਲੀ ਭੁਗਤਾਨ" : "Simulate payment"} {cash(b.total)}
            </button>
          </>
        ) : (
          <>
            <p>{o?.status || "No order yet"}</p>
            {(!o || o.status === "Expired") && (
              <button onClick={() => send("order", { id: b.id })}>
                Create 15-minute order
              </button>
            )}
            {link && (
              <>
                <p>
                  <bdi translate="no">{o.holder}</bdi> ·{" "}
                  <bdi translate="no">{o.destination}</bdi> ·{" "}
                  {new Date(o.expires).toLocaleString()}
                </p>
                {qr && <img width="180" alt="Approved UPI payment" src={qr} />}
                <button
                  onClick={() => navigator.clipboard.writeText(o.destination)}
                >
                  Copy UPI ID
                </button>{" "}
                <a href={link}>Open UPI app</a>
                <form onSubmit={submit(send, "reference", { id: o.id })}>
                  <label>
                    Transaction reference
                    <input name="ref" required pattern="[A-Za-z0-9]{10,35}" />
                  </label>
                  <button>Submit for review</button>
                </form>
              </>
            )}
            <p>
              Payment requires independent bank checks. Never enter a PIN here.
            </p>
          </>
        )}
      </div>
    </Localized>
  );
}
export function Collections({ data: x, send, pa }: Props) {
  const r = x.rotation,
    t = (en: string, p: string) => (pa ? p : en);
  const v = x.versions.find((a: any) => a.version === r.version);
  const sheet = x.balances;
  const csv = [
    Object.keys(sheet[0]).join(","),
    ...sheet.map((a: object) => Object.values(a).join(",")),
  ].join("\n");
  return (
    <Localized pa={pa}>
      <div className="collection">
        <section className="summary">
          <small>
            <ShieldCheck />{" "}
            {t("UPI Collection Management", "ਯੂਪੀਆਈ ਉਗਰਾਹੀ ਪ੍ਰਬੰਧਨ")}
          </small>
          <h2>
            {x.mode} · {x.today} IST
          </h2>
          <p>{x.upiReady ? name(r.active) : off}</p>
          <p>
            {t("Yesterday", "ਕੱਲ੍ਹ")}　{name(r.previous)}　·　{t("Today", "ਅੱਜ")}　
            {name(r.active)}　·　{t("Tomorrow", "ਭਲਕੇ")}　{name(r.next)}
          </p>
        </section>
        <div className="grid">
          {sheet.map((s: any, i: number) => (
            <article key={i}>
              <small>
                Partner {i + 1} {r.active === i + 1 ? " · Today" : ""}
              </small>
              <h2>{s.partner}</h2>
              <p>
                {v?.["holder" + s.seat] || s.partner} ·{" "}
                {v?.["upi" + s.seat] ||
                  (x.partnerUpiSupplied?.includes(s.seat)
                    ? "Supplied · ownership and joint approval pending"
                    : "Not configured")}
              </p>
              <h3>
                {t("Outstanding", "ਬਕਾਇਆ")}　{cash(s.net)}
              </h3>
              {Object.entries({
                today: "Today",
                simulated: "Simulated",
                verified: "Verified",
                liabilities: "Provider liabilities",
                payouts: "Released",
                refund_due: "Refunds due",
                refunds: "Refunded",
                gross: "Gross collected",
                allocation: "Gross allocation",
                expenses: "Approved expenses",
                transfers: "Net settlements",
                week: "Week to date",
                last_week: "Last week",
                month: "Month to date",
              }).map(([k, label]) => (
                <div className="statement" key={k}>
                  <span>{label}</span>
                  <b>{cash(s[k])}</b>
                </div>
              ))}
              <p>
                {s.unreconciled} unreconciled · Previous close{" "}
                {cash(x.previousClose[i].net)}
              </p>
            </article>
          ))}
        </div>
        <a
          download={"LL-balances-" + x.today + ".csv"}
          href={"data:text/csv;charset=utf-8," + encodeURIComponent(csv)}
        >
          Download partner report · paise
        </a>
        <article>
          <small>
            <CalendarDays /> {t("Daily rotation", "ਰੋਜ਼ਾਨਾ ਵਾਰੀ")}
          </small>
          <h2>00:00 IST · {r.effective || "No approved start"}</h2>
          <p>
            Daily alternation continues across weeks. Dotted dates show the
            simulation schedule only.
          </p>
          <div className="calendar">
            {r.preview.map((a: any) => (
              <div
                key={a.day}
                title={name(a.seat || a.simulation)}
                data-now={a.day === x.today}
                data-demo={!a.seat}
              >
                <span>{a.day.slice(5)}</span>
                <b>P{a.seat || a.simulation}</b>
              </div>
            ))}
          </div>
        </article>
        <article>
          <details>
            <summary>
              {t("Propose a new configuration", "ਨਵੀਂ ਸੰਰਚਨਾ ਦਾ ਪ੍ਰਸਤਾਵ")}
            </summary>
            <p>
              Submit a complete replacement. Leave IDs blank during testing. The
              other partner must review each version.
            </p>
            <form onSubmit={submit(send, "configure")}>
              {[1, 2].map((i) => (
                <div key={i}>
                  <label>
                    Holder {i}
                    <input
                      required
                      name={"holder" + i}
                      defaultValue={name(i)}
                    />
                  </label>
                  <label>
                    UPI ID {i} · optional
                    <input name={"upi" + i} autoComplete="off" />
                  </label>
                </div>
              ))}
              <label>
                Effective date IST
                <input name="start" type="date" min={x.today} required />
              </label>
              <label>
                Starting partner
                <select name="first">
                  <option value="1">Harkirat Singh</option>
                  <option value="2">Gurpreet Singh Benipal</option>
                </select>
              </label>
              <label>
                One-day override
                <input name="override_day" type="date" min={x.today} />
              </label>
              <select aria-label="Override partner" name="override_seat">
                <option value="">No override</option>
                <option value="1">Partner 1</option>
                <option value="2">Partner 2</option>
              </select>
              <label>
                <input name="ownership" type="checkbox" /> Ownership verified
                independently
              </label>
              <label>
                <input name="reviewed" type="checkbox" /> Accounting and legal
                review completed
              </label>
              <label>
                <input
                  name="pilot"
                  type="checkbox"
                  disabled={!x.pilotPermitted}
                />{" "}
                Manual pilot · locked
              </label>
              <button>Request joint approval</button>
            </form>
          </details>
          {x.versions.map((a: any) => (
            <div key={a.version}>
              <hr />
              <b>
                Version {a.version} · {a.start_day} · P{a.first_seat}
              </b>
              <p>
                <bdi translate="no">{a.holder1}</bdi> {a.upi1 || "—"} ·{" "}
                <bdi translate="no">{a.holder2}</bdi> {a.upi2 || "—"} · Override{" "}
                {a.override_day || "none"} {a.override_seat}
              </p>
              {a.checker ? (
                <p>
                  {a.approved ? "Approved" : "Declined"} · {a.decided}
                </p>
              ) : a.maker === x.me.id ? (
                "Awaiting other partner"
              ) : (
                <div className="row">
                  {[true, false].map((approve) => (
                    <button
                      key={String(approve)}
                      onClick={() =>
                        confirm(
                          pa ? punjabi("Record decision?") : "Record decision?",
                        ) && send("decide", { version: a.version, approve })
                      }
                    >
                      {approve ? "Approve" : "Decline"}
                    </button>
                  ))}
                </div>
              )}
            </div>
          ))}
        </article>
        <article>
          <small>
            <ArrowLeftRight /> {t("Partner settlements", "ਭਾਈਵਾਲਾਂ ਦਾ ਹਿਸਾਬ")}
          </small>
          <p>
            Only simulated transfers. A positive balance represents shared funds
            owed to the other partner.
          </p>
          <form onSubmit={submit(send, "settle")}>
            <select name="sender" aria-label="Sender">
              <option value="1">Partner 1 → 2</option>
              <option value="2">Partner 2 → 1</option>
            </select>
            <label>
              Amount ₹
              <input
                type="number"
                min=".01"
                step=".01"
                required
                name="amount"
              />
            </label>
            <label>
              Unique simulation reference
              <input name="ref" required minLength={8} maxLength={40} />
            </label>
            <button>Request settlement</button>
          </form>
          {x.settlements.map((s: any) => (
            <p key={s.id}>
              <bdi translate="no">{s.ref}</bdi> · P{s.sender} · {cash(s.amount)}{" "}
              ·{" "}
              {s.approved ? (
                "Approved simulation"
              ) : s.maker === x.me.id ? (
                "Awaiting review"
              ) : (
                <button
                  onClick={() =>
                    confirm(
                      pa
                        ? punjabi("Approve simulation?")
                        : "Approve simulation?",
                    ) && send("sign_settlement", { id: s.id })
                  }
                >
                  Approve
                </button>
              )}
            </p>
          ))}
          <button
            className="light"
            onClick={() =>
              confirm(
                pa
                  ? punjabi("Freeze yesterday's closing?")
                  : "Freeze yesterday's closing?",
              ) && send("close", {})
            }
          >
            Close previous IST day
          </button>
          {x.closings.map((c: any) => (
            <p key={c.day}>
              {c.day} · {c.report.map((a: any) => cash(a.net)).join(" / ")}
            </p>
          ))}
        </article>
        <article>
          <h2>{t("Payment verification", "ਭੁਗਤਾਨ ਤਸਦੀਕ")}</h2>
          {!x.orders.length && <p>No manual orders.</p>}
          {x.orders.map((o: any) => (
            <div key={o.id}>
              <p>
                <bdi translate="no">{o.ref}</bdi> · P{o.seat} · {cash(o.amount)}{" "}
                · {o.status} · <bdi translate="no">{o.evidence}</bdi>
              </p>
              {["Pending Verification", "Matched"].includes(o.status) && (
                <form onSubmit={submit(send, "review_payment", { id: o.id })}>
                  <input
                    name="amount"
                    type="number"
                    step=".01"
                    required
                    aria-label="Observed amount"
                  />
                  <input
                    required
                    name="evidence"
                    placeholder="Bank record locator, no account details"
                  />
                  <select name="stage">
                    <option>
                      {x.seat === o.seat ? "Matched" : "Verified"}
                    </option>
                    <option>Incorrect</option>
                    <option>Failed</option>
                    <option>Disputed</option>
                  </select>
                  <button>Record bank review</button>
                </form>
              )}
            </div>
          ))}
        </article>
      </div>
    </Localized>
  );
}
