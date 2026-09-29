// Heuristic one-time-code detection. Looks for a standalone 4–8 digit number,
// preferring ones that appear close to words like "code", "OTP", "verify".

const KEYWORDS =
  /(code|otp|pin|passcode|password|verif|confirm|one[- ]time|security|login|log in|sign[- ]in|2fa|two[- ]factor|token|kode|código|codice|код)/i;

// Not part of a longer number, decimal or thousands-separated value.
// "G-123456" and "123-456" style codes are still matched.
const CANDIDATE_RE = /(?<![\d.,])(\d{3}[ -]\d{3}|\d{4,8})(?![.,]?\d)/g;

function looksLikeYear(s) {
  return /^(19|20)\d{2}$/.test(s);
}

export function detectOtp(subject = '', text = '') {
  const sources = [subject, text.slice(0, 5000)];
  let best = null;

  for (const [sourceIdx, source] of sources.entries()) {
    if (!source) continue;
    for (const match of source.matchAll(CANDIDATE_RE)) {
      const raw = match[1];
      const digits = raw.replace(/[ -]/g, '');
      if (digits.length < 4 || digits.length > 8) continue;

      const start = Math.max(0, match.index - 80);
      const context = source.slice(start, match.index + raw.length + 40);
      const hasKeyword = KEYWORDS.test(context);

      if (!hasKeyword && looksLikeYear(digits)) continue;

      let score = 0;
      if (hasKeyword) score += 10;
      if (sourceIdx === 0) score += 3; // subject lines are usually precise
      if (digits.length === 6) score += 2;
      if (/[ -]/.test(raw)) score -= 1;

      if (!best || score > best.score) best = { code: digits, score };
    }
  }

  // Require a keyword somewhere when we are not in the subject, otherwise
  // we would flag order numbers, phone fragments, etc.
  if (!best || best.score < 10) return null;
  return best.code;
}
