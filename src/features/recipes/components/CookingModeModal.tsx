import { Feather } from '@expo/vector-icons';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef, useState, type ComponentProps } from 'react';
import {
  Animated,
  AppState,
  Image,
  LayoutAnimation,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  UIManager,
  View,
  useWindowDimensions,
  type ScrollViewInstance,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ConfirmationDialog } from '../../../shared/components/ConfirmationDialog';
import { CustomButton } from '../../../shared/components/CustomButton';
import { SystemNavigationBar } from '../../../shared/components/SystemNavigationBar';
import { useReducedMotion } from '../../../shared/hooks/useReducedMotion';
import { useCraveThemeStyles } from '../../../shared/theme/useCraveTheme';
import type { CraveTheme } from '../../../shared/theme/theme';
import type { MealDetails } from '../services/mealApi';
import type { RecipeInstruction } from '../utils/recipeDetails';
import {
  classifyCookingAction,
  createCookingTimelineState,
  createCookingTimer,
  extractCookingDuration,
  formatTimerCountdown,
  getCookingProgressPercentage,
  pauseCookingTimer,
  resetCookingTimelineState,
  resetCookingTimer,
  resumeCookingTimer,
  selectCookingStep,
  startCookingTimer,
  subscribeToTimerTicks,
  toggleCookingStepCompletion,
  updateCookingTimer,
  type CookingTimerState,
} from '../utils/cookingMode';

type FeatherIconName = ComponentProps<typeof Feather>['name'];

interface CookingModeModalProps {
  meal: MealDetails;
  instructions: readonly RecipeInstruction[];
  onClose: () => void;
}

