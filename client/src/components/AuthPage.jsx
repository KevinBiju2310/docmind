import { useState } from "react";
import { login, register, setToken } from "../api";

export default function AuthPage({ onAuth }) {
  const [mode, setMode] = useState("login"); // "login" or "register"
  const [form, setForm] = useState({ name: "", email: "", password: "" });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const isRegister = mode === "register";

  const handleChange = (e) =>
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const data = isRegister
        ? await register(form.name, form.email, form.password)
        : await login(form.email, form.password);

      setToken(data.token);
      onAuth(data.user);
    } catch (err) {
      setError(err.response?.data?.error || "Something went wrong");
    } finally {
      setLoading(false);
    }
  };

  const switchMode = () => {
    setMode(isRegister ? "login" : "register");
    setError("");
  };

  return (
    <div className="auth-page">
      <form className="auth-card" onSubmit={handleSubmit}>
        <h1 className="logo">DocMind</h1>
        <p className="auth-subtitle">
          {isRegister ? "Create your account" : "Log in to chat with your documents"}
        </p>

        {isRegister && (
          <input
            name="name"
            placeholder="Name"
            value={form.name}
            onChange={handleChange}
            autoComplete="name"
            required
          />
        )}
        <input
          name="email"
          type="email"
          placeholder="Email"
          value={form.email}
          onChange={handleChange}
          autoComplete="email"
          required
        />
        <input
          name="password"
          type="password"
          placeholder={isRegister ? "Password (8+ characters)" : "Password"}
          value={form.password}
          onChange={handleChange}
          autoComplete={isRegister ? "new-password" : "current-password"}
          minLength={isRegister ? 8 : undefined}
          required
        />

        {error && <p className="auth-error">{error}</p>}

        <button type="submit" disabled={loading}>
          {loading ? "Please wait…" : isRegister ? "Sign up" : "Log in"}
        </button>

        <p className="auth-switch">
          {isRegister ? "Already have an account?" : "New to DocMind?"}{" "}
          <button type="button" onClick={switchMode}>
            {isRegister ? "Log in" : "Create an account"}
          </button>
        </p>
      </form>
    </div>
  );
}