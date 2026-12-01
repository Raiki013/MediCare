
import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Modal,
  Pressable,
  ScrollView,
  StatusBar,
  ActivityIndicator,
  RefreshControl,
  Alert,
} from 'react-native';

import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../contexts/AuthContext';
import { notificationsAPI } from '../services/api';

const BLUE = '#286DF6';
const DARK_BLUE = '#164A9A';
const BACKGROUND = '#F4F7FC';

const getResponseData = (response) =>
  response?.data?.data ?? response?.data ?? {};

const getNotificationIcon = (type) => {
  const icons = {
    appointment_booking: 'calendar-outline',
    appointment_reminder: 'time-outline',
    appointment_cancelled: 'calendar-clear-outline',
    health_card_issued: 'card-outline',
    medical_record_updated: 'document-text-outline',
    payment_confirmation: 'wallet-outline',
    system_announcement: 'megaphone-outline',
  };

  return icons[type] || 'notifications-outline';
};

const getNotificationColor = (priority) => {
  switch (priority) {
    case 'high':
      return '#E5484D';
    case 'low':
      return '#17A673';
    default:
      return BLUE;
  }
};

const getNotificationTypeLabel = (type) => {
  const labels = {
    appointment_booking: 'Appointment',
    appointment_reminder: 'Appointment Reminder',
    appointment_cancelled: 'Cancelled Appointment',
    health_card_issued: 'Health Card',
    medical_record_updated: 'Medical Record',
    payment_confirmation: 'Payment',
    system_announcement: 'Announcement',
  };

  return labels[type] || 'Notification';
};

