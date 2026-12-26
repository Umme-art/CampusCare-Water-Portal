const AI_SERVICE_URL = (process.env.AI_SERVICE_URL || 'http://127.0.0.1:5001').replace(/\/$/, '');
const AI_SERVICE_API_KEY = process.env.AI_SERVICE_API_KEY || '';
const AI_TIMEOUT_MS = Number(process.env.AI_SERVICE_TIMEOUT_MS || 4500);

async function postToAI(path, payload) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), AI_TIMEOUT_MS);

  try {
    const headers = { 'Content-Type': 'application/json' };
    if (AI_SERVICE_API_KEY) {
      headers['X-AI-API-Key'] = AI_SERVICE_API_KEY;
    }

    const res = await fetch(`${AI_SERVICE_URL}${path}`, {
      method: 'POST',
      headers,
      body: JSON.stringify(payload),
      signal: controller.signal,
    });

    if (!res.ok) {
      const text = await res.text().catch(() => '');
      throw new Error(`AI service HTTP ${res.status}: ${text}`);
    }

    const data = await res.json();
    return { ok: true, data };
  } catch (err) {
    return { ok: false, error: err.message || 'AI service unavailable' };
  } finally {
    clearTimeout(timer);
  }
}

async function checkAIHealth() {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 2000);
  try {
    const res = await fetch(`${AI_SERVICE_URL}/health`, { signal: controller.signal });
    if (!res.ok) return { online: false };
    const data = await res.json();
    return { online: true, ...data };
  } catch {
    return { online: false };
  } finally {
    clearTimeout(timer);
  }
}

async function analyzeComplaint(payload) {
  return postToAI('/api/ai/analyze', payload);
}

async function generateInsights(payload) {
  return postToAI('/api/ai/insights', payload);
}

async function retrainModels(payload) {
  return postToAI('/api/ai/retrain', payload);
}

module.exports = {
  checkAIHealth,
  analyzeComplaint,
  generateInsights,
  retrainModels,
};
