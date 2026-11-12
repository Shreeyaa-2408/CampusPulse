
import { useState } from "react";
import "./Questionnaire.css";

function Questionnaire({ onBack, onCommunity }) {
  const [meal, setMeal] = useState("");
  const [time, setTime] = useState("");
  const [food, setFood] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");

    if (!meal || !time || !food) {
      setError("Please answer all the questions.");
      return;
    }

    setLoading(true);

    // Format today's date using the browser's local date.
    const now = new Date();
    const mealDate = [
      now.getFullYear(),
      String(now.getMonth() + 1).padStart(2, "0"),
      String(now.getDate()).padStart(2, "0"),
    ].join("-");

    // The backend currently accepts breakfast, lunch, or dinner.
    // Map snacks to lunch until the database supports snacks.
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

  if (submitted) {
    return (
      <main className="questionnaire-page">
        <section className="questionnaire-card success-card">
          <div className="questionnaire-icon">✓</div>
          <p className="questionnaire-eyebrow">RESPONSE RECORDED</p>
          <h1>Thanks for sharing!</h1>
          <p>
            Your response can help CampusPulse estimate daily canteen demand.
          </p>

          <button
            className="questionnaire-button"
            onClick={() => {
              setMeal("");
              setTime("");
              setFood("");
              setSubmitted(false);
              setError("");
            }}
          >
            Submit another response
          </button>

          <button
            type="button"
            className="questionnaire-button"
            onClick={onCommunity}
            style={{ marginTop: "12px" }}
          >
            Visit the student community →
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

        <p className="questionnaire-eyebrow">
          YOUR DAILY CAMPUS CHECK-IN
        </p>

        <h1>What's your food plan today?</h1>

        <p className="questionnaire-description">
          A few quick answers can help reduce food waste in your college
          canteen.
        </p>

        <form onSubmit={handleSubmit}>
          <fieldset className="question-group">
            <legend>
              1. Are you planning to eat at the college canteen today?
            </legend>

            {[
              ["yes", "Yes, definitely"],
              ["maybe", "Maybe, I'm not sure"],
              ["no", "No, I'll eat elsewhere"],
            ].map(([value, label]) => (
              <label className="option" key={value}>
                <input
                  type="radio"
                  name="meal"
                  value={value}
                  checked={meal === value}
                  onChange={(event) => setMeal(event.target.value)}
                />
                <span>{label}</span>
              </label>
            ))}
          </fieldset>

          <fieldset className="question-group">
            <legend>2. Which meal might you have there?</legend>

            {[
              ["breakfast", "Breakfast"],
              ["lunch", "Lunch"],
              ["snacks", "Snacks"],
              ["dinner", "Dinner"],
            ].map(([value, label]) => (
              <label className="option" key={value}>
                <input
                  type="radio"
                  name="time"
                  value={value}
                  checked={time === value}
                  onChange={(event) => setTime(event.target.value)}
                />
                <span>{label}</span>
              </label>
            ))}
          </fieldset>

          <fieldset className="question-group">
            <legend>3. How certain are you about your plan?</legend>

            {[
              ["certain", "Very certain"],
              ["likely", "Probably"],
              ["unsure", "Still deciding"],
            ].map(([value, label]) => (
              <label className="option" key={value}>
                <input
                  type="radio"
                  name="food"
                  value={value}
                  checked={food === value}
                  onChange={(event) => setFood(event.target.value)}
                />
                <span>{label}</span>
              </label>
            ))}
          </fieldset>

          {error && (
            <p role="alert" style={{ color: "red" }}>
              {error}
            </p>
          )}

          <button
            type="submit"
            className="questionnaire-button"
            disabled={loading}
          >
            {loading ? "Saving your answers..." : "Submit my answers →"}
          </button>
        </form>

        <p className="questionnaire-note">
          Your answers are for the CampusPulse food-demand project.
        </p>
      </section>
    </main>
  );
}

export default Questionnaire;
