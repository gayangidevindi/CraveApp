export interface CookingDuration {
  milliseconds: number;
  label: string;
}

export interface CookingProgress {
  stepIndex: number;
  completed: boolean;
}

export interface CookingTimelineState {
  completedSteps: boolean[];
  expandedStepIndex: number;
}

export type CookingAction =
  | 'prepare'
  | 'cut'
  | 'mix'
  | 'season'
  | 'marinate'
  | 'heat'
  | 'fry'
  | 'boil'
  | 'bake'
  | 'grill'
  | 'wait'
  | 'serve'
  | 'generic';

export interface CookingActionPresentation {
  action: CookingAction;
  heading: string;
  icon:
    | 'droplet'
    | 'scissors'
    | 'shuffle'
    | 'sliders'
    | 'clock'
    | 'tool'
    | 'sun'
    | 'send'
    | 'circle';
}

export type CookingTimerPhase = 'idle' | 'running' | 'paused' | 'complete';

export interface CookingTimerState {
  phase: CookingTimerPhase;
  durationMs: number | null;
  durationLabel: string | null;
  remainingMs: number;
  endsAtMs: number | null;
  sourceStepIndex: number;
}

interface DurationMatch {
  index: number;
  end: number;
  text: string;
  milliseconds: number;
}

const durationPattern =
  /(\d+(?:\.\d+)?)\s*(hours?|hrs?|minutes?|mins?|seconds?|secs?)\b/gi;

const cookingActions: {
  action: Exclude<CookingAction, 'generic'>;
  heading: string;
  icon: CookingActionPresentation['icon'];
  pattern: RegExp;
}[] = [
  {
    action: 'serve',
    heading: 'Plate and serve',
    icon: 'send',
    pattern: /\b(?:serve|plate|garnish|dish up|arrange on (?:a )?plate)\b/i,
  },
  {
    action: 'marinate',
    heading: 'Marinate',
    icon: 'clock',
    pattern: /\b(?:marinat\w*|let .* absorb|leave .* to soak)\b/i,
  },
  {
    action: 'wait',
    heading: 'Let it rest',
    icon: 'clock',
    pattern: /\b(?:rest|wait|stand|set aside|leave to cool|cool completely)\b/i,
  },
  {
    action: 'prepare',
    heading: 'Wash and prepare',
    icon: 'droplet',
    pattern: /\b(?:wash|rinse|clean|drain|peel|trim|pat dry|prepare)\b/i,
  },
  {
    action: 'cut',
    heading: 'Cut and chop',
    icon: 'scissors',
    pattern: /\b(?:chop|dice|mince|slice|cut|grate|shred|halve|quarter)\b/i,
  },
  {
    action: 'mix',
    heading: 'Mix together',
    icon: 'shuffle',
    pattern: /\b(?:mix|stir|whisk|combine|fold|beat|blend|toss)\b/i,
  },
  {
    action: 'season',
    heading: 'Season',
    icon: 'sliders',
    pattern: /\b(?:season|salt|pepper|spice|sprinkle|add .* herbs)\b/i,
  },
  {
    action: 'fry',
    heading: 'Fry',
    icon: 'tool',
    pattern: /\b(?:fry|frying|saute|sauté|deep-fry|pan-fry|stir-fry)\b/i,
  },
  {
    action: 'boil',
    heading: 'Boil or simmer',
    icon: 'tool',
    pattern: /\b(?:boil|simmer|poach|blanch)\b/i,
  },
  {
    action: 'bake',
    heading: 'Bake or roast',
    icon: 'sun',
    pattern: /\b(?:bake|roast|oven|broil)\b/i,
  },
  {
    action: 'grill',
    heading: 'Grill',
    icon: 'tool',
    pattern: /\b(?:grill|barbecue|barbeque|chargrill)\b/i,
  },
  {
    action: 'heat',
    heading: 'Heat the pan',
    icon: 'tool',
    pattern: /\b(?:heat|warm|melt|preheat|bring .* to a boil)\b/i,
  },
];

export function classifyCookingAction(
  instruction: string | null | undefined,
): CookingActionPresentation {
  const text = instruction?.trim() ?? '';

  if (text.length === 0) {
    return { action: 'generic', heading: 'Step', icon: 'circle' };
  }

  const match = cookingActions.find(({ pattern }) => pattern.test(text));
  return match
    ? {
        action: match.action,
        heading: match.heading,
        icon: match.icon,
      }
    : { action: 'generic', heading: 'Step', icon: 'circle' };
}

