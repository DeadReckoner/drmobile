import type {
  MilestoneType,
  Phase,
  RoadmapType,
  TaskType,
} from '@/hooks/roadmap/types/roadmap.types';

/**
 * Universal helper to get all milestones from a roadmap, regardless of type.
 * - AI-generated roadmaps: milestones are in phases
 * - Custom/manual roadmaps: milestones are in top-level array
 */
export const getAllMilestones = (roadmap: RoadmapType): MilestoneType[] => {
  if (roadmap.phases && roadmap.phases.length > 0) {
    // AI-generated: get from phases
    return roadmap.phases.flatMap((phase) => phase.milestones || []);
  }
  // Custom/manual: use top-level array
  return roadmap.milestones || [];
};

const UNSET_DATE = '0001-01-01T00:00:00Z';

export const isRoadmapStarted = (roadmap: RoadmapType): boolean => {
  const milestones = getAllMilestones(roadmap);
  return !!(
    roadmap.start_date &&
    roadmap.start_date !== UNSET_DATE &&
    milestones?.[0]?.date &&
    milestones?.[0]?.date !== UNSET_DATE
  );
};

export const structureRoadmapApiPayload = (roadmap: Partial<RoadmapType>) => {
  return removeIds(roadmap);
};

// Progress rolls up in three levels, each level weighing its parts evenly:
//   milestone = completed tasks / all of its tasks
//   phase     = average of its milestones
//   roadmap   = average of its phases (of its milestones when it has no phases)
// So in a phase of 4 milestones each milestone is worth 25% of the phase, and a
// milestone that is 10% done adds 2.5%. The fractions below are exact (0..1);
// only the value shown is rounded, so rounding never compounds across levels.

// Support both the new status field and the legacy completed / reached flags.
const isTaskDone = (task: TaskType): boolean =>
  task.status === 'completed' || !!task.completed;

const isMilestoneDone = (milestone: MilestoneType): boolean =>
  milestone.status === 'completed' || !!milestone.reached;

const average = (values: number[]): number =>
  values.length === 0
    ? 0
    : values.reduce((sum, value) => sum + value, 0) / values.length;

const milestoneFraction = (milestone: MilestoneType): number => {
  // A milestone marked reached is done whatever its tasks say. Without this a
  // reached milestone with no tasks would hold its phase below 100% for good.
  if (isMilestoneDone(milestone)) return 1;
  // The server leaves `tasks` out of a milestone that has none yet.
  const tasks = milestone.tasks ?? [];
  if (tasks.length === 0) return 0;
  return tasks.filter(isTaskDone).length / tasks.length;
};

const phaseFraction = (phase: Phase): number =>
  average((phase.milestones ?? []).map(milestoneFraction));

const roadmapFraction = (roadmap: RoadmapType): number => {
  // A phase with no milestones has nothing to complete, so it is left out
  // rather than counted as 0% forever.
  const phases = (roadmap.phases ?? []).filter(
    (phase) => (phase.milestones ?? []).length > 0,
  );
  if (phases.length > 0) return average(phases.map(phaseFraction));
  return average(getAllMilestones(roadmap).map(milestoneFraction));
};

// Whole percent for display. Any progress shows at least 1%, and 100% is kept
// for when everything is done, so a bar never reads "0%" after a completed
// task or "100%" with work left.
const toPercent = (fraction: number): number => {
  if (fraction <= 0) return 0;
  if (fraction >= 1) return 100;
  return Math.min(99, Math.max(1, Math.round(fraction * 100)));
};

export const calculateMilestoneProgress = (milestone: MilestoneType): number =>
  toPercent(milestoneFraction(milestone));

export const calculatePhaseProgress = (phase: Phase): number =>
  toPercent(phaseFraction(phase));

export const calculateRoadmapProgress = (roadmap: RoadmapType): number =>
  toPercent(roadmapFraction(roadmap));

interface BadgeLabelParts {
  phase?: number | string;
  milestone?: number | string;
  task?: number | string;
}

