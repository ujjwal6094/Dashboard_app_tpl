import React from "react";
import { BaseComponent } from "@maximo/react-components";
import { appContext } from "@maximo/maximo-js-api";

/* ─── Animations & Styles ─────────────────────────────────────────── */
const STYLE = `
  @keyframes eplArsPulse {
    0%, 100% { opacity: 1; transform: scale(1); }
    50%       { opacity: 0.5; transform: scale(0.82); }
  }
  @keyframes eplArsShimmer {
    0%   { background-position: 120% 0; }
    100% { background-position: -120% 0; }
  }
  @keyframes eplArsFadeUp {
    from { opacity: 0; transform: translateY(8px); }
    to   { opacity: 1; transform: translateY(0); }
  }
  .epl-ars-card:hover {
    transform: translateY(-3px) scale(1.016) !important;
    box-shadow: 0 22px 44px rgba(0,0,0,0.24) !important;
  }
`;

/* ─── Theme tokens (card gradients stay vivid) ───────────────────── */
const THEME = {
  RUNNING: {
    card: "linear-gradient(135deg,#166534 0%,#16a34a 55%,#22c55e 100%)",
    glow: "0 12px 32px rgba(22,163,74,0.38)",
    border: "rgba(134,239,172,0.35)",
    dot: "#86EFAC",
    progressBg: "rgba(255,255,255,0.3)",
    progressFg: "rgba(255,255,255,0.9)",
    chipBg: "#ECFDF5",
    chipText: "#166534",
    chipBorder: "#A7F3D0",
    accent: "#16a34a",
    accentLight: "#ECFDF5"
  },
  SHUTDOWN: {
    card: "linear-gradient(135deg,#7f1d1d 0%,#b91c1c 55%,#ef4444 100%)",
    glow: "0 12px 32px rgba(185,28,28,0.38)",
    border: "rgba(252,165,165,0.35)",
    dot: "#FCA5A5",
    progressBg: "rgba(255,255,255,0.22)",
    progressFg: "rgba(255,255,255,0.82)",
    chipBg: "#FEF2F2",
    chipText: "#991B1B",
    chipBorder: "#FECACA",
    accent: "#b91c1c",
    accentLight: "#FEF2F2"
  },
  UNKNOWN: {
    card: "linear-gradient(135deg,#374151 0%,#4B5563 55%,#6B7280 100%)",
    glow: "0 12px 32px rgba(75,85,99,0.38)",
    border: "rgba(209,213,219,0.35)",
    dot: "#D1D5DB",
    progressBg: "rgba(255,255,255,0.2)",
    progressFg: "rgba(255,255,255,0.7)",
    chipBg: "#F3F4F6",
    chipText: "#374151",
    chipBorder: "#E5E7EB",
    accent: "#4B5563",
    accentLight: "#F3F4F6"
  }
};

const getTheme = (obs) => {
  const upper = (obs || "").toUpperCase();
  if (upper === "RUNNING") return THEME.RUNNING;
  if (upper === "SHUTDOWN") return THEME.SHUTDOWN;
  return THEME.UNKNOWN;
};

/* ─── Data helpers ───────────────────────────────────────────────── */
const uptimePct = (ms) => {
  if (!Array.isArray(ms) || !ms.length) return 0;
  const statusRecords = ms.filter((m) => {
    const upper = (m.observation || "").toUpperCase();
    return upper === "RUNNING" || upper === "SHUTDOWN" || upper === "DRYRUN" || upper === "STANDBY" || upper === "WETRUN";
  });
  const total = statusRecords.length > 0 ? statusRecords.length : ms.length;
  const running = ms.filter((m) => (m.observation || "").toUpperCase() === "RUNNING").length;
  return Math.round((running / total) * 100);
};