export function createCookingTimelineState(
  stepCount: number,
): CookingTimelineState {
  return {
    completedSteps: Array.from(
      { length: Math.max(0, stepCount) },
      () => false,
    ),
    expandedStepIndex: 0,
  };
}

export function selectCookingStep(
  state: CookingTimelineState,
  stepIndex: number,
): CookingTimelineState {
  if (
    !Number.isInteger(stepIndex) ||
    stepIndex < 0 ||
    stepIndex >= state.completedSteps.length
  ) {
    return state;
  }

  return { ...state, expandedStepIndex: stepIndex };
}

export function toggleCookingStepCompletion(
  state: CookingTimelineState,
  stepIndex: number,
): CookingTimelineState {
  if (
    !Number.isInteger(stepIndex) ||
    stepIndex < 0 ||
    stepIndex >= state.completedSteps.length
  ) {
    return state;
  }

  const completedSteps = [...state.completedSteps];
  completedSteps[stepIndex] = !completedSteps[stepIndex];

  return {
    completedSteps,
    expandedStepIndex: completedSteps[stepIndex]
      ? getNextIncompleteStep(completedSteps, stepIndex) ?? stepIndex
      : stepIndex,
  };
}

export function getNextIncompleteStep(
  completedSteps: readonly boolean[],
  afterIndex: number,
): number | null {
  for (let offset = 1; offset <= completedSteps.length; offset += 1) {
    const index = (afterIndex + offset) % completedSteps.length;
    if (completedSteps[index] === false) {
      return index;
    }
  }

  return null;
}

export function getCookingProgressPercentage(
  completedSteps: readonly boolean[],
): number {
  if (completedSteps.length === 0) {
    return 0;
  }

  const completedCount = completedSteps.filter(Boolean).length;
  return Math.round((completedCount / completedSteps.length) * 100);
}

export function resetCookingTimelineState(
  stepCount: number,
): CookingTimelineState {
  return createCookingTimelineState(stepCount);
}

export function extractCookingDuration(
  instruction: string,
): CookingDuration | null {
  const matches: DurationMatch[] = [];
  let match: RegExpExecArray | null;

  durationPattern.lastIndex = 0;
  while ((match = durationPattern.exec(instruction)) !== null) {
    const amount = Number(match[1]);
    const unit = (match[2] ?? '').toLowerCase();
    const multiplier = unit.startsWith('h')
      ? 60 * 60 * 1000
      : unit.startsWith('m')
        ? 60 * 1000
        : 1000;

    if (!Number.isFinite(amount) || amount <= 0) {
      continue;
    }

    matches.push({
      index: match.index,
      end: match.index + match[0].length,
      text: match[0].trim(),
      milliseconds: Math.round(amount * multiplier),
    });
  }

  if (matches.length === 0 || isDurationRange(instruction, matches[0])) {
    return null;
  }

  for (let index = 1; index < matches.length; index += 1) {
    const previous = matches[index - 1];
    const current = matches[index];
    if (
      previous === undefined ||
      current === undefined ||
      !/^\s*(?:and\s*)?$/i.test(
        instruction.slice(previous.end, current.index),
      ) ||
      isDurationRange(instruction, current)
    ) {
      return null;
    }
  }

  const milliseconds = matches.reduce(
    (total, duration) => total + duration.milliseconds,
    0,
  );
  if (milliseconds <= 0) {
    return null;
  }

  return {
    milliseconds,
    label: matches.map((duration) => duration.text).join(' '),
  };
}