const isValidValue = (value: number | string | undefined): boolean =>
  value !== undefined && value !== null && value !== '';

export const buildBadgeLabel = ({
  phase,
  milestone,
  task,
}: BadgeLabelParts): string => {
  const parts: string[] = [];
  if (isValidValue(phase)) parts.push(`P${phase}`);
  if (isValidValue(milestone)) parts.push(`M${milestone}`);
  if (isValidValue(task)) parts.push(`T${task}`);
  return parts.join(' · ');
};

/**
 * Centralised "ongoing" finders.
 * Prefers items with status 'in_progress', but falls back to first non-completed item
 * for backwards compatibility with data that may not have status field set.
 */
export const findOngoingPhase = (phases: Phase[]): Phase | undefined => {
  // First try to find one explicitly marked as in_progress
  const inProgress = phases.find((p) => p.status === 'in_progress');
  if (inProgress) return inProgress;
  // Fall back to first non-completed phase
  return phases.find((p) => p.status !== 'completed');
};

export const findOngoingMilestone = (
  milestones: MilestoneType[],
): MilestoneType | undefined => {
  // First try to find one explicitly marked as in_progress
  const inProgress = milestones.find((m) => m.status === 'in_progress');
  if (inProgress) return inProgress;
  // Fall back to first non-completed/non-reached milestone
  return milestones.find((m) => m.status !== 'completed' && !m.reached);
};

export const findOngoingTask = (tasks: TaskType[]): TaskType | undefined => {
  // First try to find one explicitly marked as in_progress
  const inProgress = tasks.find((t) => t.status === 'in_progress');
  if (inProgress) return inProgress;
  // Fall back to first non-completed task
  return tasks.find((t) => t.status !== 'completed' && !t.completed);
};

const ensureIds = (
  milestones: MilestoneType[],
  generateId: () => string,
): MilestoneType[] =>
  milestones.map((milestone) => ({
    ...milestone,
    milestone_id: milestone.milestone_id || generateId(),
    tasks:
      milestone.tasks?.map((task) => ({
        ...task,
        task_id: task.task_id || generateId(),
        steps:
          task.steps?.map((step) => ({
            ...step,
            step_id: step.step_id || generateId(),
          })) || [],
      })) || [],
  }));

export const assignRoadmapIds = (
  roadmap: RoadmapType,
  generateId: () => string,
): RoadmapType => ({
  ...roadmap,
  milestones: ensureIds(roadmap.milestones, generateId),
  phases: roadmap.phases?.map((phase) => ({
    ...phase,
    milestones: ensureIds(phase.milestones ?? [], generateId),
  })),
});

const removeIds = <T>(obj: T): T => {
  if (Array.isArray(obj)) {
    return obj.map(removeIds) as unknown as T;
  } else if (obj !== null && typeof obj === 'object') {
    return Object.entries(obj as Record<string, unknown>).reduce(
      (acc, [key, value]) => {
        if (!key.toLowerCase().endsWith('_id')) {
          (acc as Record<string, unknown>)[key] = removeIds(value);
        }
        return acc;
      },
      {} as Record<string, unknown>,
    ) as T;
  }
  return obj;
};

export const transformRoadmap = (roadmap: RoadmapType): RoadmapType => {
  const milestones = getAllMilestones(roadmap);

  if (milestones.length === 0) {
    return { ...roadmap, milestones: roadmap.milestones || [] };
  }

  const activeMilestone = milestones.find(
    (m) => m.status !== 'completed' && !m.reached,
  );
  if (!activeMilestone) {
    return {
      ...roadmap,
      progress: 100,
      daysRemainingTillNextMilestone: 0,
    };
  }
  return {
    ...roadmap,
    progress: calculateRoadmapProgress(roadmap),
    // The server leaves `tasks` out of a milestone that has none yet.
    daysRemainingTillNextMilestone: (activeMilestone.tasks ?? []).filter(
      (t) => !isTaskDone(t),
    ).length,
  };
};
