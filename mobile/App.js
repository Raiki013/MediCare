
import React from 'react';
import {
  View,
  ActivityIndicator,
  StyleSheet,
  Text,
} from 'react-native';

import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import {
  AuthProvider,
  useAuth,
} from './contexts/AuthContext';

import PatientLayout from './components/PatientLayout';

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

  return (
    <NavigationContainer>
      {loading ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator
            size="large"
            color="#286DF6"
          />

          <Text style={styles.loadingText}>
            Loading your account...
          </Text>
        </View>
      ) : (
        <Stack.Navigator
          key={authenticatedPatient ? 'patient' : 'guest'}
          initialRouteName={
            authenticatedPatient ? 'Dashboard' : 'Login'
          }
          screenOptions={{
            headerShown: false,
            animation: 'slide_from_right',
            contentStyle: {
              backgroundColor: '#F4F7FC',
            },
          }}
        >
          {authenticatedPatient ? (
            <>
              {/* DASHBOARD */}

              <Stack.Screen
                name="Dashboard"
                component={DashboardRoute}
              />

              {/* DOCTORS */}

              <Stack.Screen
                name="Doctors"
                component={DoctorsRoute}
              />

              {/* APPOINTMENTS */}

              <Stack.Screen
                name="Appointments"
                component={AppointmentsRoute}
              />

              {/* HEALTH CARD */}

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

              {/* MEDICAL RECORDS */}

              <Stack.Screen
                name="MedicalRecords"
                component={MedicalRecordsRoute}
              />

              {/* TREATMENT RECORDS */}

              <Stack.Screen
                name="TreatmentRecords"
                component={TreatmentRecordsRoute}
              />

              {/* NOTIFICATIONS */}

              <Stack.Screen
                name="Notifications"
                component={NotificationsRoute}
              />

              {/* PROFILE */}

              <Stack.Screen
                name="Profile"
                component={ProfileRoute}
              />

              {/* BOOK APPOINTMENT */}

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
              {/* LOGIN */}

              <Stack.Screen
                name="Login"
                component={LoginScreen}
              />

              {/* REGISTER */}

              <Stack.Screen
                name="Register"
                component={RegisterScreen}
              />
            </>
          )}
        </Stack.Navigator>
      )}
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

// ==========================================
// STYLES
// ==========================================

const styles = StyleSheet.create({
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#F4F7FC',
  },

  loadingText: {
    marginTop: 15,
    fontSize: 14,
    color: '#526987',
    fontWeight: '500',
  },
});
