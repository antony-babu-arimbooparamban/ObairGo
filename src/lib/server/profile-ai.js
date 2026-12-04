import { profileFacts, sanitizeProfile } from '../profile.js';
import { runAiTask } from './ai.js';
import { HttpError } from './http.js';
import { summaryPrompt, summarySystem } from './resume-prompt.js';

// D50: rewrites the summary from the profile's facts. Contact details and CTC are never sent.
export async function rewriteSummary(db, rawProfile, options) {
  const facts = profileFacts(sanitizeProfile(rawProfile));
  if (!facts.trim()) throw new HttpError(400, 'Add your experience or skills first, so the AI has facts to write from.', 'no-facts');
  const result = await runAiTask(db, { task: 'write', system: summarySystem, prompt: summaryPrompt(facts) }, options);
  const summary = result.text.trim().replace(/^["“]|["”]$/g, '').slice(0, 5000);
  if (!summary) throw new HttpError(502, 'The AI returned an empty summary. Try again.', 'bad-answer');
  return { summary, model: result.model, costUsd: result.costUsd, limit: result.limit };
}
