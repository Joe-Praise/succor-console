import { z } from "zod";

/** Mirrors agent-service `UserRole` (PLATFORM role — "owner" = platform admin). */
export const RoleSchema = z.enum(["owner", "tenant"]);
export type Role = z.infer<typeof RoleSchema>;

/** Org RBAC role (OrgMembership). */
export const OrgRoleSchema = z.enum(["owner", "admin", "developer"]);
export type OrgRole = z.infer<typeof OrgRoleSchema>;

export const OrgStatusSchema = z.enum(["pending", "approved", "suspended"]);
export type OrgStatus = z.infer<typeof OrgStatusSchema>;

/** Mirrors agent-service `publicUser()` (routes/auth.ts). Contract is FIXED. */
export const UserSchema = z.object({
  id: z.string(),
  email: z.string(),
  name: z.string(),
  role: RoleSchema,
  active: z.boolean(),
});
export type User = z.infer<typeof UserSchema>;

/** A project reference as returned inside GET /auth/me orgs[]. */
export const ProjectRefSchema = z.object({
  projectId: z.string(),
  name: z.string(),
  status: z.string(),
});
export type ProjectRef = z.infer<typeof ProjectRefSchema>;

/** An org (with the caller's role) as returned by GET /auth/me. */
export const OrgRefSchema = z.object({
  orgId: z.string(),
  name: z.string(),
  status: OrgStatusSchema,
  role: OrgRoleSchema,
  projects: z.array(ProjectRefSchema),
});
export type OrgRef = z.infer<typeof OrgRefSchema>;

/** GET /auth/me response (v2 — org-shaped). */
export const MeSchema = z.object({
  user: UserSchema,
  isPlatformAdmin: z.boolean(),
  orgs: z.array(OrgRefSchema),
});
export type Me = z.infer<typeof MeSchema>;

// ---------------------------------------------------------------------------
// Orgs
// ---------------------------------------------------------------------------

export const OrgSummarySchema = z.object({
  orgId: z.string(),
  name: z.string(),
  status: OrgStatusSchema,
  billingEmail: z.string(),
  role: OrgRoleSchema.optional(),
  createdAt: z.coerce.date().optional(),
});
export type OrgSummary = z.infer<typeof OrgSummarySchema>;

export const OrgDetailSchema = z.object({
  org: z.object({
    orgId: z.string(),
    name: z.string(),
    status: OrgStatusSchema,
    billingEmail: z.string(),
    createdAt: z.coerce.date().optional(),
  }),
  role: z.union([OrgRoleSchema, z.literal("platform")]).nullable(),
  memberCount: z.number(),
  projects: z.array(
    z.object({
      projectId: z.string(),
      name: z.string(),
      status: z.string(),
      createdAt: z.coerce.date().optional(),
    }),
  ),
});
export type OrgDetail = z.infer<typeof OrgDetailSchema>;

export const MemberSchema = z.object({
  userId: z.string(),
  role: OrgRoleSchema,
  email: z.string().nullable(),
  name: z.string().nullable(),
  active: z.boolean(),
  invitedBy: z.string().nullable(),
});
export type Member = z.infer<typeof MemberSchema>;

export const InviteSchema = z.object({
  id: z.string(),
  email: z.string(),
  role: OrgRoleSchema.optional(),
  status: z.string(),
  invitedBy: z.string().optional(),
  expiresAt: z.coerce.date(),
  acceptedBy: z.string().nullable().optional(),
  acceptedAt: z.coerce.date().nullable().optional(),
});
export type Invite = z.infer<typeof InviteSchema>;

// ---------------------------------------------------------------------------
// Projects & keys
// ---------------------------------------------------------------------------

export const ApiUrlSchema = z.object({ label: z.string(), url: z.string() });

/** Project document as the portal sees it (agentApiKey never leaves the API). */
export const ProjectSchema = z.object({
  projectId: z.string(),
  name: z.string(),
  apiBaseUrls: z.array(ApiUrlSchema).optional(),
  status: z.string().optional().default("approved"),
  orgId: z.string().nullable().optional(),
  enabledAgents: z.array(z.string()).nullable().optional(),
  monthlyBudgetUsd: z.number().nullable().optional(),
  markupMultiplier: z.number().nullable().optional(),
  createdAt: z.coerce.date().optional(),
});
export type Project = z.infer<typeof ProjectSchema>;

