type Row = Record<string, any>;
export function Journey({
  booking: b,
  assignment: a,
  pa,
}: {
  booking: Row;
  assignment?: Row;
  pa: boolean;
}) {
  const t = (en: string, p: string) => (pa ? p : en);
  const labels = [
    t("Requested", "ਬੇਨਤੀ"),
    t("Accepted", "ਮਨਜ਼ੂਰ"),
    t("En route", "ਰਸਤੇ ਵਿੱਚ"),
    t("Arrived", "ਪਹੁੰਚੇ"),
    t("Active", "ਜਾਰੀ"),
    t("Completed", "ਮੁਕੰਮਲ"),
    t("Released", "ਰਿਹਾਅ"),
  ];
  if (["Cancelled", "Rejected", "Released"].includes(b.status)) return null;
  const step =
    a?.stage === "Provider Released"
      ? 6
      : ["Confirmed", "Review"].includes(b.status)
        ? 5
        : b.status === "Working"
          ? 4
          : a?.stage === "Arrived"
            ? 3
            : a?.stage === "En Route"
              ? 2
              : ["Accepted", "Paid"].includes(b.status)
                ? 1
                : 0;
  const note = a?.help
    ? t("Release assistance requested", "ਰਿਹਾਈ ਲਈ ਮਦਦ ਮੰਗੀ")
    : step === 6
      ? t(
          "Dispatch closed. Check payment separately.",
          "ਕੰਮ ਬੰਦ ਹੈ। ਭੁਗਤਾਨ ਵੱਖਰਾ ਵੇਖੋ।",
        )
      : b.status === "Review"
        ? t("Waiting for client confirmation", "ਗਾਹਕ ਦੀ ਪੁਸ਼ਟੀ ਦੀ ਉਡੀਕ")
        : b.status === "Confirmed"
          ? t("Waiting for management release", "ਪ੍ਰਬੰਧਕੀ ਰਿਹਾਈ ਦੀ ਉਡੀਕ")
          : b.status === "Accepted"
            ? t("Payment due before service", "ਸੇਵਾ ਤੋਂ ਪਹਿਲਾਂ ਭੁਗਤਾਨ ਬਾਕੀ")
            : labels[step];
  return (
    <section
      className="journey"
      aria-label={t("Visit progress", "ਸੇਵਾ ਦੀ ਸਥਿਤੀ")}
    >
      <strong>{note}</strong>
      <ol>
        {labels.map((s, i) => (
          <li
            key={s}
            data-past={i < step}
            aria-current={i === step ? "step" : undefined}
          >
            {s}
          </li>
        ))}
      </ol>
      {a?.payment && (
        <p>
          {t("Customer payment", "ਗਾਹਕ ਦਾ ਭੁਗਤਾਨ")} · {a.payment}
        </p>
      )}
    </section>
  );
}

export function Inbox({
  data,
  pa,
  go,
  financial,
}: {
  data: Row;
  pa: boolean;
  go: (k: string) => void;
  financial: boolean;
}) {
  const t = (en: string, p: string) => (pa ? p : en);
  const open = (data.dispatch ?? []).filter(
    (a: Row) => !["Cancelled", "Provider Released"].includes(a.stage),
  );
  const items: [string, string, number][] = [
    [
      "release",
      t("Urgent assistance", "ਜ਼ਰੂਰੀ ਮਦਦ"),
      open.filter((a: Row) => a.help).length,
    ],
    [
      "release",
      t("Release review", "ਰਿਹਾਈ ਦੀ ਸਮੀਖਿਆ"),
      open.filter(
        (a: Row) => !a.help && a.stage === "Awaiting Management Release",
      ).length,
    ],
    [
      "Bookings",
      t("New requests", "ਨਵੀਆਂ ਬੇਨਤੀਆਂ"),
      data.bookings.filter((b: Row) => b.status === "Requested").length,
    ],
    [
      "Team",
      t("Provider review", "ਪ੍ਰਦਾਤਾ ਸਮੀਖਿਆ"),
      data.providers.filter((p: Row) => !p.verified).length,
    ],
  ];
  if (financial && data.pilot12)
    items.push(
      [
        "Collections",
        t("Payment review", "ਭੁਗਤਾਨ ਦੀ ਸਮੀਖਿਆ"),
        (data.orders ?? []).filter((o: Row) =>
          ["Pending Verification", "Matched"].includes(o.status),
        ).length,
      ],
      [
        "ProviderPayouts",
        t("Payout approvals", "ਅਦਾਇਗੀ ਦੀ ਮਨਜ਼ੂਰੀ"),
        (data.providerPayouts ?? []).filter((p: Row) =>
          ["Requested", "Awaiting Approval"].includes(p.status),
        ).length,
      ],
    );
  return (
    <div className="inbox">
      {items.map(([key, label, n], i) => (
        <button
          key={label}
          data-urgent={i === 0 && n > 0}
          onClick={() => go(key)}
        >
          {label}
          <b>{n}</b>
          <span aria-hidden="true">›</span>
        </button>
      ))}
    </div>
  );
}
