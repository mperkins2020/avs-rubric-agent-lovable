import { RUBRIC_DIMENSIONS } from "@/types/rubric";
import type { LastReportState } from "@/utils/reportStorage";

/** Synthetic public report; never inserted into application tables. */
export const reportFixture: LastReportState = {
  companyProfile: {
    companyName: "Example Analytics Test", oneLineDescription: "Synthetic diagnostic fixture",
    missionOrPositioning: "Test reporting", primaryUsers: "Test team", economicBuyerGuess: "Test buyer",
    icpGuess: [], keyWorkflows: [], productSurface: "app", model_type_l1: "access",
    model_type_l2: "Subscription", model_type_confidence: 0.8, classification_evidence: [],
    category_primary: "unclassified", category_confidence: 0.8, valueUnitGuess: "Workspace",
    packagingNotes: "Synthetic fixture", trustControlsSeen: [], indicatorsSeen: [],
  },
  rubricScore: {
    totalScore: 8, maxScore: 16, band: "Credible",
    dimensionScores: RUBRIC_DIMENSIONS.map(dimension => ({
      dimension, score: 1, confidence: 0.8, notObservable: false,
      rationale: "Synthetic test evidence", observed: [], uncertaintyReasons: [],
      sourceEvidence: [{ url: "https://example.com/pricing", snippet: "Synthetic public evidence" }],
    })),
    strengths: [], weaknesses: [], trustBreakpoints: [],
    recommendedFocus: { focusArea: "Test focus", why: "Test reason", firstTwoActions: [], whatToMeasure: "Test outcome" },
  },
  observability: { level: "Strong", confidenceScore: 80, pagesUsed: ["https://example.com/pricing"], mostUncertainDimensions: [] },
  pages: [{ url: "https://example.com/pricing", title: "Test pricing", markdown: "" }],
};