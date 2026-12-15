/** Pure decision logic for the Teeth Check feature: photo screening score + parent-reported
 *  red-flag symptoms + alignment read -> normal / abnormal / emergency + why. Kept separate
 *  from the model/network calls in server/index.ts so it can be unit tested without a model,
 *  a database, or an OpenRouter API key. */

// Symptoms are decided by rules, not the model: a photo cannot show swelling, fever or an injury's severity
export const SYMPTOMS: Record<string, { label: string; short: string; level: 'emergency' | 'abnormal' }> = {
  swelling:    { short: 'Swelling',      label: 'Swelling of the face, cheek or gums', level: 'emergency' },
  injury:      { short: 'Injury',        label: 'Tooth knocked out, broken or pushed in after a fall or hit', level: 'emergency' },
  bleeding:    { short: 'Bleeding',      label: "Bleeding that won't stop after 10 minutes of pressure", level: 'emergency' },
  fever:       { short: 'Fever + pain',  label: 'Fever together with tooth or mouth pain', level: 'emergency' },
  severe_pain: { short: 'Severe pain',   label: "Pain that keeps the child awake or isn't helped by painkillers", level: 'abnormal' },
  pain:        { short: 'Toothache',     label: 'Toothache or sensitivity to hot, cold or sweet', level: 'abnormal' },
  sores:       { short: 'Mouth sores',   label: 'Mouth sores or ulcers lasting more than 2 weeks', level: 'abnormal' },
};

// Below this the model is close to a coin-flip, so the parent is asked for a clearer photo instead
// of trusting a borderline call at face value.
export const TEETH_LOW_CONFIDENCE = 0.75;
export const ALIGNMENT_LOW_CONFIDENCE = 0.6;

export type TeethCategory = 'normal' | 'abnormal' | 'emergency';

export interface CategoryDecisionInput {
  predictionLabel: 'Good Teeth' | 'Bad Teeth';
  confidence: number; // max(bad, good), 0-1
  symptoms: string[]; // ids present as keys of SYMPTOMS
  alignmentLabel?: 'aligned' | 'crooked' | 'unclear' | null;
  alignmentConfidence?: number | null;
  alignmentNotes?: string | null;
}

export interface CategoryDecision {
  category: TeethCategory;
  reasons: string[];
  lowConfidence: boolean;
}

export function decideTeethCheckCategory(input: CategoryDecisionInput): CategoryDecision {
  const lowConfidence = input.confidence < TEETH_LOW_CONFIDENCE;
  const alignmentCrooked =
    input.alignmentLabel === 'crooked' &&
    (input.alignmentConfidence ?? 0) >= ALIGNMENT_LOW_CONFIDENCE;

  const knownSymptoms = input.symptoms.filter((s) => SYMPTOMS[s]);
  const emergencySymptoms = knownSymptoms.filter((s) => SYMPTOMS[s].level === 'emergency');
  const abnormalSymptoms = knownSymptoms.filter((s) => SYMPTOMS[s].level === 'abnormal');

  const reasons: string[] = [];
  let category: TeethCategory;

  if (emergencySymptoms.length) {
    category = 'emergency';
    reasons.push(...emergencySymptoms.map((s) => SYMPTOMS[s].label));
  } else if (input.predictionLabel === 'Bad Teeth' || lowConfidence || abnormalSymptoms.length || alignmentCrooked) {
    category = 'abnormal';
    if (input.predictionLabel === 'Bad Teeth' && !lowConfidence) {
      reasons.push('The photo shows possible signs of tooth or gum problems');
    } else if (lowConfidence) {
      reasons.push('The photo was unclear enough that a screening result could not be trusted');
    }
    if (alignmentCrooked) {
      reasons.push(input.alignmentNotes || 'The teeth appear crowded or misaligned, which an orthodontist should assess');
    }
    reasons.push(...abnormalSymptoms.map((s) => SYMPTOMS[s].label));
  } else {
    category = 'normal';
    reasons.push('No visible problems were detected in the photo, and no warning symptoms were reported');
  }

  return { category, reasons, lowConfidence };
}
