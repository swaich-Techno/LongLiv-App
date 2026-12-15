import { useState } from "react";
import { CoverageReference } from "./landing";
import { Localized } from "../locale/translate";

type Row = Record<string, any>;
type Send = (operation: string, data?: Row) => void;
export const assistanceReasons = [
  "Payment delay",
  "Payment dispute",
  "Unsafe location",
  "Medical emergency",
  "Shift completion",
  "Technical problem",
  "Other",
];
const money = (paise: number) => "₹" + (paise / 100).toFixed(2);
const localTime = (value: string) => new Date(value).toLocaleString();

export function DispatchControls({
  assignment,
  booking,
  provider,
  manager,
  send,
}: {
  assignment?: Row;
  booking: Row;
  provider: boolean;
  manager: boolean;
  send: Send;
}) {
  const [reason, setReason] = useState(assistanceReasons[0]);
  if (!assignment) return null;
  const active = !["Provider Released", "Cancelled"].includes(assignment.stage);
  const invoke = (operation: string) =>
    send(operation, { id: booking.id, value: reason });
  return (
    <div>
      <p>
        {assignment.stage} · {assignment.payment} ·{" "}
        {localTime(assignment.updated)}
      </p>
      {assignment.help && (
        <p>
          {assignment.help} · {localTime(assignment.response_due)}
        </p>
      )}
      {provider && active && (
        <>
          {assignment.stage === "Accepted" && (
            <button onClick={() => invoke("en_route")}>Mark en route</button>
          )}
          {assignment.stage === "En Route" && (
            <button onClick={() => invoke("arrive")}>Mark arrived</button>
          )}
          {!assignment.help && (
            <details>
              <summary>Request Release Assistance</summary>
              <p>
                You can leave, end your shift or withdraw location permission at
                any time.
              </p>
              <select
                aria-label="Assistance reason"
                value={reason}
                onChange={(event) => setReason(event.target.value)}
              >
                {assistanceReasons.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>
              <button onClick={() => invoke("release_help")}>
                Send assistance request
              </button>
            </details>
          )}
        </>
      )}
      {manager && active && (
        <>
          {assignment.stage === "Awaiting Management Release" &&
            booking.status === "Confirmed" && (
              <button onClick={() => invoke("release_provider")}>
                Release Service Provider
              </button>
            )}
          {assignment.help && (
            <div>
              <select
                aria-label="Exception reason"
                value={reason}
                onChange={(event) => setReason(event.target.value)}
              >
                {assistanceReasons.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>
              <button onClick={() => invoke("release_exception")}>
                Record exception release
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}

export function PayoutWorkspace({
  data,
  manager,
  send,
  pa,
}: {
  data: Row;
  manager: boolean;
  send: Send;
  pa: boolean;
}) {
  const [selected, setSelected] = useState<string[]>([]);
  const [reference, setReference] = useState("");
  const [rejection, setRejection] = useState("Correction required");
  const eligible = data.eligibleItems as Row[];
  const valid = selected.filter((id) => eligible.some((row) => row.id === id));
  return (
    <Localized pa={pa}>
      <section>
        <article>
          <h2>
            {manager ? "Provider Payout Requests" : "My Earnings and Payouts"}
          </h2>
          <p>{pa ? "ਸਿਰਫ਼ ਪਰਖ ਲਈ" : "Simulation only"}</p>
          {!manager && (
            <>
              <p>
                {pa ? "ਪੂਰੀਆਂ ਕੀਤੀਆਂ ਸੇਵਾਵਾਂ ਦੀ ਕਮਾਈ" : "Completed service earnings"}{" "}
                ·{" "}
                {money(
                  data.bookings
                    .filter((b: Row) =>
                      ["Confirmed", "Released"].includes(b.status),
                    )
                    .reduce((total: number, b: Row) => total + b.fee, 0),
                )}
              </p>
              <p>
                {pa ? "ਅਦਾਇਗੀ ਲਈ ਯੋਗ ਬਕਾਇਆ" : "Eligible payout balance"} ·{" "}
                {money(eligible.reduce((total, row) => total + row.fee, 0))}
              </p>
              {eligible.map((item) => (
                <label key={item.id}>
                  <input
                    type="checkbox"
                    checked={valid.includes(item.id)}
                    onChange={(event) =>
                      setSelected(
                        event.target.checked
                          ? [...selected, item.id]
                          : selected.filter((id) => id !== item.id),
                      )
                    }
                  />
                  {item.id.slice(0, 8)} · {money(item.fee)}
                </label>
              ))}
              {eligible.length > 0 && (
                <div className="row">
                  <button
                    disabled={!valid.length}
                    onClick={() => send("provider_payout", { bookings: valid })}
                  >
                    Request selected payout
                  </button>
                  <button
                    className="light"
                    onClick={() => send("provider_payout")}
                  >
                    Request eligible balance
                  </button>
                </div>
              )}
            </>
          )}
        </article>
        {!manager && (
          <article>
            <h3>Payout destination</h3>
            <p>
              {data.providerUpi
                ? data.providerUpi.verified
                  ? (pa ? "ਯੂਪੀਆਈ ਤਸਦੀਕ ਹੋਈ" : "UPI verified") +
                    " · " +
                    data.providerUpi.masked
                  : pa
                    ? "ਯੂਪੀਆਈ ਦੀ ਮਾਲਕੀ ਦੀ ਜਾਂਚ ਬਾਕੀ ਹੈ"
                    : "UPI ownership review pending"
                : pa
                  ? "ਯੂਪੀਆਈ ਦੀ ਜਾਣਕਾਰੀ ਦਰਜ ਨਹੀਂ ਹੈ"
                  : "UPI not configured"}
            </p>
            <form
              onSubmit={(event) => {
                event.preventDefault();
                const values = Object.fromEntries(
                  new FormData(event.currentTarget),
                );
                send("payout_destination", values);
                event.currentTarget.reset();
              }}
            >
              <label>
                Account holder
                <input
                  autoComplete="off"
                  name="holder"
                  required
                  maxLength={80}
                />
              </label>
              <label>
                Private UPI address
                <input autoComplete="off" name="upi" required maxLength={113} />
              </label>
              <button>Submit for ownership review</button>
            </form>
          </article>
        )}
        {manager &&
          data.destinationReviews.map((row: Row) => (
            <article key={row.id}>
              <h3>
                {row.provider} · {row.masked}
              </h3>
              <p translate="no">{row.holder}</p>
              {row.checker ? (
                <p>Verified UPI · masked</p>
              ) : row.reviewer && row.reviewer !== data.me.id ? (
                <button
                  onClick={() => send("destination_approve", { id: row.id })}
                >
                  Confirm independent ownership review
                </button>
              ) : !row.reviewer ? (
                <button
                  onClick={() =>
                    send("destination_review", {
                      id: row.id,
                      value: "Ownership verified",
                    })
                  }
                >
                  Record verified ownership
                </button>
              ) : (
                <p>Waiting for other partner</p>
              )}
            </article>
          ))}
        {data.providerPayouts.map((row: Row) => (
          <article key={row.id}>
            <h3>
              {row.provider_code} · {money(row.amount)}
            </h3>
            <p>
              {row.status} · {row.destination} · {localTime(row.requested)}
            </p>
            <p>{row.bookings.map((id: string) => id.slice(0, 8)).join(", ")}</p>
            {row.settlement_reference && (
              <p translate="no">{row.settlement_reference}</p>
            )}
            {manager && (
              <div>
                {row.status === "Requested" && (
                  <button onClick={() => send("payout_review", { id: row.id })}>
                    Review payout
                  </button>
                )}
                {row.status === "Awaiting Approval" &&
                  (row.maker !== data.me.id ? (
                    <button
                      onClick={() => send("payout_approve", { id: row.id })}
                    >
                      Approve as other partner
                    </button>
                  ) : (
                    <p>Waiting for other partner</p>
                  ))}
                {row.status === "Approved" && (
                  <button
                    onClick={() => send("payout_process", { id: row.id })}
                  >
                    Record processing
                  </button>
                )}
                {row.status === "Processing" && row.checker === data.me.id && (
                  <form
                    onSubmit={(event) => {
                      event.preventDefault();
                      send("payout_settle", { id: row.id, ref: reference });
                    }}
                  >
                    <label>
                      Simulation settlement reference
                      <input
                        value={reference}
                        onChange={(event) => setReference(event.target.value)}
                        placeholder="SIM-XXXXXXXX"
                        required
                        pattern="SIM-[A-Za-z0-9_\\-]{8,36}"
                      />
                    </label>
                    <button>Record simulated settlement</button>
                  </form>
                )}
                {!["Rejected", "Settled"].includes(row.status) && (
                  <details>
                    <summary>Reject or request correction</summary>
                    <select
                      aria-label="Payout reason"
                      value={rejection}
                      onChange={(event) => setRejection(event.target.value)}
                    >
                      {[
                        "Correction required",
                        "Disputed earnings",
                        "Duplicate evidence",
                      ].map((item) => (
                        <option key={item} value={item}>
                          {item}
                        </option>
                      ))}
                    </select>
                    <button
                      onClick={() =>
                        send("payout_reject", { id: row.id, value: rejection })
                      }
                    >
                      Record rejection
                    </button>
                  </details>
                )}
              </div>
            )}
          </article>
        ))}
      </section>
    </Localized>
  );
}

function OperationsMap({ data }: { data: Row }) {
  const zone = data.coverage;
  const longitudeScale = 111195 * Math.cos((zone.latitude * Math.PI) / 180);
  const points = [
    ...zone.localities.map((row: Row) => ({
      id: row.locality_id,
      name: row.name,
      lat: row.reference_latitude,
      lon: row.reference_longitude,
      stale: false,
    })),
    ...data.locations.map((row: Row) => ({
      id: row.shift,
      name:
        data.providers.find((provider: Row) => provider.id === row.provider)
          ?.code || "Provider",
      lat: row.lat,
      lon: row.lon,
      stale: row.stale,
    })),
  ];
  return (
    <figure className="pilot-map" style={{ maxWidth: 420 }}>
      <div className="pilot-map-plan" aria-label="Operations coverage map">
        <div className="pilot-map-circle" />
        {points.map((point) => {
          const x =
            50 +
            (40 * (point.lon - zone.longitude) * longitudeScale) /
              zone.radius_metres;
          const y =
            50 -
            (40 * (point.lat - zone.latitude) * 111195) / zone.radius_metres;
          if (x < 6 || x > 94 || y < 6 || y > 94) return null;
          return (
            <div
              className="pilot-map-town"
              key={point.id}
              style={{ left: x + "%", top: y + "%" }}
            >
              <span
                style={point.stale ? { background: "#675e57" } : undefined}
              />
              {point.name}
              {point.stale ? " · Stale" : ""}
            </div>
          );
        })}
      </div>
      <figcaption>
        Only authorised shift locations. Schematic map with town reference
        points.
      </figcaption>
    </figure>
  );
}
export function PlaceWorkspace({
  data,
  manager,
  send,
  pa,
}: {
  data: Row;
  manager: boolean;
  send: Send;
  pa: boolean;
}) {
  return (
    <Localized pa={pa}>
      <section>
        <article>
          <h2>Service coverage</h2>
          <p>
            {data.coverage.name} · {data.coverage.radius_metres / 1000} km ·{" "}
            {data.coverage.status}
          </p>
          <p>
            {data.coverage.localities.map((item: Row) => item.name).join(" · ")}
          </p>
          <CoverageReference pa={pa} collapsible={manager} />
          {manager && <OperationsMap data={data} />}
        </article>
        {!manager && (
          <article>
            <h3>Request service address review</h3>
            <form
              onSubmit={(event) => {
                event.preventDefault();
                send(
                  "submit_place",
                  Object.fromEntries(new FormData(event.currentTarget)),
                );
              }}
            >
              <label>
                Service address
                <input name="address" required minLength={8} maxLength={200} />
              </label>
              <label>
                Latitude
                <input
                  name="latitude"
                  type="number"
                  step="any"
                  min="-90"
                  max="90"
                  required
                />
              </label>
              <label>
                Longitude
                <input
                  name="longitude"
                  type="number"
                  step="any"
                  min="-180"
                  max="180"
                  required
                />
              </label>
              <label>
                Accuracy in metres
                <input
                  name="accuracy"
                  type="number"
                  step="any"
                  min="1"
                  max="100"
                  required
                />
              </label>
              <button>Submit for address review</button>
            </form>
            <form
              onSubmit={(event) => {
                event.preventDefault();
                send("coverage_interest", {
                  value: new FormData(event.currentTarget).get("locality"),
                });
              }}
            >
              <label>
                Interested in another locality?
                <input name="locality" required maxLength={80} />
              </label>
              <button>Register interest</button>
            </form>
          </article>
        )}
        {data.places.map((item: Row) => (
          <article key={item.id}>
            <p translate="no">{item.address}</p>
            <p>
              {item.eligible
                ? "Verified service address"
                : item.checked
                  ? "Review expired or outside coverage"
                  : "Address review pending"}
            </p>
            {manager && !item.checked && (
              <form
                onSubmit={(event) => {
                  event.preventDefault();
                  send("place_review", {
                    id: item.id,
                    value: new FormData(event.currentTarget).get("locality"),
                    confirmed: "verified",
                  });
                }}
              >
                <p>
                  {item.latitude}, {item.longitude} · ±{item.accuracy} m
                </p>
                <label>
                  Verified locality
                  <select name="locality" required>
                    {data.coverage.localities.map((locality: Row) => (
                      <option
                        key={locality.locality_id}
                        value={locality.locality_id}
                      >
                        {locality.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  <input type="checkbox" required />I independently verified the
                  address, boundaries and coordinates
                </label>
                <button>Record address verification</button>
              </form>
            )}
          </article>
        ))}
      </section>
    </Localized>
  );
}
