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
import { usePagination } from '../../hooks/use-pagination';
import { FirestoreService } from '../../services/firestore';
import { createExpensesQuery } from '../../services/paginationQueries';
import { Expense, ExpenseCategory, ExpenseFormData } from '../../types';

// Expense form validation schema
const expenseSchema = yup.object().shape({
  category: yup.string().required('Category is required'),
  itemName: yup.string().required('Item name is required').min(2, 'Item name must be at least 2 characters').max(100, 'Item name is too long'),
  description: yup.string().max(200, 'Description is too long'),
  amount: yup.number().required('Amount is required').moreThan(0, 'Amount must be greater than 0'),
  quantity: yup.number().nullable().min(0, 'Quantity cannot be negative'),
  unit: yup.string().nullable(),
  linkedEmployeeId: yup.string().nullable(),
  linkedEmployeeName: yup.string().nullable(),
  tag: yup.string().nullable().max(50, 'Tag is too long'),
  date: yup.date().required('Date is required'),
});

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

// Common expense items by category
const COMMON_ITEMS: Record<ExpenseCategory, string[]> = {
  food_supplies: ['Seth ji 1 No', 'Kumbhari Base','Besan', 'Senga', 'Cooking Oil', 'Maida', 'Namak', 'Sakhar', 'Chai Patti', 'Coffee packet', 'Boost',  'Rava', 'Pohe'],
  utilities: ['Electricity Bill', 'Water Bill', 'Gas Bill', 'Internet Bill', 'Maintenance Charges'],
  rent: ['Shop Rent'],
  equipment: ['Chai Cup', 'Saucers', 'Mixer Grinder', 'Knives', 'Kitchen Tools'],
  maintenance: ['Plumbing', 'Electrical Repair', 'Painting', 'Cleaning Supplies', 'Pest Control'],
  grocery: ['Palak', 'Pudina', 'Kothimbir', 'Anar', 'Mirchi', 'Tamate', 'Adark', 'Limbu', 'Kakdi', 'Batate', 'Pyaj'],
  bakery: ['Pav', 'Biscuits', 'Cakes', 'Mahek', 'Khopara biscuit', 'Donuts'],
  plastic_products: ['Carry Bag', 'Food Containers', 'Paper Plates', 'Tea Paper Cup', 'Butter Paper'],
  water_bottles: ['Water Bottles 500ml', 'Water Bottles 1L'],
  milk: ['Gavdi Milk', 'Milk Packets'],
  other: ['Petrol', 'Irfan', 'Rizwan'],
};