function isDurationRange(
  instruction: string,
  duration: DurationMatch | undefined,
): boolean {
  if (duration === undefined) {
    return false;
  }

  const prefix = instruction.slice(0, duration.index);
  return (
    /\d+(?:\.\d+)?\s*(?:[-–—]|to|and)\s*$/i.test(prefix) ||
    /(?:^|[\s(])[-–—]\s*$/.test(prefix)
  );
}

export function createCookingProgress(): CookingProgress {
  return { stepIndex: 0, completed: false };
}

export function advanceCookingProgress(
  progress: CookingProgress,
  stepCount: number,
): CookingProgress {
  if (stepCount <= 0 || progress.completed) {
    return progress;
  }

  if (progress.stepIndex >= stepCount - 1) {
    return { ...progress, completed: true };
  }

  return { stepIndex: progress.stepIndex + 1, completed: false };
}

export function previousCookingProgress(
  progress: CookingProgress,
): CookingProgress {
  if (progress.completed) {
    return { stepIndex: Math.max(0, progress.stepIndex), completed: false };
  }

  return {
    stepIndex: Math.max(0, progress.stepIndex - 1),
    completed: false,
  };
}

export function restartCookingProgress(): CookingProgress {
  return createCookingProgress();
}

export function getVisibleStepIndices(
  stepCount: number,
  currentStep: number,
  maxVisible = 7,
): number[] {
  if (stepCount <= 0 || maxVisible <= 0) {
    return [];
  }

  const visibleCount = Math.min(stepCount, maxVisible);
  const start = Math.min(
    Math.max(0, currentStep - Math.floor(visibleCount / 2)),
    stepCount - visibleCount,
  );

  return Array.from({ length: visibleCount }, (_, index) => start + index);
}

export function createCookingTimer(
  duration: CookingDuration | null,
  sourceStepIndex: number,
): CookingTimerState {
  return {
    phase: 'idle',
    durationMs: duration?.milliseconds ?? null,
    durationLabel: duration?.label ?? null,
    remainingMs: duration?.milliseconds ?? 0,
    endsAtMs: null,
    sourceStepIndex,
  };
}

export function prepareCookingTimerForStep(
  timer: CookingTimerState,
  duration: CookingDuration | null,
  sourceStepIndex: number,
): CookingTimerState {
  if (timer.phase === 'running' || timer.phase === 'paused') {
    return timer;
  }

  return createCookingTimer(duration, sourceStepIndex);
}

export function startCookingTimer(
  timer: CookingTimerState,
  now: number,
): CookingTimerState {
  if (
    timer.phase !== 'idle' ||
    timer.durationMs === null ||
    timer.remainingMs <= 0
  ) {
    return timer;
  }

  return {
    ...timer,
    phase: 'running',
    endsAtMs: now + timer.remainingMs,
  };
}

export function pauseCookingTimer(
  timer: CookingTimerState,
  now: number,
): CookingTimerState {
  if (timer.phase !== 'running' || timer.endsAtMs === null) {
    return timer;
  }

  const remainingMs = Math.max(0, timer.endsAtMs - now);
  return {
    ...timer,
    phase: remainingMs === 0 ? 'complete' : 'paused',
    remainingMs,
    endsAtMs: null,
  };
}

export function resumeCookingTimer(
  timer: CookingTimerState,
  now: number,
): CookingTimerState {
  if (timer.phase !== 'paused' || timer.remainingMs <= 0) {
    return timer;
  }

  return {
    ...timer,
    phase: 'running',
    endsAtMs: now + timer.remainingMs,
  };
}

export function resetCookingTimer(timer: CookingTimerState): CookingTimerState {
  return {
    ...timer,
    phase: 'idle',
    remainingMs: timer.durationMs ?? 0,
    endsAtMs: null,
  };
}

export function clearCookingTimer(timer: CookingTimerState): CookingTimerState {
  return {
    ...timer,
    phase: 'idle',
    durationMs: null,
    durationLabel: null,
    remainingMs: 0,
    endsAtMs: null,
  };
}

export function updateCookingTimer(
  timer: CookingTimerState,
  now: number,
): CookingTimerState {
  if (timer.phase !== 'running' || timer.endsAtMs === null) {
    return timer;
  }

  const remainingMs = Math.max(0, timer.endsAtMs - now);
  if (remainingMs === 0) {
    return { ...timer, phase: 'complete', remainingMs, endsAtMs: null };
  }

  if (remainingMs === timer.remainingMs) {
    return timer;
  }

  return { ...timer, remainingMs };
}

export function formatTimerCountdown(milliseconds: number): string {
  const totalSeconds = Math.max(0, Math.ceil(milliseconds / 1000));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  if (hours > 0) {
    return `${padTime(hours)}:${padTime(minutes)}:${padTime(seconds)}`;
  }

  return `${padTime(minutes)}:${padTime(seconds)}`;
}

function padTime(value: number): string {
  return String(value).padStart(2, '0');
}

export function subscribeToTimerTicks(
  onTick: () => void,
): () => void {
  const interval = setInterval(onTick, 1000);
  return () => clearInterval(interval);
}
