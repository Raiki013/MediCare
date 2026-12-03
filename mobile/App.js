
import React, { useEffect } from 'react';

import * as SplashScreen from 'expo-splash-screen';

import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import {
  AuthProvider,
  useAuth,
} from './contexts/AuthContext';

import PatientLayout from './components/PatientLayout';
import MediCareLoader from './components/MediCareLoader';

// ==========================================
// NATIVE SPLASH SCREEN
// ==========================================

SplashScreen.preventAutoHideAsync().catch(() => {});

// ==========================================
// PATIENT SCREENS
// ==========================================

import DashboardScreen from './screens/PatientsHome';
import LoginScreen from './screens/LoginScreen';
import RegisterScreen from './screens/RegisterScreen';
import BookAppointmentScreen from './screens/BookAppointmentScreen';
import DoctorsScreen from './screens/Doctors';
import ProfileScreen from './screens/ProfileScreen';
import AppointmentsScreen from './screens/AppointmentsScreen';
import FeatureScreen from './screens/FeatureScreen';
import PatientHealthCard from './screens/PatientHealthCard';
import MedicalRecordsScreen from './screens/MedicalRecordsScreen';
import TreatmentRecordsScreen from './screens/TreatmentRecordsScreen';

const Stack = createNativeStackNavigator();

// ==========================================
// SHARED PATIENT SCREEN LAYOUT
// ==========================================

const DashboardRoute = (props) => (
  <PatientLayout
    navigation={props.navigation}
    activeTab="Home"
  >
    <DashboardScreen {...props} />
  </PatientLayout>
);

const DoctorsRoute = (props) => (
  <PatientLayout
    navigation={props.navigation}
    activeTab="Doctors"
  >
    <DoctorsScreen {...props} />
  </PatientLayout>
);

const AppointmentsRoute = (props) => (
  <PatientLayout
    navigation={props.navigation}
    activeTab="Appointments"
  >
    <AppointmentsScreen {...props} />
  </PatientLayout>
);

const MedicalRecordsRoute = (props) => (
  <PatientLayout
    navigation={props.navigation}
    activeTab="My Records"
  >
    <MedicalRecordsScreen {...props} />
  </PatientLayout>
);

const TreatmentRecordsRoute = (props) => (
  <PatientLayout
    navigation={props.navigation}
    activeTab="Treatment Plan"
  >
    <TreatmentRecordsScreen {...props} />
  </PatientLayout>
);

const NotificationsRoute = (props) => (
  <PatientLayout
    navigation={props.navigation}
    activeTab="Notifications"
  >
    <FeatureScreen {...props} />
  </PatientLayout>
);

const ProfileRoute = (props) => (
  <PatientLayout
    navigation={props.navigation}
    activeTab="Profile"
  >
    <ProfileScreen {...props} />
  </PatientLayout>
);

const BookAppointmentRoute = (props) => (
  <PatientLayout
    navigation={props.navigation}
    activeTab="Doctors"
  >
    <BookAppointmentScreen {...props} />
  </PatientLayout>
);

// ==========================================
// ROOT NAVIGATOR
// ==========================================

function RootNavigator() {
  const {
    loading,
    isAuthenticated,
    isPatient,
  } = useAuth();

  const authenticatedPatient = isAuthenticated && isPatient;

  // Hide native splash after React has mounted.
  useEffect(() => {
    const hideSplash = async () => {
      try {
        await SplashScreen.hideAsync();
      } catch (error) {
        console.log('Splash screen error:', error);
      }
    };

    hideSplash();
  }, []);

  // Branded account initialization screen.
  if (loading) {
    return (
      <MediCareLoader
        message="Checking your account..."
      />
    );
  }

  return (
    <NavigationContainer>
      <Stack.Navigator
        key={authenticatedPatient ? 'patient' : 'guest'}
        initialRouteName={
          authenticatedPatient ? 'Dashboard' : 'Login'
        }
        screenOptions={{
          headerShown: false,

          // Smooth, subtle screen transitions.
          animation: 'fade_from_bottom',

          // Keep the transition duration and background
          // consistent across the app.
          contentStyle: {
            backgroundColor: '#F4F7FC',
          },

          gestureEnabled: true,
        }}
      >
        {authenticatedPatient ? (
          <>
            <Stack.Screen
              name="Dashboard"
              component={DashboardRoute}
            />

            <Stack.Screen
              name="Doctors"
              component={DoctorsRoute}
            />

            <Stack.Screen
              name="Appointments"
              component={AppointmentsRoute}
            />

            <Stack.Screen name="HealthCard">
              {(props) => (
                <PatientLayout
                  navigation={props.navigation}
                  activeTab="Profile"
                >
                  <PatientHealthCard {...props} />
                </PatientLayout>
              )}
            </Stack.Screen>

            <Stack.Screen
              name="MedicalRecords"
              component={MedicalRecordsRoute}
            />

            <Stack.Screen
              name="TreatmentRecords"
              component={TreatmentRecordsRoute}
            />

            <Stack.Screen
              name="Notifications"
              component={NotificationsRoute}
            />

            <Stack.Screen
              name="Profile"
              component={ProfileRoute}
            />

            <Stack.Screen
              name="BookAppointment"
              component={BookAppointmentRoute}
              options={{
                gestureEnabled: true,
              }}
            />
          </>
        ) : (
          <>
            <Stack.Screen
              name="Login"
              component={LoginScreen}
            />

            <Stack.Screen
              name="Register"
              component={RegisterScreen}
            />
          </>
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
}

// ==========================================
// MAIN APP
// ==========================================

export default function App() {
  return (
    <SafeAreaProvider>
      <AuthProvider>
        <RootNavigator />
      </AuthProvider>
    </SafeAreaProvider>
  );
}
