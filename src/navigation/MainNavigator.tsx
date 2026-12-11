import { createNativeStackNavigator } from '@react-navigation/native-stack';

import { RecipeDetailsScreen } from '../features/recipes/screens/RecipeDetailsScreen';
import { IngredientSearchScreen } from '../features/recipes/screens/IngredientSearchScreen';
import { MealPlannerScreen } from '../features/recipes/screens/MealPlannerScreen';
import { ShoppingListScreen } from '../features/recipes/screens/ShoppingListScreen';
import { EditProfileScreen } from '../features/profile/screens/EditProfileScreen';
import { ChatbotScreen } from '../features/chatbot/screens/ChatbotScreen';
import type { MainStackParamList } from './types';
import { MainTabNavigator } from './MainTabNavigator';
import { useCraveTheme } from '../shared/theme/useCraveTheme';

const Stack = createNativeStackNavigator<MainStackParamList>();

export function MainNavigator() {
  const theme = useCraveTheme();

  return (
    <Stack.Navigator
      initialRouteName="MainTabs"
      screenOptions={{
        headerStyle: { backgroundColor: theme.colors.warmCream },
        headerTintColor: theme.colors.darkBrown,
        headerTitleStyle: {
          color: theme.colors.darkBrown,
          fontWeight: theme.typography.weight.semibold,
        },
        contentStyle: { backgroundColor: theme.colors.warmCream },
      }}
    >
      <Stack.Screen
        name="MainTabs"
        component={MainTabNavigator}
        options={{ headerShown: false }}
      />
      <Stack.Screen
        name="RecipeDetails"
        component={RecipeDetailsScreen}
        options={{ headerShown: false }}
      />
      <Stack.Screen
        name="IngredientSearch"
        component={IngredientSearchScreen}
        options={{ headerShown: false }}
      />
      <Stack.Screen
        name="MealPlanner"
        component={MealPlannerScreen}
        options={{ headerShown: false }}
      />
      <Stack.Screen
        name="ShoppingList"
        component={ShoppingListScreen}
        options={{ headerShown: false }}
      />
      <Stack.Screen
        name="EditProfile"
        component={EditProfileScreen}
        options={{ title: 'Edit profile' }}
      />
      <Stack.Screen
        name="Chatbot"
        component={ChatbotScreen}
        options={{ headerShown: false }}
      />
    </Stack.Navigator>
  );
}
