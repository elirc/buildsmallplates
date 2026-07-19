import { Ionicons } from '@expo/vector-icons';
import { DarkTheme, DefaultTheme, NavigationContainer } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { StatusBar } from 'expo-status-bar';
import React, { useEffect, useMemo, useState } from 'react';
import { useColorScheme } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ensureSeedData, getSettings } from './src/db/repos';
import { setHapticsEnabled } from './src/design/haptics';
import { useTheme } from './src/design/theme';
import { RootStackParamList, TabParamList } from './src/navigation/types';
import { ActiveWorkoutScreen } from './src/screens/ActiveWorkoutScreen';
import { ExerciseDetailScreen } from './src/screens/ExerciseDetailScreen';
import { ExercisePickerScreen } from './src/screens/ExercisePickerScreen';
import { ExplainerScreen } from './src/screens/ExplainerScreen';
import { HistoryScreen } from './src/screens/HistoryScreen';
import { OnboardingScreen } from './src/screens/OnboardingScreen';
import { PaywallScreen } from './src/screens/PaywallScreen';
import { PlateCalculatorScreen } from './src/screens/PlateCalculatorScreen';
import { ProgramDetailScreen } from './src/screens/ProgramDetailScreen';
import { ProgramPickerScreen } from './src/screens/ProgramPickerScreen';
import { ProgressScreen } from './src/screens/ProgressScreen';
import { SettingsScreen } from './src/screens/SettingsScreen';
import { StartWeightsScreen } from './src/screens/StartWeightsScreen';
import { SummaryScreen } from './src/screens/SummaryScreen';
import { TodayScreen } from './src/screens/TodayScreen';
import { WorkoutDetailScreen } from './src/screens/WorkoutDetailScreen';

const Stack = createNativeStackNavigator<RootStackParamList>();
const Tab = createBottomTabNavigator<TabParamList>();

function Tabs() {
  const t = useTheme();
  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarActiveTintColor: t.accent,
        tabBarInactiveTintColor: t.secondaryLabel,
        tabBarStyle: { backgroundColor: t.card, borderTopColor: t.separator },
        tabBarIcon: ({ color, size }) => {
          const icon =
            route.name === 'Today'
              ? ('barbell' as const)
              : route.name === 'History'
                ? ('calendar' as const)
                : route.name === 'Progress'
                  ? ('trending-up' as const)
                  : ('settings-sharp' as const);
          return <Ionicons name={icon} size={size} color={color} />;
        },
      })}
    >
      <Tab.Screen name="Today" component={TodayScreen} />
      <Tab.Screen name="History" component={HistoryScreen} />
      <Tab.Screen name="Progress" component={ProgressScreen} />
      <Tab.Screen name="Settings" component={SettingsScreen} />
    </Tab.Navigator>
  );
}

export default function App() {
  const scheme = useColorScheme();
  const [ready, setReady] = useState(false);
  const [onboarded, setOnboarded] = useState(true);

  useEffect(() => {
    ensureSeedData();
    const s = getSettings();
    setHapticsEnabled(s.haptics);
    setOnboarded(s.onboarded);
    setReady(true);
  }, []);

  const navTheme = useMemo(
    () => (scheme === 'light' ? DefaultTheme : DarkTheme),
    [scheme],
  );

  if (!ready) return null;

  return (
    <SafeAreaProvider>
      <NavigationContainer theme={navTheme}>
        <Stack.Navigator
          initialRouteName={onboarded ? 'Tabs' : 'Onboarding'}
          screenOptions={{ headerShown: false }}
        >
          <Stack.Screen name="Tabs" component={Tabs} />
          <Stack.Screen name="Onboarding" component={OnboardingScreen} />
          <Stack.Screen name="ProgramPicker" component={ProgramPickerScreen} />
          <Stack.Screen name="ProgramDetail" component={ProgramDetailScreen} />
          <Stack.Screen name="StartWeights" component={StartWeightsScreen} />
          <Stack.Screen
            name="ActiveWorkout"
            component={ActiveWorkoutScreen}
            options={{ presentation: 'fullScreenModal', gestureEnabled: false }}
          />
          <Stack.Screen
            name="Summary"
            component={SummaryScreen}
            options={{ presentation: 'fullScreenModal', gestureEnabled: false }}
          />
          <Stack.Screen name="WorkoutDetail" component={WorkoutDetailScreen} />
          <Stack.Screen name="ExerciseDetail" component={ExerciseDetailScreen} />
          <Stack.Screen
            name="ExercisePicker"
            component={ExercisePickerScreen}
            options={{ presentation: 'modal' }}
          />
          <Stack.Screen
            name="PlateCalculator"
            component={PlateCalculatorScreen}
            options={{ presentation: 'modal' }}
          />
          <Stack.Screen
            name="Explainer"
            component={ExplainerScreen}
            options={{ presentation: 'modal' }}
          />
          <Stack.Screen
            name="Paywall"
            component={PaywallScreen}
            options={{ presentation: 'modal' }}
          />
        </Stack.Navigator>
        <StatusBar style={scheme === 'light' ? 'dark' : 'light'} />
      </NavigationContainer>
    </SafeAreaProvider>
  );
}
