import React from "react";
import { BaseComponent } from "@maximo/react-components";
import { appContext } from "@maximo/maximo-js-api";
import RelatedWorkorderOpenCloseGraph from "./RelatedWorkorderOpenCloseGraph";
import EplOPENVSCLOSEWOBYSUPERVISOR from "./EplOPENVSCLOSEWOBYSUPERVISOR";
import EplOpenWoSummaryGraph from "./EplOpenWoSummaryGraph";
import EplCloseWoSummaryGraph from "./EplCloseWoSummaryGraph";
import EplPrSummary from "./EplPrSummary";
import EplAssetRunSummary from "./EplAssetRunSummary";
import EplPosummary from "./EplPosummary";
import bridgePowerLogo from "../assets/bridge-power-logo.svg";


const DEFAULT_TITLE = "Dashboard";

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

const BackIcon = () => (
  <svg
    aria-hidden="true"
    focusable="false"
    viewBox="0 0 512 512"
    style={styles.homeIcon}
  >
    <path
      fill="currentColor"
      d="M185.2,128.6V19.7L0,204.9l185.2,185.2V281.1c152.5,0,250.5,0,326.8,217.9C512,390.1,522.9,128.6,185.2,128.6z"
    />
  </svg>
);

const ChevronIcon = ({ collapsed }) => (
  <svg
    aria-hidden="true"
    focusable="false"
    viewBox="0 0 24 24"
    style={{
      ...styles.chevronIcon,
      transform: collapsed ? "rotate(180deg)" : "rotate(0deg)"
    }}
  >
    <path
      fill="currentColor"
      d="M7.4 14.6 12 10l4.6 4.6L18 13.2l-6-6-6 6 1.4 1.4z"
    />
  </svg>
);

const SectionIcon = ({ type }) => {
  const path =
    type === "operation"
      ? "M12 3 4 7v10l8 4 8-4V7l-8-4Zm0 2.2L17.2 8 12 10.8 6.8 8 12 5.2ZM6 9.7l5 2.6v5.8l-5-2.5V9.7Zm7 8.4v-5.8l5-2.6v5.9l-5 2.5Z"
      : type === "procurement"
        ? "M7 18c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2Zm10 0c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2ZM6.2 6l.8 4h8.9c.8 0 1.5-.5 1.8-1.2L20 4H6.1L5.7 2H2v2h2.1l2.1 10.3c.2 1 1 1.7 2 1.7H19v-2H8.2l-.4-2H16c1.5 0 2.8-.9 3.4-2.3L22 4.2A1.5 1.5 0 0 0 20.6 2H5.3L4.9 0H2v2h1.3l.8 4H6.2Z"
        : "M22 19.6 19.6 22l-6.8-6.8 2.4-2.4 6.8 6.8ZM11 7.5l2.2-2.2 2.1 2.1 1.4-1.4-2.1-2.1L16.8 1 15.4 0 6.8 8.6 5.4 7.2 4 8.6l5.4 5.4 1.4-1.4-1.4-1.4 1.6-1.6 2.1 2.1 1.4-1.4L12.4 8.2 11 7.5ZM3 18.5l4.6-4.6 2.5 2.5L5.5 21H3v-2.5Z";

  return (
    <svg
      aria-hidden="true"
      focusable="false"
      viewBox="0 0 24 24"
      style={styles.sectionTitleIcon}
    >
      <path fill="currentColor" d={path} />
    </svg>
  );
};

const EmptyWidgetIcon = () => (
  <svg
    aria-hidden="true"
    focusable="false"
    viewBox="0 0 24 24"
    style={styles.placeholderIcon}
  >
    <path
      fill="currentColor"
      d="M4 4h7v7H4V4Zm2 2v3h3V6H6Zm7-2h7v7h-7V4Zm2 2v3h3V6h-3ZM4 13h7v7H4v-7Zm2 2v3h3v-3H6Zm10-2h2v3h3v2h-3v3h-2v-3h-3v-2h3v-3Z"
    />
  </svg>
);

