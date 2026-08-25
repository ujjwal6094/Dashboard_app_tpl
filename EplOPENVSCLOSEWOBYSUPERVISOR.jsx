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

const formatDisplayLabel = (label) => {
  if (typeof label !== 'string') return label;
  if (label === 'NO_OWNERGROUP') return 'No Owner Group';
  if (label === 'NO_SUPERVISOR') return 'No Supervisor';
  if (/^[A-Z_]+$/.test(label)) {
    return label.split('_').map(w => w.charAt(0) + w.slice(1).toLowerCase()).join(' ');
  }
  return label;
};

ChartJS.register(
  CategoryScale,
  LinearScale,
  BarElement,
  Tooltip,
  Legend
);

const SKELETON_SHIMMER_STYLE = `
  @keyframes mafWoGraphSkeletonShimmer {
    0% { background-position: 120% 0; }
    100% { background-position: -120% 0; }
  }
`;

const SkeletonBars = () => (
  <div style={styles.skeletonWrap} role="status" aria-label="Loading chart data">
    {["80%", "60%", "72%", "50%"].map((width, index) => (
      <div
        key={width}
        style={{
          ...styles.skeletonBar,
          width,
          animationDelay: `${index * 0.12}s`
        }}
      />
    ))}
  </div>
);

const CircularProgress = ({ percentage, color }) => {
  const radius = 6;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (percentage / 100) * circumference;

  return (
    <svg width="14" height="14" viewBox="0 0 16 16" style={{ display: 'block' }}>
      <circle
        cx="8"
        cy="8"
        r={radius}
        stroke={`${color}40`}
        strokeWidth="3"
        fill="transparent"
      />
      <circle
        cx="8"
        cy="8"
        r={radius}
        stroke={color}
        strokeWidth="3"
        fill="transparent"
        strokeDasharray={circumference}
        strokeDashoffset={strokeDashoffset}
        strokeLinecap="round"
        style={{ transition: 'stroke-dashoffset 0.5s ease-in-out' }}
        transform="rotate(-90 8 8)"
      />
    </svg>
  );
};

const SCRIPT_PATH = "/api/script/EPL-OPENVSCLOSEWOBYSUPERVISOR?lean=1";

const getApiUrl = () => {
  const href = appContext.currentApp?.client?.systemInfo?.href || "";
  if (!href) return `/maximo${SCRIPT_PATH}`;

  const serverUrl = href
    .split("/oslc/systeminfo")[0]
    .replace("-all", "")
    .replace(/-bundle\d+/g, "");

  return `${serverUrl}${SCRIPT_PATH}`;
};

const DEFAULT_TITLE = "Open vs Closed WOs by Supervisor";
const STATUS_COLORS = {
  // --- Existing ---
  COMP: { background: "#D1FAE5", color: "#065F46" },
  CLOSE: { background: "#F3F4F6", color: "#374151" },
  INPRG: { background: "#DBEAFE", color: "#1E40AF" },
  WAPPR: { background: "#FEF3C7", color: "#92400E" },
  WSCH: { background: "#FEE2E2", color: "#991B1B" },
  WMATL: { background: "#FFEDD5", color: "#9A3412" },

  // --- Real codes from API ---
  WRAPP: { background: "#FEF3C7", color: "#92400E" },
  ASSIGNSO: { background: "#EDE9FE", color: "#5B21B6" },
  ASSIGN: { background: "#E0E7FF", color: "#3730A3" },
  READY: { background: "#D1FAE5", color: "#065F46" },
  INPROGRESS: { background: "#DBEAFE", color: "#1E40AF" },
  RAPREP: { background: "#FFEDD5", color: "#9A3412" },
  RETURNLOG: { background: "#FEE2E2", color: "#991B1B" },
  RAREVIEW: { background: "#FDF4FF", color: "#86198F" },
  SAFE: { background: "#D1FAE5", color: "#065F46" },
  HOLDWO: { background: "#F3F4F6", color: "#374151" },
  TESTPASS: { background: "#F3F4F6", color: "#334155" },

  DEFAULT: { background: "#F3F4F6", color: "#374151" }
};
const MAX_RETRIES = 2;
const RETRY_DELAY_MS = 1200;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const getStatusColors = (status) =>
  STATUS_COLORS[String(status || "").toUpperCase()] || STATUS_COLORS.DEFAULT;

const isMonthWithinRange = (monthValue, fromMonth, toMonth) => {
  if (!monthValue) return false;

  const monthDate = new Date(`${monthValue}-01`);
  if (Number.isNaN(monthDate.getTime())) return false;

  if (fromMonth) {
    const fromDate = new Date(`${fromMonth}-01`);
    if (!Number.isNaN(fromDate.getTime()) && monthDate < fromDate) return false;
  }

  if (toMonth) {
    const toDate = new Date(`${toMonth}-01`);
    if (!Number.isNaN(toDate.getTime()) && monthDate > toDate) return false;
  }

  return true;
};


