// View layer recovered from the deployed Tallyward demo. Domain logic lives in src/domain.
import { parsePence } from "./domain/money";
import * as V from "react";
import * as uu from "react";
import * as Dg from "react-dom/client";
import * as r from "react/jsx-runtime";
import * as hn from "react/jsx-runtime";
import "./styles.css";
import {
  COMMISSIONERS as Me,
  DEMO_ORG as Pr,
  ISSUE_STATUS_LABELS as Jt,
  ISSUE_STATUS_ORDER as Zh,
} from "./domain/rules";
import {
  formatUKDate as X,
  todayLondon as md,
  nowLondonStamp as pa,
} from "./domain/dates";
import { formatGBP as F, formatMinutes as qt } from "./domain/money";
import { periodOptionsFor as Jh, runEngine as Ih } from "./domain/engine";
import {
  TABLE_COLUMNS as Un,
  datasetCsvs as vd,
  ACCEPTANCE_FIXTURE as uo,
  ACCEPTANCE_EXTRA_PAYMENT as Kl,
  buildDemoDataset as lu,
} from "./domain/fixtures";
import {
  TABLE_LABELS as Jl,
  TABLE_PURPOSE as hd,
  parseCsv as tg,
  sensitiveHeaders as ng,
  duplicateHeaders as ag,
  suggestTable as lg,
  suggestMapping as gd,
  applyMapping as bd,
  validateOrders as rg,
  validateVisits as ug,
  validateInvoiceLines as sg,
  validatePayments as cg,
  rowKey as yd,
  sheetRowsToCsv as _d,
} from "./domain/csv";
import {
  emptyState as Il,
  hasImportedData as mg,
  loadState as pg,
  saveState as vg,
  datasetFromImported as hg,
  applySheetImport as xd,
  issueStateOf as Qa,
  settledPence as Fl,
  withStatus as gg,
  addSettlement as bg,
  saveEvidenceText as yg,
  recordRenewal as _g,
  recoverySummary as xg,
  defaultRequestText as ou,
  downloadText as so,
} from "./lib/store";
var Tg = [
    { id: "overview", label: "Overview", hint: "Where the money stands" },
    {
      id: "discrepancies",
      label: "Discrepancies",
      hint: "Every issue in the period",
    },
    { id: "funding", label: "Funding", hint: "Orders, gaps and renewals" },
    {
      id: "recoveries",
      label: "Recoveries",
      hint: "Confirmed cash and evidence",
    },
    { id: "import", label: "Import", hint: "Bring in CSV exports" },
  ],
  M1 = {
    demo: "Willowbridge demo",
    acceptance: "acceptance fixture",
    imported: "imported CSVs",
  };