export const ApiKeySummarySchema = z.object({
  id: z.string(),
  name: z.string(),
  prefix: z.string(),
  last4: z.string(),
  createdBy: z.string(),
  lastUsedAt: z.coerce.date().nullable(),
  revokedAt: z.coerce.date().nullable(),
});
export type ApiKeySummary = z.infer<typeof ApiKeySummarySchema>;

export const MintedKeySchema = z.object({
  id: z.string(),
  fullKey: z.string(),
  prefix: z.string(),
  last4: z.string(),
  name: z.string(),
});
export type MintedKey = z.infer<typeof MintedKeySchema>;

export const ProjectSetupSchema = z.object({
  serviceUrl: z.string(),
  projectId: z.string(),
  orgId: z.string().nullable(),
  status: z.string(),
  env: z.record(z.string(), z.string()),
  enabledAgents: z.array(z.record(z.string(), z.unknown())),
});
export type ProjectSetup = z.infer<typeof ProjectSetupSchema>;

// ---------------------------------------------------------------------------
// Usage & billing
// ---------------------------------------------------------------------------

export const CurrentUsageSchema = z.object({
  projectId: z.string(),
  month: z.string(),
  runs: z.number(),
  inputTokens: z.number(),
  outputTokens: z.number(),
  embeddingTokens: z.number(),
  costUsd: z.number(),
  billedUsd: z.number(),
  monthlyBudgetUsd: z.number().nullable(),
  remainingBudgetUsd: z.number().nullable(),
  budgetExceeded: z.boolean(),
});
export type CurrentUsage = z.infer<typeof CurrentUsageSchema>;

export const UsageBucketSchema = z.object({
  period: z.string(),
  runs: z.number(),
  inputTokens: z.number(),
  outputTokens: z.number(),
  embeddingTokens: z.number(),
  costUsd: z.number(),
  billedUsd: z.number(),
  statuses: z.record(z.string(), z.number()),
  agentType: z.string().optional(),
  model: z.string().optional(),
});
export type UsageBucket = z.infer<typeof UsageBucketSchema>;

export const UsageResponseSchema = z.object({
  projectId: z.string(),
  granularity: z.string(),
  groupBy: z.string(),
  buckets: z.array(UsageBucketSchema),
  totals: z.object({
    runs: z.number(),
    inputTokens: z.number(),
    outputTokens: z.number(),
    embeddingTokens: z.number(),
    costUsd: z.number(),
    billedUsd: z.number(),
    statuses: z.record(z.string(), z.number()),
  }),
});
export type UsageResponse = z.infer<typeof UsageResponseSchema>;

export const InvoiceStatusSchema = z.enum(["draft", "issued", "payment_submitted", "paid", "void"]);
export type InvoiceStatus = z.infer<typeof InvoiceStatusSchema>;

export const InvoiceLineItemSchema = z.object({
  agentType: z.string(),
  runs: z.number(),
  inputTokens: z.number(),
  outputTokens: z.number(),
  embeddingTokens: z.number(),
  costUsd: z.number(),
  billedUsd: z.number(),
});

export const InvoiceSchema = z.object({
  invoiceNumber: z.string(),
  projectId: z.string(),
  periodStart: z.coerce.date(),
  periodEnd: z.coerce.date(),
  lineItems: z.array(InvoiceLineItemSchema),
  totalCostUsd: z.number(),
  totalBilledUsd: z.number(),
  status: InvoiceStatusSchema,
  issuedAt: z.coerce.date().nullable(),
  paidAt: z.coerce.date().nullable(),
  paymentReference: z.string().nullable(),
  paymentMethod: z.string().nullable().optional(),
  paymentNote: z.string().nullable().optional(),
  paymentSubmittedAt: z.coerce.date().nullable().optional(),
  paymentSubmittedBy: z.string().nullable().optional(),
  paymentConfirmedBy: z.string().nullable().optional(),
  generatedAt: z.coerce.date().optional(),
});
export type Invoice = z.infer<typeof InvoiceSchema>;

