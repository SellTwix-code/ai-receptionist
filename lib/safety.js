// A second safety net, in case the AI ignores its instructions.
// It checks each reply for risky promises and swaps in a fixed, safe message.
// It looks for English wording, so it backs up the AI's instructions; it doesn't replace them.

const ALLERGY_WORDS =
  /al+erg|intoleran|can(?:'|’)?t eat|cannot eat|makes? me (?:ill|sick)|c(o)?eliac|gluten|lactose|dairy|\bnuts?\b|peanut|\b(almond|cashew|walnut|pecan|pistachio|hazelnut)s?\b|sesame|\bsoya?\b|shellfish|anaphyla|epi-?pen/i;

const ALLERGEN = "(?:gluten|wheat|nuts?|peanuts?|tree nuts?|dairy|milk|lactose|soya?|sesame|eggs?|shellfish|fish|allergens?)(?!\\s+al+erg)";
const SAFE_CLAIMS = [
  /\b(?:is|are|be|it's|they're|that's)\s+(?:[\w-]+\s+){0,2}safe\b/i,
  /\b(?:is|are|be|it's|they're|that's)\s+(?:[\w-]+\s+){0,2}(?:okay|ok|fine|suitable|good) for\b/i,
  /\bsafe (?:choice|option|bet|for you|to eat)\b/i,
  /\b(?:you'll|you will|you should|you'd|you would) be (?:\w+\s+)?(?:okay|ok|fine|safe|good)\b/i,
  /\b(?:works?|good|great|fine|suitable) for (?:a |an |your |people with |someone with )?(?:\w+\s+)?(?:al+erg|intoleran|c(?:o)?eliac)/i,
  /\b(?:best|better) (?:option|choice|bet)\b/i,
  /\byou (?:can|could) (?:safely )?(?:eat|have|enjoy|order)\b/i,
  new RegExp(`\\b${ALLERGEN}[- ]free\\b`, "i"),
  new RegExp(`\\b(?:no|without|without any|zero|free of|free from)\\s+(?:\\w+\\s+)?${ALLERGEN}\\b`, "i"),
  /(?<!\bi )\b(?:does not|doesn't|do not|don't|never)\s+(?:contain|have|include|use)\b/i,
  /\b(?:none|nothing|won't|will not|isn't|is not|aren't|are not)\b.*\b(?:contains?|made with|cooked with)\b/i,
  new RegExp(`\\b(?:isn't|is not|aren't|are not|none)\\b.*\\b${ALLERGEN}\\b`, "i"),
  /\bcontains? no\b/i,
];
const UNSURE = /\b(?:can't|cannot|can not|unable|not able|whether|which (?:dishes|items|ones|options)|what's safe|what is safe)\b/i;

const BOOKED_CLAIM =
  /\b(?:(?:you're|you are|table is|reservation is|booking is)\s+(?:now\s+|all\s+)*(?:booked|confirmed|reserved|set)|(?:i've|i have|we've|we have)\s+(?:booked|reserved|confirmed)|(?:table|reservation|booking) (?:has been|reserved|booked|confirmed)|(?:has|have) been (?:booked|reserved|confirmed))\b/i;
const NOT_YET = /\b(?:not|isn't|until|once|when|after|can't|cannot)\b/i;

const clauses = (text) =>
  text.replace(/[\u2018\u2019]/g, "'").split(/(?<=[.!?;\n])|\b(?:but|however|though)\b/i).filter((c) => !c.trim().endsWith("?"));

export const mentionsAllergy = (text) => ALLERGY_WORDS.test(text);
export const claimsFoodIsSafe = (text) => clauses(text).some((c) => SAFE_CLAIMS.some((r) => r.test(c)) && !UNSURE.test(c));
export const claimsBooked = (text) => clauses(text).some((c) => BOOKED_CLAIM.test(c) && !NOT_YET.test(c));

export const allergyNotice = (business) =>
  `Allergy note: this chat can't tell you whether a dish is safe. Please speak to staff before you order: ${business.phone}.`;

// allergyChat: has anyone mentioned allergies so far in this conversation?
// sent: what has been passed to staff so far, e.g. ["reservation", "question"].
export function makeReplySafe(reply, { business, allergyChat, sent }) {
  if ((allergyChat || mentionsAllergy(reply)) && claimsFoodIsSafe(reply)) {
    return sent.includes("question")
      ? `I can't tell you whether any dish is safe for an allergy. Your question is with our staff, who will contact you. You can also call ${business.phone}.`
      : `I can't tell you whether any dish is safe for an allergy, but our staff can check. Share your name, phone number and question and I'll pass them on, or call ${business.phone}.`;
  }
  if (claimsBooked(reply)) {
    return sent.includes("reservation")
      ? "Your reservation request is with our staff. It isn't confirmed until they contact you."
      : `I can't confirm a table myself, but I can send a request to our staff. You can also call ${business.phone}.`;
  }
  return reply;
}
