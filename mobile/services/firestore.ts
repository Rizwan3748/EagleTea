import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  Timestamp,
  updateDoc,
  where,
  writeBatch
} from 'firebase/firestore';
import { auth, db } from '../config/firebase';
import {
  Attendance,
  AttendanceFilter,
  Customer,
  CustomerFormData,
  DashboardStats,
  Debt,
  DebtFormData,
  Employee,
  EmployeeDebtPayment,
  EmployeeFormData,
  EmployeeTransaction,
  Expense,
  ExpenseFilter,
  ExpenseFormData,
  MonthlyReport,
  MonthlySalary,
  Note,
  NoteFormData,
  Payment,
  SalaryAdvance,
  SalaryPaymentRecord,
  SalaryReport
} from '../types';

// Helper function to convert Firestore timestamps to Date objects
const convertTimestamp = (timestamp: any): Date => {
  if (timestamp && timestamp.toDate) {
    return timestamp.toDate();
  }
  return timestamp instanceof Date ? timestamp : new Date(timestamp);
};

// Helper function to convert Date objects to Firestore timestamps
const convertToTimestamp = (date: Date): Timestamp => {
  return Timestamp.fromDate(date);
};

export class FirestoreService {
  // Employee Management
  static async addEmployee(data: EmployeeFormData): Promise<string> {
    try {
      const docRef = await addDoc(collection(db, 'employees'), {
        ...data,
        hireDate: convertToTimestamp(data.hireDate),
        status: 'active',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return docRef.id;
    } catch (error) {
  // ...removed console.error...
      throw error;
    }
  }

  static async createEmployee(data: EmployeeFormData): Promise<string> {
    return this.addEmployee(data);
  }

  static async updateEmployee(id: string, data: Partial<EmployeeFormData>): Promise<void> {
    try {
      await updateDoc(doc(db, 'employees', id), {
        ...data,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
  // ...removed console.error...
      throw error;
    }
  }

  static async deleteEmployee(id: string): Promise<void> {
    try {
      await deleteDoc(doc(db, 'employees', id));
    } catch (error) {
  // ...removed console.error...
      throw error;
    }
  }

  static async getEmployees(): Promise<Employee[]> {
    try {
      const querySnapshot = await getDocs(
        query(collection(db, 'employees'), orderBy('createdAt', 'desc'))
      );
      
      return querySnapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data(),
        hireDate: convertTimestamp(doc.data().hireDate),
        createdAt: convertTimestamp(doc.data().createdAt),
        updatedAt: convertTimestamp(doc.data().updatedAt),
      })) as Employee[];
    } catch (error) {
  // ...removed console.error...
      throw error;
    }
  }

  static async getEmployee(id: string): Promise<Employee | null> {
    try {
      const docSnapshot = await getDoc(doc(db, 'employees', id));
      if (docSnapshot.exists()) {
        const data = docSnapshot.data();
        return {
          id: docSnapshot.id,
          ...data,
          hireDate: convertTimestamp(data.hireDate),
          createdAt: convertTimestamp(data.createdAt),
          updatedAt: convertTimestamp(data.updatedAt),
        } as Employee;
      }
      return null;
    } catch (error) {
  // ...removed console.error...
      throw error;
    }
  }

  // Salary History Management
  static async updateEmployeeSalary(
    employeeId: string, 
    newSalaryPerDay: number, 
    effectiveDate: Date = new Date(new Date().setDate(new Date().getDate() + 1)),
    reason?: string
  ): Promise<void> {
    try {
      // Add to salary history
      await addDoc(collection(db, 'salaryHistory'), {
        employeeId,
        salaryPerDay: newSalaryPerDay,
        effectiveDate: convertToTimestamp(effectiveDate),
        reason: reason || 'Salary update',
        createdAt: serverTimestamp(),
        createdBy: auth.currentUser?.uid || 'unknown',
      });

      // Update employee's current salary
      await updateDoc(doc(db, 'employees', employeeId), {
        salaryPerDay: newSalaryPerDay,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      throw error;
    }
  }

  static async getSalaryHistory(employeeId: string): Promise<any[]> {
    try {
      const querySnapshot = await getDocs(
        query(
          collection(db, 'salaryHistory'),
          where('employeeId', '==', employeeId),
          orderBy('effectiveDate', 'desc')
        )
      );
      
      return querySnapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data(),
        effectiveDate: convertTimestamp(doc.data().effectiveDate),
        createdAt: convertTimestamp(doc.data().createdAt),
      }));
    } catch (error) {
      throw error;
    }
  }

  static async getSalaryForDate(employeeId: string, date: Date): Promise<number> {
    try {
      // Get all salary history entries before or on the given date
      const querySnapshot = await getDocs(
        query(
          collection(db, 'salaryHistory'),
          where('employeeId', '==', employeeId),
          where('effectiveDate', '<=', convertToTimestamp(date)),
          orderBy('effectiveDate', 'desc'),
          limit(1)
        )
      );
      
      if (!querySnapshot.empty) {
        return querySnapshot.docs[0].data().salaryPerDay;
      }
      
      // If no history found, get current salary from employee
      const employee = await this.getEmployee(employeeId);
      return employee?.salaryPerDay || 0;
    } catch (error) {
      // Fallback to employee's current salary
      const employee = await this.getEmployee(employeeId);
      return employee?.salaryPerDay || 0;
    }
  }