function BrandMark({ size: e = 28 }) {
  return r.jsxs("svg", {
    width: e,
    height: e,
    viewBox: "0 0 64 64",
    "aria-hidden": "true",
    focusable: "false",
    children: [
      r.jsx("rect", {
        width: "64",
        height: "64",
        rx: "14",
        fill: "#173D3F",
      }),
      r.jsxs("g", {
        fill: "none",
        stroke: "#BCE5D5",
        strokeWidth: "5",
        strokeLinecap: "round",
        children: [
          r.jsx("path", { d: "M14 18 L32 44 L50 18" }),
          r.jsx("path", { d: "M14 32 L32 44 L50 32" }),
          r.jsx("path", { d: "M20 46 L32 44 L44 46" }),
        ],
      }),
    ],
  });
}
function statusOf(e, t) {
  return e[t]?.status ?? "review";
}
function displayAmount(e) {
  return e.amountPence === null ? "Unknown value" : F(e.amountPence);
}
function Tallyward() {
  let [e, t] = V.useState(() => pg()),
    [n, a] = V.useState("overview"),
    [l, i] = V.useState(!1),
    [o, u] = V.useState(null),
    [s, c] = V.useState(!1),
    [h, _] = V.useState(""),
    [m, v] = V.useState(""),
    S = V.useRef(null),
    b = "Demo reviewer (local)";
  V.useEffect(() => {
    let H = vg(e);
    v(
      H
        ? ""
        : "This browser would not save your workspace (storage is full or blocked). Changes stay until you close the tab.",
    );
  }, [e]);
  let N = V.useMemo(() => lu(), []),
    d = mg(e),
    f = d ? "imported" : e.base,
    g = V.useMemo(
      () => (d ? hg(e) : e.base === "acceptance" ? uo : N),
      [d, e, N],
    ),
    x = V.useMemo(() => Jh(g), [g]),
    T =
      x.find((H) => H.id === e.periodId) ??
      (x[0].id === "all" ? (x[1] ?? x[0]) : x[0]),
    R = md(),
    y = V.useMemo(
      () =>
        Ih({
          dataset: g,
          period: T,
          commissionerId: e.commissionerId,
          asOf: R,
        }),
      [g, T, e.commissionerId, R],
    ),
    O = V.useMemo(() => [...y.issues, ...y.expiryIssues], [y]),
    w = o ? (O.find((H) => H.id === o) ?? null) : null,
    D = (H) => {
      ((S.current = document.activeElement), c(!1), u(H));
    },
    M = () => {
      (u(null), c(!1));
      let H = S.current;
      requestAnimationFrame(() => H?.focus?.());
    },
    q = (H) => {
      (a(H), i(!1));
    },
    G = (H) => {
      (_(H), q("discrepancies"));
    },
    te = () => {
      (t({ ...Il(), issueStates: {} }), u(null), c(!1), a("overview"));
    },
    Xe = V.useMemo(
      () =>
        y.issues.filter(
          (H) =>
            !["recovered", "closed_no_recovery", "dismissed"].includes(
              statusOf(e.issueStates, H.id),
            ),
        ).length,
      [y.issues, e.issueStates],
    ),
    Ft = (H, Fe, rt) => {
      t((A) => ({
        ...A,
        issueStates: gg(A.issueStates, H, Fe, rt, b, pa(), Jt[Fe]),
      }));
    },
    ha = (H, Fe) => {
      let rt = bg(e.issueStates, H, Fe, b, pa());
      return rt.error
        ? rt.error
        : (t((A) => ({ ...A, issueStates: rt.states })), null);
    },
    Gt = (H, Fe) => {
      t((rt) => ({ ...rt, issueStates: yg(rt.issueStates, H, Fe, b, pa()) }));
    },
    ka = (H, Fe, rt) => {
      t((A) => ({ ...A, issueStates: _g(A.issueStates, H, Fe, rt, b, pa()) }));
    },
    ga =
      e.commissionerId === "all"
        ? T.label
        : `${T.label} \xB7 ${Me.find((H) => H.id === e.commissionerId)?.shortName ?? e.commissionerId}`;
  return r.jsxs("div", {
    className: "app",
    children: [
      r.jsx("a", {
        className: "skip",
        href: "#main",
        children: "Skip to main content",
      }),
      r.jsxs("aside", {
        className: `sidebar${l ? " is-open" : ""}`,
        "aria-label": "Primary",
        children: [
          r.jsxs("div", {
            className: "brand",
            children: [
              r.jsx(BrandMark, { size: 32 }),
              r.jsxs("div", {
                children: [
                  r.jsx("p", {
                    className: "brand-name",
                    children: "Tallyward",
                  }),
                  r.jsx("p", {
                    className: "brand-tag",
                    children: "Every hour accounted for",
                  }),
                ],
              }),
            ],
          }),
          r.jsx("nav", {
            className: "nav",
            "aria-label": "Destinations",
            children: Tg.map((H) =>
              r.jsxs(
                "button",
                {
                  type: "button",
                  className: `nav-item${n === H.id ? " is-active" : ""}`,
                  "aria-current": n === H.id ? "page" : void 0,
                  onClick: () => q(H.id),
                  children: [
                    r.jsx("span", {
                      className: "nav-label",
                      children: H.label,
                    }),
                    r.jsx("span", {
                      className: "nav-hint",
                      children: H.hint,
                    }),
                    H.id === "discrepancies" &&
                      r.jsxs("span", {
                        className: "nav-count",
                        children: [Xe, " open"],
                      }),
                    H.id === "funding" &&
                      y.expiryIssues.length > 0 &&
                      r.jsxs("span", {
                        className: "nav-count",
                        children: [y.expiryIssues.length, " to watch"],
                      }),
                  ],
                },
                H.id,
              ),
            ),
          }),
          r.jsxs("div", {
            className: "sidebar-foot",
            children: [
              r.jsx("p", { className: "org", children: Pr.name }),
              r.jsx("p", {
                className: "fine-light",
                children: "Fictional agency \xB7 synthetic data only",
              }),
              r.jsx("p", {
                className: "fine-light",
                children: "Nothing leaves this browser.",
              }),
            ],
          }),
        ],
      }),
      l &&
        r.jsx("button", {
          type: "button",
          className: "scrim",
          "aria-label": "Close menu",
          onClick: () => i(!1),
        }),
      r.jsxs("div", {
        className: "workspace",
        children: [
          r.jsxs("header", {
            className: "toolbar",
            children: [
              r.jsxs("button", {
                type: "button",
                className: "menu-btn",
                "aria-label": "Open menu",
                "aria-expanded": l,
                onClick: () => i((H) => !H),
                children: [
                  r.jsx("span", {}),
                  r.jsx("span", {}),
                  r.jsx("span", {}),
                ],
              }),
              r.jsxs("div", {
                className: "toolbar-title",
                children: [
                  r.jsx("p", {
                    className: "eyebrow",
                    children: Tg.find((H) => H.id === n)?.label,
                  }),
                  r.jsx("p", { className: "period-label", children: ga }),
                ],
              }),
              r.jsxs("div", {
                className: "toolbar-controls",
                children: [
                  r.jsxs("label", {
                    className: "field",
                    children: [
                      r.jsx("span", { children: "Period" }),
                      r.jsx("select", {
                        value: T.id,
                        onChange: (H) =>
                          t((Fe) => ({ ...Fe, periodId: H.target.value })),
                        children: x.map((H) =>
                          r.jsx(
                            "option",
                            { value: H.id, children: H.label },
                            H.id,
                          ),
                        ),
                      }),
                    ],
                  }),
                  r.jsxs("label", {
                    className: "field",
                    children: [
                      r.jsx("span", { children: "Commissioner" }),
                      r.jsxs("select", {
                        value: e.commissionerId,
                        onChange: (H) =>
                          t((Fe) => ({
                            ...Fe,
                            commissionerId: H.target.value,
                          })),
                        children: [
                          r.jsx("option", {
                            value: "all",
                            children: "All commissioners",
                          }),
                          Me.map((H) =>
                            r.jsxs(
                              "option",
                              {
                                value: H.id,
                                children: [H.shortName, " (", H.id, ")"],
                              },
                              H.id,
                            ),
                          ),
                        ],
                      }),
                    ],
                  }),
                  r.jsxs("span", {
                    className: `demo-badge demo-${f}`,
                    title: "All records are fictional",
                    children: [
                      r.jsx("i", { "aria-hidden": "true" }),
                      " Demo data \xB7 ",
                      M1[f],
                    ],
                  }),
                  r.jsx("button", {
                    type: "button",
                    className: "btn btn-quiet",
                    onClick: te,
                    children: "Reset demo",
                  }),
                ],
              }),
            ],
          }),
          m &&
            r.jsx("p", {
              className: "banner banner-warn toolbar-banner",
              role: "status",
              children: m,
            }),
          r.jsxs("main", {
            id: "main",
            className: "main",
            tabIndex: -1,
            children: [
              n === "overview" &&
                r.jsx(Overview, {
                  result: y,
                  states: e.issueStates,
                  periodLabel: ga,
                  files: g.meta.files,
                  asOf: R,
                  onOpen: D,
                  onBranch: G,
                  go: q,
                }),
              n === "discrepancies" &&
                r.jsx(Discrepancies, {
                  result: y,
                  states: e.issueStates,
                  presetCategory: h,
                  onOpen: D,
                }),
              n === "funding" &&
                r.jsx(Funding, { result: y, states: e.issueStates, onOpen: D }),
              n === "recoveries" &&
                r.jsx(Recoveries, {
                  result: y,
                  states: e.issueStates,
                  onOpen: D,
                }),
              n === "import" &&
                r.jsx(ImportPage, {
                  pers: e,
                  onPers: t,
                  result: y,
                  onGoOverview: () => q("overview"),
                }),
            ],
          }),
        ],
      }),
      w &&
        r.jsx(
          InvestigationDrawer,
          {
            issue: w,
            issueState: Qa(e.issueStates, w.id),
            actor: b,
            printOpen: s,
            onTogglePrint: () => c((H) => !H),
            onClose: M,
            onStatus: Ft,
            onSettle: ha,
            onEvidence: Gt,
            onRenewal: ka,
            datasetName: g.meta.name,
          },
          w.id,
        ),
    ],
  });
}
function Overview(e) {
  const missing = Object.keys(e.files).filter((key) => !e.files[key]);
  const canBill = e.files.visits && e.files.orders && e.files.invoices;
  const canPay = canBill && e.files.payments;
  const available = {
    commissioned: e.files.visits && e.files.orders,
    delivered: e.files.visits && e.files.orders,
    invoiced: canBill,
    received: canPay,
  };
  const stageAmount = (stage) =>
    available[stage.id] ? F(stage.amount) : "Not checked";
  const openIssueCount = (branch) =>
    branch.issueIds.filter(
      (id) =>
        !["recovered", "closed_no_recovery", "dismissed"].includes(
          statusOf(n, id),
        ),
    ).length;

  let {
      result: t,
      states: n,
      periodLabel: a,
      asOf: l,
      onOpen: i,
      onBranch: o,
      go: u,
    } = e,
    s = t.totals,
    [c, h] = V.useState("delivered"),
    _ = [
      {
        id: "commissioned",
        label: "Commissioned",
        amount: s.commissionedPence,
        sub: `${qt(s.commissionedMinutes)} authorised`,
        note: `Authorised weekly capacity for the weeks in scope: ${qt(s.commissionedMinutes)} at agreed rates = ${F(s.commissionedPence)}. Capacity is not cash, and unused authorised hours are never drawn as a loss.`,
      },
      {
        id: "delivered",
        label: "Delivered",
        amount: s.supportedPence,
        sub: `${qt(s.supportedMinutes)} delivered`,
        note: `${qt(s.supportedMinutes)} of authorised care delivered at agreed rates = ${F(s.supportedPence)} supported.`,
      },
      {
        id: "invoiced",
        label: "Invoiced",
        amount: s.billedPence,
        sub: "authorised visits",
        note: `Billed for authorised visits: ${F(s.supportedPence)} supported \u2212 ${F(s.underbillingPence)} underbilling + ${F(s.overbillingPence)} overbilling = ${F(s.billedPence)}.`,
      },
      {
        id: "received",
        label: "Received",
        amount: s.receivedPence,
        sub: "cash against invoices",
        note: `Receipts applied to authorised lines = ${F(s.receivedPence)}. Excluded or unallocated receipts: ${F(s.excludedReceiptsPence)}.`,
      },
    ].map((stage) =>
      available[stage.id]
        ? stage
        : {
            ...stage,
            sub: "Missing data",
            note: "Import the missing files to check this stage.",
          },
    ),
    m = Math.max(1, ..._.map((w) => w.amount)),
    v = [
      { id: "underbilling", category: "underbilling", chip: "underbilling" },
      { id: "overbilling", category: "overbilling", chip: "overbilling" },
      { id: "outstanding", category: "unpaid", chip: "overdue" },
    ].map((w) => ({ ...w, branch: t.branches.find((D) => D.id === w.id) })),
    S = _.find((w) => w.id === c),
    b = v.find((w) => w.id === c)?.branch,
    N = t.issues
      .filter(
        (w) =>
          !["recovered", "closed_no_recovery", "dismissed"].includes(
            statusOf(n, w.id),
          ),
      )
      .slice()
      .sort((w, D) => (D.amountPence ?? -1) - (w.amountPence ?? -1))
      .slice(0, 3),
    d = Object.values(n)
      .flatMap((w) => w.history)
      .sort((w, D) => (w.at < D.at ? 1 : -1))
      .slice(0, 4),
    f = t.expiryIssues
      .slice()
      .sort((w, D) => (w.meta.bucketDays ?? -1) - (D.meta.bucketDays ?? -1)),
    g = 980,
    x = [24, 268, 512, 756],
    T = 200,
    R = 226,
    y = 132,
    O = [x[1] + 28, x[2] + 28, x[3] + 28];
  return r.jsxs("div", {
    className: "page",
    children: [
      missing.length > 0 &&
        r.jsx("p", {
          className: "banner",
          role: "status",
          children:
            "Partial review. Import the missing files to complete the checks: " +
            missing.join(", ") +
            ".",
        }),
      s.pendingAllocation.length > 0 &&
        r.jsx("p", {
          role: "status",
          children: `Check invoice allocation for ${s.pendingAllocation.join(", ")}. Partial payments and balances on these mixed invoices are excluded from this view.`,
        }),
      r.jsxs("section", {
        className: "hero",
        "aria-labelledby": "hero-title",
        children: [
          r.jsxs("div", {
            children: [
              r.jsxs("p", {
                className: "eyebrow",
                children: ["Amount requiring review \xB7 ", a],
              }),
              r.jsx("h1", {
                id: "hero-title",
                className: "hero-amount",
                children: canBill ? F(s.reviewTotalPence) : "Incomplete",
              }),
              r.jsxs("p", {
                className: "hero-sub",
                children: [
                  "Underbilling, overbilling exposure and overdue balances for the selected period. Reviewed as of ",
                  X(l),
                  ".",
                ],
              }),
            ],
          }),
          r.jsxs("div", {
            className: "hero-boundary",
            children: [
              r.jsx("p", {
                className: "fine",
                children:
                  "These figures reflect the imported records. Review decisions and settlements are tracked separately in Recoveries.",
              }),
              r.jsx("button", {
                type: "button",
                className: "btn btn-quiet",
                onClick: () => u("recoveries"),
                children: "View recoveries",
              }),
            ],
          }),
        ],
      }),
      r.jsxs("section", {
        className: "tiles",
        "aria-label": "Review total by category",
        children: [
          v.map((w) =>
            r.jsxs(
              "button",
              {
                type: "button",
                className: "tile",
                "data-tone": w.branch.tone,
                onClick: () => o(w.category),
                children: [
                  r.jsxs("span", {
                    className: "tile-label",
                    children: [
                      r.jsx("i", {
                        className: `dot dot-${w.branch.tone}`,
                        "aria-hidden": "true",
                      }),
                      w.branch.label,
                    ],
                  }),
                  r.jsx("span", {
                    className: "tile-value",
                    children: (w.id === "outstanding" ? canPay : canBill)
                      ? F(w.branch.amountPence)
                      : "Not checked",
                  }),
                  r.jsxs("span", {
                    className: "tile-note",
                    children: [
                      openIssueCount(w.branch),
                      " open ",
                      openIssueCount(w.branch) === 1 ? "issue" : "issues",
                      " \xB7 ",
                      w.branch.tone === "coral"
                        ? "coral \u2014 overbilling exposure"
                        : "amber \u2014 unresolved difference",
                    ],
                  }),
                ],
              },
              w.id,
            ),
          ),
          r.jsxs("div", {
            className: "tile tile-plain",
            children: [
              r.jsx("span", {
                className: "tile-label",
                children: "Unknown value",
              }),
              r.jsx("span", {
                className: "tile-value",
                children: s.unknownValueCount,
              }),
              r.jsx("span", {
                className: "tile-note",
                children:
                  "Issues with no reliable monetary value \u2014 never guessed",
              }),
            ],
          }),
        ],
      }),
      r.jsxs("section", {
        className: "panel",
        "aria-labelledby": "flow-title",
        children: [
          r.jsxs("div", {
            className: "panel-head",
            children: [
              r.jsxs("div", {
                children: [
                  r.jsx("h2", {
                    id: "flow-title",
                    children: "From commissioned care to cash",
                  }),
                  r.jsx("p", {
                    className: "section-sub",
                    children:
                      "Bar height grows with the amount. Amber marks unresolved differences; coral marks overbilling exposure.",
                  }),
                ],
              }),
              r.jsxs("ul", {
                className: "legend",
                "aria-label": "Legend",
                children: [
                  r.jsxs("li", {
                    children: [
                      r.jsx("i", {
                        className: "swatch swatch-petrol",
                        "aria-hidden": "true",
                      }),
                      " Stage amount",
                    ],
                  }),
                  r.jsxs("li", {
                    children: [
                      r.jsx("i", {
                        className: "swatch swatch-amber",
                        "aria-hidden": "true",
                      }),
                      " Amber \u2014 unresolved difference",
                    ],
                  }),
                  r.jsxs("li", {
                    children: [
                      r.jsx("i", {
                        className: "swatch swatch-coral",
                        "aria-hidden": "true",
                      }),
                      " Coral \u2014 overbilling exposure",
                    ],
                  }),
                ],
              }),
            ],
          }),
          r.jsx("div", {
            className: "flow-wrap",
            children: r.jsxs("svg", {
              className: "flow",
              viewBox: `0 0 ${g} 296`,
              role: "group",
              "aria-label": "Money flow from commissioned to received",
              children: [
                _.slice(0, 3).map((w, D) => {
                  let M = 14 + (w.amount / m) * y,
                    q = _[D + 1];
                  if (!q) return null;
                  let G = 14 + (q.amount / m) * y,
                    te = R - M / 2,
                    Xe = R - G / 2;
                  return r.jsx(
                    "path",
                    {
                      className: "flow-link",
                      d: `M${x[D] + T} ${te} C${x[D] + T + 26} ${te}, ${x[D + 1] - 26} ${Xe}, ${x[D + 1]} ${Xe}`,
                    },
                    w.id,
                  );
                }),
                v.map((w, D) =>
                  r.jsxs(
                    "g",
                    {
                      className: "flow-branch",
                      "data-tone": w.branch.tone,
                      role: "button",
                      tabIndex: 0,
                      "aria-label": `${w.branch.label}: ${F(w.branch.amountPence)}. ${w.branch.note} Open in Discrepancies.`,
                      onClick: () => o(w.category),
                      onKeyDown: (M) => {
                        (M.key === "Enter" || M.key === " ") &&
                          (M.preventDefault(), o(w.category));
                      },
                      onFocus: () => h(w.id),
                      onMouseEnter: () => h(w.id),
                      children: [
                        r.jsx("rect", {
                          x: O[D],
                          y: 16,
                          width: T - 20,
                          height: 32,
                          rx: 8,
                        }),
                        r.jsxs("text", {
                          x: O[D] + T / 2 - 10,
                          y: 37,
                          textAnchor: "middle",
                          className: "flow-branch-text",
                          children: [
                            w.branch.amountPence === 0
                              ? "\xB1"
                              : w.branch.tone === "coral"
                                ? "+"
                                : "\u2212",
                            F(w.branch.amountPence),
                            " ",
                            w.chip,
                          ],
                        }),
                      ],
                    },
                    w.id,
                  ),
                ),
                _.map((w, D) => {
                  let M = 14 + (w.amount / m) * y,
                    q = w.id === "received",
                    G =
                      w.id === "delivered"
                        ? "underbilling"
                        : w.id === "invoiced"
                          ? "overbilling"
                          : "unpaid";
                  return r.jsxs(
                    "g",
                    {
                      className: "flow-stage",
                      role: "button",
                      tabIndex: 0,
                      "aria-label": `${w.label}: ${stageAmount(w)}. ${w.note} Press Enter for the ledger.`,
                      onClick: () => o(G),
                      onKeyDown: (te) => {
                        (te.key === "Enter" || te.key === " ") &&
                          (te.preventDefault(), o(G));
                      },
                      onFocus: () => h(w.id),
                      onMouseEnter: () => h(w.id),
                      children: [
                        r.jsx("rect", {
                          className: `flow-bar${q ? " is-total" : ""}`,
                          x: x[D],
                          y: R - M,
                          width: T,
                          height: M,
                          rx: 10,
                        }),
                        r.jsx("text", {
                          x: x[D],
                          y: R - M - 10,
                          className: "flow-value",
                          children: stageAmount(w),
                        }),
                        r.jsx("text", {
                          x: x[D],
                          y: R + 24,
                          className: "flow-label",
                          children: w.label,
                        }),
                        r.jsx("text", {
                          x: x[D],
                          y: R + 42,
                          className: "flow-sub",
                          children: w.sub,
                        }),
                      ],
                    },
                    w.id,
                  );
                }),
              ],
            }),
          }),
          r.jsxs("p", {
            className: "flow-detail",
            "aria-live": "polite",
            children: [
              S
                ? S.note
                : b
                  ? `${b.label}: ${F(b.amountPence)} \u2014 ${b.note}`
                  : "Focus or hover a stage for exact totals.",
              " ",
              r.jsx("span", {
                className: "fine",
                children: "Click or press Enter to open the ledger.",
              }),
            ],
          }),
          !t.reconciliation.balanced &&
            r.jsx("p", {
              className: "banner banner-warn",
              role: "note",
              children:
                "Stages are shown separately because supported \u2212 underbilling + overbilling does not equal the invoiced total for this selection. Check the file status under Import before relying on these totals.",
            }),
          r.jsxs("details", {
            className: "flow-table-wrap",
            open: !0,
            children: [
              r.jsx("summary", {
                children: "Table equivalent of the flow",
              }),
              r.jsx("div", {
                className: "table-scroll",
                children: r.jsxs("table", {
                  className: "data-table",
                  children: [
                    r.jsx("thead", {
                      children: r.jsxs("tr", {
                        children: [
                          r.jsx("th", { scope: "col", children: "Stage" }),
                          r.jsx("th", {
                            scope: "col",
                            className: "num",
                            children: "Amount",
                          }),
                          r.jsx("th", { scope: "col", children: "Basis" }),
                        ],
                      }),
                    }),
                    r.jsx("tbody", {
                      children: _.map((w) =>
                        r.jsxs(
                          "tr",
                          {
                            children: [
                              r.jsx("th", {
                                scope: "row",
                                children: w.label,
                              }),
                              r.jsx("td", {
                                className: "num",
                                children: stageAmount(w),
                              }),
                              r.jsx("td", { children: w.note }),
                            ],
                          },
                          w.id,
                        ),
                      ),
                    }),
                    r.jsx("tfoot", {
                      children: r.jsxs("tr", {
                        children: [
                          r.jsx("th", {
                            scope: "row",
                            children: "Reconciliation",
                          }),
                          r.jsx("td", {
                            className: "num",
                            children: F(t.reconciliation.billedPence),
                          }),
                          r.jsxs("td", {
                            children: [
                              "Supported ",
                              F(t.reconciliation.supportedPence),
                              " \u2212 underbilling ",
                              F(t.reconciliation.underbillingPence),
                              " + overbilling",
                              " ",
                              F(t.reconciliation.overbillingPence),
                              " = invoiced ",
                              F(t.reconciliation.billedPence),
                              " ",
                              t.reconciliation.balanced
                                ? "(balanced)"
                                : "(not balanced)",
                              ". Overdue balances of ",
                              F(s.outstandingPence),
                              " are counted once, at invoice level, and are not added again to underbilling.",
                            ],
                          }),
                        ],
                      }),
                    }),
                  ],
                }),
              }),
            ],
          }),
        ],
      }),
      r.jsxs("div", {
        className: "grid-3",
        children: [
          r.jsxs("section", {
            className: "panel",
            "aria-labelledby": "next-title",
            children: [
              r.jsx("h2", {
                id: "next-title",
                children: "Next three actions",
              }),
              N.length === 0
                ? r.jsx("p", {
                    className: "empty",
                    children:
                      "Nothing open for this selection. Dismissed, recovered and closed issues are hidden here.",
                  })
                : r.jsx("ol", {
                    className: "actions",
                    children: N.map((w) =>
                      r.jsx(
                        "li",
                        {
                          children: r.jsxs("button", {
                            type: "button",
                            className: "action-btn",
                            onClick: () => i(w.id),
                            children: [
                              r.jsx("span", {
                                className: "action-title",
                                children: w.title,
                              }),
                              r.jsxs("span", {
                                className: "action-meta",
                                children: [
                                  r.jsx("b", { children: displayAmount(w) }),
                                  " \xB7 ",
                                  w.categoryLabel,
                                  " \xB7 ",
                                  w.reference,
                                ],
                              }),
                            ],
                          }),
                        },
                        w.id,
                      ),
                    ),
                  }),
            ],
          }),
          r.jsxs("section", {
            className: "panel",
            "aria-labelledby": "exp-title",
            children: [
              r.jsx("h2", {
                id: "exp-title",
                children: "Expired and upcoming orders",
              }),
              f.length === 0
                ? r.jsx("p", {
                    className: "empty",
                    children:
                      "No orders end within the next 60 days for this selection.",
                  })
                : r.jsx("ul", {
                    className: "mini-list",
                    children: f.slice(0, 5).map((w) =>
                      r.jsxs(
                        "li",
                        {
                          children: [
                            r.jsxs("button", {
                              type: "button",
                              className: "link-btn",
                              onClick: () => i(w.id),
                              children: [
                                w.reference,
                                r.jsxs("span", {
                                  className: "muted",
                                  children: [
                                    " ",
                                    "\xB7 ",
                                    w.personRef,
                                    " \xB7 ",
                                    w.commissionerId,
                                  ],
                                }),
                              ],
                            }),
                            r.jsx("span", {
                              className: "chip",
                              "data-tone":
                                w.meta.bucketDays === null ? "coral" : "amber",
                              children:
                                w.meta.bucketDays === null
                                  ? "Ended \u2014 no renewal on file"
                                  : `Ends ${X(w.eventDate)}`,
                            }),
                          ],
                        },
                        w.id,
                      ),
                    ),
                  }),
              r.jsx("button", {
                type: "button",
                className: "btn btn-quiet",
                onClick: () => u("funding"),
                children: "Open funding timeline",
              }),
            ],
          }),
          r.jsxs("section", {
            className: "panel",
            "aria-labelledby": "dec-title",
            children: [
              r.jsx("h2", {
                id: "dec-title",
                children: "Recent decisions",
              }),
              d.length === 0
                ? r.jsx("p", {
                    className: "empty",
                    children:
                      "No decisions recorded yet. Open an issue to confirm it, dismiss it with a reason, or record evidence.",
                  })
                : r.jsx("ul", {
                    className: "mini-list",
                    children: d.map((w, D) =>
                      r.jsxs(
                        "li",
                        {
                          children: [
                            r.jsx("span", {
                              className: "decision",
                              children: w.action,
                            }),
                            r.jsxs("span", {
                              className: "fine",
                              children: [w.at, " \xB7 ", w.actor],
                            }),
                          ],
                        },
                        D,
                      ),
                    ),
                  }),
            ],
          }),
        ],
      }),
    ],
  });
}
function Discrepancies(e) {
  let { result: t, states: n, presetCategory: a, onOpen: l } = e,
    [i, o] = V.useState(""),
    [u, s] = V.useState(""),
    [c, h] = V.useState("value");
  V.useEffect(() => {
    a && s(a);
  }, [a]);
  let _ = V.useMemo(() => {
      let S = new Map();
      for (let b of t.issues) S.set(b.category, b.categoryLabel);
      return Array.from(S.entries());
    }, [t.issues]),
    m = V.useMemo(() => {
      let S = i.trim().toLowerCase(),
        N = t.issues
          .filter((d) =>
            (u === "underbilling" && d.direction !== "underbilling") ||
            (u === "overbilling" && d.direction !== "overbilling") ||
            (u &&
              u !== "underbilling" &&
              u !== "overbilling" &&
              d.category !== u)
              ? !1
              : S
                ? [
                    d.reference,
                    d.personRef,
                    d.commissionerId,
                    d.categoryLabel,
                    d.title,
                    d.invoiceId ?? "",
                    d.visitId ?? "",
                  ]
                    .join(" ")
                    .toLowerCase()
                    .includes(S)
                : !0,
          )
          .slice();
      return (
        c === "value"
          ? N.sort((d, f) => (f.amountPence ?? -1) - (d.amountPence ?? -1))
          : c === "age"
            ? N.sort((d, f) => f.ageDays - d.ageDays)
            : N.sort((d, f) => d.reference.localeCompare(f.reference)),
        N
      );
    }, [t.issues, i, u, c]),
    v = () => {
      let S = [
          "Reference",
          "Commissioner",
          "Person",
          "Category",
          "Value (GBP)",
          "Age (days)",
          "Owner",
          "Status",
          "Issue",
          "Rule",
          "Event date",
        ],
        b = m.map((N) => [
          N.reference,
          N.commissionerId,
          N.personRef,
          N.categoryLabel,
          N.amountPence === null
            ? "Unknown value"
            : (N.amountPence / 100).toFixed(2),
          String(N.ageDays),
          N.owner,
          Jt[statusOf(n, N.id)],
          N.title,
          `${N.rule.id} ${N.rule.version}`,
          N.eventDate,
        ]);
      so(
        `tallyward-discrepancies-${t.scope.periodId}-${t.scope.commissionerId}.csv`,
        encodeRow(S, b),
      );
    };
  return r.jsxs("div", {
    className: "page",
    children: [
      r.jsxs("header", {
        className: "page-head",
        children: [
          r.jsxs("div", {
            children: [
              r.jsx("h1", {
                className: "page-title",
                children: "Discrepancies",
              }),
              r.jsxs("p", {
                className: "section-sub",
                children: [
                  t.scope.periodLabel,
                  " \xB7 ",
                  m.length,
                  " of ",
                  t.issues.length,
                  " issues shown. Open a row for the source records, the exact calculation and the rule version used.",
                ],
              }),
            ],
          }),
          r.jsx("button", {
            type: "button",
            className: "btn",
            onClick: v,
            disabled: m.length === 0,
            children: "Export CSV",
          }),
        ],
      }),
      r.jsxs("div", {
        className: "filters",
        role: "search",
        children: [
          r.jsxs("label", {
            className: "field field-grow",
            children: [
              r.jsx("span", { children: "Search" }),
              r.jsx("input", {
                type: "search",
                value: i,
                onChange: (S) => o(S.target.value),
                placeholder: "Reference, person, invoice, commissioner\u2026",
              }),
            ],
          }),
          r.jsxs("label", {
            className: "field",
            children: [
              r.jsx("span", { children: "Category" }),
              r.jsxs("select", {
                value: u,
                onChange: (S) => s(S.target.value),
                children: [
                  r.jsx("option", {
                    value: "",
                    children: "All categories",
                  }),
                  r.jsx("option", {
                    value: "underbilling",
                    children: "Underbilling (not invoiced or billed short)",
                  }),
                  r.jsx("option", {
                    value: "overbilling",
                    children: "Overbilling exposure",
                  }),
                  _.filter(
                    ([S]) =>
                      !["unbilled", "rate_variance", "overbilling"].includes(S),
                  ).map(([S, b]) =>
                    r.jsx("option", { value: S, children: b }, S),
                  ),
                ],
              }),
            ],
          }),
          r.jsxs("label", {
            className: "field",
            children: [
              r.jsx("span", { children: "Sort" }),
              r.jsxs("select", {
                value: c,
                onChange: (S) => h(S.target.value),
                children: [
                  r.jsx("option", {
                    value: "value",
                    children: "Value, largest first",
                  }),
                  r.jsx("option", {
                    value: "age",
                    children: "Age, oldest first",
                  }),
                  r.jsx("option", {
                    value: "reference",
                    children: "Reference, A\u2013Z",
                  }),
                ],
              }),
            ],
          }),
        ],
      }),
      m.length === 0
        ? r.jsx("p", {
            className: "empty panel",
            children: "No issues match these filters.",
          })
        : r.jsx("div", {
            className: "table-scroll panel panel-flush",
            children: r.jsxs("table", {
              className: "data-table ledger",
              children: [
                r.jsx("thead", {
                  children: r.jsxs("tr", {
                    children: [
                      r.jsx("th", { scope: "col", children: "Reference" }),
                      r.jsx("th", {
                        scope: "col",
                        children: "Commissioner",
                      }),
                      r.jsx("th", { scope: "col", children: "Category" }),
                      r.jsx("th", {
                        scope: "col",
                        className: "num",
                        children: "Value",
                      }),
                      r.jsx("th", {
                        scope: "col",
                        className: "num",
                        children: "Age",
                      }),
                      r.jsx("th", { scope: "col", children: "Owner" }),
                      r.jsx("th", { scope: "col", children: "Status" }),
                    ],
                  }),
                }),
                r.jsx("tbody", {
                  children: m.map((S) =>
                    r.jsxs(
                      "tr",
                      {
                        className: "clickable",
                        onClick: () => l(S.id),
                        children: [
                          r.jsxs("th", {
                            scope: "row",
                            children: [
                              r.jsx("button", {
                                type: "button",
                                className: "row-btn",
                                onClick: (b) => {
                                  (b.stopPropagation(), l(S.id));
                                },
                                children: S.reference,
                              }),
                              r.jsx("span", {
                                className: "row-title",
                                children: S.title,
                              }),
                            ],
                          }),
                          r.jsx("td", {
                            "data-label": "Commissioner",
                            children: S.commissionerId,
                          }),
                          r.jsx("td", {
                            "data-label": "Category",
                            children: r.jsx("span", {
                              className: "chip",
                              "data-tone": S.tone,
                              children: S.categoryLabel,
                            }),
                          }),
                          r.jsx("td", {
                            "data-label": "Value",
                            className: "num",
                            children: displayAmount(S),
                          }),
                          r.jsxs("td", {
                            "data-label": "Age",
                            className: "num",
                            children: [
                              S.ageDays,
                              " ",
                              S.ageDays === 1 ? "day" : "days",
                            ],
                          }),
                          r.jsx("td", {
                            "data-label": "Owner",
                            children: S.owner,
                          }),
                          r.jsx("td", {
                            "data-label": "Status",
                            children: Jt[statusOf(n, S.id)],
                          }),
                        ],
                      },
                      S.id,
                    ),
                  ),
                }),
              ],
            }),
          }),
      r.jsx("p", {
        className: "fine",
        children:
          "CSV exports escape spreadsheet formula characters so untrusted cells are never evaluated. The funding expiry list lives under Funding.",
      }),
    ],
  });
}
function Funding(e) {
  let { result: t, states: n, onOpen: a } = e,
    l = t.expiryIssues
      .slice()
      .sort(
        (o, u) =>
          (o.meta.bucketDays ?? -1) - (u.meta.bucketDays ?? -1) ||
          o.eventDate.localeCompare(u.eventDate),
      ),
    i = [
      {
        title: "Funding gaps \u2014 order ended, no replacement on file",
        note: "Care delivered after the end date sits outside authorised totals until cover is confirmed. A gap is not proof that funding has stopped.",
        items: l.filter((o) => o.meta.bucketDays === null),
      },
      {
        title: "Expiring within 7 days",
        note: "Send a renewal request today and set a follow-up date.",
        items: l.filter((o) => o.meta.bucketDays === 7),
      },
      {
        title: "Expiring within 8\u201314 days",
        note: "Confirm renewal is in progress with the commissioner.",
        items: l.filter((o) => o.meta.bucketDays === 14),
      },
      {
        title: "Expiring within 15\u201330 days",
        note: "Plan the renewal conversation.",
        items: l.filter((o) => o.meta.bucketDays === 30),
      },
      {
        title: "Expiring within 31\u201360 days",
        note: "For information \u2014 one reminder per order, never duplicated.",
        items: l.filter((o) => o.meta.bucketDays === 60),
      },
    ];
  return r.jsxs("div", {
    className: "page",
    children: [
      r.jsx("header", {
        className: "page-head",
        children: r.jsxs("div", {
          children: [
            r.jsx("h1", { className: "page-title", children: "Funding" }),
            r.jsxs("p", {
              className: "section-sub",
              children: [
                "Authorised orders reviewed as of ",
                X(t.asOf),
                ". One issue per order; recording a renewal request updates that order and never creates a duplicate reminder.",
              ],
            }),
          ],
        }),
      }),
      l.length === 0 &&
        r.jsx("p", {
          className: "empty panel",
          children:
            "No orders end within the next 60 days and none have ended without a replacement.",
        }),
      i.map((o) =>
        o.items.length === 0
          ? null
          : r.jsxs(
              "section",
              {
                className: "panel",
                "aria-labelledby": `fg-${o.title}`,
                children: [
                  r.jsx("h2", { id: `fg-${o.title}`, children: o.title }),
                  r.jsx("p", {
                    className: "section-sub",
                    children: o.note,
                  }),
                  r.jsx("div", {
                    className: "table-scroll",
                    children: r.jsxs("table", {
                      className: "data-table",
                      children: [
                        r.jsx("thead", {
                          children: r.jsxs("tr", {
                            children: [
                              r.jsx("th", {
                                scope: "col",
                                children: "Order",
                              }),
                              r.jsx("th", {
                                scope: "col",
                                children: "Person",
                              }),
                              r.jsx("th", {
                                scope: "col",
                                children: "Commissioner",
                              }),
                              r.jsx("th", {
                                scope: "col",
                                children: "Order ends",
                              }),
                              r.jsx("th", {
                                scope: "col",
                                children: "Renewal request",
                              }),
                              r.jsx("th", {
                                scope: "col",
                                children: "Status",
                              }),
                              r.jsx("th", {
                                scope: "col",
                                children: r.jsx("span", {
                                  className: "sr-only",
                                  children: "Open",
                                }),
                              }),
                            ],
                          }),
                        }),
                        r.jsx("tbody", {
                          children: o.items.map((u) => {
                            let s = n[u.id];
                            return r.jsxs(
                              "tr",
                              {
                                children: [
                                  r.jsx("th", {
                                    scope: "row",
                                    children: u.reference,
                                  }),
                                  r.jsx("td", { children: u.personRef }),
                                  r.jsx("td", {
                                    children: u.commissionerId,
                                  }),
                                  r.jsx("td", {
                                    children: X(u.eventDate),
                                  }),
                                  r.jsx("td", {
                                    children: s?.renewal
                                      ? r.jsxs(r.Fragment, {
                                          children: [
                                            "Requested ",
                                            s.renewal.requestedAt,
                                            " \xB7 follow up ",
                                            X(s.renewal.followUpDate),
                                          ],
                                        })
                                      : r.jsx("span", {
                                          className: "muted",
                                          children: "Not recorded",
                                        }),
                                  }),
                                  r.jsx("td", {
                                    children: Jt[statusOf(n, u.id)],
                                  }),
                                  r.jsx("td", {
                                    children: r.jsx("button", {
                                      type: "button",
                                      className: "btn btn-small",
                                      onClick: () => a(u.id),
                                      children: "Open",
                                    }),
                                  }),
                                ],
                              },
                              u.id,
                            );
                          }),
                        }),
                      ],
                    }),
                  }),
                ],
              },
              o.title,
            ),
      ),
      r.jsx("p", {
        className: "fine",
        children:
          "Expiry checks are commissioner-scoped and based on the review date, so they do not change with the period selector.",
      }),
    ],
  });
}
function Recoveries(e) {
  let { result: t, states: n, onOpen: a } = e,
    l = xg(t.issues, n),
    i = t.issues.filter(
      (o) =>
        (n[o.id]?.settlements.length ?? 0) > 0 ||
        ["partially_recovered", "recovered"].includes(statusOf(n, o.id)),
    );
  return r.jsxs("div", {
    className: "page",
    children: [
      r.jsx("header", {
        className: "page-head",
        children: r.jsxs("div", {
          children: [
            r.jsx("h1", {
              className: "page-title",
              children: "Recoveries",
            }),
            r.jsx("p", {
              className: "section-sub",
              children:
                "Cash is only recognised when payment evidence is recorded. Cash dated within the original period is shown separately from genuinely recovered underbilling.",
            }),
          ],
        }),
      }),
      r.jsxs("section", {
        className: "tiles",
        "aria-label": "Recovery summary",
        children: [
          r.jsxs("div", {
            className: "tile tile-plain",
            children: [
              r.jsx("span", {
                className: "tile-label",
                children: "Confirmed recoveries",
              }),
              r.jsx("span", {
                className: "tile-value",
                children: F(l.confirmedRecoveriesPence),
              }),
              r.jsxs("span", {
                className: "tile-note",
                children: [
                  "Recovered underbilling ",
                  F(l.underbillingRecoveredPence),
                  " + payments against overdue invoices ",
                  F(l.otherResolvedPence),
                ],
              }),
            ],
          }),
          r.jsxs("div", {
            className: "tile tile-plain",
            children: [
              r.jsx("span", {
                className: "tile-label",
                children: "Cash received earlier",
              }),
              r.jsx("span", {
                className: "tile-value",
                children: F(l.cashReceivedEarlierPence),
              }),
              r.jsx("span", {
                className: "tile-note",
                children:
                  "Dated within the period it relates to \u2014 not new recovery",
              }),
            ],
          }),
          r.jsxs("div", {
            className: "tile tile-plain",
            children: [
              r.jsx("span", {
                className: "tile-label",
                children: "Still recoverable",
              }),
              r.jsx("span", {
                className: "tile-value",
                children: F(l.recoverableOutstandingPence),
              }),
              r.jsx("span", {
                className: "tile-note",
                children:
                  "Open underbilling and overdue balances not yet settled",
              }),
            ],
          }),
          r.jsxs("div", {
            className: "tile tile-plain",
            children: [
              r.jsx("span", {
                className: "tile-label",
                children: "Issues with settlement activity",
              }),
              r.jsx("span", {
                className: "tile-value",
                children: i.length,
              }),
              r.jsx("span", {
                className: "tile-note",
                children: "Partially recovered or recovered",
              }),
            ],
          }),
        ],
      }),
      r.jsxs("section", {
        className: "panel",
        children: [
          r.jsx("h2", { children: "Settlements recorded" }),
          i.length === 0
            ? r.jsx("p", {
                className: "empty",
                children:
                  "No settlements yet. Open an underbilling or overdue invoice issue, add the remittance or bank reference, then record the amount received. A partial receipt sets the issue to \u201CPartially recovered\u201D; the balance stays here until paid.",
              })
            : r.jsx("div", {
                className: "table-scroll",
                children: r.jsxs("table", {
                  className: "data-table",
                  children: [
                    r.jsx("thead", {
                      children: r.jsxs("tr", {
                        children: [
                          r.jsx("th", { scope: "col", children: "Issue" }),
                          r.jsx("th", {
                            scope: "col",
                            children: "Reference",
                          }),
                          r.jsx("th", {
                            scope: "col",
                            className: "num",
                            children: "Value",
                          }),
                          r.jsx("th", {
                            scope: "col",
                            className: "num",
                            children: "Settled",
                          }),
                          r.jsx("th", {
                            scope: "col",
                            children: "Status",
                          }),
                          r.jsx("th", {
                            scope: "col",
                            children: "Settlements",
                          }),
                        ],
                      }),
                    }),
                    r.jsx("tbody", {
                      children: i.map((o) => {
                        let u = Qa(n, o.id);
                        return r.jsxs(
                          "tr",
                          {
                            children: [
                              r.jsx("th", {
                                scope: "row",
                                children: r.jsx("button", {
                                  type: "button",
                                  className: "row-btn",
                                  onClick: () => a(o.id),
                                  children: o.categoryLabel,
                                }),
                              }),
                              r.jsx("td", { children: o.reference }),
                              r.jsx("td", {
                                className: "num",
                                children: displayAmount(o),
                              }),
                              r.jsx("td", {
                                className: "num",
                                children: F(Fl(u)),
                              }),
                              r.jsx("td", { children: Jt[u.status] }),
                              r.jsx("td", {
                                children: u.settlements.map((s) =>
                                  r.jsxs(
                                    "div",
                                    {
                                      className: "fine",
                                      children: [
                                        F(s.amountPence),
                                        " on ",
                                        X(s.receivedDate),
                                        " \xB7",
                                        " ",
                                        s.kind === "recovered_underbilling"
                                          ? "recovered underbilling"
                                          : s.kind === "cash_received_earlier"
                                            ? "cash received earlier"
                                            : "payment against overdue invoice",
                                        " \xB7 evidence",
                                        " ",
                                        s.evidenceRef,
                                      ],
                                    },
                                    s.id,
                                  ),
                                ),
                              }),
                            ],
                          },
                          o.id,
                        );
                      }),
                    }),
                  ],
                }),
              }),
        ],
      }),
      r.jsx("p", {
        className: "fine",
        children:
          "Recording settlements here never edits the imported invoices or payments files \u2014 it records how an open issue was resolved, with its evidence reference.",
      }),
    ],
  });
}
function InvestigationDrawer(e) {
  let {
      issue: t,
      issueState: n,
      actor: a,
      printOpen: l,
      onTogglePrint: i,
      onClose: o,
      onStatus: u,
      onSettle: s,
      onEvidence: c,
      onRenewal: h,
      datasetName: _,
    } = e,
    m = V.useRef(null),
    [v, S] = V.useState(""),
    [b, N] = V.useState(n.status),
    [d, f] = V.useState(n.evidence?.requestText ?? ou(t)),
    [g, x] = V.useState(""),
    [T, R] = V.useState(md()),
    [y, O] = V.useState(""),
    [w, D] = V.useState(""),
    [M, q] = V.useState(null),
    [G, te] = V.useState(""),
    [Xe, Ft] = V.useState(""),
    [ha, Gt] = V.useState("");
  (V.useEffect(() => {
    m.current?.focus();
  }, [t.id]),
    V.useEffect(
      () => (
        document.body.classList.toggle("print-report", l),
        () => {
          document.body.classList.remove("print-report");
        }
      ),
      [l],
    ));
  let ka =
      t.amountPence !== null &&
      (t.direction === "underbilling" || t.direction === "outstanding") &&
      n.status !== "dismissed",
    ga = Fl(n),
    H = t.amountPence === null ? 0 : Math.max(0, t.amountPence - ga),
    Fe = () => {
      if (parsePence(g) === null) {
        q("Enter pounds and pence with up to two decimal places.");
        return;
      }
      let A = parsePence(g),
        De = s(t, {
          amountPence: A,
          receivedDate: T,
          evidenceRef: y,
          evidenceNote: w,
        });
      (q(De),
        De ||
          (Gt("Settlement recorded. Status updated from the amounts received."),
          x(""),
          D("")));
    },
    rt = () => {
      if (b === "dismissed" && !v.trim()) {
        Gt("A dismissal needs a reason. Add a short note before saving.");
        return;
      }
      (u(t.id, b, v.trim()), S(""), Gt(`Status saved: ${Jt[b]}`));
    };
  return r.jsxs(r.Fragment, {
    children: [
      r.jsx("div", {
        className: "drawer-scrim",
        onClick: o,
        "aria-hidden": "true",
      }),
      r.jsxs("aside", {
        className: "drawer",
        role: "dialog",
        "aria-modal": "true",
        "aria-labelledby": "drawer-title",
        tabIndex: -1,
        ref: m,
        onKeyDown: (A) => {
          if (A.key === "Escape") {
            o();
            return;
          }
          if (A.key !== "Tab" || !m.current) return;
          let De = Array.from(
            m.current.querySelectorAll(
              'button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
            ),
          ).filter((z) => z.getClientRects().length > 0);
          if (De.length === 0) return;
          let Hn = De[0],
            jt = De[De.length - 1],
            p = document.activeElement;
          A.shiftKey && (p === Hn || p === m.current)
            ? (A.preventDefault(), jt.focus())
            : !A.shiftKey && p === jt && (A.preventDefault(), Hn.focus());
        },
        children: [
          r.jsxs("header", {
            className: "drawer-head",
            children: [
              r.jsxs("div", {
                children: [
                  r.jsxs("p", {
                    className: "eyebrow",
                    children: [
                      t.categoryLabel,
                      " \xB7 ",
                      t.commissionerId,
                      " \xB7 ",
                      t.periodId,
                    ],
                  }),
                  r.jsx("h2", { id: "drawer-title", children: t.title }),
                ],
              }),
              r.jsx("button", {
                type: "button",
                className: "btn btn-quiet",
                onClick: o,
                "aria-label": "Close investigation",
                children: "Close",
              }),
            ],
          }),
          r.jsxs("div", {
            className: "drawer-body",
            children: [
              r.jsxs("section", {
                className: "issue-summary",
                children: [
                  r.jsxs("div", {
                    children: [
                      r.jsx("p", { className: "fine", children: "Value" }),
                      r.jsx("p", {
                        className: "issue-value",
                        "data-tone": t.tone,
                        children: displayAmount(t),
                      }),
                      r.jsx("p", {
                        className: "fine",
                        children: t.amountLabel,
                      }),
                    ],
                  }),
                  r.jsxs("dl", {
                    className: "facts",
                    children: [
                      r.jsxs("div", {
                        children: [
                          r.jsx("dt", { children: "Reference" }),
                          r.jsx("dd", { children: t.reference }),
                        ],
                      }),
                      r.jsxs("div", {
                        children: [
                          r.jsx("dt", { children: "Person" }),
                          r.jsx("dd", { children: t.personRef }),
                        ],
                      }),
                      r.jsxs("div", {
                        children: [
                          r.jsx("dt", { children: "Age" }),
                          r.jsxs("dd", { children: [t.ageDays, " days"] }),
                        ],
                      }),
                      r.jsxs("div", {
                        children: [
                          r.jsx("dt", { children: "Owner" }),
                          r.jsx("dd", { children: t.owner }),
                        ],
                      }),
                      r.jsxs("div", {
                        children: [
                          r.jsx("dt", { children: "Status" }),
                          r.jsx("dd", { children: Jt[n.status] }),
                        ],
                      }),
                      r.jsxs("div", {
                        children: [
                          r.jsx("dt", { children: "Event date" }),
                          r.jsx("dd", { children: X(t.eventDate) }),
                        ],
                      }),
                    ],
                  }),
                ],
              }),
              r.jsx("p", { className: "prose", children: t.summary }),
              r.jsxs("section", {
                children: [
                  r.jsx("h3", { children: "Exact calculation" }),
                  r.jsx("div", {
                    className: "table-scroll",
                    children: r.jsxs("table", {
                      className: "data-table calc",
                      children: [
                        r.jsx("thead", {
                          children: r.jsxs("tr", {
                            children: [
                              r.jsx("th", {
                                scope: "col",
                                children: "Step",
                              }),
                              r.jsx("th", {
                                scope: "col",
                                children: "Working",
                              }),
                              r.jsx("th", {
                                scope: "col",
                                className: "num",
                                children: "Result",
                              }),
                            ],
                          }),
                        }),
                        r.jsx("tbody", {
                          children: t.calculation.map((A, De) =>
                            r.jsxs(
                              "tr",
                              {
                                children: [
                                  r.jsx("th", {
                                    scope: "row",
                                    children: A.label,
                                  }),
                                  r.jsx("td", {
                                    className: "mono",
                                    children: A.expression,
                                  }),
                                  r.jsx("td", {
                                    className: "num",
                                    children: A.result,
                                  }),
                                ],
                              },
                              De,
                            ),
                          ),
                        }),
                      ],
                    }),
                  }),
                ],
              }),
              r.jsxs("section", {
                children: [
                  r.jsx("h3", { children: "Source records" }),
                  r.jsx("div", {
                    className: "source-grid",
                    children: t.sourceRows.map((A, De) =>
                      r.jsxs(
                        "div",
                        {
                          className: "source-card",
                          children: [
                            r.jsx("p", {
                              className: "source-label",
                              children: A.label,
                            }),
                            r.jsx("dl", {
                              children: A.fields.map(([Hn, jt], p) =>
                                r.jsxs(
                                  "div",
                                  {
                                    children: [
                                      r.jsx("dt", { children: Hn }),
                                      r.jsx("dd", {
                                        children: jt === "" ? "\u2014" : jt,
                                      }),
                                    ],
                                  },
                                  p,
                                ),
                              ),
                            }),
                          ],
                        },
                        De,
                      ),
                    ),
                  }),
                ],
              }),
              r.jsxs("section", {
                className: "rule-card",
                children: [
                  r.jsx("h3", { children: "Rule version used" }),
                  r.jsxs("p", {
                    children: [
                      r.jsxs("b", {
                        children: [t.rule.id, " \xB7 ", t.rule.version],
                      }),
                      " ",
                      "\u2014 ",
                      t.rule.title,
                    ],
                  }),
                  r.jsx("p", { children: t.rule.statement }),
                  r.jsxs("p", {
                    className: "fine",
                    children: [
                      "Source: ",
                      t.rule.source,
                      " \xB7 Effective ",
                      X(t.rule.effectiveFrom),
                      " to ",
                      t.rule.effectiveTo ? X(t.rule.effectiveTo) : "open",
                      " \xB7 Approval: ",
                      t.rule.approval,
                    ],
                  }),
                ],
              }),
              r.jsxs("section", {
                className: "two-col",
                children: [
                  r.jsxs("div", {
                    children: [
                      r.jsx("h3", { children: "Uncertainty" }),
                      r.jsx("p", { children: t.uncertainty }),
                    ],
                  }),
                  r.jsxs("div", {
                    children: [
                      r.jsx("h3", {
                        children: "Recommended administrative action",
                      }),
                      r.jsx("p", { children: t.recommendedAction }),
                    ],
                  }),
                ],
              }),
              r.jsxs("section", {
                className: "form-card",
                children: [
                  r.jsx("h3", { children: "Decision" }),
                  r.jsxs("div", {
                    className: "form-row",
                    children: [
                      r.jsxs("label", {
                        className: "field field-grow",
                        children: [
                          r.jsx("span", { children: "Status" }),
                          r.jsx("select", {
                            value: b,
                            onChange: (A) => N(A.target.value),
                            children: Zh.filter(
                              (A) =>
                                !["partially_recovered", "recovered"].includes(
                                  A,
                                ),
                            ).map((A) =>
                              r.jsx("option", { value: A, children: Jt[A] }, A),
                            ),
                          }),
                        ],
                      }),
                      r.jsxs("label", {
                        className: "field field-grow",
                        children: [
                          r.jsxs("span", {
                            children: [
                              "Note ",
                              b === "dismissed"
                                ? "(reason required)"
                                : "(optional)",
                            ],
                          }),
                          r.jsx("input", {
                            value: v,
                            onChange: (A) => S(A.target.value),
                            placeholder: "Why is this the right call?",
                          }),
                        ],
                      }),
                      r.jsx("button", {
                        type: "button",
                        className: "btn btn-primary",
                        onClick: rt,
                        children: "Save status",
                      }),
                    ],
                  }),
                  r.jsxs("p", {
                    className: "fine",
                    children: [
                      "Actor: ",
                      a,
                      " \xB7 timestamps in Europe/London. \u201CPartially recovered\u201D and \u201CRecovered\u201D are set automatically from recorded settlements.",
                    ],
                  }),
                ],
              }),
              ka &&
                r.jsxs("section", {
                  className: "form-card",
                  children: [
                    r.jsx("h3", { children: "Record settlement" }),
                    r.jsxs("p", {
                      className: "section-sub",
                      children: [
                        "Open balance: ",
                        r.jsx("b", { children: F(H) }),
                        " of ",
                        displayAmount(t),
                        ". Payment evidence is required before cash is recognised.",
                        H === 0 && " This issue is fully settled.",
                      ],
                    }),
                    r.jsxs("div", {
                      className: "form-row",
                      children: [
                        r.jsxs("label", {
                          className: "field",
                          children: [
                            r.jsx("span", {
                              children: "Amount received (\xA3)",
                            }),
                            r.jsx("input", {
                              inputMode: "decimal",
                              value: g,
                              onChange: (A) => x(A.target.value),
                              placeholder: "6.00",
                            }),
                          ],
                        }),
                        r.jsxs("label", {
                          className: "field",
                          children: [
                            r.jsx("span", { children: "Date received" }),
                            r.jsx("input", {
                              type: "date",
                              value: T,
                              onChange: (A) => R(A.target.value),
                            }),
                          ],
                        }),
                        r.jsxs("label", {
                          className: "field field-grow",
                          children: [
                            r.jsx("span", {
                              children: "Evidence reference (required)",
                            }),
                            r.jsx("input", {
                              value: y,
                              onChange: (A) => O(A.target.value),
                              placeholder: "Remittance advice / bank reference",
                            }),
                          ],
                        }),
                        r.jsxs("label", {
                          className: "field field-grow",
                          children: [
                            r.jsx("span", {
                              children: "Evidence note (optional)",
                            }),
                            r.jsx("input", {
                              value: w,
                              onChange: (A) => D(A.target.value),
                              placeholder: "What the remittance says",
                            }),
                          ],
                        }),
                        r.jsx("button", {
                          type: "button",
                          className: "btn btn-primary",
                          onClick: Fe,
                          disabled: H === 0,
                          children: "Record cash",
                        }),
                      ],
                    }),
                    M &&
                      r.jsx("p", {
                        className: "banner banner-warn",
                        role: "alert",
                        children: M,
                      }),
                    n.settlements.length > 0 &&
                      r.jsx("ul", {
                        className: "mini-list",
                        children: n.settlements.map((A) =>
                          r.jsxs(
                            "li",
                            {
                              children: [
                                r.jsxs("span", {
                                  children: [
                                    F(A.amountPence),
                                    " on ",
                                    X(A.receivedDate),
                                    " \xB7 evidence ",
                                    A.evidenceRef,
                                  ],
                                }),
                                r.jsx("span", {
                                  className: "fine",
                                  children:
                                    A.kind === "recovered_underbilling"
                                      ? "Recovered underbilling \u2014 counted as new recovery"
                                      : A.kind === "cash_received_earlier"
                                        ? "Cash received earlier \u2014 dated within the period, not counted as new recovery"
                                        : "Payment against overdue invoice \u2014 counted as a confirmed recovery",
                                }),
                              ],
                            },
                            A.id,
                          ),
                        ),
                      }),
                  ],
                }),
              t.category === "expiry" &&
                r.jsxs("section", {
                  className: "form-card",
                  children: [
                    r.jsx("h3", { children: "Renewal request" }),
                    n.renewal
                      ? r.jsxs("p", {
                          className: "section-sub",
                          children: [
                            "Recorded ",
                            n.renewal.requestedAt,
                            " by ",
                            n.renewal.actor,
                            ". Follow up on ",
                            X(n.renewal.followUpDate),
                            ".",
                            n.renewal.note ? ` Note: ${n.renewal.note}` : "",
                          ],
                        })
                      : r.jsx("p", {
                          className: "section-sub",
                          children:
                            "One issue per order: recording a renewal request updates this reminder instead of creating another.",
                        }),
                    r.jsxs("div", {
                      className: "form-row",
                      children: [
                        r.jsxs("label", {
                          className: "field",
                          children: [
                            r.jsx("span", { children: "Follow-up date" }),
                            r.jsx("input", {
                              type: "date",
                              value: G,
                              onChange: (A) => te(A.target.value),
                            }),
                          ],
                        }),
                        r.jsxs("label", {
                          className: "field field-grow",
                          children: [
                            r.jsx("span", { children: "Note" }),
                            r.jsx("input", {
                              value: Xe,
                              onChange: (A) => Ft(A.target.value),
                              placeholder: "Who you contacted, what they said",
                            }),
                          ],
                        }),
                        r.jsx("button", {
                          type: "button",
                          className: "btn btn-primary",
                          onClick: () => {
                            if (!G) {
                              Gt(
                                "Choose a follow-up date for the renewal request before saving.",
                              );
                              return;
                            }
                            (h(t.id, G, Xe.trim()),
                              Ft(""),
                              Gt(
                                "Renewal request recorded on this order only.",
                              ));
                          },
                          children: n.renewal
                            ? "Update renewal request"
                            : "Record renewal request",
                        }),
                      ],
                    }),
                  ],
                }),
              r.jsxs("section", {
                className: "form-card",
                children: [
                  r.jsx("h3", {
                    children: "Evidence & clarification request",
                  }),
                  r.jsx("p", {
                    className: "section-sub",
                    children:
                      "Edit the factual request so it is accurate for this issue. Tallyward never sends it for you and does not assert a legal obligation.",
                  }),
                  r.jsxs("label", {
                    className: "field",
                    children: [
                      r.jsx("span", {
                        children: "Request for clarification (editable)",
                      }),
                      r.jsx("textarea", {
                        rows: 10,
                        value: d,
                        onChange: (A) => f(A.target.value),
                      }),
                    ],
                  }),
                  r.jsxs("div", {
                    className: "button-row",
                    children: [
                      r.jsx("button", {
                        type: "button",
                        className: "btn",
                        onClick: () => {
                          (c(t, d), Gt("Evidence text saved with this issue."));
                        },
                        children: "Save text",
                      }),
                      r.jsx("button", {
                        type: "button",
                        className: "btn",
                        onClick: () => f(ou(t)),
                        children: "Restore suggested wording",
                      }),
                      r.jsx("button", {
                        type: "button",
                        className: "btn",
                        onClick: () =>
                          so(
                            `tallyward-${t.id.replace(/[^a-z0-9]+/gi, "-")}-breakdown.csv`,
                            exportBreakdown(t, d),
                          ),
                        children: "Download CSV breakdown",
                      }),
                      r.jsx("button", {
                        type: "button",
                        className: "btn btn-primary",
                        onClick: i,
                        "aria-expanded": l,
                        children: l
                          ? "Hide printable report"
                          : "Prepare printable report",
                      }),
                    ],
                  }),
                ],
              }),
              ha &&
                r.jsx("p", {
                  className: "banner",
                  role: "status",
                  children: ha,
                }),
              r.jsxs("section", {
                children: [
                  r.jsx("h3", { children: "Decision history" }),
                  n.history.length === 0
                    ? r.jsx("p", {
                        className: "empty",
                        children: "No decisions recorded yet.",
                      })
                    : r.jsx("ol", {
                        className: "history",
                        children: n.history.map((A, De) =>
                          r.jsxs(
                            "li",
                            {
                              children: [
                                r.jsx("span", {
                                  className: "history-action",
                                  children: A.action,
                                }),
                                r.jsxs("span", {
                                  className: "fine",
                                  children: [A.at, " \xB7 ", A.actor],
                                }),
                              ],
                            },
                            De,
                          ),
                        ),
                      }),
                ],
              }),
            ],
          }),
        ],
      }),
      l &&
        r.jsx("dialog", {
          className: "report-layer",
          "aria-label": "Report preview",
          ref: (node) => {
            if (!node) return;
            node.showModal();
            return () => node.close();
          },
          onCancel: (event) => {
            event.preventDefault();
            i();
          },
          children: r.jsxs("article", {
            className: "report-sheet print-area",
            "aria-label": "Printable report",
            children: [
              r.jsxs("div", {
                className: "report-controls",
                children: [
                  r.jsx("button", {
                    type: "button",
                    className: "btn",
                    onClick: i,
                    children: "Close preview",
                  }),
                  r.jsx("button", {
                    type: "button",
                    className: "btn btn-primary",
                    onClick: () => window.print(),
                    children: "Print / Save as PDF now",
                  }),
                ],
              }),
              r.jsxs("header", {
                className: "report-head",
                children: [
                  r.jsxs("div", {
                    className: "report-brand",
                    children: [
                      r.jsx(BrandMark, { size: 30 }),
                      r.jsxs("div", {
                        children: [
                          r.jsx("p", {
                            className: "report-org",
                            children: Pr.name,
                          }),
                          r.jsx("p", {
                            className: "fine",
                            children: Pr.tagline,
                          }),
                        ],
                      }),
                    ],
                  }),
                  r.jsxs("div", {
                    className: "report-meta",
                    children: [
                      r.jsxs("p", {
                        children: [
                          r.jsx("b", { children: "Evidence pack" }),
                          " \xB7 ",
                          t.categoryLabel,
                        ],
                      }),
                      r.jsxs("p", {
                        className: "fine",
                        children: [
                          "Generated ",
                          n.evidence?.generatedAt ?? pa(),
                          " \xB7 ",
                          t.rule.id,
                          " ",
                          t.rule.version,
                        ],
                      }),
                      r.jsxs("p", {
                        className: "fine",
                        children: ["Dataset: ", _],
                      }),
                    ],
                  }),
                ],
              }),
              r.jsx("h1", {
                className: "report-title",
                children: t.title,
              }),
              r.jsxs("p", {
                className: "report-value",
                children: [
                  displayAmount(t),
                  " ",
                  r.jsxs("span", { children: ["\xB7 ", t.amountLabel] }),
                ],
              }),
              r.jsxs("dl", {
                className: "report-facts",
                children: [
                  r.jsxs("div", {
                    children: [
                      r.jsx("dt", { children: "Reference" }),
                      r.jsx("dd", { children: t.reference }),
                    ],
                  }),
                  r.jsxs("div", {
                    children: [
                      r.jsx("dt", { children: "Commissioner" }),
                      r.jsx("dd", { children: t.commissionerId }),
                    ],
                  }),
                  r.jsxs("div", {
                    children: [
                      r.jsx("dt", { children: "Person" }),
                      r.jsx("dd", { children: t.personRef }),
                    ],
                  }),
                  r.jsxs("div", {
                    children: [
                      r.jsx("dt", { children: "Period" }),
                      r.jsx("dd", { children: t.periodId }),
                    ],
                  }),
                  r.jsxs("div", {
                    children: [
                      r.jsx("dt", { children: "Event date" }),
                      r.jsx("dd", { children: X(t.eventDate) }),
                    ],
                  }),
                  r.jsxs("div", {
                    children: [
                      r.jsx("dt", { children: "Status" }),
                      r.jsx("dd", { children: Jt[n.status] }),
                    ],
                  }),
                ],
              }),
              r.jsx("h2", { children: "Request for clarification" }),
              r.jsx("pre", { className: "report-text", children: d }),
              r.jsx("h2", { children: "Calculation" }),
              r.jsxs("table", {
                className: "report-table",
                children: [
                  r.jsx("thead", {
                    children: r.jsxs("tr", {
                      children: [
                        r.jsx("th", { scope: "col", children: "Step" }),
                        r.jsx("th", { scope: "col", children: "Working" }),
                        r.jsx("th", { scope: "col", children: "Result" }),
                      ],
                    }),
                  }),
                  r.jsx("tbody", {
                    children: t.calculation.map((A, De) =>
                      r.jsxs(
                        "tr",
                        {
                          children: [
                            r.jsx("td", { children: A.label }),
                            r.jsx("td", { children: A.expression }),
                            r.jsx("td", { children: A.result }),
                          ],
                        },
                        De,
                      ),
                    ),
                  }),
                ],
              }),
              r.jsx("h2", { children: "Source rows" }),
              t.sourceRows.map((A, De) =>
                r.jsxs(
                  "div",
                  {
                    className: "report-source",
                    children: [
                      r.jsx("p", {
                        className: "source-label",
                        children: A.label,
                      }),
                      r.jsx("table", {
                        className: "report-table",
                        children: r.jsx("tbody", {
                          children: A.fields.map(([Hn, jt], p) =>
                            r.jsxs(
                              "tr",
                              {
                                children: [
                                  r.jsx("th", {
                                    scope: "row",
                                    children: Hn,
                                  }),
                                  r.jsx("td", {
                                    children: jt === "" ? "\u2014" : jt,
                                  }),
                                ],
                              },
                              p,
                            ),
                          ),
                        }),
                      }),
                    ],
                  },
                  De,
                ),
              ),
              r.jsx("h2", { children: "Rule and uncertainty" }),
              r.jsxs("p", {
                children: [
                  r.jsxs("b", {
                    children: [t.rule.id, " \xB7 ", t.rule.version],
                  }),
                  " ",
                  "\u2014 ",
                  t.rule.statement,
                ],
              }),
              r.jsxs("p", {
                className: "fine",
                children: [
                  "Source: ",
                  t.rule.source,
                  ". Effective ",
                  X(t.rule.effectiveFrom),
                  " to ",
                  t.rule.effectiveTo ? X(t.rule.effectiveTo) : "open",
                  ". Approval: ",
                  t.rule.approval,
                  ".",
                ],
              }),
              r.jsxs("p", {
                children: [
                  r.jsx("b", { children: "Uncertainty:" }),
                  " ",
                  t.uncertainty,
                ],
              }),
              r.jsxs("p", {
                children: [
                  r.jsx("b", {
                    children: "Recommended administrative action:",
                  }),
                  " ",
                  t.recommendedAction,
                ],
              }),
              r.jsx("h2", { children: "Decision history" }),
              n.history.length === 0
                ? r.jsx("p", { children: "No decisions recorded." })
                : r.jsx("ul", {
                    className: "report-history",
                    children: n.history.map((A, De) =>
                      r.jsxs(
                        "li",
                        {
                          children: [
                            A.at,
                            " \xB7 ",
                            A.actor,
                            " \u2014 ",
                            A.action,
                          ],
                        },
                        De,
                      ),
                    ),
                  }),
              n.settlements.length > 0 &&
                r.jsxs(r.Fragment, {
                  children: [
                    r.jsx("h2", { children: "Settlements" }),
                    r.jsx("ul", {
                      className: "report-history",
                      children: n.settlements.map((A) =>
                        r.jsxs(
                          "li",
                          {
                            children: [
                              F(A.amountPence),
                              " received ",
                              X(A.receivedDate),
                              " \xB7 evidence ",
                              A.evidenceRef,
                              A.evidenceNote ? ` (${A.evidenceNote})` : "",
                              " \xB7",
                              " ",
                              A.kind === "recovered_underbilling"
                                ? "recovered underbilling"
                                : A.kind === "cash_received_earlier"
                                  ? "cash received earlier"
                                  : "payment against overdue invoice",
                            ],
                          },
                          A.id,
                        ),
                      ),
                    }),
                  ],
                }),
              r.jsx("footer", {
                className: "report-foot",
                children: r.jsx("p", {
                  children:
                    "Synthetic demo data. Prepared locally in Tallyward for administrative review. This report states what the supplied records show; it does not assert a legal obligation and has not been sent to anyone.",
                }),
              }),
            ],
          }),
        }),
    ],
  });
}
function ImportPage(e) {
  let { pers: t, onPers: n, result: a, onGoOverview: l } = e,
    [i, o] = V.useState([]),
    [u, s] = V.useState([]),
    [c, h] = V.useState([]),
    [_, m] = V.useState(null),
    v = V.useMemo(() => {
      let y = new Map();
      for (let O of t.sheets.visits)
        y.set(O.visit_id, {
          visit_id: O.visit_id,
          person_ref: O.person_ref,
          commissioner_id: O.commissioner_id,
          scheduled_start: O.scheduled_start,
          scheduled_minutes: Number(O.scheduled_minutes),
          actual_start: O.actual_start,
          actual_minutes:
            O.actual_minutes === "" ? null : Number(O.actual_minutes),
          status: O.status,
          carer_count: Number(O.carer_count),
        });
      return y;
    }, [t.sheets.visits]),
    S = V.useMemo(
      () => new Set(t.sheets.invoices.map((y) => y.invoice_id)),
      [t.sheets.invoices],
    ),
    b =
      t.files.orders || t.files.invoices
        ? new Set(Me.map((y) => y.id))
        : void 0,
    N = async (y) => {
      if (!y || y.length === 0) return;
      let O = Array.from(y).slice(0, 4),
        w = [],
        D = [];
      (h([]), m(null));
      for (let M of O) {
        if (!/\.csv$/i.test(M.name) && M.type !== "text/csv") {
          D.push(`${M.name}: only CSV files can be imported in Phase 1.`);
          continue;
        }
        if (M.size > 8 * 1024 * 1024) {
          D.push(
            `${M.name}: larger than 8 MB. Split the export by month first.`,
          );
          continue;
        }
        let q = await M.text(),
          G = tg(q);
        if (G.headers.length === 0) {
          D.push(`${M.name}: no header row found.`);
          continue;
        }
        let te = ng(G.headers);
        if (te.length > 0) {
          D.push(
            `${M.name}: rejected in demo mode \u2014 these headings look like sensitive personal or financial fields beyond the demo columns: ${te.join(", ")}. Remove them and export again.`,
          );
          continue;
        }
        let Xe = ag(G.headers);
        if (Xe.length > 0) {
          D.push(`${M.name}: duplicate column headings (${Xe.join(", ")}).`);
          continue;
        }
        if (G.rows.length === 0) {
          D.push(`${M.name}: the file has a header row but no data rows.`);
          continue;
        }
        let Ft = lg(G.headers);
        w.push({
          fileName: M.name,
          headers: G.headers,
          rawRows: G.rows,
          table: Ft ?? "",
          mapping: Ft ? gd(G.headers, Ft) : {},
        });
      }
      (o(w), s(D));
    },
    d = (y, O) => {
      o((w) =>
        w.map((D) =>
          D === y ? { ...D, table: O, mapping: O ? gd(y.headers, O) : {} } : D,
        ),
      );
    },
    f = (y, O, w) => {
      o((D) =>
        D.map((M) =>
          M === y ? { ...M, mapping: { ...M.mapping, [O]: w } } : M,
        ),
      );
    },
    g = (y) => {
      if ((h([]), s([]), m(null), !y.table)) {
        s([`${y.fileName}: choose which table this file holds.`]);
        return;
      }
      let O = y.table,
        D = Un[O].filter(
          (te) => y.mapping[te] === void 0 || y.mapping[te] === "",
        );
      if (D.length > 0) {
        s([
          `${y.fileName}: map every column before importing. Still unmapped: ${D.join(", ")}.`,
        ]);
        return;
      }
      let M = bd(y.headers, y.rawRows, y.mapping),
        q =
          O === "orders"
            ? rg(M)
            : O === "visits"
              ? ug(M)
              : O === "invoices"
                ? sg(M, v.size > 0 ? v : void 0, b)
                : cg(M, S.size > 0 ? S : void 0);
      if (q.errors.length > 0) {
        (h(q.errors),
          o((te) => te.filter((Xe) => Xe !== y)),
          m({
            ok: !1,
            text: `${y.fileName}: ${q.errors.length} row error${q.errors.length === 1 ? "" : "s"} found. Nothing from this file was imported. Fix the file and add it again.`,
          }));
        return;
      }
      let G = xd(t, O, M, y.fileName, yd, pa());
      (n(() => G.state),
        o((te) => te.filter((Xe) => Xe !== y)),
        m({
          ok: !0,
          text: `${y.fileName} \u2192 ${Jl[O]}: ${G.entry.note}${q.warnings.length ? " " + q.warnings.join(" ") : ""} The review has been recalculated.`,
        }));
    },
    x = (y, O) => {
      let w = vd(y),
        D = t,
        M = [],
        q = pa();
      for (let G of ["orders", "visits", "invoices", "payments"]) {
        let te = xd(D, G, w[G], `${O} ${G}.csv`, yd, q);
        ((D = te.state),
          M.push(
            `${Jl[G].toLowerCase()}: ${te.entry.added} added, ${te.entry.unchanged} unchanged`,
          ));
      }
      (n(() => D),
        h([]),
        s([]),
        o([]),
        m({
          ok: !0,
          text: `${O} loaded into the workspace \u2014 ${M.join(" \xB7 ")}.`,
        }));
    },
    T = (y, O) => {
      let w = vd(y);
      for (let D of ["orders", "visits", "invoices", "payments"])
        so(`${O}-${D}.csv`, _d(D, w[D]));
    },
    R = () => {
      let y = [
        {
          payment_id: Kl.payment_id,
          invoice_id: Kl.invoice_id,
          paid_date: Kl.paid_date,
          amount_pence: String(Kl.amount_pence),
        },
      ];
      return _d("payments", y);
    };
  return r.jsxs("div", {
    className: "page",
    children: [
      r.jsx("header", {
        className: "page-head",
        children: r.jsxs("div", {
          children: [
            r.jsx("h1", { className: "page-title", children: "Import" }),
            r.jsx("p", {
              className: "section-sub",
              children:
                "Phase 1 imports CSV exports only. Files are read in this browser and saved to this browser \u2014 nothing is uploaded. Map columns, check the preview, then confirm; an invalid file is never partly imported.",
            }),
          ],
        }),
      }),
      r.jsxs("section", {
        className: "panel",
        children: [
          r.jsx("h2", { children: "Start from a synthetic dataset" }),
          r.jsx("p", {
            className: "section-sub",
            children:
              "The demo dataset is fictional Willowbridge Homecare: 85 service references, 40 carers, three commissioner configurations and six months of visits (June\u2013November 2026). Sample CSVs match the expected columns and can be edited to test errors.",
          }),
          r.jsxs("div", {
            className: "button-row",
            children: [
              r.jsx("button", {
                type: "button",
                className: "btn",
                onClick: () => T(lu(), "tallyward-sample"),
                children: "Download demo CSVs",
              }),
              r.jsx("button", {
                type: "button",
                className: "btn",
                onClick: () => T(uo, "tallyward-acceptance"),
                children: "Download acceptance fixture CSVs",
              }),
              r.jsx("button", {
                type: "button",
                className: "btn",
                onClick: () =>
                  so("tallyward-acceptance-payments-extra.csv", R()),
                children: "Download extra \xA36 receipt",
              }),
            ],
          }),
          r.jsxs("div", {
            className: "button-row",
            children: [
              r.jsx("button", {
                type: "button",
                className: "btn btn-primary",
                onClick: () => x(lu(), "demo"),
                children: "Load demo files into the workspace",
              }),
              r.jsx("button", {
                type: "button",
                className: "btn btn-primary",
                onClick: () =>
                  x(
                    { ...uo, payments: [...uo.payments, Kl] },
                    "acceptance and \xA36 receipt",
                  ),
                children: "Load acceptance fixture + \xA36 receipt",
              }),
            ],
          }),
          r.jsx("p", {
            className: "fine",
            children:
              "Loading the same files again is safe: rows are matched by ID and identical rows are reported as unchanged, so nothing is duplicated and the \xA34 balance stays \xA34. The workspace starts empty on first use; \u201CReset demo\u201D clears it and returns to the built-in demo dataset.",
          }),
        ],
      }),
      r.jsxs("section", {
        className: "panel",
        children: [
          r.jsx("h2", { children: "What is in the workspace" }),
          r.jsx("div", {
            className: "tiles tiles-tables",
            children: ["orders", "visits", "invoices", "payments"].map((y) =>
              r.jsxs(
                "div",
                {
                  className: "tile tile-plain",
                  children: [
                    r.jsxs("span", {
                      className: "tile-label",
                      children: [
                        Jl[y],
                        " ",
                        r.jsxs("code", {
                          className: "mono",
                          children: [y, ".csv"],
                        }),
                      ],
                    }),
                    r.jsx("span", {
                      className: "tile-value tile-value-small",
                      children: t.files[y]
                        ? `${t.sheets[y].length} rows`
                        : "Not imported",
                    }),
                    r.jsx("span", {
                      className: "tile-note",
                      children: t.files[y] ? t.fileNames[y] : hd[y],
                    }),
                  ],
                },
                y,
              ),
            ),
          }),
          t.log.length > 0 &&
            r.jsxs("details", {
              className: "log-details",
              children: [
                r.jsxs("summary", {
                  children: ["Import history (", t.log.length, ")"],
                }),
                r.jsx("ul", {
                  className: "mini-list",
                  children: t.log.slice(0, 8).map((y, O) =>
                    r.jsxs(
                      "li",
                      {
                        children: [
                          r.jsxs("span", {
                            children: [
                              r.jsx("b", { children: y.fileName }),
                              " \u2192 ",
                              Jl[y.table],
                              " \xB7 ",
                              y.note,
                            ],
                          }),
                          r.jsxs("span", {
                            className: "fine",
                            children: [
                              y.at,
                              " \xB7 fingerprint ",
                              y.fingerprint,
                            ],
                          }),
                        ],
                      },
                      O,
                    ),
                  ),
                }),
              ],
            }),
        ],
      }),
      r.jsxs("section", {
        className: "panel",
        children: [
          r.jsx("h2", { children: "Import a CSV file" }),
          r.jsxs("label", {
            className: "field",
            children: [
              r.jsx("span", {
                children:
                  "Choose one or more .csv files (max 4 at a time, 8 MB each)",
              }),
              r.jsx("input", {
                type: "file",
                accept: ".csv,text/csv",
                multiple: !0,
                onChange: (y) => {
                  (N(y.target.files), (y.target.value = ""));
                },
              }),
            ],
          }),
          u.length > 0 &&
            r.jsx("div", {
              className: "banner banner-warn",
              role: "alert",
              children: r.jsx("ul", {
                children: u.map((y, O) => r.jsx("li", { children: y }, O)),
              }),
            }),
          i.map((y, O) =>
            r.jsxs(
              "div",
              {
                className: "pending",
                children: [
                  r.jsxs("div", {
                    className: "panel-head",
                    children: [
                      r.jsxs("div", {
                        children: [
                          r.jsx("h3", { children: y.fileName }),
                          r.jsxs("p", {
                            className: "section-sub",
                            children: [
                              y.rawRows.length,
                              " data rows \xB7 ",
                              y.headers.length,
                              " columns. Column headings were detected automatically \u2014 check every mapping before confirming.",
                            ],
                          }),
                        ],
                      }),
                      r.jsx("button", {
                        type: "button",
                        className: "btn btn-quiet",
                        onClick: () => o((w) => w.filter((D) => D !== y)),
                        children: "Cancel file",
                      }),
                    ],
                  }),
                  r.jsxs("div", {
                    className: "form-row",
                    children: [
                      r.jsxs("label", {
                        className: "field",
                        children: [
                          r.jsx("span", { children: "This file holds" }),
                          r.jsxs("select", {
                            value: y.table,
                            onChange: (w) => d(y, w.target.value),
                            children: [
                              r.jsx("option", {
                                value: "",
                                children: "Choose a table\u2026",
                              }),
                              ["orders", "visits", "invoices", "payments"].map(
                                (w) =>
                                  r.jsxs(
                                    "option",
                                    {
                                      value: w,
                                      children: [Jl[w], " (", w, ".csv)"],
                                    },
                                    w,
                                  ),
                              ),
                            ],
                          }),
                        ],
                      }),
                      y.table &&
                        r.jsx("p", {
                          className: "section-sub field-grow",
                          children: hd[y.table],
                        }),
                    ],
                  }),
                  y.table &&
                    r.jsxs(r.Fragment, {
                      children: [
                        r.jsx("div", {
                          className: "mapping-grid",
                          children: Un[y.table].map((w) =>
                            r.jsxs(
                              "label",
                              {
                                className: "field",
                                children: [
                                  r.jsx("span", {
                                    children: r.jsx("code", {
                                      className: "mono",
                                      children: w,
                                    }),
                                  }),
                                  r.jsxs("select", {
                                    value: y.mapping[w] ?? "",
                                    onChange: (D) => f(y, w, D.target.value),
                                    children: [
                                      r.jsx("option", {
                                        value: "",
                                        children: "Not mapped",
                                      }),
                                      y.headers.map((D, M) =>
                                        r.jsx(
                                          "option",
                                          { value: String(M), children: D },
                                          M,
                                        ),
                                      ),
                                    ],
                                  }),
                                ],
                              },
                              w,
                            ),
                          ),
                        }),
                        r.jsx("div", {
                          className: "table-scroll preview",
                          children: r.jsxs("table", {
                            className: "data-table",
                            children: [
                              r.jsx("thead", {
                                children: r.jsx("tr", {
                                  children: Un[y.table].map((w) =>
                                    r.jsx(
                                      "th",
                                      { scope: "col", children: w },
                                      w,
                                    ),
                                  ),
                                }),
                              }),
                              r.jsx("tbody", {
                                children: bd(
                                  y.headers,
                                  y.rawRows.slice(0, 5),
                                  y.mapping,
                                ).map((w, D) =>
                                  r.jsx(
                                    "tr",
                                    {
                                      children: Un[y.table].map((M) =>
                                        r.jsx(
                                          "td",
                                          {
                                            children:
                                              w[M] === "" || w[M] === void 0
                                                ? r.jsx("span", {
                                                    className: "muted",
                                                    children: "\u2014",
                                                  })
                                                : w[M],
                                          },
                                          M,
                                        ),
                                      ),
                                    },
                                    D,
                                  ),
                                ),
                              }),
                            ],
                          }),
                        }),
                        r.jsxs("p", {
                          className: "fine",
                          children: [
                            "Preview shows the first ",
                            Math.min(5, y.rawRows.length),
                            " of ",
                            y.rawRows.length,
                            " rows as they will be read. IDs stay as text, so leading zeros are preserved.",
                          ],
                        }),
                        r.jsxs("div", {
                          className: "button-row",
                          children: [
                            r.jsxs("button", {
                              type: "button",
                              className: "btn btn-primary",
                              onClick: () => g(y),
                              children: [
                                "Confirm mapping and import ",
                                y.rawRows.length,
                                " rows",
                              ],
                            }),
                            r.jsx("button", {
                              type: "button",
                              className: "btn btn-quiet",
                              onClick: () => o((w) => w.filter((D) => D !== y)),
                              children: "Cancel",
                            }),
                          ],
                        }),
                      ],
                    }),
                ],
              },
              `${y.fileName}-${O}`,
            ),
          ),
          _ &&
            r.jsxs("p", {
              className: `banner${_.ok ? "" : " banner-warn"}`,
              role: "status",
              children: [
                _.text,
                _.ok &&
                  r.jsxs(r.Fragment, {
                    children: [
                      " ",
                      r.jsx("button", {
                        type: "button",
                        className: "link-btn",
                        onClick: l,
                        children: "View overview",
                      }),
                    ],
                  }),
              ],
            }),
          c.length > 0 &&
            r.jsxs("div", {
              className: "table-scroll",
              children: [
                r.jsxs("table", {
                  className: "data-table",
                  children: [
                    r.jsx("thead", {
                      children: r.jsxs("tr", {
                        children: [
                          r.jsx("th", {
                            scope: "col",
                            children: "CSV row",
                          }),
                          r.jsx("th", {
                            scope: "col",
                            children: "Column",
                          }),
                          r.jsx("th", {
                            scope: "col",
                            children: "Problem",
                          }),
                          r.jsx("th", { scope: "col", children: "Value" }),
                        ],
                      }),
                    }),
                    r.jsx("tbody", {
                      children: c.slice(0, 60).map((y, O) =>
                        r.jsxs(
                          "tr",
                          {
                            children: [
                              r.jsx("td", {
                                className: "num",
                                children: y.row,
                              }),
                              r.jsx("td", {
                                className: "mono",
                                children: y.column,
                              }),
                              r.jsx("td", { children: y.message }),
                              r.jsx("td", {
                                className: "mono",
                                children: y.value ?? "",
                              }),
                            ],
                          },
                          O,
                        ),
                      ),
                    }),
                  ],
                }),
                c.length > 60 &&
                  r.jsxs("p", {
                    className: "fine",
                    children: [
                      "Showing the first 60 of ",
                      c.length,
                      " errors.",
                    ],
                  }),
              ],
            }),
        ],
      }),
      r.jsxs("section", {
        className: "panel",
        children: [
          r.jsx("h2", {
            children: "Checks the engine could and could not run",
          }),
          r.jsx("p", {
            className: "section-sub",
            children:
              "A check that needs a file reports \u201Cnot run\u201D rather than zero. A missing payments file is never treated as non-payment.",
          }),
          r.jsx("ul", {
            className: "checks",
            children: a.checks.map((y) =>
              r.jsxs(
                "li",
                {
                  "data-status": y.status,
                  children: [
                    r.jsx("span", {
                      className: "chip",
                      "data-tone": y.status === "ran" ? "neutral" : "amber",
                      children:
                        y.status === "ran"
                          ? "Ran"
                          : y.status === "needs_file"
                            ? "Not run \u2014 needs a file"
                            : "Not applicable",
                    }),
                    r.jsxs("span", {
                      children: [
                        r.jsxs("b", { children: [y.label, "."] }),
                        " ",
                        y.note,
                      ],
                    }),
                  ],
                },
                y.id,
              ),
            ),
          }),
        ],
      }),
      r.jsxs("section", {
        className: "panel",
        children: [
          r.jsx("h2", { children: "What the importer checks" }),
          r.jsxs("ul", {
            className: "checks plain",
            children: [
              r.jsx("li", {
                children:
                  "Headers are detected and mapped to the expected columns; every column must be mapped before anything is imported.",
              }),
              r.jsx("li", {
                children:
                  "Row-level errors block the whole file: malformed or impossible dates, duplicate IDs, invalid amounts, unknown visit statuses, missing person or reference fields, completed visits with no delivered minutes, and unknown rule IDs.",
              }),
              r.jsx("li", {
                children:
                  "References are checked against the workspace: an invoice line must point to an imported visit for the same person and commissioner, and a payment must point to an imported invoice.",
              }),
              r.jsx("li", {
                children:
                  "Headings that look like sensitive personal or financial data (NHS or national insurance numbers, dates of birth, addresses, phone, email, bank details, card numbers) are rejected in demo mode before any row is read.",
              }),
              r.jsx("li", {
                children:
                  "Cells beginning with =, + or @ are rejected as formulas and never evaluated; exports prefix such characters so spreadsheets treat them as text.",
              }),
              r.jsx("li", {
                children:
                  "Re-importing identical rows matches them by ID and changes nothing; a changed row with the same ID updates in place. Cancelling a file at the preview stage leaves the workspace untouched.",
              }),
            ],
          }),
        ],
      }),
    ],
  });
}
function encodeRow(e, t) {
  let n = (a) => {
    let l = a ?? "";
    return (
      /^[=+\-@\t\r]/.test(l) && (l = "'" + l),
      /[",\n\r]/.test(l) && (l = '"' + l.replace(/"/g, '""') + '"'),
      l
    );
  };
  return (
    [e.map(n).join(","), ...t.map((a) => a.map(n).join(","))].join(`\r
`) +
    `\r
`
  );
}
function exportBreakdown(e, t) {
  let n = [];
  (n.push(["Issue", e.title, "", ""]),
    n.push(["Reference", e.reference, "Commissioner", e.commissionerId]),
    n.push(["Period", e.periodId, "Event date", e.eventDate]),
    n.push([
      "Category",
      e.categoryLabel,
      "Value",
      e.amountPence === null ? "Unknown value" : F(e.amountPence),
    ]),
    n.push(["Rule", `${e.rule.id} ${e.rule.version}`, "Source", e.rule.source]),
    n.push(["", "", "", ""]),
    n.push(["Calculation step", "Working", "Result", ""]));
  for (let a of e.calculation) n.push([a.label, a.expression, a.result, ""]);
  n.push(["", "", "", ""]);
  for (let a of e.sourceRows)
    for (let [l, i] of a.fields) n.push([a.label, l, i, ""]);
  return (
    n.push(["", "", "", ""]),
    n.push([
      "Request for clarification (editable, not sent)",
      t.replace(/\r?\n/g, " "),
      "",
      "",
    ]),
    n.push(["Uncertainty", e.uncertainty, "", ""]),
    n.push(["Recommended action", e.recommendedAction, "", ""]),
    encodeRow(["Field", "Value", "Detail", "Extra"], n)
  );
}
var wd = class extends uu.Component {
  state = { error: null };
  static getDerivedStateFromError(t) {
    return { error: t };
  }
  componentDidCatch(t, n) {
    console.error("Tallyward failed to render", t, n);
  }
  render() {
    return this.state.error
      ? hn.jsxs("div", {
          role: "alert",
          className: "boot-error",
          children: [
            hn.jsx("h1", {
              children: "Tallyward hit an unexpected error",
            }),
            hn.jsx("p", {
              children:
                "Nothing has been sent anywhere and your imported files are untouched. Reload the page to try again; if the error repeats, the message below says what failed.",
            }),
            hn.jsx("pre", {
              children: this.state.error.message || String(this.state.error),
            }),
            hn.jsx("button", {
              type: "button",
              className: "btn btn-primary",
              onClick: () => window.location.reload(),
              children: "Reload",
            }),
          ],
        })
      : this.props.children;
  }
};
Dg.createRoot(document.getElementById("root")).render(
  hn.jsx(uu.StrictMode, {
    children: hn.jsx(wd, { children: hn.jsx(Tallyward, {}) }),
  }),
);
