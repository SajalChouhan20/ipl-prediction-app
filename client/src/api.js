const base =
  import.meta.env.VITE_API_URL ||
  "https://ipl-prediction-app-b8j7.onrender.com";

export async function predictMatch(payload) {
  const res = await fetch(`${base}/predict/match`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });

  const data = await res.json();

  if (!res.ok) {
    throw new Error(data.detail || "Prediction failed");
  }

  return data;
}

export async function mlHealth() {
  const res = await fetch(`${base}/health`);
  return await res.json();
}