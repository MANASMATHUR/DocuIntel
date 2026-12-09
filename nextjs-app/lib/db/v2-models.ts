import mongoose, { Schema, model, models } from 'mongoose';

const DocumentSchema = new Schema({
    id: { type: String, required: true, unique: true },
    caseId: { type: String, required: true, index: true },
    filename: { type: String, required: true },
    mimeType: { type: String, required: true },
    storageUrl: { type: String, required: true },
    sha256: { type: String, required: true },
    pages: { type: Number, required: true },
    charCount: { type: Number, required: true },
}, { timestamps: true });

const RunSchema = new Schema({
    id: { type: String, required: true, unique: true },
    caseId: { type: String, required: true },
    graphVersion: { type: String, required: true },
    playbookVersion: { type: String, required: true },
    status: { type: String, enum: ['pending', 'running', 'interrupted', 'completed', 'failed', 'blocked'], required: true },
    degraded: { type: Boolean, default: false },
    lowConfidence: { type: Boolean, default: false },
    startedAt: { type: Date, default: Date.now },
    finishedAt: { type: Date },
    usage: { type: Schema.Types.Mixed },
    error: { type: String },
}, { timestamps: true });
RunSchema.index({ caseId: 1, status: 1 });

const ClauseSchema = new Schema({
    id: { type: String, required: true },
    runId: { type: String, required: true },
    type: { type: String, required: true },
    heading: { type: String, required: true },
    text: { type: String, required: true },
    startOffset: { type: Number, required: true },
    endOffset: { type: Number, required: true },
    page: { type: Number, required: true },
});
ClauseSchema.index({ runId: 1, type: 1 });

const AssessmentSchema = new Schema({
    id: { type: String, required: true, unique: true },
    runId: { type: String, required: true },
    clauseId: { type: String, required: true },
    riskScore: { type: Number, required: true },
    severity: { type: String, enum: ['low', 'medium', 'high', 'critical'], required: true },
    deviation: { type: String, required: true },
    playbookRuleId: { type: String, required: true },
    rationale: { type: String, required: true },
    confidence: { type: Number, required: true },
    unverified: { type: Boolean, default: false },
    producer: { type: Schema.Types.Mixed },
});
AssessmentSchema.index({ runId: 1, severity: 1 });

const EvidenceSchema = new Schema({
    id: { type: String, required: true, unique: true },
    assessmentId: { type: String, required: true, index: true },
    quote: { type: String, required: true },
    startOffset: { type: Number, required: true },
    endOffset: { type: Number, required: true },
    page: { type: Number, required: true },
});

const RedlineSchema = new Schema({
    id: { type: String, required: true, unique: true },
    runId: { type: String, required: true, index: true },
    clauseId: { type: String, required: true },
    originalQuote: { type: String, required: true },
    proposedText: { type: String, required: true },
    ruleId: { type: String, required: true },
    rationale: { type: String, required: true },
});

const EvalRunSchema = new Schema({
    id: { type: String, required: true, unique: true },
    dataset: { type: String, required: true },
    mode: { type: String, required: true },
    provider: { type: String },
    graphVersion: { type: String, required: true },
    commitSha: { type: String },
    metrics: { type: Schema.Types.Mixed, required: true },
    createdAt: { type: Date, default: Date.now },
});

export const DocumentModel = models.DocumentV2 || model('DocumentV2', DocumentSchema, 'documents');
export const RunModel = models.RunV2 || model('RunV2', RunSchema, 'runs');
export const ClauseModel = models.ClauseV2 || model('ClauseV2', ClauseSchema, 'clauses');
export const AssessmentModel = models.AssessmentV2 || model('AssessmentV2', AssessmentSchema, 'assessments');
export const EvidenceModel = models.EvidenceV2 || model('EvidenceV2', EvidenceSchema, 'evidence');
export const RedlineModel = models.RedlineV2 || model('RedlineV2', RedlineSchema, 'redlines');
export const EvalRunModel = models.EvalRunV2 || model('EvalRunV2', EvalRunSchema, 'eval_runs');
export { mongoose };
