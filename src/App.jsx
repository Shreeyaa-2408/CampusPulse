import "./App.css";
import { useState } from "react";
import Login from "./Login";
import Signup from "./Signup";
import Questionnaire from "./Questionnaire";
import Community from "./Community";
import CanteenDashboard from "./CanteenDashboard";

function App() {
  const [currentPage, setCurrentPage] = useState("home");

  const [student, setStudent] = useState(() => {
    const savedStudent = sessionStorage.getItem("campuspulse_student");
    return savedStudent ? JSON.parse(savedStudent) : null;
  });

  const [token, setToken] = useState(() => {
    return sessionStorage.getItem("campuspulse_token") || "";
  });

  function handleLogin(result) {
    sessionStorage.setItem("campuspulse_token", result.access_token);
    sessionStorage.setItem(
      "campuspulse_student",
      JSON.stringify(result.student),
    );

    setToken(result.access_token);
    setStudent(result.student);
    setCurrentPage("questionnaire");
  }

  if (currentPage === "login") {
    return (
      <Login
        onSignup={() => setCurrentPage("signup")}
        onBack={() => setCurrentPage("home")}
        onLogin={handleLogin}
      />
    );
  }

  if (currentPage === "signup") {
    return <Signup onBackToLogin={() => setCurrentPage("login")} />;
  }
  if (currentPage === "community") {
    return (
      <Community
        onBack={() => setCurrentPage("home")}
        onQuestionnaire={() => setCurrentPage("questionnaire")}
        onCanteenDashboard={() => setCurrentPage("canteen")}
        student={student}
        token={token}
      />
    );
  }
  if (currentPage === "questionnaire") {
    return (
      <Questionnaire
        onBack={() => setCurrentPage("login")}
        onCommunity={() => setCurrentPage("community")}
      />
    );
  }
  if (currentPage === "canteen") {
    return <CanteenDashboard onBack={() => setCurrentPage("community")} />;
  }
  return (
    <div className="app">
      <nav className="navbar">
        <h2 className="logo">
          Campus<span>Pulse</span>
        </h2>
        <span className="nav-label">Your campus, your community.</span>
      </nav>

      <main className="hero">
        <div className="hero-content">
          <p className="eyebrow">WELCOME TO YOUR CAMPUS COMMUNITY</p>

          <h1>
            Campus life,
            <br />
            <span>connected.</span>
          </h1>

          <p className="description">
            Share your moments, connect with fellow students, and help make your
            campus canteen smarter.
          </p>

          <div className="features">
            <div className="feature">
              <span>01</span>
              <div>
                <h3>Student Community</h3>
                <p>Connect and share campus moments.</p>
              </div>
            </div>

            <div className="feature">
              <span>02</span>
              <div>
                <h3>Smarter Canteen</h3>
                <p>Help predict daily food demand.</p>
              </div>
            </div>
          </div>

          <button
            className="start-button"
            onClick={() => setCurrentPage("login")}
          >
            Explore CampusPulse →
          </button>

          <p className="note">
            Built for students. Designed for a smarter campus.
          </p>
        </div>

        <div className="hero-art">
          <div className="circle circle-one"></div>
          <div className="circle circle-two"></div>

          <div className="pulse-card">
            <div className="pulse-icon">✳</div>
            <p className="card-label">CAMPUS CONNECT</p>
            <h2>
              Good things
              <br />
              happen together.
            </h2>
            <div className="card-footer">
              <span>Community</span>
              <span>●</span>
              <span>Connection</span>
            </div>
          </div>

          <div className="floating-tag">Your space. Your people.</div>
        </div>
      </main>

      <footer>
        <span>CampusPulse © 2026</span>
        <span>Connect · Share · Predict</span>
      </footer>
    </div>
  );
}

export default App;
