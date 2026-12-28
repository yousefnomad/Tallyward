import { useEffect, useRef, useState } from "react";
import { formatGBP as money, formatMinutes } from "./domain/money";
import { COMMISSIONERS } from "./domain/rules";
import { formatUKDate } from "./domain/dates";
import "./workspace.css";

const paths = {
  next: "M9 5l7 7-7 7",
  down: "M5 9l7 7 7-7",
  arrow: "M3 12h17m-6-6 6 6-6 6",
  calendar:
    "M4 5h16v16H4zM4 10h16M8 3v4M16 3v4M8 14h1m3 0h1m3 0h1M8 17h1m3 0h1",
  org: "M2 21h20M5 21V6l9-3v18m0-13 5 2v11M8.5 9h2m-2 4h2m-2 4h2",
  upload: "M12 16V3M6.5 8.5 12 3l5.5 5.5M4 14v6h16v-6",
  menu: "M3 6h18M3 12h18M3 18h18",
  close: "M5 5l14 14M19 5 5 19",
  clock: "M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 7v5l3 2",
  document: "M5 3h10l4 4v14H5zM14 3v5h5M9 12h6m-6 4h4",
  info: "M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 11v5m0-9v.4",
  chart: "M4 20V6m8 14V3m8 17V9M4 8l8-3 8 6",
  table: "M3 5h18v14H3zM3 10h18m-18 4h18M10 5v14",
  check: "M4 12l5 5L20 6",
  reset: "M4 11a8 8 0 1 1 2 7M4 4v7h7",
};
function Icon({ name, size = 17 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={paths[name]} />
    </svg>
  );
}
export function BrandMark({ size = 36 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 36 36"
      aria-hidden="true"
      fill="currentColor"
    >
      <path d="M4 5h4v15l-4 2zm8 0h4v11l-4 2zm8 0h4v7l-4 2zm8 0h4v3l-4 2zM4 30l4-2v3H4zm8-4 4-2v7h-4zm8-4 4-2v11h-4zm8-4 4-2v15h-4zM1 26 35 9v3.6l-34 17z" />
    </svg>
  );
}
function Filter({ label, icon, value, onChange, children }) {
  return (
    <label className="scope-filter">
      <Icon name={icon} />
      <select
        aria-label={label}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      >
        {children}
      </select>
      <Icon name="down" size={14} />
    </label>
  );
}
const agencyNames = {
  demo: "Willowbridge Homecare",
  acceptance: "Acceptance sample",
  imported: "Imported records",
};
export function WorkspaceHeader({
  page,
  go,
  records,
  reset,
  periods,
  period,
  commissioner,
  onPeriod,
  onCommissioner,
  openCount,
  asOf,
}) {
  const [menu, setMenu] = useState(false);
  const [account, setAccount] = useState(false);
  const navRef = useRef(null),
    accountRef = useRef(null),
    toggle = useRef(null);
  const resetDialog = useRef(null);
  useEffect(() => {
    const dismiss = (event) => {
      if (!accountRef.current?.contains(event.target)) setAccount(false);
      if (
        !navRef.current?.contains(event.target) &&
        !toggle.current?.contains(event.target)
      )
        setMenu(false);
    };
    const esc = (event) => {
      if (event.key !== "Escape") return;
      if (menu) toggle.current?.focus();
      if (account) accountRef.current?.querySelector("button")?.focus();
      setAccount(false);
      setMenu(false);
    };
    document.addEventListener("pointerdown", dismiss);
    document.addEventListener("focusin", dismiss);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("pointerdown", dismiss);
      document.removeEventListener("focusin", dismiss);
      document.removeEventListener("keydown", esc);
    };
  }, [menu, account]);
  useEffect(() => {
    if (menu) navRef.current?.querySelector("button")?.focus();
  }, [menu]);
  const jump = (id) => {
    setMenu(false);
    setAccount(false);
    go(id);
  };
  const titles = {
    overview: "Financial overview",
    discrepancies: "Discrepancies",
    funding: "Funding",
    recoveries: "Recoveries",
    import: "Import",
  };
  const nav = (id, label) => (
    <button
      key={id}
      type="button"
      onClick={() => jump(id)}
      className="nav-item"
      aria-current={page === id ? "page" : undefined}
    >
      {label}
      {id === "discrepancies" && openCount > 0 && (
        <span className="nav-count">
          {openCount}
          <span className="sr-only"> open</span>
        </span>
      )}
    </button>
  );
  return (
    <>
      <header className="mast">
        <div className="rail">
          <button
            type="button"
            ref={toggle}
            className="menu-btn"
            aria-label="Menu"
            aria-controls="sections"
            aria-expanded={menu}
            onClick={() => setMenu(!menu)}
          >
            <Icon name={menu ? "close" : "menu"} size={23} />
          </button>
          <button
            type="button"
            className="wordmark"
            onClick={() => jump("overview")}
            aria-label="Tallyward home"
          >
            <BrandMark />
            Tallyward
          </button>
          <nav
            id="sections"
            aria-label="Main"
            ref={navRef}
            className={"sidebar" + (menu ? " is-open" : "")}
          >
            {nav("overview", "Overview")}
            {nav("discrepancies", "Discrepancies")}
            {nav("funding", "Funding")}
            {nav("recoveries", "Recoveries")}
            <div className="mobile-import">{nav("import", "Import")}</div>
          </nav>
          <div className="agency" ref={accountRef}>
            <button
              className="agency-trigger"
              aria-expanded={account}
              onClick={() => setAccount(!account)}
              aria-label={agencyNames[records] + ", demo workspace"}
            >
              <span className="agency-seal">
                <Icon name="org" size={20} />
              </span>
              <span className="mobile-label">Demo</span>
              <span className="agency-name">
                {agencyNames[records]}
                <small className="demo-badge">Demo workspace</small>
              </span>
              <Icon name="down" size={14} />
            </button>
            {account && (
              <div className="agency-pop">
                <strong>{agencyNames[records]}</strong>
                <p>
                  Use fictional data only. Your files and decisions stay in this
                  browser.
                </p>
                <button
                  className="btn"
                  onClick={() => resetDialog.current.showModal()}
                >
                  <Icon name="reset" />
                  Reset demo
                </button>
              </div>
            )}
          </div>
          <dialog
            className="reset-dialog"
            ref={resetDialog}
            aria-labelledby="reset-title"
            onClose={() => accountRef.current?.querySelector("button")?.focus()}
          >
            <h2 id="reset-title">Reset this workspace?</h2>
            <p>
              This clears imported records, settlements and review notes from
              this browser and restores the Willowbridge demo.
            </p>
            <form method="dialog">
              <button className="btn" autoFocus>
                Cancel
              </button>
              <button
                className="btn btn-primary"
                onClick={() => {
                  reset();
                  setAccount(false);
                }}
              >
                Reset demo
              </button>
            </form>
          </dialog>
        </div>
      </header>
      <div className="rail heading-row">
        <div>
          <h1>{titles[page]}</h1>
          {page === "overview" && <p>As of {formatUKDate(asOf)}</p>}
        </div>
        {page !== "import" && (
          <div className="scope">
            {page !== "funding" && (
              <Filter
                icon="calendar"
                label="Period"
                value={period.id}
                onChange={onPeriod}
              >
                {periods.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.label}
                  </option>
                ))}
              </Filter>
            )}
            <Filter
              icon="org"
              label="Commissioner"
              value={commissioner}
              onChange={onCommissioner}
            >
              <option value="all">All commissioners</option>
              {COMMISSIONERS.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.shortName} ({c.id})
                </option>
              ))}
            </Filter>
            <button
              aria-label="Import CSV"
              className="import-btn"
              onClick={() => jump("import")}
            >
              <Icon name="upload" size={18} />
              Import<span> CSV</span>
            </button>
          </div>
        )}
      </div>
    </>
  );
}
const closed = new Set(["dismissed", "recovered", "closed_no_recovery"]);
export const active = (states, id) => !closed.has(states[id]?.status);
const payer = (id) => COMMISSIONERS.find((c) => c.id === id)?.shortName ?? id;
const issueNames = {
  unpaid: "Overdue invoice",
  unbilled: "Unbilled visit",
  rate_variance: "Rate difference",
  overbilling: "Overbilling",
  duplicate: "Duplicate billing",
};
const groupNames = {
  outstanding: "Overdue balances",
  underbilling: "Underbilling",
  overbilling: "Overbilling",
};
const groupOrder = ["outstanding", "underbilling", "overbilling"];

