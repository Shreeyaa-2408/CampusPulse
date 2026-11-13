import { useState } from "react";
import "./Signup.css";

function Signup({ onBackToLogin }) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [studentId, setStudentId] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

 
async function handleSignup(event) {
  event.preventDefault();

  if (password !== confirmPassword) {
    alert("Passwords do not match!");
    return;
  }

  try {
    const response = await fetch("http://127.0.0.1:8000/signup", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        name,
        email,
        student_id: studentId,
        password
      })
    });

    const result = await response.json();

    if (!response.ok) {
      throw new Error(result.detail || "Signup failed.");
    }

    alert("Account created successfully!");
    onBackToLogin();

  } catch (error) {
    alert(error.message || "Unable to connect to the server.");
  }
}

  return (
    <main className="signup-page">
      <section className="signup-card">
        <a href="/" className="signup-logo">
          Campus<span>Pulse</span>
        </a>

        <p className="signup-eyebrow">JOIN YOUR CAMPUS COMMUNITY</p>
        <h1>Create your account.</h1>
        <p className="signup-description">
          A space for your campus life, connections, and ideas.
        </p>

        <form onSubmit={handleSignup}>
          <label htmlFor="full-name">Full name</label>
          <input
            id="full-name"
            type="text"
            placeholder="Enter your full name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            autoComplete="name"
            required
          />

          <label htmlFor="signup-email">College email</label>
          <input
            id="signup-email"
            type="email"
            placeholder="you@college.edu"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            autoComplete="email"
            required
          />

          <label htmlFor="student-id">Student ID</label>
          <input
            id="student-id"
            type="text"
            placeholder="Enter your student ID"
            value={studentId}
            onChange={(event) => setStudentId(event.target.value)}
            required
          />

          <label htmlFor="signup-password">Password</label>
          <input
            id="signup-password"
            type="password"
            placeholder="At least 8 characters"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            autoComplete="new-password"
            minLength={8}
            required
          />

          <label htmlFor="confirm-password">Confirm password</label>
          <input
            id="confirm-password"
            type="password"
            placeholder="Enter your password again"
            value={confirmPassword}
            onChange={(event) => setConfirmPassword(event.target.value)}
            autoComplete="new-password"
            minLength={8}
            required
          />

          <button type="submit" className="signup-button">
            Create account →
          </button>
        </form>

        <p className="signup-login-text">
          Already a member?{" "}
          <button type="button" className="text-button" onClick={onBackToLogin}>
            Sign in
          </button>
        </p>

        <p className="signup-note">
          Built for students. Designed for a smarter campus.
        </p>
      </section>
    </main>
  );
}

export default Signup;
