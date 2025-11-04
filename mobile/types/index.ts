// App Types and Data Models

export interface User {
  id: string;
  name: string;
  role: 'owner';
  createdAt: Date;
  lastLoginAt: Date;
}

export interface Employee {
  id: string;
  name: string;
  position: string;
  phone?: string;
  email?: string;
  hireDate: Date;
  salaryPerDay: number; // Changed from salary to salaryPerDay
  status: 'active' | 'inactive';
  createdAt: Date;
  updatedAt: Date;
}

export interface SalaryHistory {
  id: string;
  employeeId: string;
  salaryPerDay: number;
  effectiveDate: Date; // Date from which this salary is effective
  reason?: string; // Optional reason for salary change
  createdAt: Date;
  createdBy: string;
}

export interface Attendance {
  id: string;
  employeeId: string;
  date: Date;
  status: 'present' | 'absent' | 'half_day';
  salaryPerDay: number; // Salary rate at the time of attendance (frozen for historical accuracy)
  checkInTime?: Date;
  checkOutTime?: Date;
  notes?: string;
  createdAt: Date;
}

export interface SalaryAdvance {
  id: string;
  employeeId: string;
  amount: number;
  description: string;
  date: Date;
  type: 'advance' | 'deduction' | 'bonus';
  createdAt: Date;
}

export interface Customer {
  id: string;
  name: string;
  contact: string;
  startDate: Date;
  status: 'active' | 'cleared' | 'surplus';
  totalOwed: number;
  surplus: number; // Positive balance when customer overpays
  lastClearedDate?: Date; // Track when debt was last fully cleared
  notes?: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface Debt {
  id: string;
  customerId: string;
  amount: number;
  description: string;
  date: Date;
  paid: boolean;
  paymentDate?: Date;
  createdAt: Date;
}

export interface Payment {
  id: string;
  customerId: string;
  amount: number;
  description: string;
  date: Date;
  createdAt: Date;
}

export interface Expense {
  id: string;
  category: ExpenseCategory;
  itemName: string;
  description?: string;
  amount: number;
  quantity?: number;
  unit?: 'kg' | 'gram' | 'pieces' | 'liters' | 'other';
  linkedEmployeeId?: string;
  linkedEmployeeName?: string;
  tag?: string;
  date: Date;
  createdAt: Date;
}

export type ExpenseCategory = 
  | 'food_supplies'
  | 'utilities'
  | 'rent'
  | 'equipment'
  | 'maintenance'
  | 'grocery'
  | 'bakery'
  | 'plastic_products'
  | 'water_bottles'
  | 'milk'
  | 'other';

export interface Note {
  id: string;
  title: string;
  content: string;
  isReminder: boolean;
  reminderDate?: Date;
  priority: 'low' | 'medium' | 'high';
  createdAt: Date;
  updatedAt: Date;
}

export interface DashboardStats {
  totalEmployees: number;
  activeDebts: number;
  totalDebtsOwed: number;
  monthlyExpenses: number;
  monthlyRevenue?: number;
  attendanceRate: number;
}

// Form Types
export interface EmployeeFormData {
  name: string;
  position: string;
  phone?: string;
  email?: string;
  hireDate: Date;
  salaryPerDay: number;
}

export interface SalaryAdjustment {
  id: string;
  employeeId: string;
  type: 'advance' | 'bonus' | 'deduction' | 'payment';
  amount: number;
  description: string;
  date: Date;
  createdAt: Date;
}

export interface SalaryPaymentRecord {
  amount: number;
  date: Date;
  description: string;
  advancesDeducted?: number; // Amount of advances deducted in this payment
}

export interface EmployeeDebtPayment {
  id: string;
  employeeId: string;
  amount: number;
  description: string;
  date: Date;
  createdAt: Date;
}

// Comprehensive transaction tracking
export interface EmployeeTransaction {
  id: string;
  employeeId: string;
  type: 'advance' | 'bonus' | 'deduction' | 'salary_payment' | 'debt_payment';
  amount: number;
  description: string;
  date: Date;
  monthlySalaryId?: string; // Link to monthly salary if applicable
  debtImpact: number; // Positive = employee owes more, Negative = debt reduced
  createdAt: Date;
}

export interface MonthlySalary {
  id: string;
  employeeId: string;
  month: number; // 1-12
  year: number;
  daysPresent: number;
  daysHalfDay: number;
  daysAbsent: number;
  baseSalary: number; // daysPresent * salaryPerDay + (daysHalfDay * salaryPerDay * 0.5)
  advances: number;
  bonuses: number;
  deductions: number;
  totalSalary: number; // baseSalary + bonuses - advances - deductions
  paidAmount: number;
  advancesDeducted: number; // Total advances deducted so far
  payments: SalaryPaymentRecord[]; // Track individual payment history with dates
  status: 'pending' | 'partial' | 'paid';
  createdAt: Date;
  updatedAt: Date;
}

export interface CustomerFormData {
  name: string;
  contact: string;
  startDate: Date;
  notes?: string;
}

export interface DebtFormData {
  customerId: string;
  amount: number;
  description: string;
  date: Date;
}

export interface ExpenseFormData {
  category: ExpenseCategory;
  itemName: string;
  description?: string;
  amount: number;
  quantity?: number;
  unit?: 'kg' | 'gram' | 'pieces' | 'liters' | 'other';
  linkedEmployeeId?: string;
  linkedEmployeeName?: string;
  tag?: string;
  date: Date;
}

export interface NoteFormData {
  title: string;
  content: string;
  isReminder: boolean;
  reminderDate?: Date;
  priority: 'low' | 'medium' | 'high';
}

// Filter Types
export interface AttendanceFilter {
  employeeId?: string;
  startDate?: Date;
  endDate?: Date;
  status?: Attendance['status'];
}

export interface DebtFilter {
  customerId?: string;
  status?: Customer['status'];
  startDate?: Date;
  endDate?: Date;
}

export interface ExpenseFilter {
  category?: ExpenseCategory;
  startDate?: Date;
  endDate?: Date;
}

// Report Types
export interface MonthlyReport {
  month: string;
  year: number;
  totalExpenses: number;
  totalDebts: number;
  totalPayments: number;
  employeeCount: number;
  attendanceRate: number;
}

export interface SalaryReport {
  employeeId: string;
  employeeName: string;
  baseSalary: number;
  advances: number;
  deductions: number;
  netSalary: number;
  attendance: number;
  daysWorked: number;
}