// The linework stays outside the reading area, like a printed ledger's edge.
function Engraving() {
  return (
    <svg
      className="engraving"
      viewBox="0 0 240 170"
      fill="none"
      aria-hidden="true"
    >
      {Array.from({ length: 42 }, (_, i) => (
        <path
          key={i}
          d={`M${10 + i * 2} -25 C${132 + i * 3} ${-5 + i * 2} ${54 + i * 2} ${128 - i * 3} 265 ${150 - i * 2}`}
          stroke="currentColor"
          strokeWidth=".85"
        />
      ))}
    </svg>
  );
}
function ReviewSummary({ result, states, onBranch, go, canBill, canPay }) {
  const [info, setInfo] = useState(false);
  const total = result.totals.reviewTotalPence;
  const groups = groupOrder.map((key) =>
    result.branches.find((b) => b.id === key),
  );
  return (
    <section
      className="review-summary tiles"
      aria-label="Review total by category"
    >
      <Engraving />
      <div className="summary-title">
        {canBill && !canPay ? "Partial amount for review" : "Amount for review"}
        <button
          type="button"
          aria-expanded={info}
          aria-label="About the review total"
          onClick={() => setInfo(!info)}
          onKeyDown={(e) => {
            if (e.key === "Escape") setInfo(false);
          }}
        >
          <Icon name="info" size={16} />
        </button>
      </div>
      <div id="hero-title">{canBill ? money(total) : "Incomplete"}</div>
      {info && (
        <div className="summary-note">
          This adds the original value of flagged items, including potential
          overbilling. It stays the same when you record a recovery.{" "}
          <button onClick={() => go("recoveries")}>See recoveries</button>
        </div>
      )}
      <div className="breakdown" aria-hidden="true">
        {total > 0 &&
          groups.map((b) => (
            <span key={b.id} data-key={b.id} style={{ flex: b.amountPence }} />
          ))}
      </div>
      {groups.map((b) => {
        const valid = b.id === "outstanding" ? canPay : canBill;
        const open = b.issueIds.filter((id) => active(states, id)).length;
        return (
          <button
            type="button"
            className="tile"
            key={b.id}
            data-key={b.id}
            disabled={!valid}
            onClick={() => onBranch(b.id === "outstanding" ? "unpaid" : b.id)}
          >
            <i />
            <span className="tile-label">{groupNames[b.id]}</span>
            <span className="tile-note sr-only">
              {open} open {open === 1 ? "issue" : "issues"}
            </span>
            <span className="tile-value">
              {valid ? money(b.amountPence) : "Not checked"}
            </span>
            <Icon name="next" size={14} />
          </button>
        );
      })}
    </section>
  );
}

