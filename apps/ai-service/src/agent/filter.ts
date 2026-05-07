const { logActivity, generateText } = require('@job-agent/shared');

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

  const prompt = `You are a career coach. Generate two short, high-impact pieces for a job application.

Candidate: ${userContext.name || 'the candidate'}
Skills: ${(userContext.skills || []).join(', ')}
Target Roles: ${(userContext.targetRoles || []).join(', ')}

Job: ${job.title} at ${job.company}
Location: ${job.location || 'Remote / Not specified'}

Return ONLY valid JSON (no markdown, no explanation):
{ "pitch": "1-2 sentences why they are a great fit", "applyLine": "1 punchy opening sentence for application" }`;

  const tryParse = async () => {
    // Inject the decrypted key as if it was fetched from DB, 
    // gateway expects userContext to have either aiKeyEnc or geminiKeyEnc
    // We already have userContext from orchestrator. Let's make sure it has geminiKeyEnc 
    // Wait, in orchestrator, userContext has geminiKey: decryptKey(...)
    // Let's just create a temp context for the gateway
    const ctxForGateway = { geminiKeyEnc: userContext.geminiKeyEnc || userContext.geminiKey }; 
    // Wait, gateway detectProvider decrypts if it's encrypted, but if we pass raw key, it uses it!
    // Because detectProvider falls back: `let key = encryptedKey; try { key = decryptKey(encryptedKey) } catch {}`
    // So passing geminiKey is fine.

    const raw = await generateText(prompt, { geminiKeyEnc: userContext.geminiKey });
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
    let attempt = 0;
    while (attempt < 2) {
      attempt++;
      try {
        const data = await tryParse();
        logActivity('success', 'AI:Pitch', `Pitch ready for ${job.company}.`);
        return data;
      } catch (err) {
        if (attempt >= 2) throw err;
      }
    }
  } catch (err) {
    logActivity('error', 'AI:Pitch', `Generation failed: ${err.message} — using default pitch`);
    return {
      pitch: `Your skills in ${(userContext.skills || []).slice(0, 3).join(', ')} are a strong match for ${job.title}.`,
      applyLine: `I'm excited about the ${job.title} role at ${job.company} and confident in my ability to contribute from day one.`,
    };
  }
}

export { generatePitch };
