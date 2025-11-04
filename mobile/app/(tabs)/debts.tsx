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
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import * as yup from 'yup';
import { usePagination } from '../../hooks/use-pagination';
import { FirestoreService } from '../../services/firestore';
import { createCustomersQuery } from '../../services/paginationQueries';
import { Customer, CustomerFormData, Debt, DebtFormData, Payment } from '../../types';

// Validation schemas
const customerSchema = yup.object().shape({
  name: yup.string()
    .required('Name is required')
    .min(2, 'Name must be at least 2 characters')
    .max(100, 'Name is too long')
    .matches(/^[a-zA-Z\s]+$/, 'Name can only contain letters'),
  contact: yup.string()
    .required('Contact is required')
    .min(10, 'Contact must be at least 10 characters')
    .max(30, 'Contact is too long'),
  startDate: yup.date().required('Start date is required'),
  notes: yup.string().max(200, 'Notes are too long'),
});

const debtSchema = yup.object().shape({
  customerId: yup.string().required(),
  amount: yup.number().required('Amount is required').moreThan(0, 'Amount must be greater than 0'),
  description: yup.string().required('Description is required').min(2).max(100),
  date: yup.date().required('Date is required'),
});

const paymentSchema = yup.object().shape({
  customerId: yup.string().required(),
  amount: yup.number().required('Amount is required').moreThan(0, 'Amount must be greater than 0'),
  description: yup.string().required('Description is required').min(2).max(100),
});