const buildStatusSummary = (summary, filters = {}) => {
  if (!summary || typeof summary !== "object") return null;

  const { fromMonth, toMonth, monthKey, status, department, supervisor } = filters;
  const statusCounts = new Map();

  const addStatus = (value) => {
    if (!value) return;
    const nextCount = (statusCounts.get(value) || 0) + 1;
    statusCounts.set(value, nextCount);
  };

  Object.entries(summary).forEach(([key, entry]) => {
    if (!entry || typeof entry !== "object" || !entry.month) return;
    if (monthKey && key !== monthKey) return;
    if (!monthKey && !isMonthWithinRange(entry.month, fromMonth, toMonth)) return;

    const departments = entry.DEPARTMENT;
    if (!departments || typeof departments !== "object") return;

    Object.entries(departments).forEach(([depKey, depEntry]) => {
      if (department && depKey !== department) return;

      const statuses = depEntry?.STATUS;
      if (!statuses || typeof statuses !== "object") return;

      Object.entries(statuses).forEach(([statKey, statEntry]) => {
        if (status && statKey !== status) return;

        const supervisors = statEntry?.SUPERVISOR;
        if (!supervisors || typeof supervisors !== "object") return;

        Object.entries(supervisors).forEach(([supKey, supEntry]) => {
          if (supervisor && supKey !== supervisor) return;
          const workorders = supEntry?.WORKORDERS;
          if (!Array.isArray(workorders)) return;

          workorders.forEach((workorder) => {
            const woStatus = workorder?.status || workorder?.wostatus || workorder?.statusdesc;
            addStatus(woStatus);
          });
        });
      });
    });
  });

  if (!statusCounts.size) return null;
  return Array.from(statusCounts.entries()).sort((a, b) => b[1] - a[1]);
};

const buildMonthChartData = (summary, fromMonth, toMonth) => {
  if (!summary || typeof summary !== "object") return null;

  const entries = Object.entries(summary)
    .map(([key, value]) => ({ key, value }))
    .filter(({ value }) =>
      value &&
      typeof value === "object" &&
      value.month &&
      value.label &&
      isMonthWithinRange(value.month, fromMonth, toMonth)
    )
    .sort(
      (a, b) =>
        new Date(`${a.value.month}-01`) - new Date(`${b.value.month}-01`)
    );

  if (!entries.length) return null;

  const labels = entries.map((item) => item.value.label);
  const monthKeys = entries.map((item) => item.key);
  const openCounts = entries.map((item) => Number(item.value.open_count || 0));
  const closeCounts = entries.map((item) => Number(item.value.close_count || 0));

  return {
    labels,
    meta: { monthKeys },
    datasets: [
      {
        label: "Open",
        data: openCounts,
        backgroundColor: "#0F62FE",
        minBarLength: 2
      },
      {
        label: "Closed",
        data: closeCounts,
        backgroundColor: "#07de96ff",
        minBarLength: 2,
        borderRadius: { topRight: 6, bottomRight: 6, topLeft: 0, bottomLeft: 0 }
      }
    ]
  };
};

const buildDepartmentChartData = (summary, monthKey) => {
  if (!summary || !monthKey) return null;

  const departments = summary?.[monthKey]?.DEPARTMENT;
  if (!departments || typeof departments !== "object") return null;

  const entries = Object.entries(departments)
    .filter(([key, value]) => key !== "HSE-ADV" && value && typeof value === "object")
    .map(([key, value]) => {
      let openCount = Number(value.open_count || 0);
      let closeCount = Number(value.close_count || 0);
      return { key, openCount, closeCount };
    })
    .sort((a, b) => (b.openCount + b.closeCount) - (a.openCount + a.closeCount));

  if (!entries.length) return null;

  const labels = entries.map(e => e.key);
  const openCounts = entries.map(e => e.openCount);
  const closeCounts = entries.map(e => e.closeCount);

  return {
    labels,
    datasets: [
      {
        label: "Open",
        data: openCounts,
        backgroundColor: "#0F62FE",
        minBarLength: 2
      },
      {
        label: "Closed",
        data: closeCounts,
        backgroundColor: "#07de96ff",
        minBarLength: 2,
        borderRadius: { topRight: 6, bottomRight: 6, topLeft: 0, bottomLeft: 0 }
      }
    ]
  };
};

