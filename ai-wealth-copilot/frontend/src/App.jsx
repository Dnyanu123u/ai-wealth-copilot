import { useState, useEffect } from "react";

export default function App() {
  // Active section shown in the main left/center area: "all" (Dashboard), "logger", "analytics", "goals"
  const [activeTab, setActiveTab] = useState("all");

  // Financial profile & goals
  const [salary, setSalary] = useState(50000);
  const [bufferPct, setBufferPct] = useState(10);
  const [years, setYears] = useState(3);
  const [risk, setRisk] = useState("moderate");
  const [includeCrypto, setIncludeCrypto] = useState(true);
  const [goalName, setGoalName] = useState("Emergency + Index Wealth Fund");
  const [targetAmount, setTargetAmount] = useState(300000);

  // Daily logs with day grouping & personal spending notes
  const [dailyLogs, setDailyLogs] = useState([
    {
      id: 1,
      date: "Today - Dec 7, 2026",
      title: "Uber to office",
      amount: 450,
      category: "needs",
      note: "I spent this much money on travel as it was raining heavily",
    },
    {
      id: 2,
      date: "Yesterday - Dec 6, 2026",
      title: "Groceries",
      amount: 2400,
      category: "needs",
      note: "Weekly kitchen stock and fresh veggies",
    },
    {
      id: 3,
      date: "Yesterday - Dec 6, 2026",
      title: "Dinner & Coffee",
      amount: 1500,
      category: "wants",
      note: "Evening hangout with friends",
    },
    {
      id: 4,
      date: "Dec 5, 2026",
      title: "Electricity & Wi-Fi",
      amount: 1800,
      category: "bills",
      note: "Monthly apartment utility bills",
    },
  ]);

  // Quick-add form states
  const [newTitle, setNewTitle] = useState("");
  const [newAmount, setNewAmount] = useState("");
  const [newCategory, setNewCategory] = useState("needs");
  const [newNote, setNewNote] = useState("");
  const [newDate, setNewDate] = useState("Today - Dec 7, 2026");

  // Natural sentence input state
  const [naturalText, setNaturalText] = useState("");
  const [parsing, setParsing] = useState(false);

  // Editing existing log
  const [editingId, setEditingId] = useState(null);
  const [editNote, setEditNote] = useState("");
  const [editAmount, setEditAmount] = useState("");

  // Backend response state
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState(null);

  const addLog = () => {
    if (!newTitle.trim() || !newAmount) return;
    const item = {
      id: Date.now(),
      date: newDate,
      title: newTitle.trim(),
      amount: Math.max(Number(newAmount) || 0, 0),
      category: newCategory,
      note: newNote.trim() || "Logged daily expense",
    };
    setDailyLogs([item, ...dailyLogs]);
    setNewTitle("");
    setNewAmount("");
    setNewNote("");
  };

  const handleNaturalParse = async () => {
    if (!naturalText.trim()) return;
    setParsing(true);
    setError("");
    try {
      const res = await fetch("http://127.0.0.1:8000/api/parse-expense", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: naturalText.trim(), date: newDate }),
      });
      const parsed = await res.json();
      setDailyLogs([
        {
          id: Date.now(),
          date: parsed.date || newDate,
          title: parsed.title || "Expense",
          amount: Number(parsed.amount) || 0,
          category: parsed.category || "wants",
          note: parsed.note || naturalText.trim(),
        },
        ...dailyLogs,
      ]);
      setNaturalText("");
    } catch {
      // Local fallback if backend isn't reachable
      const numMatch = naturalText.match(/(\d+(?:,\d+)*(?:\.\d+)?)/);
      const amt = numMatch ? Number(numMatch[1].replace(/,/g, "")) : 0;
      setDailyLogs([
        {
          id: Date.now(),
          date: newDate,
          title: naturalText.slice(0, 26),
          amount: amt,
          category: "wants",
          note: naturalText.trim(),
        },
        ...dailyLogs,
      ]);
      setNaturalText("");
    } finally {
      setParsing(false);
    }
  };

  const startEdit = (log) => {
    setEditingId(log.id);
    setEditNote(log.note);
    setEditAmount(String(log.amount));
  };

  const saveEdit = (id) => {
    setDailyLogs(
      dailyLogs.map((l) =>
        l.id === id
          ? { ...l, note: editNote, amount: Math.max(Number(editAmount) || 0, 0) }
          : l
      )
    );
    setEditingId(null);
  };

  const removeLog = (id) => {
    setDailyLogs(dailyLogs.filter((l) => l.id !== id));
  };

  const totalExpenses = dailyLogs.reduce((acc, item) => acc + (Number(item.amount) || 0), 0);
  const emergencyReserve = (Number(salary) || 0) * ((Number(bufferPct) || 0) / 100);
  const surplus = Math.max((Number(salary) || 0) - totalExpenses - emergencyReserve, 0);
  const uniqueDays = new Set(dailyLogs.map((l) => l.date)).size || 1;
  const dailyAvg = Math.round(totalExpenses / uniqueDays);

  // Category totals & percentages for Monthly Analytics
  const catTotals = dailyLogs.reduce(
    (acc, item) => {
      const c = (item.category || "wants").toLowerCase();
      acc[c] = (acc[c] || 0) + (Number(item.amount) || 0);
      return acc;
    },
    { needs: 0, wants: 0, bills: 0 }
  );
  const pct = (val) => (totalExpenses > 0 ? Math.round((val / totalExpenses) * 100) : 0);
  const needsPct = pct(catTotals.needs);
  const wantsPct = pct(catTotals.wants);
  const billsPct = pct(catTotals.bills);

  // Group logs by day
  const groupedByDate = dailyLogs.reduce((groups, item) => {
    const key = item.date || "Recent";
    if (!groups[key]) groups[key] = [];
    groups[key].push(item);
    return groups;
  }, {});

  // Goal projection helper
  const estimatedMonthsToGoal =
    surplus > 0 ? Math.max(Math.ceil((Number(targetAmount) || 0) / surplus), 1) : null;

  const runCopilot = async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch("http://127.0.0.1:8000/api/full-copilot-plan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          monthly_salary: Number(salary) || 0,
          emergency_buffer_pct: Number(bufferPct) || 0,
          expenses: dailyLogs.map((l) => ({
            id: l.id,
            date: l.date,
            title: l.title,
            amount: Number(l.amount) || 0,
            category: l.category,
            note: l.note,
          })),
          investment_years: Number(years) || 1,
          risk_appetite: risk,
          include_crypto: includeCrypto,
          mode: activeTab,
        }),
      });
      const data = await res.json();
      setResult(data);
    } catch {
      setError("Backend connection offline—showing local live calculations.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    runCopilot();
  }, [dailyLogs, salary, bufferPct, years, risk, includeCrypto, activeTab]);

  const showLogger = activeTab === "all" || activeTab === "logger";
  const showAnalytics = activeTab === "all" || activeTab === "analytics";
  const showGoals = activeTab === "all" || activeTab === "goals";

  const navItems = [
    { key: "all", label: "Dashboard" },
    { key: "logger", label: "Daily Logger" },
    { key: "analytics", label: "Monthly Analytics" },
    { key: "goals", label: "Goal Setting" },
  ];

  return (
    <div style={styles.shell}>
      {/* Top Navbar */}
      <header style={styles.topbar}>
        <div style={styles.brandGroup}>
          <div style={styles.brandIcon}>✦</div>
          <div>
            <div style={styles.brandName}>Aura Wealth</div>
            <div style={styles.brandTag}>AI Personal Wealth &amp; Investment Copilot</div>
          </div>
        </div>

        <nav style={styles.navGroup}>
          {navItems.map((item) => {
            const active = activeTab === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => setActiveTab(item.key)}
                style={active ? styles.navBtnActive : styles.navBtn}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        <div style={styles.topBadge}>
          <span style={styles.pulseDot} />
          <span>Surplus ₹{surplus.toLocaleString("en-IN")}</span>
        </div>
      </header>

      {/* 3-Zone Layout: Left Rail + Center Main Stage + Right AI Copilot Panel */}
      <div style={styles.workspace}>
        {/* LEFT SIDEBAR: Quick Section Switcher, Quick Log & Goal Snapshot */}
        <aside style={styles.leftRail}>
          <div style={styles.railCard}>
            <div style={styles.railHeading}>Workspace Views</div>
            <div style={styles.sideStack}>
              {navItems.map((item) => {
                const active = activeTab === item.key;
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => setActiveTab(item.key)}
                    style={active ? styles.sideBtnActive : styles.sideBtn}
                  >
                    <span>{item.label}</span>
                    <span style={styles.arrow}>→</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div style={styles.railCardColorful}>
            <div style={styles.railHeading}>⚡ Quick Note &amp; Expense</div>
            <input
              type="text"
              placeholder="What did you buy? (e.g. Auto)"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              style={styles.inputDark}
            />
            <div style={styles.twoCol}>
              <input
                type="number"
                placeholder="₹ Amount"
                value={newAmount}
                onChange={(e) => setNewAmount(e.target.value)}
                style={styles.inputDark}
              />
              <select
                value={newCategory}
                onChange={(e) => setNewCategory(e.target.value)}
                style={styles.inputDark}
              >
                <option value="needs">Needs</option>
                <option value="wants">Wants</option>
                <option value="bills">Bills</option>
              </select>
            </div>
            <select
              value={newDate}
              onChange={(e) => setNewDate(e.target.value)}
              style={styles.inputDark}
            >
              <option value="Today - Dec 7, 2026">Today - Dec 7, 2026</option>
              <option value="Yesterday - Dec 6, 2026">Yesterday - Dec 6, 2026</option>
              <option value="Dec 5, 2026">Dec 5, 2026</option>
            </select>
            <input
              type="text"
              placeholder="Write why: 'I spent ₹450 on travel as it rained...'"
              value={newNote}
              onChange={(e) => setNewNote(e.target.value)}
              style={styles.inputDark}
            />
            <button type="button" onClick={addLog} style={styles.btnEmerald}>
              + Add Daily Log
            </button>
          </div>

          <div style={styles.railCard}>
            <div style={styles.railHeading}>🎯 Goal Tracker</div>
            <div style={styles.goalPreviewTitle}>{goalName}</div>
            <div style={styles.goalPreviewSub}>
              Target: ₹{Number(targetAmount || 0).toLocaleString("en-IN")}
            </div>
            <div style={styles.progressTrack}>
              <div
                style={{
                  ...styles.progressFill,
                  width: `${Math.min(
                    100,
                    Math.round((surplus / Math.max(Number(targetAmount) || 1, 1)) * 100 * 12)
                  )}%`,
                }}
              />
            </div>
            <div style={styles.goalFoot}>
              {estimatedMonthsToGoal
                ? `~${estimatedMonthsToGoal} mos at current surplus`
                : "Increase surplus to reach goal"}
            </div>
          </div>
        </aside>

        {/* CENTER STAGE: Shows Daily Logger, Monthly Analytics & Goal Setting */}
        <main style={styles.centerStage}>
          {/* Hero Banner */}
          <div style={styles.heroBanner}>
            <div>
              <span style={styles.heroPill}>
                {activeTab === "all"
                  ? "FULL WORKSPACE"
                  : navItems.find((n) => n.key === activeTab)?.label.toUpperCase()}
              </span>
              <h1 style={styles.heroTitle}>AI Wealth Copilot</h1>
              <p style={styles.heroSub}>
                Record daily expenses with personal notes, analyze monthly categories, and set wealth goals.
              </p>
            </div>
            <div style={styles.heroStats}>
              <div style={styles.statBoxPink}>
                <span style={styles.statLabel}>Monthly Spent</span>
                <span style={styles.statNum}>₹{totalExpenses.toLocaleString("en-IN")}</span>
              </div>
              <div style={styles.statBoxCyan}>
                <span style={styles.statLabel}>Daily Avg</span>
                <span style={styles.statNum}>₹{dailyAvg.toLocaleString("en-IN")}</span>
              </div>
              <div style={styles.statBoxAmber}>
                <span style={styles.statLabel}>Buffer ({bufferPct}%)</span>
                <span style={styles.statNum}>₹{Math.round(emergencyReserve).toLocaleString("en-IN")}</span>
              </div>
            </div>
          </div>

          {/* 1. DAILY LOGGER SECTION */}
          {showLogger && (
            <section style={styles.sectionCard}>
              <div style={styles.sectionHeader}>
                <div>
                  <h2 style={styles.sectionTitle}>📒 Daily Expenditure Logger</h2>
                  <p style={styles.sectionDesc}>
                    Write what you spent, why you spent it, and edit any entry anytime.
                  </p>
                </div>
                <span style={styles.countChip}>{dailyLogs.length} entries</span>
              </div>

              {/* Natural sentence quick-parser */}
              <div style={styles.nlBox}>
                <input
                  type="text"
                  placeholder='Write naturally: "I spent ₹1200 on groceries today at BigBasket"'
                  value={naturalText}
                  onChange={(e) => setNaturalText(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && handleNaturalParse()}
                  style={styles.nlInput}
                />
                <button
                  type="button"
                  onClick={handleNaturalParse}
                  disabled={parsing}
                  style={styles.btnViolet}
                >
                  {parsing ? "Parsing..." : "Smart Parse"}
                </button>
              </div>

              {/* Grouped by Day */}
              <div style={styles.dayGroups}>
                {Object.entries(groupedByDate).map(([dayLabel, items]) => {
                  const dayTotal = items.reduce((s, x) => s + (Number(x.amount) || 0), 0);
                  return (
                    <div key={dayLabel} style={styles.dayBlock}>
                      <div style={styles.dayHeader}>
                        <span style={styles.dayTitle}>{dayLabel}</span>
                        <span style={styles.dayTotal}>Day Total: ₹{dayTotal.toLocaleString("en-IN")}</span>
                      </div>

                      {items.map((log) => (
                        <div key={log.id} style={styles.logCard}>
                          {editingId === log.id ? (
                            <div style={styles.editGrid}>
                              <input
                                type="number"
                                value={editAmount}
                                onChange={(e) => setEditAmount(e.target.value)}
                                style={styles.inputDark}
                              />
                              <input
                                type="text"
                                value={editNote}
                                onChange={(e) => setEditNote(e.target.value)}
                                style={styles.inputDark}
                              />
                              <button
                                type="button"
                                onClick={() => saveEdit(log.id)}
                                style={styles.btnEmeraldSm}
                              >
                                Save
                              </button>
                            </div>
                          ) : (
                            <>
                              <div style={styles.logTop}>
                                <div style={styles.logLeft}>
                                  <span style={styles.logTitle}>{log.title}</span>
                                  <span style={catBadgeStyle(log.category)}>{log.category}</span>
                                </div>
                                <div style={styles.logRight}>
                                  <span style={styles.logAmt}>₹{Number(log.amount).toLocaleString("en-IN")}</span>
                                  <button
                                    type="button"
                                    onClick={() => startEdit(log)}
                                    style={styles.iconBtn}
                                    title="Edit note/amount"
                                  >
                                    ✎
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => removeLog(log.id)}
                                    style={styles.iconBtnDanger}
                                    title="Delete entry"
                                  >
                                    ✕
                                  </button>
                                </div>
                              </div>
                              <div style={styles.logNote}>“{log.note}”</div>
                            </>
                          )}
                        </div>
                      ))}
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* 2. MONTHLY ANALYTICS SECTION */}
          {showAnalytics && (
            <section style={styles.sectionCard}>
              <div style={styles.sectionHeader}>
                <div>
                  <h2 style={styles.sectionTitle}>📊 Monthly Analytics</h2>
                  <p style={styles.sectionDesc}>
                    Category breakdown across Needs, Wants, and Bills against your monthly salary.
                  </p>
                </div>
                <span style={styles.cyanChip}>
                  Salary: ₹{Number(salary || 0).toLocaleString("en-IN")}
                </span>
              </div>

              <div style={styles.analyticsGrid}>
                <div style={styles.donutWrap}>
                  <div
                    style={{
                      ...styles.donutRing,
                      background: `conic-gradient(
                        #38bdf8 0% ${needsPct}%,
                        #f43f5e ${needsPct}% ${needsPct + wantsPct}%,
                        #a855f7 ${needsPct + wantsPct}% ${Math.min(100, needsPct + wantsPct + billsPct)}%,
                        #1e293b ${Math.min(100, needsPct + wantsPct + billsPct)}% 100%
                      )`,
                    }}
                  >
                    <div style={styles.donutHole}>
                      <div style={styles.donutBig}>₹{totalExpenses.toLocaleString("en-IN")}</div>
                      <div style={styles.donutSmall}>Spent</div>
                    </div>
                  </div>
                </div>

                <div style={styles.breakdownList}>
                  <div style={styles.barRow}>
                    <div style={styles.barMeta}>
                      <span style={{ color: "#38bdf8", fontWeight: 700 }}>Needs ({needsPct}%)</span>
                      <span>₹{catTotals.needs.toLocaleString("en-IN")}</span>
                    </div>
                    <div style={styles.barTrack}>
                      <div style={{ ...styles.barFill, width: `${needsPct}%`, background: "#38bdf8" }} />
                    </div>
                  </div>

                  <div style={styles.barRow}>
                    <div style={styles.barMeta}>
                      <span style={{ color: "#fb7185", fontWeight: 700 }}>Wants ({wantsPct}%)</span>
                      <span>₹{catTotals.wants.toLocaleString("en-IN")}</span>
                    </div>
                    <div style={styles.barTrack}>
                      <div style={{ ...styles.barFill, width: `${wantsPct}%`, background: "#f43f5e" }} />
                    </div>
                  </div>

                  <div style={styles.barRow}>
                    <div style={styles.barMeta}>
                      <span style={{ color: "#c084fc", fontWeight: 700 }}>Bills ({billsPct}%)</span>
                      <span>₹{catTotals.bills.toLocaleString("en-IN")}</span>
                    </div>
                    <div style={styles.barTrack}>
                      <div style={{ ...styles.barFill, width: `${billsPct}%`, background: "#a855f7" }} />
                    </div>
                  </div>
                </div>
              </div>
            </section>
          )}

          {/* 3. GOAL SETTING SECTION */}
          {showGoals && (
            <section style={styles.sectionCard}>
              <div style={styles.sectionHeader}>
                <div>
                  <h2 style={styles.sectionTitle}>🎯 Goal Setting &amp; Risk Guardrails</h2>
                  <p style={styles.sectionDesc}>
                    Tune salary, emergency reserve, target goal, horizon, and risk appetite.
                  </p>
                </div>
              </div>

              <div style={styles.formGrid}>
                <div style={styles.field}>
                  <label style={styles.label}>Goal Name</label>
                  <input
                    type="text"
                    value={goalName}
                    onChange={(e) => setGoalName(e.target.value)}
                    style={styles.inputDark}
                  />
                </div>
                <div style={styles.field}>
                  <label style={styles.label}>Target Goal Amount (₹)</label>
                  <input
                    type="number"
                    value={targetAmount}
                    onChange={(e) => setTargetAmount(e.target.value)}
                    style={styles.inputDark}
                  />
                </div>
                <div style={styles.field}>
                  <label style={styles.label}>Monthly Salary (₹)</label>
                  <input
                    type="number"
                    value={salary}
                    onChange={(e) => setSalary(e.target.value)}
                    style={styles.inputDark}
                  />
                </div>
                <div style={styles.field}>
                  <label style={styles.label}>Emergency Buffer (%)</label>
                  <input
                    type="number"
                    value={bufferPct}
                    onChange={(e) => setBufferPct(e.target.value)}
                    style={styles.inputDark}
                  />
                </div>
                <div style={styles.field}>
                  <label style={styles.label}>Horizon (Years)</label>
                  <input
                    type="number"
                    step="0.5"
                    value={years}
                    onChange={(e) => setYears(e.target.value)}
                    style={styles.inputDark}
                  />
                </div>
                <div style={styles.field}>
                  <label style={styles.label}>Risk Appetite</label>
                  <select
                    value={risk}
                    onChange={(e) => setRisk(e.target.value)}
                    style={styles.inputDark}
                  >
                    <option value="safe">Safe</option>
                    <option value="moderate">Moderate</option>
                    <option value="high_risk">High Risk</option>
                  </select>
                </div>
              </div>

              <div style={styles.cryptoToggleRow}>
                <label style={styles.checkLabel}>
                  <input
                    type="checkbox"
                    checked={includeCrypto}
                    onChange={(e) => setIncludeCrypto(e.target.checked)}
                  />
                  <span>Include Crypto ideas (BTC / ETH / SOL) when eligible</span>
                </label>
              </div>
            </section>
          )}
        </main>

        {/* RIGHT PANEL: Allocations, Live Quotes & AI Explanation */}
        <aside style={styles.rightPanel}>
          <div style={styles.copilotCard}>
            <div style={styles.copilotHeader}>
              <h2 style={styles.copilotTitle}>✦ AI Copilot Plan</h2>
              <button type="button" onClick={runCopilot} style={styles.btnSkySm}>
                {loading ? "Syncing..." : "Refresh"}
              </button>
            </div>

            {error && <div style={styles.infoBanner}>{error}</div>}

            {result?.plan?.guardrail_triggered && (
              <div style={styles.warnBanner}>{result.plan.guardrail_message}</div>
            )}

            <div style={styles.surplusBanner}>
              <span>Investable Surplus</span>
              <strong>₹{surplus.toLocaleString("en-IN")}</strong>
            </div>

            {result?.plan?.allocations && (
              <div style={styles.allocStack}>
                {result.plan.allocations.map((a, idx) => (
                  <div key={idx} style={styles.allocBox}>
                    <div style={styles.allocTop}>
                      <span>
                        {a.asset_class} ({a.percentage}%)
                      </span>
                      <span style={{ color: "#34d399" }}>
                        ₹{Number(a.allocated_amount).toLocaleString("en-IN")}
                      </span>
                    </div>
                    <div style={styles.allocExamples}>{(a.examples || []).join(" · ")}</div>
                  </div>
                ))}
              </div>
            )}

            {result?.live_quotes && result.live_quotes.length > 0 && (
              <div style={styles.quotesBlock}>
                <div style={styles.subHeading}>Live Market Snapshots</div>
                <div style={styles.chipsWrap}>
                  {result.live_quotes.map((q, i) => (
                    <div key={i} style={styles.quotePill}>
                      <span>{q.asset}:</span>{" "}
                      <strong>{q.price !== null ? `${q.currency} ${q.price}` : "N/A"}</strong>
                      {q.change_1mo_pct !== null && (
                        <span
                          style={{
                            marginLeft: 6,
                            color: q.change_1mo_pct >= 0 ? "#34d399" : "#fb7185",
                          }}
                        >
                          ({q.change_1mo_pct}%)
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div style={styles.aiBlock}>
              <div style={styles.subHeading}>AI Explanation &amp; Note Insights</div>
              <div style={styles.aiText}>
                {result?.ai_explanation ||
                  "Add or edit expenses and notes to generate tailored AI guidance."}
              </div>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}

function catBadgeStyle(cat) {
  const map = {
    needs: { bg: "rgba(56, 189, 248, 0.16)", color: "#38bdf8" },
    wants: { bg: "rgba(244, 63, 94, 0.16)", color: "#fb7185" },
    bills: { bg: "rgba(168, 85, 247, 0.16)", color: "#c084fc" },
  };
  const chosen = map[cat] || map.wants;
  return {
    fontSize: 11,
    fontWeight: 700,
    textTransform: "uppercase",
    padding: "3px 8px",
    borderRadius: 999,
    background: chosen.bg,
    color: chosen.color,
  };
}

const styles = {
  shell: {
    minHeight: "100vh",
    padding: "20px 24px 40px",
    maxWidth: 1440,
    margin: "0 auto",
  },
  topbar: {
    display: "flex",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 14,
    padding: "14px 20px",
    borderRadius: 18,
    background: "linear-gradient(90deg, rgba(15,23,42,0.92), rgba(30,27,75,0.88))",
    border: "1px solid rgba(129, 140, 248, 0.25)",
    boxShadow: "0 12px 30px rgba(0, 0, 0, 0.35)",
    marginBottom: 22,
  },
  brandGroup: { display: "flex", alignItems: "center", gap: 12 },
  brandIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    display: "grid",
    placeItems: "center",
    fontSize: 18,
    fontWeight: 800,
    color: "#06101f",
    background: "linear-gradient(135deg, #38bdf8, #34d399, #c084fc)",
  },
  brandName: { fontSize: 18, fontWeight: 800, letterSpacing: "-0.02em" },
  brandTag: { fontSize: 12, color: "#94a3b8" },
  navGroup: { display: "flex", flexWrap: "wrap", gap: 8 },
  navBtn: {
    padding: "9px 15px",
    borderRadius: 11,
    border: "1px solid rgba(148,163,184,0.2)",
    background: "rgba(15,23,42,0.65)",
    color: "#cbd5e1",
    fontWeight: 600,
    fontSize: 13,
    cursor: "pointer",
  },
  navBtnActive: {
    padding: "9px 15px",
    borderRadius: 11,
    border: "1px solid transparent",
    background: "linear-gradient(135deg, #0ea5e9, #8b5cf6)",
    color: "#ffffff",
    fontWeight: 700,
    fontSize: 13,
    cursor: "pointer",
    boxShadow: "0 6px 18px rgba(139, 92, 246, 0.35)",
  },
  topBadge: {
    display: "flex",
    alignItems: "center",
    gap: 8,
    padding: "8px 14px",
    borderRadius: 999,
    background: "rgba(16, 185, 129, 0.14)",
    border: "1px solid rgba(52, 211, 153, 0.35)",
    color: "#6ee7b7",
    fontWeight: 700,
    fontSize: 13,
  },
  pulseDot: {
    width: 8,
    height: 8,
    borderRadius: "50%",
    background: "#34d399",
  },
  workspace: {
    display: "grid",
    gridTemplateColumns: "270px minmax(0, 1.45fr) 340px",
    gap: 20,
    alignItems: "start",
  },
  leftRail: { display: "flex", flexDirection: "column", gap: 16 },
  railCard: {
    background: "rgba(15, 23, 42, 0.85)",
    border: "1px solid rgba(148, 163, 184, 0.16)",
    borderRadius: 16,
    padding: 16,
    display: "flex",
    flexDirection: "column",
    gap: 10,
  },
  railCardColorful: {
    background: "linear-gradient(160deg, rgba(16,185,129,0.14), rgba(14,165,233,0.12) 55%, rgba(15,23,42,0.92))",
    border: "1px solid rgba(52, 211, 153, 0.3)",
    borderRadius: 16,
    padding: 16,
    display: "flex",
    flexDirection: "column",
    gap: 10,
  },
  railHeading: { fontSize: 13, fontWeight: 800, color: "#e2e8f0", letterSpacing: "0.02em" },
  sideStack: { display: "flex", flexDirection: "column", gap: 6 },
  sideBtn: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    padding: "10px 12px",
    borderRadius: 10,
    border: "1px solid rgba(148,163,184,0.14)",
    background: "rgba(30, 41, 59, 0.55)",
    color: "#cbd5e1",
    fontSize: 13,
    fontWeight: 600,
    cursor: "pointer",
  },
  sideBtnActive: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    padding: "10px 12px",
    borderRadius: 10,
    border: "1px solid rgba(56,189,248,0.5)",
    background: "linear-gradient(90deg, rgba(14,165,233,0.35), rgba(168,85,247,0.35))",
    color: "#ffffff",
    fontSize: 13,
    fontWeight: 700,
    cursor: "pointer",
  },
  arrow: { fontSize: 14, opacity: 0.85 },
  twoCol: { display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 },
  inputDark: {
    width: "100%",
    padding: "9px 11px",
    borderRadius: 10,
    border: "1px solid rgba(148,163,184,0.22)",
    background: "#090f1d",
    color: "#f8fafc",
    fontSize: 13,
    outline: "none",
  },
  btnEmerald: {
    padding: "10px 14px",
    borderRadius: 10,
    border: "none",
    background: "linear-gradient(135deg, #10b981, #06b6d4)",
    color: "#04121c",
    fontWeight: 800,
    fontSize: 13,
    cursor: "pointer",
  },
  btnEmeraldSm: {
    padding: "7px 12px",
    borderRadius: 8,
    border: "none",
    background: "#10b981",
    color: "#04121c",
    fontWeight: 700,
    fontSize: 12,
    cursor: "pointer",
  },
  btnViolet: {
    padding: "10px 15px",
    borderRadius: 10,
    border: "none",
    background: "linear-gradient(135deg, #a855f7, #ec4899)",
    color: "#ffffff",
    fontWeight: 700,
    fontSize: 13,
    cursor: "pointer",
    whiteSpace: "nowrap",
  },
  btnSkySm: {
    padding: "6px 12px",
    borderRadius: 8,
    border: "1px solid rgba(56,189,248,0.4)",
    background: "rgba(14,165,233,0.2)",
    color: "#7dd3fc",
    fontWeight: 700,
    fontSize: 12,
    cursor: "pointer",
  },
  goalPreviewTitle: { fontSize: 14, fontWeight: 700, color: "#f8fafc" },
  goalPreviewSub: { fontSize: 12, color: "#94a3b8" },
  progressTrack: {
    height: 9,
    borderRadius: 999,
    background: "#1e293b",
    overflow: "hidden",
  },
  progressFill: {
    height: "100%",
    borderRadius: 999,
    background: "linear-gradient(90deg, #38bdf8, #34d399, #f59e0b)",
  },
  goalFoot: { fontSize: 12, color: "#6ee7b7", fontWeight: 600 },
  centerStage: { display: "flex", flexDirection: "column", gap: 18 },
  heroBanner: {
    display: "flex",
    flexWrap: "wrap",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 16,
    padding: 22,
    borderRadius: 20,
    background: "linear-gradient(125deg, rgba(14,165,233,0.2), rgba(168,85,247,0.18) 55%, rgba(15,23,42,0.92))",
    border: "1px solid rgba(168, 85, 247, 0.3)",
  },
  heroPill: {
    display: "inline-block",
    fontSize: 11,
    fontWeight: 800,
    letterSpacing: "0.06em",
    padding: "4px 10px",
    borderRadius: 999,
    background: "rgba(56, 189, 248, 0.2)",
    color: "#7dd3fc",
    marginBottom: 8,
  },
  heroTitle: { fontSize: 28, fontWeight: 900, letterSpacing: "-0.02em" },
  heroSub: { fontSize: 13, color: "#cbd5e1", marginTop: 4 },
  heroStats: { display: "flex", flexWrap: "wrap", gap: 10 },
  statBoxPink: {
    padding: "10px 14px",
    borderRadius: 12,
    background: "rgba(244, 63, 94, 0.14)",
    border: "1px solid rgba(251, 113, 133, 0.35)",
    display: "flex",
    flexDirection: "column",
  },
  statBoxCyan: {
    padding: "10px 14px",
    borderRadius: 12,
    background: "rgba(14, 165, 233, 0.14)",
    border: "1px solid rgba(56, 189, 248, 0.35)",
    display: "flex",
    flexDirection: "column",
  },
  statBoxAmber: {
    padding: "10px 14px",
    borderRadius: 12,
    background: "rgba(245, 158, 11, 0.14)",
    border: "1px solid rgba(251, 191, 36, 0.35)",
    display: "flex",
    flexDirection: "column",
  },
  statLabel: { fontSize: 11, color: "#cbd5e1" },
  statNum: { fontSize: 17, fontWeight: 800, color: "#ffffff", marginTop: 2 },
  sectionCard: {
    background: "rgba(15, 23, 42, 0.88)",
    border: "1px solid rgba(148, 163, 184, 0.16)",
    borderRadius: 20,
    padding: 22,
  },
  sectionHeader: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: 12,
    marginBottom: 16,
  },
  sectionTitle: { fontSize: 19, fontWeight: 800, color: "#f8fafc" },
  sectionDesc: { fontSize: 13, color: "#94a3b8", marginTop: 3 },
  countChip: {
    padding: "5px 11px",
    borderRadius: 999,
    background: "rgba(168, 85, 247, 0.18)",
    color: "#e9d5ff",
    fontSize: 12,
    fontWeight: 700,
  },
  cyanChip: {
    padding: "6px 12px",
    borderRadius: 999,
    background: "rgba(56, 189, 248, 0.16)",
    color: "#7dd3fc",
    fontSize: 12,
    fontWeight: 700,
  },
  nlBox: { display: "flex", gap: 10, marginBottom: 18 },
  nlInput: {
    flex: 1,
    padding: "11px 14px",
    borderRadius: 11,
    border: "1px solid rgba(168, 85, 247, 0.35)",
    background: "#090f1d",
    color: "#f8fafc",
    fontSize: 13,
    outline: "none",
  },
  dayGroups: { display: "flex", flexDirection: "column", gap: 16 },
  dayBlock: {
    padding: 14,
    borderRadius: 14,
    background: "rgba(9, 15, 29, 0.72)",
    border: "1px solid rgba(148, 163, 184, 0.12)",
  },
  dayHeader: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 10,
    paddingBottom: 6,
    borderBottom: "1px solid rgba(148, 163, 184, 0.12)",
  },
  dayTitle: { fontSize: 12, fontWeight: 800, color: "#7dd3fc", textTransform: "uppercase" },
  dayTotal: { fontSize: 12, fontWeight: 700, color: "#cbd5e1" },
  logCard: {
    padding: "10px 12px",
    borderRadius: 11,
    background: "rgba(30, 41, 59, 0.45)",
    marginBottom: 8,
  },
  logTop: { display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 },
  logLeft: { display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" },
  logRight: { display: "flex", alignItems: "center", gap: 8 },
  logTitle: { fontSize: 14, fontWeight: 700, color: "#f8fafc" },
  logAmt: { fontSize: 14, fontWeight: 800, color: "#34d399" },
  logNote: { fontSize: 12, color: "#cbd5e1", fontStyle: "italic", marginTop: 5 },
  iconBtn: {
    border: "none",
    background: "rgba(56,189,248,0.16)",
    color: "#7dd3fc",
    borderRadius: 7,
    padding: "3px 8px",
    cursor: "pointer",
    fontSize: 12,
  },
  iconBtnDanger: {
    border: "none",
    background: "rgba(244,63,94,0.16)",
    color: "#fda4af",
    borderRadius: 7,
    padding: "3px 8px",
    cursor: "pointer",
    fontSize: 12,
  },
  editGrid: { display: "grid", gridTemplateColumns: "110px 1fr auto", gap: 8 },
  analyticsGrid: {
    display: "grid",
    gridTemplateColumns: "180px 1fr",
    gap: 24,
    alignItems: "center",
  },
  donutWrap: { display: "grid", placeItems: "center" },
  donutRing: {
    width: 156,
    height: 156,
    borderRadius: "50%",
    display: "grid",
    placeItems: "center",
    padding: 14,
  },
  donutHole: {
    width: "100%",
    height: "100%",
    borderRadius: "50%",
    background: "#0b1222",
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
  },
  donutBig: { fontSize: 16, fontWeight: 900, color: "#f8fafc" },
  donutSmall: { fontSize: 11, color: "#94a3b8" },
  breakdownList: { display: "flex", flexDirection: "column", gap: 14 },
  barRow: { display: "flex", flexDirection: "column", gap: 6 },
  barMeta: { display: "flex", justifyContent: "space-between", fontSize: 13 },
  barTrack: { height: 10, borderRadius: 999, background: "#1e293b", overflow: "hidden" },
  barFill: { height: "100%", borderRadius: 999 },
  formGrid: { display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 14 },
  field: { display: "flex", flexDirection: "column", gap: 6 },
  label: { fontSize: 12, fontWeight: 700, color: "#cbd5e1" },
  cryptoToggleRow: { marginTop: 14 },
  checkLabel: {
    display: "flex",
    alignItems: "center",
    gap: 8,
    fontSize: 13,
    color: "#e2e8f0",
    cursor: "pointer",
  },
  rightPanel: { position: "sticky", top: 18 },
  copilotCard: {
    background: "linear-gradient(175deg, rgba(15,23,42,0.94), rgba(17,24,39,0.96))",
    border: "1px solid rgba(56, 189, 248, 0.28)",
    borderRadius: 20,
    padding: 20,
    display: "flex",
    flexDirection: "column",
    gap: 14,
  },
  copilotHeader: { display: "flex", justifyContent: "space-between", alignItems: "center" },
  copilotTitle: { fontSize: 18, fontWeight: 800, color: "#7dd3fc" },
  surplusBanner: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    padding: "12px 14px",
    borderRadius: 12,
    background: "linear-gradient(90deg, rgba(16,185,129,0.18), rgba(14,165,233,0.18))",
    border: "1px solid rgba(52, 211, 153, 0.35)",
    fontSize: 14,
  },
  warnBanner: {
    padding: "10px 12px",
    borderRadius: 10,
    background: "rgba(245, 158, 11, 0.16)",
    border: "1px solid rgba(251, 191, 36, 0.4)",
    color: "#fde68a",
    fontSize: 12,
  },
  infoBanner: {
    padding: "10px 12px",
    borderRadius: 10,
    background: "rgba(56, 189, 248, 0.14)",
    border: "1px solid rgba(56, 189, 248, 0.35)",
    color: "#bae6fd",
    fontSize: 12,
  },
  allocStack: { display: "flex", flexDirection: "column", gap: 8 },
  allocBox: {
    padding: "10px 12px",
    borderRadius: 12,
    background: "#090f1d",
    borderLeft: "3px solid #38bdf8",
  },
  allocTop: { display: "flex", justifyContent: "space-between", fontSize: 13, fontWeight: 700 },
  allocExamples: { fontSize: 11, color: "#94a3b8", marginTop: 3 },
  quotesBlock: { display: "flex", flexDirection: "column", gap: 8 },
  subHeading: { fontSize: 12, fontWeight: 800, color: "#cbd5e1", textTransform: "uppercase" },
  chipsWrap: { display: "flex", flexWrap: "wrap", gap: 6 },
  quotePill: {
    padding: "6px 10px",
    borderRadius: 9,
    background: "#090f1d",
    border: "1px solid rgba(148,163,184,0.2)",
    fontSize: 11,
  },
  aiBlock: { display: "flex", flexDirection: "column", gap: 8 },
  aiText: {
    padding: 12,
    borderRadius: 12,
    background: "rgba(16, 185, 129, 0.08)",
    border: "1px solid rgba(52, 211, 153, 0.25)",
    fontSize: 12,
    lineHeight: 1.55,
    color: "#e2e8f0",
    whiteSpace: "pre-line",
  },
};