"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";

interface AnalyticsData {
  shortCode: string;
  totalClicks: number;
  uniqueVisitors: number;
  topReferrers: { referrer: string; count: number }[];
  topCountries: { country: string; count: number }[];
  clicksLast7Days: Record<string, number>;
}

export default function AnalyticsPage() {
  const params = useParams();
  const shortCode = params.shortCode as string;

  const [data, setData] = useState<AnalyticsData | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch(`/api/analytics/${shortCode}`)
      .then((res) => res.json())
      .then((data) => {
        if (data.error) {
          setError(data.error);
        } else {
          setData(data);
        }
      });
  }, [shortCode]);

  if (error) return <p style={{ padding: "40px", color: "red" }}>{error}</p>;
  if (!data) return <p style={{ padding: "40px" }}>Loading...</p>;

  return (
    <main style={{ padding: "40px", fontFamily: "sans-serif" }}>
      <h1>Analytics for /{data.shortCode}</h1>

      <p>Total Clicks: {data.totalClicks}</p>
      <p>Unique Visitors: {data.uniqueVisitors}</p>

      <h2>Top Referrers</h2>
      <ul>
        {data.topReferrers.map((r, i) => (
          <li key={i}>
            {r.referrer}: {r.count}
          </li>
        ))}
      </ul>

      <h2>Top Countries</h2>
      <ul>
        {data.topCountries.map((c, i) => (
          <li key={i}>
            {c.country}: {c.count}
          </li>
        ))}
      </ul>

      <h2>Clicks (Last 7 Days)</h2>
      <ul>
        {Object.entries(data.clicksLast7Days).map(([day, count]) => (
          <li key={day}>
            {day}: {count}
          </li>
        ))}
      </ul>
    </main>
  );
}