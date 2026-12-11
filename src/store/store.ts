import { configureStore } from '@reduxjs/toolkit';

import { mealApi } from '../features/recipes/services/mealApi';
import chatReducer from '../features/chatbot/state/chatSlice';
import favouritesReducer from '../features/recipes/state/favouritesSlice';
import mealPlannerReducer from '../features/recipes/state/mealPlannerSlice';
import profileReducer from '../features/profile/state/profileSlice';
import recentlyViewedReducer from '../features/recipes/state/recentlyViewedSlice';
import recipeSyncReducer from '../features/recipes/state/recipeSyncSlice';
import shoppingListReducer from '../features/recipes/state/shoppingListSlice';
import appReducer from './appSlice';
import authReducer from './authSlice';
import networkReducer from './networkSlice';
import themeReducer from '../shared/theme/themeSlice';

export const store = configureStore({
  reducer: {
    app: appReducer,
    auth: authReducer,
    chat: chatReducer,
    favourites: favouritesReducer,
    mealPlanner: mealPlannerReducer,
    profile: profileReducer,
    recentlyViewed: recentlyViewedReducer,
    recipeSync: recipeSyncReducer,
    shoppingList: shoppingListReducer,
    network: networkReducer,
    theme: themeReducer,
    [mealApi.reducerPath]: mealApi.reducer,
  },
  middleware: (getDefaultMiddleware) =>
    getDefaultMiddleware().concat(mealApi.middleware),
});

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;