export default function DebtsScreen() {
  // Status filter state (restored)
  const [filterStatus, setFilterStatus] = useState<'all' | 'active' | 'cleared' | 'surplus'>('all');
  const insets = useSafeAreaInsets();
  
  // Pagination hooks
  const {
    data: customers,
    loading: customersLoading,
    hasMore: hasMoreCustomers,
    loadMore: loadMoreCustomers,
    refresh: refreshCustomers,
  } = usePagination<Customer>(
    (lastDoc) => createCustomersQuery(20, lastDoc),
    (doc) => ({
      id: doc.id,
      ...doc.data(),
      startDate: doc.data().startDate?.toDate() || new Date(),
    }) as Customer,
    { pageSize: 20 }
  );

  const [debts, setDebts] = useState<Debt[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [showCustomerModal, setShowCustomerModal] = useState(false);
  const [showDebtModal, setShowDebtModal] = useState(false);
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);

  const [customerFormData, setCustomerFormData] = useState<CustomerFormData>({
    name: '',
    contact: '',
    startDate: new Date(),
    notes: '',
  });

  const [debtFormData, setDebtFormData] = useState<DebtFormData>({
    customerId: '',
    amount: 0,
    description: '',
    date: new Date(),
  });

  const [paymentData, setPaymentData] = useState({
    customerId: '',
    amount: 0,
    description: '',
  });

  // Load debts and payments (smaller datasets, can load all for now)
  const loadDebtsAndPayments = async () => {
    try {
      const [debtsData, paymentsData] = await Promise.all([
        FirestoreService.getDebts(),
        FirestoreService.getPayments(),
      ]);
      
      setDebts(debtsData);
      setPayments(paymentsData);
    } catch (error) {
  // ...removed console.error...
      Alert.alert('Error', 'Failed to load data');
    }
  };

  useEffect(() => {
    loadDebtsAndPayments();
  }, []);

  const onRefresh = async () => {
    setRefreshing(true);
    await Promise.all([
      refreshCustomers(),
      loadDebtsAndPayments()
    ]);
    setRefreshing(false);
  };


  const filteredCustomers = customers.filter(customer => {
    // Status filter
    if (filterStatus !== 'all' && customer.status !== filterStatus) {
      return false;
    }
    return true;
  });

  const getCustomerDebts = (customerId: string) => {
    return debts.filter(debt => debt.customerId === customerId);
  };

  const getCustomerPayments = (customerId: string) => {
    return payments.filter(payment => payment.customerId === customerId);
  };

  const resetCustomerForm = () => {
    setCustomerFormData({
      name: '',
      contact: '',
      startDate: new Date(),
      notes: '',
    });
    setSelectedCustomer(null);
  };

  const resetDebtForm = () => {
    setDebtFormData({
      customerId: '',
      amount: 0,
      description: '',
      date: new Date(),
    });
  };

  const resetPaymentForm = () => {
    setPaymentData({
      customerId: '',
      amount: 0,
      description: '',
    });
  };


  const openCustomerModal = () => {
    resetCustomerForm();
    setShowCustomerModal(true);
  };

  const openEditCustomerModal = (customer: Customer) => {
    setCustomerFormData({
      name: customer.name,
      contact: customer.contact,
      startDate: customer.startDate,
      notes: customer.notes || '',
    });
    setSelectedCustomer(customer);
    setShowCustomerModal(true);
  };

  const openDebtModal = (customer: Customer) => {
    setDebtFormData({
      customerId: customer.id,
      amount: 0,
      description: '',
      date: new Date(),
    });
    setShowDebtModal(true);
  };

  const openPaymentModal = (customer: Customer) => {
    setPaymentData({
      customerId: customer.id,
      amount: 0,
      description: '',
    });
    setShowPaymentModal(true);
  };

  const handleSaveCustomer = async () => {
    try {
      await customerSchema.validate(customerFormData, { abortEarly: false });
      if (selectedCustomer) {
        await FirestoreService.updateCustomer(selectedCustomer.id, customerFormData);
        Alert.alert('Success', 'Customer updated successfully');
      } else {
        await FirestoreService.createCustomer(customerFormData);
        Alert.alert('Success', 'Customer added successfully');
      }
      setShowCustomerModal(false);
      resetCustomerForm();
      await Promise.all([
        refreshCustomers(),
        loadDebtsAndPayments()
      ]);
    } catch (error: any) {
      if (error.name === 'ValidationError') {
        Alert.alert('Validation Error', error.errors.join('\n'));
      } else {
  // ...removed console.error...
        Alert.alert('Error', 'Failed to save customer');
      }
    }
  };

  const handleAddDebt = async () => {
    try {
      await debtSchema.validate(debtFormData, { abortEarly: false });
      await FirestoreService.addDebt(debtFormData);
      Alert.alert('Success', 'Debt added successfully');
      setShowDebtModal(false);
      resetDebtForm();
      await loadDebtsAndPayments();
    } catch (error: any) {
      if (error.name === 'ValidationError') {
        Alert.alert('Validation Error', error.errors.join('\n'));
      } else {
  // ...removed console.error...
        Alert.alert('Error', 'Failed to add debt');
      }
    }
  };

  const handleRecordPayment = async () => {
    try {
      await paymentSchema.validate(paymentData, { abortEarly: false });
      await FirestoreService.recordPayment(
        paymentData.customerId,
        paymentData.amount,
        paymentData.description
      );
      Alert.alert('Success', 'Payment recorded successfully');
      setShowPaymentModal(false);
      resetPaymentForm();
      await loadDebtsAndPayments();
    } catch (error: any) {
      if (error.name === 'ValidationError') {
        Alert.alert('Validation Error', error.errors.join('\n'));
      } else {
  // ...removed console.error...
        Alert.alert('Error', 'Failed to record payment');
      }
    }
  };

  const handleDeleteCustomer = (customer: Customer) => {
    Alert.alert(
      'Delete Customer',
      `Are you sure you want to delete ${customer.name}? This will also delete all associated debts.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await FirestoreService.deleteCustomer(customer.id);
              Alert.alert('Success', 'Customer deleted successfully');
              await Promise.all([
                refreshCustomers(),
                loadDebtsAndPayments()
              ]);
            } catch (error) {
              // ...removed console.error...
              Alert.alert('Error', 'Failed to delete customer');
            }
          },
        },
      ]
    );
  };

  const generateQuickBill = async (customer: Customer) => {
    try {
      const customerDebts = getCustomerDebts(customer.id);
      const customerPayments = getCustomerPayments(customer.id);
      const totalDebt = customerDebts.reduce((sum, debt) => sum + debt.amount, 0);
      const totalPaid = customerPayments.reduce((sum, payment) => sum + payment.amount, 0);
      
      // Navigate to customer details for full bill options
      router.push({
        pathname: '/debt/[id]',
        params: { id: customer.id }
      });
      
      // Show info that they can print from details page
      setTimeout(() => {
        Alert.alert(
          'Generate Bill',
          'Tap the printer icon in the top right to generate and share a bill for this customer.',
          [{ text: 'OK' }]
        );
      }, 500);
    } catch (error) {
  // ...removed console.error...
    }
  };

  const CustomerCard = ({ customer }: { customer: Customer }) => {
    const customerDebts = getCustomerDebts(customer.id);
    const customerPayments = getCustomerPayments(customer.id);
    
    return (
      <TouchableOpacity 
        style={styles.customerCard}
        onPress={() => router.push({
          pathname: '/debt/[id]',
          params: { id: customer.id }
        })}
        activeOpacity={0.7}
      >
        <View style={styles.customerHeader}>
          <View style={styles.customerInfo}>
            <Text style={styles.customerName}>{customer.name}</Text>
            <Text style={styles.customerContact}>📞 {customer.contact}</Text>
            <View style={styles.statusContainer}>
              <View style={[
                styles.statusBadge,
                { backgroundColor: 
                  customer.status === 'active' ? '#FF9500' : 
                  customer.status === 'surplus' ? '#007AFF' : '#34C759' 
                }
              ]}>
                <Text style={styles.statusText}>
                  {customer.status === 'active' ? 'Active' : 
                   customer.status === 'surplus' ? 'Surplus' : 'Cleared'}
                </Text>
              </View>
            </View>
          </View>
          
          <View style={styles.customerActions}>
            <TouchableOpacity
              style={[styles.actionButton, { backgroundColor: '#f5f5f5' }]}
              onPress={(e) => {
                e.stopPropagation();
                generateQuickBill(customer);
              }}
            >
              <Ionicons name="print" size={16} color="#666666" />
            </TouchableOpacity>
            
            <TouchableOpacity
              style={[styles.actionButton, { backgroundColor: '#f5f5f5' }]}
              onPress={(e) => {
                e.stopPropagation();
                openEditCustomerModal(customer);
              }}
            >
              <Ionicons name="pencil" size={16} color="#666666" />
            </TouchableOpacity>
            
            <TouchableOpacity
              style={[styles.actionButton, { backgroundColor: '#f5f5f5' }]}
              onPress={(e) => {
                e.stopPropagation();
                handleDeleteCustomer(customer);
              }}
            >
              <Ionicons name="trash" size={16} color="#FF3B30" />
            </TouchableOpacity>
          </View>
        </View>

        <View style={styles.customerStats}>
          <View style={styles.statItem}>
            <Text style={styles.statLabel}>Total Owed</Text>
            <Text style={[styles.statValue, { color: customer.totalOwed > 0 ? '#FF3B30' : '#666666' }]}>
              ₹{customer.totalOwed.toFixed(2)}
            </Text>
          </View>
          
          {customer.surplus > 0 && (
            <View style={styles.statItem}>
              <Text style={styles.statLabel}>Surplus</Text>
              <Text style={[styles.statValue, { color: '#34C759' }]}>
                ₹{customer.surplus.toFixed(2)}
              </Text>
            </View>
          )}
          
          <View style={styles.statItem}>
            <Text style={styles.statLabel}>Debts</Text>
            <Text style={styles.statValue}>{customerDebts.length}</Text>
          </View>
          
          <View style={styles.statItem}>
            <Text style={styles.statLabel}>Payments</Text>
            <Text style={styles.statValue}>{customerPayments.length}</Text>
          </View>
        </View>

        <View style={styles.customerActions}>
          <TouchableOpacity
            style={[styles.actionButton, styles.addDebtButton]}
            onPress={() => openDebtModal(customer)}
          >
            <Ionicons name="add-circle" size={20} color="white" />
          </TouchableOpacity>
          
          <TouchableOpacity
            style={[styles.actionButton, styles.recordPaymentButton]}
            onPress={() => openPaymentModal(customer)}
          >
            <Ionicons name="card" size={20} color="white" />
          </TouchableOpacity>
        </View>
      </TouchableOpacity>
    );
  };

  const renderCustomer = ({ item }: { item: Customer }) => (
    <CustomerCard customer={item} />
  );

  // Show initial loading state
  if (customersLoading && customers.length === 0) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#007aff" />
          <Text style={styles.loadingText}>Loading customers...</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={[styles.headerWrapper, { marginTop: -insets.top, paddingTop: insets.top }]}>
        <View style={styles.header}>
          <Text style={styles.title}>Debt Manager</Text>
          <View style={styles.headerActions}>
            <TouchableOpacity 
              style={styles.summaryButton} 
              onPress={() => router.push('/debt/history')}
            >
              <Ionicons name="time" size={20} color="#FF9500" />
            </TouchableOpacity>
            <TouchableOpacity 
              style={styles.summaryButton} 
              onPress={() => router.push('/debt/summary')}
            >
              <Ionicons name="bar-chart" size={20} color="#007AFF" />
            </TouchableOpacity>
            <TouchableOpacity style={styles.addButton} onPress={openCustomerModal}>
              <Ionicons name="add" size={24} color="white" />
            </TouchableOpacity>
          </View>
        </View>
      </View>

      <View style={styles.filterContainer}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.filterScroll}>
          <View style={styles.filterRow}>
            <Text style={styles.filterLabel}>Status:</Text>
            <TouchableOpacity
              style={[styles.filterButton, filterStatus === 'all' && styles.filterButtonActive]}
              onPress={() => setFilterStatus('all')}
            >
              <Text style={[styles.filterButtonText, filterStatus === 'all' && styles.filterButtonTextActive]}>
                All
              </Text>
            </TouchableOpacity>
            
            <TouchableOpacity
              style={[styles.filterButton, filterStatus === 'active' && styles.filterButtonActive]}
              onPress={() => setFilterStatus('active')}
            >
              <Text style={[styles.filterButtonText, filterStatus === 'active' && styles.filterButtonTextActive]}>
                Active
              </Text>
            </TouchableOpacity>
            
            <TouchableOpacity
              style={[styles.filterButton, filterStatus === 'cleared' && styles.filterButtonActive]}
              onPress={() => setFilterStatus('cleared')}
            >
              <Text style={[styles.filterButtonText, filterStatus === 'cleared' && styles.filterButtonTextActive]}>
                Cleared
              </Text>
            </TouchableOpacity>
            
            <TouchableOpacity
              style={[styles.filterButton, filterStatus === 'surplus' && styles.filterButtonActive]}
              onPress={() => setFilterStatus('surplus')}
            >
              <Text style={[styles.filterButtonText, filterStatus === 'surplus' && styles.filterButtonTextActive]}>
                Surplus
              </Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </View>


      <FlatList
        data={filteredCustomers}
        renderItem={renderCustomer}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContainer}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
        onEndReached={() => {
          if (!customersLoading && hasMoreCustomers) {
            loadMoreCustomers();
          }
        }}
        onEndReachedThreshold={0.5}
        ListFooterComponent={() => 
          customersLoading && customers.length > 0 ? (
            <View style={styles.loadingFooter}>
              <ActivityIndicator size="small" color="#007aff" />
              <Text style={styles.loadingText}>Loading more...</Text>
            </View>
          ) : null
        }
        ListEmptyComponent={
          !customersLoading ? (
            <View style={styles.emptyContainer}>
              <Ionicons name="card" size={64} color="#ccc" />
              <Text style={styles.emptyText}>No customers found</Text>
              <Text style={styles.emptySubtext}>Tap the + button to add your first customer</Text>
            </View>
          ) : null
        }
      />

      {/* Customer Modal */}
      <Modal
        visible={showCustomerModal}
        animationType="slide"
        presentationStyle="pageSheet"
      >
        <SafeAreaView style={styles.modalContainer}>
          <KeyboardAvoidingView
            style={{ flex: 1 }}
            behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
            keyboardVerticalOffset={0}
          >
            <View style={styles.modalHeader}>
              <TouchableOpacity onPress={() => setShowCustomerModal(false)}>
                <Text style={styles.cancelButton}>Cancel</Text>
              </TouchableOpacity>
              <Text style={styles.modalTitle}>
                {selectedCustomer ? 'Edit Customer' : 'Add Customer'}
              </Text>
              <TouchableOpacity onPress={handleSaveCustomer}>
                <Text style={styles.saveButton}>Save</Text>
              </TouchableOpacity>
            </View>

            <ScrollView contentContainerStyle={styles.modalContent}>
            <View style={styles.inputGroup}>
              <Text style={styles.label}>Name *</Text>
              <TextInput
                style={styles.input}
                value={customerFormData.name}
                onChangeText={(text) => setCustomerFormData({ ...customerFormData, name: text })}
                placeholder="Enter customer name"
              />
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.label}>Contact *</Text>
              <TextInput
                style={styles.input}
                value={customerFormData.contact}
                onChangeText={(text) => setCustomerFormData({ ...customerFormData, contact: text })}
                placeholder="Enter contact information"
              />
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.label}>Notes</Text>
              <TextInput
                style={[styles.input, styles.textArea]}
                value={customerFormData.notes}
                onChangeText={(text) => setCustomerFormData({ ...customerFormData, notes: text })}
                placeholder="Enter any notes about this customer"
                multiline
                numberOfLines={4}
              />
            </View>
          </ScrollView>
          </KeyboardAvoidingView>
        </SafeAreaView>
      </Modal>

      {/* Add Debt Modal */}
      <Modal
        visible={showDebtModal}
        animationType="slide"
        presentationStyle="pageSheet"
      >
        <SafeAreaView style={styles.modalContainer}>
          <KeyboardAvoidingView
            style={{ flex: 1 }}
            behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
            keyboardVerticalOffset={0}
          >
            <View style={styles.modalHeader}>
              <TouchableOpacity onPress={() => setShowDebtModal(false)}>
                <Text style={styles.cancelButton}>Cancel</Text>
              </TouchableOpacity>
              <Text style={styles.modalTitle}>Add Debt</Text>
              <TouchableOpacity onPress={handleAddDebt}>
                <Text style={styles.saveButton}>Save</Text>
              </TouchableOpacity>
            </View>

            <ScrollView contentContainerStyle={styles.modalContent}>
            <View style={styles.inputGroup}>
              <Text style={styles.label}>Amount *</Text>
              <TextInput
                style={styles.input}
                value={debtFormData.amount > 0 ? debtFormData.amount.toString() : ''}
                onChangeText={(text) => setDebtFormData({ ...debtFormData, amount: parseFloat(text) || 0 })}
                placeholder="Enter debt amount"
                keyboardType="numeric"
              />
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.label}>Description *</Text>
              <TextInput
                style={[styles.input, styles.textArea]}
                value={debtFormData.description}
                onChangeText={(text) => setDebtFormData({ ...debtFormData, description: text })}
                placeholder="Enter debt description"
                multiline
                numberOfLines={3}
              />
            </View>
          </ScrollView>
          </KeyboardAvoidingView>
        </SafeAreaView>
      </Modal>

      {/* Record Payment Modal */}
      <Modal
        visible={showPaymentModal}
        animationType="slide"
        presentationStyle="pageSheet"
      >
        <SafeAreaView style={styles.modalContainer}>
          <KeyboardAvoidingView
            style={{ flex: 1 }}
            behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
            keyboardVerticalOffset={0}
          >
            <View style={styles.modalHeader}>
              <TouchableOpacity onPress={() => setShowPaymentModal(false)}>
                <Text style={styles.cancelButton}>Cancel</Text>
              </TouchableOpacity>
              <Text style={styles.modalTitle}>Record Payment</Text>
              <TouchableOpacity onPress={handleRecordPayment}>
                <Text style={styles.saveButton}>Save</Text>
              </TouchableOpacity>
            </View>

            <ScrollView contentContainerStyle={styles.modalContent}>
            <View style={styles.inputGroup}>
              <Text style={styles.label}>Amount *</Text>
              <TextInput
                style={styles.input}
                value={paymentData.amount > 0 ? paymentData.amount.toString() : ''}
                onChangeText={(text) => setPaymentData({ ...paymentData, amount: parseFloat(text) || 0 })}
                placeholder="Enter payment amount"
                keyboardType="numeric"
              />
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.label}>Description *</Text>
              <TextInput
                style={[styles.input, styles.textArea]}
                value={paymentData.description}
                onChangeText={(text) => setPaymentData({ ...paymentData, description: text })}
                placeholder="Enter payment description"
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
    backgroundColor: '#f8f9fa',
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
  summaryButton: {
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
  filterContainer: {
    backgroundColor: '#ffffff',
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  filterScroll: {
    paddingHorizontal: 24,
    paddingVertical: 16,
  },
  filterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  filterLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#666666',
    marginRight: 8,
  },
  filterButton: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: '#f5f5f5',
    borderWidth: 1,
    borderColor: '#e5e5e5',
  },
  filterButtonActive: {
    backgroundColor: '#007AFF',
    borderColor: '#007AFF',
  },
  filterButtonText: {
    fontSize: 14,
    fontWeight: '500',
    color: '#666666',
  },
  filterButtonTextActive: {
    color: '#ffffff',
  },
  listContainer: {
    padding: 24,
    paddingTop: 16,
  },
  customerCard: {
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
  customerHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 16,
  },
  customerInfo: {
    flex: 1,
  },
  customerName: {
    fontSize: 18,
    fontWeight: '600',
    color: '#1a1a1a',
    marginBottom: 4,
  },
  customerContact: {
    fontSize: 14,
    color: '#666666',
    marginBottom: 8,
  },
  statusContainer: {
    alignSelf: 'flex-start',
  },
  statusBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    alignSelf: 'flex-start',
  },
  statusText: {
    fontSize: 12,
    fontWeight: '500',
    color: '#ffffff',
  },
  customerActions: {
    flexDirection: 'row',
    gap: 8,
  },
  actionButton: {
    width: 48,
    height: 48,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  addDebtButton: {
    backgroundColor: '#FF9500',
    shadowColor: '#FF9500',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
    elevation: 3,
  },
  recordPaymentButton: {
    backgroundColor: '#34C759',
    shadowColor: '#34C759',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
    elevation: 3,
  },
  actionButtonText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '600',
  },
  customerStats: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingVertical: 16,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: '#f5f5f5',
    marginBottom: 16,
  },
  statItem: {
    alignItems: 'center',
    minWidth: 60,
  },
  statLabel: {
    fontSize: 12,
    color: '#666666',
    marginBottom: 4,
    fontWeight: '500',
  },
  statValue: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1a1a1a',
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
    flex: 1,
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
  helperText: {
    fontSize: 12,
    color: '#999999',
    marginTop: 6,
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
