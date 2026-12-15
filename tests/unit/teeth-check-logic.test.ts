import { describe, it, expect } from "vitest";
import { decideTeethCheckCategory, SYMPTOMS, TEETH_LOW_CONFIDENCE, ALIGNMENT_LOW_CONFIDENCE } from "../../server/lib/teeth-check-logic.js";

const base = {
  predictionLabel: "Good Teeth" as const,
  confidence: 0.95,
  symptoms: [] as string[],
  alignmentLabel: null,
  alignmentConfidence: null,
  alignmentNotes: null,
};

describe("decideTeethCheckCategory - baseline", () => {
  it("is 'normal' with a confident good-teeth read and no symptoms", () => {
    const d = decideTeethCheckCategory(base);
    expect(d.category).toBe("normal");
    expect(d.lowConfidence).toBe(false);
    expect(d.reasons[0]).toMatch(/no visible problems/i);
  });
});

describe("decideTeethCheckCategory - emergency symptoms always win", () => {
  for (const id of Object.keys(SYMPTOMS).filter((k) => SYMPTOMS[k].level === "emergency")) {
    it(`escalates to 'emergency' for symptom '${id}' even with a confident good-teeth read`, () => {
      const d = decideTeethCheckCategory({ ...base, symptoms: [id] });
      expect(d.category).toBe("emergency");
      expect(d.reasons).toContain(SYMPTOMS[id].label);
    });
  }

  it("includes every reported emergency symptom's label in the reasons", () => {
    const d = decideTeethCheckCategory({ ...base, symptoms: ["swelling", "bleeding", "fever"] });
    expect(d.category).toBe("emergency");
    expect(d.reasons).toEqual(
      expect.arrayContaining([SYMPTOMS.swelling.label, SYMPTOMS.bleeding.label, SYMPTOMS.fever.label])
    );
  });

  it("emergency symptom overrides an abnormal symptom present at the same time", () => {
    const d = decideTeethCheckCategory({ ...base, symptoms: ["injury", "pain"] });
    expect(d.category).toBe("emergency");
  });
});

describe("decideTeethCheckCategory - abnormal symptoms (no emergency)", () => {
  for (const id of Object.keys(SYMPTOMS).filter((k) => SYMPTOMS[k].level === "abnormal")) {
    it(`flags 'abnormal' for symptom '${id}' with an otherwise confident good read`, () => {
      const d = decideTeethCheckCategory({ ...base, symptoms: [id] });
      expect(d.category).toBe("abnormal");
      expect(d.reasons).toContain(SYMPTOMS[id].label);
    });
  }
});

describe("decideTeethCheckCategory - model prediction", () => {
  it("flags 'abnormal' for a confident 'Bad Teeth' read with no symptoms", () => {
    const d = decideTeethCheckCategory({ ...base, predictionLabel: "Bad Teeth", confidence: 0.9 });
    expect(d.category).toBe("abnormal");
    expect(d.reasons[0]).toMatch(/possible signs/i);
  });

  it("flags 'abnormal' (not 'normal') when confidence is right at the low-confidence boundary", () => {
    const d = decideTeethCheckCategory({ ...base, confidence: TEETH_LOW_CONFIDENCE - 0.001 });
    expect(d.lowConfidence).toBe(true);
    expect(d.category).toBe("abnormal");
    expect(d.reasons[0]).toMatch(/unclear/i);
  });

  it("treats confidence exactly at the threshold as NOT low-confidence", () => {
    const d = decideTeethCheckCategory({ ...base, confidence: TEETH_LOW_CONFIDENCE });
    expect(d.lowConfidence).toBe(false);
    expect(d.category).toBe("normal");
  });

  it("a low-confidence 'Bad Teeth' read reports the uncertainty reason, not the confident one", () => {
    const d = decideTeethCheckCategory({ ...base, predictionLabel: "Bad Teeth", confidence: 0.5 });
    expect(d.reasons[0]).toMatch(/unclear/i);
    expect(d.reasons.join(" ")).not.toMatch(/possible signs/i);
  });
});

describe("decideTeethCheckCategory - alignment", () => {
  it("flags 'abnormal' for a confidently crooked alignment read alone", () => {
    const d = decideTeethCheckCategory({
      ...base,
      alignmentLabel: "crooked",
      alignmentConfidence: ALIGNMENT_LOW_CONFIDENCE,
      alignmentNotes: "Visible crowding in the lower front teeth",
    });
    expect(d.category).toBe("abnormal");
    expect(d.reasons).toContain("Visible crowding in the lower front teeth");
  });

  it("falls back to a default note when the alignment model gives none", () => {
    const d = decideTeethCheckCategory({
      ...base, alignmentLabel: "crooked", alignmentConfidence: 0.9, alignmentNotes: null,
    });
    expect(d.reasons.some((r) => /crowded or misaligned/i.test(r))).toBe(true);
  });

  it("ignores a crooked read below the alignment confidence threshold", () => {
    const d = decideTeethCheckCategory({
      ...base, alignmentLabel: "crooked", alignmentConfidence: ALIGNMENT_LOW_CONFIDENCE - 0.01,
    });
    expect(d.category).toBe("normal");
  });

  it("ignores an 'unclear' alignment read regardless of confidence", () => {
    const d = decideTeethCheckCategory({ ...base, alignmentLabel: "unclear", alignmentConfidence: 0.99 });
    expect(d.category).toBe("normal");
  });

  it("ignores an 'aligned' read (obviously)", () => {
    const d = decideTeethCheckCategory({ ...base, alignmentLabel: "aligned", alignmentConfidence: 0.99 });
    expect(d.category).toBe("normal");
  });

  it("treats a missing alignment read (null) the same as no alignment signal", () => {
    const d = decideTeethCheckCategory({ ...base, alignmentLabel: null, alignmentConfidence: null });
    expect(d.category).toBe("normal");
  });
});

describe("decideTeethCheckCategory - combinations", () => {
  it("combines an abnormal symptom with a crooked alignment into two distinct reasons", () => {
    const d = decideTeethCheckCategory({
      ...base, symptoms: ["pain"], alignmentLabel: "crooked", alignmentConfidence: 0.8, alignmentNotes: "note",
    });
    expect(d.category).toBe("abnormal");
    expect(d.reasons).toContain("note");
    expect(d.reasons).toContain(SYMPTOMS.pain.label);
  });

  it("filters out unknown/unrecognized symptom ids without throwing", () => {
    const d = decideTeethCheckCategory({ ...base, symptoms: ["not_a_real_symptom"] });
    expect(d.category).toBe("normal");
  });

  it("ignores an empty symptoms array", () => {
    const d = decideTeethCheckCategory({ ...base, symptoms: [] });
    expect(d.category).toBe("normal");
  });
});
