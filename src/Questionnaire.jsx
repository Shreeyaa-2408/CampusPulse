
import { useState } from "react";
import "./Questionnaire.css";

function Questionnaire({ onBack, onCommunity }) {
  const [meal, setMeal] = useState("");
  const [time, setTime] = useState("");
  const [food, setFood] = useState("");
  const [step, setStep] = useState(1);

  const [submitted, setSubmitted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");

    if (!meal || !time || !food) {
      setError("Please complete all three steps.");
      return;
    }

    setLoading(true);

    const now = new Date();

    const mealDate = [
      now.getFullYear(),
      String(now.getMonth() + 1).padStart(2, "0"),
      String(now.getDate()).padStart(2, "0"),
    ].join("-");

    const mealType = time === "snacks" ? "lunch" : time;

    const responseData = {
      student_identifier: null,
      meal_date: mealDate,
      meal_type: mealType,
      plans_to_eat: meal,
    };

    try {
      const response = await fetch(
        "http://127.0.0.1:8000/questionnaire",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify(responseData),
        }
      );

      const result = await response.json();

      if (!response.ok) {
        throw new Error(
          result.detail || "Could not save your response."
        );
      }

      setSubmitted(true);

    } catch (err) {
      console.error("Questionnaire submission failed:", err);
      setError(
        "Could not save your response. Please check that the backend is running and try again."
      );
    } finally {
      setLoading(false);
    }
  }

  function resetQuestionnaire() {
    setMeal("");
    setTime("");
    setFood("");
    setStep(1);
    setSubmitted(false);
    setError("");
  }

  if (submitted) {
    return (
      <main className="questionnaire-page">
        <section className="questionnaire-card success-card">
          <div className="questionnaire-icon">✓</div>

          <p className="questionnaire-eyebrow">
            RESPONSE RECORDED
          </p>

          <h1>You're all set!</h1>

          <p>
            Thanks for checking in. Your response helps CampusPulse
            make your campus canteen smarter and reduce food waste.
          </p>

          <button
            className="questionnaire-button"
            onClick={resetQuestionnaire}
          >
            Submit another response
          </button>

          <button
            className="questionnaire-button"
            onClick={onCommunity}
            style={{ marginTop: "12px" }}
          >
            Visit student community →
          </button>

          <button
            className="questionnaire-back"
            onClick={onBack}
          >
            Back to login
          </button>
        </section>
      </main>
    );
  }

  return (
    <main className="questionnaire-page">
      <section className="questionnaire-card">

        <button
          type="button"
          className="questionnaire-back"
          onClick={onBack}
        >
          ← Back
        </button>

        <div className="checkin-header">
          <p className="questionnaire-eyebrow">
            CAMPUSPULSE DAILY CHECK-IN
          </p>

          <h1>Let's talk food!</h1>

          <p className="questionnaire-description">
            A few quick choices can help your canteen
            prepare smarter and waste less.
          </p>
        </div>

        {/* PROGRESS INDICATOR */}

        <div className="questionnaire-progress">
          <div className="progress-label">
            <span>YOUR FOOD CHECK-IN</span>
            <span>0{step} / 03</span>
          </div>

          <div className="progress-track">
            <div
              className="progress-fill"
              style={{ width: `${(step / 3) * 100}%` }}
            />
          </div>
        </div>

        <form onSubmit={handleSubmit}>

          {/* STEP 1 */}

          {step === 1 && (
            <div className="question-step">
              <p className="step-number">STEP 01</p>

              <h2>Are you visiting the canteen today?</h2>

              <p className="step-description">
                Tell us what your food plans look like.
              </p>

              <div className="visual-options">

                {[
                  ["yes", "😋", "Yes, definitely!", "Count me in for a meal."],
                  ["maybe", "🤔", "Maybe, not sure", "I'll decide a little later."],
                  ["no", "🏠", "No, not today", "I have other food plans."],
                ].map(([value, emoji, title, description]) => (
                  <button
                    type="button"
                    key={value}
                    className={`visual-option ${meal === value ? "selected" : ""}`}
                    onClick={() => setMeal(value)}
                  >
                    <span className="option-emoji">{emoji}</span>

                    <span className="option-content">
                      <strong>{title}</strong>
                      <small>{description}</small>
                    </span>

                    <span className="option-check">
                      {meal === value ? "✓" : "○"}
                    </span>
                  </button>
                ))}

              </div>
            </div>
          )}

          {/* STEP 2 */}

          {step === 2 && (
            <div className="question-step">
              <p className="step-number">STEP 02</p>

              <h2>What are you in the mood for?</h2>

              <p className="step-description">
                Choose the meal you're most likely to have.
              </p>

              <div className="meal-options">

                {[
                  ["breakfast", "🌅", "Breakfast", "Start your day"],
                  ["lunch", "🍛", "Lunch", "Midday meal"],
                  ["snacks", "🥪", "Snacks", "Something light"],
                  ["dinner", "🌙", "Dinner", "End your day"],
                ].map(([value, emoji, title, description]) => (
                  <button
                    type="button"
                    key={value}
                    className={`meal-option ${time === value ? "selected" : ""}`}
                    onClick={() => setTime(value)}
                  >
                    <span className="meal-emoji">{emoji}</span>
                    <strong>{title}</strong>
                    <small>{description}</small>
                  </button>
                ))}

              </div>
            </div>
          )}

          {/* STEP 3 */}

          {step === 3 && (
            <div className="question-step">
              <p className="step-number">STEP 03</p>

              <h2>How sure are you about your plan?</h2>

              <p className="step-description">
                Plans change! We just want to understand how likely
                you are to visit.
              </p>

              <div className="visual-options">

                {[
                  ["certain", "💚", "Very certain", "My plan is confirmed."],
                  ["likely", "🙂", "Probably", "There's a good chance."],
                  ["unsure", "🤷", "Still deciding", "I haven't made up my mind."],
                ].map(([value, emoji, title, description]) => (
                  <button
                    type="button"
                    key={value}
                    className={`visual-option ${food === value ? "selected" : ""}`}
                    onClick={() => setFood(value)}
                  >
                    <span className="option-emoji">{emoji}</span>

                    <span className="option-content">
                      <strong>{title}</strong>
                      <small>{description}</small>
                    </span>

                    <span className="option-check">
                      {food === value ? "✓" : "○"}
                    </span>
                  </button>
                ))}

              </div>
            </div>
          )}

          {error && (
            <p className="questionnaire-error" role="alert">
              {error}
            </p>
          )}

          {/* NAVIGATION BUTTONS */}

          <div className="step-navigation">

            {step > 1 && (
              <button
                type="button"
                className="step-back-button"
                onClick={() => {
                  setError("");
                  setStep(step - 1);
                }}
              >
                ← Previous
              </button>
            )}

            {step < 3 ? (
              <button
                type="button"
                className="questionnaire-button"
                disabled={
                  (step === 1 && !meal) ||
                  (step === 2 && !time)
                }
                onClick={() => {
                  setError("");
                  setStep(step + 1);
                }}
              >
                Continue →
              </button>
            ) : (
              <button
                type="submit"
                className="questionnaire-button"
                disabled={!food || loading}
              >
                {loading ? "Saving your response..." : "Submit my response →"}
              </button>
            )}

          </div>
        </form>

        <p className="questionnaire-note">
          Your answers help make CampusPulse smarter, one meal at a time.
        </p>

      </section>
    </main>
  );
}

export default Questionnaire;