export function CookingModeModal({
  meal,
  instructions,
  onClose,
}: CookingModeModalProps) {
  const { theme, styles } = useCraveThemeStyles(createStyles);
  const { width } = useWindowDimensions();
  const reducedMotion = useReducedMotion();
  const [timeline, setTimeline] = useState(() =>
    createCookingTimelineState(instructions.length),
  );
  const [timersByStep, setTimersByStep] = useState<
    Record<number, CookingTimerState>
  >({});
  const [imageFailed, setImageFailed] = useState(false);
  const [showRestartConfirmation, setShowRestartConfirmation] =
    useState(false);
  const [progressValue] = useState(() => new Animated.Value(0));
  const [completionScale] = useState(() => new Animated.Value(1));
  const [bodyReveal] = useState(() => new Animated.Value(1));
  const scrollView = useRef<ScrollViewInstance>(null);
  const stepOffsets = useRef<Record<number, number>>({});
  const scrollTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);
  const title = meal.strMeal.trim() || 'Your recipe';
  const completedCount = timeline.completedSteps.filter(Boolean).length;
  const progressPercentage = getCookingProgressPercentage(
    timeline.completedSteps,
  );
  const allStepsCompleted =
    instructions.length > 0 && completedCount === instructions.length;
  const activeIndex = timeline.expandedStepIndex;
  const maxContentWidth = Math.min(860, Math.max(0, width - 24));
  const heroHeight = width < 380 ? 124 : width >= 760 ? 156 : 140;
  const hasRunningTimer = Object.values(timersByStep).some(
    (timer) => timer.phase === 'running',
  );

  useEffect(() => {
    if (Platform.OS === 'android') {
      UIManager.setLayoutAnimationEnabledExperimental?.(true);
    }
  }, []);

  useEffect(() => {
    const targetProgress =
      timeline.completedSteps.length === 0
        ? 0
        : completedCount / timeline.completedSteps.length;

    if (reducedMotion) {
      progressValue.setValue(targetProgress);
      return;
    }

    const animation = Animated.timing(progressValue, {
      toValue: targetProgress,
      duration: 260,
      useNativeDriver: false,
    });
    animation.start();
    return () => animation.stop();
  }, [
    completedCount,
    progressValue,
    reducedMotion,
    timeline.completedSteps.length,
  ]);

  useEffect(() => {
    if (reducedMotion) {
      completionScale.setValue(1);
      return;
    }

    completionScale.setValue(0.82);
    const animation = Animated.spring(completionScale, {
      toValue: 1,
      damping: 12,
      stiffness: 190,
      useNativeDriver: Platform.OS !== 'web',
    });
    animation.start();
    return () => animation.stop();
  }, [completedCount, completionScale, reducedMotion]);

  useEffect(() => {
    if (reducedMotion) {
      bodyReveal.setValue(1);
      return;
    }

    bodyReveal.setValue(0);
    const animation = Animated.timing(bodyReveal, {
      toValue: 1,
      duration: 180,
      useNativeDriver: Platform.OS !== 'web',
    });
    animation.start();
    return () => animation.stop();
  }, [activeIndex, bodyReveal, reducedMotion]);

  useEffect(() => {
    if (activeIndex < 0 || activeIndex >= instructions.length) {
      return;
    }

    if (scrollTimeout.current !== null) {
      clearTimeout(scrollTimeout.current);
    }

    scrollTimeout.current = setTimeout(() => {
      const offset = stepOffsets.current[activeIndex];
      if (offset !== undefined) {
        scrollView.current?.scrollTo({
          y: Math.max(0, offset - 8),
          animated: !reducedMotion,
        });
      }
    }, 80);

    return () => {
      if (scrollTimeout.current !== null) {
        clearTimeout(scrollTimeout.current);
        scrollTimeout.current = null;
      }
    };
  }, [activeIndex, instructions.length, reducedMotion]);

  useEffect(() => {
    if (!hasRunningTimer) {
      return;
    }

    const updateTimers = () => {
      setTimersByStep((currentTimers) => {
        let changed = false;
        const nextTimers = { ...currentTimers };

        for (const [stepKey, timer] of Object.entries(currentTimers)) {
          if (timer.phase !== 'running') {
            continue;
          }

          const updated = updateCookingTimer(timer, Date.now());
          if (updated !== timer) {
            nextTimers[Number(stepKey)] = updated;
            changed = true;
          }
        }

        return changed ? nextTimers : currentTimers;
      });
    };

    const stopTicker = subscribeToTimerTicks(updateTimers);
    const appStateSubscription = AppState.addEventListener(
      'change',
      (nextState) => {
        if (nextState === 'active') {
          updateTimers();
        }
      },
    );
    updateTimers();

    return () => {
      stopTicker();
      appStateSubscription.remove();
    };
  }, [hasRunningTimer]);

  useEffect(
    () => () => {
      if (scrollTimeout.current !== null) {
        clearTimeout(scrollTimeout.current);
      }
    },
    [],
  );

  const handleSelectStep = (stepIndex: number) => {
    animateLayoutChange();
    setTimeline((current) => selectCookingStep(current, stepIndex));
  };

  const handleToggleCompletion = (stepIndex: number) => {
    animateLayoutChange();
    setTimeline((current) =>
      toggleCookingStepCompletion(current, stepIndex),
    );
  };

  const updateTimer = (
    stepIndex: number,
    update: (timer: CookingTimerState) => CookingTimerState,
  ) => {
    const duration = extractCookingDuration(
      instructions[stepIndex]?.text ?? '',
    );
    setTimersByStep((current) => {
      const timer =
        current[stepIndex] ?? createCookingTimer(duration, stepIndex);
      return { ...current, [stepIndex]: update(timer) };
    });
  };

  const restartCooking = () => {
    animateLayoutChange();
    setTimeline(resetCookingTimelineState(instructions.length));
    setTimersByStep({});
    setShowRestartConfirmation(false);
    setImageFailed(false);
  };

  const animateLayoutChange = () => {
    if (!reducedMotion && Platform.OS !== 'web') {
      LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    }
  };

  const progressWidth = progressValue.interpolate({
    inputRange: [0, 1],
    outputRange: ['0%', '100%'],
  });

  return (
    <Modal
      visible
      animationType={reducedMotion ? 'none' : 'slide'}
      onRequestClose={onClose}
      backdropColor={theme.colors.background}
    >
      <SafeAreaView
        style={styles.safeArea}
        edges={['top', 'bottom', 'left', 'right']}
      >
        <StatusBar
          style={theme.mode === 'dark' ? 'light' : 'dark'}
          animated={!reducedMotion}
        />
        <SystemNavigationBar mode={theme.mode} />
        <View style={[styles.content, { maxWidth: maxContentWidth }]}>
          <View style={[styles.hero, { height: heroHeight }]}>
            {meal.strMealThumb && !imageFailed ? (
              <Image
                source={{ uri: meal.strMealThumb }}
                style={StyleSheet.absoluteFill}
                resizeMode="cover"
                onError={() => setImageFailed(true)}
                accessibilityLabel={`${title} recipe photograph`}
              />
            ) : (
              <View style={styles.heroFallback}>
                <Feather
                  name="coffee"
                  size={42}
                  color={theme.colors.deepOrange}
                  accessible={false}
                />
              </View>
            )}
            <View
              pointerEvents="none"
              style={styles.heroOverlay}
            />
            <View style={styles.heroContent}>
              <View style={styles.heroTitleGroup}>
                <Text style={styles.eyebrow}>COOKING MODE</Text>
                <Text style={styles.heroTitle}>{title}</Text>
              </View>
              <Pressable
                onPress={onClose}
                accessibilityRole="button"
                accessibilityLabel="Close Cooking Mode"
                hitSlop={8}
                style={({ pressed }) => [
                  styles.closeButton,
                  pressed && styles.pressed,
                ]}
              >
                <Feather
                  name="x"
                  size={22}
                  color={theme.colors.white}
                  accessible={false}
                />
              </Pressable>
            </View>
          </View>

          <View style={styles.progressSection}>
            <View style={styles.progressSummary}>
              <View style={styles.progressLabelGroup}>
                <Feather
                  name="check-circle"
                  size={17}
                  color={theme.colors.deepOrange}
                  accessible={false}
                />
                <Text style={styles.progressText}>
                  {completedCount} of {instructions.length} steps completed
                </Text>
              </View>
              <Text style={styles.progressPercent}>{progressPercentage}%</Text>
            </View>
            <View
              accessibilityRole="progressbar"
              accessibilityLabel="Cooking steps completed"
              accessibilityValue={{
                min: 0,
                max: instructions.length,
                now: completedCount,
                text: `${progressPercentage}%`,
              }}
              style={styles.progressTrack}
            >
              <Animated.View
                style={[styles.progressFill, { width: progressWidth }]}
              />
            </View>
          </View>

          {allStepsCompleted ? (
            <ScrollView
              contentContainerStyle={styles.completionContent}
              showsVerticalScrollIndicator={false}
            >
              <Animated.View
                style={[
                  styles.successIcon,
                  { transform: [{ scale: completionScale }] },
                ]}
              >
                <Feather
                  name="award"
                  size={42}
                  color={theme.colors.onPrimary}
                  accessible={false}
                />
              </Animated.View>
              <Text style={styles.completionTitle} accessibilityRole="header">
                Great job, Chef!
              </Text>
              <Text style={styles.completionSummary}>
                You&apos;ve completed all the cooking steps.
              </Text>
              <Text style={styles.completionStepCount}>
                {completedCount} {completedCount === 1 ? 'step' : 'steps'} done
              </Text>
              <View style={styles.completionActions}>
                <CustomButton
                  title="View Recipe"
                  icon="book-open"
                  variant="outline"
                  onPress={onClose}
                  style={styles.completionButton}
                />
                <CustomButton
                  title="Cook Again"
                  icon="rotate-ccw"
                  onPress={() => setShowRestartConfirmation(true)}
                  style={styles.completionButton}
                  textStyle={{ color: theme.colors.onPrimary }}
                />
              </View>
            </ScrollView>
          ) : (
            <ScrollView
              ref={scrollView}
              style={styles.timelineScroll}
              contentContainerStyle={styles.timelineContent}
              showsVerticalScrollIndicator
              keyboardShouldPersistTaps="handled"
            >
              <View style={styles.timelineHeading}>
                <View>
                  <Text style={styles.sectionTitle}>Cooking timeline</Text>
                  <Text style={styles.sectionSubtitle}>
                    Tap any step to review it
                  </Text>
                </View>
                {activeIndex >= 0 && instructions.length > 0 ? (
                  <View style={styles.activeBadge}>
                    <View style={styles.activeDot} />
                    <Text style={styles.activeBadgeText}>
                      {timeline.completedSteps[activeIndex]
                        ? 'REVIEWING'
                        : 'IN PROGRESS'}
                    </Text>
                  </View>
                ) : null}
              </View>

              {instructions.length === 0 ? (
                <View style={styles.emptyState}>
                  <Feather
                    name="book-open"
                    size={28}
                    color={theme.colors.deepOrange}
                    accessible={false}
                  />
                  <Text style={styles.emptyTitle}>
                    No cooking instructions available
                  </Text>
                  <Text style={styles.emptyText}>
                    Return to the recipe to review what is available.
                  </Text>
                </View>
              ) : (
                instructions.map((instruction, stepIndex) => {
                  const instructionText =
                    typeof instruction.text === 'string'
                      ? instruction.text
                      : '';
                  const expanded = activeIndex === stepIndex;
                  const completed =
                    timeline.completedSteps[stepIndex] === true;
                  const action = classifyCookingAction(instructionText);
                  const duration = extractCookingDuration(instructionText);
                  const timer =
                    timersByStep[stepIndex] ??
                    createCookingTimer(duration, stepIndex);

                  return (
                    <View
                      key={`${instruction.number}-${stepIndex}`}
                      onLayout={(event) => {
                        stepOffsets.current[stepIndex] =
                          event.nativeEvent.layout.y;
                      }}
                      style={styles.timelineRow}
                    >
                      <View style={styles.timelineRail}>
                        <Animated.View
                          style={[
                            styles.timelineNode,
                            completed && styles.timelineNodeCompleted,
                            expanded && !completed && styles.timelineNodeActive,
                            completed && {
                              transform: [{ scale: completionScale }],
                            },
                          ]}
                        >
                          <Feather
                            name={completed ? 'check' : action.icon}
                            size={17}
                            color={
                              completed
                                ? theme.colors.white
                                : expanded
                                  ? theme.colors.onPrimary
                                  : theme.colors.secondaryText
                            }
                            accessible={false}
                          />
                        </Animated.View>
                        {stepIndex < instructions.length - 1 ? (
                          <View
                            style={[
                              styles.timelineConnector,
                              completed && styles.timelineConnectorCompleted,
                            ]}
                          />
                        ) : null}
                      </View>

                      <View
                        style={[
                          styles.stepCard,
                          expanded && styles.stepCardExpanded,
                          completed && styles.stepCardCompleted,
                        ]}
                      >
                        <Pressable
                          onPress={() => handleSelectStep(stepIndex)}
                          accessibilityRole="button"
                          accessibilityLabel={`Step ${instruction.number}: ${action.heading}${completed ? ', completed' : ''}`}
                          accessibilityHint={
                            expanded
                              ? 'Collapse this step'
                              : 'Expand this step to review the instruction'
                          }
                          accessibilityState={{
                            expanded,
                            checked: completed,
                          }}
                          style={({ pressed }) => [
                            styles.stepHeader,
                            pressed && styles.pressed,
                          ]}
                        >
                          <View style={styles.stepHeaderCopy}>
                            <Text style={styles.stepKicker}>
                              STEP {instruction.number}
                            </Text>
                            <Text style={styles.stepTitle}>
                              {action.action === 'generic'
                                ? `Step ${instruction.number}`
                                : action.heading}
                            </Text>
                          </View>
                          <View style={styles.stepHeaderActions}>
                            {completed ? (
                              <View style={styles.completedPill}>
                                <Feather
                                  name="check"
                                  size={14}
                                  color={theme.colors.success}
                                  accessible={false}
                                />
                                <Text style={styles.completedPillText}>
                                  Done
                                </Text>
                              </View>
                            ) : null}
                            <Feather
                              name={expanded ? 'chevron-up' : 'chevron-down'}
                              size={20}
                              color={theme.colors.secondaryText}
                              accessible={false}
                            />
                          </View>
                        </Pressable>

                        {expanded ? (
                          <Animated.View
                            style={[
                              styles.stepBody,
                              {
                                opacity: bodyReveal,
                                transform: [
                                  {
                                    translateY: bodyReveal.interpolate({
                                      inputRange: [0, 1],
                                      outputRange: [6, 0],
                                    }),
                                  },
                                ],
                              },
                            ]}
                          >
                            <Text style={styles.instructionText}>
                              {instructionText.trim() ||
                                'No instruction text was provided for this step.'}
                            </Text>
                            {duration ? (
                              <TimerControls
                                durationMs={timer.durationMs ?? duration.milliseconds}
                                durationLabel={timer.durationLabel ?? duration.label}
                                timer={timer}
                                reducedMotion={reducedMotion}
                                styles={styles}
                                theme={theme}
                                onStart={() =>
                                  updateTimer(stepIndex, (current) =>
                                    startCookingTimer(current, Date.now()),
                                  )
                                }
                                onPause={() =>
                                  updateTimer(stepIndex, (current) =>
                                    pauseCookingTimer(current, Date.now()),
                                  )
                                }
                                onResume={() =>
                                  updateTimer(stepIndex, (current) =>
                                    resumeCookingTimer(current, Date.now()),
                                  )
                                }
                                onReset={() =>
                                  updateTimer(stepIndex, resetCookingTimer)
                                }
                              />
                            ) : null}
                            <CustomButton
                              title={
                                completed
                                  ? 'Mark as incomplete'
                                  : 'Mark as completed'
                              }
                              icon={completed ? 'rotate-ccw' : 'check'}
                              variant={completed ? 'outline' : 'primary'}
                              onPress={() =>
                                handleToggleCompletion(stepIndex)
                              }
                              style={styles.completeButton}
                              textStyle={
                                completed
                                  ? { color: theme.colors.deepOrange }
                                  : { color: theme.colors.onPrimary }
                              }
                              accessibilityLabel={
                                completed
                                  ? `Mark step ${instruction.number} as incomplete`
                                  : `Mark step ${instruction.number} as completed`
                              }
                            />
                          </Animated.View>
                        ) : null}
                      </View>
                    </View>
                  );
                })
              )}
            </ScrollView>
          )}
        </View>
      </SafeAreaView>
      <ConfirmationDialog
        visible={showRestartConfirmation}
        title="Cook this recipe again?"
        message="Your completed steps and timers will be reset."
        cancelLabel="Keep completed"
        confirmLabel="Reset steps"
        onCancel={() => setShowRestartConfirmation(false)}
        onConfirm={restartCooking}
      />
    </Modal>
  );
}

