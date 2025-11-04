import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useLayoutEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { FirestoreService } from '../../services/firestore';
import { Attendance, Employee } from '../../types';

AttendanceScreen.options = {
  headerShown: false,
};

export default function AttendanceScreen() {
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();
  const { employeeId } = useLocalSearchParams<{ employeeId: string }>();
  const [employee, setEmployee] = useState<Employee | null>(null);
  const [attendance, setAttendance] = useState<Attendance[]>([]);

  useLayoutEffect(() => {
    navigation.setOptions({
      headerShown: false,
    });
  }, [navigation]);
  const [loading, setLoading] = useState(true);
  const [currentMonth, setCurrentMonth] = useState(new Date());
  const [selectedDate, setSelectedDate] = useState<Date | null>(null);

  useEffect(() => {
    loadData();
  }, [currentMonth]);

  const loadData = async () => {
    try {
      setLoading(true);
      const [employeeData, attendanceData] = await Promise.all([
        FirestoreService.getEmployee(employeeId),
        FirestoreService.getEmployeeAttendance(
          employeeId,
          currentMonth.getFullYear(),
          currentMonth.getMonth() + 1
        ),
      ]);

      setEmployee(employeeData);
      setAttendance(attendanceData);
    } catch (error) {
  // ...removed console.error...
      Alert.alert('Error', 'Failed to load attendance data');
    } finally {
      setLoading(false);
    }
  };

  const markAttendance = async (date: Date, status: 'present' | 'absent' | 'half_day') => {
    try {
      // Check if attendance already exists for this date
      const existingAttendance = attendance.find(
        (a) => a.date.toDateString() === date.toDateString()
      );

      if (existingAttendance) {
        Alert.alert('Already Marked', 'Attendance for this date has already been marked.');
        return;
      }

      await FirestoreService.markAttendance({
        employeeId,
        date,
        status,
        checkInTime: status !== 'absent' ? new Date() : undefined,
      });

      Alert.alert('Success', 'Attendance marked successfully');
      loadData();
      setSelectedDate(null);
    } catch (error) {
  // ...removed console.error...
      Alert.alert('Error', 'Failed to mark attendance');
    }
  };

  const getDaysInMonth = (date: Date) => {
    const year = date.getFullYear();
    const month = date.getMonth();
    const firstDay = new Date(year, month, 1);
    const lastDay = new Date(year, month + 1, 0);
    const daysInMonth = lastDay.getDate();
    const startingDayOfWeek = firstDay.getDay();

    return { daysInMonth, startingDayOfWeek, year, month };
  };

  const getAttendanceForDate = (date: Date) => {
    return attendance.find(
      (a) => a.date.toDateString() === date.toDateString()
    );
  };

  const previousMonth = () => {
    setCurrentMonth(new Date(currentMonth.getFullYear(), currentMonth.getMonth() - 1, 1));
  };

  const nextMonth = () => {
    const now = new Date();
    const next = new Date(currentMonth.getFullYear(), currentMonth.getMonth() + 1, 1);
    if (next <= now) {
      setCurrentMonth(next);
    }
  };

  const renderCalendar = () => {
    const { daysInMonth, startingDayOfWeek, year, month } = getDaysInMonth(currentMonth);
    const days = [];
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    // Add empty cells for days before the month starts
    for (let i = 0; i < startingDayOfWeek; i++) {
      days.push(<View key={`empty-${i}`} style={styles.calendarDay} />);
    }

    // Add cells for each day of the month
    for (let day = 1; day <= daysInMonth; day++) {
      const date = new Date(year, month, day);
      date.setHours(0, 0, 0, 0);
      const attendanceRecord = getAttendanceForDate(date);
      const isToday = date.getTime() === today.getTime();
      const isFuture = date > today;
      const isSelected = selectedDate?.getTime() === date.getTime();

      let dayStyle: any[] = [styles.calendarDay];
      let statusColor = '#F8F9FA';
      let statusIcon = null;

      if (attendanceRecord) {
        if (attendanceRecord.status === 'present') {
          statusColor = '#E7F5EC';
          statusIcon = <Ionicons name="checkmark-circle" size={16} color="#34C759" />;
        } else if (attendanceRecord.status === 'half_day') {
          statusColor = '#FFF4E5';
          statusIcon = <Ionicons name="ellipse" size={16} color="#FF9500" />;
        } else if (attendanceRecord.status === 'absent') {
          statusColor = '#FFE5E5';
          statusIcon = <Ionicons name="close-circle" size={16} color="#FF3B30" />;
        }
      }

      if (isToday) {
        dayStyle.push(styles.today);
      }

      if (isSelected) {
        dayStyle.push(styles.selectedDay);
      }

      days.push(
        <TouchableOpacity
          key={`day-${day}`}
          style={[...dayStyle, { backgroundColor: statusColor }]}
          onPress={() => !isFuture && setSelectedDate(date)}
          disabled={isFuture}
        >
          <Text style={[styles.dayText, isFuture && styles.futureDay]}>
            {day}
          </Text>
          {statusIcon && <View style={styles.statusIcon}>{statusIcon}</View>}
        </TouchableOpacity>
      );
    }

    return days;
  };

  const renderAttendanceActions = () => {
    if (!selectedDate) return null;

    const existingAttendance = getAttendanceForDate(selectedDate);
    if (existingAttendance) {
      return (
        <View style={styles.attendanceInfo}>
          <Text style={styles.attendanceInfoTitle}>
            {selectedDate.toLocaleDateString('en-US', { 
              weekday: 'long', 
              year: 'numeric', 
              month: 'long', 
              day: 'numeric' 
            })}
          </Text>
          <View style={styles.statusBadgeContainer}>
            <View
              style={[
                styles.statusBadgeLarge,
                existingAttendance.status === 'present' && styles.statusPresent,
                existingAttendance.status === 'half_day' && styles.statusHalfDay,
                existingAttendance.status === 'absent' && styles.statusAbsent,
              ]}
            >
              <Text style={styles.statusBadgeText}>
                {existingAttendance.status === 'present' && '✓ Present'}
                {existingAttendance.status === 'half_day' && '⏺ Half Day'}
                {existingAttendance.status === 'absent' && '✗ Absent'}
              </Text>
            </View>
          </View>
          {existingAttendance.checkInTime && (
            <Text style={styles.checkInText}>
              Check-in: {existingAttendance.checkInTime.toLocaleTimeString()}
            </Text>
          )}
        </View>
      );
    }

    return (
      <View style={styles.attendanceActions}>
        <Text style={styles.actionTitle}>
          Mark attendance for {selectedDate.toLocaleDateString()}
        </Text>
        <View style={styles.actionButtons}>
          <TouchableOpacity
            style={[styles.actionButton, styles.presentButton]}
            onPress={() => markAttendance(selectedDate, 'present')}
          >
            <Ionicons name="checkmark-circle" size={24} color="#FFFFFF" />
            <Text style={styles.actionButtonText}>Present</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.actionButton, styles.halfDayButton]}
            onPress={() => markAttendance(selectedDate, 'half_day')}
          >
            <Ionicons name="ellipse" size={24} color="#FFFFFF" />
            <Text style={styles.actionButtonText}>Half Day</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.actionButton, styles.absentButton]}
            onPress={() => markAttendance(selectedDate, 'absent')}
          >
            <Ionicons name="close-circle" size={24} color="#FFFFFF" />
            <Text style={styles.actionButtonText}>Absent</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  };

  const calculateSummary = () => {
    const present = attendance.filter(a => a.status === 'present').length;
    const halfDay = attendance.filter(a => a.status === 'half_day').length;
    const absent = attendance.filter(a => a.status === 'absent').length;
    const salary = employee ? (present * employee.salaryPerDay) + (halfDay * employee.salaryPerDay * 0.5) : 0;

    return { present, halfDay, absent, salary };
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <ActivityIndicator size="large" color="#007AFF" style={styles.loader} />
      </SafeAreaView>
    );
  }

  if (!employee) {
    return (
      <SafeAreaView style={styles.container}>
        <Text style={styles.errorText}>Employee not found</Text>
      </SafeAreaView>
    );
  }

  const summary = calculateSummary();

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      {/* Header */}
      <View style={[styles.headerWrapper, { marginTop: -insets.top, paddingTop: insets.top }]}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
            <Ionicons name="chevron-back" size={24} color="#007AFF" />
          </TouchableOpacity>
          <View style={styles.headerInfo}>
            <Text style={styles.headerTitle}>{employee.name}</Text>
            <Text style={styles.headerSubtitle}>Attendance Management</Text>
          </View>
        </View>
      </View>

      <ScrollView style={styles.content}>
        {/* Month Navigation */}
        <View style={styles.monthNav}>
          <TouchableOpacity onPress={previousMonth} style={styles.navButton}>
            <Ionicons name="chevron-back" size={20} color="#007AFF" />
          </TouchableOpacity>
          <Text style={styles.monthText}>
            {currentMonth.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}
          </Text>
          <TouchableOpacity 
            onPress={nextMonth} 
            style={styles.navButton}
            disabled={currentMonth.getMonth() === new Date().getMonth()}
          >
            <Ionicons 
              name="chevron-forward" 
              size={20} 
              color={currentMonth.getMonth() === new Date().getMonth() ? "#C7C7CC" : "#007AFF"} 
            />
          </TouchableOpacity>
        </View>

        {/* Calendar */}
        <View style={styles.calendar}>
          <View style={styles.weekDays}>
            {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((day) => (
              <Text key={day} style={styles.weekDay}>
                {day}
              </Text>
            ))}
          </View>
          <View style={styles.daysGrid}>{renderCalendar()}</View>
        </View>

        {/* Attendance Actions */}
        {renderAttendanceActions()}

        {/* Monthly Summary */}
        <View style={styles.summary}>
          <Text style={styles.summaryTitle}>Monthly Summary</Text>
          <View style={styles.summaryGrid}>
            <View style={styles.summaryItem}>
              <Ionicons name="checkmark-circle" size={32} color="#34C759" />
              <Text style={styles.summaryValue}>{summary.present}</Text>
              <Text style={styles.summaryLabel}>Present</Text>
            </View>
            <View style={styles.summaryItem}>
              <Ionicons name="ellipse" size={32} color="#FF9500" />
              <Text style={styles.summaryValue}>{summary.halfDay}</Text>
              <Text style={styles.summaryLabel}>Half Day</Text>
            </View>
            <View style={styles.summaryItem}>
              <Ionicons name="close-circle" size={32} color="#FF3B30" />
              <Text style={styles.summaryValue}>{summary.absent}</Text>
              <Text style={styles.summaryLabel}>Absent</Text>
            </View>
          </View>
          <View style={styles.salaryDisplay}>
            <Text style={styles.salaryLabel}>Calculated Salary:</Text>
            <Text style={styles.salaryValue}>₹{summary.salary.toLocaleString('en-IN')}</Text>
          </View>
        </View>

        {/* Legend */}
        <View style={styles.legend}>
          <Text style={styles.legendTitle}>Legend</Text>
          <View style={styles.legendItems}>
            <View style={styles.legendItem}>
              <View style={[styles.legendColor, { backgroundColor: '#E7F5EC' }]} />
              <Text style={styles.legendText}>Present</Text>
            </View>
            <View style={styles.legendItem}>
              <View style={[styles.legendColor, { backgroundColor: '#FFF4E5' }]} />
              <Text style={styles.legendText}>Half Day</Text>
            </View>
            <View style={styles.legendItem}>
              <View style={[styles.legendColor, { backgroundColor: '#FFE5E5' }]} />
              <Text style={styles.legendText}>Absent</Text>
            </View>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f2f2f7',
  },
  loader: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  errorText: {
    textAlign: 'center',
    marginTop: 40,
    fontSize: 16,
    color: '#8e8e93',
  },
  headerWrapper: {
    backgroundColor: '#ffffff',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E5E5EA',
  },
  backButton: {
    padding: 8,
    marginRight: 8,
  },
  headerInfo: {
    flex: 1,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#1C1C1E',
  },
  headerSubtitle: {
    fontSize: 14,
    color: '#8E8E93',
    marginTop: 2,
  },
  content: {
    flex: 1,
  },
  monthNav: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 16,
    backgroundColor: '#FFFFFF',
    marginTop: 8,
  },
  navButton: {
    padding: 8,
  },
  monthText: {
    fontSize: 18,
    fontWeight: '600',
    color: '#1C1C1E',
  },
  calendar: {
    backgroundColor: '#FFFFFF',
    marginTop: 8,
    padding: 16,
  },
  weekDays: {
    flexDirection: 'row',
    marginBottom: 8,
  },
  weekDay: {
    flex: 1,
    textAlign: 'center',
    fontSize: 12,
    fontWeight: '600',
    color: '#8E8E93',
  },
  daysGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  calendarDay: {
    width: '14.28%',
    aspectRatio: 1,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 8,
    marginVertical: 2,
    position: 'relative',
  },
  dayText: {
    fontSize: 16,
    color: '#1C1C1E',
  },
  futureDay: {
    color: '#C7C7CC',
  },
  today: {
    borderWidth: 2,
    borderColor: '#007AFF',
  },
  selectedDay: {
    borderWidth: 2,
    borderColor: '#007AFF',
  },
  statusIcon: {
    position: 'absolute',
    bottom: 2,
    right: 2,
  },
  attendanceActions: {
    backgroundColor: '#FFFFFF',
    marginTop: 8,
    padding: 20,
  },
  actionTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1C1C1E',
    marginBottom: 16,
    textAlign: 'center',
  },
  actionButtons: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
  },
  actionButton: {
    flex: 1,
    paddingVertical: 16,
    borderRadius: 12,
    alignItems: 'center',
    gap: 8,
  },
  presentButton: {
    backgroundColor: '#34C759',
  },
  halfDayButton: {
    backgroundColor: '#FF9500',
  },
  absentButton: {
    backgroundColor: '#FF3B30',
  },
  actionButtonText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
  },
  attendanceInfo: {
    backgroundColor: '#FFFFFF',
    marginTop: 8,
    padding: 20,
    alignItems: 'center',
  },
  attendanceInfoTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1C1C1E',
    marginBottom: 12,
  },
  statusBadgeContainer: {
    marginVertical: 12,
  },
  statusBadgeLarge: {
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 20,
  },
  statusPresent: {
    backgroundColor: '#34C759',
  },
  statusHalfDay: {
    backgroundColor: '#FF9500',
  },
  statusAbsent: {
    backgroundColor: '#FF3B30',
  },
  statusBadgeText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
  },
  checkInText: {
    fontSize: 14,
    color: '#8E8E93',
    marginTop: 8,
  },
  summary: {
    backgroundColor: '#FFFFFF',
    marginTop: 8,
    padding: 20,
  },
  summaryTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#1C1C1E',
    marginBottom: 16,
  },
  summaryGrid: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginBottom: 20,
  },
  summaryItem: {
    alignItems: 'center',
  },
  summaryValue: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#1C1C1E',
    marginTop: 8,
  },
  summaryLabel: {
    fontSize: 12,
    color: '#8E8E93',
    marginTop: 4,
  },
  salaryDisplay: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#E7F5EC',
    padding: 16,
    borderRadius: 12,
  },
  salaryLabel: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1C1C1E',
  },
  salaryValue: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#34C759',
  },
  legend: {
    backgroundColor: '#FFFFFF',
    marginTop: 8,
    marginBottom: 20,
    padding: 20,
  },
  legendTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1C1C1E',
    marginBottom: 12,
  },
  legendItems: {
    gap: 8,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  legendColor: {
    width: 24,
    height: 24,
    borderRadius: 6,
  },
  legendText: {
    fontSize: 14,
    color: '#1C1C1E',
  },
});
