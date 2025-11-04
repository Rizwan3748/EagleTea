import { Ionicons } from '@expo/vector-icons';
import DateTimePicker from '@react-native-community/datetimepicker';
import { useNavigation } from '@react-navigation/native';
import { router } from 'expo-router';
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
import { usePagination } from '../../hooks/use-pagination';
import { createExpensesQuery } from '../../services/paginationQueries';
import { Expense, ExpenseCategory } from '../../types';

const EXPENSE_CATEGORIES: { value: ExpenseCategory; label: string; icon: any; color: string }[] = [
  { value: 'food_supplies', label: 'Food Supplies', icon: 'cart', color: '#FF9500' },
  { value: 'utilities', label: 'Utilities', icon: 'flash', color: '#FFCC00' },
  { value: 'rent', label: 'Rent', icon: 'home', color: '#007AFF' },
  { value: 'equipment', label: 'Equipment', icon: 'construct', color: '#5856D6' },
  { value: 'maintenance', label: 'Maintenance', icon: 'hammer', color: '#FF2D92' },
  { value: 'grocery', label: 'Grocery', icon: 'cart', color: '#32D74B' },
  { value: 'bakery', label: 'Bakery', icon: 'cafe', color: '#8B5A2B' },
  { value: 'plastic_products', label: 'Plastic Products', icon: 'cube', color: '#FF9500' },
  { value: 'water_bottles', label: 'Water Bottles', icon: 'water', color: '#007AFF' },
  { value: 'other', label: 'Other', icon: 'ellipsis-horizontal-circle', color: '#8E8E93' },
  { value: 'milk', label: 'Milk', icon: 'cafe', color: '#8E8E93' },
];

ExpenseHistoryScreen.options = { headerShown: false };

