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
  @keyframes eplPoSkeletonShimmer {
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
const SCRIPT_PATH = "/api/script/EPL-POSUMMARY";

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
const DEFAULT_TITLE = "PO Summary";

const MAX_RETRIES = 2;
const RETRY_DELAY_MS = 1200;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** Stack dataset colors */
const STACK_COLORS = {
  pendingReceipt: { bg: "#F59E0B", border: "#D97706" }, // Amber (No Receipt/Invoice)
  received:  { bg: "#3B82F6", border: "#2563EB" }, // Blue (GRN/SRN done, no invoice)
  invoiced:  { bg: "#10B981", border: "#059669" }  // Green (Invoiced)
};

/** PO status badge colors */
const PO_STATUS_COLORS = {
  CLOSE:    { background: "#D1FAE5", color: "#065F46" },
  APPR:     { background: "#DBEAFE", color: "#1E40AF" },
  VERIFIED: { background: "#E0E7FF", color: "#3730A3" },
  PRINT:    { background: "#CFFAFE", color: "#155E75" },
  DRAFT:    { background: "#F3F4F6", color: "#374151" },
  CAN:      { background: "#FEE2E2", color: "#991B1B" },
  WAPPR:    { background: "#FEF3C7", color: "#92400E" },
  DEFAULT:  { background: "#F3F4F6", color: "#374151" }
};

const getPoStatusColors = (status) =>
  PO_STATUS_COLORS[String(status || "").toUpperCase()] || PO_STATUS_COLORS.DEFAULT;

/* ─── Data helpers ──────────────────────────────────────────────── */

/**
 * Calculate stacks from details array
 */
const calculateStacks = (details) => {
  let pendingReceipt = 0;
  let received = 0;
  let invoiced = 0;
  
  if (Array.isArray(details)) {
    details.forEach(po => {
      const hasInvoice = Array.isArray(po.INVOICES) && po.INVOICES.length > 0;
      const hasReceipt = (Array.isArray(po.GRN) && po.GRN.length > 0) || (Array.isArray(po.SRN) && po.SRN.length > 0);
      
      if (hasInvoice) invoiced++;
      else if (hasReceipt) received++;
      else pendingReceipt++;
    });
  }
  
  return { pendingReceipt, received, invoiced };
};

/**
 * Parse PERIODSUMMARY array
 */
const parsePeriodData = (periodsArray) => {
  if (!Array.isArray(periodsArray)) return [];

  const monthOrder = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN",
                      "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];

  const parseMonthDate = (str) => {
    if (!str) return new Date(0);
    const [mon, yr] = str.split("-");
    const mi = monthOrder.indexOf(mon?.toUpperCase());
    return new Date(Number(yr), mi < 0 ? 0 : mi, 1);
  };

  const sorted = [...periodsArray].sort(
    (a, b) => parseMonthDate(a.raised_month) - parseMonthDate(b.raised_month)
  );

  return sorted.map((period) => {
    const vendorSummary = Array.isArray(period.SUMMARY) ? period.SUMMARY : [];
    // Aggregate across all vendors in this period to get stack counts
    let totalPendingReceipt = 0;
    let totalReceived = 0;
    let totalInvoiced = 0;
    
    vendorSummary.forEach(vendor => {
      const stacks = calculateStacks(vendor.DETAILS);
      totalPendingReceipt += stacks.pendingReceipt;
      totalReceived += stacks.received;
      totalInvoiced += stacks.invoiced;
    });

    return {
      month: period.raised_month,
      label: period.raised_month,
      po_created: Number(period.po_created || 0),
      pendingReceipt: totalPendingReceipt,
      received: totalReceived,
      invoiced: totalInvoiced,
      vendorSummary: vendorSummary
    };
  });
};

/**
 * Build Chart.js stacked bar data from periods.
 */
const buildChartData = (periods) => {
  if (!periods.length) return null;

  const labels  = periods.map((p) => p.label);

  const getRadius = (key) => periods.map((p) => {
    let last = null;
    if (p.invoiced > 0) last = "invoiced";
    else if (p.received > 0) last = "received";
    else if (p.pendingReceipt > 0) last = "pendingReceipt";
    return last === key ? { topRight: 5, bottomRight: 5, topLeft: 0, bottomLeft: 0 } : 0;
  });

  return {
    labels,
    datasets: [
      {
        label: "Pending Receipt",
        data: periods.map((p) => p.pendingReceipt > 0 ? p.pendingReceipt : null),
        backgroundColor: STACK_COLORS.pendingReceipt.bg,
        borderColor:     STACK_COLORS.pendingReceipt.border,
        borderWidth: 1,
        stack: "po",
        minBarLength: 2,
        borderRadius: getRadius("pendingReceipt")
      },
      {
        label: "Received (Pending Invoice)",
        data: periods.map((p) => p.received > 0 ? p.received : null),
        backgroundColor: STACK_COLORS.received.bg,
        borderColor:     STACK_COLORS.received.border,
        borderWidth: 1,
        stack: "po",
        minBarLength: 2,
        borderRadius: getRadius("received")
      },
      {
        label: "Invoiced",
        data: periods.map((p) => p.invoiced > 0 ? p.invoiced : null),
        backgroundColor: STACK_COLORS.invoiced.bg,
        borderColor:     STACK_COLORS.invoiced.border,
        borderWidth: 1,
        stack: "po",
        minBarLength: 2,
        borderRadius: getRadius("invoiced")
      }
    ]
  };
};

/**
 * Group flat PO list into entity stacked chart data.
 */
const buildEntityChartData = (pos) => {
  if (!pos || !pos.length) return null;

  const entityMap = {};
  pos.forEach(po => {
    const e = po.entity || "Unspecified";
    if (!entityMap[e]) entityMap[e] = { entity: e, po_created: 0, DETAILS: [] };
    entityMap[e].po_created++;
    entityMap[e].DETAILS.push(po);
  });

  const entitySummary = Object.values(entityMap);
  const enhanced = entitySummary.map(e => {
    const stacks = calculateStacks(e.DETAILS);
    return {
      ...e,
      pendingReceipt: stacks.pendingReceipt,
      received: stacks.received,
      invoiced: stacks.invoiced,
      label: e.entity
    };
  });

  const sorted = enhanced.sort((a, b) => (b.po_created || 0) - (a.po_created || 0));
  const labels = sorted.map((e) => e.label.length > 20 ? e.label.substring(0,20)+"..." : e.label);

  const getRadius = (key) => sorted.map((e) => {
    let last = null;
    if (e.invoiced > 0) last = "invoiced";
    else if (e.received > 0) last = "received";
    else if (e.pendingReceipt > 0) last = "pendingReceipt";
    return last === key ? { topRight: 5, bottomRight: 5, topLeft: 0, bottomLeft: 0 } : 0;
  });

  return {
    labels,
    entityData: sorted,
    datasets: [
      {
        label: "Pending Receipt",
        data: sorted.map((e) => e.pendingReceipt > 0 ? e.pendingReceipt : null),
        backgroundColor: STACK_COLORS.pendingReceipt.bg,
        borderColor:     STACK_COLORS.pendingReceipt.border,
        borderWidth: 1,
        stack: "entity",
        minBarLength: 2,
        borderRadius: getRadius("pendingReceipt")
      },
      {
        label: "Received (Pending Invoice)",
        data: sorted.map((e) => e.received > 0 ? e.received : null),
        backgroundColor: STACK_COLORS.received.bg,
        borderColor:     STACK_COLORS.received.border,
        borderWidth: 1,
        stack: "entity",
        minBarLength: 2,
        borderRadius: getRadius("received")
      },
      {
        label: "Invoiced",
        data: sorted.map((e) => e.invoiced > 0 ? e.invoiced : null),
        backgroundColor: STACK_COLORS.invoiced.bg,
        borderColor:     STACK_COLORS.invoiced.border,
        borderWidth: 1,
        stack: "entity",
        minBarLength: 2,
        borderRadius: getRadius("invoiced")
      }
    ]
  };
};

/**
 * Group flat PO list into vendor stacked chart data.
 */
const buildVendorChartData = (pos) => {
  if (!pos || !pos.length) return null;

  const vendorMap = {};
  pos.forEach(po => {
    const vId = po.vendor || "NO_VENDOR";
    const vName = po.vendorname || vId;
    const label = vId === "NO_VENDOR" ? "No Vendor" : vName;
    if (!vendorMap[label]) vendorMap[label] = { vendor: vId, vendorname: vName, po_created: 0, DETAILS: [] };
    vendorMap[label].po_created++;
    vendorMap[label].DETAILS.push(po);
  });

  const vendorSummary = Object.values(vendorMap);
  const enhanced = vendorSummary.map(v => {
    const stacks = calculateStacks(v.DETAILS);
    return {
      ...v,
      pendingReceipt: stacks.pendingReceipt,
      received: stacks.received,
      invoiced: stacks.invoiced,
      label: v.vendor === "NO_VENDOR" ? "No Vendor" : (v.vendorname || v.vendor)
    };
  });

  const sorted = enhanced.sort((a, b) => (b.po_created || 0) - (a.po_created || 0));
  const labels = sorted.map((v) => v.label.length > 20 ? v.label.substring(0,20)+"..." : v.label);

  const getRadius = (key) => sorted.map((v) => {
    let last = null;
    if (v.invoiced > 0) last = "invoiced";
    else if (v.received > 0) last = "received";
    else if (v.pendingReceipt > 0) last = "pendingReceipt";
    return last === key ? { topRight: 5, bottomRight: 5, topLeft: 0, bottomLeft: 0 } : 0;
  });

  return {
    labels,
    vendorData: sorted,
    datasets: [
      {
        label: "Pending Receipt",
        data: sorted.map((v) => v.pendingReceipt > 0 ? v.pendingReceipt : null),
        backgroundColor: STACK_COLORS.pendingReceipt.bg,
        borderColor:     STACK_COLORS.pendingReceipt.border,
        borderWidth: 1,
        stack: "vendor",
        minBarLength: 2,
        borderRadius: getRadius("pendingReceipt")
      },
      {
        label: "Received (Pending Invoice)",
        data: sorted.map((v) => v.received > 0 ? v.received : null),
        backgroundColor: STACK_COLORS.received.bg,
        borderColor:     STACK_COLORS.received.border,
        borderWidth: 1,
        stack: "vendor",
        minBarLength: 2,
        borderRadius: getRadius("received")
      },
      {
        label: "Invoiced",
        data: sorted.map((v) => v.invoiced > 0 ? v.invoiced : null),
        backgroundColor: STACK_COLORS.invoiced.bg,
        borderColor:     STACK_COLORS.invoiced.border,
        borderWidth: 1,
        stack: "vendor",
        minBarLength: 2,
        borderRadius: getRadius("invoiced")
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
const EplPosummary = React.forwardRef((props, ref) => {
  const [state, setState]               = React.useState({ loading: true, error: null, data: null });
  const [viewMode, setViewMode]         = React.useState("period");   // "period" | "entity" | "vendor" | "details"
  const [selectedPeriodIdx, setSelectedPeriodIdx] = React.useState(null);
  const [selectedEntityLabel, setSelectedEntityLabel] = React.useState(null);
  const [selectedVendorLabel, setSelectedVendorLabel] = React.useState(null);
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
    const root = state.data?.vendorwise_po_summary?.PERIODSUMMARY
      || state.data?.PERIODSUMMARY
      || state.data;
    return parsePeriodData(Array.isArray(root) ? root : []);
  }, [state.data]);

  const periodChartData = React.useMemo(() => buildChartData(periods), [periods]);

  const selectedPeriod = selectedPeriodIdx !== null ? periods[selectedPeriodIdx] : null;

  // Flatten all POs for the selected period
  const allPeriodPOs = React.useMemo(() => {
    if (!selectedPeriod || !Array.isArray(selectedPeriod.vendorSummary)) return [];
    const pos = [];
    selectedPeriod.vendorSummary.forEach(v => {
      if (Array.isArray(v.DETAILS)) pos.push(...v.DETAILS);
    });
    return pos;
  }, [selectedPeriod]);

  // Entities across all POs in period
  const entityChartData = React.useMemo(() => buildEntityChartData(allPeriodPOs), [allPeriodPOs]);
  window.eplEntityChartData = entityChartData; // for chart onClick

  // Vendors filtered by selected Entity
  const entityPOs = React.useMemo(() => {
    if (!selectedEntityLabel) return [];
    return allPeriodPOs.filter(po => (po.entity || "Unspecified") === selectedEntityLabel);
  }, [allPeriodPOs, selectedEntityLabel]);

  const vendorChartData = React.useMemo(() => buildVendorChartData(entityPOs), [entityPOs]);
  window.eplVendorChartData = vendorChartData; // for chart onClick

  /* ── Reset ── */
  const resetToInitial = React.useCallback(() => {
    setViewMode("period");
    setSelectedPeriodIdx(null);
    setSelectedEntityLabel(null);
    setSelectedVendorLabel(null);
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
    setSelectedEntityLabel(null);
    setSelectedVendorLabel(null);
    setViewMode("entity");
  }, []);

  const handleEntityBarClick = React.useCallback((elements) => {
    if (!elements?.length || !window.eplEntityChartData?.entityData) return;
    const clicked = window.eplEntityChartData.entityData[elements[0].index];
    if (clicked) {
      setSelectedEntityLabel(clicked.label);
      setSelectedVendorLabel(null);
      setViewMode("vendor");
    }
  }, []);

  const handleVendorBarClick = React.useCallback((elements) => {
    if (!elements?.length || !window.eplVendorChartData?.vendorData) return;
    const clicked = window.eplVendorChartData.vendorData[elements[0].index];
    if (clicked) {
      setSelectedVendorLabel(clicked.label);
      setViewMode("details");
    }
  }, []);

  /* ── Back navigation ── */
  const handleBack = React.useCallback(() => {
    if (viewMode === "details") {
      setViewMode("vendor");
      setSelectedVendorLabel(null);
      setTableFilter(null);
      return;
    }
    if (viewMode === "vendor") {
      setViewMode("entity");
      setSelectedEntityLabel(null);
      return;
    }
    if (viewMode === "entity") {
      setViewMode("period");
      setSelectedPeriodIdx(null);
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
      else if (viewMode === "entity") handleEntityBarClick(elements);
      else if (viewMode === "vendor") handleVendorBarClick(elements);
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
          text: viewMode === "period" ? "Month" : viewMode === "entity" ? "Entity" : "Vendor",
          color: "#4B5563",
          font: { size: 11, weight: "600" }
        },
        ticks: { color: "#6B7280" },
        grid: { display: false },
        border: { display: false }
      }
    }
  }), [viewMode, handlePeriodBarClick, handleVendorBarClick]);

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
  const activeChartData = viewMode === "vendor" ? vendorChartData : viewMode === "entity" ? entityChartData : periodChartData;

  /* ── Breadcrumb label ── */
  const breadcrumb = React.useMemo(() => {
    if (viewMode === "period") return null;
    const parts = [];
    if (selectedPeriod) parts.push(selectedPeriod.label);
    if ((viewMode === "vendor" || viewMode === "details") && selectedEntityLabel) parts.push(selectedEntityLabel);
    if (viewMode === "details" && selectedVendorLabel) parts.push(selectedVendorLabel);
    return parts.join(" › ");
  }, [viewMode, selectedPeriod, selectedEntityLabel, selectedVendorLabel]);

  /* ── Detail rows ── */
  const detailRows = React.useMemo(() => {
    if (!selectedVendorLabel) return [];
    return entityPOs.filter(po => {
      const vId = po.vendor || "NO_VENDOR";
      const vName = po.vendorname || vId;
      const label = vId === "NO_VENDOR" ? "No Vendor" : vName;
      return label === selectedVendorLabel;
    });
  }, [entityPOs, selectedVendorLabel]);

  const selectedEntityStats = React.useMemo(() => {
    if (!entityChartData || !selectedEntityLabel) return null;
    return entityChartData.entityData.find(e => e.label === selectedEntityLabel) || null;
  }, [entityChartData, selectedEntityLabel]);

  const selectedVendorStats = React.useMemo(() => {
    if (!vendorChartData || !selectedVendorLabel) return null;
    return vendorChartData.vendorData.find(v => v.label === selectedVendorLabel) || null;
  }, [vendorChartData, selectedVendorLabel]);

  const filteredDetailRows = React.useMemo(() => {
    if (!tableFilter) return detailRows;
    return detailRows.filter((row) => {
      const hasInvoice = Array.isArray(row.INVOICES) && row.INVOICES.length > 0;
      const hasReceipt = (Array.isArray(row.GRN) && row.GRN.length > 0) || (Array.isArray(row.SRN) && row.SRN.length > 0);
      
      if (tableFilter === "Invoiced") return hasInvoice;
      if (tableFilter === "Received (Pending Invoice)") return hasReceipt && !hasInvoice;
      if (tableFilter === "Pending Receipt") return !hasReceipt && !hasInvoice;
      return true;
    });
  }, [detailRows, tableFilter]);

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
              { label: "Pending Receipt",  value: periods.reduce((s, p) => s + p.pendingReceipt, 0), color: STACK_COLORS.pendingReceipt.bg },
              { label: "Received",         value: periods.reduce((s, p) => s + p.received,  0), color: STACK_COLORS.received.bg },
              { label: "Invoiced",         value: periods.reduce((s, p) => s + p.invoiced,  0), color: STACK_COLORS.invoiced.bg }
            ].map((kpi) => (
              <div key={kpi.label} style={styles.kpiCard}>
                <span style={{ ...styles.kpiDot, background: kpi.color }} />
                <span style={styles.kpiValue}>{kpi.value}</span>
                <span style={styles.kpiLabel}>{kpi.label}</span>
              </div>
            ))}
          </div>
        )}

        {/* ── Entity/Vendor KPI strip ── */}
        {(viewMode === "entity" || viewMode === "vendor") && selectedPeriod && (
          <div style={styles.kpiStrip}>
            {[
              { label: "Pending Receipt",  value: viewMode === "vendor" ? selectedEntityStats?.pendingReceipt : selectedPeriod.pendingReceipt, color: STACK_COLORS.pendingReceipt.bg },
              { label: "Received",         value: viewMode === "vendor" ? selectedEntityStats?.received : selectedPeriod.received,  color: STACK_COLORS.received.bg },
              { label: "Invoiced",         value: viewMode === "vendor" ? selectedEntityStats?.invoiced : selectedPeriod.invoiced,  color: STACK_COLORS.invoiced.bg }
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
            {/* Vendor stats row */}
            {selectedVendorStats && (
              <div style={styles.deptStatRow}>
                {[
                  { label: "Total POs",               value: selectedVendorStats.po_created || 0, filter: null },
                  { label: "Pending Receipt",         value: selectedVendorStats.pendingReceipt || 0, filter: "Pending Receipt" },
                  { label: "Received (No Inv)",       value: selectedVendorStats.received || 0,       filter: "Received (Pending Invoice)" },
                  { label: "Invoiced",                value: selectedVendorStats.invoiced || 0,       filter: "Invoiced" }
                ].map((stat) => (
                  <div 
                    key={stat.label} 
                    onClick={() => {
                      if (stat.filter) {
                        setTableFilter((prev) => (prev === stat.filter ? null : stat.filter));
                      } else {
                        setTableFilter(null);
                      }
                    }}
                    style={{
                      ...styles.deptStatItem,
                      cursor: "pointer",
                      opacity: tableFilter && tableFilter !== stat.filter && stat.filter !== null ? 0.5 : 1,
                      border: tableFilter === stat.filter && stat.filter !== null ? `2px solid ${STACK_COLORS.received.border}` : "2px solid transparent"
                    }}
                  >
                    <span style={styles.deptStatValue}>{stat.value}</span>
                    <span style={styles.deptStatLabel}>{stat.label}</span>
                  </div>
                ))}
              </div>
            )}

            {filteredDetailRows.length === 0 ? (
              <div style={styles.message}>No PO details available</div>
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
                          {["PO #", "Description", "Order Date", "Delivery Date", "Status", "GRN", "Invoices", "SRN"].map((h) => (
                            <th key={h} style={styles.th}>{h}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {pageRows.map((row, i) => {
                          const sc = getPoStatusColors(row.postatus);
                          return (
                            <tr key={`${row.ponum}-${tablePage}-${i}`} style={i % 2 === 0 ? styles.rowEven : styles.rowOdd}>
                              <td style={styles.td}>
                                <span style={styles.prNum}>{row.ponum || "—"}</span>
                              </td>
                              <td style={{ ...styles.td, ...styles.tdDesc }}>{row.description || "—"}</td>
                              <td style={styles.td}>{row.orderdate || "—"}</td>
                              <td style={styles.td}>{row.deliverydate || "—"}</td>
                              <td style={styles.td}>
                                <span style={{ ...styles.statusBadge, background: sc.background, color: sc.color }}>
                                  {row.postatus || "—"}
                                </span>
                              </td>
                              <td style={styles.td}>
                                {Array.isArray(row.GRN) && row.GRN.length > 0
                                  ? row.GRN.map((g) => (
                                      <span key={g.matrectransid} style={styles.subBadgeGreen}>
                                        {g.grnnum || "GRN"} <em style={styles.subStatus}>({g.matrectransid})</em>
                                      </span>
                                    ))
                                  : <span style={styles.noData}>—</span>}
                              </td>
                              <td style={styles.td}>
                                {Array.isArray(row.INVOICES) && row.INVOICES.length > 0
                                  ? row.INVOICES.map((inv) => (
                                      <span key={inv.invoicenum} style={styles.subBadge}>
                                        {inv.invoicenum} <em style={styles.subStatus}>({inv.invoicestatus})</em>
                                      </span>
                                    ))
                                  : <span style={styles.noData}>—</span>}
                              </td>
                              <td style={styles.td}>
                                {Array.isArray(row.SRN) && row.SRN.length > 0
                                  ? row.SRN.map((s) => (
                                      <span key={s.servrectransid} style={styles.subBadgeYellow}>
                                        {s.srnnum || "SRN"} <em style={styles.subStatus}>({s.servrectransid})</em>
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
          <div style={styles.hint}>Click a month bar to drill into entities</div>
        )}
        {viewMode === "entity" && !state.loading && !state.error && entityChartData && (
          <div style={styles.hint}>Click an entity bar to drill into vendors</div>
        )}
        {viewMode === "vendor" && !state.loading && !state.error && vendorChartData && (
          <div style={styles.hint}>Click a vendor bar to view PO details</div>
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
    border: "1px solid rgba(16, 185, 129, 0.14)", // Green tint for PO
    padding: "14px 16px 16px",
    width: "100%",
    maxWidth: "none",
    borderLeft: "4px solid #10B981", // Green accent for PO
    boxSizing: "border-box",
    display: "flex",
    flexDirection: "column"
  },
  header: {
    background: "linear-gradient(90deg, #065F46 0%, #10B981 48%, #34D399 100%)", // Green header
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
    boxShadow: "0 8px 18px rgba(16, 185, 129, 0.32)"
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
    background: "rgba(16, 185, 129, 0.08)",
    border: "1px solid rgba(16, 185, 129, 0.18)"
  },
  breadcrumbText: {
    fontSize: "12px",
    fontWeight: 700,
    color: "#065F46",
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
    animation: "eplPoSkeletonShimmer 1.25s ease-in-out infinite"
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
    background: "rgba(16,185,129,0.06)",
    border: "1px solid rgba(16,185,129,0.16)"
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
    color: "#065F46"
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
    border: "1px solid #D1FAE5",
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
    background: "linear-gradient(180deg, #ECFDF5 0%, #D1FAE5 100%)",
    color: "#065F46",
    fontWeight: 700,
    borderBottom: "1px solid #A7F3D0",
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
    color: "#059669",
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
  subBadgeYellow: {
    display: "inline-block",
    background: "#FEF3C7",
    color: "#92400E",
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
    border: "1px solid #A7F3D0",
    background: "#ECFDF5",
    color: "#065F46",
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

export default BaseComponent(EplPosummary);
