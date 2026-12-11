import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';

import {
  addShoppingListItems,
  clearPurchasedShoppingItems,
  deleteShoppingListItem,
  readShoppingList,
  setShoppingItemPurchased,
  type NewShoppingListItem,
  type ShoppingListItem,
} from '../services/shoppingListStorage';

export interface ShoppingListState {
  itemsByUser: Record<string, ShoppingListItem[]>;
  loadedByUser: Record<string, boolean>;
  loadingByUser: Record<string, boolean>;
  savingByUser: Record<string, boolean>;
  errorByUser: Record<string, string | null>;
}

const initialState: ShoppingListState = {
  itemsByUser: {},
  loadedByUser: {},
  loadingByUser: {},
  savingByUser: {},
  errorByUser: {},
};

interface ShoppingThunkConfig {
  state: { shoppingList: ShoppingListState };
  rejectValue: string;
}

export const loadShoppingList = createAsyncThunk<
  { userId: string; items: ShoppingListItem[] },
  string,
  ShoppingThunkConfig
>(
  'shoppingList/load',
  async (userId, { rejectWithValue }) => {
    try {
      return { userId, items: await readShoppingList(userId) };
    } catch {
      return rejectWithValue('Unable to load your shopping list.');
    }
  },
  {
    condition: (userId, { getState }) =>
      !getState().shoppingList.loadedByUser[userId] &&
      !getState().shoppingList.loadingByUser[userId],
  },
);

export type ShoppingMutation =
  | { kind: 'add'; additions: NewShoppingListItem[] }
  | { kind: 'purchase'; itemId: string; purchased: boolean }
  | { kind: 'delete'; itemId: string }
  | { kind: 'clearPurchased' };

export const updateShoppingList = createAsyncThunk<
  { userId: string; items: ShoppingListItem[] },
  { userId: string; mutation: ShoppingMutation },
  ShoppingThunkConfig
>(
  'shoppingList/update',
  async ({ userId, mutation }, { rejectWithValue }) => {
    try {
      let items: ShoppingListItem[];
      switch (mutation.kind) {
        case 'add':
          items = await addShoppingListItems(userId, mutation.additions);
          break;
        case 'purchase':
          items = await setShoppingItemPurchased(
            userId,
            mutation.itemId,
            mutation.purchased,
          );
          break;
        case 'delete':
          items = await deleteShoppingListItem(userId, mutation.itemId);
          break;
        case 'clearPurchased':
          items = await clearPurchasedShoppingItems(userId);
          break;
      }

      return { userId, items };
    } catch {
      return rejectWithValue('Unable to update your shopping list.');
    }
  },
  {
    condition: ({ userId }, { getState }) =>
      getState().shoppingList.loadedByUser[userId] === true &&
      getState().shoppingList.savingByUser[userId] !== true,
  },
);

const shoppingListSlice = createSlice({
  name: 'shoppingList',
  initialState,
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(loadShoppingList.pending, (state, action) => {
        state.loadingByUser[action.meta.arg] = true;
        state.errorByUser[action.meta.arg] = null;
      })
      .addCase(loadShoppingList.fulfilled, (state, action) => {
        const { userId, items } = action.payload;
        state.itemsByUser[userId] = items;
        state.loadedByUser[userId] = true;
        state.loadingByUser[userId] = false;
        state.errorByUser[userId] = null;
      })
      .addCase(loadShoppingList.rejected, (state, action) => {
        if (!action.meta.condition) {
          state.loadingByUser[action.meta.arg] = false;
          state.errorByUser[action.meta.arg] =
            action.payload ?? 'Unable to load your shopping list.';
        }
      })
      .addCase(updateShoppingList.pending, (state, action) => {
        state.savingByUser[action.meta.arg.userId] = true;
        state.errorByUser[action.meta.arg.userId] = null;
      })
      .addCase(updateShoppingList.fulfilled, (state, action) => {
        const { userId, items } = action.payload;
        state.itemsByUser[userId] = items;
        state.savingByUser[userId] = false;
        state.errorByUser[userId] = null;
      })
      .addCase(updateShoppingList.rejected, (state, action) => {
        if (!action.meta.condition) {
          const userId = action.meta.arg.userId;
          state.savingByUser[userId] = false;
          state.errorByUser[userId] =
            action.payload ?? 'Unable to update your shopping list.';
        }
      });
  },
});

export default shoppingListSlice.reducer;
