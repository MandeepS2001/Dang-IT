/**
 * Conversational understanding (rule-based, runs entirely on device).
 *
 * Extracts POTENTIAL profile facts from free text. Nothing is saved until
 * the person confirms each item. It never turns everyday language into a
 * diagnosis: "an old knee injury" becomes an injury to describe, not a
 * condition; "barely sleep" becomes a sleep observation, not insomnia.
 */
import type { FactDomain } from "./types";

export interface ExtractedItem {
  id: string;
  domain: FactDomain;
  key: string;
  label: string;
  value: string;
  evidence: string; // the words that triggered it
  followUp?: string;
  kind: "fact" | "goal" | "injury" | "equipment" | "schedule";
}

const RULES: { re: RegExp; make: (m: RegExpMatchArray) => Omit<ExtractedItem, "id" | "evidence"> }[] = [
  { re: /night[- ]?shifts?/i, make: () => ({ domain: "lifestyle", key: "shift_pattern", label: "Work pattern", value: "Night shifts", kind: "schedule", followUp: "What hours do your shifts usually run?" }) },
  { re: /\b(rotating|rotational) (shifts?|roster)/i, make: () => ({ domain: "lifestyle", key: "shift_pattern", label: "Work pattern", value: "Rotating shifts", kind: "schedule" }) },
  { re: /\b(\d+|one|two|three|four|five) (kids|children|child)\b/i, make: (m) => ({ domain: "lifestyle", key: "caring", label: "Responsibilities", value: `Parent (${m[1]} ${m[2]})`, kind: "fact" }) },
  { re: /\b(a |my )?(kid|baby|toddler|newborn)\b/i, make: () => ({ domain: "lifestyle", key: "caring", label: "Responsibilities", value: "Parent / caregiver", kind: "fact" }) },
  { re: /\bcaregiver|caring for (my )?\w+/i, make: () => ({ domain: "lifestyle", key: "caring", label: "Responsibilities", value: "Caregiver", kind: "fact" }) },
  { re: /barely sleep|not sleeping|poor sleep|sleep (badly|poorly)|can'?t sleep/i, make: () => ({ domain: "wellbeing", key: "sleep_observation", label: "Sleep", value: "Reports poor or limited sleep", kind: "fact", followUp: "Roughly when do you usually sleep?" }) },
  { re: /(old|previous|bad|dodgy) (\w+ )?(knee|wrist|shoulder|back|ankle|hip|neck|elbow) ?(injury|problem|issue)?/i, make: (m) => ({ domain: "health", key: `injury_${m[3].toLowerCase()}`, label: "Possible injury to describe", value: `${m[0].trim()}`, kind: "injury", followUp: `Which movements bother your ${m[3].toLowerCase()}, if any?` }) },
  { re: /(knee|wrist|shoulder|back|ankle|hip|neck) (pain|hurts|injury|strain)/i, make: (m) => ({ domain: "health", key: `injury_${m[1].toLowerCase()}`, label: "Possible injury to describe", value: m[0], kind: "injury", followUp: `Which movements bother your ${m[1].toLowerCase()}, if any?` }) },
  { re: /(can'?t|cannot|can not) afford (a |the )?gym|no gym|don'?t have (a )?gym/i, make: () => ({ domain: "lifestyle", key: "gym_access", label: "Gym access", value: "No gym access", kind: "equipment" }) },
  { re: /tight budget|limited budget|(can'?t|cannot) afford|on a budget|\bbroke\b/i, make: () => ({ domain: "lifestyle", key: "budget", label: "Budget", value: "Limited budget", kind: "fact" }) },
  { re: /more energy|tired all the time|always tired|exhausted/i, make: () => ({ domain: "aspiration", key: "goal_energy", label: "Goal", value: "More energy", kind: "goal" }) },
  { re: /lose (weight|fat|body fat)/i, make: () => ({ domain: "aspiration", key: "goal_fat_loss", label: "Goal", value: "Lose body fat", kind: "goal" }) },
  { re: /(build|gain) (muscle|strength)|get stronger/i, make: () => ({ domain: "aspiration", key: "goal_strength", label: "Goal", value: "Build strength", kind: "goal" }) },
  { re: /sleep better|better sleep/i, make: () => ({ domain: "aspiration", key: "goal_sleep", label: "Goal", value: "Better sleep", kind: "goal" }) },
  { re: /less stress|stressed|anxious about work/i, make: () => ({ domain: "wellbeing", key: "stress", label: "Stress", value: "Reports stress", kind: "fact" }) },
  { re: /\b(wheelchair|crutches|walking stick|walker|cane)\b/i, make: (m) => ({ domain: "health", key: "mobility_aid", label: "Mobility aid", value: m[1], kind: "fact", followUp: "Which activities would you like DANG IT. to plan around it?" }) },
  { re: /\bvegetarian\b/i, make: () => ({ domain: "nutrition", key: "diet", label: "Diet", value: "Vegetarian", kind: "fact" }) },
  { re: /\bvegan\b/i, make: () => ({ domain: "nutrition", key: "diet", label: "Diet", value: "Vegan", kind: "fact" }) },
  { re: /\bhalal\b/i, make: () => ({ domain: "nutrition", key: "religious_diet", label: "Dietary requirement", value: "Halal", kind: "fact" }) },
  { re: /\bkosher\b/i, make: () => ({ domain: "nutrition", key: "religious_diet", label: "Dietary requirement", value: "Kosher", kind: "fact" }) },
  { re: /allergic to (\w+)/i, make: (m) => ({ domain: "nutrition", key: `allergy_${m[1].toLowerCase()}`, label: "Possible allergy", value: m[1], kind: "fact", followUp: "Has a doctor confirmed this allergy? How severe is it?" }) },
  { re: /drive (a lot|all day)|on the road|delivery driver|truck driver|field (tech|technician|worker)/i, make: () => ({ domain: "lifestyle", key: "driving", label: "Work involves", value: "Lots of driving", kind: "fact" }) },
  { re: /desk job|sit all day|office (job|worker)/i, make: () => ({ domain: "lifestyle", key: "sitting", label: "Work involves", value: "Long periods sitting", kind: "fact" }) },
  { re: /no (kitchen|fridge)|(can'?t|cannot) (cook|refrigerate)/i, make: () => ({ domain: "nutrition", key: "cooking_access", label: "Food access", value: "Limited kitchen or fridge access", kind: "fact" }) },
  { re: /(\d+) ?(minutes|mins) (a day|per day|each day)/i, make: (m) => ({ domain: "lifestyle", key: "available_time", label: "Time available", value: `About ${m[1]} minutes a day`, kind: "fact" }) },
];

export function extractFromText(text: string): ExtractedItem[] {
  const out: ExtractedItem[] = [];
  const seen = new Set<string>();
  for (const r of RULES) {
    const m = text.match(r.re);
    if (!m) continue;
    const item = r.make(m);
    if (seen.has(item.key)) continue;
    seen.add(item.key);
    out.push({ ...item, id: `x_${out.length}`, evidence: m[0] });
  }
  return out;
}