export default function ExpensesScreen() {
  const insets = useSafeAreaInsets();
  
  // State for filtering
  const [selectedCategory, setSelectedCategory] = useState<ExpenseCategory | 'all'>('all');
  const [dateFilter, setDateFilter] = useState<{ start?: Date; end?: Date }>({});
  
  // Pagination with filters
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
      dateFilter.start,
      dateFilter.end,
      selectedCategory !== 'all' ? selectedCategory : undefined
    ),
    (doc) => ({
      id: doc.id,
      ...doc.data(),
      date: doc.data().date?.toDate() || new Date(),
    }) as Expense,
    { pageSize: 20 }
  );

  const [refreshing, setRefreshing] = useState(false);
  const [showAddModal, setShowAddModal] = useState(false);
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null);
  const [employees, setEmployees] = useState<any[]>([]);
  const [showItemSuggestions, setShowItemSuggestions] = useState(false);
  const [filteredItemSuggestions, setFilteredItemSuggestions] = useState<string[]>([]);

  const [formData, setFormData] = useState<ExpenseFormData>({
    category: 'other',
    itemName: '',
    description: '',
    amount: 0,
    quantity: undefined,
    unit: undefined,
    linkedEmployeeId: undefined,
    linkedEmployeeName: undefined,
    tag: '',
    date: new Date(),
  });

  // Load employees (smaller dataset)
  const loadEmployees = async () => {
    try {
      const employeesData = await FirestoreService.getEmployees();
      setEmployees(employeesData);
    } catch (error) {
  // ...removed console.error...
      Alert.alert('Error', 'Failed to load employees');
    }
  };

  useEffect(() => {
    loadEmployees();
  }, []);

  // Reset pagination when filters change
  useEffect(() => {
    resetPagination();
  }, [selectedCategory, dateFilter.start, dateFilter.end]);

  const onRefresh = async () => {
    setRefreshing(true);
    await refreshExpenses();
    setRefreshing(false);
  };

  const filteredAndSortedExpenses = expenses
    .filter(expense => {
      // Only show today's expenses
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const expenseDate = new Date(expense.date);
      expenseDate.setHours(0, 0, 0, 0);
      
      if (expenseDate.getTime() !== today.getTime()) {
        return false;
      }

      // Category filter
      if (selectedCategory !== 'all' && expense.category !== selectedCategory) {
        return false;
      }
      
      return true;
    })
    .sort((a, b) => {
      // Always sort by date (most recent first)
      return new Date(b.date).getTime() - new Date(a.date).getTime();
    });

  const getTotalExpenses = () => {
    return filteredAndSortedExpenses.reduce((sum, expense) => sum + expense.amount, 0);
  };

  const getTodayExpenses = () => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    return filteredAndSortedExpenses
      .filter(expense => {
        const expenseDate = new Date(expense.date);
        expenseDate.setHours(0, 0, 0, 0);
        return expenseDate.getTime() === today.getTime();
      })
      .reduce((sum, expense) => sum + expense.amount, 0);
  };

  const getCategoryTotal = (category: ExpenseCategory) => {
    return expenses
      .filter(expense => expense.category === category)
      .reduce((sum, expense) => sum + expense.amount, 0);
  };

  const resetForm = () => {
    setFormData({
      category: 'other',
      itemName: '',
      description: '',
      amount: 0,
      quantity: undefined,
      unit: undefined,
      linkedEmployeeId: undefined,
      linkedEmployeeName: undefined,
      tag: '',
      date: new Date(),
    });
    setEditingExpense(null);
    setShowItemSuggestions(false);
    setFilteredItemSuggestions([]);
  };

  const handleItemNameChange = (text: string) => {
    setFormData({ ...formData, itemName: text });
    
    if (text.length > 0) {
      // Get suggestions for current category
      const suggestions = COMMON_ITEMS[formData.category] || [];
      
      // Filter suggestions based on input
      const filtered = suggestions.filter(item => 
        item.toLowerCase().includes(text.toLowerCase())
      );
      
      setFilteredItemSuggestions(filtered);
      setShowItemSuggestions(filtered.length > 0);
    } else {
      // Show all suggestions when input is empty
      setFilteredItemSuggestions(COMMON_ITEMS[formData.category] || []);
      setShowItemSuggestions(true);
    }
  };

  const selectItemSuggestion = (item: string) => {
    setFormData({ ...formData, itemName: item });
    setShowItemSuggestions(false);
  };

  const handleCategoryChange = (category: ExpenseCategory) => {
    setFormData({ ...formData, category });
    
    // Update suggestions for new category if item name field is focused/active
    if (showItemSuggestions || formData.itemName.length === 0) {
      setFilteredItemSuggestions(COMMON_ITEMS[category] || []);
      if (formData.itemName.length > 0) {
        const filtered = (COMMON_ITEMS[category] || []).filter(item => 
          item.toLowerCase().includes(formData.itemName.toLowerCase())
        );
        setFilteredItemSuggestions(filtered);
      }
    }
  };

  const exportToCSV = async () => {
    try {
      const expensesToExport = filteredAndSortedExpenses;
      
      if (expensesToExport.length === 0) {
        Alert.alert('No Data', 'No expenses to export');
        return;
      }

      let csv = 'Expense Export - Today\n\n';
      csv += `Date: ${new Date().toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}\n`;
      csv += `Total Expenses: ₹${getTotalExpenses().toFixed(2)}\n`;
      csv += `Number of Items: ${expensesToExport.length}\n`;
      csv += `Category Filter: ${selectedCategory === 'all' ? 'All Categories' : EXPENSE_CATEGORIES.find(c => c.value === selectedCategory)?.label}\n`;
      csv += `Exported: ${new Date().toLocaleString()}\n\n`;
      
      csv += 'Date,Category,Item Name,Quantity,Unit,Amount,Description,Linked Employee,Tag\n';
      
      expensesToExport.forEach(expense => {
        const categoryInfo = getCategoryInfo(expense.category);
        const date = new Date(expense.date).toLocaleDateString();
        const quantity = expense.quantity || '';
        const unit = expense.unit || '';
        const linkedEmployee = expense.linkedEmployeeName || '';
        const tag = expense.tag || '';
        csv += `${date},${categoryInfo.label},${expense.itemName},${quantity},${unit},${expense.amount.toFixed(2)},"${expense.description || ''}",${linkedEmployee},${tag}\n`;
      });

      const fileName = `expenses-${Date.now()}.csv`;
      const filePath = `${require('expo-file-system/legacy').documentDirectory}${fileName}`;

      await require('expo-file-system/legacy').writeAsStringAsync(filePath, csv, {
        encoding: require('expo-file-system/legacy').EncodingType.UTF8,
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
  // ...removed console.error...
      Alert.alert('Error', 'Failed to export expenses');
    }
  };

  const openAddModal = () => {
    resetForm();
    setShowAddModal(true);
  };

  const openEditModal = (expense: Expense) => {
    setFormData({
      category: expense.category,
      itemName: expense.itemName,
      description: expense.description || '',
      amount: expense.amount,
      quantity: expense.quantity,
      unit: expense.unit,
      linkedEmployeeId: expense.linkedEmployeeId,
      linkedEmployeeName: expense.linkedEmployeeName,
      tag: expense.tag || '',
      date: expense.date,
    });
    setEditingExpense(expense);
    setShowAddModal(true);
  };

  const closeModal = () => {
    setShowAddModal(false);
    resetForm();
  };

  const handleSave = async () => {
    try {
      await expenseSchema.validate(formData, { abortEarly: false });
      if (editingExpense) {
        await FirestoreService.updateExpense(editingExpense.id, formData);
        Alert.alert('Success', 'Expense updated successfully');
      } else {
        await FirestoreService.addExpense(formData);
        Alert.alert('Success', 'Expense added successfully');
      }
      closeModal();
      await refreshExpenses();
    } catch (error: any) {
      if (error.name === 'ValidationError') {
        Alert.alert('Validation Error', error.errors.join('\n'));
      } else {
  // ...removed console.error...
        Alert.alert('Error', 'Failed to save expense');
      }
    }
  };

  const handleDelete = (expense: Expense) => {
    Alert.alert(
      'Delete Expense',
      `Are you sure you want to delete "${expense.itemName}"?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await FirestoreService.deleteExpense(expense.id);
              Alert.alert('Success', 'Expense deleted successfully');
              await refreshExpenses();
            } catch (error) {
              // ...removed console.error...
              Alert.alert('Error', 'Failed to delete expense');
            }
          },
        },
      ]
    );
  };

  const getCategoryInfo = (category: ExpenseCategory) => {
    return EXPENSE_CATEGORIES.find(cat => cat.value === category) || EXPENSE_CATEGORIES[EXPENSE_CATEGORIES.length - 1];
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
        
        <View style={styles.expenseActions}>
          <TouchableOpacity
            style={styles.actionButton}
            onPress={() => openEditModal(expense)}
          >
            <Ionicons name="pencil" size={18} color="#007AFF" />
          </TouchableOpacity>
          
          <TouchableOpacity
            style={styles.actionButton}
            onPress={() => handleDelete(expense)}
          >
            <Ionicons name="trash" size={18} color="#FF3B30" />
          </TouchableOpacity>
        </View>
      </View>
    );
  };

  // Show initial loading state
  if (expensesLoading && expenses.length === 0) {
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
          <Text style={styles.title}>Expenses</Text>
          <View style={styles.headerActions}>
            <TouchableOpacity 
              style={styles.historyButton} 
              onPress={() => router.push('/expense/history' as any)}
            >
              <Ionicons name="time" size={20} color="#FF9500" />
            </TouchableOpacity>
            <TouchableOpacity 
              style={styles.analyticsButton} 
              onPress={() => router.push('/expense/analytics')}
            >
              <Ionicons name="bar-chart" size={20} color="#007AFF" />
            </TouchableOpacity>
            <TouchableOpacity style={styles.addButton} onPress={openAddModal}>
              <Ionicons name="add" size={24} color="white" />
            </TouchableOpacity>
          </View>
        </View>
      </View>

      {/* Summary Card */}
      <View style={styles.summaryCard}>
        <Text style={styles.summaryTitle}>
          {selectedCategory === 'all' ? "Today's Expenses" : `Today's ${EXPENSE_CATEGORIES.find(c => c.value === selectedCategory)?.label} Expenses`}
        </Text>
        <Text style={styles.summaryAmount}>₹{getTodayExpenses().toFixed(2)}</Text>
        <Text style={styles.summaryDate}>{new Date().toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}</Text>
      </View>

      {/* Filters */}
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

      <FlatList
        data={filteredAndSortedExpenses}
        renderItem={({ item }) => <ExpenseCard expense={item} />}
        keyExtractor={(item) => item.id}
        style={styles.listContainer}
        contentContainerStyle={{ paddingBottom: 80 }}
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
              <Text style={styles.emptyText}>No expenses today</Text>
              <Text style={styles.emptySubtext}>Tap the + button to add your first expense</Text>
            </View>
          ) : null
        }
      />

      {/* Add/Edit Expense Modal */}
      <Modal
        visible={showAddModal}
        animationType="slide"
        presentationStyle="pageSheet"
      >
        <SafeAreaView style={styles.modalContainer}>
          <View style={styles.modalHeader}>
            <TouchableOpacity onPress={closeModal}>
              <Text style={styles.cancelButton}>Cancel</Text>
            </TouchableOpacity>
            <Text style={styles.modalTitle}>
              {editingExpense ? 'Edit Expense' : 'Add Expense'}
            </Text>
            <TouchableOpacity onPress={handleSave}>
              <Text style={styles.saveButton}>Save</Text>
            </TouchableOpacity>
          </View>

          <KeyboardAvoidingView
            style={{ flex: 1 }}
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
            keyboardVerticalOffset={0}
          >
            <ScrollView 
              contentContainerStyle={styles.modalContent}
              keyboardShouldPersistTaps="handled"
            >
            <View style={styles.inputGroup}>
              <Text style={styles.label}>Item Name *</Text>
              <TextInput
                style={styles.input}
                value={formData.itemName}
                onChangeText={handleItemNameChange}
                onFocus={() => {
                  if (formData.itemName.length === 0) {
                    setFilteredItemSuggestions(COMMON_ITEMS[formData.category] || []);
                    setShowItemSuggestions(true);
                  }
                }}
                placeholder="Type or select from suggestions"
              />
              
              {showItemSuggestions && filteredItemSuggestions.length > 0 && (
                <View style={styles.suggestionsContainer}>
                  <ScrollView 
                    horizontal 
                    showsHorizontalScrollIndicator={false}
                    style={styles.suggestionsScroll}
                  >
                    {filteredItemSuggestions.map((item, index) => (
                      <TouchableOpacity
                        key={index}
                        style={styles.suggestionChip}
                        onPress={() => selectItemSuggestion(item)}
                      >
                        <Text style={styles.suggestionText}>{item}</Text>
                      </TouchableOpacity>
                    ))}
                  </ScrollView>
                  <TouchableOpacity
                    style={styles.closeSuggestionsButton}
                    onPress={() => setShowItemSuggestions(false)}
                  >
                    <Ionicons name="close-circle" size={20} color="#8e8e93" />
                  </TouchableOpacity>
                </View>
              )}
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.label}>Category *</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.categorySelector}>
                {EXPENSE_CATEGORIES.map((category) => (
                  <TouchableOpacity
                    key={category.value}
                    style={[
                      styles.categoryButton,
                      formData.category === category.value && styles.categoryButtonActive,
                      { borderColor: category.color }
                    ]}
                    onPress={() => handleCategoryChange(category.value)}
                  >
                    <Ionicons name={category.icon} size={20} color={formData.category === category.value ? 'white' : category.color} />
                    <Text style={[
                      styles.categoryButtonText,
                      { color: formData.category === category.value ? 'white' : category.color }
                    ]}>
                      {category.label}
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.label}>Amount *</Text>
              <TextInput
                style={styles.input}
                value={formData.amount > 0 ? formData.amount.toString() : ''}
                onChangeText={(text) => setFormData({ ...formData, amount: parseFloat(text) || 0 })}
                placeholder="Enter amount"
                keyboardType="decimal-pad"
              />
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.label}>Quantity & Unit (Optional)</Text>
              <View style={styles.quantityRow}>
                <TextInput
                  style={[styles.input, styles.quantityInput]}
                  value={formData.quantity ? formData.quantity.toString() : ''}
                  onChangeText={(text) => setFormData({ ...formData, quantity: parseFloat(text) || undefined })}
                  placeholder="Qty"
                  keyboardType="decimal-pad"
                />
                <View style={styles.unitPicker}>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                    {['kg', 'gram', 'pieces', 'liters', 'other'].map((unit) => (
                      <TouchableOpacity
                        key={unit}
                        style={[
                          styles.unitButton,
                          formData.unit === unit && styles.unitButtonActive
                        ]}
                        onPress={() => setFormData({ ...formData, unit: unit as any })}
                      >
                        <Text style={[
                          styles.unitButtonText,
                          formData.unit === unit && styles.unitButtonTextActive
                        ]}>
                          {unit}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </ScrollView>
                </View>
              </View>
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.label}>Link to Employee (Optional)</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.employeeSelector}>
                <TouchableOpacity
                  style={[
                    styles.employeeButton,
                    !formData.linkedEmployeeId && styles.employeeButtonActive
                  ]}
                  onPress={() => setFormData({ ...formData, linkedEmployeeId: undefined, linkedEmployeeName: undefined })}
                >
                  <Text style={[
                    styles.employeeButtonText,
                    !formData.linkedEmployeeId && styles.employeeButtonTextActive
                  ]}>
                    None
                  </Text>
                </TouchableOpacity>
                {employees.map((employee) => (
                  <TouchableOpacity
                    key={employee.id}
                    style={[
                      styles.employeeButton,
                      formData.linkedEmployeeId === employee.id && styles.employeeButtonActive
                    ]}
                    onPress={() => setFormData({ 
                      ...formData, 
                      linkedEmployeeId: employee.id,
                      linkedEmployeeName: employee.name 
                    })}
                  >
                    <Text style={[
                      styles.employeeButtonText,
                      formData.linkedEmployeeId === employee.id && styles.employeeButtonTextActive
                    ]}>
                      {employee.name}
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.label}>Tag / Note (Optional)</Text>
              <TextInput
                style={styles.input}
                value={formData.tag}
                onChangeText={(text) => setFormData({ ...formData, tag: text })}
                placeholder="e.g., Urgent, Weekly, etc."
              />
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.label}>Description</Text>
              <TextInput
                style={[styles.input, styles.textArea]}
                value={formData.description}
                onChangeText={(text) => setFormData({ ...formData, description: text })}
                placeholder="Enter description (optional)"
                multiline
                numberOfLines={3}
              />
            </View>
          </ScrollView>
          </KeyboardAvoidingView>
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
  headerWrapper: {
    backgroundColor: '#ffffff',
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 24,
    paddingVertical: 20,
    backgroundColor: '#ffffff',
  },
  title: {
    fontSize: 28,
    fontWeight: '700',
    color: '#1a1a1a',
    letterSpacing: -0.5,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  historyButton: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: '#f5f5f5',
    justifyContent: 'center',
    alignItems: 'center',
  },
  analyticsButton: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: '#f5f5f5',
    justifyContent: 'center',
    alignItems: 'center',
  },
  addButton: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: '#007AFF',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#007AFF',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 3,
  },
  summaryCard: {
    backgroundColor: '#ffffff',
    marginHorizontal: 24,
    marginTop: 16,
    marginBottom: 0,
    padding: 20,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#f0f0f0',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1,
  },
  summaryTitle: {
    fontSize: 16,
    color: '#666666',
    marginBottom: 8,
    fontWeight: '500',
  },
  summaryAmount: {
    fontSize: 32,
    fontWeight: '700',
    color: '#FF3B30',
    letterSpacing: -0.5,
  },
  summaryDate: {
    fontSize: 12,
    color: '#999999',
    marginTop: 4,
  },
  filterContainer: {
    paddingHorizontal: 24,
    paddingVertical: 16,
  },
  filterButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: '#f5f5f5',
    borderWidth: 1,
    borderColor: '#e5e5e5',
    marginRight: 10,
    gap: 5,
  },
  filterButtonActive: {
    backgroundColor: '#007AFF',
    borderColor: '#007AFF',
  },
  filterButtonText: {
    fontSize: 14,
    color: '#666666',
    fontWeight: '500',
  },
  filterButtonTextActive: {
    color: 'white',
  },
  listContainer: {
    flex: 1,
    padding: 24,
    paddingTop: 16,
  },
  expenseCard: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 20,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#f0f0f0',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1,
  },
  expenseHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 15,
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
    fontWeight: '600',
    color: '#1a1a1a',
    marginBottom: 4,
  },
  categoryName: {
    fontSize: 14,
    color: '#666666',
    marginBottom: 4,
    fontWeight: '500',
  },
  description: {
    fontSize: 14,
    color: '#666666',
    marginBottom: 4,
  },
  date: {
    fontSize: 12,
    color: '#999999',
  },
  expenseAmount: {
    alignItems: 'flex-end',
  },
  amount: {
    fontSize: 20,
    fontWeight: '600',
    color: '#FF3B30',
  },
  expenseActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 8,
  },
  actionButton: {
    width: 32,
    height: 32,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#f5f5f5',
  },
  emptyContainer: {
    alignItems: 'center',
    paddingVertical: 80,
  },
  emptyText: {
    fontSize: 18,
    fontWeight: '600',
    color: '#666666',
    marginTop: 16,
  },
  emptySubtext: {
    fontSize: 14,
    color: '#999999',
    marginTop: 8,
    textAlign: 'center',
    maxWidth: 280,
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
    flexGrow: 1,
    padding: 24,
    paddingBottom: Platform.OS === 'android' ? 150 : 24,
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
  input: {
    borderWidth: 1,
    borderColor: '#e5e5e5',
    borderRadius: 12,
    padding: 16,
    fontSize: 16,
    backgroundColor: '#ffffff',
    color: '#1a1a1a',
  },
  textArea: {
    height: 100,
    textAlignVertical: 'top',
  },
  categorySelector: {
    marginBottom: 10,
  },
  categoryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 20,
    backgroundColor: 'white',
    borderWidth: 1,
    borderColor: '#ddd',
    marginRight: 10,
    gap: 5,
  },
  categoryButtonActive: {
    backgroundColor: '#007AFF',
    borderColor: '#007AFF',
  },
  categoryButtonText: {
    fontSize: 14,
    fontWeight: '600',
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
  quantityRow: {
    flexDirection: 'row',
    gap: 10,
  },
  quantityInput: {
    flex: 1,
  },
  unitPicker: {
    flex: 2,
  },
  unitButton: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    backgroundColor: '#f5f5f5',
    borderWidth: 1,
    borderColor: '#e5e5e5',
    marginRight: 8,
  },
  unitButtonActive: {
    backgroundColor: '#007AFF',
    borderColor: '#007AFF',
  },
  unitButtonText: {
    fontSize: 13,
    color: '#666666',
    fontWeight: '500',
  },
  unitButtonTextActive: {
    color: 'white',
  },
  employeeSelector: {
    marginBottom: 10,
  },
  employeeButton: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 8,
    backgroundColor: '#f5f5f5',
    borderWidth: 1,
    borderColor: '#e5e5e5',
    marginRight: 10,
  },
  employeeButtonActive: {
    backgroundColor: '#5856D6',
    borderColor: '#5856D6',
  },
  employeeButtonText: {
    fontSize: 14,
    color: '#666666',
    fontWeight: '500',
  },
  employeeButtonTextActive: {
    color: 'white',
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
  suggestionsContainer: {
    marginTop: 8,
    backgroundColor: '#ffffff',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#e5e5e5',
    padding: 12,
    maxHeight: 120,
  },
  suggestionsScroll: {
    flexGrow: 0,
  },
  suggestionChip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 16,
    backgroundColor: '#007AFF',
    marginRight: 8,
    borderWidth: 1,
    borderColor: '#007AFF',
  },
  suggestionText: {
    fontSize: 14,
    color: '#ffffff',
    fontWeight: '500',
  },
  closeSuggestionsButton: {
    position: 'absolute',
    top: 8,
    right: 8,
    padding: 4,
  },
});
