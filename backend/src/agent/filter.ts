const { GoogleGenerativeAI } = require('@google/generative-ai');
const { logActivity } = require('../utils/activityLog');

// ──────────────────────────────────────────────────────────────────────────────
// In-memory profile embedding cache (30-min TTL)
// ──────────────────────────────────────────────────────────────────────────────
const profileCache = new Map();

// ──────────────────────────────────────────────────────────────────────────────
// Math helpers
// ──────────────────────────────────────────────────────────────────────────────
function cosineSimilarity(a, b) {
  if (!a || !b || a.length !== b.length) return 0;
  const dot = a.reduce((sum, val, i) => sum + val * b[i], 0);
  const magA = Math.sqrt(a.reduce((sum, val) => sum + val * val, 0));
  const magB = Math.sqrt(b.reduce((sum, val) => sum + val * val, 0));
  if (magA === 0 || magB === 0) return 0;
  return dot / (magA * magB);
}

// ──────────────────────────────────────────────────────────────────────────────
// Keyword fallback — used if embedding model call fails
// Returns a 0.0–1.0 score based on skill/role keyword overlap
// ──────────────────────────────────────────────────────────────────────────────
function keywordScore(job, userContext) {
  const jobText = `${job.title} ${job.company} ${job.location || ''}`.toLowerCase();
  const allTerms = [
    ...(userContext.targetRoles || []),
    ...(userContext.skills || []),
  ].map(t => t.toLowerCase().trim()).filter(Boolean);

  if (allTerms.length === 0) return 0.5; // neutral if no profile data
  const hits = allTerms.filter(term => jobText.includes(term)).length;
  const score = hits / allTerms.length;
  logActivity('warn', 'AI:Filter', `Keyword fallback used for "${job.title}" — score: ${(score * 100).toFixed(0)}%`);
  return Math.min(score * 1.5, 1.0); // boost slightly to compensate for loose matching
}

// ──────────────────────────────────────────────────────────────────────────────
// Retry helper — retries an async fn up to maxRetries times with exponential back-off
// ──────────────────────────────────────────────────────────────────────────────
async function withRetry(fn, maxRetries = 2, label = 'operation') {
  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (err) {
      if (attempt === maxRetries) throw err;
      const wait = 1000 * attempt;
      logActivity('warn', 'AI:Filter', `${label} failed (attempt ${attempt}/${maxRetries}), retrying in ${wait}ms…`);
      await new Promise(r => setTimeout(r, wait));
    }
  }
}

// ──────────────────────────────────────────────────────────────────────────────
// scoreRelevance — uses gemini-1.5-flash to score the job instead of embedding model
// ──────────────────────────────────────────────────────────────────────────────
async function scoreRelevance(job, userContext) {
  if (!userContext.geminiKey) {
    logActivity('warn', 'AI:Filter', `No Gemini key for user ${userContext.id} — using keyword fallback`);
    return keywordScore(job, userContext);
  }

  const genAI = new GoogleGenerativeAI(userContext.geminiKey);
  const prompt = `You are a recruiter evaluating a candidate for a job.
Candidate Skills: ${(userContext.skills || []).join(', ')}
Candidate Target Roles: ${(userContext.targetRoles || []).join(', ')}

Job Title: ${job.title}
Job Company: ${job.company}

Return a single JSON object with a "score" from 0.0 to 1.0 representing how well the candidate matches the job.
Example: {"score": 0.85}
Do not return any other text.`;

  const tryParse = async () => {
    let result = null;
    try {
      const model = genAI.getGenerativeModel({ model: 'gemini-1.5-flash' });
      result = await model.generateContent(prompt);
    } catch (modelErr) {
      // If 404 or unsupported, fallback to gemini-pro
      const fallbackModel = genAI.getGenerativeModel({ model: 'gemini-pro' });
      result = await fallbackModel.generateContent(prompt);
    }

    const raw = result.response.text();
    const cleaned = raw.replace(/```json|```/g, '').trim();
    try {
      const parsed = JSON.parse(cleaned);
      if (typeof parsed.score === 'number') {
        return parsed.score;
      }
    } catch (_) { }
    const match = cleaned.match(/"score"\s*:\s*([0-9.]+)/);
    if (match) return parseFloat(match[1]);
    throw new Error("Could not parse score");
  };

  try {
    const score = await withRetry(tryParse, 2, 'relevance scoring');
    logActivity('info', 'AI:Filter', `"${job.title}" scored ${(score * 100).toFixed(1)}%`);
    return score;
  } catch (err) {
    logActivity('error', 'AI:Filter', `AI scoring failed: ${err.message} — falling back to keywords`);
    return keywordScore(job, userContext);
  }
}

// ──────────────────────────────────────────────────────────────────────────────
// generatePitch — with retry + structured validation
// ──────────────────────────────────────────────────────────────────────────────
async function generatePitch(job, userContext) {
  if (!userContext.geminiKey) {
    return {
      pitch: `Strong skills match for ${job.title} — especially ${(userContext.skills || []).slice(0, 3).join(', ')}.`,
      applyLine: `I'm excited about the ${job.title} opportunity at ${job.company} and believe my experience aligns well.`,
    };
  }

  const genAI = new GoogleGenerativeAI(userContext.geminiKey);
  const prompt = `You are a career coach. Generate two short, high-impact pieces for a job application.

Candidate: ${userContext.name || 'the candidate'}
Skills: ${(userContext.skills || []).join(', ')}
Target Roles: ${(userContext.targetRoles || []).join(', ')}

Job: ${job.title} at ${job.company}
Location: ${job.location || 'Remote / Not specified'}

Return ONLY valid JSON (no markdown, no explanation):
{ "pitch": "1-2 sentences why they are a great fit", "applyLine": "1 punchy opening sentence for application" }`;

  const tryParse = async () => {
    let result = null;
    try {
      const model = genAI.getGenerativeModel({ model: 'gemini-1.5-flash' });
      result = await model.generateContent(prompt);
    } catch (modelErr) {
      const fallbackModel = genAI.getGenerativeModel({ model: 'gemini-pro' });
      result = await fallbackModel.generateContent(prompt);
    }

    const raw = result.response.text();
    const cleaned = raw.replace(/```json|```/g, '').trim();

    // Try direct parse
    try {
      const parsed = JSON.parse(cleaned);
      if (typeof parsed.pitch === 'string' && typeof parsed.applyLine === 'string') {
        return parsed;
      }
    } catch (_) { /* fall through to regex extraction */ }

    // Regex extraction fallback
    const pitchMatch = cleaned.match(/"pitch"\s*:\s*"([^"]+)"/);
    const lineMatch = cleaned.match(/"applyLine"\s*:\s*"([^"]+)"/);
    if (pitchMatch && lineMatch) {
      return { pitch: pitchMatch[1], applyLine: lineMatch[1] };
    }

    throw new Error('Could not parse pitch JSON from model response');
  };

  try {
    logActivity('info', 'AI:Pitch', `Generating pitch for ${job.company} (${job.title})…`);
    const data = await withRetry(tryParse, 2, 'pitch generation');
    logActivity('success', 'AI:Pitch', `Pitch ready for ${job.company}.`);
    return data;
  } catch (err) {
    logActivity('error', 'AI:Pitch', `Generation failed: ${err.message} — using default pitch`);
    return {
      pitch: `Your skills in ${(userContext.skills || []).slice(0, 3).join(', ')} are a strong match for ${job.title}.`,
      applyLine: `I'm excited about the ${job.title} role at ${job.company} and confident in my ability to contribute from day one.`,
    };
  }
}

module.exports = { scoreRelevance, generatePitch };
