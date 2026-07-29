"use client";

import { useState } from "react";

export default function Home() {
  const [url, setUrl] = useState("");
  const [alias, setAlias] = useState("");
  const [result, setResult] = useState<string | null>(null);
  const [shortCode, setShortCode] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setResult(null);
    setShortCode(null);
    setCopied(false);

    const res = await fetch("/api/shorten", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        originalUrl: url,
        customAlias: alias || undefined,
      }),
    });

    const data = await res.json();

    if (!res.ok) {
      setError(data.error);
      return;
    }

    setResult(data.shortUrl);
    setShortCode(data.shortCode);
  }

  async function handleCopy() {
    if (!result) return;
    await navigator.clipboard.writeText(result);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000); // reset the label after 2 seconds
  }

  return (
    <main style={{ padding: "40px", fontFamily: "sans-serif" }}>
      <h1>URL Shortener</h1>
      <form onSubmit={handleSubmit}>
        <div style={{ marginBottom: "8px" }}>
          <input
            type="text"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="Paste your long URL"
            style={{ width: "300px", padding: "8px" }}
          />
        </div>
        <div style={{ marginBottom: "8px" }}>
          <input
            type="text"
            value={alias}
            onChange={(e) => setAlias(e.target.value)}
            placeholder="Custom alias (optional)"
            style={{ width: "300px", padding: "8px" }}
          />
        </div>
        <button type="submit" style={{ padding: "8px 16px" }}>
          Shorten
        </button>
      </form>

      {result && (
        <div>
          <p>
            Short URL:{" "}
            <a href={result} target="_blank" rel="noopener noreferrer">
              {result}
            </a>{" "}
            <button onClick={handleCopy} style={{ padding: "4px 10px" }}>
              {copied ? "Copied!" : "Copy"}
            </button>
          </p>
          {shortCode && (
            <>
              <p>
                <a href={`/analytics/${shortCode}`} target="_blank" rel="noopener noreferrer">
                  View Analytics
                </a>
              </p>
              <img
                src={`/api/qr/${shortCode}`}
                alt="QR code"
                width={200}
                height={200}
              />
            </>
          )}
        </div>
      )}
      {error && <p style={{ color: "red" }}>{error}</p>}
    </main>
  );
}