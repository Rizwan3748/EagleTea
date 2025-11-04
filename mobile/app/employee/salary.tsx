import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useLayoutEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  KeyboardAvoidingView,
  Modal,
  Platform,
  RefreshControl,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { usePagination } from '../../hooks/use-pagination';
import { FirestoreService } from '../../services/firestore';
import { createSalaryAdjustmentsQuery } from '../../services/paginationQueries';
import { Employee, EmployeeDebtPayment, SalaryAdjustment } from '../../types';

type AdjustmentType = 'advance' | 'bonus' | 'deduction';

SalaryManagementScreen.options = {
  headerShown: false,
};

export default function SalaryManagementScreen() {
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();
  const { employeeId } = useLocalSearchParams<{ employeeId: string }>();
  const [employee, setEmployee] = useState<Employee | null>(null);

  useLayoutEffect(() => {
    navigation.setOptions({
      headerShown: false,
    });
  }, [navigation]);

  // Pagination for salary adjustments
  const {
    data: adjustments,
    loading: adjustmentsLoading,
    hasMore: hasMoreAdjustments,
    loadMore: loadMoreAdjustments,
    refresh: refreshAdjustments,
  } = usePagination<SalaryAdjustment>(
    (lastDoc) => createSalaryAdjustmentsQuery(employeeId, 20, lastDoc),
    (doc) => ({
      id: doc.id,
      ...doc.data(),
      date: doc.data().date?.toDate() || new Date(),
    }) as SalaryAdjustment,
    { pageSize: 20 }
  );

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [showAddModal, setShowAddModal] = useState(false);
  const [currentMonth] = useState(new Date());

  const [formData, setFormData] = useState({
    type: 'advance' as AdjustmentType,
    amount: 0,
    description: '',
  });

  useEffect(() => {
    loadData();
  }, [currentMonth]);

  const loadData = async () => {
    try {
      setLoading(true);
      const year = currentMonth.getFullYear();
      const month = currentMonth.getMonth() + 1;

      const [employeeData, attendanceData] = await Promise.all([
        FirestoreService.getEmployee(employeeId),
        FirestoreService.getEmployeeAttendance(employeeId, year, month),
      ]);

      setEmployee(employeeData);
      setAttendance(attendanceData);

      // Load current month's paid amount from monthly salary record if exists
      try {
        const monthlySalaries = await FirestoreService.getMonthlySalaries(employeeId);
        const currentMonthSalary = monthlySalaries.find(
          s => s.month === month && s.year === year
        );
        setCurrentMonthPaid(currentMonthSalary?.paidAmount || 0);
      } catch (error) {
  // ...removed console.log...
        setCurrentMonthPaid(0);
      }

      // Load employee debt and debt payments
      try {
        const [debt, payments, history] = await Promise.all([
          FirestoreService.calculateEmployeeDebt(employeeId),
          FirestoreService.getEmployeeDebtPayments(employeeId),
          FirestoreService.getSalaryHistory(employeeId)
        ]);
        setEmployeeDebt(debt);
        setDebtPayments(payments);
        setSalaryHistory(history);
      } catch (error) {
  // ...removed console.log...
        setEmployeeDebt(0);
        setDebtPayments([]);
      }
    } catch (error) {
  // ...removed console.error...
      Alert.alert('Error', 'Failed to load salary data');
    } finally {
      setLoading(false);
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await Promise.all([loadData(), refreshAdjustments()]);
    setRefreshing(false);
  };

  const resetForm = () => {
    setFormData({
      type: 'advance',
      amount: 0,
      description: '',
    });
  };

  const handleAddAdjustment = async () => {
    if (formData.amount <= 0) {
      Alert.alert('Error', 'Please enter a valid amount');
      return;
    }

    if (!formData.description.trim()) {
      Alert.alert('Error', 'Please enter a description');
      return;
    }

    try {
      await FirestoreService.addSalaryAdvance({
        employeeId,
        type: formData.type,
        amount: formData.amount,
        description: formData.description,
        date: new Date(),
      });

      Alert.alert('Success', 'Adjustment added successfully');
      setShowAddModal(false);
      resetForm();
      refreshAdjustments();
    } catch (error) {
  // ...removed console.error...
      Alert.alert('Error', 'Failed to add adjustment');
    }
  };

  const handleRecordPayment = async () => {
    if (paymentAmount <= 0) {
      Alert.alert('Error', 'Please enter a valid payment amount');
      return;
    }

    try {
      // Get or create monthly salary record for current month
      const year = currentMonth.getFullYear();
      const month = currentMonth.getMonth() + 1;
      
      const monthlySalaryId = await FirestoreService.getOrCreateMonthlySalary(
        employeeId,
        month,
        year
      );

      // Record the salary payment (debt is managed separately)
      await FirestoreService.recordSalaryPayment(
        monthlySalaryId,
        paymentAmount,
        paymentDescription.trim() || 'Salary payment',
        0
      );

      Alert.alert('Success', 'Payment recorded successfully');
      setShowPaymentModal(false);
      setPaymentAmount(0);
      setPaymentDescription('');
      loadData();
    } catch (error) {
  // ...removed console.error...
      Alert.alert('Error', 'Failed to record payment');
    }
  };

  const handleRecordDebtPayment = async () => {
    if (debtPaymentAmount <= 0) {
      Alert.alert('Error', 'Please enter a valid payment amount');
      return;
    }

    if (!debtPaymentDescription.trim()) {
      Alert.alert('Error', 'Please enter a payment description');
      return;
    }

    if (debtPaymentAmount > employeeDebt) {
      Alert.alert('Error', `Payment cannot exceed employee debt of ₹${employeeDebt.toLocaleString('en-IN')}`);
      return;
    }

    try {
      await FirestoreService.recordEmployeeDebtPayment(
        employeeId,
        debtPaymentAmount,
        debtPaymentDescription
      );

      Alert.alert('Success', 'Employee payment recorded successfully');
      setShowDebtPaymentModal(false);
      setDebtPaymentAmount(0);
      setDebtPaymentDescription('');
      loadData();
    } catch (error) {
  // ...removed console.error...
      Alert.alert('Error', 'Failed to record payment');
    }
  };

  const handleUpdateSalary = async () => {
    if (newSalaryPerDay <= 0) {
      Alert.alert('Error', 'Please enter a valid salary amount');
      return;
    }

    if (newSalaryPerDay === employee?.salaryPerDay) {
      Alert.alert('Error', 'New salary is same as current salary');
      return;
    }

    try {
      // Salary will be effective from tomorrow
      const tomorrow = new Date();
      tomorrow.setDate(tomorrow.getDate() + 1);
      tomorrow.setHours(0, 0, 0, 0);

      await FirestoreService.updateEmployeeSalary(
        employeeId,
        newSalaryPerDay,
        tomorrow,
        salaryUpdateReason.trim() || undefined
      );

      Alert.alert(
        'Success', 
        `Salary updated successfully!\nNew salary of ₹${newSalaryPerDay.toLocaleString('en-IN')}/day will be effective from ${tomorrow.toLocaleDateString()}`
      );
      setShowUpdateSalaryModal(false);
      setNewSalaryPerDay(0);
      setSalaryUpdateReason('');
      loadData();
    } catch (error) {
      Alert.alert('Error', 'Failed to update salary');
    }
  };

  const [attendance, setAttendance] = useState<any[]>([]);
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [paymentAmount, setPaymentAmount] = useState(0);
  const [paymentDescription, setPaymentDescription] = useState('');
  const [currentMonthPaid, setCurrentMonthPaid] = useState(0);
  const [employeeDebt, setEmployeeDebt] = useState(0);
  const [showDebtPaymentModal, setShowDebtPaymentModal] = useState(false);
  const [debtPaymentAmount, setDebtPaymentAmount] = useState(0);
  const [debtPaymentDescription, setDebtPaymentDescription] = useState('');
  const [debtPayments, setDebtPayments] = useState<EmployeeDebtPayment[]>([]);
  const [showUpdateSalaryModal, setShowUpdateSalaryModal] = useState(false);
  const [newSalaryPerDay, setNewSalaryPerDay] = useState(0);
  const [salaryUpdateReason, setSalaryUpdateReason] = useState('');
  const [salaryHistory, setSalaryHistory] = useState<any[]>([]);

  const calculateMonthlySalary = () => {
    if (!employee) return { base: 0, advances: 0, bonuses: 0, deductions: 0, total: 0, paid: 0, remaining: 0, daysPresent: 0, daysHalfDay: 0 };

    // Get current month attendance
    const year = currentMonth.getFullYear();
    const month = currentMonth.getMonth() + 1;

    // Calculate base salary from attendance using stored salary per day
    const present = attendance.filter(a => a.status === 'present');
    const halfDay = attendance.filter(a => a.status === 'half_day');
    
    // Sum up salary for each present day (uses stored salary from that day)
    const baseSalary = present.reduce((sum, att) => sum + (att.salaryPerDay || employee.salaryPerDay), 0) +
                       halfDay.reduce((sum, att) => sum + ((att.salaryPerDay || employee.salaryPerDay) * 0.5), 0);

    // Calculate adjustments for current month
    const monthStart = new Date(year, month - 1, 1);
    const monthEnd = new Date(year, month, 0, 23, 59, 59);

    const monthAdjustments = adjustments.filter(
      (adj) => adj.date >= monthStart && adj.date <= monthEnd
    );

    const bonuses = monthAdjustments
      .filter((adj) => adj.type === 'bonus')
      .reduce((sum, adj) => sum + adj.amount, 0);

    const deductions = monthAdjustments
      .filter((adj) => adj.type === 'deduction')
      .reduce((sum, adj) => sum + adj.amount, 0);

    // Advances are now tracked separately in debt, not deducted from salary
    const total = baseSalary + bonuses - deductions;
    const paid = currentMonthPaid;
    
    // Always show remaining as 0 or positive (never negative)
    // This allows unlimited payments while showing the actual due amount
    const remaining = Math.max(0, total - paid);

    return { base: baseSalary, bonuses, deductions, total, paid, remaining, daysPresent: present.length, daysHalfDay: halfDay.length };
  };

  const formatCurrency = (amount: number) => {
    return `₹${amount.toLocaleString('en-IN')}`;
  };

  const getAdjustmentIcon = (type: string) => {
    switch (type) {
      case 'advance':
        return <Ionicons name="arrow-down-circle" size={24} color="#FF3B30" />;
      case 'bonus':
        return <Ionicons name="arrow-up-circle" size={24} color="#34C759" />;
      case 'deduction':
        return <Ionicons name="remove-circle" size={24} color="#FF9500" />;
      default:
        return <Ionicons name="ellipse" size={24} color="#8E8E93" />;
    }
  };

  const getAdjustmentColor = (type: string) => {
    switch (type) {
      case 'advance':
        return '#FF3B30';
      case 'bonus':
        return '#34C759';
      case 'deduction':
        return '#FF9500';
      default:
        return '#8E8E93';
    }
  };

  const renderAdjustmentItem = ({ item }: { item: SalaryAdjustment }) => {
    // Skip payment type adjustments
    if (item.type === 'payment') return null;

    return (
      <View style={styles.adjustmentItem}>
        <View style={styles.adjustmentIcon}>
          {getAdjustmentIcon(item.type)}
        </View>
        <View style={styles.adjustmentDetails}>
          <Text style={styles.adjustmentDescription}>{item.description}</Text>
          <Text style={styles.adjustmentDate}>
            {item.date.toLocaleDateString()}
          </Text>
        </View>
        <Text
          style={[
            styles.adjustmentAmount,
            { color: getAdjustmentColor(item.type) },
          ]}
        >
          {item.type === 'bonus' ? '+' : '-'}
          {formatCurrency(item.amount)}
        </Text>
      </View>
    );
  };

  const renderAdjustmentsHeader = () => (
    <>
      {/* Salary Calculation */}
      <View style={styles.salaryCard}>
        <Text style={styles.sectionTitle}>Monthly Salary Calculation</Text>
        <Text style={styles.monthText}>
          {currentMonth.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}
        </Text>

        {/* Attendance Summary */}
        <View style={styles.attendanceSummary}>
          <Text style={styles.attendanceTitle}>Attendance Summary</Text>
          <View style={styles.attendanceRow}>
            <Text style={styles.attendanceText}>
              Present: {salary.daysPresent} days | Half Day: {salary.daysHalfDay} days
            </Text>
          </View>
        </View>

        <View style={styles.calculationRow}>
          <Text style={styles.calculationLabel}>
            Base Salary ({salary.daysPresent} × ₹{employee?.salaryPerDay || 0})
            {salary.daysHalfDay > 0 && ` + (${salary.daysHalfDay} × ₹${((employee?.salaryPerDay || 0) * 0.5).toFixed(0)})`}
          </Text>
          <Text style={styles.calculationValue}>{formatCurrency(salary.base)}</Text>
        </View>

        <View style={styles.calculationRow}>
          <Text style={[styles.calculationLabel, { color: '#34C759' }]}>+ Bonuses</Text>
          <Text style={[styles.calculationValue, { color: '#34C759' }]}>
            {formatCurrency(salary.bonuses)}
          </Text>
        </View>

        <View style={styles.calculationRow}>
          <Text style={[styles.calculationLabel, { color: '#FF9500' }]}>- Deductions</Text>
          <Text style={[styles.calculationValue, { color: '#FF9500' }]}>
            {formatCurrency(salary.deductions)}
          </Text>
        </View>

        <View style={styles.divider} />

        <View style={styles.totalRow}>
          <Text style={styles.totalLabel}>Net Salary Due</Text>
          <Text style={styles.totalValue}>{formatCurrency(salary.total)}</Text>
        </View>

        <View style={styles.calculationRow}>
          <Text style={[styles.calculationLabel, { color: '#007AFF' }]}>- Paid</Text>
          <Text style={[styles.calculationValue, { color: '#007AFF' }]}>
            {formatCurrency(salary.paid)}
          </Text>
        </View>

        <View style={styles.divider} />

        <View style={[styles.totalRow, { backgroundColor: salary.remaining > 0 ? '#FFF4E5' : '#E7F5EC' }]}>
          <Text style={styles.totalLabel}>
            {salary.remaining > 0 ? 'Remaining Balance' : 'Fully Paid'}
          </Text>
          <Text style={[styles.totalValue, { color: salary.remaining > 0 ? '#FF9500' : '#34C759' }]}>
            {formatCurrency(salary.remaining)}
          </Text>
        </View>

        {/* Show overpayment info if paid more than due */}
        {salary.paid > salary.total && (
          <View style={[styles.totalRow, { backgroundColor: '#E7F5EC', marginTop: 8 }]}>
            <Text style={[styles.totalLabel, { color: '#34C759' }]}>
              Overpaid Amount
            </Text>
            <Text style={[styles.totalValue, { color: '#34C759' }]}>
              {formatCurrency(salary.paid - salary.total)}
            </Text>
          </View>
        )}

        {/* Record Payment Button - Always Available */}
        <TouchableOpacity 
          style={styles.recordPaymentButton} 
          onPress={() => setShowPaymentModal(true)}
        >
          <Ionicons name="cash" size={20} color="#FFFFFF" />
          <Text style={styles.recordPaymentText}>Record Payment</Text>
        </TouchableOpacity>
      </View>

      {/* Employee Debt (Negative Balance) */}
      {employeeDebt > 0 && (
        <View style={styles.debtCard}>
          <View style={styles.debtHeader}>
            <View>
              <Text style={styles.sectionTitle}>Employee Debt</Text>
              <Text style={styles.debtNote}>
                Outstanding amount from advances
              </Text>
            </View>
            <Ionicons name="warning" size={32} color="#FF3B30" />
          </View>
          
          <View style={styles.debtAmountContainer}>
            <Text style={styles.debtLabel}>Total Debt:</Text>
            <Text style={styles.debtAmount}>{formatCurrency(employeeDebt)}</Text>
          </View>

          <TouchableOpacity
            style={styles.collectPaymentButton}
            onPress={() => {
              setDebtPaymentAmount(0);
              setShowDebtPaymentModal(true);
            }}
          >
            <Ionicons name="arrow-down-circle" size={20} color="#FFFFFF" />
            <Text style={styles.collectPaymentText}>Collect Payment from Employee</Text>
          </TouchableOpacity>

          {debtPayments.length > 0 && (
            <>
              <View style={styles.divider} />
              <Text style={styles.debtPaymentsTitle}>Payment History from Employee</Text>
              <View style={styles.debtPaymentsList}>
                {debtPayments.map((payment) => (
                  <View key={payment.id} style={styles.debtPaymentItem}>
                    <View style={styles.debtPaymentDetails}>
                      <Text style={styles.debtPaymentDescription}>{payment.description}</Text>
                      <Text style={styles.debtPaymentDate}>
                        {payment.date.toLocaleDateString()}
                      </Text>
                    </View>
                    <Text style={styles.debtPaymentAmount}>
                      {formatCurrency(payment.amount)}
                    </Text>
                  </View>
                ))}
              </View>
            </>
          )}
        </View>
      )}

      {/* Employee Info */}
      <View style={styles.infoCard}>
        <Text style={styles.sectionTitle}>Employee Information</Text>
        <View style={styles.infoRow}>
          <Text style={styles.infoLabel}>Position:</Text>
          <Text style={styles.infoValue}>{employee?.position || 'N/A'}</Text>
        </View>
        <View style={styles.infoRow}>
          <Text style={styles.infoLabel}>Salary Per Day:</Text>
          <Text style={styles.infoValue}>{formatCurrency(employee?.salaryPerDay || 0)}</Text>
        </View>

        {/* Update Salary Button */}
        <TouchableOpacity 
          style={styles.updateSalaryButton} 
          onPress={() => {
            setNewSalaryPerDay(employee?.salaryPerDay || 0);
            setSalaryUpdateReason('');
            setShowUpdateSalaryModal(true);
          }}
        >
          <Ionicons name="create" size={20} color="#007AFF" />
          <Text style={styles.updateSalaryText}>Update Salary</Text>
        </TouchableOpacity>

        {/* Salary History */}
        {salaryHistory.length > 0 && (
          <>
            <View style={styles.divider} />
            <Text style={styles.salaryHistoryTitle}>Salary History</Text>
            <View style={styles.salaryHistoryList}>
              {salaryHistory.slice(0, 3).map((history) => (
                <View key={history.id} style={styles.salaryHistoryItem}>
                  <View style={styles.salaryHistoryDetails}>
                    <Text style={styles.salaryHistoryAmount}>
                      {formatCurrency(history.salaryPerDay)}/day
                    </Text>
                    <Text style={styles.salaryHistoryDate}>
                      Effective: {history.effectiveDate.toLocaleDateString()}
                    </Text>
                    {history.reason && (
                      <Text style={styles.salaryHistoryReason}>{history.reason}</Text>
                    )}
                  </View>
                </View>
              ))}
            </View>
          </>
        )}
      </View>

      {/* Adjustments Header */}
      <View style={styles.adjustmentsHeader}>
        <Text style={styles.sectionTitle}>Salary Adjustments</Text>
      </View>
    </>
  );

  const renderEmptyAdjustments = () => (
    <View style={styles.emptyState}>
      <Ionicons name="document-text-outline" size={48} color="#C7C7CC" />
      <Text style={styles.emptyText}>No adjustments yet</Text>
      <Text style={styles.emptySubtext}>Add advances, bonuses, or deductions</Text>
    </View>
  );

  const renderFooter = () => {
    if (!adjustmentsLoading) return null;
    return (
      <View style={styles.footerLoader}>
        <ActivityIndicator size="small" color="#007AFF" />
      </View>
    );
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

  const salary = calculateMonthlySalary();

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <StatusBar barStyle="dark-content" backgroundColor="#FFFFFF" />
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <Ionicons name="chevron-back" size={24} color="#007AFF" />
        </TouchableOpacity>
        <View style={styles.headerInfo}>
          <Text style={styles.headerTitle}>{employee?.name}</Text>
          <Text style={styles.headerSubtitle}>Salary Management</Text>
        </View>
        <TouchableOpacity onPress={() => setShowAddModal(true)} style={styles.addButton}>
          <Ionicons name="add-circle" size={28} color="#007AFF" />
        </TouchableOpacity>
      </View>

      <FlatList
        data={adjustments.filter(a => a.type !== 'payment')}
        renderItem={renderAdjustmentItem}
        keyExtractor={(item) => item.id}
        ListHeaderComponent={renderAdjustmentsHeader}
        ListEmptyComponent={renderEmptyAdjustments}
        ListFooterComponent={renderFooter}
        onEndReached={() => {
          if (hasMoreAdjustments && !adjustmentsLoading) {
            loadMoreAdjustments();
          }
        }}
        onEndReachedThreshold={0.5}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
        contentContainerStyle={styles.listContent}
        style={styles.list}
      />

      {/* Add Adjustment Modal */}
      <Modal
        visible={showAddModal}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setShowAddModal(false)}
        statusBarTranslucent
      >
        <KeyboardAvoidingView
          style={styles.modalOverlay}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Add Salary Adjustment</Text>
              <TouchableOpacity onPress={() => setShowAddModal(false)}>
                <Ionicons name="close-circle" size={28} color="#8E8E93" />
              </TouchableOpacity>
            </View>

            <ScrollView contentContainerStyle={styles.formContainer}>
              {/* Type Selection */}
              <View style={styles.formField}>
                <Text style={styles.formLabel}>Type *</Text>
                <View style={styles.typeButtons}>
                  <TouchableOpacity
                    style={[
                      styles.typeButton,
                      formData.type === 'advance' && styles.typeButtonActive,
                      formData.type === 'advance' && { borderColor: '#FF3B30' },
                    ]}
                    onPress={() => setFormData({ ...formData, type: 'advance' })}
                  >
                    <Text
                      style={[
                        styles.typeButtonText,
                        formData.type === 'advance' && styles.typeButtonTextActive,
                        formData.type === 'advance' && { color: '#FF3B30' },
                      ]}
                    >
                      Advance
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[
                      styles.typeButton,
                      formData.type === 'bonus' && styles.typeButtonActive,
                      formData.type === 'bonus' && { borderColor: '#34C759' },
                    ]}
                    onPress={() => setFormData({ ...formData, type: 'bonus' })}
                  >
                    <Text
                      style={[
                        styles.typeButtonText,
                        formData.type === 'bonus' && styles.typeButtonTextActive,
                        formData.type === 'bonus' && { color: '#34C759' },
                      ]}
                    >
                      Bonus
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[
                      styles.typeButton,
                      formData.type === 'deduction' && styles.typeButtonActive,
                      formData.type === 'deduction' && { borderColor: '#FF9500' },
                    ]}
                    onPress={() => setFormData({ ...formData, type: 'deduction' })}
                  >
                    <Text
                      style={[
                        styles.typeButtonText,
                        formData.type === 'deduction' && styles.typeButtonTextActive,
                        formData.type === 'deduction' && { color: '#FF9500' },
                      ]}
                    >
                      Deduction
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>

              {/* Amount */}
              <View style={styles.formField}>
                <Text style={styles.formLabel}>Amount *</Text>
                <TextInput
                  style={styles.formInput}
                  value={formData.amount > 0 ? formData.amount.toString() : ''}
                  onChangeText={(text) =>
                    setFormData({ ...formData, amount: parseFloat(text) || 0 })
                  }
                  placeholder="Enter amount"
                  placeholderTextColor="#8E8E93"
                  keyboardType="numeric"
                />
              </View>

              {/* Description */}
              <View style={styles.formField}>
                <Text style={styles.formLabel}>Description *</Text>
                <TextInput
                  style={[styles.formInput, styles.textArea]}
                  value={formData.description}
                  onChangeText={(text) => setFormData({ ...formData, description: text })}
                  placeholder="Enter description"
                  placeholderTextColor="#8E8E93"
                  multiline
                  numberOfLines={3}
                />
              </View>

              <TouchableOpacity style={styles.submitButton} onPress={handleAddAdjustment}>
                <Ionicons name="checkmark-circle" size={20} color="#FFFFFF" />
                <Text style={styles.submitButtonText}>Add Adjustment</Text>
              </TouchableOpacity>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Debt Payment Collection Modal */}
      <Modal
        visible={showDebtPaymentModal}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setShowDebtPaymentModal(false)}
        statusBarTranslucent
      >
        <KeyboardAvoidingView
          style={styles.modalOverlay}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Collect Debt</Text>
              <TouchableOpacity onPress={() => setShowDebtPaymentModal(false)}>
                <Ionicons name="close-circle" size={28} color="#8E8E93" />
              </TouchableOpacity>
            </View>

            <ScrollView contentContainerStyle={styles.formContainer}>
              <View style={[styles.paymentInfo, { backgroundColor: '#FFE5E5' }]}>
                <Text style={styles.paymentInfoLabel}>Employee Owes:</Text>
                <Text style={[styles.paymentInfoValue, { color: '#FF3B30' }]}>
                  {formatCurrency(employeeDebt)}
                </Text>
              </View>

              <View style={styles.formField}>
                <Text style={styles.formLabel}>Payment Amount *</Text>
                <Text style={styles.formHint}>
                  Amount employee is paying back to you
                </Text>
                <TextInput
                  style={styles.formInput}
                  value={debtPaymentAmount > 0 ? debtPaymentAmount.toString() : ''}
                  onChangeText={(text) => setDebtPaymentAmount(parseFloat(text) || 0)}
                  placeholder="Enter payment amount"
                  placeholderTextColor="#8E8E93"
                  keyboardType="numeric"
                />
                <View style={styles.quickAmounts}>
                  <TouchableOpacity
                    style={styles.quickAmountButton}
                    onPress={() => setDebtPaymentAmount(Math.round(employeeDebt / 2))}
                  >
                    <Text style={[styles.quickAmountText, { color: '#FF3B30' }]}>Half</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.quickAmountButton}
                    onPress={() => setDebtPaymentAmount(employeeDebt)}
                  >
                    <Text style={[styles.quickAmountText, { color: '#FF3B30' }]}>Full Amount</Text>
                  </TouchableOpacity>
                </View>
              </View>

              <View style={styles.formField}>
                <Text style={styles.formLabel}>Description *</Text>
                <TextInput
                  style={[styles.formInput, styles.textArea]}
                  value={debtPaymentDescription}
                  onChangeText={setDebtPaymentDescription}
                  placeholder="e.g., Partial repayment, Full settlement"
                  placeholderTextColor="#8E8E93"
                  multiline
                  numberOfLines={2}
                />
              </View>

              <TouchableOpacity style={styles.submitButton} onPress={handleRecordDebtPayment}>
                <Ionicons name="checkmark-circle" size={20} color="#FFFFFF" />
                <Text style={styles.submitButtonText}>Record Payment Received</Text>
              </TouchableOpacity>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Record Payment Modal */}
      <Modal
        visible={showPaymentModal}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setShowPaymentModal(false)}
        statusBarTranslucent
      >
        <KeyboardAvoidingView
          style={styles.modalOverlay}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Record Salary Payment</Text>
              <TouchableOpacity onPress={() => setShowPaymentModal(false)}>
                <Ionicons name="close-circle" size={28} color="#8E8E93" />
              </TouchableOpacity>
            </View>

            <ScrollView contentContainerStyle={styles.formContainer}>
              <View style={styles.paymentInfo}>
                <Text style={styles.paymentInfoLabel}>Salary Due:</Text>
                <Text style={styles.paymentInfoValue}>{formatCurrency(salary.total)}</Text>
              </View>

              <View style={styles.paymentInfo}>
                <Text style={styles.paymentInfoLabel}>Already Paid:</Text>
                <Text style={styles.paymentInfoValue}>{formatCurrency(salary.paid)}</Text>
              </View>

              <View style={[styles.paymentInfo, { backgroundColor: salary.remaining > 0 ? '#FFF4E5' : '#E7F5EC' }]}>
                <Text style={[styles.paymentInfoLabel, { color: salary.remaining > 0 ? '#FF9500' : '#34C759' }]}>
                  {salary.remaining > 0 ? 'Remaining Balance:' : 'Fully Paid'}
                </Text>
                <Text style={[styles.paymentInfoValue, { color: salary.remaining > 0 ? '#FF9500' : '#34C759' }]}>
                  {formatCurrency(salary.remaining)}
                </Text>
              </View>

              {salary.paid > salary.total && (
                <View style={[styles.paymentInfo, { backgroundColor: '#E7F5EC' }]}>
                  <Ionicons name="information-circle" size={16} color="#34C759" />
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.paymentInfoLabel, { color: '#34C759' }]}>Overpaid by:</Text>
                    <Text style={[styles.paymentInfoValue, { color: '#34C759', fontSize: 16 }]}>
                      {formatCurrency(salary.paid - salary.total)}
                    </Text>
                    <Text style={[styles.formHint, { marginTop: 4, marginBottom: 0 }]}>
                      Any additional payment will increase employee debt
                    </Text>
                  </View>
                </View>
              )}

              {employeeDebt > 0 && (
                <View style={[styles.paymentInfo, { backgroundColor: '#FFE5E5' }]}>
                  <Ionicons name="warning" size={16} color="#FF3B30" />
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.paymentInfoLabel, { color: '#FF3B30' }]}>Employee has debt:</Text>
                    <Text style={[styles.paymentInfoValue, { color: '#FF3B30', fontSize: 16 }]}>
                      {formatCurrency(employeeDebt)}
                    </Text>
                    <Text style={[styles.formHint, { marginTop: 4, marginBottom: 0 }]}>
                      Manage debt separately in "Manage Employee Debt"
                    </Text>
                  </View>
                </View>
              )}

              {/* Payment Amount */}
              <View style={styles.formField}>
                <Text style={styles.formLabel}>Payment Amount *</Text>
                <TextInput
                  style={styles.formInput}
                  value={paymentAmount > 0 ? paymentAmount.toString() : ''}
                  onChangeText={(text) => setPaymentAmount(parseFloat(text) || 0)}
                  placeholder="Enter payment amount"
                  placeholderTextColor="#8E8E93"
                  keyboardType="numeric"
                />
                <View style={styles.quickAmounts}>
                  <TouchableOpacity
                    style={styles.quickAmountButton}
                    onPress={() => setPaymentAmount(Math.round(salary.remaining / 2))}
                  >
                    <Text style={styles.quickAmountText}>Half</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.quickAmountButton}
                    onPress={() => setPaymentAmount(salary.remaining)}
                  >
                    <Text style={styles.quickAmountText}>Full Remaining</Text>
                  </TouchableOpacity>
                </View>
              </View>

              {/* Payment Description */}
              <View style={styles.formField}>
                <Text style={styles.formLabel}>Description (Optional)</Text>
                <TextInput
                  style={[styles.formInput, styles.textArea]}
                  value={paymentDescription}
                  onChangeText={setPaymentDescription}
                  placeholder="e.g., Partial payment, Full settlement (optional)"
                  placeholderTextColor="#8E8E93"
                  multiline
                  numberOfLines={2}
                />
              </View>

              <TouchableOpacity style={styles.submitButton} onPress={handleRecordPayment}>
                <Ionicons name="checkmark-circle" size={20} color="#FFFFFF" />
                <Text style={styles.submitButtonText}>Record Payment</Text>
              </TouchableOpacity>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Update Salary Modal */}
      <Modal
        visible={showUpdateSalaryModal}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setShowUpdateSalaryModal(false)}
        statusBarTranslucent
      >
        <KeyboardAvoidingView
          style={styles.modalOverlay}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Update Salary</Text>
              <TouchableOpacity onPress={() => setShowUpdateSalaryModal(false)}>
                <Ionicons name="close-circle" size={28} color="#8E8E93" />
              </TouchableOpacity>
            </View>

            <ScrollView contentContainerStyle={styles.formContainer}>
              <View style={[styles.paymentInfo, { backgroundColor: '#E7F5EC' }]}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.paymentInfoLabel}>Current Salary:</Text>
                  <Text style={styles.paymentInfoValue}>{formatCurrency(employee?.salaryPerDay || 0)}/day</Text>
                </View>
              </View>

              <View style={[styles.paymentInfo, { backgroundColor: '#FFF4E5' }]}>
                <Ionicons name="information-circle" size={20} color="#FF9500" />
                <View style={{ flex: 1, marginLeft: 8 }}>
                  <Text style={[styles.formHint, { marginBottom: 0, fontStyle: 'normal', fontSize: 13 }]}>
                    The new salary will be effective from tomorrow. Today's attendance will use the current salary.
                  </Text>
                </View>
              </View>

              {/* New Salary */}
              <View style={styles.formField}>
                <Text style={styles.formLabel}>New Salary Per Day *</Text>
                <TextInput
                  style={styles.formInput}
                  value={newSalaryPerDay > 0 ? newSalaryPerDay.toString() : ''}
                  onChangeText={(text) => setNewSalaryPerDay(parseFloat(text) || 0)}
                  placeholder="Enter new salary per day"
                  placeholderTextColor="#8E8E93"
                  keyboardType="numeric"
                />
              </View>

              {/* Reason */}
              <View style={styles.formField}>
                <Text style={styles.formLabel}>Reason (Optional)</Text>
                <TextInput
                  style={[styles.formInput, styles.textArea]}
                  value={salaryUpdateReason}
                  onChangeText={setSalaryUpdateReason}
                  placeholder="e.g., Annual increment, Promotion, Performance bonus"
                  placeholderTextColor="#8E8E93"
                  multiline
                  numberOfLines={3}
                />
              </View>

              <TouchableOpacity style={styles.submitButton} onPress={handleUpdateSalary}>
                <Ionicons name="checkmark-circle" size={20} color="#FFFFFF" />
                <Text style={styles.submitButtonText}>Update Salary</Text>
              </TouchableOpacity>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>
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
  addButton: {
    padding: 4,
  },
  content: {
    flex: 1,
  },
  salaryCard: {
    backgroundColor: '#FFFFFF',
    marginTop: 8,
    padding: 20,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#1C1C1E',
    marginBottom: 12,
  },
  monthText: {
    fontSize: 14,
    color: '#8E8E93',
    marginBottom: 16,
  },
  calculationRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 8,
  },
  calculationLabel: {
    fontSize: 16,
    color: '#1C1C1E',
  },
  calculationValue: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1C1C1E',
  },
  divider: {
    height: 1,
    backgroundColor: '#E5E5EA',
    marginVertical: 12,
  },
  totalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    backgroundColor: '#E7F5EC',
    padding: 16,
    borderRadius: 12,
    marginTop: 8,
  },
  totalLabel: {
    fontSize: 18,
    fontWeight: '600',
    color: '#1C1C1E',
  },
  totalValue: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#34C759',
  },
  infoCard: {
    backgroundColor: '#FFFFFF',
    marginTop: 8,
    padding: 20,
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#F8F9FA',
  },
  infoLabel: {
    fontSize: 14,
    color: '#8E8E93',
  },
  infoValue: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1C1C1E',
  },
  adjustmentsCard: {
    backgroundColor: '#FFFFFF',
    marginTop: 8,
    marginBottom: 20,
    padding: 20,
  },
  emptyState: {
    alignItems: 'center',
    paddingVertical: 40,
  },
  emptyText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#8E8E93',
    marginTop: 12,
  },
  emptySubtext: {
    fontSize: 14,
    color: '#C7C7CC',
    marginTop: 4,
  },
  adjustmentsList: {
    gap: 12,
  },
  adjustmentItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8F9FA',
    padding: 12,
    borderRadius: 12,
  },
  adjustmentIcon: {
    marginRight: 12,
  },
  adjustmentDetails: {
    flex: 1,
  },
  adjustmentDescription: {
    fontSize: 14,
    fontWeight: '500',
    color: '#1C1C1E',
  },
  adjustmentDate: {
    fontSize: 12,
    color: '#8E8E93',
    marginTop: 2,
  },
  adjustmentAmount: {
    fontSize: 16,
    fontWeight: 'bold',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    maxHeight: '80%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#E5E5EA',
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#1C1C1E',
  },
  formContainer: {
    padding: 20,
    paddingBottom: Platform.OS === 'android' ? 150 : 30,
  },
  formField: {
    marginBottom: 20,
  },
  formLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1C1C1E',
    marginBottom: 8,
  },
  typeButtons: {
    flexDirection: 'row',
    gap: 8,
  },
  typeButton: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: '#E5E5EA',
    alignItems: 'center',
  },
  typeButtonActive: {
    backgroundColor: '#F8F9FA',
  },
  typeButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#8E8E93',
  },
  typeButtonTextActive: {
    fontWeight: 'bold',
  },
  formInput: {
    backgroundColor: '#F8F9FA',
    borderWidth: 1,
    borderColor: '#E5E5EA',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 16,
    color: '#1C1C1E',
  },
  textArea: {
    height: 80,
    textAlignVertical: 'top',
  },
  submitButton: {
    backgroundColor: '#007AFF',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    borderRadius: 8,
    marginTop: 8,
    gap: 8,
  },
  submitButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
  },
  attendanceSummary: {
    backgroundColor: '#F8F9FA',
    padding: 12,
    borderRadius: 8,
    marginBottom: 16,
  },
  attendanceTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1C1C1E',
    marginBottom: 6,
  },
  attendanceRow: {
    flexDirection: 'row',
  },
  attendanceText: {
    fontSize: 13,
    color: '#8E8E93',
  },
  recordPaymentButton: {
    backgroundColor: '#34C759',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    borderRadius: 8,
    marginTop: 16,
    gap: 8,
  },
  recordPaymentText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
  },
  paymentInfo: {
    backgroundColor: '#E7F5EC',
    padding: 16,
    borderRadius: 12,
    marginBottom: 20,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  paymentInfoLabel: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1C1C1E',
  },
  paymentInfoValue: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#34C759',
  },
  quickAmounts: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 8,
  },
  quickAmountButton: {
    flex: 1,
    paddingVertical: 8,
    paddingHorizontal: 12,
    backgroundColor: '#E7F5EC',
    borderRadius: 6,
    alignItems: 'center',
  },
  quickAmountText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#34C759',
  },
  formHint: {
    fontSize: 12,
    color: '#8E8E93',
    marginBottom: 8,
    fontStyle: 'italic',
  },
  netPaymentSummary: {
    backgroundColor: '#F8F9FA',
    padding: 16,
    borderRadius: 12,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#E5E5EA',
  },
  netPaymentRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 4,
  },
  netPaymentLabel: {
    fontSize: 14,
    color: '#1C1C1E',
  },
  netPaymentValue: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1C1C1E',
  },
  netPaymentTotal: {
    borderTopWidth: 1,
    borderTopColor: '#E5E5EA',
    marginTop: 8,
    paddingTop: 12,
  },
  netPaymentTotalLabel: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1C1C1E',
  },
  netPaymentTotalValue: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#34C759',
  },
  debtCard: {
    backgroundColor: '#FFF5F5',
    marginTop: 8,
    padding: 20,
    borderWidth: 2,
    borderColor: '#FF3B30',
    borderRadius: 12,
  },
  debtHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 16,
  },
  debtNote: {
    fontSize: 13,
    color: '#8E8E93',
    marginTop: 4,
  },
  debtAmountContainer: {
    backgroundColor: '#FFE5E5',
    padding: 16,
    borderRadius: 12,
    marginBottom: 16,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  debtLabel: {
    fontSize: 18,
    fontWeight: '600',
    color: '#1C1C1E',
  },
  debtAmount: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#FF3B30',
  },
  collectPaymentButton: {
    backgroundColor: '#FF3B30',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    borderRadius: 8,
    gap: 8,
  },
  collectPaymentText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
  },
  debtPaymentsTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1C1C1E',
    marginTop: 12,
    marginBottom: 12,
  },
  debtPaymentsList: {
    gap: 8,
  },
  debtPaymentItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    padding: 12,
    borderRadius: 8,
  },
  debtPaymentDetails: {
    flex: 1,
  },
  debtPaymentDescription: {
    fontSize: 14,
    fontWeight: '500',
    color: '#1C1C1E',
    marginBottom: 2,
  },
  debtPaymentDate: {
    fontSize: 12,
    color: '#8E8E93',
  },
  debtPaymentAmount: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#34C759',
    marginLeft: 12,
  },
  listContent: {
    flexGrow: 1,
    paddingBottom: Platform.OS === 'android' ? 80 : 20,
  },
  list: {
    flex: 1,
  },
  adjustmentsHeader: {
    backgroundColor: '#FFFFFF',
    padding: 20,
    paddingBottom: 12,
  },
  footerLoader: {
    padding: 20,
    alignItems: 'center',
  },
  updateSalaryButton: {
    backgroundColor: '#E7F5EC',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    borderRadius: 8,
    marginTop: 16,
    gap: 8,
    borderWidth: 1,
    borderColor: '#007AFF',
  },
  updateSalaryText: {
    color: '#007AFF',
    fontSize: 15,
    fontWeight: '600',
  },
  salaryHistoryTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1C1C1E',
    marginTop: 12,
    marginBottom: 12,
  },
  salaryHistoryList: {
    gap: 8,
  },
  salaryHistoryItem: {
    backgroundColor: '#F8F9FA',
    padding: 12,
    borderRadius: 8,
    borderLeftWidth: 3,
    borderLeftColor: '#007AFF',
  },
  salaryHistoryDetails: {
    flex: 1,
  },
  salaryHistoryAmount: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#1C1C1E',
    marginBottom: 4,
  },
  salaryHistoryDate: {
    fontSize: 13,
    color: '#8E8E93',
    marginBottom: 2,
  },
  salaryHistoryReason: {
    fontSize: 12,
    color: '#007AFF',
    fontStyle: 'italic',
  },
});