interface TimerControlsProps {
  durationMs: number | null;
  durationLabel: string | null;
  timer: CookingTimerState;
  reducedMotion: boolean;
  styles: ReturnType<typeof createStyles>;
  theme: CraveTheme;
  onStart: () => void;
  onPause: () => void;
  onResume: () => void;
  onReset: () => void;
}

function TimerControls({
  durationMs,
  durationLabel,
  timer,
  reducedMotion,
  styles,
  theme,
  onStart,
  onPause,
  onResume,
  onReset,
}: TimerControlsProps) {
  const [timerProgress] = useState(
    () =>
      new Animated.Value(
        durationMs && durationMs > 0
          ? Math.max(0, Math.min(1, timer.remainingMs / durationMs))
          : 0,
      ),
  );
  const progressWidth = timerProgress.interpolate({
    inputRange: [0, 1],
    outputRange: ['0%', '100%'],
  });
  const remainingMs =
    timer.phase === 'idle' ? durationMs ?? 0 : timer.remainingMs;

  useEffect(() => {
    const target =
      durationMs && durationMs > 0
        ? Math.max(0, Math.min(1, remainingMs / durationMs))
        : 0;
    if (reducedMotion) {
      timerProgress.setValue(target);
      return;
    }

    const animation = Animated.timing(timerProgress, {
      toValue: target,
      duration: timer.phase === 'running' ? 850 : 180,
      useNativeDriver: false,
    });
    animation.start();
    return () => animation.stop();
  }, [durationMs, reducedMotion, remainingMs, timer.phase, timerProgress]);

  return (
    <View style={styles.timerCard}>
      <View style={styles.timerHeader}>
        <View style={styles.timerHeading}>
          <Feather
            name="clock"
            size={18}
            color={theme.colors.deepOrange}
            accessible={false}
          />
          <Text style={styles.timerTitle}>Step timer</Text>
        </View>
        <Text style={styles.timerDuration}>{durationLabel}</Text>
      </View>
      <Text
        style={styles.timerCountdown}
        accessibilityLabel={`Timer ${formatTimerCountdown(remainingMs)} remaining`}
        accessibilityLiveRegion={timer.phase === 'complete' ? 'polite' : 'none'}
      >
        {formatTimerCountdown(remainingMs)}
      </Text>
      <View
        accessibilityRole="progressbar"
        accessibilityLabel="Timer progress"
        accessibilityValue={{
          min: 0,
          max: durationMs ?? 0,
          now: Math.max(0, (durationMs ?? 0) - remainingMs),
        }}
        style={styles.timerProgressTrack}
      >
        <Animated.View
          style={[styles.timerProgressFill, { width: progressWidth }]}
        />
      </View>
      {timer.phase === 'complete' ? (
        <Text style={styles.timerCompleteText} accessibilityRole="alert">
          Time&apos;s up! This step&apos;s timer is complete.
        </Text>
      ) : null}
      <View style={styles.timerActions}>
        {timer.phase === 'idle' ? (
          <TimerButton
            label="Start"
            icon="play"
            onPress={onStart}
            primary
            styles={styles}
            theme={theme}
          />
        ) : null}
        {timer.phase === 'running' ? (
          <TimerButton
            label="Pause"
            icon="pause"
            onPress={onPause}
            styles={styles}
            theme={theme}
          />
        ) : null}
        {timer.phase === 'paused' ? (
          <TimerButton
            label="Resume"
            icon="play"
            onPress={onResume}
            primary
            styles={styles}
            theme={theme}
          />
        ) : null}
        <TimerButton
          label="Reset"
          icon="rotate-ccw"
          onPress={onReset}
          styles={styles}
          theme={theme}
        />
      </View>
    </View>
  );
}

