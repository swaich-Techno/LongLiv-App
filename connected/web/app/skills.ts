export const skills = [
  ["Service Navigator", "client", "Explore approved services", "services"],
  [
    "Provider Matcher",
    "client",
    "Find verified, available professionals",
    "available",
  ],
  [
    "Booking Assistant",
    "client",
    "Choose a free hour in Overview and confirm your quote there",
    "hours",
  ],
  [
    "Appointment Coordinator",
    "client",
    "Reschedule before payment from your bookings",
    "next",
  ],
  [
    "Price Explainer",
    "client",
    "Provider fee plus 20% is the total. No hidden charges",
    "price",
  ],
  [
    "Customer Booking Tracker",
    "client",
    "Review your most recent appointment",
    "next",
  ],
  [
    "Provider Registration Assistant",
    "provider",
    "Complete experience, radius and fee in your profile",
    "profile",
  ],
  [
    "Verification Assistant",
    "provider",
    "Arrange physical checks. Never send a signed blank cheque",
    "verify",
  ],
  [
    "Provider Policy Assistant",
    "provider",
    "Use LongLiv for company introductions and payments. Read the agreement in Profile",
    "agreement",
  ],
  [
    "Shift and Availability Assistant",
    "provider",
    "Set a one-hour minimum window and start a shift",
    "hours",
  ],
  [
    "Location Privacy Assistant",
    "provider",
    "Location requires consent. End the shift to stop sharing",
    "tracking",
  ],
  ["Earnings Assistant", "provider", "Check simulated releases", "paid"],
  [
    "Secure Communication Assistant",
    "public",
    "Use booking messages. Keep phone numbers and payments private",
    "threads",
  ],
  [
    "Complaint Assistant",
    "public",
    "Request human review under Bookings",
    "complaints",
  ],
  [
    "Safety and Emergency Assistant",
    "public",
    "For immediate danger call local emergency services. Do not wait for chat. No medical advice",
    "support",
  ],
  [
    "Executive Briefing",
    "management",
    "Summarise current operations",
    "summary",
  ],
  ["Operations Manager", "management", "Count open bookings", "open"],
  [
    "Live Workforce Intelligence",
    "management",
    "Check current availability and stale locations",
    "workforce",
  ],
  [
    "Recruitment Manager",
    "management",
    "Review the provider pipeline",
    "pending",
  ],
  [
    "Verification Auditor",
    "management",
    "Identify pending physical checks",
    "pending",
  ],
  ["Financial Analyst", "management", "Show shared gross allocations", "gross"],
  [
    "Payment Reconciliation Auditor",
    "management",
    "Flag discrepancies",
    "differences",
  ],
  ["Payout Inspector", "management", "Inspect simulated releases", "paid"],
  [
    "Dual Approval Monitor",
    "management",
    "Find requests needing a second partner",
    "approvals",
  ],
  ["Expense Controller", "management", "Total approved expenses", "expenses"],
  [
    "Partnership Transparency Auditor",
    "management",
    "Check the equal commission split",
    "gross",
  ],
  [
    "Laboratory Accountant",
    "super",
    "Calculate separate personal lab commission",
    "lab",
  ],
  [
    "Policy Compliance Assistant",
    "management",
    "Count accepted agreements",
    "agreement",
  ],
  [
    "Complaint Analyst",
    "management",
    "Count unresolved complaints",
    "complaints",
  ],
  [
    "Business Growth Strategist",
    "management",
    "Prioritise coverage for services without available providers",
    "gaps",
  ],
  [
    "Marketing Assistant",
    "management",
    "Promote only currently staffed service categories",
    "categories",
  ],
  [
    "Security Monitor",
    "super",
    "Count recent exceptional contact disclosures",
    "audit",
  ],
  [
    "Report Generator",
    "management",
    "Report collections, gross and releases",
    "report",
  ],
  [
    "Technology Assistant",
    "management",
    "Check the current database query and booking switch",
    "status",
  ],
  [
    "Financial Risk Assistant",
    "management",
    "Review pending payouts and differences before release",
    "risk",
  ],
];
export function allowed(role: string, scope: string) {
  return (
    role === scope ||
    (scope === "public" && ["client", "provider"].includes(role)) ||
    (scope === "management" && ["admin", "super"].includes(role))
  );
}
export function answer(data: any, name: string) {
  const row = skills.find((s) => s[0] === name);
  if (
    !row ||
    !allowed(data.me.role, row[1]) ||
    data.config.disabled_skills.includes(name)
  )
    throw Error("Restricted skill");
  const { providers: p, bookings: b, requests: q, ledger: l } = data,
    available = p.filter((x: any) => x.verified && x.state === "Available"),
    pending = q.filter((x: any) => !x.checker);
  const sum = (arr: any[], field = "amount") =>
    "₹" + (arr.reduce((n, t) => n + Number(t[field]), 0) / 100).toFixed(2);
  const gross =
    "Gross " +
    sum(l, "gross") +
    " · Harkirat " +
    sum(l, "harkirat") +
    " · Gurpreet " +
    sum(l, "gurpreet");
  const paid = "Released " + sum(data.payouts);
  const diff =
    data.reconciliation.filter((x: any) => x.actual !== x.expected).length +
    " discrepancies";
  const names = Array.from(new Set(available.map((x: any) => x.title)));
  const output: Record<string, unknown> = {
    services: data.services.map((x: any) => x.title).join(" · "),
    available:
      available.map((x: any) => x.code + " · " + x.title).join(", ") ||
      "None on shift",
    hours: data.hours.length + " availability windows",
    next: b[0]
      ? b[0].title + " · " + b[0].starts + " · " + b[0].status
      : "No bookings",
    price: available[0]
      ? available[0].code +
        " · ₹" +
        available[0].fee / 100 +
        " + ₹" +
        available[0].fee / 500 +
        " = ₹" +
        (available[0].fee * 6) / 500
      : "Select a provider for a quote",
    profile: p[0]?.title || "Profile incomplete",
    verify: p[0]?.verified ? "Test only" : "Pending",
    agreement: p.filter((x: any) => x.agreed).length + " accepted",
    tracking: p[0]?.tracking ? "Sharing enabled" : "Sharing off",
    paid,
    threads: b.length + " booking threads",
    complaints:
      data.complaints.filter((x: any) => !x.resolved).length + " open",
    support:
      data.messages.filter((x: any) => x.owner).length + " support messages",
    summary: b.length + " bookings · " + available.length + " available",
    open: b.filter(
      (x: any) =>
        !["Released", "Cancelled", "Refunded", "Rejected"].includes(x.status),
    ).length,
    workforce:
      available.length +
      " available · " +
      data.locations.filter((x: any) => x.stale).length +
      " stale",
    pending: p.filter((x: any) => !x.verified).length + " pending",
    gross,
    differences: diff,
    approvals: pending.length,
    expenses: sum(q.filter((x: any) => x.kind === "Expense" && x.checker)),
    lab: sum(data.lab),
    gaps:
      data.services
        .filter((s: any) => !names.includes(s.title))
        .map((s: any) => s.title)
        .join(", ") || "All staffed",
    categories: names.join(", ") || "No available services",
    audit: data.audit.filter((x: any) => x.op === "disclose").length,
    report:
      "Collected " +
      sum(data.journal.filter((x: any) => x.credit === "Service escrow")) +
      " · " +
      gross +
      " · " +
      paid,
    status:
      "Connected · Booking " + (data.config.bookings_open ? "open" : "paused"),
    risk:
      sum(pending.filter((x: any) => x.kind === "Payout")) +
      " pending · " +
      diff,
  };
  let more = "";
  if (["price", "next", "paid", "threads"].includes(row[3])) {
    const o = data.orders?.[0];
    more =
      " · " +
      data.mode +
      " · " +
      (o ? o.status + " · expires " + o.expires : "No pending manual order") +
      (b[0]
        ? " · Customer payable " +
          sum([b[0]], "total") +
          " · Provider fee " +
          sum([b[0]], "fee") +
          " · " +
          b[0].status
        : "") +
      " · Never share a PIN or pay outside the approved order.";
  }
  if (
    data.rotation &&
    [
      "gross",
      "report",
      "differences",
      "risk",
      "approvals",
      "expenses",
      "summary",
      "paid",
    ].includes(row[3])
  ) {
    const r = data.rotation;
    more =
      " · Today " +
      (r.active ? "P" + r.active : "unconfigured") +
      " · Next " +
      (r.next ? "P" + r.next : "unconfigured") +
      " · Daily IST rotation" +
      " · Pending settlements " +
      data.settlements.filter((s: any) => !s.checker).length +
      " · Unique references enforced · Daily closings " +
      data.closings.length +
      data.balances
        .map(
          (s: any) =>
            " · P" +
            s.seat +
            " simulated " +
            sum([s], "simulated") +
            ", verified " +
            sum([s], "verified") +
            ", liabilities " +
            sum([s], "liabilities") +
            ", balance " +
            sum([s], "net") +
            ", unreconciled " +
            s.unreconciled,
        )
        .join("");
  }
  return row[2] + ". " + output[row[3]] + more;
}
