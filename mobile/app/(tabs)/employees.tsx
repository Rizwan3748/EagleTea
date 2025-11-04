import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  KeyboardAvoidingView,
  Modal,
  Platform,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import * as yup from 'yup';
import { useOfflineAware } from '../../hooks/use-offline-aware';
import { usePagination } from '../../hooks/use-pagination';
import { FirestoreService } from '../../services/firestore';
import { createEmployeesQuery } from '../../services/paginationQueries';
import { Employee, EmployeeFormData } from '../../types';

// Employee form validation schema
const employeeSchema = yup.object().shape({
  name: yup.string()
    .required('Name is required')
    .min(2, 'Name must be at least 2 characters')
    .max(100, 'Name is too long')
    .matches(/^[a-zA-Z\s]+$/, 'Name can only contain letters'),
  position: yup.string()
    .required('Position is required')
    .min(2, 'Position must be at least 2 characters')
    .max(50, 'Position is too long'),
  phone: yup.string()
    .nullable()
    .matches(/^$|^\d{10}$/, 'Phone number must be exactly 10 digits'),
  email: yup.string()
    .nullable()
    .email('Invalid email format'),
  hireDate: yup.date().required('Hire date is required'),
  salaryPerDay: yup.number()
    .required('Salary is required')
    .min(0, 'Salary cannot be negative')
    .max(100000, 'Salary seems unrealistic'),
});
export default function EmployeesScreen() {
  const insets = useSafeAreaInsets();
  const { executeOperation, isConnected } = useOfflineAware();
  
  // Pagination hook for employees
  const {
    data: employees,
    loading: paginationLoading,
    hasMore,
    loadMore,
    refresh: refreshPagination,
  } = usePagination<Employee>(
    (lastDoc) => createEmployeesQuery(20, lastDoc),
    (doc) => ({
      id: doc.id,
      ...doc.data(),
      hireDate: doc.data().hireDate?.toDate() || new Date(),
    }) as Employee,
    { pageSize: 20 }
  );

  const [refreshing, setRefreshing] = useState(false);
  const [showAddModal, setShowAddModal] = useState(false);
  const [selectedEmployee, setSelectedEmployee] = useState<Employee | null>(null);
  const [showDetailsModal, setShowDetailsModal] = useState(false);
  const [editingEmployee, setEditingEmployee] = useState<Employee | null>(null);

  // Current month attendance stats for each employee
  const [attendanceStats, setAttendanceStats] = useState<Record<string, {
    present: number;
    absent: number;
    halfDay: number;
    totalDays: number;
    calculatedSalary: number;
  }>>({});

  const [formData, setFormData] = useState<EmployeeFormData>({
    name: '',
    position: '',
    phone: '',
    email: '',
    hireDate: new Date(),
    salaryPerDay: 0,
  });

  // Load attendance stats when employees change
  useEffect(() => {
    if (employees.length > 0) {
      loadAttendanceStats(employees);
    }
  }, [employees.length]);

  const loadAttendanceStats = async (employeesList: Employee[]) => {
    const stats: Record<string, any> = {};
    const now = new Date();
    const year = now.getFullYear();
    const month = now.getMonth() + 1;
    const daysInMonth = new Date(year, month, 0).getDate();

    for (const employee of employeesList) {
      try {
        const attendance = await FirestoreService.getEmployeeAttendance(
          employee.id,
          year,
          month
        );

        const present = attendance.filter(a => a.status === 'present');
        const halfDay = attendance.filter(a => a.status === 'half_day');
        const absent = attendance.filter(a => a.status === 'absent').length;

        // Calculate salary using stored salary per day from each attendance record
        const calculatedSalary = present.reduce((sum, att) => sum + (att.salaryPerDay || employee.salaryPerDay), 0) +
                                  halfDay.reduce((sum, att) => sum + ((att.salaryPerDay || employee.salaryPerDay) * 0.5), 0);

        stats[employee.id] = {
          present: present.length,
          halfDay: halfDay.length,
          absent,
          totalDays: daysInMonth,
          calculatedSalary,
        };
      } catch (error) {
  // ...removed console.error...
        stats[employee.id] = {
          present: 0,
          halfDay: 0,
          absent: 0,
          totalDays: daysInMonth,
          calculatedSalary: 0,
        };
      }
    }

    setAttendanceStats(stats);
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await refreshPagination();
    setRefreshing(false);
  };

  const resetForm = () => {
    setFormData({
      name: '',
      position: '',
      phone: '',
      email: '',
      hireDate: new Date(),
      salaryPerDay: 0,
    });
    setEditingEmployee(null);
  };

  const openAddModal = () => {
    resetForm();
    setShowAddModal(true);
  };

  const openEditModal = (employee: Employee) => {
    setFormData({
      name: employee.name,
      position: employee.position,
      phone: employee.phone || '',
      email: employee.email || '',
      hireDate: employee.hireDate,
      salaryPerDay: employee.salaryPerDay,
    });
    setEditingEmployee(employee);
    setShowAddModal(true);
  };

  const closeModal = () => {
    setShowAddModal(false);
    resetForm();
  };

  const handleSave = async () => {
    try {
      // Validate form data
      await employeeSchema.validate(formData, { abortEarly: false });

      if (editingEmployee) {
        await executeOperation(
          () => FirestoreService.updateEmployee(editingEmployee.id, formData),
          {
            type: 'update',
            collection: 'employees',
            data: { id: editingEmployee.id, ...formData },
          }
        );
        if (isConnected) {
          Alert.alert('Success', 'Employee updated successfully');
        }
      } else {
        await executeOperation(
          () => FirestoreService.addEmployee(formData),
          {
            type: 'create',
            collection: 'employees',
            data: formData,
          }
        );
        if (isConnected) {
          Alert.alert('Success', 'Employee added successfully');
        }
      }
      closeModal();
      if (isConnected) {
        await refreshPagination();
      }
    } catch (error: any) {
      if (error.name === 'ValidationError') {
        // Show all validation errors
        Alert.alert('Validation Error', error.errors.join('\n'));
      } else {
  // ...removed console.error...
        Alert.alert('Error', 'Failed to save employee');
      }
    }
  };

  const handleDelete = (employee: Employee) => {
    Alert.alert(
      'Confirm Delete',
      `Are you sure you want to delete ${employee.name}?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await executeOperation(
                () => FirestoreService.deleteEmployee(employee.id),
                {
                  type: 'delete',
                  collection: 'employees',
                  data: { id: employee.id },
                }
              );
              if (isConnected) {
                Alert.alert('Success', 'Employee deleted successfully');
                await refreshPagination();
              }
            } catch (error) {
              // ...removed console.error...
              Alert.alert('Error', 'Failed to delete employee');
            }
          },
        },
      ]
    );
  };

  const openEmployeeDetails = (employee: Employee) => {
    setSelectedEmployee(employee);
    setShowDetailsModal(true);
  };

  const formatCurrency = (amount: number) => {
    return `₹${amount.toLocaleString('en-IN')}`;
  };

  const renderEmployeeCard = ({ item }: { item: Employee }) => {
    const stats = attendanceStats[item.id] || {
      present: 0,
      halfDay: 0,
      absent: 0,
      totalDays: 30,
      calculatedSalary: 0,
    };

    const attendanceDays = stats.present + (stats.halfDay * 0.5);

    return (
      <TouchableOpacity
        style={styles.employeeCard}
        onPress={() => openEmployeeDetails(item)}
      >
        <View style={styles.employeeHeader}>
          <View style={styles.employeeAvatar}>
            <Text style={styles.employeeInitial}>
              {item.name.charAt(0).toUpperCase()}
            </Text>
          </View>
          <View style={styles.employeeInfo}>
            <Text style={styles.employeeName}>{item.name}</Text>
            <Text style={styles.employeePosition}>{item.position}</Text>
          </View>
          <View style={styles.employeeActions}>
            <TouchableOpacity
              style={styles.actionButton}
              onPress={() => openEditModal(item)}
            >
              <Ionicons name="pencil" size={18} color="#007AFF" />
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.actionButton}
              onPress={() => handleDelete(item)}
            >
              <Ionicons name="trash" size={18} color="#FF3B30" />
            </TouchableOpacity>
          </View>
        </View>

        <View style={styles.employeeStats}>
          <View style={styles.statItem}>
            <Ionicons name="calendar" size={16} color="#8E8E93" />
            <Text style={styles.statLabel}>Attendance</Text>
            <Text style={styles.statValue}>
              {attendanceDays.toFixed(1)}/{stats.totalDays} days
            </Text>
          </View>
          <View style={styles.statDivider} />
          <View style={styles.statItem}>
            <Ionicons name="cash" size={16} color="#8E8E93" />
            <Text style={styles.statLabel}>Salary Due</Text>
            <Text style={styles.statValue}>
              {formatCurrency(stats.calculatedSalary)}
            </Text>
          </View>
        </View>

        <View style={styles.employeeFooter}>
          <Text style={styles.salaryPerDayText}>
            {formatCurrency(item.salaryPerDay)}/day
          </Text>
          <View
            style={[
              styles.statusBadge,
              item.status === 'active' ? styles.statusActive : styles.statusInactive,
            ]}
          >
            <Text
              style={[
                styles.statusText,
                item.status === 'active' ? styles.statusTextActive : styles.statusTextInactive,
              ]}
            >
              {item.status.toUpperCase()}
            </Text>
          </View>
        </View>
      </TouchableOpacity>
    );
  };

  const renderAddEditModal = () => (
    <Modal
      visible={showAddModal}
      animationType="slide"
      transparent={true}
      onRequestClose={closeModal}
    >
      <View style={styles.modalOverlay}>
        <SafeAreaView style={{ flex: 1, justifyContent: 'flex-end' }}>
          <KeyboardAvoidingView
            style={{ flex: 1, justifyContent: 'flex-end' }}
            behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
            keyboardVerticalOffset={0}
          >
            <View style={styles.modalContent}>
              <View style={styles.modalHeader}>
                <Text style={styles.modalTitle}>
                  {editingEmployee ? 'Edit Employee' : 'Add New Employee'}
                </Text>
                <TouchableOpacity onPress={closeModal}>
                  <Ionicons name="close-circle" size={28} color="#8E8E93" />
                </TouchableOpacity>
              </View>

              <ScrollView contentContainerStyle={styles.formContainer}>
            <View style={styles.formField}>
              <Text style={styles.formLabel}>Name *</Text>
              <TextInput
                style={styles.formInput}
                value={formData.name}
                onChangeText={(text) => setFormData({ ...formData, name: text })}
                placeholder="Enter employee name"
                placeholderTextColor="#8E8E93"
              />
            </View>

            <View style={styles.formField}>
              <Text style={styles.formLabel}>Position/Role *</Text>
              <TextInput
                style={styles.formInput}
                value={formData.position}
                onChangeText={(text) => setFormData({ ...formData, position: text })}
                placeholder="e.g., Chef, Waiter, Cashier"
                placeholderTextColor="#8E8E93"
              />
            </View>

            <View style={styles.formField}>
              <Text style={styles.formLabel}>Salary Per Day *</Text>
              <TextInput
                style={[styles.formInput, editingEmployee && styles.formInputDisabled]}
                value={formData.salaryPerDay.toString()}
                onChangeText={(text) => setFormData({ ...formData, salaryPerDay: parseFloat(text) || 0 })}
                placeholder="Enter daily salary"
                placeholderTextColor="#8E8E93"
                keyboardType="numeric"
                editable={!editingEmployee}
              />
              {editingEmployee && (
                <Text style={styles.formHint}>
                  Use "Update Salary" in Salary Management to change salary
                </Text>
              )}
            </View>

            <View style={styles.formField}>
              <Text style={styles.formLabel}>Phone (Optional)</Text>
              <TextInput
                style={styles.formInput}
                value={formData.phone}
                onChangeText={(text) => setFormData({ ...formData, phone: text })}
                placeholder="Enter phone number"
                placeholderTextColor="#8E8E93"
                keyboardType="phone-pad"
              />
            </View>

            <View style={styles.formField}>
              <Text style={styles.formLabel}>Email (Optional)</Text>
              <TextInput
                style={styles.formInput}
                value={formData.email}
                onChangeText={(text) => setFormData({ ...formData, email: text })}
                placeholder="Enter email address"
                placeholderTextColor="#8E8E93"
                keyboardType="email-address"
                autoCapitalize="none"
              />
            </View>

            <TouchableOpacity style={styles.submitButton} onPress={handleSave}>
              <Ionicons name="checkmark-circle" size={20} color="#FFFFFF" />
              <Text style={styles.submitButtonText}>
                {editingEmployee ? 'Update Employee' : 'Add Employee'}
              </Text>
            </TouchableOpacity>
          </ScrollView>
          </View>
          </KeyboardAvoidingView>
        </SafeAreaView>
      </View>
    </Modal>
  );

  const renderEmployeeDetailsModal = () => {
    if (!selectedEmployee) return null;

    const stats = attendanceStats[selectedEmployee.id] || {
      present: 0,
      halfDay: 0,
      absent: 0,
      totalDays: 30,
      calculatedSalary: 0,
    };

    return (
      <Modal
        visible={showDetailsModal}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setShowDetailsModal(false)}
      >
        <View style={styles.modalOverlay}>
          <SafeAreaView style={{ flex: 1, justifyContent: 'flex-end' }}>
            <View style={styles.modalContent}>
              <View style={styles.modalHeader}>
                <Text style={styles.modalTitle}>{selectedEmployee.name}</Text>
                <TouchableOpacity onPress={() => setShowDetailsModal(false)}>
                  <Ionicons name="close-circle" size={28} color="#8E8E93" />
                </TouchableOpacity>
              </View>

              <ScrollView style={styles.detailsContainer} contentContainerStyle={styles.detailsScrollContent}>
              {/* Employee Info */}
              <View style={styles.detailsSection}>
                <Text style={styles.detailsSectionTitle}>Employee Information</Text>
                <View style={styles.detailRow}>
                  <Text style={styles.detailLabel}>Position:</Text>
                  <Text style={styles.detailValue}>{selectedEmployee.position}</Text>
                </View>
                <View style={styles.detailRow}>
                  <Text style={styles.detailLabel}>Salary Per Day:</Text>
                  <Text style={styles.detailValue}>{formatCurrency(selectedEmployee.salaryPerDay)}</Text>
                </View>
                {selectedEmployee.phone && (
                  <View style={styles.detailRow}>
                    <Text style={styles.detailLabel}>Phone:</Text>
                    <Text style={styles.detailValue}>{selectedEmployee.phone}</Text>
                  </View>
                )}
                {selectedEmployee.email && (
                  <View style={styles.detailRow}>
                    <Text style={styles.detailLabel}>Email:</Text>
                    <Text style={styles.detailValue}>{selectedEmployee.email}</Text>
                  </View>
                )}
                <View style={styles.detailRow}>
                  <Text style={styles.detailLabel}>Hire Date:</Text>
                  <Text style={styles.detailValue}>
                    {selectedEmployee.hireDate.toLocaleDateString()}
                  </Text>
                </View>
              </View>

              {/* Current Month Attendance */}
              <View style={styles.detailsSection}>
                <Text style={styles.detailsSectionTitle}>Current Month Summary</Text>
                <View style={styles.attendanceSummary}>
                  <View style={styles.attendanceItem}>
                    <Ionicons name="checkmark-circle" size={24} color="#34C759" />
                    <Text style={styles.attendanceCount}>{stats.present}</Text>
                    <Text style={styles.attendanceLabel}>Present</Text>
                  </View>
                  <View style={styles.attendanceItem}>
                    <Ionicons name="ellipse" size={24} color="#FF9500" />
                    <Text style={styles.attendanceCount}>{stats.halfDay}</Text>
                    <Text style={styles.attendanceLabel}>Half Day</Text>
                  </View>
                  <View style={styles.attendanceItem}>
                    <Ionicons name="close-circle" size={24} color="#FF3B30" />
                    <Text style={styles.attendanceCount}>{stats.absent}</Text>
                    <Text style={styles.attendanceLabel}>Absent</Text>
                  </View>
                </View>
                <View style={styles.salaryCalculation}>
                  <Text style={styles.salaryCalcLabel}>Calculated Salary:</Text>
                  <Text style={styles.salaryCalcValue}>
                    {formatCurrency(stats.calculatedSalary)}
                  </Text>
                </View>
              </View>

              {/* Action Buttons */}
              <TouchableOpacity
                style={styles.detailsActionButton}
                onPress={() => {
                  setShowDetailsModal(false);
                  // Navigate to attendance screen
                  router.push({
                    pathname: '/employee/attendance',
                    params: { employeeId: selectedEmployee.id },
                  });
                }}
              >
                <Ionicons name="calendar" size={20} color="#007AFF" />
                <Text style={styles.detailsActionText}>Mark Attendance</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.detailsActionButton}
                onPress={() => {
                  setShowDetailsModal(false);
                  // Navigate to salary management screen
                  router.push({
                    pathname: '/employee/salary',
                    params: { employeeId: selectedEmployee.id },
                  });
                }}
              >
                <Ionicons name="cash" size={20} color="#007AFF" />
                <Text style={styles.detailsActionText}>Manage Salary & Adjustments</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.detailsActionButton}
                onPress={() => {
                  setShowDetailsModal(false);
                  // Navigate to salary history screen
                  router.push({
                    pathname: '/employee/history',
                    params: { employeeId: selectedEmployee.id },
                  });
                }}
              >
                <Ionicons name="document-text" size={20} color="#007AFF" />
                <Text style={styles.detailsActionText}>View Salary History</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.detailsActionButton}
                onPress={() => {
                  setShowDetailsModal(false);
                  // Navigate to debt management screen
                  router.push({
                    pathname: '/employee/debt',
                    params: { employeeId: selectedEmployee.id },
                  });
                }}
              >
                <Ionicons name="logo-usd" size={20} color="#FF3B30" />
                <Text style={[styles.detailsActionText, { color: '#FF3B30' }]}>Manage Employee Debt</Text>
              </TouchableOpacity>
            </ScrollView>
            </View>
          </SafeAreaView>
        </View>
      </Modal>
    );
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={[styles.headerWrapper, { marginTop: -insets.top, paddingTop: insets.top }]}>
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Employees</Text>
          <Text style={styles.headerSubtitle}>
            {employees.length} {employees.length === 1 ? 'employee' : 'employees'}
          </Text>
        </View>
      </View>

      <FlatList
        data={employees}
        renderItem={renderEmployeeCard}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContainer}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
        onEndReached={() => {
          if (!paginationLoading && hasMore) {
            loadMore();
          }
        }}
        onEndReachedThreshold={0.5}
        ListFooterComponent={() => 
          paginationLoading ? (
            <View style={styles.loadingFooter}>
              <ActivityIndicator size="small" color="#007aff" />
              <Text style={styles.loadingText}>Loading more...</Text>
            </View>
          ) : null
        }
        ListEmptyComponent={
          !paginationLoading ? (
            <View style={styles.emptyContainer}>
              <Ionicons name="people" size={64} color="#C7C7CC" />
              <Text style={styles.emptyText}>No employees yet</Text>
              <Text style={styles.emptySubtext}>
                Add your first employee to get started
              </Text>
            </View>
          ) : null
        }
      />

      {/* Floating Action Button */}
      <TouchableOpacity style={styles.fab} onPress={openAddModal}>
        <Ionicons name="add" size={24} color="#FFFFFF" />
      </TouchableOpacity>

      {renderAddEditModal()}
      {renderEmployeeDetailsModal()}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f2f2f7',
  },
  headerWrapper: {
    backgroundColor: '#ffffff',
  },
  header: {
    paddingHorizontal: 20,
    paddingVertical: 16,
    backgroundColor: '#ffffff',
    borderBottomWidth: 1,
    borderBottomColor: '#e5e5ea',
  },
  headerTitle: {
    fontSize: 32,
    fontWeight: 'bold',
    color: '#1c1c1e',
  },
  headerSubtitle: {
    fontSize: 14,
    color: '#8e8e93',
    marginTop: 4,
  },
  listContainer: {
    padding: 20,
    paddingBottom: 100, // Extra padding for FAB
  },
  employeeCard: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 1,
    },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 2,
  },
  employeeHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  employeeAvatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#007aff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  employeeInitial: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#ffffff',
  },
  employeeInfo: {
    flex: 1,
    marginLeft: 12,
  },
  employeeName: {
    fontSize: 18,
    fontWeight: '600',
    color: '#1c1c1e',
  },
  employeePosition: {
    fontSize: 14,
    color: '#8e8e93',
    marginTop: 2,
  },
  employeeActions: {
    flexDirection: 'row',
    gap: 8,
  },
  actionButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#f2f2f7',
    alignItems: 'center',
    justifyContent: 'center',
  },
  employeeStats: {
    flexDirection: 'row',
    paddingVertical: 12,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: '#e5e5ea',
  },
  statItem: {
    flex: 1,
    alignItems: 'center',
  },
  statLabel: {
    fontSize: 12,
    color: '#8e8e93',
    marginTop: 4,
  },
  statValue: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1c1c1e',
    marginTop: 2,
  },
  statDivider: {
    width: 1,
    backgroundColor: '#e5e5ea',
  },
  employeeFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 12,
  },
  salaryPerDayText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#007aff',
  },
  statusBadge: {
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 12,
  },
  statusActive: {
    backgroundColor: '#e7f5ec',
  },
  statusInactive: {
    backgroundColor: '#ffe5e5',
  },
  statusText: {
    fontSize: 12,
    fontWeight: '600',
  },
  statusTextActive: {
    color: '#34c759',
  },
  statusTextInactive: {
    color: '#ff3b30',
  },
  fab: {
    position: 'absolute',
    right: 20,
    bottom: 20,
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#007aff',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 4,
    },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    elevation: 6,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: '#ffffff',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    maxHeight: '90%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#e5e5ea',
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#1c1c1e',
  },
  formContainer: {
    padding: 20,
    paddingBottom: Platform.OS === 'android' ? 150 : 20,
  },
  formField: {
    marginBottom: 16,
  },
  formLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1c1c1e',
    marginBottom: 8,
  },
  formInput: {
    backgroundColor: '#f2f2f7',
    borderWidth: 1,
    borderColor: '#e5e5ea',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 16,
    color: '#1c1c1e',
  },
  formInputDisabled: {
    backgroundColor: '#e5e5ea',
    color: '#8e8e93',
  },
  formHint: {
    fontSize: 12,
    color: '#8e8e93',
    marginTop: 4,
    fontStyle: 'italic',
  },
  submitButton: {
    backgroundColor: '#007aff',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    borderRadius: 8,
    marginTop: 8,
    gap: 8,
  },
  submitButtonText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '600',
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
  },
  emptyText: {
    fontSize: 18,
    fontWeight: '600',
    color: '#8e8e93',
    marginTop: 16,
  },
  emptySubtext: {
    fontSize: 14,
    color: '#c7c7cc',
    marginTop: 4,
    textAlign: 'center',
  },
  detailsContainer: {
    padding: 20,
  },
  detailsScrollContent: {
    paddingBottom: 40,
  },
  detailsSection: {
    marginBottom: 24,
  },
  detailsSectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#1c1c1e',
    marginBottom: 12,
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#f2f2f7',
  },
  detailLabel: {
    fontSize: 14,
    color: '#8e8e93',
  },
  detailValue: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1c1c1e',
  },
  attendanceSummary: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingVertical: 16,
    backgroundColor: '#f2f2f7',
    borderRadius: 12,
    marginBottom: 12,
  },
  attendanceItem: {
    alignItems: 'center',
  },
  attendanceCount: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#1c1c1e',
    marginTop: 4,
  },
  attendanceLabel: {
    fontSize: 12,
    color: '#8e8e93',
    marginTop: 2,
  },
  salaryCalculation: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#e7f5ec',
    padding: 16,
    borderRadius: 12,
  },
  salaryCalcLabel: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1c1c1e',
  },
  salaryCalcValue: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#34c759',
  },
  detailsActionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f2f2f7',
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderRadius: 12,
    marginBottom: 12,
    gap: 12,
  },
  detailsActionText: {
    fontSize: 16,
    fontWeight: '500',
    color: '#007aff',
  },
  loadingFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 20,
    gap: 8,
  },
  loadingText: {
    fontSize: 14,
    color: '#8e8e93',
    fontWeight: '500',
  },
});