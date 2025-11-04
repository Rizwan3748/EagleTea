import { Ionicons } from '@expo/vector-icons';
import DateTimePicker from '@react-native-community/datetimepicker';
import { router, useLocalSearchParams, useNavigation } from 'expo-router';
import React, { useEffect, useLayoutEffect, useState } from 'react';
import {
    ActivityIndicator,
    Alert,
    FlatList,
    Modal,
    Platform,
    RefreshControl,
    ScrollView,
    StyleSheet,
    Text,
    TouchableOpacity,
    View
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { FirestoreService } from '../../services/firestore';
import { Customer, Debt, Payment } from '../../types';

type TabType = 'debts' | 'payments';

CustomerHistoryScreen.options = { headerShown: false };

export default function CustomerHistoryScreen() {
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();
  const { customerId } = useLocalSearchParams();
  const customerIdString = Array.isArray(customerId) ? customerId[0] : customerId;

  useLayoutEffect(() => {
    navigation.setOptions({
      headerShown: false,
    });
  }, [navigation]);

  const [activeTab, setActiveTab] = useState<TabType>('debts');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  
  const [customer, setCustomer] = useState<Customer | null>(null);
  const [allDebts, setAllDebts] = useState<Debt[]>([]);
  const [allPayments, setAllPayments] = useState<Payment[]>([]);
  
  // Pagination state
  const [debtPage, setDebtPage] = useState(1);
  const [paymentPage, setPaymentPage] = useState(1);
  const [loadingMore, setLoadingMore] = useState(false);
  const itemsPerPage = 20;
  
  // Date filter state
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [showStartDatePicker, setShowStartDatePicker] = useState(false);
  const [showEndDatePicker, setShowEndDatePicker] = useState(false);
  const [startDate, setStartDate] = useState<Date>(new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  const [endDate, setEndDate] = useState<Date>(new Date());
  const [tempStartDate, setTempStartDate] = useState<Date>(new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  const [tempEndDate, setTempEndDate] = useState<Date>(new Date());

  const loadData = async () => {
    if (!customerIdString) return;
    
    try {
      setLoading(true);
      const [customerData, debtsData, paymentsData] = await Promise.all([
        FirestoreService.getCustomer(customerIdString),
        FirestoreService.getDebts(),
        FirestoreService.getPayments(),
      ]);
      
      setCustomer(customerData);
      // Filter for this customer only
      setAllDebts(debtsData.filter(d => d.customerId === customerIdString));
      setAllPayments(paymentsData.filter(p => p.customerId === customerIdString));
    } catch (error) {
      Alert.alert('Error', 'Failed to load customer data');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [customerIdString]);

  const onRefresh = async () => {
    setRefreshing(true);
    setDebtPage(1);
    setPaymentPage(1);
    await loadData();
    setRefreshing(false);
  };

  const isWithinDateRange = (date: Date) => {
    const itemDate = date instanceof Date ? date : new Date(date);
    const start = new Date(startDate);
    start.setHours(0, 0, 0, 0);
    const end = new Date(endDate);
    end.setHours(23, 59, 59, 999);
    return itemDate >= start && itemDate <= end;
  };

  const filteredDebts = allDebts.filter(debt => isWithinDateRange(debt.date));
  const filteredPayments = allPayments.filter(payment => isWithinDateRange(payment.date));

  // Paginated data
  const paginatedDebts = filteredDebts.slice(0, debtPage * itemsPerPage);
  const paginatedPayments = filteredPayments.slice(0, paymentPage * itemsPerPage);
  
  const hasMoreDebts = paginatedDebts.length < filteredDebts.length;
  const hasMorePayments = paginatedPayments.length < filteredPayments.length;

  const formatDate = (date: Date) => {
    return date.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  };

  const formatCurrency = (amount: number) => {
    return `₹${amount.toFixed(2)}`;
  };

  const formatDateDisplay = (date: Date) => {
    return date.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  };

  const openCustomDatePicker = () => {
    setTempStartDate(startDate);
    setTempEndDate(endDate);
    setShowDatePicker(true);
  };

  const applyCustomDateRange = () => {
    if (tempStartDate > tempEndDate) {
      Alert.alert('Error', 'Start date must be before end date');
      return;
    }
    
    setStartDate(tempStartDate);
    setEndDate(tempEndDate);
    setDebtPage(1);
    setPaymentPage(1);
    setShowDatePicker(false);
  };

  const loadMoreDebts = () => {
    if (!loadingMore && hasMoreDebts) {
      setLoadingMore(true);
      setTimeout(() => {
        setDebtPage(prev => prev + 1);
        setLoadingMore(false);
      }, 300);
    }
  };

  const loadMorePayments = () => {
    if (!loadingMore && hasMorePayments) {
      setLoadingMore(true);
      setTimeout(() => {
        setPaymentPage(prev => prev + 1);
        setLoadingMore(false);
      }, 300);
    }
  };

  const handleStartDateChange = (event: any, selectedDate?: Date) => {
    setShowStartDatePicker(Platform.OS === 'ios');
    if (selectedDate) {
      setTempStartDate(selectedDate);
    }
  };

  const handleEndDateChange = (event: any, selectedDate?: Date) => {
    setShowEndDatePicker(Platform.OS === 'ios');
    if (selectedDate) {
      setTempEndDate(selectedDate);
    }
  };

  const setQuickDateRange = (days: number) => {
    const today = new Date();
    const pastDate = new Date(today.getTime() - days * 24 * 60 * 60 * 1000);
    setTempStartDate(pastDate);
    setTempEndDate(today);
  };

  const setMonthRange = (isCurrentMonth: boolean) => {
    const today = new Date();
    let year = today.getFullYear();
    let month = today.getMonth();
    
    if (!isCurrentMonth) {
      month = month - 1;
      if (month < 0) {
        month = 11;
        year = year - 1;
      }
    }
    
    const firstDay = new Date(year, month, 1);
    const lastDay = new Date(year, month + 1, 0);
    setTempStartDate(firstDay);
    setTempEndDate(lastDay);
  };

  const setYearRange = () => {
    const today = new Date();
    const firstDay = new Date(today.getFullYear(), 0, 1);
    setTempStartDate(firstDay);
    setTempEndDate(today);
  };

  const setAllTimeRange = () => {
    if (customer) {
      setTempStartDate(customer.startDate);
      setTempEndDate(new Date());
    }
  };

  const getTotalDebts = () => {
    return filteredDebts.reduce((sum, debt) => sum + debt.amount, 0);
  };

  const getTotalPayments = () => {
    return filteredPayments.reduce((sum, payment) => sum + payment.amount, 0);
  };

  const DebtItem = ({ debt }: { debt: Debt }) => (
    <View style={styles.listItem}>
      <View style={styles.listItemContent}>
        <View style={styles.listItemHeader}>
          <Text style={styles.listItemTitle}>{debt.description}</Text>
          <Text style={styles.listItemAmount}>{formatCurrency(debt.amount)}</Text>
        </View>
        <Text style={styles.listItemDate}>{formatDate(debt.date)}</Text>
      </View>
    </View>
  );

  const PaymentItem = ({ payment }: { payment: Payment }) => (
    <View style={styles.listItem}>
      <View style={styles.listItemContent}>
        <View style={styles.listItemHeader}>
          <Text style={styles.listItemTitle}>{payment.description}</Text>
          <Text style={[styles.listItemAmount, { color: '#34C759' }]}>
            {formatCurrency(payment.amount)}
          </Text>
        </View>
        <Text style={styles.listItemDate}>{formatDate(payment.date)}</Text>
      </View>
    </View>
  );

  const renderDebtItem = ({ item }: { item: Debt }) => <DebtItem debt={item} />;
  const renderPaymentItem = ({ item }: { item: Payment }) => <PaymentItem payment={item} />;

  if (loading || !customer) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#007AFF" />
          <Text style={styles.loadingText}>Loading history...</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={[styles.headerWrapper, { marginTop: -insets.top, paddingTop: insets.top }]}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
            <Ionicons name="chevron-back" size={24} color="#007AFF" />
          </TouchableOpacity>
          <View style={styles.headerCenter}>
            <Text style={styles.headerTitle}>Transaction History</Text>
            <Text style={styles.headerSubtitle}>{customer.name}</Text>
          </View>
          <View style={{ width: 40 }} />
        </View>
      </View>

      {/* Date Filter */}
      <View style={styles.dateFilterContainer}>
        <TouchableOpacity style={styles.dateFilterButton} onPress={openCustomDatePicker}>
          <Ionicons name="calendar" size={20} color="#007AFF" />
          <View style={styles.dateFilterText}>
            <Text style={styles.dateFilterLabel}>Date Range</Text>
            <Text style={styles.dateFilterValue}>
              {formatDateDisplay(startDate)} - {formatDateDisplay(endDate)}
            </Text>
          </View>
          <Ionicons name="chevron-down" size={20} color="#666666" />
        </TouchableOpacity>
      </View>

      {/* Summary Cards */}
      <View style={styles.summaryContainer}>
        <View style={[styles.summaryCard, { backgroundColor: '#FFF3E0' }]}>
          <Text style={styles.summaryLabel}>Period Debts</Text>
          <Text style={[styles.summaryValue, { color: '#FF9500' }]}>
            {formatCurrency(getTotalDebts())}
          </Text>
          <Text style={styles.summaryCount}>{filteredDebts.length} transactions</Text>
        </View>
        
        <View style={[styles.summaryCard, { backgroundColor: '#E8F5E9' }]}>
          <Text style={styles.summaryLabel}>Period Payments</Text>
          <Text style={[styles.summaryValue, { color: '#34C759' }]}>
            {formatCurrency(getTotalPayments())}
          </Text>
          <Text style={styles.summaryCount}>{filteredPayments.length} transactions</Text>
        </View>
      </View>

      {/* Period Balance */}
      <View style={styles.balanceCard}>
        <Text style={styles.balanceLabel}>Period Balance</Text>
        <Text style={[
          styles.balanceValue,
          { color: getTotalPayments() - getTotalDebts() >= 0 ? '#34C759' : '#FF3B30' }
        ]}>
          {formatCurrency(getTotalPayments() - getTotalDebts())}
        </Text>
        <Text style={styles.balanceHint}>
          {getTotalPayments() - getTotalDebts() >= 0 ? '✓ Surplus' : '✗ Outstanding'}
        </Text>
      </View>

      {/* Tabs */}
      <View style={styles.tabContainer}>
        <TouchableOpacity
          style={[styles.tab, activeTab === 'debts' && styles.activeTab]}
          onPress={() => setActiveTab('debts')}
        >
          <Text style={[styles.tabText, activeTab === 'debts' && styles.activeTabText]}>
            Debts ({filteredDebts.length})
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.tab, activeTab === 'payments' && styles.activeTab]}
          onPress={() => setActiveTab('payments')}
        >
          <Text style={[styles.tabText, activeTab === 'payments' && styles.activeTabText]}>
            Payments ({filteredPayments.length})
          </Text>
        </TouchableOpacity>
      </View>

      {/* Content */}
      {activeTab === 'debts' ? (
        <FlatList
          data={paginatedDebts}
          renderItem={renderDebtItem}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
          }
          onEndReached={loadMoreDebts}
          onEndReachedThreshold={0.5}
          ListFooterComponent={
            loadingMore && hasMoreDebts ? (
              <View style={styles.loadingMoreContainer}>
                <ActivityIndicator size="small" color="#007AFF" />
                <Text style={styles.loadingMoreText}>Loading more...</Text>
              </View>
            ) : hasMoreDebts ? (
              <TouchableOpacity style={styles.loadMoreButton} onPress={loadMoreDebts}>
                <Text style={styles.loadMoreText}>Load More</Text>
              </TouchableOpacity>
            ) : paginatedDebts.length > 0 ? (
              <View style={styles.endOfListContainer}>
                <Text style={styles.endOfListText}>• End of list •</Text>
              </View>
            ) : null
          }
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <Ionicons name="document-text" size={48} color="#ccc" />
              <Text style={styles.emptyText}>No debts in this period</Text>
              <Text style={styles.emptySubtext}>Try adjusting the date range</Text>
            </View>
          }
        />
      ) : (
        <FlatList
          data={paginatedPayments}
          renderItem={renderPaymentItem}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
          }
          onEndReached={loadMorePayments}
          onEndReachedThreshold={0.5}
          ListFooterComponent={
            loadingMore && hasMorePayments ? (
              <View style={styles.loadingMoreContainer}>
                <ActivityIndicator size="small" color="#007AFF" />
                <Text style={styles.loadingMoreText}>Loading more...</Text>
              </View>
            ) : hasMorePayments ? (
              <TouchableOpacity style={styles.loadMoreButton} onPress={loadMorePayments}>
                <Text style={styles.loadMoreText}>Load More</Text>
              </TouchableOpacity>
            ) : paginatedPayments.length > 0 ? (
              <View style={styles.endOfListContainer}>
                <Text style={styles.endOfListText}>• End of list •</Text>
              </View>
            ) : null
          }
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <Ionicons name="card" size={48} color="#ccc" />
              <Text style={styles.emptyText}>No payments in this period</Text>
              <Text style={styles.emptySubtext}>Try adjusting the date range</Text>
            </View>
          }
        />
      )}

      {/* Custom Date Range Picker Modal */}
      <Modal
        visible={showDatePicker}
        animationType="slide"
        presentationStyle="pageSheet"
      >
        <SafeAreaView style={styles.modalContainer}>
          <View style={styles.modalHeader}>
            <TouchableOpacity onPress={() => setShowDatePicker(false)}>
              <Text style={styles.cancelButton}>Cancel</Text>
            </TouchableOpacity>
            <Text style={styles.modalTitle}>Select Date Range</Text>
            <TouchableOpacity onPress={applyCustomDateRange}>
              <Text style={styles.saveButton}>Apply</Text>
            </TouchableOpacity>
          </View>

          <ScrollView contentContainerStyle={styles.modalContent}>
            <View style={styles.inputGroup}>
              <Text style={styles.label}>Start Date</Text>
              <TouchableOpacity
                style={styles.datePickerButton}
                onPress={() => setShowStartDatePicker(true)}
              >
                <Ionicons name="calendar-outline" size={20} color="#007AFF" />
                <Text style={styles.datePickerButtonText}>
                  {formatDateDisplay(tempStartDate)}
                </Text>
                <Ionicons name="chevron-down" size={20} color="#666666" />
              </TouchableOpacity>
              
              {showStartDatePicker && (
                <DateTimePicker
                  value={tempStartDate}
                  mode="date"
                  display={Platform.OS === 'ios' ? 'spinner' : 'default'}
                  onChange={handleStartDateChange}
                  maximumDate={new Date()}
                />
              )}
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.label}>End Date</Text>
              <TouchableOpacity
                style={styles.datePickerButton}
                onPress={() => setShowEndDatePicker(true)}
              >
                <Ionicons name="calendar-outline" size={20} color="#007AFF" />
                <Text style={styles.datePickerButtonText}>
                  {formatDateDisplay(tempEndDate)}
                </Text>
                <Ionicons name="chevron-down" size={20} color="#666666" />
              </TouchableOpacity>
              
              {showEndDatePicker && (
                <DateTimePicker
                  value={tempEndDate}
                  mode="date"
                  display={Platform.OS === 'ios' ? 'spinner' : 'default'}
                  onChange={handleEndDateChange}
                  maximumDate={new Date()}
                />
              )}
            </View>

            <View style={styles.dateRangePresets}>
              <Text style={styles.presetsTitle}>Quick Filters</Text>
              
              <TouchableOpacity
                style={styles.presetButton}
                onPress={() => setQuickDateRange(7)}
              >
                <Text style={styles.presetButtonText}>Last 7 Days</Text>
              </TouchableOpacity>
              
              <TouchableOpacity
                style={styles.presetButton}
                onPress={() => setQuickDateRange(30)}
              >
                <Text style={styles.presetButtonText}>Last 30 Days</Text>
              </TouchableOpacity>
              
              <TouchableOpacity
                style={styles.presetButton}
                onPress={() => setQuickDateRange(90)}
              >
                <Text style={styles.presetButtonText}>Last 3 Months</Text>
              </TouchableOpacity>
              
              <TouchableOpacity
                style={styles.presetButton}
                onPress={() => setMonthRange(true)}
              >
                <Text style={styles.presetButtonText}>This Month</Text>
              </TouchableOpacity>
              
              <TouchableOpacity
                style={styles.presetButton}
                onPress={() => setMonthRange(false)}
              >
                <Text style={styles.presetButtonText}>Last Month</Text>
              </TouchableOpacity>
              
              <TouchableOpacity
                style={styles.presetButton}
                onPress={() => setYearRange()}
              >
                <Text style={styles.presetButtonText}>This Year</Text>
              </TouchableOpacity>
              
              <TouchableOpacity
                style={styles.presetButton}
                onPress={() => setAllTimeRange()}
              >
                <Text style={styles.presetButtonText}>All Time</Text>
              </TouchableOpacity>
            </View>
          </ScrollView>
        </SafeAreaView>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8f9fa',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    marginTop: 12,
    fontSize: 16,
    color: '#666666',
    fontWeight: '500',
  },
  headerWrapper: {
    backgroundColor: '#ffffff',
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 16,
    backgroundColor: '#ffffff',
  },
  backButton: {
    padding: 8,
    width: 40,
  },
  headerCenter: {
    flex: 1,
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#1a1a1a',
  },
  headerSubtitle: {
    fontSize: 14,
    color: '#666666',
    marginTop: 2,
  },
  dateFilterContainer: {
    backgroundColor: '#ffffff',
    paddingHorizontal: 24,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  dateFilterButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f5f5f5',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#e5e5e5',
  },
  dateFilterText: {
    flex: 1,
    marginLeft: 12,
  },
  dateFilterLabel: {
    fontSize: 12,
    color: '#666666',
    marginBottom: 2,
  },
  dateFilterValue: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1a1a1a',
  },
  summaryContainer: {
    flexDirection: 'row',
    paddingHorizontal: 24,
    paddingTop: 16,
    gap: 12,
  },
  summaryCard: {
    flex: 1,
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#f0f0f0',
  },
  summaryLabel: {
    fontSize: 12,
    color: '#666666',
    marginBottom: 8,
    fontWeight: '500',
  },
  summaryValue: {
    fontSize: 24,
    fontWeight: '700',
    marginBottom: 4,
  },
  summaryCount: {
    fontSize: 12,
    color: '#666666',
  },
  balanceCard: {
    marginHorizontal: 24,
    marginTop: 12,
    marginBottom: 16,
    padding: 16,
    backgroundColor: '#ffffff',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#f0f0f0',
    alignItems: 'center',
  },
  balanceLabel: {
    fontSize: 14,
    color: '#666666',
    marginBottom: 8,
    fontWeight: '500',
  },
  balanceValue: {
    fontSize: 32,
    fontWeight: '700',
    marginBottom: 4,
  },
  balanceHint: {
    fontSize: 12,
    color: '#999999',
  },
  tabContainer: {
    flexDirection: 'row',
    backgroundColor: '#ffffff',
    borderBottomWidth: 1,
    borderBottomColor: '#e5e5e5',
  },
  tab: {
    flex: 1,
    paddingVertical: 16,
    alignItems: 'center',
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
  },
  activeTab: {
    borderBottomColor: '#007AFF',
  },
  tabText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#666666',
  },
  activeTabText: {
    color: '#007AFF',
  },
  listContent: {
    padding: 24,
    paddingTop: 16,
  },
  listItem: {
    backgroundColor: '#ffffff',
    padding: 16,
    borderRadius: 12,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#f0f0f0',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1,
  },
  listItemContent: {
    flex: 1,
  },
  listItemHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  listItemTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1a1a1a',
    flex: 1,
    marginRight: 12,
  },
  listItemAmount: {
    fontSize: 18,
    fontWeight: '700',
    color: '#FF9500',
  },
  listItemDate: {
    fontSize: 12,
    color: '#999999',
  },
  emptyContainer: {
    alignItems: 'center',
    paddingVertical: 60,
  },
  emptyText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#666666',
    marginTop: 12,
  },
  emptySubtext: {
    fontSize: 14,
    color: '#999999',
    marginTop: 8,
  },
  modalContainer: {
    flex: 1,
    backgroundColor: '#f8f9fa',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 24,
    paddingVertical: 20,
    backgroundColor: '#ffffff',
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  cancelButton: {
    fontSize: 16,
    color: '#007AFF',
    fontWeight: '500',
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#1a1a1a',
  },
  saveButton: {
    fontSize: 16,
    fontWeight: '600',
    color: '#007AFF',
  },
  modalContent: {
    padding: 24,
  },
  inputGroup: {
    marginBottom: 24,
  },
  label: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1a1a1a',
    marginBottom: 8,
  },
  datePickerButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderWidth: 1,
    borderColor: '#e5e5e5',
    borderRadius: 12,
    padding: 16,
    backgroundColor: '#ffffff',
  },
  datePickerButtonText: {
    fontSize: 16,
    color: '#1a1a1a',
    flex: 1,
  },
  dateRangePresets: {
    marginTop: 24,
  },
  presetsTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1a1a1a',
    marginBottom: 16,
  },
  presetButton: {
    backgroundColor: '#f5f5f5',
    padding: 16,
    borderRadius: 12,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: '#e5e5e5',
  },
  presetButtonText: {
    fontSize: 14,
    fontWeight: '500',
    color: '#007AFF',
    textAlign: 'center',
  },
  loadingMoreContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 20,
    gap: 8,
  },
  loadingMoreText: {
    fontSize: 14,
    color: '#666666',
  },
  loadMoreButton: {
    backgroundColor: '#f5f5f5',
    paddingVertical: 12,
    paddingHorizontal: 24,
    borderRadius: 8,
    alignSelf: 'center',
    marginVertical: 16,
    borderWidth: 1,
    borderColor: '#e5e5e5',
  },
  loadMoreText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#007AFF',
  },
  endOfListContainer: {
    paddingVertical: 20,
    alignItems: 'center',
  },
  endOfListText: {
    fontSize: 12,
    color: '#999999',
  },
});