export const OrgBillingSummarySchema = z.object({
  orgId: z.string(),
  month: z.string(),
  totalBilledUsd: z.number(),
  byProject: z.array(
    z.object({
      projectId: z.string(),
      name: z.string(),
      status: z.string(),
      monthlyBudgetUsd: z.number().nullable(),
      runs: z.number(),
      costUsd: z.number(),
      billedUsd: z.number(),
    }),
  ),
  invoiceCounts: z.record(
    z.string(),
    z.object({ count: z.number(), totalBilledUsd: z.number() }),
  ),
});
export type OrgBillingSummary = z.infer<typeof OrgBillingSummarySchema>;

// ---------------------------------------------------------------------------
// Catalog & agent requests
// ---------------------------------------------------------------------------

export const CatalogEntrySchema = z.object({
  agentType: z.string(),
  name: z.string(),
  description: z.string(),
  category: z.string(),
  endpoint: z.string(),
  requestExample: z.record(z.string(), z.unknown()),
  callbackPath: z.string(),
  callbackMethod: z.string(),
  callbackExample: z.record(z.string(), z.unknown()),
  typicalMaxTokens: z.number(),
  /** Per-agent model override — absent means the platform default model. */
  model: z.string().optional(),
  maxTokens: z.number().optional(),
  /** "high" → the agent's delivery is held for human approval before it fires. */
  riskTier: z.enum(["low", "medium", "high"]).optional(),
  /** "protected" → durable payloads encrypted at rest; vector + memory export refused. */
  dataClass: z.enum(["internal", "protected"]).optional(),
  /** Platform opt-in to a bounded tool round (the code half of a tool capability). */
  toolsEnabled: z.boolean().optional(),
  enabledForProject: z.boolean().optional(),
});
export type CatalogEntry = z.infer<typeof CatalogEntrySchema>;

export const AgentRequestSchema = z.object({
  _id: z.string(),
  projectId: z.string(),
  requestedBy: z.string(),
  title: z.string(),
  description: z.string(),
  desiredInputs: z.string().optional().default(""),
  desiredCallback: z.string().optional().default(""),
  status: z.string().optional().default("pending"),
  adminNotes: z.string().nullable().optional(),
  createdAt: z.coerce.date().optional(),
});
export type AgentRequest = z.infer<typeof AgentRequestSchema>;

// ---------------------------------------------------------------------------
// Runtime — durable jobs, approvals, workflows (agent-service Phase 1/5/7)
// ---------------------------------------------------------------------------

/** AgentJob lifecycle (agent-service models/agent-job.model.ts). */
export const JobStatusSchema = z.enum([
  "queued",
  "running",
  "succeeded",
  "dead",
  "pending_approval",
  "rejected",
]);
export type JobStatus = z.infer<typeof JobStatusSchema>;

/** GET /agents/jobs/:jobId → { job }. `result` is decoded server-side (null if erased). */
export const JobSchema = z.object({
  _id: z.string(),
  projectId: z.string(),
  agentType: z.string(),
  status: z.string(),
  runStatus: z.string().nullable().optional(),
  attempt: z.number(),
  maxAttempts: z.number(),
  lastError: z.string().nullable().optional(),
  result: z.unknown().optional(),
  resultUndecodable: z.boolean().optional(),
  initiatedBy: z.string(),
  createdAt: z.coerce.date().optional(),
  updatedAt: z.coerce.date().optional(),
});
export type Job = z.infer<typeof JobSchema>;

/** One row of GET /portal/projects/:id/approvals — what WILL be delivered on approve. */
export const ApprovalSchema = z.object({
  jobId: z.string(),
  agentType: z.string(),
  createdAt: z.coerce.date().optional(),
  attempt: z.number().optional(),
  target: z.object({ method: z.string(), path: z.string() }).nullable().optional(),
  preview: z.unknown().optional(),
  undecodable: z.boolean().optional(),
});
export type Approval = z.infer<typeof ApprovalSchema>;

