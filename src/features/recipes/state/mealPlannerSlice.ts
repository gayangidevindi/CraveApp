import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';

import {
  readMealPlan,
  removeMealPlanEntry,
  upsertMealPlanEntry,
  type MealPlanEntry,
  type MealSlot,
} from '../services/mealPlannerStorage';

export interface MealPlannerState {
  entriesByUser: Record<string, MealPlanEntry[]>;
  loadedByUser: Record<string, boolean>;
  loadingByUser: Record<string, boolean>;
  savingByUser: Record<string, boolean>;
  errorByUser: Record<string, string | null>;
}

const initialState: MealPlannerState = {
  entriesByUser: {},
  loadedByUser: {},
  loadingByUser: {},
  savingByUser: {},
  errorByUser: {},
};

interface MealPlannerThunkConfig {
  state: { mealPlanner: MealPlannerState };
  rejectValue: string;
}

export const loadMealPlan = createAsyncThunk<
  { userId: string; entries: MealPlanEntry[] },
  string,
  MealPlannerThunkConfig
>(
  'mealPlanner/load',
  async (userId, { rejectWithValue }) => {
    try {
      return { userId, entries: await readMealPlan(userId) };
    } catch {
      return rejectWithValue('Unable to load your meal plan.');
    }
  },
  {
    condition: (userId, { getState }) =>
      !getState().mealPlanner.loadedByUser[userId] &&
      !getState().mealPlanner.loadingByUser[userId],
  },
);

export const savePlannedMeal = createAsyncThunk<
  { userId: string; entries: MealPlanEntry[] },
  { userId: string; entry: MealPlanEntry },
  MealPlannerThunkConfig
>(
  'mealPlanner/save',
  async ({ userId, entry }, { rejectWithValue }) => {
    try {
      return {
        userId,
        entries: await upsertMealPlanEntry(userId, entry),
      };
    } catch {
      return rejectWithValue('Unable to save this meal plan entry.');
    }
  },
  {
    condition: ({ userId }, { getState }) =>
      getState().mealPlanner.loadedByUser[userId] === true &&
      getState().mealPlanner.savingByUser[userId] !== true,
  },
);

export const deletePlannedMeal = createAsyncThunk<
  { userId: string; entries: MealPlanEntry[] },
  { userId: string; date: string; slot: MealSlot },
  MealPlannerThunkConfig
>(
  'mealPlanner/delete',
  async ({ userId, date, slot }, { rejectWithValue }) => {
    try {
      return {
        userId,
        entries: await removeMealPlanEntry(userId, date, slot),
      };
    } catch {
      return rejectWithValue('Unable to remove this planned meal.');
    }
  },
  {
    condition: ({ userId }, { getState }) =>
      getState().mealPlanner.loadedByUser[userId] === true &&
      getState().mealPlanner.savingByUser[userId] !== true,
  },
);

const mealPlannerSlice = createSlice({
  name: 'mealPlanner',
  initialState,
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(loadMealPlan.pending, (state, action) => {
        state.loadingByUser[action.meta.arg] = true;
        state.errorByUser[action.meta.arg] = null;
      })
      .addCase(loadMealPlan.fulfilled, (state, action) => {
        const { userId, entries } = action.payload;
        state.entriesByUser[userId] = entries;
        state.loadedByUser[userId] = true;
        state.loadingByUser[userId] = false;
        state.errorByUser[userId] = null;
      })
      .addCase(loadMealPlan.rejected, (state, action) => {
        if (!action.meta.condition) {
          state.loadingByUser[action.meta.arg] = false;
          state.errorByUser[action.meta.arg] =
            action.payload ?? 'Unable to load your meal plan.';
        }
      })
      .addCase(savePlannedMeal.pending, (state, action) => {
        state.savingByUser[action.meta.arg.userId] = true;
        state.errorByUser[action.meta.arg.userId] = null;
      })
      .addCase(deletePlannedMeal.pending, (state, action) => {
        state.savingByUser[action.meta.arg.userId] = true;
        state.errorByUser[action.meta.arg.userId] = null;
      })
      .addCase(savePlannedMeal.fulfilled, (state, action) => {
        const { userId, entries } = action.payload;
        state.entriesByUser[userId] = entries;
        state.savingByUser[userId] = false;
      })
      .addCase(deletePlannedMeal.fulfilled, (state, action) => {
        const { userId, entries } = action.payload;
        state.entriesByUser[userId] = entries;
        state.savingByUser[userId] = false;
      })
      .addCase(savePlannedMeal.rejected, (state, action) => {
        if (!action.meta.condition) {
          const userId = action.meta.arg.userId;
          state.savingByUser[userId] = false;
          state.errorByUser[userId] =
            action.payload ?? 'Unable to save your meal plan.';
        }
      })
      .addCase(deletePlannedMeal.rejected, (state, action) => {
        if (!action.meta.condition) {
          const userId = action.meta.arg.userId;
          state.savingByUser[userId] = false;
          state.errorByUser[userId] =
            action.payload ?? 'Unable to save your meal plan.';
        }
      });
  },
});

export default mealPlannerSlice.reducer;