// The width at each stop is linear in pence. All strands share the same
// Bezier tangents, so the thickness interpolates without misleading peaks.
function Ribbon({ stages, focus }) {
  const max = Math.max(...stages.map((s) => s.amount ?? 0), 1);
  const bands = stages.map((stage, i) => {
    const height = (stage.amount / max) * 102;
    const cy = [62, 100, 57, 78][i];
    return { x: 95 + 190 * i, y: cy - height / 2, h: height };
  });
  const point = (b, r) => b.y + b.h * r;
  function path(a, b, r, back = false) {
    const dir = back ? -1 : 1;
    return `C${a.x + dir * 88} ${point(a, r)} ${b.x - dir * 88} ${point(b, r)} ${b.x} ${point(b, r)}`;
  }
  return (
    <svg
      className="ribbon"
      viewBox="0 0 760 152"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="silk" x1="0" y1="0" x2="1" y2="0">
          <stop stopColor="#BCE5D5" />
          <stop offset=".42" stopColor="#79c3ab" />
          <stop offset="1" stopColor="#347d70" />
        </linearGradient>
        <pattern
          id="grid"
          width="9.5"
          height="9.5"
          patternUnits="userSpaceOnUse"
        >
          <circle cx="4.75" cy="4.75" r=".8" fill="#b2c7c0" />
        </pattern>
      </defs>
      <rect width="760" height="152" fill="url(#grid)" opacity=".64" />
      {bands.slice(1).map((b, i) => {
        const a = bands[i];
        if (
          stages[i].amount === null ||
          stages[i + 1].amount === null ||
          !(a.h + b.h)
        )
          return null;
        return (
          <g
            key={i}
            opacity={focus < 0 || focus === i || focus === i + 1 ? 1 : 0.38}
          >
            <path
              d={`M${a.x} ${a.y}${path(a, b, 0)}L${b.x} ${b.y + b.h}${path(b, a, 1, true)}Z`}
              fill="url(#silk)"
              opacity=".5"
            />
            {Array.from({ length: 37 }, (_, k) => (
              <path
                key={k}
                d={`M${a.x} ${point(a, k / 36)}${path(a, b, k / 36)}`}
                stroke={["#438e81", "#29796c", "#116055"][i]}
                opacity={0.22 + (0.6 * k) / 36}
                strokeWidth={0.9}
                fill="none"
              />
            ))}
          </g>
        );
      })}
      {bands.map((b, i) => (
        <g key={i}>
          <path d={`M${b.x} 0V152`} stroke="#638881" strokeDasharray="2 3" />
          {b.h > 0 && (
            <rect
              x={b.x - 5.5}
              y={b.y}
              width="11"
              height={b.h}
              rx="2.5"
              fill={
                focus === i
                  ? "#102d30"
                  : ["#4e9b87", "#347D70", "#246359", "#173d3f"][i]
              }
            />
          )}
        </g>
      ))}
    </svg>
  );
}
function Flow({ result, canPay, canBill, canDeliver, onBranch, go }) {
  const [table, setTable] = useState(false);
  const [focus, setFocus] = useState(-1);
  const t = result.totals;
  const equation = `Supported ${money(t.supportedPence)} − underbilling ${money(t.underbillingPence)} + overbilling ${money(t.overbillingPence)} = invoiced ${money(t.billedPence)}`;
  const stages = [
    [
      "Commissioned",
      canDeliver ? t.commissionedPence : null,
      `${formatMinutes(t.commissionedMinutes)} authorised. Unused capacity is not a loss.`,
      () => go("funding"),
    ],
    [
      "Delivered",
      canDeliver ? t.supportedPence : null,
      `${formatMinutes(t.supportedMinutes)} of authorised care delivered at agreed rates.`,
      () => onBranch("underbilling"),
    ],
    [
      "Invoiced",
      canBill ? t.billedPence : null,
      equation,
      () => onBranch("overbilling"),
    ],
    [
      "Received",
      canBill && canPay ? t.receivedPence : null,
      `${money(t.receivedPence)} applied to these lines. Excluded or unallocated receipts total ${money(t.excludedReceiptsPence)}.`,
      () => onBranch("unpaid"),
    ],
  ].map(([label, amount, note, action]) => ({
    label,
    amount,
    note:
      amount === null
        ? "Import the missing records to check this stage."
        : note,
    action,
    display: amount === null ? "Not checked" : money(amount),
  }));
  const description =
    canBill && canPay && t.billedPence > 0
      ? `${((100 * t.receivedPence) / t.billedPence).toFixed(1)}% of invoiced value received. Ribbon thickness shows value.`
      : "Select a stage to see the related records";
  return (
    <section className="cash" aria-label="Care to cash">
      <div className="section-line">
        <h2>Care to cash</h2>
        <div
          className="view-switch"
          role="group"
          aria-label="View cash flow as"
        >
          <button aria-pressed={!table} onClick={() => setTable(false)}>
            <Icon name="chart" size={15} />
            Flow
          </button>
          <button aria-pressed={table} onClick={() => setTable(true)}>
            <Icon name="table" size={15} />
            Table
          </button>
        </div>
      </div>
      {table ? (
        <div className="flow-table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Stage</th>
                <th className="num">Amount</th>
                <th>Basis</th>
              </tr>
            </thead>
            <tbody>
              {stages.map((s) => (
                <tr key={s.label}>
                  <th>{s.label}</th>
                  <td className="num">{s.display}</td>
                  <td>{s.note}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <td colSpan="3">
                  {canBill &&
                    (result.reconciliation.balanced
                      ? "Billing balances. "
                      : "Check the difference between supported and billed care. ")}
                  {canPay &&
                    `${money(t.outstandingPence)} overdue, counted once per invoice.`}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      ) : (
        <>
          <div className="flow">
            <Ribbon stages={stages} focus={focus} />
            {stages.map((s, i) => (
              <button
                key={s.label}
                className="flow-stage"
                aria-label={s.label + ": " + s.display + ". " + s.note}
                disabled={s.amount === null}
                onFocus={() => setFocus(i)}
                onBlur={() => setFocus(-1)}
                onMouseEnter={() => setFocus(i)}
                onMouseLeave={() => setFocus(-1)}
                onClick={s.action}
              >
                <span>{s.label}</span>
                <strong>{s.display}</strong>
              </button>
            ))}
          </div>
          <div className="flow-detail" aria-live="polite">
            <Icon name="info" size={16} />
            <span>{focus < 0 ? description : stages[focus].note}</span>
          </div>
        </>
      )}
    </section>
  );
}
function HeadingLink({ title, count, action }) {
  return (
    <div className="section-line">
      <h2>
        {title} {count !== null && <span className="count">{count}</span>}
      </h2>
      <button
        className="section-link"
        onClick={action}
        aria-label={"View all " + title.toLowerCase()}
      >
        View all <Icon name="arrow" size={16} />
      </button>
    </div>
  );
}
function IssueList({ items, onOpen, incomplete }) {
  return (
    <div className="issue-list">
      <div className="issue-columns column-titles" aria-hidden="true">
        <span>Issue</span>
        <span>Commissioner</span>
        <span>Age</span>
        <span>Amount</span>
      </div>
      {items.length === 0 && (
        <p className="empty">
          {incomplete
            ? "Import the remaining files to complete the review."
            : "No open issues in this selection."}
        </p>
      )}
      {items.slice(0, 5).map((item) => {
        const kind =
          item.direction === "outstanding" ? "outstanding" : item.direction;
        return (
          <button
            type="button"
            key={item.id}
            className="issue-columns issue-entry"
            onClick={() => onOpen(item.id)}
          >
            <span className="issue-desc">
              <span className="issue-symbol" data-key={kind}>
                <Icon
                  name={kind === "outstanding" ? "clock" : "document"}
                  size={18}
                />
              </span>
              <span>
                <strong>
                  {item.category === "unpaid" && item.meta.receivedPence > 0
                    ? "Part-paid invoice"
                    : (issueNames[item.category] ?? item.categoryLabel)}
                </strong>
                <small>{item.reference}</small>
              </span>
            </span>
            <span>{payer(item.commissionerId)}</span>
            <span>
              {item.ageDays} {item.ageDays === 1 ? "day" : "days"}
            </span>
            <strong>
              {item.amountPence === null ? "Unvalued" : money(item.amountPence)}
            </strong>
            <Icon name="next" size={15} />
          </button>
        );
      })}
    </div>
  );
}
function OrderList({ orders, onOpen, states, asOf, available }) {
  if (!available)
    return <p className="empty">Import orders to check funding deadlines.</p>;
  return (
    <div className="orders">
      {orders.length === 0 && (
        <p className="empty">No orders to review in the next 60 days.</p>
      )}
      {orders.slice(0, 4).map((item) => {
        const [day, month, year] = formatUKDate(item.eventDate).split(" ");
        const expired = item.eventDate < asOf;
        return (
          <button
            type="button"
            key={item.id}
            className="order-entry"
            onClick={() => onOpen(item.id)}
          >
            <time
              dateTime={item.eventDate}
              title={formatUKDate(item.eventDate)}
            >
              <strong>{day}</strong>
              {month}
              <span className="sr-only">{year}</span>
            </time>
            <span>
              <strong>
                {item.personRef} <span>/</span> {payer(item.commissionerId)}
              </strong>
              <small>{item.reference}</small>
            </span>
            <span className={expired ? "ended" : ""}>
              {states[item.id]?.renewal
                ? "Requested"
                : expired
                  ? "Expired"
                  : item.eventDate === asOf
                    ? "Ends today"
                    : "Expiring"}
            </span>
            <Icon name="next" size={15} />
          </button>
        );
      })}
    </div>
  );
}
export function Overview(props) {
  const { result, states, files, onOpen, go, onBranch, asOf } = props;
  const ran = (id) =>
    result.checks.some((check) => check.id === id && check.status === "ran");
  const canDeliver = ran("orders");
  const canBill = ran("unbilled");
  const canPay = ran("unpaid");
  const missing = Object.keys(files).filter((k) => !files[k]);
  const issues = result.issues
    .filter((i) => active(states, i.id))
    .sort(
      (a, b) =>
        (b.amountPence ?? -1) - (a.amountPence ?? -1) || b.ageDays - a.ageDays,
    );
  const orders = [...result.expiryIssues].sort((a, b) =>
    a.eventDate.localeCompare(b.eventDate),
  );
  const history = [...result.issues, ...orders]
    .flatMap((item) =>
      (states[item.id]?.history ?? []).map((h) => ({ ...h, item })),
    )
    .sort((a, b) => b.at.localeCompare(a.at));
  const { unknownValueCount, pendingAllocation } = result.totals;
  return (
    <div className="overview">
      {missing.length > 0 && (
        <p className="banner">
          Partial review. Import the missing files to complete the checks:{" "}
          {missing.join(", ")}.
        </p>
      )}
      {pendingAllocation.length > 0 && (
        <p className="banner">
          Check payment allocation for {pendingAllocation.join(", ")}. Their
          receipts and balances are excluded.
        </p>
      )}
      <div className="statement">
        <ReviewSummary {...{ result, states, onBranch, go, canBill, canPay }} />
        <Flow {...{ result, canPay, canBill, canDeliver, onBranch, go }} />
      </div>
      <div className="worklists">
        <section>
          <HeadingLink
            title="Review queue"
            count={issues.length}
            action={() => onBranch("")}
          />
          <IssueList
            incomplete={missing.length > 0}
            items={issues}
            onOpen={onOpen}
          />
          {unknownValueCount > 0 && (
            <p className="footnote">
              {unknownValueCount}{" "}
              {unknownValueCount === 1 ? "issue has" : "issues have"} no
              reliable monetary value and{" "}
              {unknownValueCount === 1 ? "is" : "are"} excluded from the total.
            </p>
          )}
        </section>
        <section>
          <HeadingLink
            title="Funding deadlines"
            count={files.orders ? orders.length : null}
            action={() => go("funding")}
          />
          <p className="column-titles">Expired or ending within 60 days</p>
          <OrderList
            available={files.orders}
            orders={orders}
            onOpen={onOpen}
            states={states}
            asOf={asOf}
          />
        </section>
      </div>
      {history.length > 0 && (
        <section className="decisions">
          <h2>Recent decisions</h2>
          {history.slice(0, 4).map((h, i) => (
            <button key={i} onClick={() => onOpen(h.item.id)}>
              <strong>{h.item.reference}</strong> {h.action}
              <small>
                {h.at} / {h.actor}
              </small>
            </button>
          ))}
        </section>
      )}
    </div>
  );
}
