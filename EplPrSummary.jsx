import React from "react";
import { BaseComponent } from "@maximo/react-components";
import { appContext } from "@maximo/maximo-js-api";
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  Tooltip,
  Legend
} from "chart.js";
import { Bar } from "react-chartjs-2";

ChartJS.register(CategoryScale, LinearScale, BarElement, Tooltip, Legend);

/* ─── Skeleton shimmer ──────────────────────────────────────────── */
const SKELETON_SHIMMER_STYLE = `
  @keyframes eplPrSkeletonShimmer {
    0%   { background-position: 120% 0; }
    100% { background-position: -120% 0; }
  }
`;

const SkeletonBars = () => (
  <div style={styles.skeletonWrap} role="status" aria-label="Loading chart data">
    {["75%", "55%", "68%", "48%"].map((width, i) => (
      <div
        key={width}
        style={{ ...styles.skeletonBar, width, animationDelay: `${i * 0.13}s` }}
      />
    ))}
  </div>
);

/* ─── API ───────────────────────────────────────────────────────── */
const SCRIPT_PATH = "/api/script/EPL-PRSUMMARY";

const getApiUrl = () => {
  const href = appContext.currentApp?.client?.systemInfo?.href || "";
  if (!href) return `/maximo${SCRIPT_PATH}`;
  const serverUrl = href
    .split("/oslc/systeminfo")[0]
    .replace("-all", "")
    .replace(/-bundle\d+/g, "");
  return `${serverUrl}${SCRIPT_PATH}`;
};

/* ─── Constants ─────────────────────────────────────────────────── */
const DEFAULT_TITLE = "PR / RFQ / PO Summary";

const MAX_RETRIES = 2;
const RETRY_DELAY_MS = 1200;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** Stack dataset colors */
const STACK_COLORS = {
  created: { bg: "#6366F1", border: "#4F46E5" },
  rfq:     { bg: "#0F62FE", border: "#0B4FD9" },
  po:      { bg: "#10B981", border: "#059669" }
};

/** PR status badge colors */
const PR_STATUS_COLORS = {
  CLOSE:   { background: "#D1FAE5", color: "#065F46" },
  APPR:    { background: "#DBEAFE", color: "#1E40AF" },
  DRAFT:   { background: "#F3F4F6", color: "#374151" },
  CAN:     { background: "#FEE2E2", color: "#991B1B" },
  WAPPR:   { background: "#FEF3C7", color: "#92400E" },
  RETREQ:  { background: "#FFEDD5", color: "#9A3412" },
  DEFAULT: { background: "#F3F4F6", color: "#374151" }
};

const getPrStatusColors = (status) =>
  PR_STATUS_COLORS[String(status || "").toUpperCase()] || PR_STATUS_COLORS.DEFAULT;

/* ─── Data helpers ──────────────────────────────────────────────── */

/**
 * Parse PERIODSUMMARY array → array of period objects sorted chronologically.
 * Returns: [{ month, label, created, rfq, po, deptSummary[] }]
 */
const parsePeriodData = (periodsArray) => {
  if (!Array.isArray(periodsArray)) return [];

  const monthOrder = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN",
                      "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];

  const parseMonthDate = (str) => {
    // e.g. "FEB-2026" → Date
    if (!str) return new Date(0);
    const [mon, yr] = str.split("-");
    const mi = monthOrder.indexOf(mon?.toUpperCase());
    return new Date(Number(yr), mi < 0 ? 0 : mi, 1);
  };

  const sorted = [...periodsArray].sort(
    (a, b) => parseMonthDate(a.raised_month) - parseMonthDate(b.raised_month)
  );

  return sorted.map((period) => ({
    month: period.raised_month,
    label: period.raised_month,
    created: Number(period.pr_created_raised || 0),
    rfq:     Number(period.pr_converted_to_rfq || 0),
    po:      Number(period.pr_converted_to_po || 0),
    deptSummary: Array.isArray(period.SUMMARY) ? period.SUMMARY : []
  }));
};

/**
 * Build Chart.js stacked bar data from periods.
 */