interface TimerButtonProps {
  label: string;
  icon: FeatherIconName;
  onPress: () => void;
  primary?: boolean;
  styles: ReturnType<typeof createStyles>;
  theme: CraveTheme;
}

function TimerButton({
  label,
  icon,
  onPress,
  primary = false,
  styles,
  theme,
}: TimerButtonProps) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${label} cooking timer`}
      style={({ pressed }) => [
        styles.timerButton,
        primary ? styles.timerPrimaryButton : styles.timerSecondaryButton,
        pressed && styles.pressed,
      ]}
    >
      <Feather
        name={icon}
        size={16}
        color={
          primary ? theme.colors.onPrimary : theme.colors.deepOrange
        }
        accessible={false}
      />
      <Text
        style={
          primary ? styles.timerPrimaryText : styles.timerSecondaryText
        }
      >
        {label}
      </Text>
    </Pressable>
  );
}

function createStyles(theme: CraveTheme) {
  return StyleSheet.create({
    safeArea: {
      flex: 1,
      alignItems: 'center',
      backgroundColor: theme.colors.background,
    },
    content: {
      width: '100%',
      flex: 1,
      paddingHorizontal: theme.spacing.md,
      paddingTop: theme.spacing.xs,
      paddingBottom: theme.spacing.sm,
      alignSelf: 'center',
    },
    hero: {
      position: 'relative',
      overflow: 'hidden',
      justifyContent: 'flex-end',
      borderRadius: theme.radius.lg,
      backgroundColor: theme.colors.elevatedSurface,
    },
    heroFallback: {
      ...StyleSheet.absoluteFill,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: theme.colors.softYellow,
    },
    heroOverlay: {
      ...StyleSheet.absoluteFill,
      backgroundColor: theme.colors.overlay,
    },
    heroContent: {
      minHeight: 76,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: theme.spacing.sm,
      paddingHorizontal: theme.spacing.md,
      paddingVertical: theme.spacing.sm,
    },
    heroTitleGroup: {
      flex: 1,
      gap: theme.spacing.xxs,
    },
    eyebrow: {
      color: theme.colors.goldenYellow,
      fontSize: theme.typography.overline,
      fontWeight: theme.typography.weight.bold,
      letterSpacing: 1.2,
    },
    heroTitle: {
      color: theme.colors.white,
      fontSize: theme.typography.title,
      lineHeight: theme.typography.lineHeight.title + 2,
      fontWeight: theme.typography.weight.bold,
      textShadowColor: theme.colors.shadow,
      textShadowOffset: { width: 0, height: 1 },
      textShadowRadius: 4,
    },
    closeButton: {
      width: 48,
      height: 48,
      flexShrink: 0,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: theme.radius.pill,
      backgroundColor: theme.colors.overlay,
    },
    pressed: {
      opacity: 0.72,
    },
    progressSection: {
      gap: theme.spacing.xs,
      paddingTop: theme.spacing.sm,
      paddingBottom: theme.spacing.sm,
    },
    progressSummary: {
      minHeight: 28,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: theme.spacing.sm,
    },
    progressLabelGroup: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.xs,
    },
    progressText: {
      color: theme.colors.secondaryText,
      fontSize: theme.typography.caption,
      fontWeight: theme.typography.weight.semibold,
    },
    progressPercent: {
      color: theme.colors.deepOrange,
      fontSize: theme.typography.body,
      fontWeight: theme.typography.weight.bold,
      fontVariant: ['tabular-nums'],
    },
    progressTrack: {
      height: 8,
      overflow: 'hidden',
      borderRadius: theme.radius.pill,
      backgroundColor: theme.colors.border,
    },
    progressFill: {
      height: '100%',
      borderRadius: theme.radius.pill,
      backgroundColor: theme.colors.deepOrange,
    },
    timelineScroll: {
      flex: 1,
      minHeight: 0,
    },
    timelineContent: {
      gap: theme.spacing.sm,
      paddingBottom: theme.spacing.lg,
    },
    timelineHeading: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: theme.spacing.sm,
      paddingVertical: theme.spacing.xs,
    },
    sectionTitle: {
      color: theme.colors.heading,
      fontSize: theme.typography.subtitle,
      lineHeight: theme.typography.lineHeight.heading,
      fontWeight: theme.typography.weight.bold,
    },
    sectionSubtitle: {
      marginTop: 1,
      color: theme.colors.secondaryText,
      fontSize: theme.typography.caption,
    },
    activeBadge: {
      minHeight: 32,
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.xs,
      paddingHorizontal: theme.spacing.sm,
      borderRadius: theme.radius.pill,
      backgroundColor: theme.colors.softYellow,
    },
    activeDot: {
      width: 7,
      height: 7,
      borderRadius: theme.radius.pill,
      backgroundColor: theme.colors.deepOrange,
    },
    activeBadgeText: {
      color: theme.colors.deepOrange,
      fontSize: 10,
      fontWeight: theme.typography.weight.bold,
      letterSpacing: 0.5,
    },
    timelineRow: {
      flexDirection: 'row',
      alignItems: 'stretch',
      gap: theme.spacing.sm,
    },
    timelineRail: {
      width: 32,
      alignItems: 'center',
    },
    timelineNode: {
      zIndex: 1,
      width: 32,
      height: 32,
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: 1,
      borderColor: theme.colors.border,
      borderRadius: theme.radius.pill,
      backgroundColor: theme.colors.card,
    },
    timelineNodeActive: {
      borderColor: theme.colors.deepOrange,
      backgroundColor: theme.colors.deepOrange,
    },
    timelineNodeCompleted: {
      borderColor: theme.colors.success,
      backgroundColor: theme.colors.success,
    },
    timelineConnector: {
      position: 'absolute',
      top: 28,
      bottom: -theme.spacing.sm,
      width: 2,
      backgroundColor: theme.colors.border,
    },
    timelineConnectorCompleted: {
      backgroundColor: theme.colors.success,
    },
    stepCard: {
      flex: 1,
      minWidth: 0,
      overflow: 'hidden',
      borderWidth: 1,
      borderColor: theme.colors.border,
      borderRadius: theme.radius.lg,
      backgroundColor: theme.colors.card,
    },
    stepCardExpanded: {
      borderColor: theme.colors.deepOrange,
      ...theme.shadows.card,
    },
    stepCardCompleted: {
      borderColor: theme.colors.success,
    },
    stepHeader: {
      minHeight: 64,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: theme.spacing.sm,
      paddingHorizontal: theme.spacing.md,
      paddingVertical: theme.spacing.sm,
    },
    stepHeaderCopy: {
      flex: 1,
      gap: 2,
    },
    stepKicker: {
      color: theme.colors.secondaryText,
      fontSize: theme.typography.overline,
      fontWeight: theme.typography.weight.bold,
      letterSpacing: 0.7,
    },
    stepTitle: {
      color: theme.colors.heading,
      fontSize: theme.typography.body,
      lineHeight: theme.typography.lineHeight.body,
      fontWeight: theme.typography.weight.bold,
    },
    stepHeaderActions: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.xs,
    },
    completedPill: {
      minHeight: 28,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 3,
      paddingHorizontal: theme.spacing.xs,
      borderRadius: theme.radius.pill,
      backgroundColor: theme.colors.successBackground,
    },
    completedPillText: {
      color: theme.colors.success,
      fontSize: theme.typography.overline,
      fontWeight: theme.typography.weight.bold,
    },
    stepBody: {
      gap: theme.spacing.md,
      paddingHorizontal: theme.spacing.md,
      paddingBottom: theme.spacing.md,
    },
    instructionText: {
      color: theme.colors.text,
      fontSize: theme.typography.body,
      lineHeight: theme.typography.lineHeight.body + 2,
    },
    completeButton: {
      minHeight: 48,
      marginTop: theme.spacing.xxs,
    },
    timerCard: {
      gap: theme.spacing.sm,
      padding: theme.spacing.md,
      borderWidth: 1,
      borderColor: theme.colors.border,
      borderRadius: theme.radius.md,
      backgroundColor: theme.colors.elevatedSurface,
    },
    timerHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      flexWrap: 'wrap',
      gap: theme.spacing.xs,
    },
    timerHeading: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.xs,
    },
    timerTitle: {
      color: theme.colors.heading,
      fontSize: theme.typography.body,
      fontWeight: theme.typography.weight.bold,
    },
    timerDuration: {
      color: theme.colors.deepOrange,
      fontSize: theme.typography.caption,
      fontWeight: theme.typography.weight.semibold,
    },
    timerCountdown: {
      color: theme.colors.heading,
      fontSize: theme.typography.display,
      lineHeight: theme.typography.lineHeight.display + 4,
      fontWeight: theme.typography.weight.bold,
      fontVariant: ['tabular-nums'],
    },
    timerProgressTrack: {
      height: 6,
      overflow: 'hidden',
      borderRadius: theme.radius.pill,
      backgroundColor: theme.colors.border,
    },
    timerProgressFill: {
      height: '100%',
      borderRadius: theme.radius.pill,
      backgroundColor: theme.colors.deepOrange,
    },
    timerCompleteText: {
      color: theme.colors.success,
      fontSize: theme.typography.caption,
      fontWeight: theme.typography.weight.bold,
    },
    timerActions: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: theme.spacing.xs,
    },
    timerButton: {
      minWidth: 96,
      minHeight: 48,
      flexGrow: 1,
      flexBasis: 110,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: theme.spacing.xs,
      paddingHorizontal: theme.spacing.sm,
      borderRadius: theme.radius.md,
    },
    timerPrimaryButton: {
      backgroundColor: theme.colors.deepOrange,
    },
    timerSecondaryButton: {
      borderWidth: 1,
      borderColor: theme.colors.border,
      backgroundColor: theme.colors.card,
    },
    timerPrimaryText: {
      color: theme.colors.onPrimary,
      fontSize: theme.typography.caption,
      fontWeight: theme.typography.weight.bold,
    },
    timerSecondaryText: {
      color: theme.colors.deepOrange,
      fontSize: theme.typography.caption,
      fontWeight: theme.typography.weight.semibold,
    },
    emptyState: {
      alignItems: 'center',
      gap: theme.spacing.sm,
      padding: theme.spacing.lg,
      borderRadius: theme.radius.lg,
      backgroundColor: theme.colors.card,
    },
    emptyTitle: {
      color: theme.colors.heading,
      fontSize: theme.typography.body,
      fontWeight: theme.typography.weight.bold,
      textAlign: 'center',
    },
    emptyText: {
      color: theme.colors.secondaryText,
      fontSize: theme.typography.caption,
      lineHeight: theme.typography.lineHeight.body,
      textAlign: 'center',
    },
    completionContent: {
      flexGrow: 1,
      alignItems: 'center',
      justifyContent: 'center',
      gap: theme.spacing.md,
      paddingVertical: theme.spacing.lg,
    },
    successIcon: {
      width: 84,
      height: 84,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: theme.radius.pill,
      backgroundColor: theme.colors.success,
    },
    completionTitle: {
      color: theme.colors.heading,
      fontSize: theme.typography.title,
      lineHeight: theme.typography.lineHeight.title,
      fontWeight: theme.typography.weight.bold,
      textAlign: 'center',
    },
    completionSummary: {
      color: theme.colors.secondaryText,
      fontSize: theme.typography.body,
      lineHeight: theme.typography.lineHeight.body,
      textAlign: 'center',
    },
    completionStepCount: {
      color: theme.colors.success,
      fontSize: theme.typography.body,
      fontWeight: theme.typography.weight.semibold,
    },
    completionActions: {
      width: '100%',
      maxWidth: 480,
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: theme.spacing.sm,
      paddingTop: theme.spacing.xs,
    },
    completionButton: {
      flex: 1,
      minWidth: 150,
      minHeight: 48,
    },
  });
}