export const WorkflowStatusSchema = z.enum(["running", "paused", "succeeded", "failed"]);
export type WorkflowStatus = z.infer<typeof WorkflowStatusSchema>;

export const WorkflowStepSchema = z.object({
  name: z.string(),
  agentType: z.string(),
  kind: z.string(), // single | fanout | gate
  status: z.string(), // pending | running | critiquing | succeeded | failed | paused
  jobIds: z.array(z.string()),
  criticJobId: z.string().nullable().optional(),
  attempt: z.number().optional(),
  note: z.string().nullable().optional(),
});
export type WorkflowStep = z.infer<typeof WorkflowStepSchema>;

export const WorkflowSchema = z.object({
  id: z.string(),
  workflowType: z.string(),
  status: z.string(),
  currentStep: z.number(),
  steps: z.array(WorkflowStepSchema),
  lastError: z.string().nullable().optional(),
  createdAt: z.coerce.date().optional(),
  updatedAt: z.coerce.date().optional(),
});
export type Workflow = z.infer<typeof WorkflowSchema>;

// ---------------------------------------------------------------------------
// Tools — MCP servers + agent-scoped tool grants (Phase 8 / 4I.5)
// ---------------------------------------------------------------------------

/** The auth token is encrypted at rest and NEVER returned — only `hasAuthToken`. */
export const McpServerSchema = z.object({
  id: z.string(),
  name: z.string(),
  url: z.string(),
  enabled: z.boolean(),
  toolAllowlist: z.array(z.string()),
  hasAuthToken: z.boolean(),
  createdAt: z.coerce.date().optional(),
  updatedAt: z.coerce.date().optional(),
});
export type McpServer = z.infer<typeof McpServerSchema>;

export const SIDE_EFFECT_CLASSES = [
  "READ_ONLY",
  "IDEMPOTENT_WRITE",
  "NON_IDEMPOTENT_WRITE",
  "UNKNOWN",
] as const;
export type SideEffectClass = (typeof SIDE_EFFECT_CLASSES)[number];

export const ToolGrantSchema = z.object({
  id: z.string(),
  agentType: z.string(),
  serverId: z.string(),
  toolName: z.string(),
  sideEffectClass: z.string(),
  parametersJsonSchema: z.record(z.string(), z.unknown()).nullable().optional(),
  grantedBy: z.string(),
  revokedAt: z.coerce.date().nullable().optional(),
  revokedBy: z.string().nullable().optional(),
  createdAt: z.coerce.date().optional(),
});
export type ToolGrant = z.infer<typeof ToolGrantSchema>;

// ---------------------------------------------------------------------------
// Governance — audit ledger, business profile, support (4H.2 / D5 / D1)
// ---------------------------------------------------------------------------

export const AUDIT_ACTIONS = [
  "approval.approve",
  "approval.reject",
  "retention.erase",
  "effect.requeue",
  "delivery.reconcile",
  "audit.repair",
] as const;
export const AUDIT_OUTCOMES = ["allowed", "conflict", "refused"] as const;
export const AUDIT_TARGET_TYPES = ["agentJob", "effect", "workflow", "auditEvent"] as const;

/** An audit row. MACs are deliberately withheld — this is data, not assurance. */
export const AuditEventSchema = z.object({
  id: z.string(),
  ts: z.coerce.date().optional(),
  actor: z.string().optional(),
  action: z.string().optional(),
  outcome: z.string().optional(),
  targetType: z.string().optional(),
  targetId: z.string().optional(),
  agentType: z.string().nullable().optional(),
  category: z.string().nullable().optional(),
  counts: z.record(z.string(), z.number()).nullable().optional(),
  noteLength: z.number().nullable().optional(),
  unreadable: z.boolean().optional(),
});
export type AuditEvent = z.infer<typeof AuditEventSchema>;

export const BRAND_TONES = ["professional", "friendly", "bold", "warm", "technical", "playful"] as const;
export type BrandTone = (typeof BRAND_TONES)[number];

