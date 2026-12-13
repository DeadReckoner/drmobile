export type FormRoadmapType = Pick<
  RoadmapType,
  'goal' | 'description' | 'days' | 'reason'
>;

// 'edit' - User can edit the info of the roadmap, milestone, task or step
// 'create' - Used when user is creating a new roadmap, milestone, task or step
// 'view' - User can view and perform action of completing the step of a task
// 'readonly' - Used when we share the roadmap to other user or when Anchor is seeing the roadmap
export type FormEditModeType = 'edit' | 'create' | 'view' | 'readonly';

export type RoadmapExecutionStatusType =
  | 'not_started'
  | 'in_progress'
  | 'completed'
  | 'overdue';

export type StepStatusType = 'incomplete' | 'completed' | 'skipped';

export interface StepType {
  step_id: string;
  task_id: string;
  description: string;

  /** @deprecated Use `status` instead. Will be removed in a future API version. */
  completed: boolean;
  number: number;
  status?: StepStatusType;
}

export interface TaskType {
  task_id: string;
  milestone_id: string;
  roadmap_id: string;
  user_id?: string;
  title: string;
  description: string;
  day: number;
  /** @deprecated Use `status` instead. Will be removed in a future API version. */
  completed?: boolean;
  steps: StepType[];
  date?: string;
  rationale?: string;
  est_minutes?: number;
  dependencies?: string; // Parse string to get array
  confidence?: string;

  status: RoadmapExecutionStatusType;

  phase_number?: number;
  milestone_number?: number;
  task_number?: number;
}

export interface MilestoneType {
  milestone_id: string;
  roadmap_id: string;
  user_id?: string;
  sub_goal: string;
  description: string;
  day: number;
  /** @deprecated Use `status` instead. Will be removed in a future API version. */
  reached?: boolean;
  tasks: TaskType[];
  date?: string;

  phase_id?: string;
  acceptance_test?: string;
  duration_days_min?: number;
  duration_days_max?: number;
  order_index?: number;
  resources_forecast?: string; // JSON stringified object

  spikes?: Spike[];
  risks?: Risk[];

  status: RoadmapExecutionStatusType;
}

type RoadmapGenerationStatusType =
  | 'pending'
  | 'processing'
  | 'completed'
  | 'failed';

export interface RoadmapType {
  roadmap_id: string;
  user_id?: string;
  goal: string;
  description: string;
  days: number;
  completed: boolean;
  start_date: string; // ISO string
  milestones: MilestoneType[];
  reason?: string;

  // frontend calculated properties
  progress?: number;
  daysRemainingTillNextMilestone?: number;

  type?: 'custom_made' | 'ai_generated';
  /**
   * Set by the server (drserver#130): this roadmap was running before Pro
   * gating shipped and keeps the old free rules. Missing on a roadmap that
   * was loaded before the server sent it.
   */
  legacy_free?: boolean;
  phases?: Phase[];

  job_id?: string;
  generation_status?: RoadmapGenerationStatusType;

  anchor_id?: string;
  anchor?: {
    id: string;
    name: string;
    email: string;
  };

  archived?: boolean;
  paused_at?: string | null; // ISO 8601 UTC timestamp; null = not paused
  share_token?: string | null; // present on owned roadmaps; null = not shared
}

export interface Phase {
  phase_id: string;
  roadmap_id: string;
  name: string;
  description: string;
  order_index: number;
  duration_weeks: string;
  milestones?: MilestoneType[];
  status: RoadmapExecutionStatusType;
}

export interface Spike {
  spike_id: string;
  milestone_id: string;
  description: string;
  timebox_days: number;
}

export interface Risk {
  risk_id: string;
  milestone_id: string;
  description: string;
  severity: 'low' | 'medium' | 'high';
}

export interface RoadmapCreationJobResponse {
  job_id: string;
  message: string;
  roadmap_id: string;
  status: RoadmapGenerationStatusType;
  ws_url: string;
}

export interface RoadmapCreationJobStatusResponse {
  error: string;
  job_id: string;
  progress: number;
  status: RoadmapGenerationStatusType;

  result?: {
    roadmap_id: string;
  };
}

// ─── Plan Import ─────────────────────────────────────────────────────────────

export type ImportFidelityType = 'high' | 'medium' | 'low';

export interface ImportNotesType {
  source_summary: string;
  fidelity: ImportFidelityType;
  inferred: string[];
  dropped: string[];
}

export interface ImportPlanContextType {
  goalName?: string;
  targetCompletionDate?: string;
  weeklyTimeCommitment?: string;
  workFrequency?: string;
  currentSkillLevel?: string;
  constraints?: string;
  additionalContext?: string;
}

// ─── Next Milestone Generation ────────────────────────────────────────────────

export interface MilestoneReviewAnswers {
  completionStatus?: string;
  whatWorked?: string;
  whatDidntWork?: string;
  obstacles?: string;
  paceFeedback?: string;
  clarityFeedback?: string;
  goingForward?: string;
}

export interface GenerateNextMilestoneRequest {
  goalName: string;
  goalDescription: string;
  goalImportance: string;
  targetCompletionDate: string;
  weeklyTimeCommitment: string;
  workFrequency: string;
  constraints: string;
  currentSkillLevel: string;
  additionalContext: string;
  review: MilestoneReviewAnswers;
}

export interface NextMilestoneJobResponse {
  job_id: string;
  milestone_id: string;
  roadmap_id: string;
  status: RoadmapGenerationStatusType;
  message: string;
  ws_url: string;
}

export interface MilestoneJobProgressData {
  adjusted?: boolean;
  rationale?: string;
  milestone_id?: string;
  roadmap_id?: string;
  error?: string;
}

export interface MilestoneJobStatusFrameType {
  type: 'status' | 'progress' | 'complete' | 'error' | 'pong';
  job_id: string;
  status: RoadmapGenerationStatusType | 'failed';
  progress: number;
  message: string;
  data?: MilestoneJobProgressData;
}
