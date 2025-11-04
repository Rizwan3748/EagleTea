import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { documentDirectory, EncodingType, writeAsStringAsync } from 'expo-file-system/legacy';
import { router } from 'expo-router';
import * as Sharing from 'expo-sharing';
import React, { useEffect, useLayoutEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { usePagination } from '../../hooks/use-pagination';
import { createCustomersQuery, createDebtsQuery, createPaymentsQuery } from '../../services/paginationQueries';
import { Customer, Debt, Payment } from '../../types';

interface MonthlyStats {
  month: number;
  year: number;
  totalOwed: number;
  totalPaid: number;
  newDebts: number;
  clearedCustomers: number;
}

interface TopDebtor {
  customerId: string;
  customerName: string;
  totalOwed: number;
  debtCount: number;
}

DebtSummaryScreen.options = { headerShown: false };

export default function DebtSummaryScreen() {
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [selectedMonth, setSelectedMonth] = useState(new Date().getMonth());
  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear());

  useLayoutEffect(() => {
    navigation.setOptions({
      headerShown: false,
    });
  }, [navigation]);

  const months = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ];

  // Pagination for customers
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
      updatedAt: doc.data().updatedAt?.toDate() || new Date(),
    }) as Customer,
    { pageSize: 20 }
  );

  // Pagination for debts
  const {
    data: debts,
    loading: debtsLoading,
    hasMore: hasMoreDebts,
    loadMore: loadMoreDebts,
    refresh: refreshDebts,
  } = usePagination<Debt>(
    (lastDoc) => createDebtsQuery(undefined, 100, lastDoc),
    (doc) => ({
      id: doc.id,
      ...doc.data(),
      date: doc.data().date?.toDate() || new Date(),
    }) as Debt,
    { pageSize: 100 }
  );

  // Pagination for payments
  const {
    data: payments,
    loading: paymentsLoading,
    hasMore: hasMorePayments,
    loadMore: loadMorePayments,
    refresh: refreshPayments,
  } = usePagination<Payment>(
    (lastDoc) => createPaymentsQuery(undefined, 100, lastDoc),
    (doc) => ({
      id: doc.id,
      ...doc.data(),
      date: doc.data().date?.toDate() || new Date(),
    }) as Payment,
    { pageSize: 100 }
  );

  useEffect(() => {
    setLoading(customersLoading || debtsLoading || paymentsLoading);
  }, [customersLoading, debtsLoading, paymentsLoading]);

  const onRefresh = async () => {
    setRefreshing(true);
    await Promise.all([refreshCustomers(), refreshDebts(), refreshPayments()]);
    setRefreshing(false);
  };

  const filterByMonth = (date: Date) => {
    return date.getMonth() === selectedMonth && date.getFullYear() === selectedYear;
  };

  const getMonthlyStats = (): MonthlyStats => {
    const monthDebts = debts.filter(debt => filterByMonth(debt.date));
    const monthPayments = payments.filter(payment => filterByMonth(payment.date));

    const totalOwed = monthDebts.reduce((sum, debt) => sum + debt.amount, 0);
    const totalPaid = monthPayments.reduce((sum, payment) => sum + payment.amount, 0);

    // Count customers cleared in this month
    const clearedCustomers = customers.filter(customer => 
      customer.status === 'cleared' && 
      customer.updatedAt && 
      filterByMonth(customer.updatedAt)
    ).length;

    return {
      month: selectedMonth,
      year: selectedYear,
      totalOwed,
      totalPaid,
      newDebts: monthDebts.length,
      clearedCustomers,
    };
  };

  const getTopDebtors = (limit: number = 5): TopDebtor[] => {
    const debtorMap = new Map<string, TopDebtor>();

    customers.forEach(customer => {
      if (customer.totalOwed > 0) {
        const customerDebts = debts.filter(d => d.customerId === customer.id);
        debtorMap.set(customer.id, {
          customerId: customer.id,
          customerName: customer.name,
          totalOwed: customer.totalOwed,
          debtCount: customerDebts.length,
        });
      }
    });

    return Array.from(debtorMap.values())
      .sort((a, b) => b.totalOwed - a.totalOwed)
      .slice(0, limit);
  };

  const getLast6MonthsData = () => {
    const data: { month: string; owed: number; paid: number }[] = [];
    const now = new Date();

    for (let i = 5; i >= 0; i--) {
      const date = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const month = date.getMonth();
      const year = date.getFullYear();

      const monthDebts = debts.filter(debt => 
        debt.date.getMonth() === month && debt.date.getFullYear() === year
      );
      const monthPayments = payments.filter(payment => 
        payment.date.getMonth() === month && payment.date.getFullYear() === year
      );

      const totalOwed = monthDebts.reduce((sum, debt) => sum + debt.amount, 0);
      const totalPaid = monthPayments.reduce((sum, payment) => sum + payment.amount, 0);

      data.push({
        month: months[month].substring(0, 3),
        owed: totalOwed,
        paid: totalPaid,
      });
    }

    return data;
  };

  const generateCSV = async () => {
    try {
      setExporting(true);
      const stats = getMonthlyStats();
      const topDebtors = getTopDebtors(10);
      const monthDebts = debts.filter(debt => filterByMonth(debt.date));
      const monthPayments = payments.filter(payment => filterByMonth(payment.date));

      // Build CSV content
      let csv = 'Debt Manager - Monthly Report\n';
      csv += `Month: ${months[selectedMonth]} ${selectedYear}\n`;
      csv += `Generated: ${new Date().toLocaleString()}\n\n`;

      // Summary section
      csv += 'SUMMARY\n';
      csv += 'Metric,Value\n';
      csv += `Total Debt Added,₹${stats.totalOwed.toFixed(2)}\n`;
      csv += `Total Paid,₹${stats.totalPaid.toFixed(2)}\n`;
      csv += `Net Balance,₹${(stats.totalOwed - stats.totalPaid).toFixed(2)}\n`;
      csv += `New Debt Entries,${stats.newDebts}\n`;
      csv += `Cleared Customers,${stats.clearedCustomers}\n`;
      csv += `Active Customers,${customers.filter(c => c.status === 'active').length}\n\n`;

      // Top debtors section
      csv += 'TOP DEBTORS\n';
      csv += 'Rank,Customer Name,Total Owed,Number of Debts\n';
      topDebtors.forEach((debtor, index) => {
        csv += `${index + 1},${debtor.customerName},₹${debtor.totalOwed.toFixed(2)},${debtor.debtCount}\n`;
      });
      csv += '\n';

      // Debt entries section
      csv += 'DEBT ENTRIES\n';
      csv += 'Date,Customer,Description,Amount\n';
      monthDebts.forEach(debt => {
        const customer = customers.find(c => c.id === debt.customerId);
        const customerName = customer?.name || 'Unknown';
        csv += `${debt.date.toLocaleDateString()},${customerName},${debt.description},₹${debt.amount.toFixed(2)}\n`;
      });
      csv += '\n';

      // Payments section
      csv += 'PAYMENTS\n';
      csv += 'Date,Customer,Description,Amount\n';
      monthPayments.forEach(payment => {
        const customer = customers.find(c => c.id === payment.customerId);
        const customerName = customer?.name || 'Unknown';
        csv += `${payment.date.toLocaleDateString()},${customerName},${payment.description},₹${payment.amount.toFixed(2)}\n`;
      });

      // Save file
      const fileName = `debt-report-${selectedYear}-${String(selectedMonth + 1).padStart(2, '0')}.csv`;
      const filePath = `${documentDirectory}${fileName}`;

      await writeAsStringAsync(filePath, csv, {
        encoding: EncodingType.UTF8,
      });

      // Share file
      const canShare = await Sharing.isAvailableAsync();
      if (canShare) {
        await Sharing.shareAsync(filePath, {
          mimeType: 'text/csv',
          dialogTitle: 'Export Debt Report',
        });
      } else {
        Alert.alert('Success', `Report saved to ${filePath}`);
      }

      Alert.alert('Success', 'Report exported successfully');
    } catch (error) {
  // ...removed console.error...
      Alert.alert('Error', 'Failed to export report');
    } finally {
      setExporting(false);
    }
  };

  const generatePDF = async () => {
    Alert.alert(
      'PDF Export',
      'PDF export requires additional setup. For now, you can export as CSV and convert it to PDF using other tools.',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Export CSV', onPress: generateCSV },
      ]
    );
  };

  const formatCurrency = (amount: number) => {
    return `₹${amount.toFixed(2)}`;
  };

  const changeMonth = (delta: number) => {
    let newMonth = selectedMonth + delta;
    let newYear = selectedYear;

    if (newMonth > 11) {
      newMonth = 0;
      newYear++;
    } else if (newMonth < 0) {
      newMonth = 11;
      newYear--;
    }

    setSelectedMonth(newMonth);
    setSelectedYear(newYear);
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#007AFF" />
          <Text style={styles.loadingText}>Loading summary...</Text>
        </View>
      </SafeAreaView>
    );
  }

  const stats = getMonthlyStats();
  const topDebtors = getTopDebtors();
  const chartData = getLast6MonthsData();
  const maxValue = Math.max(...chartData.map(d => Math.max(d.owed, d.paid)), 100);

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      {/* Header */}
      <View style={[styles.headerWrapper, { marginTop: -insets.top, paddingTop: insets.top }]}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
            <Ionicons name="chevron-back" size={24} color="#007AFF" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Monthly Summary</Text>
          <TouchableOpacity 
            onPress={generateCSV} 
            style={styles.exportButton}
            disabled={exporting}
          >
            {exporting ? (
              <ActivityIndicator size="small" color="#007AFF" />
            ) : (
              <Ionicons name="share-outline" size={24} color="#007AFF" />
            )}
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
      >
        {/* Month Selector */}
        <View style={styles.monthSelector}>
          <TouchableOpacity onPress={() => changeMonth(-1)} style={styles.monthButton}>
            <Ionicons name="chevron-back" size={24} color="#007AFF" />
          </TouchableOpacity>
          <View style={styles.monthDisplay}>
            <Text style={styles.monthText}>{months[selectedMonth]} {selectedYear}</Text>
          </View>
          <TouchableOpacity onPress={() => changeMonth(1)} style={styles.monthButton}>
            <Ionicons name="chevron-forward" size={24} color="#007AFF" />
          </TouchableOpacity>
        </View>

        {/* Summary Cards */}
        <View style={styles.summaryGrid}>
          <View style={[styles.summaryCard, { backgroundColor: '#FFEBEE' }]}>
            <Ionicons name="arrow-up-circle" size={32} color="#FF3B30" />
            <Text style={styles.summaryValue}>{formatCurrency(stats.totalOwed)}</Text>
            <Text style={styles.summaryLabel}>Debt Added</Text>
            <Text style={styles.summaryCount}>{stats.newDebts} entries</Text>
          </View>

          <View style={[styles.summaryCard, { backgroundColor: '#E8F5E9' }]}>
            <Ionicons name="arrow-down-circle" size={32} color="#34C759" />
            <Text style={styles.summaryValue}>{formatCurrency(stats.totalPaid)}</Text>
            <Text style={styles.summaryLabel}>Paid</Text>
            <Text style={styles.summaryCount}>{payments.filter(p => filterByMonth(p.date)).length} payments</Text>
          </View>

          <View style={[styles.summaryCard, { backgroundColor: '#E3F2FD' }]}>
            <Ionicons name="bar-chart" size={32} color="#007AFF" />
            <Text style={styles.summaryValue}>{formatCurrency(stats.totalOwed - stats.totalPaid)}</Text>
            <Text style={styles.summaryLabel}>Net Balance</Text>
            <Text style={[styles.summaryCount, { color: stats.totalOwed > stats.totalPaid ? '#FF3B30' : '#34C759' }]}>
              {stats.totalOwed > stats.totalPaid ? 'Added debt' : 'Reduced debt'}
            </Text>
          </View>

          <View style={[styles.summaryCard, { backgroundColor: '#FFF3E0' }]}>
            <Ionicons name="checkmark-circle" size={32} color="#FF9500" />
            <Text style={styles.summaryValue}>{stats.clearedCustomers}</Text>
            <Text style={styles.summaryLabel}>Cleared</Text>
            <Text style={styles.summaryCount}>customers</Text>
          </View>
        </View>

        {/* Chart Section */}
        <View style={styles.chartCard}>
          <Text style={styles.cardTitle}>Last 6 Months Trend</Text>
          <View style={styles.chartLegend}>
            <View style={styles.legendItem}>
              <View style={[styles.legendDot, { backgroundColor: '#FF3B30' }]} />
              <Text style={styles.legendText}>Debt Added</Text>
            </View>
            <View style={styles.legendItem}>
              <View style={[styles.legendDot, { backgroundColor: '#34C759' }]} />
              <Text style={styles.legendText}>Paid</Text>
            </View>
          </View>
          <View style={styles.chart}>
            {chartData.map((data, index) => (
              <View key={index} style={styles.chartBar}>
                <View style={styles.chartBars}>
                  <View
                    style={[
                      styles.barOwed,
                      { height: `${(data.owed / maxValue) * 100}%` }
                    ]}
                  />
                  <View
                    style={[
                      styles.barPaid,
                      { height: `${(data.paid / maxValue) * 100}%` }
                    ]}
                  />
                </View>
                <Text style={styles.chartLabel}>{data.month}</Text>
              </View>
            ))}
          </View>
        </View>

        {/* Top Debtors Table */}
        <View style={styles.tableCard}>
          <View style={styles.tableHeader}>
            <Text style={styles.cardTitle}>Top Debtors</Text>
            <Text style={styles.tableSubtitle}>Customers with highest outstanding balance</Text>
          </View>

          {topDebtors.length === 0 ? (
            <View style={styles.emptyTable}>
              <Ionicons name="checkmark-circle-outline" size={48} color="#34C759" />
              <Text style={styles.emptyTableText}>No active debts!</Text>
            </View>
          ) : (
            <>
              <View style={styles.tableHeaderRow}>
                <Text style={[styles.tableHeaderCell, { flex: 0.8 }]}>Rank</Text>
                <Text style={[styles.tableHeaderCell, { flex: 2 }]}>Customer</Text>
                <Text style={[styles.tableHeaderCell, { flex: 1.2, textAlign: 'right' }]}>Amount</Text>
                <Text style={[styles.tableHeaderCell, { flex: 1, textAlign: 'center' }]}>Debts</Text>
              </View>

              {topDebtors.map((debtor, index) => (
                <TouchableOpacity
                  key={debtor.customerId}
                  style={styles.tableRow}
                  onPress={() => router.push({
                    pathname: '/debt/[id]',
                    params: { id: debtor.customerId }
                  })}
                >
                  <View style={styles.rankBadge}>
                    <Text style={styles.rankText}>{index + 1}</Text>
                  </View>
                  <Text style={styles.tableCell} numberOfLines={1}>{debtor.customerName}</Text>
                  <Text style={[styles.tableCell, styles.amountCell]}>
                    {formatCurrency(debtor.totalOwed)}
                  </Text>
                  <View style={styles.debtCountBadge}>
                    <Text style={styles.debtCountText}>{debtor.debtCount}</Text>
                  </View>
                </TouchableOpacity>
              ))}
            </>
          )}
        </View>

        {/* Export Options */}
        <View style={styles.exportCard}>
          <Text style={styles.cardTitle}>Export Report</Text>
          <Text style={styles.exportDescription}>
            Download monthly debt report for {months[selectedMonth]} {selectedYear}
          </Text>

          <View style={styles.exportButtons}>
            <TouchableOpacity
              style={styles.exportOptionButton}
              onPress={generateCSV}
              disabled={exporting}
            >
              <Ionicons name="document-text" size={24} color="#34C759" />
              <Text style={styles.exportOptionText}>Export as CSV</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.exportOptionButton}
              onPress={generatePDF}
              disabled={exporting}
            >
              <Ionicons name="document" size={24} color="#FF3B30" />
              <Text style={styles.exportOptionText}>Export as PDF</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Overall Stats */}
        <View style={styles.overallCard}>
          <Text style={styles.cardTitle}>Overall Statistics</Text>
          <View style={styles.overallStats}>
            <View style={styles.overallStat}>
              <Text style={styles.overallLabel}>Total Customers</Text>
              <Text style={styles.overallValue}>{customers.length}</Text>
            </View>
            <View style={styles.overallStat}>
              <Text style={styles.overallLabel}>Active Debts</Text>
              <Text style={styles.overallValue}>
                {customers.filter(c => c.status === 'active').length}
              </Text>
            </View>
            <View style={styles.overallStat}>
              <Text style={styles.overallLabel}>Total Outstanding</Text>
              <Text style={[styles.overallValue, { color: '#FF3B30' }]}>
                {formatCurrency(customers.reduce((sum, c) => sum + c.totalOwed, 0))}
              </Text>
            </View>
          </View>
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
  loadingText: {
    marginTop: 12,
    fontSize: 16,
    color: '#666',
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
  headerTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
  },
  exportButton: {
    padding: 8,
  },
  content: {
    padding: 16,
  },
  monthSelector: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: 'white',
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  monthButton: {
    padding: 8,
  },
  monthDisplay: {
    flex: 1,
    alignItems: 'center',
  },
  monthText: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#333',
  },
  summaryGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginHorizontal: -6,
    marginBottom: 16,
  },
  summaryCard: {
    width: '48%',
    margin: '1%',
    padding: 16,
    borderRadius: 12,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  summaryValue: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#333',
    marginTop: 8,
  },
  summaryLabel: {
    fontSize: 14,
    color: '#666',
    marginTop: 4,
  },
  summaryCount: {
    fontSize: 12,
    color: '#999',
    marginTop: 2,
  },
  chartCard: {
    backgroundColor: 'white',
    borderRadius: 12,
    padding: 20,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  cardTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 8,
  },
  chartLegend: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 20,
    marginBottom: 20,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  legendDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
  },
  legendText: {
    fontSize: 12,
    color: '#666',
  },
  chart: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'flex-end',
    height: 200,
    paddingTop: 20,
  },
  chartBar: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'flex-end',
  },
  chartBars: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    height: 180,
    gap: 4,
  },
  barOwed: {
    width: 20,
    backgroundColor: '#FF3B30',
    borderRadius: 4,
    minHeight: 4,
  },
  barPaid: {
    width: 20,
    backgroundColor: '#34C759',
    borderRadius: 4,
    minHeight: 4,
  },
  chartLabel: {
    fontSize: 10,
    color: '#666',
    marginTop: 8,
  },
  tableCard: {
    backgroundColor: 'white',
    borderRadius: 12,
    padding: 20,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  tableHeader: {
    marginBottom: 16,
  },
  tableSubtitle: {
    fontSize: 12,
    color: '#999',
    marginTop: 4,
  },
  emptyTable: {
    alignItems: 'center',
    paddingVertical: 40,
  },
  emptyTableText: {
    fontSize: 16,
    color: '#666',
    marginTop: 12,
  },
  tableHeaderRow: {
    flexDirection: 'row',
    paddingVertical: 12,
    borderBottomWidth: 2,
    borderBottomColor: '#e0e0e0',
    marginBottom: 8,
  },
  tableHeaderCell: {
    fontSize: 12,
    fontWeight: '600',
    color: '#666',
    textTransform: 'uppercase',
  },
  tableRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  rankBadge: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#007AFF',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  rankText: {
    fontSize: 14,
    fontWeight: 'bold',
    color: 'white',
  },
  tableCell: {
    flex: 2,
    fontSize: 14,
    color: '#333',
  },
  amountCell: {
    flex: 1.2,
    fontWeight: '600',
    color: '#FF3B30',
    textAlign: 'right',
  },
  debtCountBadge: {
    flex: 1,
    alignItems: 'center',
    backgroundColor: '#f0f0f0',
    paddingVertical: 4,
    paddingHorizontal: 8,
    borderRadius: 12,
    marginLeft: 12,
  },
  debtCountText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#666',
  },
  exportCard: {
    backgroundColor: 'white',
    borderRadius: 12,
    padding: 20,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  exportDescription: {
    fontSize: 14,
    color: '#666',
    marginBottom: 16,
  },
  exportButtons: {
    flexDirection: 'row',
    gap: 12,
  },
  exportOptionButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    padding: 16,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: '#e0e0e0',
    backgroundColor: '#f9f9f9',
  },
  exportOptionText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#333',
  },
  overallCard: {
    backgroundColor: 'white',
    borderRadius: 12,
    padding: 20,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  overallStats: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginTop: 8,
  },
  overallStat: {
    alignItems: 'center',
  },
  overallLabel: {
    fontSize: 12,
    color: '#666',
    marginBottom: 4,
  },
  overallValue: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#333',
  },
});