  // Attendance Management
  static async markAttendance(data: Omit<Attendance, 'id' | 'createdAt' | 'salaryPerDay'>): Promise<string> {
    try {
      // Get the salary rate for this date
      const salaryForDate = await this.getSalaryForDate(data.employeeId, data.date);
      
      const docRef = await addDoc(collection(db, 'attendance'), {
        ...data,
        salaryPerDay: salaryForDate, // Store salary at time of attendance
        date: convertToTimestamp(data.date),
        checkInTime: data.checkInTime ? convertToTimestamp(data.checkInTime) : null,
        checkOutTime: data.checkOutTime ? convertToTimestamp(data.checkOutTime) : null,
        createdAt: serverTimestamp(),
      });
      
      // Update the monthly salary record to reflect the new attendance
      const month = data.date.getMonth() + 1;
      const year = data.date.getFullYear();
      try {
        await this.updateMonthlySalaryAfterAttendance(data.employeeId, month, year);
      } catch (updateError) {
        // Don't throw - attendance was marked successfully
      }
      
      return docRef.id;
    } catch (error) {
  // ...removed console.error...
      throw error;
    }
  }

  static async getEmployeeAttendance(employeeId: string, year: number, month: number): Promise<Attendance[]> {
    try {
      const startDate = new Date(year, month - 1, 1);
      const endDate = new Date(year, month, 0, 23, 59, 59);

      // Simplified query without composite index requirement
      const q = query(
        collection(db, 'attendance'),
        where('employeeId', '==', employeeId)
      );

      const querySnapshot = await getDocs(q);
      
      // Get employee for fallback salary
      const employee = await this.getEmployee(employeeId);
      const fallbackSalary = employee?.salaryPerDay || 0;
      
      // Filter and sort on client side
      const allAttendance = querySnapshot.docs.map(doc => {
        const data = doc.data();
        return {
          id: doc.id,
          ...data,
          date: convertTimestamp(data.date),
          // Use stored salary, or fallback to getting salary for that date if not stored (old records)
          salaryPerDay: data.salaryPerDay || fallbackSalary,
          checkInTime: data.checkInTime ? convertTimestamp(data.checkInTime) : undefined,
          checkOutTime: data.checkOutTime ? convertTimestamp(data.checkOutTime) : undefined,
          createdAt: convertTimestamp(data.createdAt),
        };
      }) as Attendance[];

      // Filter by date range and sort
      return allAttendance
        .filter(a => a.date >= startDate && a.date <= endDate)
        .sort((a, b) => a.date.getTime() - b.date.getTime());
    } catch (error) {
  // ...removed console.error...
      throw error;
    }
  }

  static async getAttendance(filter?: AttendanceFilter): Promise<Attendance[]> {
    try {
      let q = query(collection(db, 'attendance'), orderBy('date', 'desc'));

      if (filter?.employeeId) {
        q = query(q, where('employeeId', '==', filter.employeeId));
      }

      if (filter?.status) {
        q = query(q, where('status', '==', filter.status));
      }

      if (filter?.startDate) {
        q = query(q, where('date', '>=', convertToTimestamp(filter.startDate)));
      }

      if (filter?.endDate) {
        q = query(q, where('date', '<=', convertToTimestamp(filter.endDate)));
      }

      const querySnapshot = await getDocs(q);
      
      return querySnapshot.docs.map(doc => {
        const data = doc.data();
        return {
          id: doc.id,
          ...data,
          date: convertTimestamp(data.date),
          checkInTime: data.checkInTime ? convertTimestamp(data.checkInTime) : undefined,
          checkOutTime: data.checkOutTime ? convertTimestamp(data.checkOutTime) : undefined,
          createdAt: convertTimestamp(data.createdAt),
        };
      }) as Attendance[];
    } catch (error) {
  // ...removed console.error...
      throw error;
    }
  }

  // Salary Advances
  static async addSalaryAdvance(data: Omit<SalaryAdvance, 'id' | 'createdAt'>): Promise<string> {
    try {
      const docRef = await addDoc(collection(db, 'salaryAdvances'), {
        ...data,
        date: convertToTimestamp(data.date),
        createdAt: serverTimestamp(),
      });
      
      // Record transaction for comprehensive tracking
      await this.recordEmployeeTransaction(
        data.employeeId,
        data.type,
        data.amount,
        data.description
      );
      
      // If this is a bonus or deduction, update the monthly salary record
      if (data.type === 'bonus' || data.type === 'deduction') {
        const month = data.date.getMonth() + 1;
        const year = data.date.getFullYear();
        await this.updateMonthlySalaryAfterAttendance(data.employeeId, month, year);
      }
      
      return docRef.id;
    } catch (error) {
  // ...removed console.error...
      throw error;
    }
  }

  static async getSalaryAdvances(employeeId: string): Promise<SalaryAdvance[]> {
    try {
      // Simplified query without composite index requirement
      const querySnapshot = await getDocs(
        query(
          collection(db, 'salaryAdvances'),
          where('employeeId', '==', employeeId)
        )
      );
      
      const advances = querySnapshot.docs.map(doc => {
        const data = doc.data();
        return {
          id: doc.id,
          ...data,
          date: convertTimestamp(data.date),
          createdAt: convertTimestamp(data.createdAt),
        };
      }) as SalaryAdvance[];

      // Sort on client side
      return advances.sort((a, b) => b.date.getTime() - a.date.getTime());
    } catch (error) {
  // ...removed console.error...
      throw error;
    }
  }