export default function ExpenseHistoryScreen() {
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();
  
  const [selectedDate, setSelectedDate] = useState<Date>(new Date());
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState<ExpenseCategory | 'all'>('all');
  const [refreshing, setRefreshing] = useState(false);
  const [isInitialLoad, setIsInitialLoad] = useState(true);

  // Calculate date range for selected date
  const getDateRange = () => {
    const start = new Date(selectedDate);
    start.setHours(0, 0, 0, 0);
    const end = new Date(selectedDate);
    end.setHours(23, 59, 59, 999);
    
    return { start, end };
  };

  const { start: startDate, end: endDate } = getDateRange();

  // Pagination with date and category filters
  const {
    data: expenses,
    loading: expensesLoading,
    hasMore,
    loadMore,
    refresh: refreshExpenses,
    resetPagination,
  } = usePagination<Expense>(
    (lastDoc) => createExpensesQuery(
      20,
      lastDoc,
      startDate,
      endDate,
      selectedCategory !== 'all' ? selectedCategory : undefined
    ),
    (doc) => ({
      id: doc.id,
      ...doc.data(),
      date: doc.data().date?.toDate() || new Date(),
    }) as Expense,
    { pageSize: 20 }
  );

  useLayoutEffect(() => {
    navigation.setOptions({
      headerShown: false,
    });
  }, [navigation]);

  // Reset pagination and reload when date or category changes
  useEffect(() => {
    const reloadData = async () => {
      try {
        resetPagination();
        // Small delay to ensure state is reset before loading
        await new Promise(resolve => setTimeout(resolve, 100));
        await refreshExpenses();
      } catch (error) {
        console.error('Error reloading expenses:', error);
      } finally {
        setIsInitialLoad(false);
      }
    };
    reloadData();
  }, [selectedDate, selectedCategory]);

  const onRefresh = async () => {
    setRefreshing(true);
    await refreshExpenses();
    setRefreshing(false);
  };

  // Expenses are already filtered by the query, just sort them
  const filteredExpenses = [...expenses].sort((a, b) => {
    return new Date(b.date).getTime() - new Date(a.date).getTime();
  });

  const getTotalExpenses = () => {
    return filteredExpenses.reduce((sum, expense) => sum + expense.amount, 0);
  };

  const getCategoryInfo = (category: ExpenseCategory) => {
    return EXPENSE_CATEGORIES.find(cat => cat.value === category) || EXPENSE_CATEGORIES[EXPENSE_CATEGORIES.length - 1];
  };

  const navigateToPreviousDay = () => {
    const newDate = new Date(selectedDate);
    newDate.setDate(newDate.getDate() - 1);
    setSelectedDate(newDate);
  };

  const navigateToNextDay = () => {
    const newDate = new Date(selectedDate);
    newDate.setDate(newDate.getDate() + 1);
    const today = new Date();
    today.setHours(23, 59, 59, 999);
    
    if (newDate <= today) {
      setSelectedDate(newDate);
    }
  };

  const setToday = () => {
    setSelectedDate(new Date());
  };

  const isToday = () => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const selected = new Date(selectedDate);
    selected.setHours(0, 0, 0, 0);
    return selected.getTime() === today.getTime();
  };

  const exportToCSV = async () => {
    try {
      if (filteredExpenses.length === 0) {
        Alert.alert('No Data', 'No expenses to export for this date');
        return;
      }

      const dateStr = selectedDate.toLocaleDateString('en-US', { 
        year: 'numeric', 
        month: 'long', 
        day: 'numeric' 
      });

      let csv = `Expense Report - ${dateStr}\n\n`;
      csv += `Total Expenses: ₹${getTotalExpenses().toFixed(2)}\n`;
      csv += `Number of Transactions: ${filteredExpenses.length}\n`;
      csv += `Category Filter: ${selectedCategory === 'all' ? 'All Categories' : EXPENSE_CATEGORIES.find(c => c.value === selectedCategory)?.label}\n`;
      csv += `Exported: ${new Date().toLocaleString()}\n\n`;
      
      csv += 'Category,Item Name,Quantity,Unit,Amount,Description,Linked Employee,Tag\n';
      
      filteredExpenses.forEach(expense => {
        const categoryInfo = getCategoryInfo(expense.category);
        const quantity = expense.quantity || '';
        const unit = expense.unit || '';
        const linkedEmployee = expense.linkedEmployeeName || '';
        const tag = expense.tag || '';
        csv += `${categoryInfo.label},${expense.itemName},${quantity},${unit},${expense.amount.toFixed(2)},"${expense.description || ''}",${linkedEmployee},${tag}\n`;
      });

      const fileName = `expenses-${selectedDate.toISOString().split('T')[0]}.csv`;
      const filePath = `${require('expo-file-system').documentDirectory}${fileName}`;

      await require('expo-file-system').writeAsStringAsync(filePath, csv, {
        encoding: require('expo-file-system').EncodingType.UTF8,
      });

      const canShare = await require('expo-sharing').isAvailableAsync();
      if (canShare) {
        await require('expo-sharing').shareAsync(filePath, {
          mimeType: 'text/csv',
          dialogTitle: 'Export Expenses',
        });
      } else {
        Alert.alert('Success', `Expenses exported to ${filePath}`);
      }

      Alert.alert('Success', 'Expenses exported successfully!');
    } catch (error) {
      Alert.alert('Error', 'Failed to export expenses');
    }
  };

  const ExpenseCard = ({ expense }: { expense: Expense }) => {
    const categoryInfo = getCategoryInfo(expense.category);
    
    return (
      <View style={styles.expenseCard}>
        <View style={styles.expenseHeader}>
          <View style={styles.categoryIcon}>
            <Ionicons name={categoryInfo.icon} size={24} color={categoryInfo.color} />
          </View>
          
          <View style={styles.expenseInfo}>
            <Text style={styles.itemName}>{expense.itemName}</Text>
            <Text style={styles.categoryName}>{categoryInfo.label}</Text>
            
            {(expense.quantity && expense.unit) && (
              <Text style={styles.quantity}>
                📦 {expense.quantity} {expense.unit}
              </Text>
            )}
            
            {expense.linkedEmployeeName && (
              <Text style={styles.linkedEmployee}>
                👤 {expense.linkedEmployeeName}
              </Text>
            )}
            
            {expense.tag && (
              <Text style={styles.tag}>
                🏷️ {expense.tag}
              </Text>
            )}
            
            {expense.description && (
              <Text style={styles.description}>{expense.description}</Text>
            )}
          </View>
          
          <View style={styles.expenseAmount}>
            <Text style={styles.amount}>₹{expense.amount.toFixed(2)}</Text>
          </View>
        </View>
      </View>
    );
  };

  if (isInitialLoad && expensesLoading && expenses.length === 0) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#007aff" />
          <Text style={styles.loadingText}>Loading expenses...</Text>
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
          <Text style={styles.title}>Expense History</Text>
          <TouchableOpacity 
            onPress={exportToCSV} 
            style={styles.exportButton}
            disabled={filteredExpenses.length === 0}
          >
            <Ionicons 
              name="share-outline" 
              size={22} 
              color={filteredExpenses.length === 0 ? '#ccc' : '#34C759'} 
            />
          </TouchableOpacity>
        </View>
      </View>

      {/* Date Selector */}
      <View style={styles.dateSelector}>
        <TouchableOpacity
          style={styles.dateNavButton}
          onPress={navigateToPreviousDay}
        >
          <Ionicons name="chevron-back" size={24} color="#007AFF" />
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.dateTouchable}
          onPress={() => setShowDatePicker(true)}
        >
          <View style={styles.dateDisplay}>
            <Ionicons name="calendar" size={20} color="#007AFF" />
            <View>
              <Text style={styles.dateText}>
                {selectedDate.toLocaleDateString('en-US', { 
                  weekday: 'long',
                  year: 'numeric',
                  month: 'long',
                  day: 'numeric'
                })}
              </Text>
              {!isToday() && (
                <TouchableOpacity onPress={setToday} style={styles.todayButton}>
                  <Text style={styles.todayButtonText}>Jump to Today</Text>
                </TouchableOpacity>
              )}
            </View>
          </View>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.dateNavButton, isToday() && styles.dateNavButtonDisabled]}
          onPress={navigateToNextDay}
          disabled={isToday()}
        >
          <Ionicons name="chevron-forward" size={24} color={isToday() ? '#ccc' : '#007AFF'} />
        </TouchableOpacity>
      </View>