const buildSupervisorChartData = (summary, monthKey, department) => {
  if (!summary || !monthKey || !department) return null;

  const statuses = summary?.[monthKey]?.DEPARTMENT?.[department]?.STATUS;
  if (!statuses || typeof statuses !== "object") return null;

  const supMap = new Map(); // name -> { openCount, closeCount }

  const addCounts = (statusKey, isClose) => {
    const supervisors = statuses[statusKey]?.SUPERVISOR;
    if (!supervisors || typeof supervisors !== "object") return;
    Object.entries(supervisors).forEach(([supKey, supValue]) => {
      if (!supValue || typeof supValue !== "object") return;
      const count = Number(supValue.count || 0);
      const current = supMap.get(supKey) || { openCount: 0, closeCount: 0 };
      if (isClose) current.closeCount += count;
      else current.openCount += count;
      supMap.set(supKey, current);
    });
  };

  addCounts("OPEN", false);
  addCounts("CLOSE", true);

  if (supMap.size === 0) return null;

  const entries = Array.from(supMap.entries()).sort((a, b) => {
    const totalA = a[1].openCount + a[1].closeCount;
    const totalB = b[1].openCount + b[1].closeCount;
    return totalB - totalA;
  });

  return {
    labels: entries.map(e => e[0]),
    datasets: [
      {
        label: "Open",
        data: entries.map(e => e[1].openCount),
        backgroundColor: "#0F62FE",
        minBarLength: 2
      },
      {
        label: "Closed",
        data: entries.map(e => e[1].closeCount),
        backgroundColor: "#07de96ff",
        minBarLength: 2,
        borderRadius: { topRight: 6, bottomRight: 6, topLeft: 0, bottomLeft: 0 }
      }
    ]
  };
};

const buildWorkorderItems = (summary, monthKey, department, supervisor) => {
  if (!summary || !monthKey || !department || !supervisor) return [];

  const statuses = summary?.[monthKey]?.DEPARTMENT?.[department]?.STATUS;
  if (!statuses || typeof statuses !== "object") return [];

  let workorders = [];

  const openWOs = statuses?.OPEN?.SUPERVISOR?.[supervisor]?.WORKORDERS;
  if (Array.isArray(openWOs)) workorders = workorders.concat(openWOs);

  const closeWOs = statuses?.CLOSE?.SUPERVISOR?.[supervisor]?.WORKORDERS;
  if (Array.isArray(closeWOs)) workorders = workorders.concat(closeWOs);

  return workorders;
};

const formatHeaderLabel = (key) => {
  const normalizedKey = String(key).toLowerCase();
  if (normalizedKey === "wonum") return "Work Order #";
  if (normalizedKey === "worktype") return "Department";
  if (normalizedKey === "statusdate") return "Status Date";
  if (normalizedKey === "assetnum") return "Asset #";

  return key
    .replace(/_/g, " ")
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/\b\w/g, (char) => char.toUpperCase());
};

const formatCellValue = (value) => {
  if (typeof value === "string" && /^[A-Z_]+$/.test(value)) return formatDisplayLabel(value);
  if (value === null || value === undefined || value === "") return "-";
  if (Array.isArray(value)) return value.join(", ");
  if (typeof value === "object") {
    try {
      return JSON.stringify(value);
    } catch (error) {
      return String(value);
    }
  }
  return String(value);
};

const HomeIcon = () => (
  <svg
    aria-hidden="true"
    focusable="false"
    viewBox="0 0 24 24"
    style={styles.homeIcon}
  >
    <path
      fill="currentColor"
      d="M3 10.8 12 3l9 7.8v9.7a.5.5 0 0 1-.5.5H15v-6h-6v6H3.5a.5.5 0 0 1-.5-.5v-9.7z"
    />
  </svg>
);

const BackArrowIcon = () => (
  <svg
    aria-hidden="true"
    focusable="false"
    viewBox="0 0 24 24"
    style={styles.homeIcon}
  >
    <path
      fill="currentColor"
      d="M20 11H7.83l5.59-5.59L12 4l-8 8 8 8 1.42-1.41L7.83 13H20v-2z"
    />
  </svg>
);

const WidgetHeaderIcon = () => (
  <svg
    aria-hidden="true"
    focusable="false"
    viewBox="0 0 24 24"
    style={styles.cardIcon}
  >
    <path
      fill="currentColor"
      d="M7 7h10l-3-3 1.4-1.4L20.8 8l-5.4 5.4L14 12l3-3H7V7Zm10 10H7l3 3-1.4 1.4L3.2 16l5.4-5.4L10 12l-3 3h10v2Z"
    />
  </svg>
);

const getInitialMonths = () => {
  const today = new Date();
  const currentMonthStr = today.getFullYear() + "-" + String(today.getMonth() + 1).padStart(2, "0");

  return { fromMonth: currentMonthStr, toMonth: currentMonthStr };
};