/** Mirrors agent-service lib/profile.ts ProjectProfile. */
export const ProfileSchema = z.object({
  businessType: z.string().nullable(),
  industry: z.string().nullable(),
  brandVoice: z.object({
    tone: z.enum(BRAND_TONES).nullable(),
    notes: z.string().nullable(),
  }),
  audience: z.string().nullable(),
  terminology: z.array(z.string()),
  bannedTopics: z.array(z.string()),
});
export type Profile = z.infer<typeof ProfileSchema>;

export const TicketStatusSchema = z.enum(["open", "in_progress", "resolved", "closed"]);
export type TicketStatus = z.infer<typeof TicketStatusSchema>;

export const SupportTicketSchema = z.object({
  _id: z.string(),
  projectId: z.string(),
  openedBy: z.string(),
  subject: z.string(),
  message: z.string(),
  status: TicketStatusSchema,
  adminNotes: z.string().nullable().optional(),
  createdAt: z.coerce.date().optional(),
  updatedAt: z.coerce.date().optional(),
});
export type SupportTicket = z.infer<typeof SupportTicketSchema>;

// ---------------------------------------------------------------------------
// Execution control plane (agent-service routes/executions.ts — read-only, plus
// the one write in routes/delivery-reconcile.ts).
// Field semantics are documented in agent-service
// plans/CONSOLE-EXECUTION-API-CONTRACT.md; keep the two in step.
// ---------------------------------------------------------------------------

const nullableDate = z.coerce.date().nullable().optional();

/** One priced, immutable AgentLog row — the unit an invoice is built from. */
export const UsageRecordSchema = z.object({
  id: z.string(),
  ts: z.coerce.date(),
  jobId: z.string().nullable(),
  agentType: z.string(),
  model: z.string(),
  status: z.string(),
  inputTokens: z.number().nullable(),
  outputTokens: z.number().nullable(),
  embeddingTokens: z.number().nullable(),
  toolCalls: z.number().nullable(),
  estimatedCostUsd: z.number().nullable(),
  billedUsd: z.number().nullable(),
  markupMultiplier: z.number().nullable(),
  pricingVersion: z.string().nullable(),
  durationMs: z.number().nullable(),
  initiatedBy: z.string().nullable(),
  errorMessage: z.string().nullable(),
});
export type UsageRecord = z.infer<typeof UsageRecordSchema>;

/** A run in the list: job lifecycle + batched cost and delivery summaries. */
export const RunRowSchema = z.object({
  id: z.string(),
  agentType: z.string(),
  status: z.string(),
  runStatus: z.string().nullable(),
  attempt: z.number(),
  maxAttempts: z.number(),
  requestId: z.string().nullable(),
  workflowId: z.string().nullable(),
  initiatedBy: z.string(),
  lastError: z.string().nullable(),
  createdAt: z.coerce.date(),
  updatedAt: z.coerce.date(),
  cost: z.object({ costUsd: z.number(), billedUsd: z.number(), records: z.number() }).nullable().optional(),
  delivery: z
    .object({ status: z.string(), attempt: z.number(), outcomeUnknown: z.boolean(), count: z.number(), reconciled: z.enum(["applied", "not_applied"]).optional() })
    .nullable()
    .optional(),
});
export type RunRow = z.infer<typeof RunRowSchema>;

export const RunPageSchema = z.object({ jobs: z.array(RunRowSchema), nextCursor: z.string().nullable() });
export type RunPage = z.infer<typeof RunPageSchema>;

export const CheckpointSchema = z.object({
  name: z.string(),
  completedAt: nullableDate,
  usage: z.object({ inputTokens: z.number().nullable(), outputTokens: z.number().nullable() }).nullable(),
  undecodable: z.boolean().optional(),
});
export type Checkpoint = z.infer<typeof CheckpointSchema>;

/** A side-effect intent and its delivery lifecycle (http.callback, mcp.tool, …). */
export const EffectSchema = z.object({
  id: z.string(),
  effectKey: z.string(),
  kind: z.string(),
  status: z.string(),
  attempt: z.number(),
  outcomeUnknown: z.boolean(),
  error: z.string().nullable(),
  deliveryId: z.string(),
  nextAttemptAt: nullableDate,
  createdAt: z.coerce.date(),
  readyAt: nullableDate,
  claimedAt: nullableDate,
  succeededAt: nullableDate,
  failedAt: nullableDate,
  cancelledAt: nullableDate,
  deadAt: nullableDate,
  target: z.record(z.string(), z.unknown()).nullable(),
});
export type Effect = z.infer<typeof EffectSchema>;