const ScrollDownIcon = () => (
  <svg
    aria-hidden="true"
    focusable="false"
    viewBox="0 0 24 24"
    style={styles.scrollIcon}
  >
    <path fill="currentColor" d="M11 4h2v12.2l5.3-5.3 1.4 1.4L12 20l-7.7-7.7 1.4-1.4 5.3 5.3V4Z" />
  </svg>
);

const DashboardSummary = (props) => {
  const [isMobProcOnly, setIsMobProcOnly] = React.useState(false);
  const [isLoadingUser, setIsLoadingUser] = React.useState(true);
  const [fullWidthPanels, setFullWidthPanels] = React.useState([]);
  const [collapsedSections, setCollapsedSections] = React.useState({
    maintenance: false,
    operation: false,
    procurement: false
  });
  const openCloseRef = React.useRef(null);
  const openVsCloseSupervisorRef = React.useRef(null);
  const openSummaryRef = React.useRef(null);
  const closeSummaryRef = React.useRef(null);
  const prSummaryRef = React.useRef(null);
  const poSummaryRef = React.useRef(null);
  const assetRunSummaryRef = React.useRef(null);

  /* Save scroll position before collapsing full-width panel so the
     re-appearing siblings don't push the viewport to the top. */
  const savedScrollY = React.useRef(0);

  const handlePanelTableViewChange = React.useCallback((panelKey, isOpen) => {
    if (!isOpen) {
      /* Capture scroll BEFORE React re-renders the grid */
      savedScrollY.current = window.scrollY;
    }
    setFullWidthPanels((currentPanels) => {
      if (isOpen) {
        if (!currentPanels.includes(panelKey)) return [...currentPanels, panelKey];
        return currentPanels;
      } else {
        if (currentPanels.includes(panelKey)) {
          return currentPanels.filter(p => p !== panelKey);
        }
        return currentPanels;
      }
    });
  }, []);

  React.useEffect(() => {
    let isActive = true;
    const fetchUserGroup = async () => {
      try {
        const personId = appContext.currentApp?.client?.userInfo?.personid;
        if (!personId) {
          if (isActive) setIsLoadingUser(false);
          return;
        }

        const href = appContext.currentApp?.client?.systemInfo?.href || "";
        const serverUrl = href
          ? href.split("/oslc/systeminfo")[0].replace("-all", "").replace(/-bundle\d+/g, "")
          : "/maximo";

        const url = `${serverUrl}/oslc/os/mxapiperuser?oslc.where=personid="${personId}"&oslc.select=*&lean=1`;
        
        const response = await fetch(url, {
          credentials: "include",
          headers: { Accept: "application/json" }
        });

        if (!response.ok) throw new Error("Failed to fetch user groups");
        
        const data = await response.json();
        let isProcurement = false;
        
        if (data && data.member && data.member.length > 0) {
          const person = data.member[0];
          if (person.maxuser && person.maxuser.length > 0) {
            const maxuser = person.maxuser[0];
            if (maxuser.groupuser && maxuser.groupuser.length > 0) {
              isProcurement = maxuser.groupuser.some(g => g.groupname === "MOB-PROC");
            }
          }
        }
        
        if (isActive) {
          setIsMobProcOnly(isProcurement);
          setIsLoadingUser(false);
        }
      } catch (err) {
        console.error("Error fetching user group", err);
        if (isActive) setIsLoadingUser(false);
      }
    };

    fetchUserGroup();
    return () => { isActive = false; };
  }, []);

  /* After the siblings reappear and layout settles, restore scroll */
  React.useEffect(() => {
    // Only restore scroll when a panel closes
    if (!savedScrollY.current) return;
    const saved = savedScrollY.current;
    savedScrollY.current = 0;
    requestAnimationFrame(() => {
      window.scrollTo({ top: saved, behavior: "instant" });
    });
  }, [fullWidthPanels]);

  const handleOpenCloseTableViewChange = React.useCallback((isOpen) => {
    handlePanelTableViewChange("openClose", isOpen);
  }, [handlePanelTableViewChange]);

  const handleOpenVsCloseSupervisorTableViewChange = React.useCallback((isOpen) => {
    handlePanelTableViewChange("openVsCloseSupervisor", isOpen);
  }, [handlePanelTableViewChange]);

  const handleCloseSummaryTableViewChange = React.useCallback((isOpen) => {
    handlePanelTableViewChange("closeSummary", isOpen);
  }, [handlePanelTableViewChange]);

  const handleOpenSummaryTableViewChange = React.useCallback((isOpen) => {
    handlePanelTableViewChange("openSummary", isOpen);
  }, [handlePanelTableViewChange]);

  const handlePrSummaryTableViewChange = React.useCallback((isOpen) => {
    handlePanelTableViewChange("prSummary", isOpen);
  }, [handlePanelTableViewChange]);

  const handlePoSummaryTableViewChange = React.useCallback((isOpen) => {
    handlePanelTableViewChange("poSummary", isOpen);
  }, [handlePanelTableViewChange]);

  const handleAssetRunSummaryTableViewChange = React.useCallback((isOpen) => {
    handlePanelTableViewChange("assetRunSummary", isOpen);
  }, [handlePanelTableViewChange]);

  const handleDashboardHomeClick = React.useCallback(() => {
    openCloseRef.current?.resetToInitial?.();
    openVsCloseSupervisorRef.current?.resetToInitial?.();
    openSummaryRef.current?.resetToInitial?.();
    closeSummaryRef.current?.resetToInitial?.();
    prSummaryRef.current?.resetToInitial?.();
    poSummaryRef.current?.resetToInitial?.();
    assetRunSummaryRef.current?.resetToInitial?.();
    window.dispatchEvent(new CustomEvent("dashboardReset"));
  }, []);

  const maintenancePanels  = ["openClose", "openVsCloseSupervisor", "openSummary", "closeSummary"];
  const operationPanels    = ["assetRunSummary"];
  const procurementPanels  = ["prSummary", "poSummary"];

  const isMaintenanceFull  = maintenancePanels.some(p => fullWidthPanels.includes(p));
  const isOperationFull    = operationPanels.some(p => fullWidthPanels.includes(p));
  const isProcurementFull  = procurementPanels.some(p => fullWidthPanels.includes(p));

  const handleBackToManageClick = React.useCallback(() => {
    const href = appContext.currentApp?.client?.systemInfo?.href || "";
    const baseUrl = href
      ? href
          .split("/oslc/systeminfo")[0]
          .replace("-all", "")
          .replace(/-bundle\d+/g, "")
      : "/maximo";

    window.location.href = `${baseUrl}/oslc/graphite/manage-shell/index.html?event=loadapp&value=startcntr`;
  }, []);

  const toggleSection = React.useCallback((sectionKey) => {
    setCollapsedSections((prev) => ({
      ...prev,
      [sectionKey]: !prev[sectionKey]
    }));
  }, []);

  const handleScrollDown = React.useCallback(() => {
    window.scrollBy({ top: window.innerHeight * 0.75, behavior: "smooth" });
  }, []);

  return (
    <section style={styles.wrapper}>
      <div style={styles.navbar}>
        <span style={{ ...styles.navActions, ...styles.navActionsLeft }}>
          <button
            type="button"
            onClick={handleBackToManageClick}
            style={styles.navButton}
            aria-label="Back to Manage"
            title="Back to Manage"
          >
            <BackIcon />
          </button>
        </span>
        <span style={styles.navTitle}>
          <span style={styles.navLogoBadge}>
            <img
              src={bridgePowerLogo}
              alt="Bridge Power"
              style={styles.navLogo}
            />
          </span>
          <span>{props.title || DEFAULT_TITLE}</span>
        </span>
        <span style={{ ...styles.navActions, ...styles.navActionsRight }}>
          <button
            type="button"
            onClick={handleDashboardHomeClick}
            style={styles.navButton}
            aria-label="Reset dashboard"
            title="Reset dashboard"
          >
            <HomeIcon />
          </button>
        </span>
      </div>
      {isLoadingUser ? (
        <div style={styles.placeholderPanel}>Loading Dashboard...</div>
      ) : (
        <>
          {!isMobProcOnly && (
            <div style={styles.sectionCard}>
              <div style={styles.sectionHeader}>
                <div style={styles.sectionTitle}>
                  <SectionIcon type="maintenance" />
            <span>Maintenance</span>
            <span style={styles.widgetBadge}>4 widgets</span>
          </div>
          <button
            type="button"
            onClick={() => toggleSection("maintenance")}
            style={styles.collapseButton}
            aria-label="Toggle Maintenance"
            title="Toggle Maintenance"
          >
            <ChevronIcon collapsed={collapsedSections.maintenance} />
          </button>
        </div>
        {!collapsedSections.maintenance && (
          <div style={styles.grid}>
            <div
              style={
                isMaintenanceFull
                  ? fullWidthPanels.includes("openClose")
                    ? { ...styles.gridItem, ...styles.gridItemFull }
                    : { ...styles.gridItem, ...styles.gridItemHidden }
                  : styles.gridItem
              }
            >
              <RelatedWorkorderOpenCloseGraph
                ref={openCloseRef}
                onWorkorderViewChange={handleOpenCloseTableViewChange}
              />
            </div>
            <div
              style={
                isMaintenanceFull
                  ? fullWidthPanels.includes("openVsCloseSupervisor")
                    ? { ...styles.gridItem, ...styles.gridItemFull }
                    : { ...styles.gridItem, ...styles.gridItemHidden }
                  : styles.gridItem
              }
            >
              <EplOPENVSCLOSEWOBYSUPERVISOR
                ref={openVsCloseSupervisorRef}
                onWorkorderViewChange={handleOpenVsCloseSupervisorTableViewChange}
              />
            </div>
            <div
              style={
                isMaintenanceFull
                  ? fullWidthPanels.includes("openSummary")
                    ? { ...styles.gridItem, ...styles.gridItemFull }
                    : { ...styles.gridItem, ...styles.gridItemHidden }
                  : styles.gridItem
              }
            >
              <EplOpenWoSummaryGraph
                ref={openSummaryRef}
                onWorkorderViewChange={handleOpenSummaryTableViewChange}
              />
            </div>
            <div
              style={
                isMaintenanceFull
                  ? fullWidthPanels.includes("closeSummary")
                    ? { ...styles.gridItem, ...styles.gridItemFull }
                    : { ...styles.gridItem, ...styles.gridItemHidden }
                  : styles.gridItem
              }
            >
              <EplCloseWoSummaryGraph
                ref={closeSummaryRef}
                onWorkorderViewChange={handleCloseSummaryTableViewChange}
              />
            </div>
          </div>
        )}
      </div>
      )}
      {!isMobProcOnly && (
      <div style={styles.sectionCard}>
        <div style={styles.sectionHeader}>
          <div style={styles.sectionTitle}>
            <SectionIcon type="operation" />
            <span>Operation</span>
            <span style={styles.widgetBadge}>1 widget</span>
          </div>
          <button
            type="button"
            onClick={() => toggleSection("operation")}
            style={styles.collapseButton}
            aria-label="Toggle Operation"
            title="Toggle Operation"
          >
            <ChevronIcon collapsed={collapsedSections.operation} />
          </button>
        </div>
        {!collapsedSections.operation && (
          <div style={styles.grid}>
            <div
              style={
                isOperationFull
                  ? fullWidthPanels.includes("assetRunSummary")
                    ? { ...styles.gridItem, ...styles.gridItemFull }
                    : { ...styles.gridItem, ...styles.gridItemHidden }
                  : styles.gridItem
              }
            >
              <EplAssetRunSummary
                ref={assetRunSummaryRef}
                onWorkorderViewChange={handleAssetRunSummaryTableViewChange}
              />
            </div>
          </div>
        )}
      </div>
      )}
      <div style={styles.sectionCard}>
        <div style={styles.sectionHeader}>
          <div style={styles.sectionTitle}>
            <SectionIcon type="procurement" />
            <span>Procurement</span>
            <span style={styles.widgetBadge}>2 widgets</span>
          </div>
          <button
            type="button"
            onClick={() => toggleSection("procurement")}
            style={styles.collapseButton}
            aria-label="Toggle Procurement"
            title="Toggle Procurement"
          >
            <ChevronIcon collapsed={collapsedSections.procurement} />
          </button>
        </div>
        {!collapsedSections.procurement && (
          <div style={styles.grid}>
            <div
              style={
                isProcurementFull
                  ? fullWidthPanels.includes("prSummary")
                    ? { ...styles.gridItem, ...styles.gridItemFull }
                    : { ...styles.gridItem, ...styles.gridItemHidden }
                  : styles.gridItem
              }
            >
              <EplPrSummary
                ref={prSummaryRef}
                onWorkorderViewChange={handlePrSummaryTableViewChange}
              />
            </div>
            <div
              style={
                isProcurementFull
                  ? fullWidthPanels.includes("poSummary")
                    ? { ...styles.gridItem, ...styles.gridItemFull }
                    : { ...styles.gridItem, ...styles.gridItemHidden }
                  : styles.gridItem
              }
            >
              <EplPosummary
                ref={poSummaryRef}
                onWorkorderViewChange={handlePoSummaryTableViewChange}
              />
            </div>
          </div>
        )}
      </div>
      </>
      )}
      <button
        type="button"
        onClick={handleScrollDown}
        style={styles.floatingScrollButton}
        aria-label="Scroll down"
        title="Scroll down"
      >
        <ScrollDownIcon />
      </button>
    </section>
  );
};