const formatNotificationDate = (dateValue) => {
  if (!dateValue) return '';

  const date = new Date(dateValue);

  if (Number.isNaN(date.getTime())) return '';

  const difference = Date.now() - date.getTime();

  const minutes = Math.floor(difference / 60000);
  const hours = Math.floor(difference / 3600000);
  const days = Math.floor(difference / 86400000);

  if (minutes < 1) return 'Just now';
  if (minutes < 60) return `${minutes}m ago`;
  if (hours < 24) return `${hours}h ago`;
  if (days === 1) return 'Yesterday';
  if (days < 7) return `${days} days ago`;

  return date.toLocaleDateString([], {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
};

const PatientLayout = ({ children, navigation, activeTab }) => {
  const insets = useSafeAreaInsets();
  const { user, logout } = useAuth();

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);

  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [notificationLoading, setNotificationLoading] = useState(false);
  const [notificationRefreshing, setNotificationRefreshing] = useState(false);
  const [notificationError, setNotificationError] = useState('');

  const firstName = user?.firstName || 'Patient';
  const lastName = user?.lastName || '';
  const initials = `${firstName.charAt(0)}${lastName.charAt(0)}`.toUpperCase();
  const userId = user?._id || user?.id;

  // ==========================================
  // FETCH NOTIFICATIONS
  // ==========================================

  const fetchNotifications = useCallback(async (refresh = false) => {
    if (!userId) {
      setNotifications([]);
      setUnreadCount(0);
      return;
    }

    if (refresh) {
      setNotificationRefreshing(true);
    } else {
      setNotificationLoading(true);
    }

    setNotificationError('');

    try {
      const [notificationsResult, unreadResult] =
        await Promise.allSettled([
          notificationsAPI.getAll(),
          notificationsAPI.getUnreadCount(),
        ]);

      if (notificationsResult.status === 'rejected') {
        throw notificationsResult.reason;
      }

      const notificationData = getResponseData(
        notificationsResult.value
      );

      const notificationList = Array.isArray(
        notificationData.notifications
      )
        ? notificationData.notifications
        : [];

      setNotifications(notificationList);

      if (unreadResult.status === 'fulfilled') {
        const unreadData = getResponseData(unreadResult.value);
        const count = Number(unreadData.unreadCount);

        setUnreadCount(
          Number.isFinite(count)
            ? count
            : notificationList.filter((item) => !item.read).length
        );
      } else {
        setUnreadCount(
          notificationList.filter((item) => !item.read).length
        );
      }
    } catch (error) {
      console.log(
        'Notification loading error:',
        error?.response?.data || error.message
      );

      setNotificationError(
        error?.response?.data?.message ||
        'Unable to load notifications. Please try again.'
      );
    } finally {
      setNotificationLoading(false);
      setNotificationRefreshing(false);
    }
  }, [userId]);

  useEffect(() => {
    fetchNotifications();
  }, [fetchNotifications]);

  // ==========================================
  // OPEN NOTIFICATIONS MODAL
  // ==========================================

  const openNotifications = () => {
    setDrawerOpen(false);
    setNotificationsOpen(true);
    fetchNotifications();
  };

  // ==========================================
  // NAVIGATION
  // ==========================================

  const navigateTo = (screen) => {
    setDrawerOpen(false);
    setNotificationsOpen(false);
    navigation.navigate(screen);
  };

  // ==========================================
  // MARK ONE AS READ
  // ==========================================

  const handleMarkAsRead = async (notification) => {
    if (!notification || notification.read) return;

    const notificationId = notification._id;

    if (!notificationId) return;

    try {
      await notificationsAPI.markAsRead(notificationId);

      setNotifications((previous) =>
        previous.map((item) =>
          item._id === notificationId
            ? {
                ...item,
                read: true,
                readAt: new Date().toISOString(),
              }
            : item
        )
      );

      setUnreadCount((previous) => Math.max(0, previous - 1));
    } catch (error) {
      console.log(
        'Mark notification as read error:',
        error?.response?.data || error.message
      );

      Alert.alert(
        'Unable to update',
        'The notification could not be marked as read.'
      );
    }
  };

  // ==========================================
  // MARK ALL AS READ
  // ==========================================

  const handleMarkAllAsRead = async () => {
    if (unreadCount === 0) return;

    try {
      await notificationsAPI.markAllAsRead();

      const currentTime = new Date().toISOString();

      setNotifications((previous) =>
        previous.map((item) => ({
          ...item,
          read: true,
          readAt: item.readAt || currentTime,
        }))
      );

      setUnreadCount(0);
    } catch (error) {
      console.log(
        'Mark all notifications error:',
        error?.response?.data || error.message
      );

      Alert.alert(
        'Unable to update',
        'Notifications could not be marked as read.'
      );
    }
  };

  // ==========================================
  // DELETE NOTIFICATION
  // ==========================================

  const handleDeleteNotification = (notification) => {
    Alert.alert(
      'Delete notification',
      'Are you sure you want to delete this notification?',
      [
        {
          text: 'Cancel',
          style: 'cancel',
        },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await notificationsAPI.delete(notification._id);

              setNotifications((previous) =>
                previous.filter(
                  (item) => item._id !== notification._id
                )
              );

              if (!notification.read) {
                setUnreadCount((previous) =>
                  Math.max(0, previous - 1)
                );
              }
            } catch (error) {
              console.log(
                'Delete notification error:',
                error?.response?.data || error.message
              );

              Alert.alert(
                'Unable to delete',
                'The notification could not be deleted.'
              );
            }
          },
        },
      ]
    );
  };

  // ==========================================
  // LOGOUT
  // ==========================================

  const handleLogout = () => {
    setDrawerOpen(false);

    Alert.alert(
      'Logout',
      'Are you sure you want to log out?',
      [
        {
          text: 'Cancel',
          style: 'cancel',
        },
        {
          text: 'Logout',
          style: 'destructive',
          onPress: async () => {
            await logout();
          },
        },
      ]
    );
  };

  // ==========================================
  // DRAWER ITEMS
  // Notifications is an ACTION, not a screen.
  // ==========================================

  const drawerItems = [
    {
      label: 'Home',
      icon: 'home-outline',
      screen: 'Dashboard',
    },
    {
      label: 'Find Doctors',
      icon: 'medkit-outline',
      screen: 'Doctors',
    },
    {
      label: 'My Appointments',
      icon: 'calendar-outline',
      screen: 'Appointments',
    },
    {
      label: 'My Records',
      icon: 'document-text-outline',
      screen: 'MedicalRecords',
    },
    {
      label: 'Treatment Plan',
      icon: 'clipboard-outline',
      screen: 'TreatmentRecords',
    },
    {
      label: 'Notifications',
      icon: 'notifications-outline',
      action: 'notifications',
    },
    {
      label: 'My Profile',
      icon: 'person-circle-outline',
      screen: 'Profile',
    },
  ];

  // ==========================================
  // BOTTOM NAVIGATION ITEMS
  // ==========================================

  const bottomItems = [
    {
      label: 'Home',
      icon: 'home-outline',
      activeIcon: 'home',
      screen: 'Dashboard',
    },
    {
      label: 'Appointments',
      icon: 'calendar-outline',
      activeIcon: 'calendar',
      screen: 'Appointments',
    },
    {
      label: 'Doctors',
      icon: 'medkit-outline',
      activeIcon: 'medkit',
      screen: 'Doctors',
    },
    {
      label: 'Profile',
      icon: 'person-outline',
      activeIcon: 'person',
      screen: 'Profile',
    },
  ];

  return (
    <View style={styles.container}>
      <StatusBar
        backgroundColor={BLUE}
        barStyle="light-content"
      />

      {/* HEADER */}
      <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
        <TouchableOpacity
          style={styles.headerButton}
          onPress={() => setDrawerOpen(true)}
        >
          <Ionicons name="menu" size={27} color="#FFFFFF" />
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.brand}
          onPress={() => navigateTo('Dashboard')}
        >
          <Ionicons name="pulse-outline" size={25} color="#FFFFFF" />
          <Text style={styles.brandText}>MediCare</Text>
        </TouchableOpacity>

        <View style={styles.headerActions}>
          <TouchableOpacity
            style={styles.headerButton}
            onPress={openNotifications}
          >
            <Ionicons
              name="notifications-outline"
              size={24}
              color="#FFFFFF"
            />

            {unreadCount > 0 && (
              <View style={styles.notificationBadge}>
                <Text style={styles.notificationBadgeText}>
                  {unreadCount > 99 ? '99+' : unreadCount}
                </Text>
              </View>
            )}
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.avatar}
            onPress={() => navigateTo('Profile')}
          >
            <Text style={styles.avatarText}>{initials}</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* SCREEN CONTENT */}
      <View style={styles.content}>
        {children}
      </View>

      {/* BOTTOM NAVIGATION */}
      <View
        style={[
          styles.bottomBar,
          { paddingBottom: Math.max(insets.bottom, 8) },
        ]}
      >
        {bottomItems.map((item) => {
          const selected = activeTab === item.label;

          return (
            <TouchableOpacity
              key={item.screen}
              style={styles.bottomItem}
              onPress={() => navigateTo(item.screen)}
            >
              <Ionicons
                name={selected ? item.activeIcon : item.icon}
                size={23}
                color={selected ? BLUE : '#8392A8'}
              />

              <Text
                style={[
                  styles.bottomLabel,
                  selected && styles.bottomLabelActive,
                ]}
              >
                {item.label}
              </Text>

              {selected && <View style={styles.activeIndicator} />}
            </TouchableOpacity>
          );
        })}
      </View>

      {/* DRAWER */}
      <Modal
        visible={drawerOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setDrawerOpen(false)}
      >
        <View style={styles.drawerOverlay}>
          <Pressable
            style={styles.drawerBackdrop}
            onPress={() => setDrawerOpen(false)}
          />

          <View
            style={[
              styles.drawer,
              { paddingTop: insets.top + 12 },
            ]}
          >
            <View style={styles.drawerHeader}>
              <View style={styles.drawerBrand}>
                <Ionicons
                  name="pulse-outline"
                  size={27}
                  color="#FFFFFF"
                />
                <Text style={styles.drawerBrandText}>MediCare</Text>
              </View>

              <TouchableOpacity
                onPress={() => setDrawerOpen(false)}
              >
                <Ionicons
                  name="close"
                  size={27}
                  color="#FFFFFF"
                />
              </TouchableOpacity>
            </View>

            <Text style={styles.drawerSubtitle}>
              Hospital Management
            </Text>

            <TouchableOpacity
              style={styles.drawerUser}
              onPress={() => navigateTo('Profile')}
            >
              <View style={styles.drawerAvatar}>
                <Text style={styles.drawerAvatarText}>
                  {initials}
                </Text>
              </View>

              <View style={styles.drawerUserInfo}>
                <Text style={styles.drawerUserName}>
                  {firstName} {lastName}
                </Text>
                <Text style={styles.drawerUserRole}>
                  Patient Account
                </Text>
              </View>

              <Ionicons
                name="chevron-forward"
                size={19}
                color="#DCE9FF"
              />
            </TouchableOpacity>

            <ScrollView
              style={styles.drawerNavigation}
              showsVerticalScrollIndicator={false}
            >
              <Text style={styles.drawerSectionTitle}>
                MAIN MENU
              </Text>

              {drawerItems.map((item) => {
                const isNotifications =
                  item.action === 'notifications';

                const selected =
                  !isNotifications &&
                  (
                    activeTab === item.label ||
                    (
                      item.screen === 'Dashboard' &&
                      activeTab === 'Home'
                    )
                  );

                return (
                  <TouchableOpacity
                    key={item.label}
                    style={[
                      styles.drawerItem,
                      selected && styles.drawerItemActive,
                    ]}
                    onPress={() => {
                      if (isNotifications) {
                        openNotifications();
                        return;
                      }

                      navigateTo(item.screen);
                    }}
                  >
                    <Ionicons
                      name={item.icon}
                      size={21}
                      color={selected ? '#FFFFFF' : '#DCE9FF'}
                    />

                    <Text
                      style={[
                        styles.drawerItemText,
                        selected && styles.drawerItemTextActive,
                      ]}
                    >
                      {item.label}
                    </Text>

                    {isNotifications && unreadCount > 0 && (
                      <View style={styles.drawerNotificationBadge}>
                        <Text style={styles.drawerNotificationBadgeText}>
                          {unreadCount > 99 ? '99+' : unreadCount}
                        </Text>
                      </View>
                    )}

                    {selected && (
                      <View style={styles.drawerActiveMark} />
                    )}
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            <View style={styles.drawerFooter}>
              <View style={styles.helpCard}>
                <Ionicons
                  name="help-circle-outline"
                  size={23}
                  color="#FFFFFF"
                />

                <View style={{ flex: 1 }}>
                  <Text style={styles.helpTitle}>
                    Need help?
                  </Text>
                  <Text style={styles.helpSubtitle}>
                    Contact hospital support
                  </Text>
                </View>
              </View>

              <TouchableOpacity
                style={styles.logoutButton}
                onPress={handleLogout}
              >
                <Ionicons
                  name="log-out-outline"
                  size={21}
                  color="#FFFFFF"
                />
                <Text style={styles.logoutText}>Logout</Text>
              </TouchableOpacity>

              <Text style={styles.drawerVersion}>
                MediCare Patient App
              </Text>
            </View>
          </View>
        </View>
      </Modal>

      {/* NOTIFICATIONS MODAL */}
      <Modal
        visible={notificationsOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setNotificationsOpen(false)}
      >
        <View style={styles.notificationOverlay}>
          <Pressable
            style={styles.notificationBackdrop}
            onPress={() => setNotificationsOpen(false)}
          />

          <View
            style={[
              styles.notificationPanel,
              { paddingBottom: Math.max(insets.bottom, 18) },
            ]}
          >
            <View style={styles.notificationHandle} />

            <View style={styles.notificationHeader}>
              <View style={styles.notificationHeading}>
                <Text style={styles.notificationTitle}>
                  Notifications
                </Text>

                <Text style={styles.notificationSubtitle}>
                  {unreadCount > 0
                    ? `${unreadCount} unread notification${unreadCount === 1 ? '' : 's'}`
                    : 'Your latest updates'}
                </Text>
              </View>

              <TouchableOpacity
                onPress={() => setNotificationsOpen(false)}
              >
                <Ionicons
                  name="close-circle"
                  size={27}
                  color="#8795A8"
                />
              </TouchableOpacity>
            </View>

            {notifications.length > 0 && (
              <View style={styles.notificationActions}>
                <Text style={styles.notificationCount}>
                  {notifications.length} notification{notifications.length === 1 ? '' : 's'}
                </Text>

                {unreadCount > 0 && (
                  <TouchableOpacity
                    onPress={handleMarkAllAsRead}
                  >
                    <Text style={styles.markAllText}>
                      Mark all as read
                    </Text>
                  </TouchableOpacity>
                )}
              </View>
            )}

            {notificationLoading && !notificationRefreshing && (
              <View style={styles.notificationState}>
                <ActivityIndicator size="large" color={BLUE} />
                <Text style={styles.notificationStateText}>
                  Loading notifications...
                </Text>
              </View>
            )}

            {!notificationLoading && notificationError ? (
              <View style={styles.notificationState}>
                <View style={styles.errorIcon}>
                  <Ionicons
                    name="cloud-offline-outline"
                    size={30}
                    color="#E5484D"
                  />
                </View>

                <Text style={styles.emptyNotificationTitle}>
                  Unable to load notifications
                </Text>

                <Text style={styles.emptyNotificationText}>
                  {notificationError}
                </Text>

                <TouchableOpacity
                  style={styles.retryButton}
                  onPress={() => fetchNotifications()}
                >
                  <Ionicons
                    name="refresh-outline"
                    size={17}
                    color="#FFFFFF"
                  />
                  <Text style={styles.retryButtonText}>
                    Try again
                  </Text>
                </TouchableOpacity>
              </View>
            ) : null}

            {!notificationLoading &&
              !notificationError &&
              notifications.length === 0 && (
                <View style={styles.emptyNotifications}>
                  <View style={styles.emptyNotificationIcon}>
                    <Ionicons
                      name="notifications-outline"
                      size={34}
                      color={BLUE}
                    />
                  </View>

                  <Text style={styles.emptyNotificationTitle}>
                    No notifications yet
                  </Text>

                  <Text style={styles.emptyNotificationText}>
                    Appointment updates and other account notifications
                    will appear here when available.
                  </Text>
                </View>
              )}

            {!notificationError && notifications.length > 0 && (
              <ScrollView
                style={styles.notificationList}
                showsVerticalScrollIndicator={false}
                refreshControl={
                  <RefreshControl
                    refreshing={notificationRefreshing}
                    onRefresh={() => fetchNotifications(true)}
                    colors={[BLUE]}
                    tintColor={BLUE}
                  />
                }
              >
                {notifications.map((notification) => {
                  const unread = !notification.read;
                  const iconColor = getNotificationColor(
                    notification.priority
                  );

                  return (
                    <View
                      key={notification._id}
                      style={[
                        styles.notificationCard,
                        unread && styles.unreadNotificationCard,
                      ]}
                    >
                      <TouchableOpacity
                        style={styles.notificationMain}
                        activeOpacity={0.75}
                        onPress={() => handleMarkAsRead(notification)}
                      >
                        <View
                          style={[
                            styles.notificationIcon,
                            {
                              backgroundColor: `${iconColor}15`,
                            },
                          ]}
                        >
                          <Ionicons
                            name={getNotificationIcon(notification.type)}
                            size={23}
                            color={iconColor}
                          />
                        </View>

                        <View style={styles.notificationContent}>
                          <View style={styles.notificationTitleRow}>
                            <Text
                              style={[
                                styles.notificationCardTitle,
                                unread && styles.unreadTitle,
                              ]}
                              numberOfLines={2}
                            >
                              {notification.title}
                            </Text>

                            {unread && (
                              <View style={styles.unreadDot} />
                            )}
                          </View>

                          <Text style={styles.notificationType}>
                            {getNotificationTypeLabel(notification.type)}
                          </Text>

                          <Text style={styles.notificationMessage}>
                            {notification.message}
                          </Text>

                          <View style={styles.notificationMeta}>
                            <Ionicons
                              name="time-outline"
                              size={12}
                              color="#98A4B5"
                            />

                            <Text style={styles.notificationDate}>
                              {formatNotificationDate(notification.createdAt)}
                            </Text>

                            {notification.priority === 'high' && (
                              <Text style={styles.highPriority}>
                                HIGH PRIORITY
                              </Text>
                            )}
                          </View>
                        </View>
                      </TouchableOpacity>

                      <View style={styles.notificationCardActions}>
                        {unread && (
                          <TouchableOpacity
                            style={styles.readButton}
                            onPress={() => handleMarkAsRead(notification)}
                          >
                            <Ionicons
                              name="checkmark-circle-outline"
                              size={17}
                              color={BLUE}
                            />
                            <Text style={styles.readButtonText}>
                              Mark read
                            </Text>
                          </TouchableOpacity>
                        )}

                        <TouchableOpacity
                          style={styles.deleteButton}
                          onPress={() =>
                            handleDeleteNotification(notification)
                          }
                        >
                          <Ionicons
                            name="trash-outline"
                            size={17}
                            color="#E5484D"
                          />
                        </TouchableOpacity>
                      </View>
                    </View>
                  );
                })}

                <Text style={styles.notificationFooterText}>
                  Pull down to refresh your notifications
                </Text>
              </ScrollView>
            )}
          </View>
        </View>
      </Modal>
    </View>
  );
};

export default PatientLayout;

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: BACKGROUND,
  },

  header: {
    minHeight: 88,
    backgroundColor: BLUE,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 15,
    paddingBottom: 12,
    elevation: 4,
  },

  headerButton: {
    width: 39,
    height: 39,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },

  brand: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    marginLeft: 8,
    gap: 7,
  },

  brandText: {
    color: '#FFFFFF',
    fontSize: 20,
    fontWeight: '800',
    letterSpacing: 0.3,
  },

  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },

  notificationBadge: {
    position: 'absolute',
    top: -1,
    right: -2,
    minWidth: 18,
    height: 18,
    borderRadius: 10,
    backgroundColor: '#F04452',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 4,
    borderWidth: 1.5,
    borderColor: BLUE,
  },

  notificationBadgeText: {
    color: '#FFFFFF',
    fontSize: 9,
    fontWeight: '900',
  },

  avatar: {
    width: 37,
    height: 37,
    borderRadius: 20,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },

  avatarText: {
    color: BLUE,
    fontSize: 13,
    fontWeight: '800',
  },

  content: {
    flex: 1,
  },

  bottomBar: {
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: '#E8EEF7',
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingTop: 9,
    elevation: 12,
  },

  bottomItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
    minHeight: 47,
  },

  bottomLabel: {
    fontSize: 10,
    color: '#8392A8',
    fontWeight: '500',
  },

  bottomLabelActive: {
    color: BLUE,
    fontWeight: '800',
  },

  activeIndicator: {
    position: 'absolute',
    top: -9,
    width: 25,
    height: 3,
    borderRadius: 3,
    backgroundColor: BLUE,
  },

  // DRAWER

  drawerOverlay: {
    flex: 1,
    flexDirection: 'row',
    backgroundColor: 'rgba(8, 20, 42, 0.55)',
  },

  drawerBackdrop: {
    ...StyleSheet.absoluteFillObject,
  },

  drawer: {
    width: '82%',
    maxWidth: 340,
    backgroundColor: DARK_BLUE,
    flex: 1,
    paddingHorizontal: 18,
  },

  drawerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },

  drawerBrand: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
  },

  drawerBrandText: {
    color: '#FFFFFF',
    fontSize: 23,
    fontWeight: '800',
  },

  drawerSubtitle: {
    color: '#BBD3F7',
    fontSize: 11,
    marginTop: 4,
    marginLeft: 36,
  },

  drawerUser: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.10)',
    borderRadius: 14,
    padding: 13,
    marginTop: 25,
    marginBottom: 25,
    gap: 11,
  },

  drawerAvatar: {
    width: 43,
    height: 43,
    borderRadius: 24,
    backgroundColor: '#FFFFFF',
    justifyContent: 'center',
    alignItems: 'center',
  },

  drawerAvatarText: {
    color: BLUE,
    fontWeight: '800',
    fontSize: 15,
  },

  drawerUserInfo: {
    flex: 1,
  },

  drawerUserName: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },

  drawerUserRole: {
    color: '#BBD3F7',
    fontSize: 11,
    marginTop: 3,
  },

  drawerNavigation: {
    flex: 1,
  },

  drawerSectionTitle: {
    color: '#AFC8ED',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1.2,
    marginBottom: 12,
    marginLeft: 9,
  },

  drawerItem: {
    minHeight: 49,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    borderRadius: 10,
    marginBottom: 5,
    gap: 14,
    position: 'relative',
  },

  drawerItemActive: {
    backgroundColor: 'rgba(255,255,255,0.15)',
  },

  drawerItemText: {
    color: '#DCE9FF',
    fontSize: 13,
    fontWeight: '500',
    flex: 1,
  },

  drawerItemTextActive: {
    color: '#FFFFFF',
    fontWeight: '800',
  },

  drawerActiveMark: {
    position: 'absolute',
    left: 0,
    width: 3,
    height: 27,
    borderRadius: 3,
    backgroundColor: '#FFFFFF',
  },

  drawerNotificationBadge: {
    minWidth: 21,
    height: 21,
    borderRadius: 11,
    backgroundColor: '#F04452',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 5,
  },

  drawerNotificationBadgeText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '800',
  },

  drawerFooter: {
    paddingTop: 15,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.15)',
  },

  helpCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.10)',
    borderRadius: 12,
    padding: 13,
    gap: 10,
  },

  helpTitle: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },

  helpSubtitle: {
    color: '#BBD3F7',
    fontSize: 10,
    marginTop: 3,
  },

  logoutButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 9,
    backgroundColor: 'rgba(255,255,255,0.13)',
    borderRadius: 10,
    padding: 13,
    marginTop: 12,
  },

  logoutText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },

  drawerVersion: {
    textAlign: 'center',
    color: '#AFC8ED',
    fontSize: 10,
    paddingVertical: 13,
  },

  // NOTIFICATION MODAL

  notificationOverlay: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(8,20,42,0.45)',
  },

  notificationBackdrop: {
    ...StyleSheet.absoluteFillObject,
  },

  notificationPanel: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 25,
    borderTopRightRadius: 25,
    padding: 22,
    height: '78%',
  },

  notificationHandle: {
    width: 42,
    height: 4,
    borderRadius: 4,
    backgroundColor: '#D8E0EB',
    alignSelf: 'center',
    marginBottom: 22,
  },

  notificationHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },

  notificationHeading: {
    flex: 1,
  },

  notificationTitle: {
    color: '#18345D',
    fontSize: 20,
    fontWeight: '800',
  },

  notificationSubtitle: {
    color: '#8291A6',
    fontSize: 12,
    marginTop: 4,
  },

  notificationActions: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 19,
    marginBottom: 10,
  },

  notificationCount: {
    color: '#8291A6',
    fontSize: 11,
    fontWeight: '600',
  },

  markAllText: {
    color: BLUE,
    fontSize: 12,
    fontWeight: '700',
  },

  notificationList: {
    flex: 1,
    marginTop: 8,
  },

  notificationCard: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#EDF1F7',
    borderRadius: 14,
    padding: 13,
    marginBottom: 11,
  },

  unreadNotificationCard: {
    backgroundColor: '#F5F8FF',
    borderColor: '#DCE8FF',
  },

  notificationMain: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 11,
  },

  notificationIcon: {
    width: 43,
    height: 43,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },

  notificationContent: {
    flex: 1,
  },

  notificationTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },

  notificationCardTitle: {
    color: '#34445D',
    fontSize: 13,
    fontWeight: '600',
    flex: 1,
  },

  unreadTitle: {
    color: '#18345D',
    fontWeight: '800',
  },

  unreadDot: {
    width: 8,
    height: 8,
    borderRadius: 5,
    backgroundColor: BLUE,
  },

  notificationType: {
    color: BLUE,
    fontSize: 10,
    fontWeight: '700',
    marginTop: 4,
  },

  notificationMessage: {
    color: '#65758C',
    fontSize: 12,
    lineHeight: 19,
    marginTop: 7,
  },

  notificationMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 10,
    flexWrap: 'wrap',
  },

  notificationDate: {
    color: '#98A4B5',
    fontSize: 10,
  },

  highPriority: {
    color: '#E5484D',
    fontSize: 9,
    fontWeight: '800',
    marginLeft: 5,
  },

  notificationCardActions: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    borderTopWidth: 1,
    borderTopColor: '#EDF1F7',
    marginTop: 11,
    paddingTop: 9,
    gap: 16,
  },

  readButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },

  readButtonText: {
    color: BLUE,
    fontSize: 11,
    fontWeight: '700',
  },

  deleteButton: {
    padding: 3,
  },

  notificationFooterText: {
    textAlign: 'center',
    color: '#A0AABC',
    fontSize: 10,
    paddingVertical: 15,
  },

  // EMPTY / LOADING / ERROR

  notificationState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
  },

  notificationStateText: {
    color: '#8291A6',
    fontSize: 12,
    marginTop: 13,
  },

  emptyNotifications: {
    alignItems: 'center',
    justifyContent: 'center',
    flex: 1,
    paddingHorizontal: 20,
    paddingVertical: 35,
  },

  emptyNotificationIcon: {
    width: 75,
    height: 75,
    borderRadius: 40,
    backgroundColor: '#EAF2FF',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 17,
  },

  errorIcon: {
    width: 65,
    height: 65,
    borderRadius: 35,
    backgroundColor: '#FFF0F0',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },

  emptyNotificationTitle: {
    fontSize: 16,
    color: '#18345D',
    fontWeight: '800',
    textAlign: 'center',
  },

  emptyNotificationText: {
    color: '#8291A6',
    textAlign: 'center',
    lineHeight: 20,
    fontSize: 12,
    marginTop: 8,
  },

  retryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    backgroundColor: BLUE,
    borderRadius: 10,
    paddingHorizontal: 18,
    paddingVertical: 11,
    marginTop: 18,
  },

  retryButtonText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
});