/* ─── Icons ──────────────────────────────────────────────────────── */
const IconBack = () => <svg aria-hidden viewBox="0 0 24 24" style={{ width: 14, height: 14, display: "block" }}><path fill="currentColor" d="M20 11H7.83l5.59-5.59L12 4l-8 8 8 8 1.42-1.41L7.83 13H20v-2z" /></svg>;
const IconHome = () => <svg aria-hidden viewBox="0 0 24 24" style={{ width: 14, height: 14, display: "block" }}><path fill="currentColor" d="M3 10.8 12 3l9 7.8v9.7a.5.5 0 0 1-.5.5H15v-6h-6v6H3.5a.5.5 0 0 1-.5-.5v-9.7z" /></svg>;
const IconWidget = () => <svg aria-hidden viewBox="0 0 24 24" style={{ width: 15, height: 15, display: "block", flexShrink: 0 }}><path fill="currentColor" d="M2 13h8V3H2v10Zm0 8h8v-6H2v6Zm10 0h8V11h-8v10Zm0-18v6h8V3h-8Z" /></svg>;
const IconAsset = () => <svg aria-hidden viewBox="0 0 24 24" style={{ width: 26, height: 26, display: "block" }}><path fill="currentColor" d="M15 9H9V7h6v2Zm0 4H9v-2h6v2Zm-4 4H9v-2h2v2ZM5 3v18l7-3 7 3V3H5Zm12 15-5-2.18L7 18V5h10v13Z" /></svg>;
const IconMeter = () => <svg aria-hidden viewBox="0 0 24 24" style={{ width: 18, height: 18, display: "block" }}><path fill="currentColor" d="M12 2a10 10 0 1 0 10 10A10 10 0 0 0 12 2Zm0 18a8 8 0 1 1 8-8 8 8 0 0 1-8 8Zm.5-13h-1v5l4.25 2.5.5-.82-3.75-2.22Z" /></svg>;

/* ─── Skeleton ───────────────────────────────────────────────────── */
const SkeletonGrid = () => (
  <div style={S.grid}>
    {[0, .1, .18, .26, .34, .42].map((d, i) => (
      <div key={i} style={{ ...S.skeletonCard, animationDelay: `${d}s` }} />
    ))}
  </div>
);

/* ═══════════════════════════════════════════════════════════════════ */
const TARGET_ASSETS = [
  "11HBK85AH001",
  "12HBK85AH001",
  "13HBK85AH001",
  "14HBK85AH001",
  "15HBK85AH001",
  "10MAA63MT001"
];