const styles = {
  wrapper: {
    width: "100%",
    minHeight: "100vh",
    padding: "14px 22px 34px",
    background: "linear-gradient(180deg, #0F62FE 0%, #0D5AA7 48%, #092F54 100%)",
    borderRadius: "0 0 18px 18px",
    boxSizing: "border-box",
    position: "relative"
  },
  navbar: {
    fontSize: "18px",
    fontWeight: 700,
    color: "#FFFFFF",
    marginBottom: "14px",
    background: "linear-gradient(180deg, rgba(255,255,255,0.2) 0%, rgba(4,20,37,0.34) 100%)",
    padding: "0 20px",
    height: "64px",
    borderRadius: "999px",
    display: "grid",
    gridTemplateColumns: "auto 1fr auto",
    alignItems: "center",
    gap: "14px",
    border: "1px solid rgba(255,255,255,0.28)",
    boxShadow: "0 14px 34px rgba(2, 12, 27, 0.24)",
    width: "100%",
    boxSizing: "border-box",
    position: "relative"
  },
  navTitle: {
    whiteSpace: "nowrap",
    overflow: "hidden",
    textOverflow: "ellipsis",
    position: "absolute",
    left: "50%",
    transform: "translateX(-50%)",
    display: "inline-flex",
    alignItems: "center",
    gap: "10px",
    fontSize: "19px",
    letterSpacing: "0.2px",
    pointerEvents: "none"
  },
  navActions: {
    display: "inline-flex",
    alignItems: "center",
    gap: "12px"
  },
  navLogo: {
    height: "36px",
    width: "auto",
    display: "block"
  },
  navLogoBadge: {
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    padding: "0",
    gap: "8px",
    border: "none",
    boxShadow: "none",
    marginLeft: 0,
    marginRight: 0
  },
  navActionsLeft: {
    justifySelf: "start"
  },
  navActionsRight: {
    justifySelf: "end"
  },
  navButton: {
    background: "linear-gradient(180deg, rgba(255,255,255,0.24) 0%, rgba(255,255,255,0.1) 100%)",
    border: "1px solid rgba(255,255,255,0.28)",
    color: "#FFFFFF",
    borderRadius: "999px",
    width: "36px",
    height: "36px",
    padding: 0,
    cursor: "pointer",
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    boxShadow: "inset 0 1px 0 rgba(255,255,255,0.18), 0 8px 18px rgba(0,0,0,0.16)",
    transition: "background 0.2s ease, transform 0.2s ease"
  },
  homeIcon: {
    width: "16px",
    height: "16px",
    display: "block"
  },
  sectionCard: {
    background: "linear-gradient(180deg, rgba(255,255,255,0.18) 0%, rgba(255,255,255,0.09) 100%)",
    borderRadius: "18px",
    padding: "16px",
    border: "1px solid rgba(255,255,255,0.22)",
    boxShadow: "0 18px 42px rgba(3, 20, 38, 0.22)",
    marginBottom: "16px"
  },
  sectionHeader: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    margin: "0 4px 14px",
    paddingBottom: "10px",
    borderBottom: "1px solid rgba(255,255,255,0.16)"
  },
  sectionTitle: {
    color: "#FFFFFF",
    fontSize: "16px",
    fontWeight: 700,
    letterSpacing: "0.4px",
    textShadow: "0 1px 10px rgba(0,0,0,0.16)",
    display: "inline-flex",
    alignItems: "center",
    gap: "8px"
  },
  sectionTitleIcon: {
    width: "15px",
    height: "15px",
    display: "block",
    color: "#DCEBFF"
  },
  widgetBadge: {
    padding: "2px 8px",
    borderRadius: "999px",
    background: "rgba(255,255,255,0.2)",
    color: "#EAF4FF",
    fontSize: "11px",
    fontWeight: 700,
    letterSpacing: 0,
    textShadow: "none"
  },
  collapseButton: {
    width: "30px",
    height: "30px",
    borderRadius: "10px",
    border: "1px solid rgba(255,255,255,0.34)",
    background: "linear-gradient(180deg, rgba(255,255,255,0.22) 0%, rgba(255,255,255,0.1) 100%)",
    color: "#FFFFFF",
    fontSize: "18px",
    lineHeight: 1,
    cursor: "pointer",
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    boxShadow: "inset 0 1px 0 rgba(255,255,255,0.18), 0 8px 16px rgba(0,0,0,0.14)"
  },
  chevronIcon: {
    width: "16px",
    height: "16px",
    display: "block",
    transition: "transform 0.2s ease",
    transformOrigin: "center"
  },
  placeholderPanel: {
    padding: "20px",
    background: "rgba(255,255,255,0.09)",
    borderRadius: "12px",
    border: "1px solid rgba(255,255,255,0.14)",
    color: "rgba(255,255,255,0.62)",
    textAlign: "center",
    fontSize: "14px",
    fontWeight: 700,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    gap: "10px",
    minHeight: "56px"
  },
  placeholderIcon: {
    width: "18px",
    height: "18px",
    display: "block",
    opacity: 0.72
  },
  grid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(360px, 1fr))",
    gap: "18px",
    alignItems: "stretch",
    gridAutoRows: "1fr"
  },
  gridItem: {
    minWidth: 0
  },
  gridItemFull: {
    gridColumn: "1 / -1"
  },
  gridItemHidden: {
    display: "none"
  },
  floatingScrollButton: {
    position: "fixed",
    left: "50%",
    bottom: "18px",
    transform: "translateX(-50%)",
    width: "38px",
    height: "38px",
    borderRadius: "999px",
    border: "1px solid rgba(255,255,255,0.22)",
    background: "rgba(17, 24, 39, 0.62)",
    color: "#FFFFFF",
    boxShadow: "0 12px 26px rgba(0,0,0,0.28)",
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    cursor: "pointer",
    zIndex: 10
  },
  scrollIcon: {
    width: "18px",
    height: "18px",
    display: "block"
  }
};

export default BaseComponent(DashboardSummary);