const buildChartData = (periods) => {
  if (!periods.length) return null;

  const labels  = periods.map((p) => p.label);

  const getRadius = (key) => periods.map((p) => {
    let last = null;
    if (p.po > 0) last = "po";
    else if (p.rfq > 0) last = "rfq";
    else if (p.created > 0) last = "created";
    return last === key ? { topRight: 5, bottomRight: 5, topLeft: 0, bottomLeft: 0 } : 0;
  });

  return {
    labels,
    datasets: [
      {
        label: "PRs Created",
        data: periods.map((p) => p.created > 0 ? p.created : null),
        backgroundColor: STACK_COLORS.created.bg,
        borderColor:     STACK_COLORS.created.border,
        borderWidth: 1,
        stack: "pr",
        minBarLength: 2,
        borderRadius: getRadius("created")
      },
      {
        label: "Converted to RFQ",
        data: periods.map((p) => p.rfq > 0 ? p.rfq : null),
        backgroundColor: STACK_COLORS.rfq.bg,
        borderColor:     STACK_COLORS.rfq.border,
        borderWidth: 1,
        stack: "pr",
        minBarLength: 2,
        borderRadius: getRadius("rfq")
      },
      {
        label: "Converted to PO",
        data: periods.map((p) => p.po > 0 ? p.po : null),
        backgroundColor: STACK_COLORS.po.bg,
        borderColor:     STACK_COLORS.po.border,
        borderWidth: 1,
        stack: "pr",
        minBarLength: 2,
        borderRadius: getRadius("po")
      }
    ]
  };
};

/**
 * Flatten a deptSummary[] into per-department stacked chart data.
 */
const buildDeptChartData = (deptSummary) => {
  if (!deptSummary.length) return null;

  const sorted = [...deptSummary].sort(
    (a, b) => (b.pr_created_raised || 0) - (a.pr_created_raised || 0)
  );
  const labels = sorted.map((d) => d.department || "—");

  const getRadius = (key) => sorted.map((d) => {
    const c = Number(d.pr_created_raised || 0);
    const r = Number(d.pr_converted_to_rfq || 0);
    const p = Number(d.pr_converted_to_po || 0);
    let last = null;
    if (p > 0) last = "po";
    else if (r > 0) last = "rfq";
    else if (c > 0) last = "created";
    return last === key ? { topRight: 5, bottomRight: 5, topLeft: 0, bottomLeft: 0 } : 0;
  });

  return {
    labels,
    datasets: [
      {
        label: "PRs Created",
        data: sorted.map((d) => Number(d.pr_created_raised || 0) > 0 ? Number(d.pr_created_raised) : null),
        backgroundColor: STACK_COLORS.created.bg,
        borderColor:     STACK_COLORS.created.border,
        borderWidth: 1,
        stack: "dept",
        minBarLength: 2,
        borderRadius: getRadius("created")
      },
      {
        label: "Converted to RFQ",
        data: sorted.map((d) => Number(d.pr_converted_to_rfq || 0) > 0 ? Number(d.pr_converted_to_rfq) : null),
        backgroundColor: STACK_COLORS.rfq.bg,
        borderColor:     STACK_COLORS.rfq.border,
        borderWidth: 1,
        stack: "dept",
        minBarLength: 2,
        borderRadius: getRadius("rfq")
      },
      {
        label: "Converted to PO",
        data: sorted.map((d) => Number(d.pr_converted_to_po || 0) > 0 ? Number(d.pr_converted_to_po) : null),
        backgroundColor: STACK_COLORS.po.bg,
        borderColor:     STACK_COLORS.po.border,
        borderWidth: 1,
        stack: "dept",
        minBarLength: 2,
        borderRadius: getRadius("po")
      }
    ]
  };
};

/* ─── Inline SVG icons ──────────────────────────────────────────── */
const HomeIcon = () => (
  <svg aria-hidden="true" focusable="false" viewBox="0 0 24 24" style={styles.homeIcon}>
    <path fill="currentColor" d="M3 10.8 12 3l9 7.8v9.7a.5.5 0 0 1-.5.5H15v-6h-6v6H3.5a.5.5 0 0 1-.5-.5v-9.7z" />
  </svg>
);

const BackArrowIcon = () => (
  <svg aria-hidden="true" focusable="false" viewBox="0 0 24 24" style={styles.homeIcon}>
    <path fill="currentColor" d="M20 11H7.83l5.59-5.59L12 4l-8 8 8 8 1.42-1.41L7.83 13H20v-2z" />
  </svg>
);