{showDatePicker && Platform.OS === 'ios' && (
        <Modal
          visible={showDatePicker}
          transparent={true}
          animationType="slide"
          onRequestClose={() => setShowDatePicker(false)}
        >
          <TouchableOpacity 
            style={styles.modalOverlay}
            activeOpacity={1}
            onPress={() => setShowDatePicker(false)}
          >
            <TouchableOpacity 
              activeOpacity={1}
              onPress={(e) => e.stopPropagation()}
            >
              <View style={styles.datePickerModal}>
                <View style={styles.datePickerHeader}>
                  <TouchableOpacity onPress={() => setShowDatePicker(false)}>
                    <Text style={styles.datePickerButton}>Cancel</Text>
                  </TouchableOpacity>
                  <Text style={styles.datePickerTitle}>Select Date</Text>
                  <TouchableOpacity onPress={() => setShowDatePicker(false)}>
                    <Text style={[styles.datePickerButton, styles.datePickerDone]}>Done</Text>
                  </TouchableOpacity>
                </View>
                <DateTimePicker
                  value={selectedDate}
                  mode="date"
                  display="spinner"
                  onChange={(event, date) => {
                    if (date) {
                      setSelectedDate(date);
                    }
                  }}
                  maximumDate={new Date()}
                  textColor="#000000"
                />
              </View>
            </TouchableOpacity>
          </TouchableOpacity>
        </Modal>
      )}
      
      {showDatePicker && Platform.OS === 'android' && (
        <DateTimePicker
          value={selectedDate}
          mode="date"
          display="default"
          onChange={(event, date) => {
            setShowDatePicker(false);
            if (event.type === 'set' && date) {
              setSelectedDate(date);
            }
          }}
          maximumDate={new Date()}
        />
      )}

      {/* Summary Card */}
      <View style={styles.summaryCard}>
        <Text style={styles.summaryTitle}>
          {selectedCategory === 'all' ? 'Total Expenses' : `${EXPENSE_CATEGORIES.find(c => c.value === selectedCategory)?.label} Expenses`}
        </Text>
        <Text style={styles.summaryAmount}>₹{getTotalExpenses().toFixed(2)}</Text>
        <Text style={styles.summaryCount}>{filteredExpenses.length} transaction{filteredExpenses.length !== 1 ? 's' : ''}</Text>
      </View>

      {/* Category Filters */}
      <View style={styles.filterContainer}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          <TouchableOpacity
            style={[styles.filterButton, selectedCategory === 'all' && styles.filterButtonActive]}
            onPress={() => setSelectedCategory('all')}
          >
            <Text style={[styles.filterButtonText, selectedCategory === 'all' && styles.filterButtonTextActive]}>
              All
            </Text>
          </TouchableOpacity>
          
          {EXPENSE_CATEGORIES.map((category) => (
            <TouchableOpacity
              key={category.value}
              style={[
                styles.filterButton,
                selectedCategory === category.value && styles.filterButtonActive,
                { borderColor: category.color }
              ]}
              onPress={() => setSelectedCategory(category.value)}
            >
              <Ionicons name={category.icon} size={16} color={selectedCategory === category.value ? 'white' : category.color} />
              <Text style={[
                styles.filterButtonText,
                selectedCategory === category.value && styles.filterButtonTextActive,
                { color: selectedCategory === category.value ? 'white' : category.color }
              ]}>
                {category.label}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>

      {/* Expense List */}
      <FlatList
        data={filteredExpenses}
        renderItem={({ item }) => <ExpenseCard expense={item} />}
        keyExtractor={(item) => item.id}
        style={styles.listContainer}
        contentContainerStyle={{ paddingBottom: 20 }}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
        onEndReached={() => {
          if (!expensesLoading && hasMore) {
            loadMore();
          }
        }}
        onEndReachedThreshold={0.5}
        ListFooterComponent={() => 
          expensesLoading && expenses.length > 0 ? (
            <View style={styles.loadingFooter}>
              <ActivityIndicator size="small" color="#007aff" />
              <Text style={styles.loadingText}>Loading more...</Text>
            </View>
          ) : null
        }
        ListEmptyComponent={
          !expensesLoading ? (
            <View style={styles.emptyContainer}>
              <Ionicons name="cash-outline" size={64} color="#ccc" />
              <Text style={styles.emptyText}>No expenses found</Text>
              <Text style={styles.emptySubtext}>
                {isToday() 
                  ? 'No expenses recorded for today'
                  : `No expenses recorded for ${selectedDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}`}
              </Text>
            </View>
          ) : null
        }
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f2f2f7',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerWrapper: {
    backgroundColor: '#ffffff',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 20,
    backgroundColor: 'white',
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
  },
  backButton: {
    padding: 8,
  },
  exportButton: {
    padding: 8,
  },
  title: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#333',
  },
  headerSpacer: {
    width: 40,
  },
  dateSelector: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'white',
    padding: 15,
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
    gap: 10,
  },
  dateNavButton: {
    padding: 10,
    borderRadius: 8,
    backgroundColor: '#f0f0f0',
  },
  dateNavButtonDisabled: {
    opacity: 0.3,
  },
  dateTouchable: {
    flex: 1,
  },
  dateDisplay: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    backgroundColor: '#f8f8f8',
    borderRadius: 10,
    gap: 10,
  },
  dateText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#333',
  },
  todayButton: {
    marginTop: 4,
  },
  todayButtonText: {
    fontSize: 12,
    color: '#007AFF',
    fontWeight: '600',
  },
  summaryCard: {
    backgroundColor: 'white',
    margin: 20,
    marginBottom: 0,
    padding: 20,
    borderRadius: 12,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.1,
    shadowRadius: 3.84,
    elevation: 5,
  },
  summaryTitle: {
    fontSize: 16,
    color: '#666',
    marginBottom: 8,
  },
  summaryAmount: {
    fontSize: 32,
    fontWeight: 'bold',
    color: '#FF3B30',
  },
  summaryCount: {
    fontSize: 14,
    color: '#999',
    marginTop: 4,
  },
  filterContainer: {
    padding: 20,
    paddingTop: 15,
  },
  filterButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: 'white',
    borderWidth: 1,
    borderColor: '#ddd',
    marginRight: 10,
    gap: 5,
  },
  filterButtonActive: {
    backgroundColor: '#007AFF',
    borderColor: '#007AFF',
  },
  filterButtonText: {
    fontSize: 14,
    color: '#666',
    fontWeight: '600',
  },
  filterButtonTextActive: {
    color: 'white',
  },
  listContainer: {
    flex: 1,
    padding: 20,
    paddingTop: 0,
  },
  expenseCard: {
    backgroundColor: 'white',
    borderRadius: 12,
    padding: 20,
    marginBottom: 15,
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.1,
    shadowRadius: 3.84,
    elevation: 5,
  },
  expenseHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  categoryIcon: {
    marginRight: 15,
    marginTop: 2,
  },
  expenseInfo: {
    flex: 1,
  },
  itemName: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 4,
  },
  categoryName: {
    fontSize: 14,
    color: '#666',
    marginBottom: 4,
  },
  description: {
    fontSize: 14,
    color: '#666',
    marginTop: 4,
  },
  expenseAmount: {
    alignItems: 'flex-end',
  },
  amount: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#FF3B30',
  },
  emptyContainer: {
    alignItems: 'center',
    paddingVertical: 60,
  },
  emptyText: {
    fontSize: 18,
    fontWeight: '600',
    color: '#666',
    marginTop: 16,
  },
  emptySubtext: {
    fontSize: 14,
    color: '#999',
    marginTop: 8,
    textAlign: 'center',
  },
  quantity: {
    fontSize: 13,
    color: '#007AFF',
    marginBottom: 2,
  },
  linkedEmployee: {
    fontSize: 13,
    color: '#5856D6',
    marginBottom: 2,
  },
  tag: {
    fontSize: 13,
    color: '#FF9500',
    marginBottom: 2,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
    alignItems: 'stretch',
  },
  datePickerModal: {
    backgroundColor: 'white',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingBottom: Platform.OS === 'ios' ? 40 : 20,
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: -2,
    },
    shadowOpacity: 0.25,
    shadowRadius: 3.84,
    elevation: 5,
  },
  datePickerHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
  },
  datePickerTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#333',
  },
  datePickerButton: {
    fontSize: 16,
    color: '#007AFF',
  },
  datePickerDone: {
    fontWeight: '600',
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
    marginTop: 8,
  },
});
