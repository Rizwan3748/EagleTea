import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { documentDirectory, EncodingType, writeAsStringAsync } from 'expo-file-system/legacy';
import { router } from 'expo-router';
import * as Sharing from 'expo-sharing';
import React, { useEffect, useLayoutEffect, useState } from 'react';
import {
  Alert,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { FirestoreService } from '../../services/firestore';
import { Expense, ExpenseCategory } from '../../types';

const EXPENSE_CATEGORIES: { value: ExpenseCategory; label: string; color: string }[] = [
  { value: 'food_supplies', label: 'Food Supplies', color: '#FF9500' },
  { value: 'utilities', label: 'Utilities', color: '#FFCC00' },
  { value: 'rent', label: 'Rent', color: '#007AFF' },
  { value: 'equipment', label: 'Equipment', color: '#5856D6' },
  { value: 'maintenance', label: 'Maintenance', color: '#FF2D92' },
  { value: 'grocery', label: 'Grocery', color: '#32D74B' },
  { value: 'bakery', label: 'Bakery', color: '#8B5A2B' },
  { value: 'plastic_products', label: 'Plastic Products', color: '#FF9500' },
  { value: 'water_bottles', label: 'Water Bottles', color: '#007AFF' },
  { value: 'other', label: 'Other', color: '#8E8E93' },
  { value: 'milk', label: 'Milk', color: '#8E8E93' },
];

ExpenseAnalyticsScreen.options = { headerShown: false };

export default function ExpenseAnalyticsScreen() {
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedMonth, setSelectedMonth] = useState(new Date());

  useLayoutEffect(() => {
    navigation.setOptions({
      headerShown: false,
    });
  }, [navigation]);

  const loadExpenses = async () => {
    try {
      const expensesData = await FirestoreService.getExpenses();
      setExpenses(expensesData);
    } catch (error) {
  // ...removed console.error...
      Alert.alert('Error', 'Failed to load expenses');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    loadExpenses();
  }, []);

  const onRefresh = () => {
    setRefreshing(true);
    loadExpenses();
  };

  const getMonthExpenses = () => {
    return expenses.filter(expense => {
      const expenseDate = new Date(expense.date);
      return (
        expenseDate.getMonth() === selectedMonth.getMonth() &&
        expenseDate.getFullYear() === selectedMonth.getFullYear()
      );
    });
  };

  const monthExpenses = getMonthExpenses();

  const getTotalExpenses = () => {
    return monthExpenses.reduce((sum, expense) => sum + expense.amount, 0);
  };

  const getAverageDailyExpense = () => {
    const daysInMonth = new Date(
      selectedMonth.getFullYear(),
      selectedMonth.getMonth() + 1,
      0
    ).getDate();
    return getTotalExpenses() / daysInMonth;
  };

  const getCategoryTotals = () => {
    const totals: { [key: string]: number } = {};
    monthExpenses.forEach(expense => {
      totals[expense.category] = (totals[expense.category] || 0) + expense.amount;
    });
    return totals;
  };

  const getHighestSpendingCategory = () => {
    const totals = getCategoryTotals();
    let highest = { category: '', amount: 0 };
    
    Object.entries(totals).forEach(([category, amount]) => {
      if (amount > highest.amount) {
        highest = { category, amount };
      }
    });
    
    return highest;
  };

  const categoryTotals = getCategoryTotals();
  const totalExpenses = getTotalExpenses();
  const highestCategory = getHighestSpendingCategory();

  const changeMonth = (direction: 'prev' | 'next') => {
    const newDate = new Date(selectedMonth);
    if (direction === 'prev') {
      newDate.setMonth(newDate.getMonth() - 1);
    } else {
      newDate.setMonth(newDate.getMonth() + 1);
    }
    setSelectedMonth(newDate);
  };

  const formatMonth = (date: Date) => {
    return date.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
  };

  const getCategoryInfo = (categoryValue: string) => {
    return EXPENSE_CATEGORIES.find(cat => cat.value === categoryValue) || EXPENSE_CATEGORIES[EXPENSE_CATEGORIES.length - 1];
  };

  const exportToCSV = async () => {
    try {
      let csv = `Expense Report - ${formatMonth(selectedMonth)}\n\n`;
      
      // Summary
      csv += 'SUMMARY\n';
      csv += 'Description,Amount\n';
      csv += `Total Expenses,${totalExpenses.toFixed(2)}\n`;
      csv += `Average Daily,${getAverageDailyExpense().toFixed(2)}\n`;
      csv += `Highest Category,${getCategoryInfo(highestCategory.category).label}\n`;
      csv += `Highest Amount,${highestCategory.amount.toFixed(2)}\n\n`;
      
      // Category Breakdown
      csv += 'CATEGORY BREAKDOWN\n';
      csv += 'Category,Amount,Percentage\n';
      Object.entries(categoryTotals).forEach(([category, amount]) => {
        const percentage = ((amount / totalExpenses) * 100).toFixed(1);
        const categoryInfo = getCategoryInfo(category);
        csv += `${categoryInfo.label},${amount.toFixed(2)},${percentage}%\n`;
      });
      csv += '\n';
      
      // Detailed Expenses
      csv += 'DETAILED EXPENSES\n';
      csv += 'Date,Category,Item,Description,Quantity,Unit,Amount\n';
      monthExpenses.forEach(expense => {
        const categoryInfo = getCategoryInfo(expense.category);
        const date = new Date(expense.date).toLocaleDateString();
        const quantity = expense.quantity || '';
        const unit = expense.unit || '';
        csv += `${date},${categoryInfo.label},${expense.itemName},"${expense.description || ''}",${quantity},${unit},${expense.amount.toFixed(2)}\n`;
      });

      const fileName = `expense-report-${formatMonth(selectedMonth).replace(/\s+/g, '-')}-${Date.now()}.csv`;
      const filePath = `${documentDirectory}${fileName}`;

      await writeAsStringAsync(filePath, csv, {
        encoding: EncodingType.UTF8,
      });

      const canShare = await Sharing.isAvailableAsync();
      if (canShare) {
        await Sharing.shareAsync(filePath, {
          mimeType: 'text/csv',
          dialogTitle: `Expense Report - ${formatMonth(selectedMonth)}`,
        });
      } else {
        Alert.alert('Success', `Report saved to ${filePath}`);
      }

      Alert.alert('Success', 'Report exported successfully!');
    } catch (error) {
  // ...removed console.error...
      Alert.alert('Error', 'Failed to export report');
    }
  };

  const CategoryBar = ({ category, amount }: { category: string; amount: number }) => {
    const categoryInfo = getCategoryInfo(category);
    const percentage = (amount / totalExpenses) * 100;
    
    return (
      <View style={styles.categoryBar}>
        <View style={styles.categoryBarHeader}>
          <Text style={styles.categoryBarLabel}>{categoryInfo.label}</Text>
          <Text style={styles.categoryBarAmount}>₹{amount.toFixed(2)}</Text>
        </View>
        <View style={styles.progressBarContainer}>
          <View 
            style={[
              styles.progressBar, 
              { 
                width: `${percentage}%`,
                backgroundColor: categoryInfo.color 
              }
            ]} 
          />
        </View>
        <Text style={styles.categoryBarPercentage}>{percentage.toFixed(1)}%</Text>
      </View>
    );
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.loadingContainer}>
          <Text>Loading analytics...</Text>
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
          <Text style={styles.title}>Expense Analytics</Text>
          <TouchableOpacity onPress={exportToCSV} style={styles.exportButton}>
            <Ionicons name="share-outline" size={24} color="#007AFF" />
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView
        style={styles.content}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
      >
        {/* Month Selector */}
        <View style={styles.monthSelector}>
          <TouchableOpacity onPress={() => changeMonth('prev')} style={styles.monthButton}>
            <Ionicons name="chevron-back" size={20} color="#007AFF" />
          </TouchableOpacity>
          <Text style={styles.monthText}>{formatMonth(selectedMonth)}</Text>
          <TouchableOpacity onPress={() => changeMonth('next')} style={styles.monthButton}>
            <Ionicons name="chevron-forward" size={20} color="#007AFF" />
          </TouchableOpacity>
        </View>

        {/* Summary Cards */}
        <View style={styles.summaryContainer}>
          <View style={styles.summaryCard}>
            <Ionicons name="cash" size={32} color="#FF3B30" />
            <Text style={styles.summaryLabel}>Total Expenses</Text>
            <Text style={styles.summaryValue}>₹{totalExpenses.toFixed(2)}</Text>
          </View>

          <View style={styles.summaryCard}>
            <Ionicons name="calendar" size={32} color="#007AFF" />
            <Text style={styles.summaryLabel}>Daily Average</Text>
            <Text style={styles.summaryValue}>₹{getAverageDailyExpense().toFixed(2)}</Text>
          </View>
        </View>

        <View style={styles.summaryContainer}>
          <View style={styles.summaryCard}>
            <Ionicons name="bar-chart" size={32} color="#34C759" />
            <Text style={styles.summaryLabel}>Highest Category</Text>
            <Text style={styles.summaryValueSmall}>
              {highestCategory.category ? getCategoryInfo(highestCategory.category).label : 'N/A'}
            </Text>
            <Text style={styles.summaryAmount}>₹{highestCategory.amount.toFixed(2)}</Text>
          </View>

          <View style={styles.summaryCard}>
            <Ionicons name="list" size={32} color="#5856D6" />
            <Text style={styles.summaryLabel}>Total Transactions</Text>
            <Text style={styles.summaryValue}>{monthExpenses.length}</Text>
          </View>
        </View>

        {/* Category Breakdown Chart */}
        <View style={styles.chartContainer}>
          <Text style={styles.chartTitle}>Expenses by Category</Text>
          {Object.entries(categoryTotals)
            .sort(([, a], [, b]) => b - a)
            .map(([category, amount]) => (
              <CategoryBar key={category} category={category} amount={amount} />
            ))}
          
          {Object.keys(categoryTotals).length === 0 && (
            <View style={styles.emptyChart}>
              <Ionicons name="bar-chart-outline" size={48} color="#ccc" />
              <Text style={styles.emptyChartText}>No expenses for this month</Text>
            </View>
          )}
        </View>

        {/* Month Comparison */}
        <View style={styles.comparisonContainer}>
          <Text style={styles.comparisonTitle}>Month Comparison</Text>
          {(() => {
            const currentTotal = getTotalExpenses();
            const prevMonth = new Date(selectedMonth);
            prevMonth.setMonth(prevMonth.getMonth() - 1);
            
            const prevMonthExpenses = expenses.filter(expense => {
              const expenseDate = new Date(expense.date);
              return (
                expenseDate.getMonth() === prevMonth.getMonth() &&
                expenseDate.getFullYear() === prevMonth.getFullYear()
              );
            });
            
            const prevTotal = prevMonthExpenses.reduce((sum, exp) => sum + exp.amount, 0);
            const difference = currentTotal - prevTotal;
            const percentageChange = prevTotal > 0 ? (difference / prevTotal) * 100 : 0;
            
            return (
              <View style={styles.comparisonCard}>
                <View style={styles.comparisonRow}>
                  <Text style={styles.comparisonMonth}>{formatMonth(prevMonth)}</Text>
                  <Text style={styles.comparisonAmount}>₹{prevTotal.toFixed(2)}</Text>
                </View>
                <View style={styles.comparisonRow}>
                  <Text style={styles.comparisonMonth}>{formatMonth(selectedMonth)}</Text>
                  <Text style={styles.comparisonAmount}>₹{currentTotal.toFixed(2)}</Text>
                </View>
                <View style={styles.comparisonDifference}>
                  <Ionicons 
                    name={difference >= 0 ? 'arrow-up' : 'arrow-down'} 
                    size={16} 
                    color={difference >= 0 ? '#FF3B30' : '#34C759'} 
                  />
                  <Text style={[
                    styles.comparisonDifferenceText,
                    { color: difference >= 0 ? '#FF3B30' : '#34C759' }
                  ]}>
                    ₹{Math.abs(difference).toFixed(2)} ({Math.abs(percentageChange).toFixed(1)}%)
                  </Text>
                </View>
              </View>
            );
          })()}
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
    padding: 16,
    backgroundColor: 'white',
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
  },
  backButton: {
    padding: 8,
  },
  title: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
  },
  exportButton: {
    padding: 8,
  },
  content: {
    flex: 1,
  },
  monthSelector: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 20,
    backgroundColor: 'white',
    marginTop: 10,
    marginHorizontal: 20,
    borderRadius: 12,
  },
  monthButton: {
    padding: 8,
  },
  monthText: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
  },
  summaryContainer: {
    flexDirection: 'row',
    paddingHorizontal: 20,
    paddingTop: 15,
    gap: 15,
  },
  summaryCard: {
    flex: 1,
    backgroundColor: 'white',
    padding: 20,
    borderRadius: 12,
    alignItems: 'center',
  },
  summaryLabel: {
    fontSize: 12,
    color: '#666',
    marginTop: 8,
    textAlign: 'center',
  },
  summaryValue: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#333',
    marginTop: 4,
  },
  summaryValueSmall: {
    fontSize: 14,
    fontWeight: '600',
    color: '#333',
    marginTop: 4,
    textAlign: 'center',
  },
  summaryAmount: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#FF3B30',
    marginTop: 2,
  },
  chartContainer: {
    backgroundColor: 'white',
    margin: 20,
    padding: 20,
    borderRadius: 12,
  },
  chartTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 20,
  },
  categoryBar: {
    marginBottom: 20,
  },
  categoryBarHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  categoryBarLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#333',
  },
  categoryBarAmount: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#333',
  },
  progressBarContainer: {
    height: 8,
    backgroundColor: '#f0f0f0',
    borderRadius: 4,
    overflow: 'hidden',
    marginBottom: 4,
  },
  progressBar: {
    height: '100%',
    borderRadius: 4,
  },
  categoryBarPercentage: {
    fontSize: 12,
    color: '#666',
  },
  emptyChart: {
    alignItems: 'center',
    paddingVertical: 40,
  },
  emptyChartText: {
    fontSize: 14,
    color: '#999',
    marginTop: 12,
  },
  comparisonContainer: {
    backgroundColor: 'white',
    margin: 20,
    marginTop: 0,
    padding: 20,
    borderRadius: 12,
  },
  comparisonTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 15,
  },
  comparisonCard: {
    borderTopWidth: 1,
    borderTopColor: '#f0f0f0',
    paddingTop: 15,
  },
  comparisonRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  comparisonMonth: {
    fontSize: 14,
    color: '#666',
  },
  comparisonAmount: {
    fontSize: 14,
    fontWeight: '600',
    color: '#333',
  },
  comparisonDifference: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#f0f0f0',
    gap: 5,
  },
  comparisonDifferenceText: {
    fontSize: 16,
    fontWeight: 'bold',
  },
});