  // Monthly Salary Management
  static async getMonthlySalaries(employeeId: string): Promise<MonthlySalary[]> {
    try {
      const querySnapshot = await getDocs(
        query(
          collection(db, 'monthlySalaries'),
          where('employeeId', '==', employeeId)
        )
      );
      
      const salaries = querySnapshot.docs.map(doc => {
        const data = doc.data();
        return {
          id: doc.id,
          ...data,
          advancesDeducted: data.advancesDeducted || 0,
          payments: data.payments ? data.payments.map((p: any) => ({
            amount: p.amount,
            date: convertTimestamp(p.date),
            description: p.description,
            advancesDeducted: p.advancesDeducted || 0,
          })) : [],
          createdAt: convertTimestamp(data.createdAt),
          updatedAt: convertTimestamp(data.updatedAt),
        };
      }) as MonthlySalary[];

      // Sort by year and month (most recent first)
      return salaries.sort((a, b) => {
        if (a.year !== b.year) return b.year - a.year;
        return b.month - a.month;
      });
    } catch (error) {
  // ...removed console.error...
      throw error;
    }
  }

  static async getOrCreateMonthlySalary(
    employeeId: string,
    month: number,
    year: number
  ): Promise<string> {
    try {
      // Check if monthly salary record exists
      const querySnapshot = await getDocs(
        query(
          collection(db, 'monthlySalaries'),
          where('employeeId', '==', employeeId),
          where('month', '==', month),
          where('year', '==', year)
        )
      );

      if (!querySnapshot.empty) {
        return querySnapshot.docs[0].id;
      }

      // Create new monthly salary record
      const employee = await this.getEmployee(employeeId);
      if (!employee) throw new Error('Employee not found');

      // Get attendance for the month
      const attendance = await this.getEmployeeAttendance(employeeId, year, month);
      const daysPresent = attendance.filter(a => a.status === 'present').length;
      const daysHalfDay = attendance.filter(a => a.status === 'half_day').length;
      const daysAbsent = attendance.filter(a => a.status === 'absent').length;

      // Calculate base salary
      const baseSalary = (daysPresent * employee.salaryPerDay) + (daysHalfDay * employee.salaryPerDay * 0.5);

      // Get adjustments for the month
      const monthStart = new Date(year, month - 1, 1);
      const monthEnd = new Date(year, month, 0, 23, 59, 59);
      
      const adjustments = await this.getSalaryAdvances(employeeId);
      const monthAdjustments = adjustments.filter(
        adj => adj.date >= monthStart && adj.date <= monthEnd
      );

      const bonuses = monthAdjustments
        .filter(adj => adj.type === 'bonus')
        .reduce((sum, adj) => sum + adj.amount, 0);

      const deductions = monthAdjustments
        .filter(adj => adj.type === 'deduction')
        .reduce((sum, adj) => sum + adj.amount, 0);

      // In new system: advances are tracked separately in debt, not deducted from salary
      const totalSalary = baseSalary + bonuses - deductions;

      // Create the record
      const docRef = await addDoc(collection(db, 'monthlySalaries'), {
        employeeId,
        month,
        year,
        daysPresent,
        daysHalfDay,
        daysAbsent,
        baseSalary,
        advances: 0, // No longer tracked in salary - handled in debt
        bonuses,
        deductions,
        totalSalary,
        paidAmount: 0,
        advancesDeducted: 0,
        payments: [],
        status: 'pending',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      return docRef.id;
    } catch (error) {
  // ...removed console.error...
      throw error;
    }
  }

  static async updateMonthlySalaryAfterAttendance(
    employeeId: string,
    month: number,
    year: number
  ): Promise<void> {
    try {
      // Find the monthly salary record
      const querySnapshot = await getDocs(
        query(
          collection(db, 'monthlySalaries'),
          where('employeeId', '==', employeeId),
          where('month', '==', month),
          where('year', '==', year)
        )
      );

      if (querySnapshot.empty) {
        // No record exists yet, nothing to update
        return;
      }

      const salaryDocId = querySnapshot.docs[0].id;
      const salaryRef = doc(db, 'monthlySalaries', salaryDocId);

      // Get employee data
      const employee = await this.getEmployee(employeeId);
      if (!employee) throw new Error('Employee not found');

      // Recalculate attendance
      const attendance = await this.getEmployeeAttendance(employeeId, year, month);
      const daysPresent = attendance.filter(a => a.status === 'present').length;
      const daysHalfDay = attendance.filter(a => a.status === 'half_day').length;
      const daysAbsent = attendance.filter(a => a.status === 'absent').length;

      // Recalculate base salary
      const baseSalary = (daysPresent * employee.salaryPerDay) + (daysHalfDay * employee.salaryPerDay * 0.5);

      // Get adjustments for the month
      const monthStart = new Date(year, month - 1, 1);
      const monthEnd = new Date(year, month, 0, 23, 59, 59);
      
      const adjustments = await this.getSalaryAdvances(employeeId);
      const monthAdjustments = adjustments.filter(
        adj => adj.date >= monthStart && adj.date <= monthEnd
      );

      const bonuses = monthAdjustments
        .filter(adj => adj.type === 'bonus')
        .reduce((sum, adj) => sum + adj.amount, 0);

      const deductions = monthAdjustments
        .filter(adj => adj.type === 'deduction')
        .reduce((sum, adj) => sum + adj.amount, 0);

      const totalSalary = baseSalary + bonuses - deductions;

      // Get current paid amount to determine status
      const currentData = querySnapshot.docs[0].data();
      const paidAmount = currentData.paidAmount || 0;
      
      let status: 'pending' | 'partial' | 'paid' = 'pending';
      if (paidAmount >= totalSalary) {
        status = 'paid';
      } else if (paidAmount > 0) {
        status = 'partial';
      }

      // Update the record with recalculated values
      await updateDoc(salaryRef, {
        daysPresent,
        daysHalfDay,
        daysAbsent,
        baseSalary,
        bonuses,
        deductions,
        totalSalary,
        status,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
  // ...removed console.error...
      throw error;
    }
  }

  static async recordSalaryPayment(
    monthlySalaryId: string,
    amount: number,
    description: string,
    advancesToDeduct?: number
  ): Promise<void> {
    try {
      const salaryRef = doc(db, 'monthlySalaries', monthlySalaryId);
      let salaryDoc = await getDoc(salaryRef);

      if (!salaryDoc.exists()) {
        throw new Error('Monthly salary record not found');
      }

      let salaryData = salaryDoc.data();
      
      // IMPORTANT: Refresh the monthly salary to ensure we have the latest totalSalary
      // This is crucial when attendance was recently marked
      try {
        await this.updateMonthlySalaryAfterAttendance(
          salaryData.employeeId,
          salaryData.month,
          salaryData.year
        );
        // Re-fetch the updated salary data
        salaryDoc = await getDoc(salaryRef);
        if (salaryDoc.exists()) {
          salaryData = salaryDoc.data();
        }
      } catch (refreshError) {
        // Silently use existing data if refresh fails
      }

      const currentPaidAmount = salaryData.paidAmount || 0;
      const totalSalary = salaryData.totalSalary;
      
      // New system: No validation - can pay any amount (useful for advances/prepayments)
      const newPaidAmount = currentPaidAmount + amount;

      // Create payment record
      const paymentRecord: SalaryPaymentRecord = {
        amount,
        date: new Date(),
        description,
        advancesDeducted: 0, // No longer used in new system
      };

      // Get existing payments
      const existingPayments = salaryData.payments || [];
      const updatedPayments = [
        ...existingPayments.map((p: any) => ({
          amount: p.amount,
          date: convertToTimestamp(p.date instanceof Date ? p.date : convertTimestamp(p.date)),
          description: p.description,
          advancesDeducted: p.advancesDeducted || 0,
        })),
        {
          amount: paymentRecord.amount,
          date: convertToTimestamp(paymentRecord.date),
          description: paymentRecord.description,
          advancesDeducted: 0,
        },
      ];

      // Determine status based on total salary
      let status: 'pending' | 'partial' | 'paid' = 'pending';
      if (newPaidAmount >= totalSalary) {
        status = 'paid';
      } else if (newPaidAmount > 0) {
        status = 'partial';
      }

      // Update the document
      await updateDoc(salaryRef, {
        paidAmount: newPaidAmount,
        advancesDeducted: 0, // No longer used in new system
        payments: updatedPayments,
        status,
        updatedAt: serverTimestamp(),
      });

      // Record transaction for comprehensive tracking AFTER updating the salary record
      // This ensures we use the updated paidAmount when calculating debt impact
      await this.recordEmployeeTransaction(
        salaryData.employeeId,
        'salary_payment',
        amount,
        description,
        monthlySalaryId,
        currentPaidAmount // Pass the PREVIOUS paid amount (before this payment)
      );
    } catch (error) {
  // ...removed console.error...
      throw error;
    }
  }

  // Employee Debt Management (when employee owes money)
  static async recordEmployeeDebtPayment(
    employeeId: string,
    amount: number,
    description: string
  ): Promise<string> {
    try {
      const docRef = await addDoc(collection(db, 'employeeDebtPayments'), {
        employeeId,
        amount,
        description,
        date: convertToTimestamp(new Date()),
        createdAt: serverTimestamp(),
      });
      
      // Record transaction for comprehensive tracking
      await this.recordEmployeeTransaction(
        employeeId,
        'debt_payment',
        amount,
        description
      );
      
      return docRef.id;
    } catch (error) {
  // ...removed console.error...
      throw error;
    }
  }

  static async getEmployeeDebtPayments(employeeId: string): Promise<EmployeeDebtPayment[]> {
    try {
      const querySnapshot = await getDocs(
        query(
          collection(db, 'employeeDebtPayments'),
          where('employeeId', '==', employeeId)
        )
      );
      
      const payments = querySnapshot.docs.map(doc => {
        const data = doc.data();
        return {
          id: doc.id,
          ...data,
          date: convertTimestamp(data.date),
          createdAt: convertTimestamp(data.createdAt),
        };
      }) as EmployeeDebtPayment[];

      // Sort by date (most recent first)
      return payments.sort((a, b) => b.date.getTime() - a.date.getTime());
    } catch (error) {
  // ...removed console.error...
      throw error;
    }
  }

  static async calculateEmployeeDebt(employeeId: string): Promise<number> {
    try {
      // Get all transactions
      const transactions = await this.getEmployeeTransactions(employeeId);
      
      // Calculate debt from all transactions
      const totalDebt = transactions.reduce((sum, transaction) => sum + transaction.debtImpact, 0);

      return Math.max(0, totalDebt);
    } catch (error) {
  // ...removed console.error...
      throw error;
    }
  }

  // Comprehensive Transaction Management
  static async recordEmployeeTransaction(
    employeeId: string,
    type: 'advance' | 'bonus' | 'deduction' | 'salary_payment' | 'debt_payment',
    amount: number,
    description: string,
    monthlySalaryId?: string,
    currentPaidAmount?: number // Pass current paid amount for accurate debt calculation
  ): Promise<string> {
    try {
      // Calculate debt impact based on transaction type
      let debtImpact = 0;
      switch (type) {
        case 'advance':
          debtImpact = amount; // Employee owes more
          break;
        case 'salary_payment':
          // For salary payments, we need to check if it exceeds the remaining salary due
          if (monthlySalaryId) {
            try {
              const salaryRef = doc(db, 'monthlySalaries', monthlySalaryId);
              const salaryDoc = await getDoc(salaryRef);
              if (salaryDoc.exists()) {
                const salaryData = salaryDoc.data();
                const totalSalary = salaryData.totalSalary;
                // Use the PREVIOUS paid amount (before this payment) to calculate remaining salary
                const previousPaidAmount = currentPaidAmount !== undefined ? currentPaidAmount : (salaryData.paidAmount || 0);
                const remainingSalary = Math.max(0, totalSalary - previousPaidAmount);
                
                // Check if employee is already overpaid
                if (previousPaidAmount > totalSalary) {
                  // Employee is already overpaid, so any additional payment is debt
                  debtImpact = amount;
                } else if (amount > remainingSalary) {
                  // If payment exceeds remaining salary, the excess becomes debt
                  const excess = amount - remainingSalary;
                  debtImpact = excess; // Employee owes the excess amount
                } else {
                  // If payment is within remaining salary, no debt impact
                  debtImpact = 0;
                }
              } else {
                // If no salary record, treat as advance
                debtImpact = amount;
              }
            } catch (error) {
              // If error getting salary data, treat as advance
              debtImpact = amount;
            }
          } else {
            // If no monthly salary ID, treat as advance
            debtImpact = amount;
          }
          break;
        case 'debt_payment':
          debtImpact = -amount; // Debt reduced by repayment
          break;
        case 'bonus':
          debtImpact = 0; // Bonuses don't affect debt
          break;
        case 'deduction':
          debtImpact = 0; // Deductions don't affect debt
          break;
      }

      const docRef = await addDoc(collection(db, 'employeeTransactions'), {
        employeeId,
        type,
        amount,
        description,
        date: convertToTimestamp(new Date()),
        monthlySalaryId: monthlySalaryId || null,
        debtImpact,
        createdAt: serverTimestamp(),
      });

      return docRef.id;
    } catch (error) {
  // ...removed console.error...
      throw error;
    }
  }

  static async getEmployeeTransactions(employeeId: string): Promise<EmployeeTransaction[]> {
    try {
      const querySnapshot = await getDocs(
        query(
          collection(db, 'employeeTransactions'),
          where('employeeId', '==', employeeId)
        )
      );
      
      const transactions = querySnapshot.docs.map(doc => {
        const data = doc.data();
        return {
          id: doc.id,
          ...data,
          date: convertTimestamp(data.date),
          createdAt: convertTimestamp(data.createdAt),
        };
      }) as EmployeeTransaction[];

      // Sort by date (most recent first)
      return transactions.sort((a, b) => b.date.getTime() - a.date.getTime());
    } catch (error) {
  // ...removed console.error...
      throw error;
    }
  }

  // Customer Management
  static async createCustomer(data: CustomerFormData): Promise<string> {
    try {
      const docRef = await addDoc(collection(db, 'customers'), {
        ...data,
        startDate: convertToTimestamp(data.startDate),
        status: 'active',
        totalOwed: 0,
        surplus: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return docRef.id;
    } catch (error) {
  // ...removed console.error...
      throw error;
    }
  }

  static async updateCustomer(id: string, data: Partial<CustomerFormData>): Promise<void> {
    try {
      const updateData: any = {
        ...data,
        updatedAt: serverTimestamp(),
      };

      if (data.startDate) {
        updateData.startDate = convertToTimestamp(data.startDate);
      }

      await updateDoc(doc(db, 'customers', id), updateData);
    } catch (error) {
  // ...removed console.error...
      throw error;
    }
  }

  static async deleteCustomer(id: string): Promise<void> {
    try {
      // Delete all debts for this customer first
      const debtsQuery = query(
        collection(db, 'debts'),
        where('customerId', '==', id)
      );
      const debtsSnapshot = await getDocs(debtsQuery);
      
      const batch = writeBatch(db);
      debtsSnapshot.docs.forEach(debtDoc => {
        batch.delete(debtDoc.ref);
      });
      batch.delete(doc(db, 'customers', id));
      await batch.commit();
    } catch (error) {
  // ...removed console.error...
      throw error;
    }
  }

  static async getCustomers(): Promise<Customer[]> {
    try {
      const querySnapshot = await getDocs(
        query(collection(db, 'customers'), orderBy('createdAt', 'desc'))
      );
      
      return querySnapshot.docs.map(doc => {
        const data = doc.data();
        return {
          id: doc.id,
          ...data,
          startDate: convertTimestamp(data.startDate),
          lastClearedDate: data.lastClearedDate ? convertTimestamp(data.lastClearedDate) : undefined,
          createdAt: convertTimestamp(data.createdAt),
          updatedAt: convertTimestamp(data.updatedAt),
        };
      }) as Customer[];
    } catch (error) {
  // ...removed console.error...
      throw error;
    }
  }

  static async getCustomer(id: string): Promise<Customer | null> {
    try {
      const docSnapshot = await getDoc(doc(db, 'customers', id));
      if (docSnapshot.exists()) {
        const data = docSnapshot.data();
        return {
          id: docSnapshot.id,
          ...data,
          startDate: convertTimestamp(data.startDate),
          lastClearedDate: data.lastClearedDate ? convertTimestamp(data.lastClearedDate) : undefined,
          createdAt: convertTimestamp(data.createdAt),
          updatedAt: convertTimestamp(data.updatedAt),
        } as Customer;
      }
      return null;
    } catch (error) {
  // ...removed console.error...
      throw error;
    }
  }

  // Debt Management
  static async addDebt(data: DebtFormData): Promise<string> {
    try {
      const batch = writeBatch(db);
      
      // Add debt document
      const debtRef = doc(collection(db, 'debts'));
      batch.set(debtRef, {
        ...data,
        date: convertToTimestamp(data.date),
        paid: false,
        createdAt: serverTimestamp(),
      });

      // Update customer totalOwed and apply surplus
      const customerRef = doc(db, 'customers', data.customerId);
      const customerDoc = await getDoc(customerRef);
      if (customerDoc.exists()) {
        const currentTotal = customerDoc.data().totalOwed || 0;
        const currentSurplus = customerDoc.data().surplus || 0;
        
        let newTotal = currentTotal + data.amount;
        let newSurplus = currentSurplus;
        
        // Apply surplus to new debt if available
        if (currentSurplus > 0) {
          if (currentSurplus >= data.amount) {
            // Surplus covers entire debt
            newSurplus = currentSurplus - data.amount;
            newTotal = currentTotal; // Don't increase total
          } else {
            // Surplus covers partial debt
            newTotal = currentTotal + (data.amount - currentSurplus);
            newSurplus = 0;
          }
        }
        
        // Determine status
        let status = 'active';
        if (newTotal === 0 && newSurplus > 0) {
          status = 'surplus';
        } else if (newTotal === 0) {
          status = 'cleared';
        }
        
        batch.update(customerRef, {
          totalOwed: newTotal,
          surplus: newSurplus,
          status,
          updatedAt: serverTimestamp(),
        });
      }

      await batch.commit();
      return debtRef.id;
    } catch (error) {
  // ...removed console.error...
      throw error;
    }
  }

  static async getDebts(customerId?: string): Promise<Debt[]> {
    try {
      let q;
      
      if (customerId) {
        // When filtering by customer, query by customerId only and sort in memory
        q = query(collection(db, 'debts'), where('customerId', '==', customerId));
      } else {
        // When getting all debts, just order by date
        q = query(collection(db, 'debts'), orderBy('date', 'desc'));
      }

      const querySnapshot = await getDocs(q);
      
      const debts = querySnapshot.docs.map(doc => {
        const data = doc.data();
        return {
          id: doc.id,
          ...data,
          date: convertTimestamp(data.date),
          paymentDate: data.paymentDate ? convertTimestamp(data.paymentDate) : undefined,
          createdAt: convertTimestamp(data.createdAt),
        };
      }) as Debt[];
      
      // Sort in memory by date descending
      return debts.sort((a, b) => b.date.getTime() - a.date.getTime());
    } catch (error) {
  // ...removed console.error...
      throw error;
    }
  }

  static async recordPayment(customerId: string, amount: number, description: string): Promise<void> {
    try {
      const batch = writeBatch(db);
      
      // Add payment document
      const paymentRef = doc(collection(db, 'payments'));
      batch.set(paymentRef, {
        customerId,
        amount,
        description,
        date: serverTimestamp(),
        createdAt: serverTimestamp(),
      });

      // Update customer totalOwed and handle surplus
      const customerRef = doc(db, 'customers', customerId);
      const customerDoc = await getDoc(customerRef);
      if (customerDoc.exists()) {
        const currentTotal = customerDoc.data().totalOwed || 0;
        const currentSurplus = customerDoc.data().surplus || 0;
        
        let newTotal = 0;
        let newSurplus = currentSurplus;
        
        if (amount <= currentTotal) {
          // Payment covers part or all of debt
          newTotal = currentTotal - amount;
        } else {
          // Overpayment - create surplus
          newTotal = 0;
          newSurplus = currentSurplus + (amount - currentTotal);
        }
        
        // Determine status
        let status = 'active';
        let updateData: any = {
          totalOwed: newTotal,
          surplus: newSurplus,
          status,
          updatedAt: serverTimestamp(),
        };
        
        // Track when debt was cleared
        if (newTotal === 0 && currentTotal > 0) {
          updateData.lastClearedDate = serverTimestamp();
        }
        
        if (newTotal === 0 && newSurplus > 0) {
          status = 'surplus';
          updateData.status = status;
        } else if (newTotal === 0) {
          status = 'cleared';
          updateData.status = status;
        }
        
        batch.update(customerRef, updateData);
      }

      await batch.commit();
    } catch (error) {
  // ...removed console.error...
      throw error;
    }
  }

  static async getPayments(customerId?: string): Promise<Payment[]> {
    try {
      let q;
      
      if (customerId) {
        // When filtering by customer, query by customerId only and sort in memory
        q = query(collection(db, 'payments'), where('customerId', '==', customerId));
      } else {
        // When getting all payments, just order by date
        q = query(collection(db, 'payments'), orderBy('date', 'desc'));
      }

      const querySnapshot = await getDocs(q);
      
      const payments = querySnapshot.docs.map(doc => {
        const data = doc.data();
        return {
          id: doc.id,
          ...data,
          date: convertTimestamp(data.date),
          createdAt: convertTimestamp(data.createdAt),
        };
      }) as Payment[];
      
      // Sort in memory by date descending
      return payments.sort((a, b) => b.date.getTime() - a.date.getTime());
    } catch (error) {
  // ...removed console.error...
      throw error;
    }
  }

  static async deleteDebt(debtId: string, customerId: string, amount: number): Promise<void> {
    try {
      const batch = writeBatch(db);
      
      // Delete debt document
      batch.delete(doc(db, 'debts', debtId));

      // Update customer totalOwed
      const customerRef = doc(db, 'customers', customerId);
      const customerDoc = await getDoc(customerRef);
      if (customerDoc.exists()) {
        const currentTotal = customerDoc.data().totalOwed || 0;
        const newTotal = Math.max(0, currentTotal - amount);
        
        batch.update(customerRef, {
          totalOwed: newTotal,
          status: newTotal === 0 ? 'cleared' : 'active',
          updatedAt: serverTimestamp(),
        });
      }

      await batch.commit();
    } catch (error) {
  // ...removed console.error...
      throw error;
    }
  }

  static async deletePayment(paymentId: string, customerId: string, amount: number): Promise<void> {
    try {
      const batch = writeBatch(db);
      
      // Delete payment document
      batch.delete(doc(db, 'payments', paymentId));

      // Update customer totalOwed (add back the payment amount)
      const customerRef = doc(db, 'customers', customerId);
      const customerDoc = await getDoc(customerRef);
      if (customerDoc.exists()) {
        const currentTotal = customerDoc.data().totalOwed || 0;
        const newTotal = currentTotal + amount;
        
        batch.update(customerRef, {
          totalOwed: newTotal,
          status: 'active', // Revert to active since we're removing a payment
          updatedAt: serverTimestamp(),
        });
      }

      await batch.commit();
    } catch (error) {
  // ...removed console.error...
      throw error;
    }
  }

  // Expense Management
  static async addExpense(data: ExpenseFormData): Promise<string> {
    try {
      // Clean data - remove undefined values for Firebase
      const cleanData: any = {
        category: data.category,
        itemName: data.itemName,
        amount: data.amount,
        date: convertToTimestamp(data.date),
        createdAt: serverTimestamp(),
      };

      // Only add optional fields if they have values
      if (data.description) cleanData.description = data.description;
      if (data.quantity !== undefined && data.quantity !== null) cleanData.quantity = data.quantity;
      if (data.unit) cleanData.unit = data.unit;
      if (data.linkedEmployeeId) cleanData.linkedEmployeeId = data.linkedEmployeeId;
      if (data.linkedEmployeeName) cleanData.linkedEmployeeName = data.linkedEmployeeName;
      if (data.tag) cleanData.tag = data.tag;

      const docRef = await addDoc(collection(db, 'expenses'), cleanData);
      return docRef.id;
    } catch (error) {
  // ...removed console.error...
      throw error;
    }
  }

  static async getExpenses(filter?: ExpenseFilter): Promise<Expense[]> {
    try {
      let q = query(collection(db, 'expenses'), orderBy('date', 'desc'));

      if (filter?.category) {
        q = query(q, where('category', '==', filter.category));
      }

      if (filter?.startDate) {
        q = query(q, where('date', '>=', convertToTimestamp(filter.startDate)));
      }

      if (filter?.endDate) {
        q = query(q, where('date', '<=', convertToTimestamp(filter.endDate)));
      }

      const querySnapshot = await getDocs(q);
      
      return querySnapshot.docs.map(doc => {
        const data = doc.data();
        return {
          id: doc.id,
          ...data,
          date: convertTimestamp(data.date),
          createdAt: convertTimestamp(data.createdAt),
        };
      }) as Expense[];
    } catch (error) {
  // ...removed console.error...
      throw error;
    }
  }

  static async updateExpense(id: string, data: Partial<ExpenseFormData>): Promise<void> {
    try {
      // Clean data - remove undefined values for Firebase
      const updateData: any = {};

      // Only add fields that are explicitly provided
      if (data.category !== undefined) updateData.category = data.category;
      if (data.itemName !== undefined) updateData.itemName = data.itemName;
      if (data.amount !== undefined) updateData.amount = data.amount;
      if (data.description !== undefined) updateData.description = data.description || '';
      if (data.quantity !== undefined) updateData.quantity = data.quantity;
      if (data.unit !== undefined) updateData.unit = data.unit;
      if (data.linkedEmployeeId !== undefined) updateData.linkedEmployeeId = data.linkedEmployeeId;
      if (data.linkedEmployeeName !== undefined) updateData.linkedEmployeeName = data.linkedEmployeeName;
      if (data.tag !== undefined) updateData.tag = data.tag;

      if (data.date) {
        updateData.date = convertToTimestamp(data.date);
      }

      // Remove any undefined values just to be safe
      Object.keys(updateData).forEach(key => {
        if (updateData[key] === undefined) {
          delete updateData[key];
        }
      });

      await updateDoc(doc(db, 'expenses', id), updateData);
    } catch (error) {
  // ...removed console.error...
      throw error;
    }
  }

  static async deleteExpense(id: string): Promise<void> {
    try {
      await deleteDoc(doc(db, 'expenses', id));
    } catch (error) {
  // ...removed console.error...
      throw error;
    }
  }

  // Notes Management
  static async createNote(data: NoteFormData): Promise<string> {
    try {
      const docRef = await addDoc(collection(db, 'notes'), {
        ...data,
        reminderDate: data.reminderDate ? convertToTimestamp(data.reminderDate) : null,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return docRef.id;
    } catch (error) {
  // ...removed console.error...
      throw error;
    }
  }

  static async updateNote(id: string, data: Partial<NoteFormData>): Promise<void> {
    try {
      const updateData: any = {
        ...data,
        updatedAt: serverTimestamp(),
      };

      if (data.reminderDate) {
        updateData.reminderDate = convertToTimestamp(data.reminderDate);
      }

      await updateDoc(doc(db, 'notes', id), updateData);
    } catch (error) {
  // ...removed console.error...
      throw error;
    }
  }

  static async deleteNote(id: string): Promise<void> {
    try {
      await deleteDoc(doc(db, 'notes', id));
    } catch (error) {
  // ...removed console.error...
      throw error;
    }
  }

  static async getNotes(): Promise<Note[]> {
    try {
      const querySnapshot = await getDocs(
        query(collection(db, 'notes'), orderBy('createdAt', 'desc'))
      );
      
      return querySnapshot.docs.map(doc => {
        const data = doc.data();
        return {
          id: doc.id,
          ...data,
          reminderDate: data.reminderDate ? convertTimestamp(data.reminderDate) : undefined,
          createdAt: convertTimestamp(data.createdAt),
          updatedAt: convertTimestamp(data.updatedAt),
        };
      }) as Note[];
    } catch (error) {
  // ...removed console.error...
      throw error;
    }
  }

  // Dashboard Stats
  static async getDashboardStats(): Promise<DashboardStats> {
    try {
      const [
        employeesSnapshot,
        customersSnapshot,
        expensesSnapshot,
        attendanceSnapshot,
      ] = await Promise.all([
        getDocs(collection(db, 'employees')),
        getDocs(collection(db, 'customers')),
        getDocs(collection(db, 'expenses')),
        getDocs(collection(db, 'attendance')),
      ]);

      const totalEmployees = employeesSnapshot.size;
      
      // Calculate active debts and total owed
      const customers = customersSnapshot.docs.map(doc => doc.data());
      const activeDebts = customers.filter(c => c.status === 'active').length;
      const totalDebtsOwed = customers.reduce((sum, c) => sum + (c.totalOwed || 0), 0);

      // Calculate monthly expenses
      const currentMonth = new Date();
      currentMonth.setDate(1);
      currentMonth.setHours(0, 0, 0, 0);
      
      const expenses = expensesSnapshot.docs.map(doc => {
        const data = doc.data();
        return {
          amount: data.amount,
          date: convertTimestamp(data.date),
        };
      });

      const monthlyExpenses = expenses
        .filter(e => e.date >= currentMonth)
        .reduce((sum, e) => sum + e.amount, 0);

      // Calculate attendance rate
      const attendance = attendanceSnapshot.docs.map(doc => doc.data());
      const presentCount = attendance.filter(a => a.status === 'present').length;
      const attendanceRate = attendance.length > 0 ? (presentCount / attendance.length) * 100 : 0;

      return {
        totalEmployees,
        activeDebts,
        totalDebtsOwed,
        monthlyExpenses,
        attendanceRate,
      };
    } catch (error) {
  // ...removed console.error...
      throw error;
    }
  }

  // Reports
  static async generateMonthlyReport(month: number, year: number): Promise<MonthlyReport> {
    try {
      const startDate = new Date(year, month - 1, 1);
      const endDate = new Date(year, month, 0, 23, 59, 59);

      const [
        expensesSnapshot,
        customersSnapshot,
        paymentsSnapshot,
        employeesSnapshot,
        attendanceSnapshot,
      ] = await Promise.all([
        getDocs(query(
          collection(db, 'expenses'),
          where('date', '>=', convertToTimestamp(startDate)),
          where('date', '<=', convertToTimestamp(endDate))
        )),
        getDocs(collection(db, 'customers')),
        getDocs(query(
          collection(db, 'payments'),
          where('date', '>=', convertToTimestamp(startDate)),
          where('date', '<=', convertToTimestamp(endDate))
        )),
        getDocs(collection(db, 'employees')),
        getDocs(query(
          collection(db, 'attendance'),
          where('date', '>=', convertToTimestamp(startDate)),
          where('date', '<=', convertToTimestamp(endDate))
        )),
      ]);

      const totalExpenses = expensesSnapshot.docs.reduce(
        (sum, doc) => sum + doc.data().amount, 0
      );

      const customers = customersSnapshot.docs.map(doc => doc.data());
      const totalDebts = customers.reduce((sum, c) => sum + (c.totalOwed || 0), 0);

      const totalPayments = paymentsSnapshot.docs.reduce(
        (sum, doc) => sum + doc.data().amount, 0
      );

      const employeeCount = employeesSnapshot.size;

      const attendance = attendanceSnapshot.docs.map(doc => doc.data());
      const presentCount = attendance.filter(a => a.status === 'present').length;
      const attendanceRate = attendance.length > 0 ? (presentCount / attendance.length) * 100 : 0;

      return {
        month: startDate.toLocaleDateString('en-US', { month: 'long' }),
        year,
        totalExpenses,
        totalDebts,
        totalPayments,
        employeeCount,
        attendanceRate,
      };
    } catch (error) {
  // ...removed console.error...
      throw error;
    }
  }

  static async generateSalaryReport(month: number, year: number): Promise<SalaryReport[]> {
    try {
      const startDate = new Date(year, month - 1, 1);
      const endDate = new Date(year, month, 0, 23, 59, 59);

      const [employeesSnapshot, advancesSnapshot, attendanceSnapshot] = await Promise.all([
        getDocs(collection(db, 'employees')),
        getDocs(query(
          collection(db, 'salaryAdvances'),
          where('date', '>=', convertToTimestamp(startDate)),
          where('date', '<=', convertToTimestamp(endDate))
        )),
        getDocs(query(
          collection(db, 'attendance'),
          where('date', '>=', convertToTimestamp(startDate)),
          where('date', '<=', convertToTimestamp(endDate))
        )),
      ]);

      const advances = advancesSnapshot.docs.map(doc => doc.data());
      const attendance = attendanceSnapshot.docs.map(doc => doc.data());

      return employeesSnapshot.docs.map(doc => {
        const employee = doc.data();
        const employeeId = doc.id;
        
        const employeeAdvances = advances.filter(a => a.employeeId === employeeId);
        const totalAdvances = employeeAdvances
          .filter(a => a.type === 'advance')
          .reduce((sum, a) => sum + a.amount, 0);
        
        const totalDeductions = employeeAdvances
          .filter(a => a.type === 'deduction')
          .reduce((sum, a) => sum + a.amount, 0);

        const employeeAttendance = attendance.filter(a => a.employeeId === employeeId);
        const daysWorked = employeeAttendance.filter(a => a.status === 'present').length;

        return {
          employeeId,
          employeeName: employee.name,
          baseSalary: employee.salary,
          advances: totalAdvances,
          deductions: totalDeductions,
          netSalary: employee.salary + totalAdvances - totalDeductions,
          attendance: daysWorked,
          daysWorked,
        };
      });
    } catch (error) {
  // ...removed console.error...
      throw error;
    }
  }
}
