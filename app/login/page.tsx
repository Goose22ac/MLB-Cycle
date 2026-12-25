"use client";
import { useState } from "react";

export default function Login() {
  const [mode, setMode] = useState<"in" | "up">("in");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setBusy(true);
    setErr("");
    const res = await fetch(mode === "in" ? "/api/auth/login" : "/api/auth/signup", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ username: f.get("username"), password: f.get("password") }),
    }).catch(() => null);
    const data = res ? await res.json().catch(() => ({})) : {};
    setBusy(false);
    if (!res || !res.ok) { setErr(data.error ?? "Something went wrong. Try again."); return; }
    window.location.href = "/";
  }
  return (
    <div className="auth panel">
      <h2>{mode === "in" ? "Sign in" : "Create an account"}</h2>
      <form onSubmit={submit}>
        <label>Username<input name="username" autoComplete="username" required minLength={3} maxLength={20} /></label>
        <label>Password<input name="password" type="password" autoComplete={mode === "in" ? "current-password" : "new-password"} required minLength={mode === "up" ? 8 : 1} /></label>
        {err && <div className="err" role="alert">{err}</div>}
        <button className="go" disabled={busy}>{mode === "in" ? "Sign in" : "Create account"}</button>
      </form>
      <p className="note">
        {mode === "in" ? "New here? " : "Have an account? "}
        <button className="linkbtn" onClick={() => { setMode(mode === "in" ? "up" : "in"); setErr(""); }}>{mode === "in" ? "Create an account" : "Sign in"}</button>
      </p>
      {mode === "up" && <p className="note">Your username shows on the leaderboard.</p>}
    </div>
  );
}