const EplAssetRunSummary = React.forwardRef((props, ref) => {
  const [selectedIdx, setSelectedIdx] = React.useState(null);
  const [filterMode, setFilterMode] = React.useState("ALL"); // No longer 2DAYS
  const [viewMode, setViewMode] = React.useState("CARDS"); // "CARDS" vs "TABLE"
  const [searchTerm, setSearchTerm] = React.useState("");
  /* ── 1. Connect natively to Maximo Datasources via reactive MobX tracking ── */
  const currentApp = appContext.currentApp;
  const parentDS = currentApp ? ((typeof currentApp.findDatasource === "function" ? currentApp.findDatasource("eplAssetDS") : null) || currentApp.getDatasource("eplAssetDS")) : null;
  const metersDS = currentApp ? ((typeof currentApp.findDatasource === "function" ? currentApp.findDatasource("eplAssetMetersDS") : null) || currentApp.getDatasource("eplAssetMetersDS")) : null;

  const parentItems = parentDS?.items || [];
  const metersItems = metersDS?.items || [];
  const isLoading = !parentDS || !metersDS || parentDS?.state?.isLoading || metersDS?.state?.isLoading || (!parentDS.items && parentDS.state?.initialized === false);

  React.useEffect(() => {
    if (parentDS && (!parentItems || parentItems.length === 0) && !parentDS.state?.isLoading) {
      if (typeof parentDS.initialize === "function") {
        parentDS.initialize(true);
      } else if (typeof parentDS.load === "function") {
        parentDS.load();
      }
    }
  }, [parentDS, parentItems.length]);

  const assets = React.useMemo(() => {
    const filteredParents = parentItems.filter((asset) => {
      const num = (asset.assetnum || "").toUpperCase();
      return TARGET_ASSETS.includes(num);
    });

    const mapped = filteredParents.map((asset) => {
      let assetMeters = metersItems.filter(
        (m) => (m.assetnum || "").toUpperCase() === (asset.assetnum || "").toUpperCase()
      );

      if ((!assetMeters || assetMeters.length === 0) && (asset.int_assetmeter || asset["rel.int_assetmeter"])) {
        const inlineMeters = asset.int_assetmeter || asset["rel.int_assetmeter"] || [];
        assetMeters = Array.isArray(inlineMeters) ? inlineMeters : [inlineMeters];
      }

      // Ensure every meter has normalized measurements and latestObservation/latestMeasureDate ready
      assetMeters.forEach((m) => {
        const isChar = (m.meter?.metertype || m["meter.metertype"] || "").toUpperCase() === "CHARACTERISTIC";
        if (!m.latestObservation) {
          const firstMeas = (Array.isArray(m.measurement) ? m.measurement[0] : m.measurement) || {};
          m.latestObservation = firstMeas.observation || (isChar ? m.lastreading : "") || m.lastreading || m.remarks || "UNKNOWN";
        }
        if (!m.latestMeasureDate) {
          const firstMeas = (Array.isArray(m.measurement) ? m.measurement[0] : m.measurement) || {};
          m.latestMeasureDate = firstMeas.measuredate || m.lastreadingdate || "—";
        }
        if (!m.allMeasurements) {
          let rawMeas = m.measurement || [];
          if (!Array.isArray(rawMeas)) rawMeas = [rawMeas];
          if (rawMeas.length === 0 && m.lastreading !== undefined && m.lastreading !== null && m.lastreading !== "") {
            rawMeas.push({
              measurementid: m.assetmeterid || "latest",
              measuredate: m.lastreadingdate || "",
              observation: isChar ? m.lastreading : "",
              reading: isChar ? "" : m.lastreading,
              measurementvalue: isChar ? "" : m.lastreading
            });
          }
          m.allMeasurements = rawMeas;
        }
      });

      // Collect all measurements across all meters for overall asset stats
      const allAssetMeasurements = [];
      assetMeters.forEach((m) => {
        if (Array.isArray(m.allMeasurements)) {
          allAssetMeasurements.push(...m.allMeasurements);
        } else if (Array.isArray(m.measurement)) {
          allAssetMeasurements.push(...m.measurement);
        } else if (m.measurement) {
          allAssetMeasurements.push(m.measurement);
        }
      });

      // Determine overall asset observation status prioritizing RUNNING status
      const runningMeter = assetMeters.find(m => (m.latestObservation || "").toUpperCase() === "RUNNING");
      const statusMeter = runningMeter || assetMeters.find(m => {
        const obs = (m.latestObservation || "").toUpperCase();
        return obs === "SHUTDOWN" || obs === "DRYRUN" || obs === "STANDBY" || obs === "WETRUN";
      }) || assetMeters[0] || {};
      const primaryObs = runningMeter ? "RUNNING" : (statusMeter.latestObservation && statusMeter.latestObservation !== "UNKNOWN" ? statusMeter.latestObservation : "NO DATA");

      return {
        assetuid: asset.assetuid,
        assetnum: asset.assetnum || "—",
        description: asset.description || "",
        observation: primaryObs,
        lastSeen: statusMeter.latestMeasureDate || "—",
        meters: assetMeters,
        allMeasurements: allAssetMeasurements
      };
    });

    return mapped.sort((a, b) => {
      const idxA = TARGET_ASSETS.indexOf((a.assetnum || "").toUpperCase());
      const idxB = TARGET_ASSETS.indexOf((b.assetnum || "").toUpperCase());
      return idxA - idxB;
    });
  }, [parentItems, metersItems]);
  const selectedAsset = selectedIdx !== null ? assets[selectedIdx] : null;

  /* ── Master Table Helper ── */
  const renderMetersTable = (metersList, assetNumFallback) => {
    let filteredList = metersList || [];
    if (searchTerm.trim() !== "") {
      const q = searchTerm.toLowerCase();
      filteredList = filteredList.filter(m => {
        const aNum = (m.assetnum || assetNumFallback || "").toLowerCase();
        const mName = (m.metername || "").toLowerCase();
        const mDesc = (m.meter?.description || m["meter.description"] || m.remarks || "").toLowerCase();
        const uom = (m.meter?.measureunitid || m["meter.measureunitid"] || "").toLowerCase();
        return aNum.includes(q) || mName.includes(q) || mDesc.includes(q) || uom.includes(q);
      });
    }

    if (!filteredList || filteredList.length === 0) {
      return (
        <div style={{ padding: 30, textAlign: "center", color: "#9CA3AF", background: "#F9FAFB", borderRadius: 8 }}>
          No meters found matching your search.
        </div>
      );
    }

    return (
      <div style={{ ...S.tableWrap, maxHeight: 480 }}>
        <table style={S.table}>
          <thead>
            <tr>
              <th style={S.th}>Asset Num</th>
              <th style={S.th}>Meter</th>
              <th style={S.th}>Meter Name</th>
              <th style={S.th}>Last Reading</th>
              <th style={S.th}>Last Reading Date</th>
            </tr>
          </thead>
          <tbody>
            {filteredList.map((m, idx) => {
              const assetNum = m.assetnum || assetNumFallback || "—";
              const meterName = m.metername || "—";
              const meterDesc = m.meter?.description || m["meter.description"] || m.remarks || "—";

              // Determine last reading value & status
              let lastReadingVal = m.lastreading;
              if (lastReadingVal === undefined || lastReadingVal === null || lastReadingVal === "") {
                lastReadingVal = (m.latestObservation && m.latestObservation !== "UNKNOWN" && m.latestObservation !== "NO DATA") ? m.latestObservation : "—";
              }

              const upperVal = (lastReadingVal || "").toString().toUpperCase();
              const isRun = upperVal === "RUNNING";
              const isStop = upperVal === "SHUTDOWN" || upperVal === "DRYRUN" || upperVal === "STANDBY" || upperVal === "WETRUN";
              const isStatus = isRun || isStop;

              const readingDate = m.lastreadingdate || m.latestMeasureDate || "—";

              return (
                <tr key={m.assetmeterid || idx} style={idx % 2 === 0 ? S.rowEven : S.rowOdd}>
                  <td style={{ ...S.td, fontWeight: 700, color: "#111827" }}>{assetNum}</td>
                  <td style={{ ...S.td, fontWeight: 600, color: "#2563EB" }}>{meterName}</td>
                  <td style={{ ...S.td, color: "#374151" }}>{meterDesc}</td>
                  <td style={S.td}>
                    {isStatus ? (
                      <span style={{
                        display: "inline-flex", alignItems: "center", gap: 5,
                        fontSize: 11, fontWeight: 700, padding: "3px 10px",
                        borderRadius: 99,
                        background: isRun ? "#ECFDF5" : "#FEF2F2",
                        color: isRun ? "#166534" : "#991B1B",
                        border: `1px solid ${isRun ? "#A7F3D0" : "#FECACA"}`
                      }}>
                        <span style={{
                          width: 5, height: 5, borderRadius: "50%", flexShrink: 0,
                          background: isRun ? "#16a34a" : "#dc2626"
                        }} />
                        {upperVal}
                      </span>
                    ) : (
                      <span style={{ fontWeight: 700, fontSize: 13, color: "#111827" }}>
                        {lastReadingVal}
                      </span>
                    )}
                  </td>
                  <td style={{ ...S.td, fontWeight: 500, color: "#4B5563" }}>{readingDate}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    );
  };

  /* ── Reset state ── */
  const resetToInitial = React.useCallback(() => {
    setSelectedIdx(null);
    setFilterMode("ALL");
    setViewMode("CARDS");
    setSearchTerm("");
  }, []);
  React.useImperativeHandle(ref, () => ({ resetToInitial }), [resetToInitial]);

  React.useEffect(() => {
    const h = () => resetToInitial();
    window.addEventListener("dashboardReset", h);
    return () => window.removeEventListener("dashboardReset", h);
  }, [resetToInitial]);

  /* ── Parent view-change notification ── */
  const isDetail = selectedIdx !== null;
  React.useEffect(() => {
    if (typeof props.onWorkorderViewChange === "function") {
      props.onWorkorderViewChange(isDetail);
    }
  }, [isDetail, props.onWorkorderViewChange]);

  const dTheme = selectedAsset ? getTheme(selectedAsset.observation) : THEME.RUNNING;

  /* ─── Render ─── */
  return (
    <React.Fragment>
      <style>{STYLE}</style>
      <div style={S.card}>

        {/* ── Pill header — same pattern as EplPrSummary ── */}
        <div style={S.pillHeader}>
          {/* Title — always centred */}
          <span style={S.pillTitle}>
            <IconWidget />
            <span>{props.title || "Asset Run Summary"}</span>
          </span>

          {/* Actions on right */}
          <span style={S.pillActions}>
            {selectedIdx === null ? (
              <button
                type="button"
                onClick={() => setViewMode(p => p === "CARDS" ? "TABLE" : "CARDS")}
                style={{
                  ...S.pillBtn,
                  width: "auto",
                  padding: "6px 14px",
                  fontSize: 12,
                  fontWeight: 700,
                  gap: 6,
                  display: "inline-flex",
                  alignItems: "center",
                  background: viewMode === "TABLE" ? "#2563EB" : "#F3F4F6",
                  color: viewMode === "TABLE" ? "#FFFFFF" : "#374151"
                }}
              >
                <span>{viewMode === "CARDS" ? "📋 All Meters Table" : "🃏 Summary Cards"}</span>
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => setSelectedIdx(null)}
                  style={S.pillBtn}
                  aria-label="Back"
                  title="Back to Asset Grid"
                >
                  <IconBack />
                </button>
                <button
                  type="button"
                  onClick={resetToInitial}
                  style={S.pillBtn}
                  aria-label="Home"
                  title="Home"
                >
                  <IconHome />
                </button>
              </>
            )}
          </span>
        </div>

        {/* ═════════════════ MAIN SUMMARY VIEW (CARDS OR TABLE) ═════════════════ */}
        {selectedIdx === null && (
          <>
            {isLoading && <SkeletonGrid />}

            {!isLoading && assets.length === 0 && (
              <div style={S.msg}>No asset records available in datasource</div>
            )}

            {!isLoading && assets.length > 0 && viewMode === "CARDS" && (
              <div style={S.grid}>
                {assets.map((asset, idx) => {
                  const th = getTheme(asset.observation);
                  const pct = uptimePct(asset.allMeasurements);
                  const total = asset.allMeasurements?.length || 0;
                  const meterCount = asset.meters?.length || 0;

                  return (
                    <button
                      key={asset.assetuid || idx}
                      type="button"
                      className="epl-ars-card"
                      onClick={() => setSelectedIdx(idx)}
                      style={{
                        ...S.assetCard,
                        background: th.card,
                        boxShadow: th.glow,
                        border: `1px solid ${th.border}`,
                        animationDelay: `${idx * 0.06}s`
                      }}
                      aria-label={`${asset.assetnum} — ${asset.observation}`}
                    >
                      {/* Status row */}
                      <div style={S.cardTopRow}>
                        <span style={{ ...S.statusDot, background: th.dot }} />
                        <span style={S.statusText}>
                          {asset.observation || "—"}
                        </span>
                        <span style={S.recordsBadge}>{meterCount} {meterCount === 1 ? "Meter" : "Meters"}</span>
                      </div>

                      {/* Icon + names */}
                      <div style={S.cardIconRow}>
                        <div style={S.cardIconWrap}>
                          <IconAsset />
                        </div>
                        <div style={{ minWidth: 0 }}>
                          <div style={S.cardAssetNum}>{asset.assetnum}</div>
                          <div style={S.cardMeter}>{asset.description || "Multi-Meter Asset"}</div>
                        </div>
                      </div>

                      {/* Uptime % */}
                      <div style={S.uptimeRow}>
                        <span style={S.uptimePct}>
                          {pct}<span style={S.uptimeSup}>%</span>
                        </span>
                        <span style={S.uptimeLabel}>uptime ({total} records)</span>
                      </div>

                      {/* Progress bar */}
                      <div style={{ ...S.progressTrack, background: th.progressBg }}>
                        <div style={{ ...S.progressFill, width: `${pct}%`, background: th.progressFg }} />
                      </div>

                      <div style={S.lastSeen}>Last: {asset.lastSeen}</div>
                    </button>
                  );
                })}
              </div>
            )}

            {!isLoading && assets.length > 0 && viewMode === "TABLE" && (
              <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10 }}>
                  <span style={{ fontSize: 13, fontWeight: 700, color: "#374151" }}>
                    All Meters Across All 6 Generator Assets
                  </span>
                  <input
                    type="text"
                    placeholder="Search asset, meter name, UOM..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    style={{
                      padding: "6px 12px",
                      borderRadius: 6,
                      border: "1px solid #D1D5DB",
                      fontSize: 12,
                      width: 260
                    }}
                  />
                </div>
                {renderMetersTable(assets.flatMap(a => a.meters))}
              </div>
            )}
          </>
        )}

        {/* ═════════════════ DETAIL VIEW: All Meters for Selected Asset ═════════════════ */}
        {selectedIdx !== null && selectedAsset && (
          <div style={{
            ...S.detailPanel,
            borderTop: `3px solid ${dTheme.accent}`,
            borderLeft: `3px solid ${dTheme.accent}`
          }}>

            {/* Asset identity strip */}
            <div style={S.detailIdentity}>
              <div style={{ ...S.detailIconWrap, background: dTheme.accentLight }}>
                <IconAsset />
              </div>
              <div>
                <div style={S.detailAsset}>{selectedAsset.assetnum}</div>
                <div style={S.detailMeter}>{selectedAsset.description || "Asset Details & Meters"}</div>
              </div>

              {/* Status Chip & Search */}
              <div style={{ marginLeft: "auto", display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap" }}>
                <input
                  type="text"
                  placeholder="Search meter in asset..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  style={{
                    padding: "6px 12px",
                    borderRadius: 6,
                    border: "1px solid #D1D5DB",
                    fontSize: 12,
                    width: 220
                  }}
                />

                <span style={{
                  ...S.detailChip,
                  background: dTheme.chipBg,
                  color: dTheme.chipText,
                  border: `1px solid ${dTheme.chipBorder}`
                }}>
                  <span style={{ ...S.statusDot, width: 7, height: 7, background: dTheme.accent }} />
                  {selectedAsset.observation?.toUpperCase()}
                </span>
              </div>
            </div>

            {/* EDGE CASE: Asset has NO METERS */}
            {(!selectedAsset.meters || selectedAsset.meters.length === 0) && (
              <div style={{ ...S.msg, minHeight: 120, background: "#F9FAFB", borderRadius: 8 }}>
                No active meters found for Asset {selectedAsset.assetnum}.
              </div>
            )}

            {/* SINGLE CLEAN CONSOLIDATED TABLE OF METERS */}
            {selectedAsset.meters && selectedAsset.meters.length > 0 && renderMetersTable(selectedAsset.meters, selectedAsset.assetnum)}

          </div>
        )}

      </div>
    </React.Fragment>
  );
});