const EplOPENVSCLOSEWOBYSUPERVISOR = React.forwardRef((props, ref) => {
  const [state, setState] = React.useState({
    loading: true,
    error: null,
    data: null
  });
  const [viewMode, setViewMode] = React.useState("month");
  const [selectedMonthKey, setSelectedMonthKey] = React.useState(null);
  
  const [selectedDepartment, setSelectedDepartment] = React.useState(null);
  const [selectedSupervisor, setSelectedSupervisor] = React.useState(null);
  const [selectedStatusMonthKey, setSelectedStatusMonthKey] = React.useState(null);
  const [tableStatusFilter, setTableStatusFilter] = React.useState(null);

  const initialMonths = React.useMemo(() => getInitialMonths(), []);
  const [fromMonth, setFromMonth] = React.useState(initialMonths.fromMonth);
  const [toMonth, setToMonth] = React.useState(initialMonths.toMonth);

  React.useEffect(() => {
    let isActive = true;
    const controller = new AbortController();

    const load = async (attempt = 0) => {
      try {
        setState((prev) => ({ ...prev, loading: true, error: null }));

        const response = await fetch(getApiUrl(), {
          signal: controller.signal,
          credentials: "include",
          headers: {
            Accept: "application/json"
          }
        });

        if ((response.status === 401 || response.status === 403) && attempt < MAX_RETRIES) {
          await sleep(RETRY_DELAY_MS);
          if (!isActive) return;
          return load(attempt + 1);
        }

        if (!response.ok) {
          throw new Error(`API failed: ${response.status}`);
        }

        const json = await response.json();

        if (!isActive) return;

        setState({ loading: false, error: null, data: json });
      } catch (error) {
        if (!isActive || error.name === "AbortError") return;

        setState({
          loading: false,
          error: error.message || "Failed to load data",
          data: null
        });
      }
    };

    load();

    return () => {
      isActive = false;
      controller.abort();
    };
  }, []);

  const summaryRoot =
    state.data?.workorder_month_department_status_supervisor_summary ||
    state.data?.data?.workorder_month_department_status_supervisor_summary ||
    state.data;

  const monthChartData = React.useMemo(
    () => buildMonthChartData(summaryRoot, fromMonth, toMonth),
    [summaryRoot, fromMonth, toMonth]
  );

  const statusFilters = React.useMemo(() => ({
    fromMonth,
    toMonth,
    monthKey: viewMode === "month" ? selectedStatusMonthKey : selectedMonthKey,
    
    department: viewMode === "supervisor" || viewMode === "workorders" ? selectedDepartment : null,
    supervisor: viewMode === "workorders" ? selectedSupervisor : null
  }), [
    fromMonth,
    selectedSupervisor,
    selectedMonthKey,
    selectedStatusMonthKey,
    selectedDepartment,
    toMonth,
    viewMode
  ]);

  const hasStatusContext = Boolean(
    viewMode === "month" ||
    (viewMode === "department" && selectedMonthKey) ||
    (viewMode === "supervisor" && selectedMonthKey && selectedDepartment) ||
    (viewMode === "workorders" && selectedMonthKey && selectedDepartment && selectedSupervisor)
  );

  const statusSummary = React.useMemo(
    () => (hasStatusContext ? buildStatusSummary(summaryRoot, statusFilters) : null),
    [hasStatusContext, summaryRoot, statusFilters]
  );

  const totalStatusCount = React.useMemo(() => {
    if (!statusSummary) return 0;
    return statusSummary.reduce((sum, [, count]) => sum + count, 0);
  }, [statusSummary]);

  const departmentChartData = React.useMemo(
    () => buildDepartmentChartData(summaryRoot, selectedMonthKey),
    [summaryRoot, selectedMonthKey]
  );

  const supervisorChartData = React.useMemo(
    () => buildSupervisorChartData(summaryRoot, selectedMonthKey, selectedDepartment),
    [summaryRoot, selectedMonthKey, selectedDepartment]
  );

  const workorderItems = React.useMemo(
    () => buildWorkorderItems(summaryRoot, selectedMonthKey, selectedDepartment, selectedSupervisor),
    [summaryRoot, selectedMonthKey, selectedDepartment, selectedSupervisor]
  );

  const filteredWorkorderItems = React.useMemo(() => {
    if (!tableStatusFilter) return workorderItems;
    return workorderItems.filter((item) => {
      const status = item?.status || item?.wostatus || item?.statusdesc;
      return status === tableStatusFilter;
    });
  }, [workorderItems, tableStatusFilter]);

  const workorderColumns = React.useMemo(() => {
    const hiddenColumns = new Set(["jpnum", "siteid", "orgid"]);
    const isHiddenColumn = (key) => hiddenColumns.has(String(key || "").toLowerCase());

    const preferred = [
      "wonum",
      "description",
      "department",
      "worktype",
      "status",
      "statusdate",
      "assetnum",
      "location",
      "lead",
      "reportdate"
    ];

    if (!filteredWorkorderItems.length) return preferred.filter((key) => !isHiddenColumn(key));

    const keySet = new Set();
    filteredWorkorderItems.forEach((item) => {
      Object.keys(item || {}).forEach((key) => keySet.add(key));
    });

    const orderedPreferred = preferred.filter((key) => keySet.has(key) && !isHiddenColumn(key));
    const extra = Array.from(keySet)
      .filter((key) => !preferred.includes(key) && !isHiddenColumn(key))
      .sort();

    return orderedPreferred.concat(extra);
  }, [filteredWorkorderItems]);

  const chartData = viewMode === "supervisor"
    ? supervisorChartData
    : viewMode === "department"
      ? departmentChartData
      : viewMode === "month"
        ? monthChartData
        : null;

  React.useEffect(() => {
    if (!selectedMonthKey || !monthChartData?.meta?.monthKeys) return;

    if (!monthChartData.meta.monthKeys.includes(selectedMonthKey)) {
      setSelectedMonthKey(null);
      
      setSelectedDepartment(null);
      setSelectedSupervisor(null);
      setViewMode("month");
    }
  }, [monthChartData, selectedMonthKey]);

  const handleMonthBarClick = React.useCallback((elements) => {
    if (!elements?.length || !monthChartData) return;

    const { index, datasetIndex } = elements[0];
    const label = monthChartData.labels[index];
    const openValue = monthChartData.datasets[0].data[index] || 0;
    const closeValue = monthChartData.datasets[1].data[index] || 0;
    const monthKey = monthChartData.meta?.monthKeys?.[index];

    if (typeof props.onBarClick === "function") {
      props.onBarClick({ label, openValue, closeValue });
    } else {
      window.dispatchEvent(
        new CustomEvent("openCloseBarClick", {
          detail: { label, openValue, closeValue }
        })
      );
    }

    if (!monthKey) return;

    const status = datasetIndex === 0 ? "OPEN" : "CLOSE";
    setSelectedMonthKey(monthKey);
    
    setSelectedDepartment(null);
    setSelectedSupervisor(null);
    setViewMode("department");
  }, [monthChartData, props.onBarClick]);

  const handleMonthAxisClick = React.useCallback((event, chart) => {
    if (!monthChartData || !chart) return;

    const yScale = chart.scales?.y;
    if (!yScale) return;

    const nativeEvent = event?.native || event;
    const rect = chart.canvas?.getBoundingClientRect?.();
    let x = typeof event?.x === "number" ? event.x : nativeEvent?.offsetX;
    let y = typeof event?.y === "number" ? event.y : nativeEvent?.offsetY;
    if (rect && typeof nativeEvent?.clientX === "number" && typeof nativeEvent?.clientY === "number") {
      x = nativeEvent.clientX - rect.left;
      y = nativeEvent.clientY - rect.top;
    }
    if (typeof x !== "number" || typeof y !== "number") return;
    if (y < chart.chartArea.top || y > chart.chartArea.bottom) return;
    if (x < yScale.left || x > yScale.right) return;

    const labelValue = yScale.getValueForPixel(y);
    const label = typeof labelValue === "number"
      ? monthChartData.labels[Math.round(labelValue)]
      : labelValue;
    if (!label) return;

    const labelIndex = monthChartData.labels.indexOf(label);
    if (labelIndex < 0) return;

    const monthKey = monthChartData.meta?.monthKeys?.[labelIndex];
    if (!monthKey) return;
  }, [monthChartData]);

  const handleDepartmentBarClick = React.useCallback((elements) => {
    if (!elements?.length || !departmentChartData) return;

    const { index } = elements[0];
    const department = departmentChartData.labels[index];
    if (!department) return;

    setSelectedDepartment(department);
    setSelectedSupervisor(null);
    setViewMode("supervisor");
  }, [departmentChartData]);

  const handleSupervisorBarClick = React.useCallback((elements) => {
    if (!elements?.length || !supervisorChartData) return;

    const { index } = elements[0];
    const supervisor = supervisorChartData.labels[index];
    if (!supervisor) return;

    setSelectedSupervisor(supervisor);
    setViewMode("workorders");
  }, [supervisorChartData]);

  const resetToInitial = React.useCallback(() => {
    const { fromMonth: initialFrom, toMonth: initialTo } = getInitialMonths();
    setViewMode("month");
    setSelectedMonthKey(null);
    
    setSelectedDepartment(null);
    setSelectedSupervisor(null);
    setTableStatusFilter(null);
    setFromMonth(initialFrom);
    setToMonth(initialTo);
  }, []);

  React.useImperativeHandle(ref, () => ({ resetToInitial }), [resetToInitial]);

  React.useEffect(() => {
    const handleReset = () => resetToInitial();
    window.addEventListener("dashboardReset", handleReset);
    return () => window.removeEventListener("dashboardReset", handleReset);
  }, [resetToInitial]);

  const handleHomeClick = React.useCallback(() => {
    resetToInitial();
  }, [resetToInitial]);

  const handleBackToMonth = React.useCallback(() => {
    if (viewMode === "workorders") {
      setViewMode("supervisor");
      setSelectedSupervisor(null);
      setTableStatusFilter(null);
      return;
    }

    if (viewMode === "supervisor") {
      setViewMode("department");
      setSelectedDepartment(null);
      return;
    }

    setViewMode("month");
    setSelectedMonthKey(null);
    
    setSelectedDepartment(null);
    setSelectedSupervisor(null);
    setTableStatusFilter(null);
  }, [viewMode]);

  const options = React.useMemo(
    () => ({
      responsive: true,
      maintainAspectRatio: false,
      indexAxis: "y",
      plugins: { tooltip: { callbacks: { title: function(context) { return formatDisplayLabel(context[0].label); } } }, 
        legend: {
          position: "bottom",
          labels: {
            color: "#4B5563",
            usePointStyle: true,
            pointStyle: "circle",
            boxWidth: 8,
            boxHeight: 8,
            font: {
              size: 11,
              weight: "600"
            }
          }
        },
        tooltip: {
          backgroundColor: "rgba(17, 24, 39, 0.92)",
          titleColor: "#FFFFFF",
          bodyColor: "#E5E7EB",
          borderColor: "rgba(255,255,255,0.12)",
          borderWidth: 1,
          padding: 10,
          cornerRadius: 8,
          displayColors: true
        }
      },
      interaction: {
        mode: "nearest",
        intersect: true
      },
      onClick: viewMode === "month"
        ? (event, elements, chart) => {
          if (elements?.length) {
            handleMonthBarClick(elements);
            return;
          }
          handleMonthAxisClick(event, chart);
        }
        : viewMode === "department"
          ? (_, elements) => handleDepartmentBarClick(elements)
          : viewMode === "supervisor"
            ? (_, elements) => handleSupervisorBarClick(elements)
            : undefined,
      elements: {
        bar: {
          borderRadius: 0,
          borderSkipped: "left"
        }
      },
      datasets: {
        bar: {
          barThickness: 10,
          maxBarThickness: 12,
          barPercentage: 0.4,
          categoryPercentage: 0.5
        }
      },
      scales: {
        x: {
          beginAtZero: true,
          title: {
            display: true,
            text: "Work Order Count",
            color: "#4B5563",
            font: {
              size: 11,
              weight: "600"
            }
          },
          stacked: true,
          grid: {
            color: "rgba(148, 163, 184, 0.24)",
            drawBorder: false
          },
          border: {
            display: false
          },
          ticks: { callback: function(value) { const lbl = this.getLabelForValue ? this.getLabelForValue(value) : value; return formatDisplayLabel(lbl); }, 
            precision: 0,
            color: "#6B7280"
          }
        },
        y: {
          stacked: true,
          reverse: viewMode === "month",
          title: {
            display: true,
            text: viewMode === "month"
              ? "Month"
              : viewMode === "department"
                ? "Department" : viewMode === "supervisor" ? "Supervisor"
                  : "Department"
          },
          ticks: { callback: function(value) { const lbl = this.getLabelForValue ? this.getLabelForValue(value) : value; return formatDisplayLabel(lbl); }, 
            color: "#6B7280"
          },
          grid: {
            display: false
          },
          border: {
            display: false
          }
        }
      }
    }),
    [handleMonthBarClick, handleMonthAxisClick, handleDepartmentBarClick, handleSupervisorBarClick, viewMode]
  );

  const isWorkorders = viewMode === "workorders";

  React.useEffect(() => {
    if (typeof props.onWorkorderViewChange !== "function") return undefined;
    props.onWorkorderViewChange(isWorkorders);
    return () => props.onWorkorderViewChange(false);
  }, [isWorkorders, props.onWorkorderViewChange]);

  const [tablePage, setTablePage] = React.useState(0);

  React.useEffect(() => {
    setTablePage(0);
  }, [filteredWorkorderItems]);

  return (
    <React.Fragment>
      <style>{SKELETON_SHIMMER_STYLE}</style>
      <div style={styles.card}>
        <div style={styles.header}>
          <span style={styles.headerTitle}>
            <WidgetHeaderIcon />
            <span>{props.title || DEFAULT_TITLE}</span>
          </span>
          {viewMode !== "month" && (
            <span style={styles.headerActions}>
              <button
                type="button"
                onClick={handleBackToMonth}
                style={styles.iconButton}
                aria-label="Back"
                title="Back"
              >
                <BackArrowIcon />
              </button>
              <button
                type="button"
                onClick={handleHomeClick}
                style={styles.iconButton}
                aria-label="Home"
                title="Home"
              >
                <HomeIcon />
              </button>
            </span>
          )}
        </div>

        {viewMode === "month" && (
          <div style={styles.rangeRow}>
            <label style={styles.rangeLabel}>
              From
              <input
                type="month"
                value={fromMonth}
                onChange={(event) => setFromMonth(event.target.value)}
                style={styles.rangeInput}
              />
            </label>
            <label style={styles.rangeLabel}>
              To
              <input
                type="month"
                value={toMonth}
                onChange={(event) => setToMonth(event.target.value)}
                style={styles.rangeInput}
              />
            </label>
          </div>
        )}

        {viewMode === "workorders" ? (
          <div style={styles.workorderList}>
            {statusSummary?.length ? (
              <div style={styles.statusSummary}>
                <div style={styles.statusTitle}>WO Status</div>
                <div style={styles.statusList}>
                  {statusSummary.map(([status, count]) => {
                    const statusColors = getStatusColors(status);

                    return (
                      <div
                        key={status}
                        onClick={() => setTableStatusFilter((prev) => (prev === status ? null : status))}
                        style={{
                          ...styles.statusItem,
                          background: statusColors.background,
                          color: statusColors.color,
                          cursor: "pointer",
                          opacity: tableStatusFilter && tableStatusFilter !== status ? 0.5 : 1,
                          border: tableStatusFilter === status ? `2px solid ${statusColors.color}` : "2px solid transparent"
                        }}
                      >
                        <span style={styles.statusLabel}>{status}</span>
                        <span
                          style={{
                            ...styles.statusValue,
                            color: statusColors.color,
                            background: statusColors.background,
                            border: `1px solid ${statusColors.color}30`
                          }}
                        >
                          {count}
                          <span style={{ fontSize: "10px", opacity: 0.8, marginLeft: "2px" }}>
                            {totalStatusCount > 0 ? Math.round((count / totalStatusCount) * 100) : 0}%
                          </span>
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : null}

            {state.loading && (
              <SkeletonBars />
            )}

            {!state.loading && state.error && (
              <div style={styles.message}>{state.error}</div>
            )}

            {!state.loading && !state.error && filteredWorkorderItems.length === 0 && (
              <div style={styles.message}>No data available</div>
            )}

            {!state.loading && !state.error && filteredWorkorderItems.length > 0 && (() => {
              const PAGE_SIZE = 10;
              const totalPages = Math.ceil(filteredWorkorderItems.length / PAGE_SIZE);
              const pageItems = filteredWorkorderItems.slice(tablePage * PAGE_SIZE, (tablePage + 1) * PAGE_SIZE);
              const start = tablePage * PAGE_SIZE + 1;
              const end = Math.min((tablePage + 1) * PAGE_SIZE, filteredWorkorderItems.length);
              return (
                <>
                  <div style={styles.workorderTableWrap}>
                    <table style={styles.workorderTable}>
                      <thead>
                        <tr>
                          {workorderColumns.map((column) => (
                            <th key={column} style={styles.workorderTh}>
                              {formatHeaderLabel(column)}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {pageItems.map((item, index) => (
                          <tr
                            key={`${item.wonum || "wo"}-${tablePage}-${index}`}
                            style={index % 2 === 0 ? styles.workorderRowEven : styles.workorderRowOdd}
                          >
                            {workorderColumns.map((column) => (
                              <td key={`${column}-${index}`} style={styles.workorderTd}>
                                {formatCellValue(item?.[column])}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  {filteredWorkorderItems.length > PAGE_SIZE && (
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
                        {start}–{end} of {filteredWorkorderItems.length}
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
        ) : (
          <div style={styles.chartArea}>
            {state.loading && (
              <SkeletonBars />
            )}

            {!state.loading && state.error && (
              <div style={styles.message}>{state.error}</div>
            )}

            {!state.loading && !state.error && chartData && (
              <Bar data={chartData} options={options} />
            )}

            {!state.loading && !state.error && !chartData && (
              <div style={styles.message}>No data available</div>
            )}
          </div>
        )}
        {statusSummary?.length && viewMode !== "workorders" ? (
          <div style={styles.statusSummary}>
            <div style={styles.statusTitle}>WO Status</div>
            <div style={styles.statusList}>
              {statusSummary.map(([status, count]) => {
                const statusColors = getStatusColors(status);

                return (
                  <div
                    key={status}
                    style={{
                      ...styles.statusItem,
                      background: statusColors.background,
                      color: statusColors.color
                    }}
                  >
                    <span style={styles.statusLabel}>{status}</span>
                    <span
                      style={{
                        ...styles.statusValue,
                        color: statusColors.color,
                        background: statusColors.background,
                        border: `1px solid ${statusColors.color}30`
                      }}
                    >
                      {count}
                      <span style={{ fontSize: "10px", opacity: 0.8, marginLeft: "2px" }}>
                        {totalStatusCount > 0 ? Math.round((count / totalStatusCount) * 100) : 0}%
                      </span>
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        ) : null}
      </div>
    </React.Fragment>
  );
});

const styles = {
  card: {
    margin: "12px auto",
    background: "linear-gradient(180deg, #FFFFFF 0%, #F8FBFF 100%)",
    borderRadius: "16px",
    boxShadow: "0 16px 34px rgba(9, 30, 66, 0.16)",
    border: "1px solid rgba(15, 98, 254, 0.12)",
    padding: "14px 16px 16px",
    width: "100%",
    maxWidth: "none",
    borderLeft: "4px solid #0F62FE",
    minHeight: "380px",
    height: "100%",
    display: "flex",
    flexDirection: "column",
    overflow: "hidden"
  },
  header: {
    background: "linear-gradient(90deg, #0B4FD9 0%, #0F62FE 48%, #4EA8FF 100%)",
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
    boxShadow: "0 8px 18px rgba(15, 98, 254, 0.28)"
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
  message: {
    height: "100%",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    color: "#6B7280",
    fontSize: "13px"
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
    animation: "mafWoGraphSkeletonShimmer 1.25s ease-in-out infinite"
  },
  workorderList: {
    paddingTop: "6px",
    display: "flex",
    flexDirection: "column",
    gap: "12px"
  },
  rangeRow: {
    display: "flex",
    flexWrap: "wrap",
    gap: "12px",
    justifyContent: "center",
    marginBottom: "12px",
    padding: "8px 10px",
    borderRadius: "12px",
    background: "rgba(239, 246, 255, 0.72)",
    border: "1px solid rgba(191, 219, 254, 0.72)"
  },
  rangeLabel: {
    display: "flex",
    alignItems: "center",
    gap: "6px",
    fontSize: "12px",
    color: "#1F2937",
    fontWeight: 600
  },
  rangeInput: {
    border: "1px solid #BFDBFE",
    borderRadius: "8px",
    padding: "4px 8px",
    fontSize: "12px",
    background: "#FFFFFF",
    color: "#1F2937"
  },
  chartArea: {
    height: "268px",
    padding: "8px 8px 2px",
    borderRadius: "12px",
    background: "linear-gradient(180deg, rgba(248,250,252,0.9) 0%, rgba(255,255,255,0.96) 100%)",
    border: "1px solid #E5E7EB",
    boxSizing: "border-box"
  },
  workorderFull: {
    width: "100%",
    maxWidth: "none",
    minHeight: "calc(100vh - 120px)",
    margin: "12px 0"
  },
  workorderTableWrap: {
    overflowX: "auto",
    overflowY: "auto",
    height: "420px",
    border: "1px solid #DCE6F5",
    borderRadius: "12px",
    background: "#FFFFFF",
    boxShadow: "0 10px 22px rgba(15, 23, 42, 0.08)"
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
    border: "1px solid #BFDBFE",
    background: "#EFF6FF",
    color: "#1D4ED8",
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
  },
  workorderTable: {
    width: "100%",
    borderCollapse: "collapse",
    fontSize: "12px"
  },
  workorderTh: {
    textAlign: "left",
    padding: "9px 11px",
    background: "linear-gradient(180deg, #EFF6FF 0%, #EAF1FF 100%)",
    color: "#1F2937",
    borderBottom: "1px solid #E5E7EB",
    position: "sticky",
    top: 0,
    zIndex: 1
  },
  workorderTd: {
    padding: "9px 11px",
    borderBottom: "1px solid #E5E7EB",
    color: "#374151",
    verticalAlign: "top",
    whiteSpace: "nowrap"
  },
  workorderRowEven: {
    background: "#FFFFFF"
  },
  workorderRowOdd: {
    background: "#F9FAFB"
  },
  statusSummary: {
    marginTop: "10px",
    padding: "11px 12px",
    borderRadius: "12px",
    border: "1px solid #E2E8F0",
    background: "linear-gradient(180deg, #FFFFFF 0%, #F8FAFC 100%)",
    minHeight: "72px",
    boxShadow: "inset 0 1px 0 rgba(255,255,255,0.9)"
  },
  statusTitle: {
    fontSize: "12px",
    fontWeight: 700,
    color: "#1F2937",
    marginBottom: "8px",
    textTransform: "uppercase",
    letterSpacing: "0.3px"
  },
  statusList: {
    display: "flex",
    flexWrap: "wrap",
    gap: "8px"
  },
  statusItem: {
    display: "inline-flex",
    alignItems: "center",
    gap: "6px",
    padding: "6px 10px",
    background: "#F3F4F6",
    borderRadius: "999px",
    fontSize: "12px",
    color: "#374151",
    border: "1px solid rgba(15, 23, 42, 0.06)",
    boxShadow: "0 2px 6px rgba(15, 23, 42, 0.05)"
  },
  statusLabel: {
    fontWeight: 600
  },
  statusValue: {
    padding: "2px 8px",
    borderRadius: "999px",
    fontWeight: 700,
    fontSize: "11px",
    display: "inline-flex",
    alignItems: "center",
    gap: "4px"
  }
};

export default BaseComponent(EplOPENVSCLOSEWOBYSUPERVISOR);
