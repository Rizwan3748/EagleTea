import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { documentDirectory, EncodingType, writeAsStringAsync } from 'expo-file-system/legacy';
import * as Print from 'expo-print';
import { router, useLocalSearchParams } from 'expo-router';
import * as Sharing from 'expo-sharing';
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
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { usePagination } from '../../hooks/use-pagination';
import { FirestoreService } from '../../services/firestore';
import { createDebtsQuery, createPaymentsQuery } from '../../services/paginationQueries';
import { Customer, Debt, DebtFormData, Payment } from '../../types';

type TabType = 'debts' | 'payments';

CustomerDetailsScreen.options = { headerShown: false };

export default function CustomerDetailsScreen() {
  const navigation = useNavigation();
  const { id } = useLocalSearchParams();
  const customerId = Array.isArray(id) ? id[0] : id;
  const insets = useSafeAreaInsets();

  useLayoutEffect(() => {
    navigation.setOptions({
      headerShown: false,
    });
  }, [navigation]);

  const [customer, setCustomer] = useState<Customer | null>(null);
  const [customerLoading, setCustomerLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [activeTab, setActiveTab] = useState<TabType>('debts');
  const [showDebtModal, setShowDebtModal] = useState(false);
  const [showPaymentModal, setShowPaymentModal] = useState(false);

  // Pagination for debts
  const {
    data: debts,
    loading: debtsLoading,
    hasMore: hasMoreDebts,
    loadMore: loadMoreDebts,
    refresh: refreshDebts,
  } = usePagination<Debt>(
    (lastDoc) => createDebtsQuery(customerId, 20, lastDoc),
    (doc) => ({
      id: doc.id,
      ...doc.data(),
      date: doc.data().date?.toDate() || new Date(),
    }) as Debt,
    { pageSize: 20 }
  );

  // Pagination for payments
  const {
    data: payments,
    loading: paymentsLoading,
    hasMore: hasMorePayments,
    loadMore: loadMorePayments,
    refresh: refreshPayments,
  } = usePagination<Payment>(
    (lastDoc) => createPaymentsQuery(customerId, 20, lastDoc),
    (doc) => ({
      id: doc.id,
      ...doc.data(),
      date: doc.data().date?.toDate() || new Date(),
    }) as Payment,
    { pageSize: 20 }
  );

  const [debtFormData, setDebtFormData] = useState<DebtFormData>({
    customerId: customerId || '',
    amount: 0,
    description: '',
    date: new Date(),
  });

  const [paymentData, setPaymentData] = useState({
    amount: 0,
    description: '',
  });

  const loadCustomer = async () => {
    if (!customerId) return;

    try {
      const customerData = await FirestoreService.getCustomer(customerId);
      setCustomer(customerData);
    } catch (error) {
  // ...removed console.error...
      Alert.alert('Error', 'Failed to load customer data');
    } finally {
      setCustomerLoading(false);
    }
  };

  useEffect(() => {
    loadCustomer();
  }, [customerId]);

  const onRefresh = async () => {
    setRefreshing(true);
    await Promise.all([
      loadCustomer(),
      refreshDebts(),
      refreshPayments()
    ]);
    setRefreshing(false);
  };

  const resetDebtForm = () => {
    setDebtFormData({
      customerId: customerId || '',
      amount: 0,
      description: '',
      date: new Date(),
    });
  };

  const resetPaymentForm = () => {
    setPaymentData({
      amount: 0,
      description: '',
    });
  };

  const openDebtModal = () => {
    resetDebtForm();
    setShowDebtModal(true);
  };

  const openPaymentModal = () => {
    resetPaymentForm();
    setShowPaymentModal(true);
  };

  const handleAddDebt = async () => {
    if (!debtFormData.amount || debtFormData.amount <= 0 || !debtFormData.description) {
      Alert.alert('Error', 'Please fill in all required fields');
      return;
    }

    try {
      await FirestoreService.addDebt(debtFormData);
      Alert.alert('Success', 'Debt added successfully');
      setShowDebtModal(false);
      resetDebtForm();
      await Promise.all([loadCustomer(), refreshDebts(), refreshPayments()]);
    } catch (error) {
  // ...removed console.error...
      Alert.alert('Error', 'Failed to add debt');
    }
  };

  const handleRecordPayment = async () => {
    if (!paymentData.amount || paymentData.amount <= 0 || !paymentData.description) {
      Alert.alert('Error', 'Please fill in all required fields');
      return;
    }

    if (!customerId) return;

    try {
      await FirestoreService.recordPayment(
        customerId,
        paymentData.amount,
        paymentData.description
      );
      Alert.alert('Success', 'Payment recorded successfully');
      setShowPaymentModal(false);
      resetPaymentForm();
      await Promise.all([loadCustomer(), refreshDebts(), refreshPayments()]);
    } catch (error) {
  // ...removed console.error...
      Alert.alert('Error', 'Failed to record payment');
    }
  };

  const handleDeleteDebt = (debtId: string, amount: number) => {
    if (!customerId) return;
    
    Alert.alert(
      'Delete Debt Entry',
      `Are you sure you want to delete this debt entry? This will reduce the total owed by ₹${amount.toFixed(2)}.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await FirestoreService.deleteDebt(debtId, customerId, amount);
              Alert.alert('Success', 'Debt entry deleted successfully');
              await Promise.all([loadCustomer(), refreshDebts(), refreshPayments()]);
            } catch (error) {
              // ...removed console.error...
              Alert.alert('Error', 'Failed to delete debt');
            }
          },
        },
      ]
    );
  };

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

  const DebtItem = ({ debt }: { debt: Debt }) => (
    <View style={styles.listItem}>
      <View style={styles.listItemContent}>
        <View style={styles.listItemHeader}>
          <Text style={styles.listItemTitle}>{debt.description}</Text>
          <Text style={styles.listItemAmount}>{formatCurrency(debt.amount)}</Text>
        </View>
        <Text style={styles.listItemDate}>{formatDate(debt.date)}</Text>
      </View>
      <TouchableOpacity
        style={styles.deleteButton}
        onPress={() => handleDeleteDebt(debt.id, debt.amount)}
      >
        <Ionicons name="trash" size={18} color="#FF3B30" />
      </TouchableOpacity>
    </View>
  );

  const handleDeletePayment = (paymentId: string, amount: number) => {
    if (!customerId) return;
    
    Alert.alert(
      'Delete Payment',
      `Are you sure you want to delete this payment? This will add ₹${amount.toFixed(2)} back to the total owed.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await FirestoreService.deletePayment(paymentId, customerId, amount);
              Alert.alert('Success', 'Payment deleted successfully');
              await Promise.all([loadCustomer(), refreshDebts(), refreshPayments()]);
            } catch (error) {
              // ...removed console.error...
              Alert.alert('Error', 'Failed to delete payment');
            }
          },
        },
      ]
    );
  };

  const generateCustomerBill = async () => {
    if (!customer) return;

    try {
      // Filter transactions based on last cleared date
      const cutoffDate = customer.lastClearedDate || customer.startDate;
      const currentDebts = debts.filter(debt => new Date(debt.date) > new Date(cutoffDate));
      const currentPayments = payments.filter(payment => new Date(payment.date) > new Date(cutoffDate));
      
      // Calculate current period totals
      const currentDebtTotal = currentDebts.reduce((sum, debt) => sum + debt.amount, 0);
      const currentPaidTotal = currentPayments.reduce((sum, payment) => sum + payment.amount, 0);
      
      // Calculate past cleared/surplus amount
      const totalDebt = debts.reduce((sum, debt) => sum + debt.amount, 0);
      const totalPaid = payments.reduce((sum, payment) => sum + payment.amount, 0);
      const pastDebts = debts.filter(debt => new Date(debt.date) <= new Date(cutoffDate));
      const pastPayments = payments.filter(payment => new Date(payment.date) <= new Date(cutoffDate));
      const pastDebtTotal = pastDebts.reduce((sum, debt) => sum + debt.amount, 0);
      const pastPaidTotal = pastPayments.reduce((sum, payment) => sum + payment.amount, 0);
      const pastBalance = pastPaidTotal - pastDebtTotal; // Positive = surplus, Negative = carried debt
      
      // Build bill content
      let bill = '═══════════════════════════════════════\n';
      bill += '           CUSTOMER BILL STATEMENT\n';
      bill += '═══════════════════════════════════════\n\n';
      
      bill += `Customer: ${customer.name}\n`;
      bill += `Contact: ${customer.contact}\n`;
      bill += `Account Since: ${formatDate(customer.startDate)}\n`;
      bill += `Status: ${customer.status.toUpperCase()}\n`;
      if (customer.lastClearedDate) {
        bill += `Last Cleared: ${formatDate(customer.lastClearedDate)}\n`;
      }
      bill += `Generated: ${new Date().toLocaleString()}\n`;
      bill += '───────────────────────────────────────\n\n';
      
      // Previous balance section (if exists)
      if (customer.lastClearedDate) {
        bill += 'PREVIOUS BALANCE\n';
        bill += '───────────────────────────────────────\n';
        if (pastBalance > 0) {
          bill += `Surplus from previous period: ${formatCurrency(pastBalance)} 💰\n`;
          bill += `(Credit available for current purchases)\n`;
        } else if (pastBalance < 0) {
          bill += `Outstanding from previous period: ${formatCurrency(Math.abs(pastBalance))}\n`;
        } else {
          bill += `Previous account cleared: ${formatCurrency(0)}\n`;
        }
        bill += '───────────────────────────────────────\n\n';
      }
      
      // Current period summary
      bill += 'CURRENT PERIOD SUMMARY\n';
      bill += '───────────────────────────────────────\n';
      if (customer.lastClearedDate) {
        bill += `Period: ${formatDate(customer.lastClearedDate)} to ${formatDate(new Date())}\n`;
      }
      bill += `New Debts:         ${formatCurrency(currentDebtTotal)}\n`;
      bill += `Payments Made:     ${formatCurrency(currentPaidTotal)}\n`;
      bill += `Period Balance:    ${formatCurrency(currentPaidTotal - currentDebtTotal)}\n`;
      bill += '───────────────────────────────────────\n\n';
      
      // Total account summary
      bill += 'TOTAL ACCOUNT SUMMARY\n';
      bill += '───────────────────────────────────────\n';
      if (pastBalance > 0) {
        bill += `Previous Surplus:  ${formatCurrency(pastBalance)}\n`;
      } else if (pastBalance < 0) {
        bill += `Previous Due:      ${formatCurrency(Math.abs(pastBalance))}\n`;
      }
      bill += `Current Charges:   ${formatCurrency(currentDebtTotal)}\n`;
      bill += `Current Payments:  ${formatCurrency(currentPaidTotal)}\n`;
      bill += `─────────────────────────\n`;
      bill += `TOTAL OUTSTANDING: ${formatCurrency(customer.totalOwed)}\n`;
      if (customer.surplus > 0) {
        bill += `TOTAL SURPLUS:     ${formatCurrency(customer.surplus)} 💰\n`;
      }
      bill += '═══════════════════════════════════════\n\n';
      
      // Current debt entries section
      if (currentDebts.length > 0) {
        bill += 'CURRENT DEBT ENTRIES\n';
        bill += '───────────────────────────────────────\n';
        currentDebts.forEach((debt, index) => {
          bill += `${index + 1}. ${formatDate(debt.date)}\n`;
          bill += `   ${debt.description}\n`;
          bill += `   Amount: ${formatCurrency(debt.amount)}\n\n`;
        });
        bill += '───────────────────────────────────────\n\n';
      }
      
      // Current payments section
      if (currentPayments.length > 0) {
        bill += 'CURRENT PAYMENT HISTORY\n';
        bill += '───────────────────────────────────────\n';
        currentPayments.forEach((payment, index) => {
          bill += `${index + 1}. ${formatDate(payment.date)}\n`;
          bill += `   ${payment.description}\n`;
          bill += `   Amount: ${formatCurrency(payment.amount)}\n\n`;
        });
        bill += '───────────────────────────────────────\n\n';
      }
      
      // Notes section
      if (customer.notes) {
        bill += 'NOTES\n';
        bill += '───────────────────────────────────────\n';
        bill += `${customer.notes}\n\n`;
      }
      
      bill += '═══════════════════════════════════════\n';
      bill += 'Thank you for your business!\n';
      bill += '═══════════════════════════════════════\n';

      // Save as text file
      const fileName = `bill-${customer.name.replace(/\s+/g, '-')}-${Date.now()}.txt`;
      const filePath = `${documentDirectory}${fileName}`;

      await writeAsStringAsync(filePath, bill, {
        encoding: EncodingType.UTF8,
      });

      // Share file
      const canShare = await Sharing.isAvailableAsync();
      if (canShare) {
        await Sharing.shareAsync(filePath, {
          mimeType: 'text/plain',
          dialogTitle: `Bill for ${customer.name}`,
        });
      } else {
        Alert.alert('Success', `Bill saved to ${filePath}`);
      }

      Alert.alert('Success', 'Bill generated successfully!');
    } catch (error) {
  // ...removed console.error...
      Alert.alert('Error', 'Failed to generate bill');
    }
  };

  const generateCustomerBillCSV = async () => {
    if (!customer) return;

    try {
      // Filter transactions based on last cleared date
      const cutoffDate = customer.lastClearedDate || customer.startDate;
      const currentDebts = debts.filter(debt => new Date(debt.date) > new Date(cutoffDate));
      const currentPayments = payments.filter(payment => new Date(payment.date) > new Date(cutoffDate));
      
      // Calculate current period totals
      const currentDebtTotal = currentDebts.reduce((sum, debt) => sum + debt.amount, 0);
      const currentPaidTotal = currentPayments.reduce((sum, payment) => sum + payment.amount, 0);
      
      // Calculate past cleared/surplus amount
      const pastDebts = debts.filter(debt => new Date(debt.date) <= new Date(cutoffDate));
      const pastPayments = payments.filter(payment => new Date(payment.date) <= new Date(cutoffDate));
      const pastDebtTotal = pastDebts.reduce((sum, debt) => sum + debt.amount, 0);
      const pastPaidTotal = pastPayments.reduce((sum, payment) => sum + payment.amount, 0);
      const pastBalance = pastPaidTotal - pastDebtTotal;
      
      // Build CSV content
      let csv = 'CUSTOMER BILL STATEMENT\n\n';
      
      // Customer info
      csv += 'CUSTOMER INFORMATION\n';
      csv += 'Field,Value\n';
      csv += `Customer Name,${customer.name}\n`;
      csv += `Contact,${customer.contact}\n`;
      csv += `Account Since,${formatDate(customer.startDate)}\n`;
      csv += `Status,${customer.status.toUpperCase()}\n`;
      if (customer.lastClearedDate) {
        csv += `Last Cleared,${formatDate(customer.lastClearedDate)}\n`;
      }
      csv += `Generated Date,${new Date().toLocaleString()}\n\n`;
      
      // Previous balance
      if (customer.lastClearedDate) {
        csv += 'PREVIOUS BALANCE\n';
        csv += 'Description,Amount\n';
        if (pastBalance > 0) {
          csv += `Surplus from previous period,${formatCurrency(pastBalance)}\n`;
        } else if (pastBalance < 0) {
          csv += `Outstanding from previous period,${formatCurrency(Math.abs(pastBalance))}\n`;
        } else {
          csv += `Previous account cleared,${formatCurrency(0)}\n`;
        }
        csv += '\n';
      }
      
      // Current period summary
      csv += 'CURRENT PERIOD SUMMARY\n';
      csv += 'Description,Amount\n';
      if (customer.lastClearedDate) {
        csv += `Period Start,${formatDate(customer.lastClearedDate)}\n`;
      }
      csv += `New Debts,${formatCurrency(currentDebtTotal)}\n`;
      csv += `Payments Made,${formatCurrency(currentPaidTotal)}\n`;
      csv += `Period Balance,${formatCurrency(currentPaidTotal - currentDebtTotal)}\n`;
      csv += '\n';
      
      // Total account summary
      csv += 'TOTAL ACCOUNT SUMMARY\n';
      csv += 'Description,Amount\n';
      if (pastBalance > 0) {
        csv += `Previous Surplus,${formatCurrency(pastBalance)}\n`;
      } else if (pastBalance < 0) {
        csv += `Previous Due,${formatCurrency(Math.abs(pastBalance))}\n`;
      }
      csv += `Current Charges,${formatCurrency(currentDebtTotal)}\n`;
      csv += `Current Payments,${formatCurrency(currentPaidTotal)}\n`;
      csv += `Total Outstanding,${formatCurrency(customer.totalOwed)}\n`;
      if (customer.surplus > 0) {
        csv += `Total Surplus,${formatCurrency(customer.surplus)}\n`;
      }
      csv += '\n';
      
      // Current debt entries
      csv += 'CURRENT DEBT ENTRIES\n';
      csv += 'Date,Description,Amount\n';
      currentDebts.forEach(debt => {
        csv += `${formatDate(debt.date)},"${debt.description}",${formatCurrency(debt.amount)}\n`;
      });
      csv += '\n';
      
      // Current payments
      csv += 'CURRENT PAYMENT HISTORY\n';
      csv += 'Date,Description,Amount\n';
      currentPayments.forEach(payment => {
        csv += `${formatDate(payment.date)},"${payment.description}",${formatCurrency(payment.amount)}\n`;
      });
      csv += '\n';
      
      // Notes
      if (customer.notes) {
        csv += 'NOTES\n';
        csv += `"${customer.notes}"\n`;
      }

      // Save as CSV file
      const fileName = `bill-${customer.name.replace(/\s+/g, '-')}-${Date.now()}.csv`;
      const filePath = `${documentDirectory}${fileName}`;

      await writeAsStringAsync(filePath, csv, {
        encoding: EncodingType.UTF8,
      });

      // Share file
      const canShare = await Sharing.isAvailableAsync();
      if (canShare) {
        await Sharing.shareAsync(filePath, {
          mimeType: 'text/csv',
          dialogTitle: `Bill for ${customer.name}`,
        });
      } else {
        Alert.alert('Success', `Bill saved to ${filePath}`);
      }

      Alert.alert('Success', 'Bill exported successfully!');
    } catch (error) {
  // ...removed console.error...
      Alert.alert('Error', 'Failed to export bill');
    }
  };

  const generateCustomerBillPDF = async () => {
    if (!customer) return;

    try {
      // Filter transactions based on last cleared date
      const cutoffDate = customer.lastClearedDate || customer.startDate;
      const currentDebts = debts.filter(debt => new Date(debt.date) > new Date(cutoffDate));
      const currentPayments = payments.filter(payment => new Date(payment.date) > new Date(cutoffDate));
      
      // Calculate current period totals
      const currentDebtTotal = currentDebts.reduce((sum, debt) => sum + debt.amount, 0);
      const currentPaidTotal = currentPayments.reduce((sum, payment) => sum + payment.amount, 0);
      
      // Calculate past cleared/surplus amount
      const pastDebts = debts.filter(debt => new Date(debt.date) <= new Date(cutoffDate));
      const pastPayments = payments.filter(payment => new Date(payment.date) <= new Date(cutoffDate));
      const pastDebtTotal = pastDebts.reduce((sum, debt) => sum + debt.amount, 0);
      const pastPaidTotal = pastPayments.reduce((sum, payment) => sum + payment.amount, 0);
      const pastBalance = pastPaidTotal - pastDebtTotal;
      
      // Build HTML for PDF
      const html = `
        <!DOCTYPE html>
        <html>
        <head>
          <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, minimum-scale=1.0, user-scalable=no" />
          <style>
            * { margin: 0; padding: 0; box-sizing: border-box; }
            body {
              font-family: 'Helvetica Neue', Arial, sans-serif;
              padding: 40px;
              background: #ffffff;
              color: #1a1a1a;
              line-height: 1.6;
            }
            .header {
              text-align: center;
              margin-bottom: 40px;
              padding-bottom: 20px;
              border-bottom: 3px solid #007AFF;
            }
            .header h1 {
              font-size: 28px;
              font-weight: 700;
              color: #007AFF;
              margin-bottom: 10px;
            }
            .customer-info {
              background: #f8f9fa;
              padding: 20px;
              border-radius: 12px;
              margin-bottom: 30px;
            }
            .customer-info h2 {
              font-size: 20px;
              font-weight: 600;
              margin-bottom: 15px;
              color: #1a1a1a;
            }
            .info-row {
              display: flex;
              justify-content: space-between;
              padding: 8px 0;
              border-bottom: 1px solid #e5e5e5;
            }
            .info-row:last-child { border-bottom: none; }
            .info-label {
              font-weight: 600;
              color: #666666;
            }
            .info-value {
              color: #1a1a1a;
              text-align: right;
            }
            .section {
              margin-bottom: 30px;
            }
            .section-title {
              font-size: 18px;
              font-weight: 700;
              color: #007AFF;
              margin-bottom: 15px;
              padding-bottom: 10px;
              border-bottom: 2px solid #007AFF;
            }
            .summary-grid {
              display: grid;
              grid-template-columns: 1fr 1fr;
              gap: 15px;
              margin-bottom: 20px;
            }
            .summary-card {
              background: #f8f9fa;
              padding: 15px;
              border-radius: 8px;
              border-left: 4px solid #007AFF;
            }
            .summary-card.surplus { border-left-color: #34C759; }
            .summary-card.debt { border-left-color: #FF9500; }
            .summary-card.outstanding { border-left-color: #FF3B30; }
            .summary-label {
              font-size: 12px;
              color: #666666;
              margin-bottom: 5px;
            }
            .summary-value {
              font-size: 24px;
              font-weight: 700;
              color: #1a1a1a;
            }
            .summary-value.positive { color: #34C759; }
            .summary-value.negative { color: #FF3B30; }
            table {
              width: 100%;
              border-collapse: collapse;
              margin-top: 15px;
            }
            thead {
              background: #007AFF;
              color: white;
            }
            th, td {
              padding: 12px;
              text-align: left;
              border-bottom: 1px solid #e5e5e5;
            }
            th {
              font-weight: 600;
              font-size: 14px;
            }
            td {
              font-size: 13px;
            }
            tbody tr:hover {
              background: #f8f9fa;
            }
            .amount {
              text-align: right;
              font-weight: 600;
            }
            .total-row {
              background: #f8f9fa;
              font-weight: 700;
              font-size: 16px;
            }
            .total-row td {
              padding: 15px 12px;
              border-top: 2px solid #007AFF;
            }
            .notes {
              background: #fffbeb;
              padding: 20px;
              border-radius: 8px;
              border-left: 4px solid #FF9500;
              margin-top: 20px;
            }
            .notes h3 {
              font-size: 16px;
              font-weight: 600;
              margin-bottom: 10px;
              color: #1a1a1a;
            }
            .notes p {
              color: #666666;
              line-height: 1.8;
            }
            .footer {
              text-align: center;
              margin-top: 40px;
              padding-top: 20px;
              border-top: 2px solid #e5e5e5;
              color: #666666;
              font-size: 12px;
            }
            @media print {
              body { padding: 20px; }
              .summary-grid { page-break-inside: avoid; }
              table { page-break-inside: auto; }
              tr { page-break-inside: avoid; page-break-after: auto; }
            }
          </style>
        </head>
        <body>
          <div class="header">
            <h1 style="font-size: 32px; margin-bottom: 10px; color: #007AFF;">🦅 Eagle Tea Corner</h1>
            <h1>📋 CUSTOMER BILL STATEMENT</h1>
            <p>Generated: ${new Date().toLocaleString('en-US', { 
              weekday: 'long', 
              year: 'numeric', 
              month: 'long', 
              day: 'numeric',
              hour: '2-digit',
              minute: '2-digit'
            })}</p>
          </div>

          <div class="customer-info">
            <h2>👤 Customer Information</h2>
            <div class="info-row">
              <span class="info-label">Customer Name:</span>
              <span class="info-value">${customer.name}</span>
            </div>
            <div class="info-row">
              <span class="info-label">Contact:</span>
              <span class="info-value">${customer.contact}</span>
            </div>
            <div class="info-row">
              <span class="info-label">Account Since:</span>
              <span class="info-value">${formatDate(customer.startDate)}</span>
            </div>
            <div class="info-row">
              <span class="info-label">Status:</span>
              <span class="info-value">${customer.status.toUpperCase()}</span>
            </div>
            ${customer.lastClearedDate ? `
            <div class="info-row">
              <span class="info-label">Last Cleared:</span>
              <span class="info-value">${formatDate(customer.lastClearedDate)}</span>
            </div>
            ` : ''}
          </div>

          ${pastBalance !== 0 ? `
          <div class="section">
            <h3 class="section-title">💰 Previous Balance</h3>
            <div class="summary-card ${pastBalance > 0 ? 'surplus' : 'debt'}">
              <div class="summary-label">${pastBalance > 0 ? 'Surplus from previous period' : 'Outstanding from previous period'}</div>
              <div class="summary-value ${pastBalance > 0 ? 'positive' : 'negative'}">
                ${formatCurrency(Math.abs(pastBalance))}
              </div>
              ${pastBalance > 0 ? '<small style="color: #34C759;">✓ Credit available for current purchases</small>' : ''}
            </div>
          </div>
          ` : ''}

          <div class="section">
            <h3 class="section-title">📊 Current Period Summary</h3>
            ${customer.lastClearedDate ? `<p style="color: #666666; margin-bottom: 15px;">Period: ${formatDate(customer.lastClearedDate)} to ${formatDate(new Date())}</p>` : ''}
            <div class="summary-grid">
              <div class="summary-card debt">
                <div class="summary-label">New Debts</div>
                <div class="summary-value">${formatCurrency(currentDebtTotal)}</div>
              </div>
              <div class="summary-card surplus">
                <div class="summary-label">Payments Made</div>
                <div class="summary-value positive">${formatCurrency(currentPaidTotal)}</div>
              </div>
            </div>
          </div>

          <div class="section">
            <h3 class="section-title">💳 Total Account Summary</h3>
            <table>
              <thead>
                <tr>
                  <th>Description</th>
                  <th class="amount">Amount</th>
                </tr>
              </thead>
              <tbody>
                ${pastBalance > 0 ? `
                <tr>
                  <td>Previous Surplus</td>
                  <td class="amount" style="color: #34C759;">${formatCurrency(pastBalance)}</td>
                </tr>
                ` : pastBalance < 0 ? `
                <tr>
                  <td>Previous Due</td>
                  <td class="amount" style="color: #FF3B30;">${formatCurrency(Math.abs(pastBalance))}</td>
                </tr>
                ` : ''}
                <tr>
                  <td>Current Charges</td>
                  <td class="amount">${formatCurrency(currentDebtTotal)}</td>
                </tr>
                <tr>
                  <td>Current Payments</td>
                  <td class="amount" style="color: #34C759;">-${formatCurrency(currentPaidTotal)}</td>
                </tr>
              </tbody>
              <tfoot>
                <tr class="total-row">
                  <td>TOTAL ${customer.totalOwed > 0 ? 'OUTSTANDING' : customer.surplus > 0 ? 'SURPLUS' : 'BALANCE'}</td>
                  <td class="amount" style="color: ${customer.totalOwed > 0 ? '#FF3B30' : customer.surplus > 0 ? '#34C759' : '#1a1a1a'};">
                    ${customer.totalOwed > 0 ? formatCurrency(customer.totalOwed) : customer.surplus > 0 ? formatCurrency(customer.surplus) + ' 💰' : formatCurrency(0)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>

          ${currentDebts.length > 0 ? `
          <div class="section">
            <h3 class="section-title">📝 Current Debt Entries</h3>
            <table>
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Description</th>
                  <th class="amount">Amount</th>
                </tr>
              </thead>
              <tbody>
                ${currentDebts.map(debt => `
                <tr>
                  <td>${formatDate(debt.date)}</td>
                  <td>${debt.description}</td>
                  <td class="amount">${formatCurrency(debt.amount)}</td>
                </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
          ` : ''}

          ${currentPayments.length > 0 ? `
          <div class="section">
            <h3 class="section-title">💵 Current Payment History</h3>
            <table>
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Description</th>
                  <th class="amount">Amount</th>
                </tr>
              </thead>
              <tbody>
                ${currentPayments.map(payment => `
                <tr>
                  <td>${formatDate(payment.date)}</td>
                  <td>${payment.description}</td>
                  <td class="amount" style="color: #34C759;">${formatCurrency(payment.amount)}</td>
                </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
          ` : ''}

          ${customer.notes ? `
          <div class="notes">
            <h3>📌 Notes</h3>
            <p>${customer.notes}</p>
          </div>
          ` : ''}

          <div class="footer">
            <p>Thank you for your business! 🙏</p>
            <p style="margin-top: 10px;">This is a computer-generated statement and does not require a signature.</p>
          </div>
        </body>
        </html>
      `;

      // Generate PDF
      const { uri } = await Print.printToFileAsync({ html });

      // Share PDF
      const canShare = await Sharing.isAvailableAsync();
      if (canShare) {
        await Sharing.shareAsync(uri, {
          mimeType: 'application/pdf',
          dialogTitle: `Bill for ${customer.name}`,
          UTI: 'com.adobe.pdf',
        });
      } else {
        Alert.alert('Success', `PDF saved to ${uri}`);
      }

      Alert.alert('Success', 'PDF bill generated successfully!');
    } catch (error) {
  // ...removed console.error...
      Alert.alert('Error', 'Failed to generate PDF bill');
    }
  };

  const showBillOptions = () => {
    Alert.alert(
      'Generate Bill',
      `Choose format for ${customer?.name}'s bill`,
      [
        {
          text: 'PDF (Recommended)',
          onPress: generateCustomerBillPDF,
        },
        {
          text: 'Text Format',
          onPress: generateCustomerBill,
        },
        {
          text: 'CSV/Excel',
          onPress: generateCustomerBillCSV,
        },
        {
          text: 'Cancel',
          style: 'cancel',
        },
      ]
    );
  };

  const PaymentItem = ({ payment }: { payment: Payment }) => (
    <View style={styles.listItem}>
      <View style={styles.listItemContent}>
        <View style={styles.listItemHeader}>
          <Text style={styles.listItemTitle}>{payment.description}</Text>
          <Text style={[styles.listItemAmount, { color: '#34C759' }]}>
            -{formatCurrency(payment.amount)}
          </Text>
        </View>
        <Text style={styles.listItemDate}>{formatDate(payment.date)}</Text>
      </View>
      <TouchableOpacity
        style={styles.deleteButton}
        onPress={() => handleDeletePayment(payment.id, payment.amount)}
      >
        <Ionicons name="trash" size={18} color="#FF3B30" />
      </TouchableOpacity>
    </View>
  );

  const renderDebtItem = ({ item }: { item: Debt }) => <DebtItem debt={item} />;
  const renderPaymentItem = ({ item }: { item: Payment }) => <PaymentItem payment={item} />;

  if (customerLoading && !customer) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#007AFF" />
          <Text style={styles.loadingText}>Loading customer details...</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (!customer) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.errorContainer}>
          <Ionicons name="warning" size={64} color="#FF3B30" />
          <Text style={styles.errorText}>Customer not found</Text>
          <TouchableOpacity style={styles.backButton} onPress={() => router.back()}>
            <Text style={styles.backButtonText}>Go Back</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  const totalDebt = debts.reduce((sum, debt) => sum + debt.amount, 0);
  const totalPaid = payments.reduce((sum, payment) => sum + payment.amount, 0);

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={[styles.headerWrapper, { marginTop: -insets.top, paddingTop: insets.top }]}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => router.back()} style={styles.backIconButton}>
            <Ionicons name="chevron-back" size={24} color="#007AFF" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Customer Details</Text>
          <View style={styles.headerActions}>
            <TouchableOpacity 
              onPress={() => router.push({
                pathname: '/debt/customer-history',
                params: { customerId: customerId }
              })} 
              style={styles.historyButton}
            >
              <Ionicons name="time" size={24} color="#FF9500" />
            </TouchableOpacity>
            <TouchableOpacity onPress={showBillOptions} style={styles.billButton}>
              <Ionicons name="print" size={24} color="#007AFF" />
            </TouchableOpacity>
          </View>
        </View>
      </View>

      {/* Customer Info Card */}
      <View style={styles.customerCard}>
        <View style={styles.customerHeader}>
          <View>
            <Text style={styles.customerName}>{customer.name}</Text>
            <Text style={styles.customerContact}>📞 {customer.contact}</Text>
            <Text style={styles.customerDate}>
              Since {formatDate(customer.startDate)}
            </Text>
          </View>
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

        {customer.notes && (
          <View style={styles.notesContainer}>
            <Text style={styles.notesLabel}>Notes:</Text>
            <Text style={styles.notesText}>{customer.notes}</Text>
          </View>
        )}

        <View style={styles.statsContainer}>
          <View style={styles.statBox}>
            <Text style={styles.statLabel}>Total Owed</Text>
            <Text style={[styles.statValue, { color: '#FF3B30' }]}>
              {formatCurrency(customer.totalOwed)}
            </Text>
          </View>
          <View style={styles.statBox}>
            <Text style={styles.statLabel}>Total Debt</Text>
            <Text style={styles.statValue}>{formatCurrency(totalDebt)}</Text>
          </View>
          <View style={styles.statBox}>
            <Text style={styles.statLabel}>Total Paid</Text>
            <Text style={[styles.statValue, { color: '#34C759' }]}>
              {formatCurrency(totalPaid)}
            </Text>
          </View>
          {customer.surplus > 0 && (
            <View style={styles.statBox}>
              <Text style={styles.statLabel}>Surplus</Text>
              <Text style={[styles.statValue, { color: '#007AFF' }]}>
                {formatCurrency(customer.surplus)}
              </Text>
            </View>
          )}
        </View>

        <View style={styles.actionButtons}>
          <TouchableOpacity style={styles.addDebtButton} onPress={openDebtModal}>
            <Ionicons name="add-circle" size={16} color="white" />
            <Text style={styles.actionButtonText}>Add Debt</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.recordPaymentButton} onPress={openPaymentModal}>
            <Ionicons name="card" size={16} color="white" />
            <Text style={styles.actionButtonText}>Record Payment</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Tabs */}
      <View style={styles.tabContainer}>
        <TouchableOpacity
          style={[styles.tab, activeTab === 'debts' && styles.activeTab]}
          onPress={() => setActiveTab('debts')}
        >
          <Text style={[styles.tabText, activeTab === 'debts' && styles.activeTabText]}>
            Debt Entries ({debts.length})
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.tab, activeTab === 'payments' && styles.activeTab]}
          onPress={() => setActiveTab('payments')}
        >
          <Text style={[styles.tabText, activeTab === 'payments' && styles.activeTabText]}>
            Payments ({payments.length})
          </Text>
        </TouchableOpacity>
      </View>

      {/* Content */}
      {activeTab === 'debts' ? (
        <FlatList
          data={debts}
          renderItem={renderDebtItem}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
          }
          onEndReached={() => {
            if (!debtsLoading && hasMoreDebts) {
              loadMoreDebts();
            }
          }}
          onEndReachedThreshold={0.5}
          ListFooterComponent={() => 
            debtsLoading && debts.length > 0 ? (
              <View style={styles.loadingFooter}>
                <ActivityIndicator size="small" color="#007aff" />
                <Text style={styles.loadingText}>Loading more...</Text>
              </View>
            ) : null
          }
          ListEmptyComponent={
            !debtsLoading ? (
              <View style={styles.emptyContainer}>
                <Ionicons name="document-text" size={48} color="#ccc" />
                <Text style={styles.emptyText}>No debt entries</Text>
                <Text style={styles.emptySubtext}>Tap "Add Debt" to create the first entry</Text>
              </View>
            ) : null
          }
        />
      ) : (
        <FlatList
          data={payments}
          renderItem={renderPaymentItem}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
          }
          onEndReached={() => {
            if (!paymentsLoading && hasMorePayments) {
              loadMorePayments();
            }
          }}
          onEndReachedThreshold={0.5}
          ListFooterComponent={() => 
            paymentsLoading && payments.length > 0 ? (
              <View style={styles.loadingFooter}>
                <ActivityIndicator size="small" color="#007aff" />
                <Text style={styles.loadingText}>Loading more...</Text>
              </View>
            ) : null
          }
          ListEmptyComponent={
            !paymentsLoading ? (
              <View style={styles.emptyContainer}>
                <Ionicons name="card" size={48} color="#ccc" />
                <Text style={styles.emptyText}>No payments recorded</Text>
                <Text style={styles.emptySubtext}>Tap "Record Payment" to add a payment</Text>
              </View>
            ) : null
          }
        />
      )}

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
              <Text style={styles.modalTitle}>Add Debt Entry</Text>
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
                keyboardType="decimal-pad"
              />
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.label}>Description *</Text>
              <TextInput
                style={[styles.input, styles.textArea]}
                value={debtFormData.description}
                onChangeText={(text) => setDebtFormData({ ...debtFormData, description: text })}
                placeholder="e.g., Lunch, Dinner, Groceries"
                multiline
                numberOfLines={3}
              />
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.label}>Date</Text>
              <Text style={styles.dateDisplay}>{formatDate(debtFormData.date)}</Text>
              <Text style={styles.helperText}>Defaults to today</Text>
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
            <View style={styles.infoBox}>
              <Text style={styles.infoText}>
                Current Balance: {formatCurrency(customer.totalOwed)}
              </Text>
              {customer.surplus > 0 && (
                <Text style={[styles.infoText, { color: '#007AFF', fontWeight: 'bold' }]}>
                  💰 Current Surplus: {formatCurrency(customer.surplus)}
                </Text>
              )}
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.label}>Amount Paid *</Text>
              <TextInput
                style={styles.input}
                value={paymentData.amount > 0 ? paymentData.amount.toString() : ''}
                onChangeText={(text) => setPaymentData({ ...paymentData, amount: parseFloat(text) || 0 })}
                placeholder="Enter payment amount"
                keyboardType="decimal-pad"
              />
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.label}>Description *</Text>
              <TextInput
                style={[styles.input, styles.textArea]}
                value={paymentData.description}
                onChangeText={(text) => setPaymentData({ ...paymentData, description: text })}
                placeholder="e.g., Cash payment, Bank transfer"
                multiline
                numberOfLines={3}
              />
            </View>

            {paymentData.amount > 0 && (
              <View style={styles.infoBox}>
                <Text style={styles.infoText}>
                  New Balance: {formatCurrency(Math.max(0, customer.totalOwed - paymentData.amount))}
                </Text>
                {paymentData.amount > customer.totalOwed && (
                  <Text style={[styles.infoText, { color: '#007AFF', fontWeight: 'bold' }]}>
                    💰 Surplus: {formatCurrency(paymentData.amount - customer.totalOwed)}
                  </Text>
                )}
                {paymentData.amount > customer.totalOwed && (
                  <Text style={[styles.infoText, { color: '#007AFF', fontSize: 12, marginTop: 4 }]}>
                    This surplus will be automatically applied to future debts
                  </Text>
                )}
                {customer.totalOwed - paymentData.amount === 0 && paymentData.amount <= customer.totalOwed && (
                  <Text style={[styles.infoText, { color: '#34C759', fontWeight: 'bold' }]}>
                    ✓ This payment will clear the debt!
                  </Text>
                )}
              </View>
            )}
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
    backgroundColor: '#f5f5f5',
  },
  headerWrapper: {
    backgroundColor: '#ffffff',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    marginTop: 12,
    fontSize: 16,
    color: '#666',
  },
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  errorText: {
    fontSize: 18,
    fontWeight: '600',
    color: '#666',
    marginTop: 16,
    marginBottom: 24,
  },
  backButton: {
    backgroundColor: '#007AFF',
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 8,
  },
  backButtonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: '600',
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
  backIconButton: {
    padding: 8,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
  },
  headerActions: {
    flexDirection: 'row',
    gap: 8,
  },
  historyButton: {
    padding: 8,
  },
  billButton: {
    padding: 8,
  },
  customerCard: {
    backgroundColor: 'white',
    margin: 16,
    padding: 20,
    borderRadius: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  customerHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 16,
  },
  customerName: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 4,
  },
  customerContact: {
    fontSize: 16,
    color: '#666',
    marginBottom: 4,
  },
  customerDate: {
    fontSize: 14,
    color: '#999',
  },
  statusBadge: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
  },
  statusText: {
    fontSize: 12,
    fontWeight: '600',
    color: 'white',
  },
  notesContainer: {
    backgroundColor: '#f9f9f9',
    padding: 12,
    borderRadius: 8,
    marginBottom: 16,
  },
  notesLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: '#666',
    marginBottom: 4,
  },
  notesText: {
    fontSize: 14,
    color: '#333',
  },
  statsContainer: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingVertical: 16,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: '#f0f0f0',
    marginBottom: 16,
  },
  statBox: {
    alignItems: 'center',
  },
  statLabel: {
    fontSize: 12,
    color: '#666',
    marginBottom: 4,
  },
  statValue: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
  },
  actionButtons: {
    flexDirection: 'row',
    gap: 12,
  },
  addDebtButton: {
    flex: 1,
    backgroundColor: '#FF9500',
    borderRadius: 8,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  recordPaymentButton: {
    flex: 1,
    backgroundColor: '#34C759',
    borderRadius: 8,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  actionButtonText: {
    color: 'white',
    fontSize: 14,
    fontWeight: '600',
  },
  tabContainer: {
    flexDirection: 'row',
    backgroundColor: 'white',
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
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
    color: '#666',
  },
  activeTabText: {
    color: '#007AFF',
  },
  listContent: {
    padding: 16,
  },
  listItem: {
    backgroundColor: 'white',
    padding: 16,
    borderRadius: 8,
    marginBottom: 12,
    flexDirection: 'row',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 2,
  },
  listItemContent: {
    flex: 1,
  },
  listItemHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  listItemTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
    flex: 1,
    marginRight: 12,
  },
  listItemAmount: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#FF3B30',
  },
  listItemDate: {
    fontSize: 14,
    color: '#999',
  },
  deleteButton: {
    padding: 8,
    marginLeft: 8,
  },
  emptyContainer: {
    alignItems: 'center',
    paddingVertical: 60,
  },
  emptyText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#666',
    marginTop: 12,
  },
  emptySubtext: {
    fontSize: 14,
    color: '#999',
    marginTop: 8,
    textAlign: 'center',
  },
  loadingFooter: {
    paddingVertical: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalContainer: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 20,
    backgroundColor: 'white',
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
  },
  cancelButton: {
    fontSize: 16,
    color: '#007AFF',
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
  },
  saveButton: {
    fontSize: 16,
    fontWeight: '600',
    color: '#007AFF',
  },
  modalContent: {
    flex: 1,
    padding: 20,
    paddingBottom: Platform.OS === 'android' ? 150 : 20,
  },
  inputGroup: {
    marginBottom: 20,
  },
  label: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
    marginBottom: 8,
  },
  input: {
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
    backgroundColor: 'white',
  },
  textArea: {
    height: 100,
    textAlignVertical: 'top',
  },
  dateDisplay: {
    padding: 12,
    backgroundColor: '#f9f9f9',
    borderRadius: 8,
    fontSize: 16,
    color: '#333',
  },
  helperText: {
    fontSize: 12,
    color: '#999',
    marginTop: 4,
  },
  infoBox: {
    backgroundColor: '#E3F2FD',
    padding: 16,
    borderRadius: 8,
    marginBottom: 20,
  },
  infoText: {
    fontSize: 14,
    color: '#1976D2',
    fontWeight: '600',
  },
});