/* ─── Styles ─────────────────────────────────────────────────────── */
const S = {
  card: {
    margin: "12px auto",
    background: "linear-gradient(180deg,#FFFFFF 0%,#F8FBFF 100%)",
    borderRadius: 16,
    boxShadow: "0 16px 34px rgba(9,30,66,0.16)",
    border: "1px solid rgba(16,185,129,0.14)",
    borderLeft: "4px solid #10B981",
    padding: "14px 16px 18px",
    width: "100%",
    maxWidth: "none",
    boxSizing: "border-box",
    display: "flex",
    flexDirection: "column"
  },
  pillHeader: {
    background: "linear-gradient(90deg,#065F46 0%,#059669 48%,#34D399 100%)",
    color: "#FFFFFF",
    textAlign: "center",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    borderRadius: 999,
    padding: "9px 14px",
    fontWeight: 700,
    marginBottom: 14,
    fontSize: 13,
    letterSpacing: 0.2,
    boxShadow: "0 8px 18px rgba(16,185,129,0.32)",
    position: "relative"
  },
  pillTitle: {
    minWidth: 0,
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    gap: 8
  },
  pillActions: {
    display: "inline-flex",
    alignItems: "center",
    gap: 6,
    position: "absolute",
    right: 12
  },
  pillBtn: {
    background: "rgba(255,255,255,0.18)",
    border: "1px solid rgba(255,255,255,0.42)",
    color: "#FFFFFF",
    borderRadius: 999,
    width: 28,
    height: 28,
    padding: 0,
    cursor: "pointer",
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    boxShadow: "inset 0 1px 0 rgba(255,255,255,0.18)"
  },
  grid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fill,minmax(168px,1fr))",
    gap: 12,
    minHeight: 280
  },
  assetCard: {
    display: "flex",
    flexDirection: "column",
    borderRadius: 14,
    padding: "14px 14px 12px",
    cursor: "pointer",
    textAlign: "left",
    transition: "transform 0.2s ease, box-shadow 0.2s ease",
    animation: "eplArsFadeUp 0.35s ease both",
    position: "relative",
    overflow: "hidden"
  },
  cardTopRow: { display: "flex", alignItems: "center", gap: 6, marginBottom: 12 },
  statusDot: {
    width: 8, height: 8, borderRadius: "50%", flexShrink: 0,
    animation: "eplArsPulse 2s ease-in-out infinite"
  },
  statusText: { fontSize: 10, fontWeight: 700, color: "rgba(255,255,255,0.85)", letterSpacing: 0.6, flex: 1 },
  recordsBadge: {
    fontSize: 10, fontWeight: 600, color: "rgba(255,255,255,0.65)",
    background: "rgba(0,0,0,0.2)", padding: "2px 7px", borderRadius: 99
  },
  cardIconRow: { display: "flex", alignItems: "center", gap: 10, marginBottom: 12 },
  cardIconWrap: {
    width: 44, height: 44, borderRadius: 10,
    background: "rgba(0,0,0,0.18)",
    display: "flex", alignItems: "center", justifyContent: "center",
    color: "rgba(255,255,255,0.92)", flexShrink: 0
  },
  cardAssetNum: {
    fontSize: 12, fontWeight: 800, color: "#FFFFFF",
    wordBreak: "break-all", lineHeight: 1.3, marginBottom: 3
  },
  cardMeter: { fontSize: 11, color: "rgba(255,255,255,0.65)" },
  uptimeRow: { display: "flex", alignItems: "baseline", gap: 4, marginBottom: 8 },
  uptimePct: { fontSize: 30, fontWeight: 800, color: "#FFFFFF", lineHeight: 1 },
  uptimeSup: { fontSize: 15, fontWeight: 700, color: "rgba(255,255,255,0.75)" },
  uptimeLabel: { fontSize: 11, color: "rgba(255,255,255,0.65)", fontWeight: 600 },
  progressTrack: { height: 5, borderRadius: 99, overflow: "hidden", marginBottom: 8 },
  progressFill: { height: "100%", borderRadius: 99, transition: "width 0.5s ease" },
  lastSeen: { fontSize: 10, color: "rgba(255,255,255,0.5)", marginTop: 2 },
  skeletonCard: {
    height: 190, borderRadius: 14,
    background: "linear-gradient(90deg,#E5E7EB 0%,#F8FAFC 45%,#DDE7F8 55%,#E5E7EB 100%)",
    backgroundSize: "220% 100%",
    animation: "eplArsShimmer 1.4s ease-in-out infinite"
  },
  msg: {
    minHeight: 160, display: "flex", alignItems: "center",
    justifyContent: "center", color: "#6B7280", fontSize: 13
  },
  detailPanel: {
    background: "#FFFFFF",
    borderRadius: 12,
    border: "1px solid #E5E7EB",
    boxShadow: "0 6px 20px rgba(9,30,66,0.08)",
    padding: 16,
    display: "flex",
    flexDirection: "column",
    gap: 16
  },
  detailIdentity: {
    display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap",
    borderBottom: "1px solid #F3F4F6", paddingBottom: 12
  },
  detailIconWrap: {
    width: 44, height: 44, borderRadius: 10,
    display: "flex", alignItems: "center", justifyContent: "center",
    flexShrink: 0
  },
  detailAsset: { fontSize: 16, fontWeight: 800, color: "#111827" },
  detailMeter: { fontSize: 12, color: "#6B7280", marginTop: 2 },
  detailChip: {
    display: "inline-flex", alignItems: "center", gap: 6,
    fontSize: 11, fontWeight: 700, padding: "4px 12px",
    borderRadius: 99, whiteSpace: "nowrap"
  },
  meterSection: {
    background: "#F9FAFB", border: "1px solid #E5E7EB", borderRadius: 12,
    padding: 14, display: "flex", flexDirection: "column", gap: 10
  },
  meterHeader: {
    display: "flex", alignItems: "center", justifyContent: "space-between",
    borderBottom: "1px solid #E5E7EB", paddingBottom: 8, flexWrap: "wrap", gap: 8
  },
  meterHeaderTitle: { display: "flex", alignItems: "center", gap: 8, fontSize: 14, fontWeight: 700, color: "#111827" },
  meterBadge: { fontSize: 11, fontWeight: 600, color: "#4B5563", background: "#E5E7EB", padding: "2px 8px", borderRadius: 99 },
  tableWrap: {
    maxHeight: 240, overflowY: "auto",
    border: "1px solid #E5E7EB",
    borderRadius: 8,
    background: "#FFFFFF"
  },
  table: { width: "100%", borderCollapse: "collapse", fontSize: 12 },
  th: {
    textAlign: "left", padding: "8px 10px",
    color: "#6B7280", fontWeight: 600, fontSize: 11,
    borderBottom: "1px solid #E5E7EB",
    background: "#F9FAFB",
    position: "sticky", top: 0, zIndex: 1,
    textTransform: "uppercase", letterSpacing: 0.4, whiteSpace: "nowrap"
  },
  td: {
    padding: "8px 10px",
    borderBottom: "1px solid #F3F4F6",
    color: "#374151",
    verticalAlign: "middle"
  },
  rowEven: { background: "#FFFFFF" },
  rowOdd: { background: "#FAFAFA" }
};

export default BaseComponent(EplAssetRunSummary);
