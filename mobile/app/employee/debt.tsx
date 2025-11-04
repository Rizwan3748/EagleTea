import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useLayoutEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { FirestoreService } from '../../services/firestore';
import { Employee, EmployeeTransaction } from '../../types';

EmployeeDebtScreen.options = { headerShown: false };

export default function EmployeeDebtScreen() {
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();
  const { employeeId } = useLocalSearchParams<{ employeeId: string }>();
  const [employee, setEmployee] = useState<Employee | null>(null);

  useLayoutEffect(() => {
    navigation.setOptions({
      headerShown: false,
    });
  }, [navigation]);
  const [totalDebt, setTotalDebt] = useState(0);
  const [transactions, setTransactions] = useState<EmployeeTransaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [paymentAmount, setPaymentAmount] = useState(0);
  const [paymentDescription, setPaymentDescription] = useState('');

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      setLoading(true);
      const [employeeData, debt, allTransactions] = await Promise.all([
        FirestoreService.getEmployee(employeeId),
        FirestoreService.calculateEmployeeDebt(employeeId),
        FirestoreService.getEmployeeTransactions(employeeId)
      ]);
      
      setEmployee(employeeData);
      setTotalDebt(debt);
      // Filter only debt-related transactions
      setTransactions(allTransactions.filter(t => t.debtImpact !== 0));
    } catch (error) {
  // ...removed console.error...
      Alert.alert('Error', 'Failed to load employee debt data');
    } finally {
      setLoading(false);
    }
  };

  const handleRecordPayment = async () => {
    if (paymentAmount <= 0) {
      Alert.alert('Error', 'Please enter a valid payment amount');
      return;
    }

    if (!paymentDescription.trim()) {
      Alert.alert('Error', 'Please enter a payment description');
      return;
    }

    if (paymentAmount > totalDebt) {
      Alert.alert('Error', `Payment cannot exceed debt of ₹${totalDebt.toLocaleString('en-IN')}`);
      return;
    }

    try {
      await FirestoreService.recordEmployeeDebtPayment(
        employeeId,
        paymentAmount,
        paymentDescription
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

  const formatCurrency = (amount: number) => {
    return `₹${amount.toLocaleString('en-IN')}`;
  };

  const getTransactionIcon = (type: string) => {
    switch (type) {
      case 'advance':
        return 'arrow-up-circle';
      case 'salary_payment':
        return 'cash';
      case 'debt_payment':
        return 'arrow-down-circle';
      default:
        return 'ellipse';
    }
  };

  const getTransactionColor = (debtImpact: number) => {
    return debtImpact > 0 ? '#FF3B30' : '#34C759';
  };

  const getTransactionLabel = (type: string, debtImpact: number) => {
    if (debtImpact > 0) {
      return type === 'advance' ? 'Advance Given' : 'Debt Increased';
    } else {
      return type === 'debt_payment' ? 'Debt Payment Received' : 'Debt Deduction from Salary';
    }
  };

  const renderTransaction = (transaction: EmployeeTransaction) => {
    const isIncrease = transaction.debtImpact > 0;
    
    return (
      <View key={transaction.id} style={styles.transactionCard}>
        <View style={styles.transactionHeader}>
          <View style={styles.transactionLeft}>
            <Ionicons 
              name={getTransactionIcon(transaction.type)} 
              size={24} 
              color={getTransactionColor(transaction.debtImpact)} 
            />
            <View style={styles.transactionInfo}>
              <Text style={styles.transactionType}>
                {getTransactionLabel(transaction.type, transaction.debtImpact)}
              </Text>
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
            <Text style={[styles.transactionAmount, { color: getTransactionColor(transaction.debtImpact) }]}>
              {isIncrease ? '+' : '-'}{formatCurrency(Math.abs(transaction.debtImpact))}
            </Text>
          </View>
        </View>
        {transaction.description && (
          <Text style={styles.transactionDescription}>{transaction.description}</Text>
        )}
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

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      <StatusBar barStyle="dark-content" backgroundColor="#FFFFFF" />
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <Ionicons name="chevron-back" size={24} color="#007AFF" />
        </TouchableOpacity>
        <View style={styles.headerInfo}>
          <Text style={styles.headerTitle}>{employee.name}</Text>
          <Text style={styles.headerSubtitle}>Debt Management</Text>
        </View>
        <View style={styles.placeholder} />
      </View>

      <ScrollView style={styles.content}>
        {/* Debt Summary Card */}
        <View style={[styles.debtCard, totalDebt > 0 ? styles.debtCardDanger : styles.debtCardClear]}>
          <View style={styles.debtHeader}>
            <Ionicons 
              name={totalDebt > 0 ? "warning" : "checkmark-circle"} 
              size={48} 
              color={totalDebt > 0 ? "#FF3B30" : "#34C759"} 
            />
            <View style={styles.debtInfo}>
              <Text style={styles.debtLabel}>
                {totalDebt > 0 ? 'Total Debt' : 'No Outstanding Debt'}
              </Text>
              <Text style={[styles.debtAmount, { color: totalDebt > 0 ? '#FF3B30' : '#34C759' }]}>
                {formatCurrency(totalDebt)}
              </Text>
            </View>
          </View>

          {totalDebt > 0 && (
            <>
              <View style={styles.divider} />
              <Text style={styles.debtNote}>
                This is the total amount the employee owes from advances given.
              </Text>
              <TouchableOpacity
                style={styles.collectButton}
                onPress={() => {
                  setPaymentAmount(0);
                  setPaymentDescription('');
                  setShowPaymentModal(true);
                }}
              >
                <Ionicons name="arrow-down-circle" size={20} color="#FFFFFF" />
                <Text style={styles.collectButtonText}>Collect Payment from Employee</Text>
              </TouchableOpacity>
            </>
          )}
        </View>

        {/* Transaction History */}
        <View style={styles.historySection}>
          <Text style={styles.sectionTitle}>Debt Transaction History</Text>
          {transactions.length === 0 ? (
            <View style={styles.emptyState}>
              <Ionicons name="list" size={64} color="#C7C7CC" />
              <Text style={styles.emptyText}>No debt transactions yet</Text>
              <Text style={styles.emptySubtext}>
                Advances and debt payments will appear here
              </Text>
            </View>
          ) : (
            transactions.map((transaction) => renderTransaction(transaction))
          )}
        </View>
      </ScrollView>

      {/* Payment Modal */}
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
              <Text style={styles.modalTitle}>Collect Debt</Text>
              <TouchableOpacity onPress={() => setShowPaymentModal(false)}>
                <Ionicons name="close-circle" size={28} color="#8E8E93" />
              </TouchableOpacity>
            </View>

            <ScrollView contentContainerStyle={styles.formContainer}>
              <View style={[styles.paymentInfo, { backgroundColor: '#FFE5E5' }]}>
                <Text style={styles.paymentInfoLabel}>Total Debt:</Text>
                <Text style={[styles.paymentInfoValue, { color: '#FF3B30' }]}>
                  {formatCurrency(totalDebt)}
                </Text>
              </View>

              <View style={styles.formField}>
                <Text style={styles.formLabel}>Payment Amount *</Text>
                <Text style={styles.formHint}>
                  Amount employee is paying back to you
                </Text>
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
                    onPress={() => setPaymentAmount(Math.round(totalDebt / 2))}
                  >
                    <Text style={styles.quickAmountText}>Half</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.quickAmountButton}
                    onPress={() => setPaymentAmount(totalDebt)}
                  >
                    <Text style={styles.quickAmountText}>Full Amount</Text>
                  </TouchableOpacity>
                </View>
              </View>

              <View style={styles.formField}>
                <Text style={styles.formLabel}>Description *</Text>
                <TextInput
                  style={[styles.formInput, styles.textArea]}
                  value={paymentDescription}
                  onChangeText={setPaymentDescription}
                  placeholder="e.g., Partial repayment, Full settlement"
                  placeholderTextColor="#8E8E93"
                  multiline
                  numberOfLines={2}
                />
              </View>

              <TouchableOpacity style={styles.submitButton} onPress={handleRecordPayment}>
                <Ionicons name="checkmark-circle" size={20} color="#FFFFFF" />
                <Text style={styles.submitButtonText}>Record Payment Received</Text>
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
  placeholder: {
    width: 40,
  },
  content: {
    flex: 1,
  },
  debtCard: {
    marginTop: 8,
    padding: 20,
    borderRadius: 12,
    margin: 16,
  },
  debtCardDanger: {
    backgroundColor: '#FFF5F5',
    borderWidth: 2,
    borderColor: '#FF3B30',
  },
  debtCardClear: {
    backgroundColor: '#E7F5EC',
    borderWidth: 2,
    borderColor: '#34C759',
  },
  debtHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  debtInfo: {
    flex: 1,
  },
  debtLabel: {
    fontSize: 16,
    color: '#8E8E93',
    marginBottom: 4,
  },
  debtAmount: {
    fontSize: 32,
    fontWeight: 'bold',
  },
  divider: {
    height: 1,
    backgroundColor: '#E5E5EA',
    marginVertical: 16,
  },
  debtNote: {
    fontSize: 14,
    color: '#8E8E93',
    marginBottom: 16,
    fontStyle: 'italic',
  },
  collectButton: {
    backgroundColor: '#FF3B30',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    borderRadius: 8,
    gap: 8,
  },
  collectButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
  },
  historySection: {
    padding: 16,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#1C1C1E',
    marginBottom: 16,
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
  transactionDescription: {
    fontSize: 13,
    color: '#8E8E93',
    marginTop: 8,
    fontStyle: 'italic',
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
  formContainer: {
    padding: 20,
    paddingBottom: Platform.OS === 'android' ? 150 : 20,
  },
  paymentInfo: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    padding: 16,
    borderRadius: 12,
    marginBottom: 20,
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
  formHint: {
    fontSize: 12,
    color: '#8E8E93',
    marginBottom: 8,
    fontStyle: 'italic',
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
    height: 60,
    textAlignVertical: 'top',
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
    backgroundColor: '#FFE5E5',
    borderRadius: 6,
    alignItems: 'center',
  },
  quickAmountText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#FF3B30',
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
});

