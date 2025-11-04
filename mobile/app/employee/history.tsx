import { Ionicons } from '@expo/vector-icons';
import DateTimePicker from '@react-native-community/datetimepicker';
import { useNavigation } from '@react-navigation/native';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useLayoutEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Modal,
  Platform,
  RefreshControl,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { usePagination } from '../../hooks/use-pagination';
import { FirestoreService } from '../../services/firestore';
import { createEmployeeTransactionsQuery, createMonthlySalariesQuery } from '../../services/paginationQueries';
import { Employee, EmployeeTransaction, MonthlySalary } from '../../types';

SalaryHistoryScreen.options = { headerShown: false };

export default function SalaryHistoryScreen() {
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();
  const { employeeId } = useLocalSearchParams<{ employeeId: string }>();
  const [employee, setEmployee] = useState<Employee | null>(null);
  const [employeeLoading, setEmployeeLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [selectedSalary, setSelectedSalary] = useState<MonthlySalary | null>(null);
  const [paymentAmount, setPaymentAmount] = useState(0);
  const [showTransactions, setShowTransactions] = useState(true); // Toggle between views
  const [selectedDateFilter, setSelectedDateFilter] = useState<'today' | 'week' | 'month' | 'year' | 'custom' | 'all'>('all');
  const [showCustomDateModal, setShowCustomDateModal] = useState(false);
  const [customStartDate, setCustomStartDate] = useState<Date>(new Date());
  const [customEndDate, setCustomEndDate] = useState<Date>(new Date());
  const [tempStartDate, setTempStartDate] = useState<Date>(new Date());
  const [tempEndDate, setTempEndDate] = useState<Date>(new Date());
  const [showStartPicker, setShowStartPicker] = useState(false);
  const [showEndPicker, setShowEndPicker] = useState(false);

  useLayoutEffect(() => {
    navigation.setOptions({
      headerShown: false,
    });
  }, [navigation]);

  // Get date range based on filter
  const getDateRange = () => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    
    switch (selectedDateFilter) {
      case 'today':
        return { start: today, end: new Date() };
      case 'week':
        const weekAgo = new Date(today);
        weekAgo.setDate(weekAgo.getDate() - 7);
        return { start: weekAgo, end: new Date() };
      case 'month':
        const monthAgo = new Date(today);
        monthAgo.setMonth(monthAgo.getMonth() - 1);
        return { start: monthAgo, end: new Date() };
      case 'year':
        const yearAgo = new Date(today);
        yearAgo.setFullYear(yearAgo.getFullYear() - 1);
        return { start: yearAgo, end: new Date() };
      case 'custom':
        const startOfDay = new Date(customStartDate);
        startOfDay.setHours(0, 0, 0, 0);
        const endOfDay = new Date(customEndDate);
        endOfDay.setHours(23, 59, 59, 999);
        return { start: startOfDay, end: endOfDay };
      default:
        return { start: undefined, end: undefined };
    }
  };

  const dateRange = getDateRange();
  const currentYear = new Date().getFullYear();
  const yearRange = selectedDateFilter === 'all' 
    ? { startYear: undefined, endYear: undefined }
    : { startYear: dateRange.start?.getFullYear(), endYear: currentYear };

  // Pagination for salary history
  const {
    data: salaryHistory,
    loading: salariesLoading,
    hasMore: hasMoreSalaries,
    loadMore: loadMoreSalaries,
    refresh: refreshSalaries,
    resetPagination: resetSalaries,
  } = usePagination<MonthlySalary>(
    (lastDoc) => createMonthlySalariesQuery(employeeId, 20, lastDoc, yearRange.startYear, yearRange.endYear),
    (doc) => ({
      id: doc.id,
      ...doc.data(),
      createdAt: doc.data().createdAt?.toDate() || new Date(),
      payments: doc.data().payments?.map((p: any) => ({
        ...p,
        date: p.date?.toDate() || new Date(),
      })) || [],
    }) as MonthlySalary,
    { pageSize: 20 }
  );

  // Pagination for transactions
  const {
    data: transactions,
    loading: transactionsLoading,
    hasMore: hasMoreTransactions,
    loadMore: loadMoreTransactions,
    refresh: refreshTransactions,
    resetPagination: resetTransactions,
  } = usePagination<EmployeeTransaction>(
    (lastDoc) => createEmployeeTransactionsQuery(employeeId, 20, lastDoc, dateRange.start, dateRange.end),
    (doc) => ({
      id: doc.id,
      ...doc.data(),
      date: doc.data().date?.toDate() || new Date(),
    }) as EmployeeTransaction,
    { pageSize: 20 }
  );

  // Reset pagination when date filter changes
  useEffect(() => {
    resetSalaries();
    resetTransactions();
  }, [selectedDateFilter]);

  useEffect(() => {
    loadEmployee();
  }, []);

  const loadEmployee = async () => {
    try {
      setEmployeeLoading(true);
      const employeeData = await FirestoreService.getEmployee(employeeId);
      setEmployee(employeeData);
    } catch (error) {
      // ...removed console.error...
      Alert.alert('Error', 'Failed to load employee data');
    } finally {
      setEmployeeLoading(false);
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await Promise.all([loadEmployee(), refreshSalaries(), refreshTransactions()]);
    setRefreshing(false);
  };

  const recordPayment = async () => {
    if (!selectedSalary) return;

    if (paymentAmount <= 0) {
      Alert.alert('Error', 'Please enter a valid payment amount');
      return;
    }

    // Note: We allow overpayments - any excess becomes employee debt
    // This is handled automatically by the recordSalaryPayment function

    try {
      const monthName = new Date(selectedSalary.year, selectedSalary.month - 1).toLocaleDateString('en-US', { month: 'long' });
      const description = `Payment for ${monthName} ${selectedSalary.year}`;
      
      await FirestoreService.recordSalaryPayment(
        selectedSalary.id,
        paymentAmount,
        description
      );
      
      Alert.alert('Success', 'Payment recorded successfully');
      setShowPaymentModal(false);
      setPaymentAmount(0);
      setSelectedSalary(null);
      await Promise.all([loadEmployee(), refreshSalaries(), refreshTransactions()]);
    } catch (error) {
      // ...removed console.error...
      Alert.alert('Error', 'Failed to record payment');
    }
  };

  const exportToCSV = async () => {
    try {
      if (!employee) return;

      let csv = 'Month,Year,Days Present,Days Half Day,Days Absent,Base Salary,Advances,Bonuses,Deductions,Total Salary,Paid Amount,Status\n';

      salaryHistory.forEach((record) => {
        const monthName = new Date(record.year, record.month - 1).toLocaleDateString('en-US', { month: 'long' });
        csv += `${monthName},${record.year},${record.daysPresent},${record.daysHalfDay},${record.daysAbsent},${record.baseSalary},${record.advances},${record.bonuses},${record.deductions},${record.totalSalary},${record.paidAmount},${record.status}\n`;
      });

      await Share.share({
        message: csv,
        title: `${employee.name} - Salary History`,
      });
    } catch (error) {
  // ...removed console.error...
      Alert.alert('Error', 'Failed to export CSV');
    }
  };

  const formatCurrency = (amount: number) => {
    return `₹${amount.toLocaleString('en-IN')}`;
  };

  const getStatusColor = (status: 'pending' | 'partial' | 'paid') => {
    switch (status) {
      case 'paid':
        return '#34C759';
      case 'partial':
        return '#FF9500';
      case 'pending':
        return '#FF3B30';
    }
  };

  const getStatusLabel = (status: 'pending' | 'partial' | 'paid') => {
    switch (status) {
      case 'paid':
        return '✓ Paid';
      case 'partial':
        return '⏺ Partial';
      case 'pending':
        return '⏳ Pending';
    }
  };

  const getTransactionIcon = (type: string) => {
    switch (type) {
      case 'advance':
        return 'arrow-up-circle';
      case 'bonus':
        return 'gift';
      case 'deduction':
        return 'remove-circle';
      case 'salary_payment':
        return 'cash';
      case 'debt_payment':
        return 'arrow-down-circle';
      default:
        return 'ellipse';
    }
  };

  const getTransactionColor = (type: string) => {
    switch (type) {
      case 'advance':
        return '#FF3B30'; // Red - employee owes
      case 'bonus':
        return '#34C759'; // Green - employee earns
      case 'deduction':
        return '#FF9500'; // Orange - deduction
      case 'salary_payment':
        return '#007AFF'; // Blue - payment made
      case 'debt_payment':
        return '#34C759'; // Green - debt paid
      default:
        return '#8E8E93';
    }
  };

  const getTransactionLabel = (type: string) => {
    switch (type) {
      case 'advance':
        return 'Advance Given';
      case 'bonus':
        return 'Bonus';
      case 'deduction':
        return 'Deduction';
      case 'salary_payment':
        return 'Salary Payment';
      case 'debt_payment':
        return 'Debt Repayment';
      default:
        return type;
    }
  };

  const renderTransaction = (transaction: EmployeeTransaction) => {
    const isDebtIncrease = transaction.debtImpact > 0;
    const isDebtDecrease = transaction.debtImpact < 0;
    
    return (
      <View key={transaction.id} style={styles.transactionCard}>
        <View style={styles.transactionHeader}>
          <View style={styles.transactionLeft}>
            <Ionicons 
              name={getTransactionIcon(transaction.type)} 
              size={24} 
              color={getTransactionColor(transaction.type)} 
            />
            <View style={styles.transactionInfo}>
              <Text style={styles.transactionType}>{getTransactionLabel(transaction.type)}</Text>
              <Text style={styles.transactionDate}>
                {transaction.date.toLocaleDateString('en-US', {
                  month: 'short',
                  day: 'numeric',
                  year: 'numeric',
                  hour: '2-digit',
                  minute: '2-digit'
                })}
              </Text>
            </View>
          </View>
          <View style={styles.transactionRight}>
            <Text style={[styles.transactionAmount, { color: getTransactionColor(transaction.type) }]}>
              {formatCurrency(transaction.amount)}
            </Text>
            {transaction.debtImpact !== 0 && (
              <Text style={[styles.transactionDebtImpact, { color: isDebtIncrease ? '#FF3B30' : '#34C759' }]}>
                {isDebtIncrease ? '+' : ''}{formatCurrency(Math.abs(transaction.debtImpact))} debt
              </Text>
            )}
          </View>
        </View>
        {transaction.description && (
          <Text style={styles.transactionDescription}>{transaction.description}</Text>
        )}
      </View>
    );
  };

  const renderSalaryCard = (record: MonthlySalary) => {
    const monthName = new Date(record.year, record.month - 1).toLocaleDateString('en-US', { month: 'long' });
    const remaining = record.totalSalary - record.paidAmount;

    return (
      <View key={record.id} style={styles.salaryCard}>
        <View style={styles.cardHeader}>
          <View>
            <Text style={styles.monthText}>
              {monthName} {record.year}
            </Text>
            <Text style={styles.daysText}>
              {record.daysPresent} days + {record.daysHalfDay} half days
            </Text>
          </View>
          <View
            style={[
              styles.statusBadge,
              { backgroundColor: getStatusColor(record.status) + '20' },
            ]}
          >
            <Text style={[styles.statusText, { color: getStatusColor(record.status) }]}>
              {getStatusLabel(record.status)}
            </Text>
          </View>
        </View>

        <View style={styles.cardDivider} />

        <View style={styles.salaryBreakdown}>
          <View style={styles.breakdownRow}>
            <Text style={styles.breakdownLabel}>Base Salary:</Text>
            <Text style={styles.breakdownValue}>{formatCurrency(record.baseSalary)}</Text>
          </View>
          {record.bonuses > 0 && (
            <View style={styles.breakdownRow}>
              <Text style={[styles.breakdownLabel, { color: '#34C759' }]}>+ Bonuses:</Text>
              <Text style={[styles.breakdownValue, { color: '#34C759' }]}>
                {formatCurrency(record.bonuses)}
              </Text>
            </View>
          )}
          {record.advances > 0 && (
            <View style={styles.breakdownRow}>
              <Text style={[styles.breakdownLabel, { color: '#FF3B30' }]}>- Advances:</Text>
              <Text style={[styles.breakdownValue, { color: '#FF3B30' }]}>
                {formatCurrency(record.advances)}
              </Text>
            </View>
          )}
          {record.deductions > 0 && (
            <View style={styles.breakdownRow}>
              <Text style={[styles.breakdownLabel, { color: '#FF9500' }]}>- Deductions:</Text>
              <Text style={[styles.breakdownValue, { color: '#FF9500' }]}>
                {formatCurrency(record.deductions)}
              </Text>
            </View>
          )}
        </View>

        <View style={styles.cardDivider} />

        <View style={styles.totalSection}>
          <View style={styles.totalRow}>
            <Text style={styles.totalLabel}>Total Earned:</Text>
            <Text style={styles.totalValue}>{formatCurrency(record.totalSalary)}</Text>
          </View>
          <View style={styles.totalRow}>
            <Text style={styles.paidLabel}>Paid:</Text>
            <Text style={styles.paidValue}>{formatCurrency(record.paidAmount)}</Text>
          </View>
          {remaining > 0 && (
            <View style={styles.totalRow}>
              <Text style={styles.remainingLabel}>Remaining:</Text>
              <Text style={styles.remainingValue}>{formatCurrency(remaining)}</Text>
            </View>
          )}
        </View>

        {/* Payment History */}
        {record.payments && record.payments.length > 0 && (
          <>
            <View style={styles.cardDivider} />
            <View style={styles.paymentHistorySection}>
              <Text style={styles.paymentHistoryTitle}>Payment History</Text>
              {record.payments.map((payment, index) => (
                <View key={index} style={styles.paymentHistoryItem}>
                  <View style={styles.paymentHistoryLeft}>
                    <Ionicons name="checkmark-circle" size={16} color="#34C759" />
                    <View style={styles.paymentHistoryDetails}>
                      <Text style={styles.paymentHistoryDescription}>{payment.description}</Text>
                      <Text style={styles.paymentHistoryDate}>
                        {payment.date.toLocaleDateString('en-US', { 
                          month: 'short', 
                          day: 'numeric', 
                          year: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit'
                        })}
                      </Text>
                      {payment.advancesDeducted !== undefined && payment.advancesDeducted > 0 && (
                        <Text style={styles.paymentAdvanceNote}>
                          {'Advance deducted: ' + formatCurrency(payment.advancesDeducted)}
                        </Text>
                      )}
                    </View>
                  </View>
                  <View style={styles.paymentHistoryRight}>
                    <Text style={styles.paymentHistoryAmount}>{formatCurrency(payment.amount)}</Text>
                    {payment.advancesDeducted !== undefined && payment.advancesDeducted > 0 && (
                      <Text style={styles.paymentNetAmount}>
                        {'Net: ' + formatCurrency(payment.amount - payment.advancesDeducted)}
                      </Text>
                    )}
                  </View>
                </View>
              ))}
            </View>
          </>
        )}

        {record.status !== 'paid' && (
          <TouchableOpacity
            style={styles.payButton}
            onPress={() => {
              setSelectedSalary(record);
              setPaymentAmount(remaining);
              setShowPaymentModal(true);
            }}
          >
            <Ionicons name="cash" size={16} color="#FFFFFF" />
            <Text style={styles.payButtonText}>Record Payment</Text>
          </TouchableOpacity>
        )}
      </View>
    );
  };

  if (employeeLoading && !employee) {
    return (
      <SafeAreaView style={styles.container}>
        <ActivityIndicator size="large" color="#007AFF" style={styles.loader} />
      </SafeAreaView>
    );
  }

  if (!employeeLoading && !employee) {
    return (
      <SafeAreaView style={styles.container}>
        <Text style={styles.errorText}>Employee not found</Text>
      </SafeAreaView>
    );
  }

  const totalEarned = salaryHistory.reduce((sum, record) => sum + record.totalSalary, 0);
  const totalPaid = salaryHistory.reduce((sum, record) => sum + record.paidAmount, 0);
  const totalPending = totalEarned - totalPaid;

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      {/* Header */}
      <View style={[styles.headerWrapper, { marginTop: -insets.top, paddingTop: insets.top }]}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
            <Ionicons name="chevron-back" size={24} color="#007AFF" />
          </TouchableOpacity>
          <View style={styles.headerInfo}>
            <Text style={styles.headerTitle}>{employee?.name}</Text>
            <Text style={styles.headerSubtitle}>
              {showTransactions ? 'All Transactions' : 'Salary History'}
            </Text>
          </View>
          <TouchableOpacity onPress={exportToCSV} style={styles.exportButton}>
            <Ionicons name="share-outline" size={24} color="#007AFF" />
          </TouchableOpacity>
        </View>
      </View>

      {/* View Toggle */}
      <View style={styles.toggleContainer}>
        <TouchableOpacity
          style={[styles.toggleButton, showTransactions && styles.toggleButtonActive]}
          onPress={() => setShowTransactions(true)}
        >
          <Text style={[styles.toggleText, showTransactions && styles.toggleTextActive]}>
            All Transactions
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.toggleButton, !showTransactions && styles.toggleButtonActive]}
          onPress={() => setShowTransactions(false)}
        >
          <Text style={[styles.toggleText, !showTransactions && styles.toggleTextActive]}>
            Monthly Summary
          </Text>
        </TouchableOpacity>
      </View>

      {/* Date Filter */}
      <View style={styles.filterContainer}>
        <TouchableOpacity
          style={[styles.filterButton, selectedDateFilter === 'all' && styles.filterButtonActive]}
          onPress={() => setSelectedDateFilter('all')}
        >
          <Text style={[styles.filterButtonText, selectedDateFilter === 'all' && styles.filterButtonTextActive]}>
            All Time
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.filterButton, selectedDateFilter === 'today' && styles.filterButtonActive]}
          onPress={() => setSelectedDateFilter('today')}
        >
          <Text style={[styles.filterButtonText, selectedDateFilter === 'today' && styles.filterButtonTextActive]}>
            Today
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.filterButton, selectedDateFilter === 'week' && styles.filterButtonActive]}
          onPress={() => setSelectedDateFilter('week')}
        >
          <Text style={[styles.filterButtonText, selectedDateFilter === 'week' && styles.filterButtonTextActive]}>
            Week
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.filterButton, selectedDateFilter === 'month' && styles.filterButtonActive]}
          onPress={() => setSelectedDateFilter('month')}
        >
          <Text style={[styles.filterButtonText, selectedDateFilter === 'month' && styles.filterButtonTextActive]}>
            Month
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.filterButton, selectedDateFilter === 'year' && styles.filterButtonActive]}
          onPress={() => setSelectedDateFilter('year')}
        >
          <Text style={[styles.filterButtonText, selectedDateFilter === 'year' && styles.filterButtonTextActive]}>
            Year
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.filterButton, selectedDateFilter === 'custom' && styles.filterButtonActive]}
          onPress={() => {
            setTempStartDate(customStartDate);
            setTempEndDate(customEndDate);
            setShowCustomDateModal(true);
          }}
        >
          <Ionicons 
            name="calendar-outline" 
            size={14} 
            color={selectedDateFilter === 'custom' ? '#FFFFFF' : '#007AFF'} 
            style={{ marginRight: 4 }}
          />
          <Text style={[styles.filterButtonText, selectedDateFilter === 'custom' && styles.filterButtonTextActive]}>
            Custom
          </Text>
        </TouchableOpacity>
      </View>

      {selectedDateFilter === 'custom' && (
        <View style={styles.customDateDisplay}>
          <Text style={styles.customDateText}>
            {customStartDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
            {' - '}
            {customEndDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
          </Text>
        </View>
      )}

      {/* Summary */}
      <View style={styles.summaryCard}>
        <Text style={styles.sectionTitle}>Overall Summary</Text>
        <View style={styles.summaryGrid}>
          <View style={styles.summaryItem}>
            <Text style={styles.summaryLabel}>Total Earned</Text>
            <Text style={styles.summaryValue}>{formatCurrency(totalEarned)}</Text>
          </View>
          <View style={styles.summaryItem}>
            <Text style={styles.summaryLabel}>Total Paid</Text>
            <Text style={[styles.summaryValue, { color: '#34C759' }]}>
              {formatCurrency(totalPaid)}
            </Text>
          </View>
          <View style={styles.summaryItem}>
            <Text style={styles.summaryLabel}>Pending</Text>
            <Text style={[styles.summaryValue, { color: '#FF3B30' }]}>
              {formatCurrency(totalPending)}
            </Text>
          </View>
        </View>
      </View>

      {/* Transactions or Monthly Records */}
      {showTransactions ? (
        <FlatList
          data={transactions}
          renderItem={({ item }) => renderTransaction(item)}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          ListHeaderComponent={
            <Text style={styles.sectionTitle}>All Transactions</Text>
          }
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
          }
          onEndReached={() => {
            if (!transactionsLoading && hasMoreTransactions) {
              loadMoreTransactions();
            }
          }}
          onEndReachedThreshold={0.5}
          ListFooterComponent={() => 
            transactionsLoading && transactions.length > 0 ? (
              <View style={styles.loadingFooter}>
                <ActivityIndicator size="small" color="#007aff" />
                <Text style={styles.loadingText}>Loading more...</Text>
              </View>
            ) : null
          }
          ListEmptyComponent={
            !transactionsLoading ? (
              <View style={styles.emptyState}>
                <Ionicons name="list" size={64} color="#C7C7CC" />
                <Text style={styles.emptyText}>No transactions yet</Text>
                <Text style={styles.emptySubtext}>All money movements will appear here</Text>
              </View>
            ) : null
          }
        />
      ) : (
        <FlatList
          data={salaryHistory}
          renderItem={({ item }) => renderSalaryCard(item)}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          ListHeaderComponent={
            <Text style={styles.sectionTitle}>Monthly Records</Text>
          }
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
          }
          onEndReached={() => {
            if (!salariesLoading && hasMoreSalaries) {
              loadMoreSalaries();
            }
          }}
          onEndReachedThreshold={0.5}
          ListFooterComponent={() => 
            salariesLoading && salaryHistory.length > 0 ? (
              <View style={styles.loadingFooter}>
                <ActivityIndicator size="small" color="#007aff" />
                <Text style={styles.loadingText}>Loading more...</Text>
              </View>
            ) : null
          }
          ListEmptyComponent={
            !salariesLoading ? (
              <View style={styles.emptyState}>
                <Ionicons name="document-text" size={64} color="#C7C7CC" />
                <Text style={styles.emptyText}>No salary records yet</Text>
                <Text style={styles.emptySubtext}>Records will appear here each month</Text>
              </View>
            ) : null
          }
        />
      )}

      {/* Payment Modal */}
      <Modal
        visible={showPaymentModal}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setShowPaymentModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Record Payment</Text>
              <TouchableOpacity onPress={() => setShowPaymentModal(false)}>
                <Ionicons name="close-circle" size={28} color="#8E8E93" />
              </TouchableOpacity>
            </View>

            {selectedSalary && (
              <View style={styles.paymentForm}>
                <View style={styles.paymentInfo}>
                  <Text style={styles.paymentInfoLabel}>Total Salary:</Text>
                  <Text style={styles.paymentInfoValue}>
                    {formatCurrency(selectedSalary.totalSalary)}
                  </Text>
                </View>
                <View style={styles.paymentInfo}>
                  <Text style={styles.paymentInfoLabel}>Already Paid:</Text>
                  <Text style={styles.paymentInfoValue}>
                    {formatCurrency(selectedSalary.paidAmount)}
                  </Text>
                </View>
                <View style={styles.paymentInfo}>
                  <Text style={styles.paymentInfoLabel}>Remaining:</Text>
                  <Text style={[styles.paymentInfoValue, { color: '#FF3B30' }]}>
                    {formatCurrency(selectedSalary.totalSalary - selectedSalary.paidAmount)}
                  </Text>
                </View>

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
                </View>

                <View style={styles.quickAmounts}>
                  <TouchableOpacity
                    style={styles.quickAmountButton}
                    onPress={() =>
                      setPaymentAmount(selectedSalary.totalSalary - selectedSalary.paidAmount)
                    }
                  >
                    <Text style={styles.quickAmountText}>Full Amount</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.quickAmountButton}
                    onPress={() =>
                      setPaymentAmount((selectedSalary.totalSalary - selectedSalary.paidAmount) / 2)
                    }
                  >
                    <Text style={styles.quickAmountText}>Half</Text>
                  </TouchableOpacity>
                </View>

                <TouchableOpacity style={styles.submitButton} onPress={recordPayment}>
                  <Ionicons name="checkmark-circle" size={20} color="#FFFFFF" />
                  <Text style={styles.submitButtonText}>Record Payment</Text>
                </TouchableOpacity>
              </View>
            )}
          </View>
        </View>
      </Modal>

      {/* Custom Date Range Modal */}
      <Modal
        visible={showCustomDateModal}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setShowCustomDateModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <TouchableOpacity onPress={() => setShowCustomDateModal(false)}>
                <Text style={styles.cancelButton}>Cancel</Text>
              </TouchableOpacity>
              <Text style={styles.modalTitle}>Custom Date Range</Text>
              <TouchableOpacity
                onPress={() => {
                  setCustomStartDate(tempStartDate);
                  setCustomEndDate(tempEndDate);
                  setSelectedDateFilter('custom');
                  setShowCustomDateModal(false);
                }}
              >
                <Text style={styles.saveButton}>Apply</Text>
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.datePickerContent}>
              {/* Start Date */}
              <View style={styles.dateSection}>
                <Text style={styles.dateLabel}>Start Date</Text>
                <TouchableOpacity
                  style={styles.dateButton}
                  onPress={() => setShowStartPicker(true)}
                >
                  <Ionicons name="calendar-outline" size={20} color="#007AFF" />
                  <Text style={styles.dateButtonText}>
                    {tempStartDate.toLocaleDateString('en-US', {
                      weekday: 'short',
                      month: 'short',
                      day: 'numeric',
                      year: 'numeric',
                    })}
                  </Text>
                </TouchableOpacity>
                {showStartPicker && (
                  <DateTimePicker
                    value={tempStartDate}
                    mode="date"
                    display={Platform.OS === 'ios' ? 'spinner' : 'default'}
                    onChange={(event, selectedDate) => {
                      if (Platform.OS === 'android') {
                        setShowStartPicker(false);
                      }
                      if (selectedDate) {
                        setTempStartDate(selectedDate);
                      }
                    }}
                    maximumDate={tempEndDate}
                  />
                )}
                {Platform.OS === 'ios' && showStartPicker && (
                  <TouchableOpacity
                    style={styles.doneButton}
                    onPress={() => setShowStartPicker(false)}
                  >
                    <Text style={styles.doneButtonText}>Done</Text>
                  </TouchableOpacity>
                )}
              </View>

              {/* End Date */}
              <View style={styles.dateSection}>
                <Text style={styles.dateLabel}>End Date</Text>
                <TouchableOpacity
                  style={styles.dateButton}
                  onPress={() => setShowEndPicker(true)}
                >
                  <Ionicons name="calendar-outline" size={20} color="#007AFF" />
                  <Text style={styles.dateButtonText}>
                    {tempEndDate.toLocaleDateString('en-US', {
                      weekday: 'short',
                      month: 'short',
                      day: 'numeric',
                      year: 'numeric',
                    })}
                  </Text>
                </TouchableOpacity>
                {showEndPicker && (
                  <DateTimePicker
                    value={tempEndDate}
                    mode="date"
                    display={Platform.OS === 'ios' ? 'spinner' : 'default'}
                    onChange={(event, selectedDate) => {
                      if (Platform.OS === 'android') {
                        setShowEndPicker(false);
                      }
                      if (selectedDate) {
                        setTempEndDate(selectedDate);
                      }
                    }}
                    minimumDate={tempStartDate}
                    maximumDate={new Date()}
                  />
                )}
                {Platform.OS === 'ios' && showEndPicker && (
                  <TouchableOpacity
                    style={styles.doneButton}
                    onPress={() => setShowEndPicker(false)}
                  >
                    <Text style={styles.doneButtonText}>Done</Text>
                  </TouchableOpacity>
                )}
              </View>

              {/* Quick Presets */}
              <View style={styles.presetsSection}>
                <Text style={styles.presetsTitle}>Quick Presets</Text>
                <View style={styles.presetsGrid}>
                  <TouchableOpacity
                    style={styles.presetButton}
                    onPress={() => {
                      const today = new Date();
                      today.setHours(0, 0, 0, 0);
                      const weekAgo = new Date(today);
                      weekAgo.setDate(weekAgo.getDate() - 7);
                      setTempStartDate(weekAgo);
                      setTempEndDate(new Date());
                    }}
                  >
                    <Text style={styles.presetButtonText}>Last 7 Days</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.presetButton}
                    onPress={() => {
                      const today = new Date();
                      today.setHours(0, 0, 0, 0);
                      const monthAgo = new Date(today);
                      monthAgo.setDate(monthAgo.getDate() - 30);
                      setTempStartDate(monthAgo);
                      setTempEndDate(new Date());
                    }}
                  >
                    <Text style={styles.presetButtonText}>Last 30 Days</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.presetButton}
                    onPress={() => {
                      const today = new Date();
                      const firstDay = new Date(today.getFullYear(), today.getMonth(), 1);
                      setTempStartDate(firstDay);
                      setTempEndDate(new Date());
                    }}
                  >
                    <Text style={styles.presetButtonText}>This Month</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.presetButton}
                    onPress={() => {
                      const today = new Date();
                      const lastMonth = new Date(today.getFullYear(), today.getMonth() - 1, 1);
                      const lastDay = new Date(today.getFullYear(), today.getMonth(), 0);
                      setTempStartDate(lastMonth);
                      setTempEndDate(lastDay);
                    }}
                  >
                    <Text style={styles.presetButtonText}>Last Month</Text>
                  </TouchableOpacity>
                </View>
              </View>
            </ScrollView>
          </View>
        </View>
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
  exportButton: {
    padding: 4,
  },
  content: {
    flex: 1,
  },
  listContent: {
    padding: 16,
  },
  summaryCard: {
    backgroundColor: '#FFFFFF',
    marginTop: 8,
    padding: 20,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#1C1C1E',
    marginBottom: 16,
  },
  summaryGrid: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  summaryItem: {
    flex: 1,
    alignItems: 'center',
  },
  summaryLabel: {
    fontSize: 12,
    color: '#8E8E93',
    marginBottom: 8,
  },
  summaryValue: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#1C1C1E',
  },
  historySection: {
    marginTop: 8,
    padding: 16,
  },
  loadingFooter: {
    paddingVertical: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadingText: {
    marginTop: 8,
    fontSize: 14,
    color: '#8E8E93',
  },
  emptyState: {
    alignItems: 'center',
    paddingVertical: 60,
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
  },
  emptyText: {
    fontSize: 18,
    fontWeight: '600',
    color: '#8E8E93',
    marginTop: 16,
  },
  emptySubtext: {
    fontSize: 14,
    color: '#C7C7CC',
    marginTop: 4,
  },
  salaryCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  monthText: {
    fontSize: 18,
    fontWeight: '600',
    color: '#1C1C1E',
  },
  daysText: {
    fontSize: 12,
    color: '#8E8E93',
    marginTop: 4,
  },
  statusBadge: {
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 12,
  },
  statusText: {
    fontSize: 12,
    fontWeight: '600',
  },
  cardDivider: {
    height: 1,
    backgroundColor: '#E5E5EA',
    marginVertical: 12,
  },
  salaryBreakdown: {
    gap: 8,
  },
  breakdownRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  breakdownLabel: {
    fontSize: 14,
    color: '#1C1C1E',
  },
  breakdownValue: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1C1C1E',
  },
  totalSection: {
    gap: 8,
  },
  totalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  totalLabel: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1C1C1E',
  },
  totalValue: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#1C1C1E',
  },
  paidLabel: {
    fontSize: 14,
    color: '#8E8E93',
  },
  paidValue: {
    fontSize: 14,
    fontWeight: '600',
    color: '#34C759',
  },
  remainingLabel: {
    fontSize: 14,
    color: '#8E8E93',
  },
  remainingValue: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#FF3B30',
  },
  payButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#007AFF',
    paddingVertical: 12,
    borderRadius: 8,
    marginTop: 12,
    gap: 8,
  },
  payButtonText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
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
    maxHeight: '70%',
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
  paymentForm: {
    padding: 20,
  },
  paymentInfo: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 8,
  },
  paymentInfoLabel: {
    fontSize: 14,
    color: '#8E8E93',
  },
  paymentInfoValue: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1C1C1E',
  },
  formField: {
    marginTop: 16,
    marginBottom: 12,
  },
  formLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1C1C1E',
    marginBottom: 8,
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
  quickAmounts: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 16,
  },
  quickAmountButton: {
    flex: 1,
    paddingVertical: 8,
    backgroundColor: '#F8F9FA',
    borderRadius: 8,
    alignItems: 'center',
  },
  quickAmountText: {
    fontSize: 14,
    fontWeight: '500',
    color: '#007AFF',
  },
  submitButton: {
    backgroundColor: '#007AFF',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    borderRadius: 8,
    gap: 8,
  },
  submitButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
  },
  paymentHistorySection: {
    marginTop: 4,
  },
  paymentHistoryTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1C1C1E',
    marginBottom: 12,
  },
  paymentHistoryItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#F8F9FA',
    padding: 12,
    borderRadius: 8,
    marginBottom: 8,
  },
  paymentHistoryLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    gap: 8,
  },
  paymentHistoryDetails: {
    flex: 1,
  },
  paymentHistoryDescription: {
    fontSize: 13,
    fontWeight: '500',
    color: '#1C1C1E',
    marginBottom: 2,
  },
  paymentHistoryDate: {
    fontSize: 11,
    color: '#8E8E93',
  },
  paymentHistoryAmount: {
    fontSize: 14,
    fontWeight: '600',
    color: '#34C759',
  },
  paymentHistoryRight: {
    alignItems: 'flex-end',
    marginLeft: 8,
  },
  paymentAdvanceNote: {
    fontSize: 10,
    color: '#FF9500',
    marginTop: 2,
    fontStyle: 'italic',
  },
  paymentNetAmount: {
    fontSize: 12,
    fontWeight: '600',
    color: '#007AFF',
    marginTop: 2,
  },
  toggleContainer: {
    flexDirection: 'row',
    backgroundColor: '#F8F9FA',
    padding: 4,
    margin: 8,
    borderRadius: 8,
  },
  toggleButton: {
    flex: 1,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 6,
    alignItems: 'center',
  },
  toggleButtonActive: {
    backgroundColor: '#FFFFFF',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  toggleText: {
    fontSize: 14,
    fontWeight: '500',
    color: '#8E8E93',
  },
  toggleTextActive: {
    color: '#007AFF',
    fontWeight: '600',
  },
  transactionCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 14,
    marginBottom: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 3,
    elevation: 2,
  },
  transactionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  transactionLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    gap: 10,
  },
  transactionInfo: {
    flex: 1,
  },
  transactionType: {
    fontSize: 15,
    fontWeight: '600',
    color: '#1C1C1E',
    marginBottom: 2,
  },
  transactionDate: {
    fontSize: 11,
    color: '#8E8E93',
  },
  transactionRight: {
    alignItems: 'flex-end',
    marginLeft: 12,
  },
  transactionAmount: {
    fontSize: 16,
    fontWeight: 'bold',
  },
  transactionDebtImpact: {
    fontSize: 11,
    fontWeight: '500',
    marginTop: 2,
  },
  transactionDescription: {
    fontSize: 13,
    color: '#8E8E93',
    marginTop: 8,
    fontStyle: 'italic',
  },
  filterContainer: {
    flexDirection: 'row',
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E5E5EA',
    flexWrap: 'wrap',
    gap: 8,
  },
  filterButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    backgroundColor: '#F8F9FA',
    borderWidth: 1,
    borderColor: '#E5E5EA',
  },
  filterButtonActive: {
    backgroundColor: '#007AFF',
    borderColor: '#007AFF',
  },
  filterButtonText: {
    fontSize: 13,
    fontWeight: '500',
    color: '#007AFF',
  },
  filterButtonTextActive: {
    color: '#FFFFFF',
  },
  customDateDisplay: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#E5E5EA',
    alignItems: 'center',
  },
  customDateText: {
    fontSize: 12,
    color: '#8E8E93',
    fontStyle: 'italic',
  },
  datePickerContent: {
    padding: 20,
  },
  dateSection: {
    marginBottom: 24,
  },
  dateLabel: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1C1C1E',
    marginBottom: 12,
  },
  dateButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8F9FA',
    borderWidth: 1,
    borderColor: '#E5E5EA',
    borderRadius: 8,
    padding: 14,
    gap: 12,
  },
  dateButtonText: {
    fontSize: 16,
    color: '#1C1C1E',
    flex: 1,
  },
  doneButton: {
    backgroundColor: '#007AFF',
    borderRadius: 8,
    paddingVertical: 12,
    alignItems: 'center',
    marginTop: 12,
  },
  doneButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  presetsSection: {
    marginTop: 24,
  },
  presetsTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1C1C1E',
    marginBottom: 12,
  },
  presetsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  presetButton: {
    flex: 1,
    minWidth: '45%',
    backgroundColor: '#F8F9FA',
    borderWidth: 1,
    borderColor: '#E5E5EA',
    borderRadius: 8,
    paddingVertical: 12,
    paddingHorizontal: 16,
    alignItems: 'center',
  },
  presetButtonText: {
    fontSize: 14,
    fontWeight: '500',
    color: '#007AFF',
  },
  cancelButton: {
    fontSize: 16,
    color: '#007AFF',
  },
  saveButton: {
    fontSize: 16,
    fontWeight: '600',
    color: '#007AFF',
  },
});
