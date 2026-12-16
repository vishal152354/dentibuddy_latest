import { describe, it, expect } from "vitest";
import { decideTeethCheckCategory, SYMPTOMS, TEETH_LOW_CONFIDENCE, ALIGNMENT_LOW_CONFIDENCE } from "../../server/lib/teeth-check-logic.js";

const base = {
  predictionLabel: "Good Teeth" as "Good Teeth" | "Bad Teeth",
  confidence: 0.95,
  symptoms: [] as string[],
  alignmentLabel: null as "aligned" | "crooked" | "unclear" | null,
  alignmentConfidence: null as number | null,
  alignmentNotes: null as string | null,
};

const emergencyIds = Object.keys(SYMPTOMS).filter((k) => SYMPTOMS[k].level === "emergency");
const abnormalIds = Object.keys(SYMPTOMS).filter((k) => SYMPTOMS[k].level === "abnormal");

describe("decision table - prediction x confidence x symptom", () => {
  // Product rule (from the module doc): any emergency symptom -> emergency;
  // else a bad read, a low-confidence read (< 0.75) or an abnormal symptom -> abnormal; else normal.
  const preds = ["Good Teeth", "Bad Teeth"] as const;
  const confs = [0.5, 0.749, 0.75, 0.9, 1.0];
  const symptomSets: [string, string[]][] = [["no symptoms", []], ["toothache", ["pain"]], ["swelling", ["swelling"]]];
  for (const pred of preds) {
    for (const conf of confs) {
      for (const [sLabel, symptoms] of symptomSets) {
        const expected = symptoms.includes("swelling")
          ? "emergency"
          : pred === "Bad Teeth" || conf < 0.75 || symptoms.includes("pain") ? "abnormal" : "normal";
        it(`${pred} @ ${conf} with ${sLabel} -> ${expected}`, () => {
          const d = decideTeethCheckCategory({ ...base, predictionLabel: pred, confidence: conf, symptoms });
          expect(d.category).toBe(expected);
          expect(d.reasons.length).toBeGreaterThan(0);
        });
      }
    }
  }
});

describe("decision table - alignment label x alignment confidence (confident good teeth, no symptoms)", () => {
  const labels = ["aligned", "crooked", "unclear", null] as const;
  const confs = [0.3, 0.599, 0.6, 0.95];
  for (const label of labels) {
    for (const conf of confs) {
      const expected = label === "crooked" && conf >= 0.6 ? "abnormal" : "normal";
      it(`alignment ${label ?? "null"} @ ${conf} -> ${expected}`, () => {
        const d = decideTeethCheckCategory({ ...base, alignmentLabel: label, alignmentConfidence: conf });
        expect(d.category).toBe(expected);
      });
    }
  }
});

describe("each symptom on a confident Bad Teeth read", () => {
  for (const id of Object.keys(SYMPTOMS)) {
    const expected = SYMPTOMS[id].level;
    it(`'${id}' + Bad Teeth -> ${expected}, with the symptom's label in the reasons`, () => {
      const d = decideTeethCheckCategory({ ...base, predictionLabel: "Bad Teeth", symptoms: [id] });
      expect(d.category).toBe(expected);
      expect(d.reasons).toContain(SYMPTOMS[id].label);
    });
  }
});

describe("every pair of symptoms", () => {
  const ids = Object.keys(SYMPTOMS);
  for (let i = 0; i < ids.length; i++) {
    for (let j = i + 1; j < ids.length; j++) {
      const pair = [ids[i], ids[j]];
      const hasEmergency = pair.some((s) => SYMPTOMS[s].level === "emergency");
      const expected = hasEmergency ? "emergency" : "abnormal";
      it(`${pair.join(" + ")} -> ${expected}`, () => {
        const d = decideTeethCheckCategory({ ...base, symptoms: pair });
        expect(d.category).toBe(expected);
        // Emergency reasons list only the emergency symptoms; abnormal lists the abnormal ones
        const shown = pair.filter((s) => SYMPTOMS[s].level === expected);
        for (const s of shown) expect(d.reasons).toContain(SYMPTOMS[s].label);
      });
    }
  }
});

describe("reason ordering and content", () => {
  it("a confident bad read lists the photo reason first", () => {
    const d = decideTeethCheckCategory({ ...base, predictionLabel: "Bad Teeth", symptoms: ["pain"] });
    expect(d.reasons[0]).toMatch(/possible signs of tooth or gum problems/);
    expect(d.reasons[1]).toBe(SYMPTOMS.pain.label);
  });
  it("a low-confidence read lists the unclear-photo reason first", () => {
    const d = decideTeethCheckCategory({ ...base, confidence: 0.5, symptoms: ["sores"] });
    expect(d.reasons[0]).toMatch(/unclear/);
    expect(d.reasons[1]).toBe(SYMPTOMS.sores.label);
  });
  it("crooked alignment uses the model's own note when given", () => {
    const d = decideTeethCheckCategory({ ...base, alignmentLabel: "crooked", alignmentConfidence: 0.9, alignmentNotes: "Lower incisors overlap" });
    expect(d.reasons).toEqual(["Lower incisors overlap"]);
  });
  it("an emergency never also lists the photo reason", () => {
    const d = decideTeethCheckCategory({ ...base, predictionLabel: "Bad Teeth", symptoms: ["injury"] });
    expect(d.reasons).toEqual([SYMPTOMS.injury.label]);
  });
  it("lists symptoms in the order they were reported", () => {
    const d = decideTeethCheckCategory({ ...base, symptoms: ["bleeding", "swelling"] });
    expect(d.reasons).toEqual([SYMPTOMS.bleeding.label, SYMPTOMS.swelling.label]);
  });
});

describe("unknown symptom ids", () => {
  it("an unknown id alone leaves a confident good read normal", () => {
    expect(decideTeethCheckCategory({ ...base, symptoms: ["headache"] }).category).toBe("normal");
  });
  it("an unknown id next to an emergency id does not hide the emergency", () => {
    expect(decideTeethCheckCategory({ ...base, symptoms: ["headache", "fever"] }).category).toBe("emergency");
  });
  it("symptom ids are case-sensitive ('Swelling' is not 'swelling')", () => {
    expect(decideTeethCheckCategory({ ...base, symptoms: ["Swelling"] }).category).toBe("normal");
  });
});

describe("lowConfidence flag", () => {
  const cases: [number, boolean][] = [
    [0, true], [0.1, true], [0.5, true], [0.74, true], [0.7499, true],
    [0.75, false], [0.76, false], [1, false],
  ];
  for (const [conf, low] of cases) {
    it(`confidence ${conf} -> lowConfidence ${low}`, () => {
      expect(decideTeethCheckCategory({ ...base, confidence: conf }).lowConfidence).toBe(low);
    });
  }
});

describe("SYMPTOMS catalogue integrity", () => {
  for (const [id, s] of Object.entries(SYMPTOMS)) {
    it(`'${id}' has a short label, a full label and a valid level`, () => {
      expect(s.short.length).toBeGreaterThan(0);
      expect(s.short.length).toBeLessThanOrEqual(14);
      expect(s.label.length).toBeGreaterThan(s.short.length);
      expect(["emergency", "abnormal"]).toContain(s.level);
    });
  }
  it("has 4 emergency and 3 abnormal symptoms", () => {
    expect([emergencyIds.length, abnormalIds.length]).toEqual([4, 3]);
  });
  it("thresholds are 0.75 (teeth) and 0.6 (alignment)", () => {
    expect([TEETH_LOW_CONFIDENCE, ALIGNMENT_LOW_CONFIDENCE]).toEqual([0.75, 0.6]);
  });
});