/** What a delivery made INSIDE the run observed (agents whose app must confirm storage). */
const ConfirmedOutcomeSchema = z.object({
  outcome: z.string(),
  attempts: z.number().optional(),
  httpStatus: z.number().nullable().optional(),
  reason: z.string().optional(),
  mayHaveApplied: z.boolean().optional(),
});

/** What the receiving app later said about an uncertain delivery. */
export const DeliveryReconciliationSchema = z.object({
  result: z.enum(["applied", "not_applied", "unresolved"]),
  reason: z.string().nullable(),
  checkedAt: z.coerce.date(),
  actor: z.string(),
});
export type DeliveryReconciliation = z.infer<typeof DeliveryReconciliationSchema>;

export const ReconcileResponseSchema = z.object({
  recorded: z.boolean(),
  reconciliation: DeliveryReconciliationSchema,
});

export const ExecutionRecordSchema = z.object({
  job: RunRowSchema.omit({ cost: true, delivery: true }).extend({
    nextRunAt: nullableDate,
    reviewedBy: z.string().nullable(),
    reviewedAt: nullableDate,
    reviewNote: z.string().nullable(),
    result: z.unknown().optional(),
    resultUndecodable: z.boolean().optional(),
    input: z.unknown().optional(),
    inputUndecodable: z.boolean().optional(),
    // Both keyed by effectKey ("callback:main").
    delivery: z.record(z.string(), ConfirmedOutcomeSchema).nullable().optional(),
    deliveryReconciliation: z.record(z.string(), DeliveryReconciliationSchema).nullable().optional(),
  }),
  checkpoints: z.array(CheckpointSchema),
  effects: z.array(EffectSchema),
  usage: z.array(UsageRecordSchema),
  audit: z.array(AuditEventSchema),
});
export type ExecutionRecord = z.infer<typeof ExecutionRecordSchema>;

export const CheckpointOutputSchema = z.object({
  name: z.string(),
  completedAt: nullableDate,
  output: z.unknown().optional(),
  outputUndecodable: z.boolean().optional(),
});
export type CheckpointOutput = z.infer<typeof CheckpointOutputSchema>;

export const UsageRecordPageSchema = z.object({
  records: z.array(UsageRecordSchema),
  nextCursor: z.string().nullable(),
});
export type UsageRecordPage = z.infer<typeof UsageRecordPageSchema>;

/** One recorded HTTP callback attempt (CallbackDelivery, 30-day TTL). */
export const CallbackDeliverySchema = z.object({
  id: z.string().optional(),
  _id: z.string().optional(),
  ts: z.coerce.date(),
  agentType: z.string(),
  method: z.string(),
  url: z.string(),
  envLabel: z.string(),
  responseStatus: z.number().nullable(),
  ok: z.boolean(),
  durationMs: z.number(),
  errorMessage: z.string().nullable().optional(),
});
export type CallbackDelivery = z.infer<typeof CallbackDeliverySchema>;

export const OpsSummarySchema = z.object({
  projectId: z.string(),
  from: z.coerce.date(),
  to: z.coerce.date(),
  jobs: z.record(z.string(), z.number()),
  live: z.record(z.string(), z.number()),
  deliveries: z.object({
    byStatus: z.record(z.string(), z.number()),
    outcomeUnknown: z.number(),
  }),
  runs: z.object({
    total: z.number(),
    succeeded: z.number(),
    failed: z.number(),
    truncated: z.boolean(),
  }),
  durationMs: z.object({
    avg: z.number().nullable(),
    p50: z.number().nullable(),
    p95: z.number().nullable(),
    max: z.number().nullable(),
  }),
  daily: z.array(
    z.object({
      date: z.string(),
      succeeded: z.number(),
      failed: z.number(),
      other: z.number(),
      avgDurationMs: z.number().nullable(),
    }),
  ),
});
export type OpsSummary = z.infer<typeof OpsSummarySchema>;
