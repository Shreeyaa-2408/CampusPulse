import { useState } from "react";
import "./Login.css";

function Login({ onSignup, onBack, onLogin })  {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  
async function handleLogin(event) {
  event.preventDefault();

  try {
    const response = await fetch("http://127.0.0.1:8000/login", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        email,
        password
      })
    });

    const result = await response.json();

    if (!response.ok) {
      throw new Error(result.detail || "Login failed.");
    }

    if (onLogin) {
      onLogin(result);
    }

  } catch (error) {
    alert(error.message || "Unable to connect to the server.");
  }
}


  return (
    <main className="login-page">
      <section className="login-card">
        <button type="button" className="login-logo" onClick={onBack}>
          Campus<span>Pulse</span>
        </button>

        <p className="login-eyebrow">YOUR CAMPUS COMMUNITY</p>
        <h1>Welcome back.</h1>
        <p className="login-description">
          Sign in to connect with your campus.
        </p>

        <form onSubmit={handleLogin}>
          <label htmlFor="email">Student email</label>
          <input
            id="email"
            type="email"
            placeholder="you@college.edu"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            required
          />

          <label htmlFor="password">Password</label>
          <input
            id="password"
            type="password"
            placeholder="Enter your password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            required
          />

          <button type="submit" className="login-button">
            Sign in →
          </button>
        </form>

        <p className="signup-text">
          New to CampusPulse?{" "}
          <button
            type="button"
            className="login-link-button"
            onClick={onSignup}
          >
            Create an account
          </button>
        </p>

        <p className="login-note">
          Built for students. Designed for a smarter campus.
        </p>
      </section>
    </main>
  );
}

export default Login;