const WidgetHeaderIcon = () => (
  <svg aria-hidden="true" focusable="false" viewBox="0 0 24 24" style={styles.cardIcon}>
    <path fill="currentColor" d="M19 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V5a2 2 0 0 0-2-2Zm-7 3h5v2h-5V6Zm0 4h5v2h-5v-2Zm0 4h5v2h-5v-2ZM7 6h3v12H7V6Z" />
  </svg>
);

/* ─── Component ─────────────────────────────────────────────────── */
const EplPrSummary = React.forwardRef((props, ref) => {
  const [state, setState]               = React.useState({ loading: true, error: null, data: null });
  const [viewMode, setViewMode]         = React.useState("period");   // "period" | "dept" | "details"
  const [selectedPeriodIdx, setSelectedPeriodIdx] = React.useState(null);
  const [selectedDeptIdx,   setSelectedDeptIdx]   = React.useState(null);
  const [tableFilter, setTableFilter] = React.useState(null);

  /* ── Fetch ── */
  React.useEffect(() => {
    let isActive = true;
    const controller = new AbortController();

    const load = async (attempt = 0) => {
      try {
        setState((prev) => ({ ...prev, loading: true, error: null }));
        const response = await fetch(getApiUrl(), {
          signal: controller.signal,
          credentials: "include",
          headers: { Accept: "application/json" }
        });

        if ((response.status === 401 || response.status === 403) && attempt < MAX_RETRIES) {
          await sleep(RETRY_DELAY_MS);
          if (!isActive) return;
          return load(attempt + 1);
        }

        if (!response.ok) throw new Error(`API failed: ${response.status}`);
        const json = await response.json();
        if (!isActive) return;
        setState({ loading: false, error: null, data: json });
      } catch (err) {
        if (!isActive || err.name === "AbortError") return;
        setState({ loading: false, error: err.message || "Failed to load data", data: null });
      }
    };

    load();
    return () => { isActive = false; controller.abort(); };
  }, []);

  /* ── Parse ── */
  const periods = React.useMemo(() => {
    const root = state.data?.departmentwise_pr_rfq_po_summary?.PERIODSUMMARY
      || state.data?.PERIODSUMMARY
      || state.data;
    return parsePeriodData(Array.isArray(root) ? root : []);
  }, [state.data]);

  const periodChartData = React.useMemo(() => buildChartData(periods), [periods]);

  const selectedPeriod = selectedPeriodIdx !== null ? periods[selectedPeriodIdx] : null;

  const deptChartData = React.useMemo(
    () => (selectedPeriod ? buildDeptChartData(selectedPeriod.deptSummary) : null),
    [selectedPeriod]
  );

  const selectedDept = React.useMemo(() => {
    if (!selectedPeriod || selectedDeptIdx === null) return null;
    const sorted = [...selectedPeriod.deptSummary].sort(
      (a, b) => (b.pr_created_raised || 0) - (a.pr_created_raised || 0)
    );
    return sorted[selectedDeptIdx] || null;
  }, [selectedPeriod, selectedDeptIdx]);

  /* ── Reset ── */
  const resetToInitial = React.useCallback(() => {
    setViewMode("period");
    setSelectedPeriodIdx(null);
    setSelectedDeptIdx(null);
    setTableFilter(null);
  }, []);

  React.useImperativeHandle(ref, () => ({ resetToInitial }), [resetToInitial]);

  React.useEffect(() => {
    const handler = () => resetToInitial();
    window.addEventListener("dashboardReset", handler);
    return () => window.removeEventListener("dashboardReset", handler);
  }, [resetToInitial]);


  /* ── Chart onClick handlers ── */
  const handlePeriodBarClick = React.useCallback((elements) => {
    if (!elements?.length) return;
    setSelectedPeriodIdx(elements[0].index);
    setSelectedDeptIdx(null);
    setViewMode("dept");
  }, []);

  const handleDeptBarClick = React.useCallback((elements) => {
    if (!elements?.length) return;
    setSelectedDeptIdx(elements[0].index);
    setViewMode("details");
  }, []);

  /* ── Back navigation ── */
  const handleBack = React.useCallback(() => {
    if (viewMode === "details") {
      setViewMode("dept");
      setSelectedDeptIdx(null);
      setTableFilter(null);
      return;
    }
    if (viewMode === "dept") {
      setViewMode("period");
      setSelectedPeriodIdx(null);
      setSelectedDeptIdx(null);
      return;
    }
    resetToInitial();
  }, [viewMode, resetToInitial]);

  /* ── Chart options ── */
  const chartOptions = React.useMemo(() => ({
    responsive: true,
    maintainAspectRatio: false,
    indexAxis: "y",
    plugins: {
      legend: {
        position: "bottom",
        labels: {
          color: "#4B5563",
          usePointStyle: true,
          pointStyle: "circle",
          boxWidth: 8,
          boxHeight: 8,
          font: { size: 11, weight: "600" }
        }
      },
      tooltip: {
        backgroundColor: "rgba(17,24,39,0.92)",
        titleColor: "#FFFFFF",
        bodyColor: "#E5E7EB",
        borderColor: "rgba(255,255,255,0.12)",
        borderWidth: 1,
        padding: 10,
        cornerRadius: 8,
        displayColors: true
      }
    },
    interaction: { mode: "nearest", intersect: true },
    onClick: (_, elements) => {
      if (viewMode === "period") handlePeriodBarClick(elements);
      else if (viewMode === "dept") handleDeptBarClick(elements);
    },
    elements: {
      bar: {
        borderRadius: 0,
        borderSkipped: "left"
      }
    },
    datasets: {
      bar: { barThickness: 12, maxBarThickness: 14, barPercentage: 0.5, categoryPercentage: 0.55 }
    },
    scales: {
      x: {
        stacked: true,
        beginAtZero: true,
        title: {
          display: true,
          text: "Count",
          color: "#4B5563",
          font: { size: 11, weight: "600" }
        },
        grid: { color: "rgba(148,163,184,0.24)", drawBorder: false },
        border: { display: false },
        ticks: { precision: 0, color: "#6B7280" }
      },
      y: {
        stacked: true,
        reverse: false,
        title: {
          display: true,
          text: viewMode === "period" ? "Month" : "Department",
          color: "#4B5563",
          font: { size: 11, weight: "600" }
        },
        ticks: { color: "#6B7280" },
        grid: { display: false },
        border: { display: false }
      }
    }
  }), [viewMode, handlePeriodBarClick, handleDeptBarClick]);

  /* ── Determine if we're in detail/table view ── */
  const isTableView = viewMode === "details";

  React.useEffect(() => {
    if (typeof props.onWorkorderViewChange !== "function") return undefined;
    props.onWorkorderViewChange(isTableView);
    return () => props.onWorkorderViewChange(false);
  }, [isTableView, props.onWorkorderViewChange]);

  /* ── Pagination for detail table ── */
  const [tablePage, setTablePage] = React.useState(0);

  /* ── Current chart data ── */
  const activeChartData = viewMode === "dept" ? deptChartData : periodChartData;

  /* ── Breadcrumb label ── */
  const breadcrumb = React.useMemo(() => {
    if (viewMode === "period") return null;
    const parts = [];
    if (selectedPeriod) parts.push(selectedPeriod.label);
    if (viewMode === "details" && selectedDept) parts.push(selectedDept.department || "Dept");
    return parts.join(" › ");
  }, [viewMode, selectedPeriod, selectedDept]);

  /* ── Detail rows ── */
  const detailRows = React.useMemo(() => {
    if (!selectedDept) return [];
    return Array.isArray(selectedDept.DETAILS) ? selectedDept.DETAILS : [];
  }, [selectedDept]);

  const filteredDetailRows = React.useMemo(() => {
    if (!tableFilter) return detailRows;
    return detailRows.filter((row) => {
      if (tableFilter === "Converted to RFQ") return Array.isArray(row.RFQS) && row.RFQS.length > 0;
      if (tableFilter === "Converted to PO") return Array.isArray(row.POS) && row.POS.length > 0;
      if (tableFilter === "Approved Same Month") return row.approved_month && row.approved_month === selectedPeriod?.label;
      if (tableFilter === "Approved Other Month") return row.approved_month && row.approved_month !== selectedPeriod?.label;
      return true; // "PRs Created" shows all
    });
  }, [detailRows, tableFilter, selectedPeriod]);

  React.useEffect(() => {
    setTablePage(0);
  }, [filteredDetailRows]);

  return (
    <React.Fragment>
      <style>{SKELETON_SHIMMER_STYLE}</style>
      <div style={styles.card}>

        {/* ── Header ── */}
        <div style={styles.header}>
          <span style={styles.headerTitle}>
            <WidgetHeaderIcon />
            <span>{props.title || DEFAULT_TITLE}</span>
          </span>
          {viewMode !== "period" && (
            <span style={styles.headerActions}>
              <button
                type="button"
                onClick={handleBack}
                style={styles.iconButton}
                aria-label="Back"
                title="Back"
              >
                <BackArrowIcon />
              </button>
              <button
                type="button"
                onClick={resetToInitial}
                style={styles.iconButton}
                aria-label="Home"
                title="Home"
              >
                <HomeIcon />
              </button>
            </span>
          )}
        </div>

        {/* ── Breadcrumb ── */}
        {breadcrumb && (
          <div style={styles.breadcrumb}>
            <span style={styles.breadcrumbText}>{breadcrumb}</span>
          </div>
        )}

        {/* ── KPI summary strip (period view only) ── */}
        {viewMode === "period" && !state.loading && !state.error && periods.length > 0 && (
          <div style={styles.kpiStrip}>
            {[
              { label: "Total PRs", value: periods.reduce((s, p) => s + p.created, 0), color: STACK_COLORS.created.bg },
              { label: "→ RFQ",     value: periods.reduce((s, p) => s + p.rfq,     0), color: STACK_COLORS.rfq.bg },
              { label: "→ PO",      value: periods.reduce((s, p) => s + p.po,      0), color: STACK_COLORS.po.bg }
            ].map((kpi) => (
              <div key={kpi.label} style={styles.kpiCard}>
                <span style={{ ...styles.kpiDot, background: kpi.color }} />
                <span style={styles.kpiValue}>{kpi.value}</span>
                <span style={styles.kpiLabel}>{kpi.label}</span>
              </div>
            ))}
          </div>
        )}

        {/* ── Dept KPI strip ── */}
        {viewMode === "dept" && selectedPeriod && (
          <div style={styles.kpiStrip}>
            {[
              { label: "PRs Created", value: selectedPeriod.created, color: STACK_COLORS.created.bg },
              { label: "→ RFQ",       value: selectedPeriod.rfq,     color: STACK_COLORS.rfq.bg },
              { label: "→ PO",        value: selectedPeriod.po,      color: STACK_COLORS.po.bg }
            ].map((kpi) => (
              <div key={kpi.label} style={styles.kpiCard}>
                <span style={{ ...styles.kpiDot, background: kpi.color }} />
                <span style={styles.kpiValue}>{kpi.value}</span>
                <span style={styles.kpiLabel}>{kpi.label}</span>
              </div>
            ))}
          </div>
        )}

        {/* ── Chart views ── */}
        {viewMode !== "details" && (
          <div style={styles.chartArea}>
            {state.loading && <SkeletonBars />}

            {!state.loading && state.error && (
              <div style={styles.message}>{state.error}</div>
            )}

            {!state.loading && !state.error && activeChartData && (
              <Bar data={activeChartData} options={chartOptions} />
            )}

            {!state.loading && !state.error && !activeChartData && (
              <div style={styles.message}>No data available</div>
            )}
          </div>
        )}

        {/* ── Detail table ── */}
        {viewMode === "details" && (
          <div style={styles.detailWrap}>
            {/* Dept stats row */}
            {selectedDept && (
              <div style={styles.deptStatRow}>
                {[
                  { label: "PRs Created",           value: selectedDept.pr_created_raised   || 0 },
                  { label: "Approved Same Month",    value: selectedDept.pr_approved_same_month || 0 },
                  { label: "Approved Other Month",   value: selectedDept.pr_approved_other_month || 0 },
                  { label: "Converted to RFQ",       value: selectedDept.pr_converted_to_rfq || 0 },
                  { label: "Converted to PO",        value: selectedDept.pr_converted_to_po  || 0 }
                ].map((stat) => (
                  <div 
                    key={stat.label} 
                    onClick={() => setTableFilter((prev) => (prev === stat.label ? null : stat.label))}
                    style={{
                      ...styles.deptStatItem,
                      cursor: "pointer",
                      opacity: tableFilter && tableFilter !== stat.label ? 0.5 : 1,
                      border: tableFilter === stat.label ? `2px solid ${STACK_COLORS.created.border}` : "2px solid transparent"
                    }}
                  >
                    <span style={styles.deptStatValue}>{stat.value}</span>
                    <span style={styles.deptStatLabel}>{stat.label}</span>
                  </div>
                ))}
              </div>
            )}

            {filteredDetailRows.length === 0 ? (
              <div style={styles.message}>No PR details available</div>
            ) : (() => {
              const PAGE_SIZE = 10;
              const totalPages = Math.ceil(filteredDetailRows.length / PAGE_SIZE);
              const pageRows = filteredDetailRows.slice(tablePage * PAGE_SIZE, (tablePage + 1) * PAGE_SIZE);
              const start = tablePage * PAGE_SIZE + 1;
              const end = Math.min((tablePage + 1) * PAGE_SIZE, filteredDetailRows.length);
              return (
                <>
                  <div style={styles.tableWrap}>
                    <table style={styles.table}>
                      <thead>
                        <tr>
                          {["PR #", "Description", "Status", "Approved Month", "Approved Date", "RFQs", "POs"].map((h) => (
                            <th key={h} style={styles.th}>{h}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {pageRows.map((row, i) => {
                          const sc = getPrStatusColors(row.prstatus);
                          return (
                            <tr key={`${row.prnum}-${tablePage}-${i}`} style={i % 2 === 0 ? styles.rowEven : styles.rowOdd}>
                              <td style={styles.td}>
                                <span style={styles.prNum}>{row.prnum || "—"}</span>
                              </td>
                              <td style={{ ...styles.td, ...styles.tdDesc }}>{row.prdescription || "—"}</td>
                              <td style={styles.td}>
                                <span style={{ ...styles.statusBadge, background: sc.background, color: sc.color }}>
                                  {row.prstatus || "—"}
                                </span>
                              </td>
                              <td style={styles.td}>{row.approved_month || "—"}</td>
                              <td style={styles.td}>{row.prapprdate || "—"}</td>
                              <td style={styles.td}>
                                {Array.isArray(row.RFQS) && row.RFQS.length > 0
                                  ? row.RFQS.map((r) => (
                                      <span key={r.rfqnum} style={styles.subBadge}>
                                        {r.rfqnum} <em style={styles.subStatus}>({r.rfqstatus})</em>
                                      </span>
                                    ))
                                  : <span style={styles.noData}>—</span>}
                              </td>
                              <td style={styles.td}>
                                {Array.isArray(row.POS) && row.POS.length > 0
                                  ? row.POS.map((p) => (
                                      <span key={p.ponum} style={styles.subBadgeGreen}>
                                        {p.ponum} <em style={styles.subStatus}>({p.postatus})</em>
                                      </span>
                                    ))
                                  : <span style={styles.noData}>—</span>}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                  {filteredDetailRows.length > PAGE_SIZE && (
                    <div style={styles.pagination}>
                      <button
                        type="button"
                        disabled={tablePage === 0}
                        onClick={() => setTablePage((p) => p - 1)}
                        style={tablePage === 0 ? { ...styles.pageBtn, ...styles.pageBtnDisabled } : styles.pageBtn}
                      >
                        ← Prev
                      </button>
                      <span style={styles.pageInfo}>
                        {start}–{end} of {filteredDetailRows.length}
                      </span>
                      <button
                        type="button"
                        disabled={tablePage >= totalPages - 1}
                        onClick={() => setTablePage((p) => p + 1)}
                        style={tablePage >= totalPages - 1 ? { ...styles.pageBtn, ...styles.pageBtnDisabled } : styles.pageBtn}
                      >
                        Next →
                      </button>
                    </div>
                  )}
                </>
              );
            })()}
          </div>
        )}

        {/* ── Chart drill-in hint ── */}
        {viewMode === "period" && !state.loading && !state.error && periodChartData && (
          <div style={styles.hint}>Click a bar to drill into departments</div>
        )}
        {viewMode === "dept" && !state.loading && !state.error && deptChartData && (
          <div style={styles.hint}>Click a department bar to view PR details</div>
        )}

      </div>
    </React.Fragment>
  );
});

/* ─── Styles ────────────────────────────────────────────────────── */
const styles = {
  card: {
    height: "520px",
    margin: "12px auto",
    background: "linear-gradient(180deg, #FFFFFF 0%, #F8FBFF 100%)",
    borderRadius: "16px",
    boxShadow: "0 16px 34px rgba(9, 30, 66, 0.16)",
    border: "1px solid rgba(99, 102, 241, 0.14)",
    padding: "14px 16px 16px",
    width: "100%",
    maxWidth: "none",
    borderLeft: "4px solid #6366F1",
    boxSizing: "border-box",
    display: "flex",
    flexDirection: "column"
  },
  cardFull: {
    /* grid-item already handles full-width span via DashboardSummary */
  },
  header: {
    background: "linear-gradient(90deg, #4338CA 0%, #6366F1 48%, #818CF8 100%)",
    color: "#FFFFFF",
    textAlign: "center",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    gap: "10px",
    borderRadius: "999px",
    padding: "9px 14px",
    fontWeight: 700,
    marginBottom: "12px",
    fontSize: "13px",
    letterSpacing: "0.2px",
    boxShadow: "0 8px 18px rgba(99, 102, 241, 0.32)"
  },
  headerTitle: {
    minWidth: 0,
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    gap: "8px"
  },
  cardIcon: {
    width: "15px",
    height: "15px",
    display: "block",
    flexShrink: 0
  },
  headerActions: {
    display: "inline-flex",
    alignItems: "center",
    gap: "6px"
  },
  iconButton: {
    background: "rgba(255,255,255,0.18)",
    border: "1px solid rgba(255,255,255,0.42)",
    color: "#FFFFFF",
    borderRadius: "999px",
    width: "28px",
    height: "28px",
    padding: 0,
    cursor: "pointer",
    fontWeight: 700,
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    lineHeight: 1,
    boxShadow: "inset 0 1px 0 rgba(255,255,255,0.18)"
  },
  homeIcon: {
    width: "14px",
    height: "14px",
    display: "block"
  },
  breadcrumb: {
    marginBottom: "10px",
    padding: "5px 12px",
    borderRadius: "8px",
    background: "rgba(99, 102, 241, 0.08)",
    border: "1px solid rgba(99, 102, 241, 0.18)"
  },
  breadcrumbText: {
    fontSize: "12px",
    fontWeight: 700,
    color: "#4338CA",
    letterSpacing: "0.2px"
  },
  kpiStrip: {
    display: "flex",
    gap: "10px",
    marginBottom: "12px",
    flexWrap: "wrap"
  },
  kpiCard: {
    flex: "1 1 80px",
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    padding: "8px 10px",
    borderRadius: "10px",
    background: "rgba(248, 250, 252, 0.9)",
    border: "1px solid #E5E7EB",
    boxShadow: "0 4px 10px rgba(15, 23, 42, 0.06)",
    gap: "2px"
  },
  kpiDot: {
    width: "8px",
    height: "8px",
    borderRadius: "999px",
    marginBottom: "4px"
  },
  kpiValue: {
    fontSize: "20px",
    fontWeight: 800,
    color: "#1F2937",
    lineHeight: 1.1
  },
  kpiLabel: {
    fontSize: "10px",
    fontWeight: 600,
    color: "#6B7280",
    textAlign: "center",
    textTransform: "uppercase",
    letterSpacing: "0.3px"
  },
  chartArea: {
    flex: 1,
    minHeight: 0,
    padding: "8px 8px 2px",
    borderRadius: "12px",
    background: "linear-gradient(180deg, rgba(248,250,252,0.9) 0%, rgba(255,255,255,0.96) 100%)",
    border: "1px solid #E5E7EB",
    boxSizing: "border-box"
  },
  message: {
    height: "100%",
    minHeight: "120px",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    color: "#6B7280",
    fontSize: "13px"
  },
  hint: {
    textAlign: "center",
    fontSize: "11px",
    color: "#9CA3AF",
    marginTop: "8px",
    fontStyle: "italic"
  },
  skeletonWrap: {
    height: "100%",
    minHeight: "180px",
    display: "flex",
    flexDirection: "column",
    justifyContent: "center",
    gap: "16px",
    padding: "16px 20px"
  },
  skeletonBar: {
    height: "14px",
    borderRadius: "999px",
    background: "linear-gradient(90deg, #E5E7EB 0%, #F8FAFC 45%, #DDE7F8 55%, #E5E7EB 100%)",
    backgroundSize: "220% 100%",
    animation: "eplPrSkeletonShimmer 1.25s ease-in-out infinite"
  },
  /* Detail / table */
  detailWrap: {
    display: "flex",
    flexDirection: "column",
    gap: "12px",
    flex: 1,
    minHeight: 0
  },
  deptStatRow: {
    display: "flex",
    gap: "10px",
    flexWrap: "wrap",
    padding: "10px 12px",
    borderRadius: "12px",
    background: "rgba(99,102,241,0.06)",
    border: "1px solid rgba(99,102,241,0.16)"
  },
  deptStatItem: {
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    flex: "1 1 70px"
  },
  deptStatValue: {
    fontSize: "18px",
    fontWeight: 800,
    color: "#4338CA"
  },
  deptStatLabel: {
    fontSize: "10px",
    fontWeight: 600,
    color: "#6B7280",
    textAlign: "center",
    textTransform: "uppercase",
    letterSpacing: "0.3px"
  },
  tableWrap: {
    overflowX: "auto",
    overflowY: "auto",
    flex: 1,
    minHeight: 0,
    border: "1px solid #DCE6F5",
    borderRadius: "12px",
    background: "#FFFFFF",
    boxShadow: "0 10px 22px rgba(15, 23, 42, 0.08)"
  },
  table: {
    width: "100%",
    borderCollapse: "collapse",
    fontSize: "12px"
  },
  th: {
    textAlign: "left",
    padding: "9px 11px",
    background: "linear-gradient(180deg, #EEF2FF 0%, #E0E7FF 100%)",
    color: "#3730A3",
    fontWeight: 700,
    borderBottom: "1px solid #C7D2FE",
    position: "sticky",
    top: 0,
    zIndex: 1,
    whiteSpace: "nowrap"
  },
  td: {
    padding: "8px 11px",
    borderBottom: "1px solid #E5E7EB",
    color: "#374151",
    verticalAlign: "top"
  },
  tdDesc: {
    maxWidth: "200px",
    whiteSpace: "normal",
    wordBreak: "break-word"
  },
  rowEven: { background: "#FFFFFF" },
  rowOdd:  { background: "#F9FAFB" },
  prNum: {
    fontWeight: 700,
    color: "#4338CA",
    fontSize: "12px"
  },
  statusBadge: {
    display: "inline-block",
    padding: "3px 9px",
    borderRadius: "999px",
    fontWeight: 700,
    fontSize: "11px",
    whiteSpace: "nowrap"
  },
  subBadge: {
    display: "inline-block",
    background: "#EFF6FF",
    color: "#1E40AF",
    padding: "2px 7px",
    borderRadius: "999px",
    fontSize: "11px",
    fontWeight: 600,
    marginRight: "4px",
    marginBottom: "2px",
    whiteSpace: "nowrap"
  },
  subBadgeGreen: {
    display: "inline-block",
    background: "#ECFDF5",
    color: "#065F46",
    padding: "2px 7px",
    borderRadius: "999px",
    fontSize: "11px",
    fontWeight: 600,
    marginRight: "4px",
    marginBottom: "2px",
    whiteSpace: "nowrap"
  },
  subStatus: {
    fontStyle: "normal",
    opacity: 0.72
  },
  noData: {
    color: "#9CA3AF",
    fontSize: "12px"
  },
  pagination: {
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    gap: "12px",
    paddingTop: "10px"
  },
  pageBtn: {
    padding: "5px 14px",
    borderRadius: "999px",
    border: "1px solid #C7D2FE",
    background: "#EEF2FF",
    color: "#3730A3",
    fontSize: "12px",
    fontWeight: 700,
    cursor: "pointer"
  },
  pageBtnDisabled: {
    opacity: 0.38,
    cursor: "not-allowed"
  },
  pageInfo: {
    fontSize: "12px",
    color: "#6B7280",
    fontWeight: 600
  }
};

export default BaseComponent(EplPrSummary);
