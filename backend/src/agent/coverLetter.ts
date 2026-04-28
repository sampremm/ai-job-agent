const { GoogleGenerativeAI } = require('@google/generative-ai');

function selectResume(job, userContext) {
  const title = (job.title || '').toLowerCase();
  for (const variant of (userContext.resumeVariants || [])) {
    if (variant.tags?.some(tag => title.includes(tag))) return variant;
  }
  return userContext.resumeVariants?.[0] ?? null;
}

async function generateCoverLetter(jobTitle, company, jobDescription, userContext) {
  const genAI = new GoogleGenerativeAI(userContext.geminiKey);
  const model = genAI.getGenerativeModel({ model: 'gemini-1.5-flash' });

  const result = await model.generateContent(`
Write a concise 3-paragraph cover letter for ${userContext.name} applying for ${jobTitle} at ${company}.

Candidate:
- Skills: ${(userContext.skills || []).join(', ')}
- Location: ${userContext.location}

Job description: ${String(jobDescription).slice(0, 600)}

Be specific. Match skills to job. Professional tone. No filler phrases.
  `);
  return result.response.text();
}

module.exports = { selectResume, generateCoverLetter };
