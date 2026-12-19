import { useState, useEffect } from "react";
import "./CanteenDashboard.css";

const menuItems = [
  { name: "Masala Dosa", demand: 90 },
  { name: "Veg Meals", demand: 75 },
  { name: "Fried Rice", demand: 60 },
  { name: "Sandwich", demand: 45 },
];

function CanteenDashboard({ onBack }) {
  const [yes, setYes] = useState(0);
  const [maybe, setMaybe] = useState(0);
  const [no, setNo] = useState(0);
  const [mealCounts, setMealCounts] = useState(null);
  const [mlPredictedDemand, setMlPredictedDemand] = useState(null);
  const [mealPredictions, setMealPredictions] = useState(null);
  const [mlPredictionError, setMlPredictionError] = useState("");
  const [loadingSummary, setLoadingSummary] = useState(true);
  const [summaryError, setSummaryError] = useState("");
  const [mealsSold, setMealsSold] = useState("");
  const [leftovers, setLeftovers] = useState("");
  const [saved, setSaved] = useState(false);

  const [history, setHistory] = useState([]);
  const [loadingHistory, setLoadingHistory] = useState(true);

  useEffect(() => {
    async function loadDemandSummary() {
      try {
        const response = await fetch("http://127.0.0.1:8000/demand-summary");

        if (!response.ok) {
          throw new Error("Failed to load student responses.");
        }

        const data = await response.json();

        setYes(data.yes);
        setMaybe(data.maybe);
        setNo(data.no);
        setMealCounts(data.by_meal_type);
        setSummaryError("");
      } catch (error) {
        console.error("Dashboard loading error:", error);
        setSummaryError("Could not load student responses.");
      } finally {
        setLoadingSummary(false);
      }
    }

    loadDemandSummary();

    const refreshInterval = setInterval(loadDemandSummary, 10000);

    return () => clearInterval(refreshInterval);
  }, []);

  // Fetch ML predictions separately for all four meals

  useEffect(() => {
    if (loadingSummary || !mealCounts) return;
    let cancelled = false;
    const getMLPrediction = async () => {
      try {
        setMlPredictionError("");

        const mealTypes = ["breakfast", "lunch", "snacks", "dinner"];

        const predictions = await Promise.all(
          mealTypes.map(async (meal) => {
            const counts = mealCounts[meal];

            // No responses means no estimated demand
            if (counts.yes + counts.maybe + counts.no === 0) {
              return 0;
            }

            const response = await fetch(
              "http://127.0.0.1:8000/predict-demand",
              {
                method: "POST",
                headers: {
                  "Content-Type": "application/json",
                },
                body: JSON.stringify({
                  yes_count: counts.yes,
                  maybe_count: counts.maybe,
                  no_count: counts.no,
                  meal_type: meal,
                }),
              },
            );

            if (!response.ok) {
              throw new Error(`Prediction failed for ${meal}`);
            }

            const result = await response.json();

            return result.predicted_demand;
          }),
        );

        // Add all four meal predictions
        // Store individual meal predictions
        const individualPredictions = {
          breakfast: predictions[0],
          lunch: predictions[1],
          snacks: predictions[2],
          dinner: predictions[3],
        };

        // Calculate total recommended meals
        const totalDemand = predictions.reduce((sum, value) => sum + value, 0);

        if (!cancelled) {
          setMealPredictions(individualPredictions);
          setMlPredictedDemand(totalDemand);
        }
      } catch (error) {
        console.error("ML Prediction Error:", error);
        if (!cancelled) {
          setMlPredictionError(error.message);
          setMlPredictedDemand(null);
        }
      }
    };

    getMLPrediction();
    return () => {
      cancelled = true;
    };
  }, [mealCounts, loadingSummary]);

  useEffect(() => {
    async function loadCanteenHistory() {
      try {
        const response = await fetch("http://127.0.0.1:8000/canteen-results");

        if (!response.ok) {
          throw new Error("Failed to load canteen history.");
        }

        const data = await response.json();
        setHistory(data);
      } catch (error) {
        console.error("History loading error:", error);
      } finally {
        setLoadingHistory(false);
      }
    }

    loadCanteenHistory();
  }, []);

  // Demo estimate: definite interest plus half of "Maybe" responses.

  // Get only today's canteen records for the dashboard

  // Get only today's canteen records
  const today = new Date();

  const todayDate = [
    today.getFullYear(),
    String(today.getMonth() + 1).padStart(2, "0"),
    String(today.getDate()).padStart(2, "0"),
  ].join("-");

  const todayHistory = history.filter(
    (record) => String(record.record_date).slice(0, 10) === todayDate,
  );
  const predictedDemand = Math.round(yes + maybe * 0.5);
  const totalResponses = yes + maybe + no;
  const totalPrepared = todayHistory.reduce(
    (sum, record) => sum + record.meals_prepared,
    0,
  );

  const totalSold = todayHistory.reduce(
    (sum, record) => sum + record.meals_sold,
    0,
  );
  const salesPercentage =
    totalPrepared > 0 ? ((totalSold / totalPrepared) * 100).toFixed(1) : "0.0";
  const totalLeftovers = todayHistory.reduce(
    (sum, record) => sum + record.leftovers,
    0,
  );
  const validWasteRecords = todayHistory.filter(
    (record) => record.meals_prepared > 0,
  );

  const highestWasteRecord =
    validWasteRecords.length > 0
      ? validWasteRecords.reduce((highest, record) =>
          record.leftovers / record.meals_prepared >
          highest.leftovers / highest.meals_prepared
            ? record
            : highest,
        )
      : null;
  const wastePercentage =
    totalPrepared > 0
      ? ((totalLeftovers / totalPrepared) * 100).toFixed(1)
      : "0.0";

  const wasteAlert =
    Number(wastePercentage) > 30
      ? "High food waste! Consider reducing food preparation."
      : "Food waste is under control.";

  const preparationRecommendation =
    Number(wastePercentage) > 30
      ? "Reduce food preparation. A significant amount of food is being wasted."
      : "Current food preparation levels are acceptable.";

  const maxDemand = Math.max(...menuItems.map((item) => item.demand));

  async function handleSave(event) {
    event.preventDefault();

    if (mealsSold === "" || leftovers === "") {
      alert("Please enter both meals sold and leftover meals.");
      return;
    }

    const prepared = Number(mealsSold);
    const sold = prepared - Number(leftovers);
    const leftoverCount = Number(leftovers);

    if (
      !Number.isInteger(prepared) ||
      !Number.isInteger(leftoverCount) ||
      prepared < 0 ||
      leftoverCount < 0
    ) {
      alert("Please enter valid whole numbers.");
      return;
    }

    if (leftoverCount > prepared) {
      alert("Leftovers cannot exceed meals prepared.");
      return;
    }

    try {
      const response = await fetch("http://127.0.0.1:8000/canteen-results", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          meals_prepared: prepared,
          meals_sold: sold,
          leftovers: leftoverCount,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.detail || "Could not save results.");
      }

      setSaved(true);

      // Refresh history after saving
      try {
        const historyResponse = await fetch(
          "http://127.0.0.1:8000/canteen-results",
        );

        if (historyResponse.ok) {
          const updatedHistory = await historyResponse.json();
          setHistory(updatedHistory);
        }
      } catch (historyError) {
        console.error("Could not refresh history:", historyError);
      }

      alert("Canteen results saved successfully!");
    } catch (error) {
      console.error("Saving results error:", error);
      alert(error.message);
    }
  }

  return (
    <main className="canteen-page">
      <header className="canteen-navbar">
        <button type="button" className="canteen-logo" onClick={onBack}>
          Campus<span>Pulse</span>
        </button>
        <div className="canteen-nav-right">
          <span className="staff-label">STAFF DASHBOARD</span>
          <button
            type="button"
            className="canteen-back-button"
            onClick={onBack}
          >
            Back to community
          </button>
        </div>
      </header>

      <div className="canteen-container">
        <section className="canteen-heading">
          <p className="canteen-eyebrow">CAMPUS FOOD INTELLIGENCE</p>
          <h1>Canteen overview</h1>
          <p>
            Understand student demand, track meals, and learn from daily
            results.
          </p>
        </section>

        <div className="canteen-demo-notice">
          <strong>Live student responses</strong>
          <span>
            Response counts come from today's saved questionnaire submissions.
            Menu demand values are still demo estimates.
          </span>
        </div>
        {/* Today's AI Meal Preparation Recommendation */}
        <section className="meal-preparation-card">
          <div className="meal-preparation-heading">
            <span>AI RECOMMENDATION</span>
            <h2>How Much Food Should We Prepare Today?</h2>
            <p>Based on today's student questionnaire responses.</p>
          </div>

          <div className="recommended-total">
            <span>Total Meals to Prepare</span>
            <h1>
              {mlPredictedDemand !== null
                ? Math.round(mlPredictedDemand)
                : "--"}
            </h1>
            <p>Recommended meals for today</p>
          </div>

          <div className="meal-recommendation-grid">
            {["breakfast", "lunch", "snacks", "dinner"].map((meal) => (
              <div className="meal-recommendation-item" key={meal}>
                <span>{meal.charAt(0).toUpperCase() + meal.slice(1)}</span>
                <strong>
                  {mealPredictions ? Math.round(mealPredictions[meal]) : "--"}
                </strong>
                <small>Meals</small>
              </div>
            ))}
          </div>
        </section>

        {loadingSummary && <p>Loading student responses...</p>}

        {summaryError && (
          <p role="alert" style={{ color: "red" }}>
            {summaryError}
          </p>
        )}

        <section className="canteen-stats">
          <article className="canteen-stat">
            <div className="stat-top">
              <span>Predicted demand</span>
              <span className="stat-icon">✳</span>
            </div>
            <strong>
              {mlPredictedDemand !== null
                ? mlPredictedDemand
                : loadingSummary
                  ? "Loading..."
                  : "Unavailable"}
            </strong>
            <small>Estimated meals needed</small>
          </article>

          <article className="canteen-stat">
            <div className="stat-top">
              <span>Student responses</span>
              <span className="stat-icon">♧</span>
            </div>
            {mlPredictionError && (
              <p className="error-message">
                ML prediction unavailable: {mlPredictionError}
              </p>
            )}
            <strong>{totalResponses}</strong>
            <small>Responses received today</small>
          </article>
        </section>

        <section className="canteen-panel performance-panel">
          <div className="panel-heading">
            <div>
              <p className="canteen-eyebrow">DATABASE ANALYTICS</p>
              <h2>Overall Canteen Performance</h2>
              <p className="panel-description">
                Summary of all saved daily records.
              </p>
            </div>
          </div>

          <div className="performance-grid">
            <article className="performance-card">
              <span>Total meals prepared</span>
              <strong>{totalPrepared}</strong>
            </article>

            <article className="performance-card">
              <span>Total meals sold</span>
              <strong>{totalSold}</strong>
            </article>
            <article className="performance-card">
              <span>Meal sales percentage</span>
              <strong>{salesPercentage}%</strong>
            </article>
            <article className="performance-card">
              <span>Total leftovers</span>
              <strong>{totalLeftovers}</strong>
            </article>
            <article className="performance-card">
              <span>Food waste percentage</span>
              <strong>{wastePercentage}%</strong>
            </article>
            <article className="performance-card">
              <span>Highest food waste day</span>

              {highestWasteRecord ? (
                <>
                  <strong>
                    {new Date(
                      highestWasteRecord.record_date + "T00:00:00",
                    ).toLocaleDateString()}
                  </strong>

                  <span>
                    {(
                      (highestWasteRecord.leftovers /
                        highestWasteRecord.meals_prepared) *
                      100
                    ).toFixed(1)}
                    % food waste
                  </span>
                </>
              ) : (
                <strong> No data </strong>
              )}
            </article>
          </div>

          {Number(wastePercentage) > 30 && (
            <>
              <div className="waste-alert high-waste">
                <strong>⚠️ Food Waste Alert</strong>

                <p>{wasteAlert}</p>
              </div>

              <div className="preparation-recommendation">
                <p className="canteen-eyebrow">SMART RECOMMENDATION</p>

                <h3>Food Preparation Advice</h3>

                <p>{preparationRecommendation}</p>
              </div>
            </>
          )}

          {Number(wastePercentage) > 30 && (
            <div className="preparation-recommendation">
              <p className="canteen-eyebrow">SMART RECOMMENDATION</p>
              <h3>Food Preparation Advice</h3>
              <p>{preparationRecommendation}</p>
            </div>
          )}
        </section>

        <div className="canteen-main-grid">
          <section className="canteen-panel">
            <div className="panel-heading">
              <div>
                <p className="canteen-eyebrow">STUDENT CHECK-IN</p>
                <h2>Response breakdown</h2>
              </div>
            </div>

            <div className="response-row">
              <div>
                <span>Yes, definitely</span>
                <strong>{yes}</strong>
              </div>
              <div className="response-track">
                <div
                  className="response-fill yes-fill"
                  style={{
                    width: `${totalResponses ? (yes / totalResponses) * 100 : 0}%`,
                  }}
                />
              </div>
            </div>

            <div className="response-row">
              <div>
                <span>Maybe</span>
                <strong>{maybe}</strong>
              </div>
              <div className="response-track">
                <div
                  className="response-fill maybe-fill"
                  style={{
                    width: `${totalResponses ? (maybe / totalResponses) * 100 : 0}%`,
                  }}
                />
              </div>
            </div>

            <div className="response-row">
              <div>
                <span>No, eating elsewhere</span>
                <strong>{no}</strong>
              </div>
              <div className="response-track">
                <div
                  className="response-fill no-fill"
                  style={{
                    width: `${totalResponses ? (no / totalResponses) * 100 : 0}%`,
                  }}
                />
              </div>
            </div>

            <p className="panel-note">
              The estimate counts each “Yes” as one meal and each “Maybe” as
              half a meal. This is a simple demo rule, not a trained ML model.
            </p>
          </section>

          <section className="canteen-panel">
            <div className="panel-heading">
              <div>
                <p className="canteen-eyebrow">MENU PLANNING</p>
                <h2>Estimated meal interest</h2>
              </div>
            </div>

            <div className="menu-demand-list">
              {menuItems.map((item) => (
                <div className="menu-demand-item" key={item.name}>
                  <div className="menu-demand-label">
                    <span>{item.name}</span>
                    <strong>{item.demand}</strong>
                  </div>
                  <div className="response-track">
                    <div
                      className="response-fill menu-fill"
                      style={{ width: `${(item.demand / maxDemand) * 100}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>

            <p className="panel-note">
              Menu values are sample estimates for demonstration only.
            </p>
          </section>
        </div>

        <section className="canteen-panel actual-results-panel">
          <div className="panel-heading">
            <div>
              <p className="canteen-eyebrow">END-OF-DAY RECORD</p>
              <h2>Record actual results</h2>
              <p className="panel-description">
                Enter the number of meals prepared and sold, plus the number
                left over.
              </p>
            </div>
          </div>

          <form className="actual-results-form" onSubmit={handleSave}>
            <div className="actual-input-group">
              <label htmlFor="meals-sold">Meals prepared</label>
              <input
                id="meals-sold"
                type="number"
                min="0"
                step="1"
                value={mealsSold}
                onChange={(event) => {
                  setMealsSold(event.target.value);
                  setSaved(false);
                }}
                placeholder="e.g. 300"
                required
              />
            </div>

            <div className="actual-input-group">
              <label htmlFor="leftovers">Leftover meals</label>
              <input
                id="leftovers"
                type="number"
                min="0"
                step="1"
                value={leftovers}
                onChange={(event) => {
                  setLeftovers(event.target.value);
                  setSaved(false);
                }}
                placeholder="e.g. 18"
                required
              />
            </div>

            <button type="submit" className="canteen-save-button">
              Save daily results
            </button>
          </form>

          {saved && (
            <p className="results-success">
              ✓ Daily results saved successfully to the database.
            </p>
          )}

          {saved && (
            <div className="results-comparison">
              <div>
                <span>Predicted demand</span>
                <strong>{predictedDemand}</strong>
              </div>
              <div>
                <span>Meals prepared</span>
                <strong>{mealsSold}</strong>
              </div>
              <div>
                <span>Leftover meals entered</span>
                <strong>{leftovers}</strong>
              </div>
            </div>
          )}

          <p className="panel-note">
            Daily preparation, sales, and leftover records are saved securely in
            the CampusPulse database.
          </p>
        </section>
        {/* DAILY RESULTS HISTORY */}
        <section className="canteen-panel history-section">
          <div className="panel-heading">
            <div>
              <p className="canteen-eyebrow">SAVED RECORDS</p>
              <h2>Daily Results History</h2>
            </div>
          </div>

          {loadingHistory ? (
            <p>Loading saved records...</p>
          ) : history.length === 0 ? (
            <p>No saved records yet.</p>
          ) : (
            <div className="history-list">
              {history.map((record) => (
                <div className="history-card" key={record.id}>
                  <h3>
                    {new Date(
                      record.record_date + "T00:00:00",
                    ).toLocaleDateString()}
                  </h3>

                  <p>Meals prepared: {record.meals_prepared}</p>
                  <p>Meals sold: {record.meals_sold}</p>
                  <p>Leftovers: {record.leftovers}</p>
                  <p>
                    Waste percentage:{" "}
                    {record.meals_prepared > 0
                      ? (
                          (record.leftovers / record.meals_prepared) *
                          100
                        ).toFixed(1)
                      : "0.0"}
                    %
                  </p>
                </div>
              ))}
            </div>
          )}
        </section>
        <section className="canteen-panel">
          <div className="panel-heading">
            <div>
              <p className="canteen-eyebrow">WASTE ANALYSIS</p>
              <h2>Daily Food Waste</h2>
              <p className="panel-description">
                Compare leftover meals across saved records.
              </p>
            </div>
          </div>

          {history.length === 0 ? (
            <p>No data available yet.</p>
          ) : (
            <div className="waste-chart">
              {history.map((record) => {
                const waste =
                  record.meals_prepared > 0
                    ? (record.leftovers / record.meals_prepared) * 100
                    : 0;

                return (
                  <div className="waste-chart-row" key={record.id}>
                    <span>
                      {new Date(
                        record.record_date + "T00:00:00",
                      ).toLocaleDateString()}
                    </span>

                    <div className="waste-bar-background">
                      <div
                        className="waste-bar"
                        style={{ width: `${waste}%` }}
                      />
                    </div>

                    <strong>{waste.toFixed(1)}%</strong>
                  </div>
                );
              })}
            </div>
          )}
        </section>
        <footer className="canteen-footer">
          CampusPulse © 2026 · Predict better. Waste less.
        </footer>
      </div>
    </main>
  );
}

export default CanteenDashboard;
