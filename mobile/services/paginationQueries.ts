import { collection, limit, orderBy, query, Query, QueryDocumentSnapshot, startAfter, where } from 'firebase/firestore';
import { db } from '../config/firebase';

/**
 * Create a paginated query for employees
 */
export const createEmployeesQuery = (pageSize: number = 20, lastDoc?: QueryDocumentSnapshot | null): Query => {
  if (lastDoc) {
    return query(
      collection(db, 'employees'),
      orderBy('createdAt', 'desc'),
      startAfter(lastDoc),
      limit(pageSize)
    );
  }
  
  return query(
    collection(db, 'employees'),
    orderBy('createdAt', 'desc'),
    limit(pageSize)
  );
};

/**
 * Create a paginated query for customers
 */
export const createCustomersQuery = (pageSize: number = 20, lastDoc?: QueryDocumentSnapshot | null): Query => {
  if (lastDoc) {
    return query(
      collection(db, 'customers'),
      orderBy('createdAt', 'desc'),
      startAfter(lastDoc),
      limit(pageSize)
    );
  }
  
  return query(
    collection(db, 'customers'),
    orderBy('createdAt', 'desc'),
    limit(pageSize)
  );
};

/**
 * Create a paginated query for expenses
 */
export const createExpensesQuery = (
  pageSize: number = 20,
  lastDoc?: QueryDocumentSnapshot | null,
  startDate?: Date,
  endDate?: Date,
  category?: string
): Query => {
  // Start with base collection
  const baseCollection = collection(db, 'expenses');
  
  // Build constraints array
  const constraints: any[] = [];
  
  // Add category filter if specified
  if (category) {
    constraints.push(where('category', '==', category));
  }
  
  // Add date range filters
  if (startDate) {
    constraints.push(where('date', '>=', startDate));
  }
  if (endDate) {
    constraints.push(where('date', '<=', endDate));
  }
  
  // Add ordering - must be on the same field used in where clause for range queries
  constraints.push(orderBy('date', 'desc'));
  
  // Add pagination
  if (lastDoc) {
    constraints.push(startAfter(lastDoc));
  }
  
  constraints.push(limit(pageSize));
  
  // Build and return the query
  return query(baseCollection, ...constraints);
};

/**
 * Create a paginated query for debts
 */
export const createDebtsQuery = (
  customerId?: string,
  pageSize: number = 20,
  lastDoc?: QueryDocumentSnapshot | null
): Query => {
  let q = query(collection(db, 'debts'));

  if (customerId) {
    q = query(q, where('customerId', '==', customerId));
  }

  q = query(q, orderBy('date', 'desc'));
  
  if (lastDoc) {
    q = query(q, startAfter(lastDoc));
  }
  
  q = query(q, limit(pageSize));

  return q;
};

/**
 * Create a paginated query for payments
 */
export const createPaymentsQuery = (
  customerId?: string,
  pageSize: number = 20,
  lastDoc?: QueryDocumentSnapshot | null
): Query => {
  let q = query(collection(db, 'payments'));

  if (customerId) {
    q = query(q, where('customerId', '==', customerId));
  }

  q = query(q, orderBy('date', 'desc'));
  
  if (lastDoc) {
    q = query(q, startAfter(lastDoc));
  }
  
  q = query(q, limit(pageSize));

  return q;
};

/**
 * Create a paginated query for attendance
 */
export const createAttendanceQuery = (
  employeeId?: string,
  startDate?: Date,
  endDate?: Date,
  pageSize: number = 30,
  lastDoc?: QueryDocumentSnapshot | null
): Query => {
  let q = query(collection(db, 'attendance'));

  if (employeeId) {
    q = query(q, where('employeeId', '==', employeeId));
  }
  if (startDate) {
    q = query(q, where('date', '>=', startDate));
  }
  if (endDate) {
    q = query(q, where('date', '<=', endDate));
  }

  q = query(q, orderBy('date', 'desc'));
  
  if (lastDoc) {
    q = query(q, startAfter(lastDoc));
  }
  
  q = query(q, limit(pageSize));

  return q;
};

/**
 * Create a paginated query for employee transactions
 */
/**
 * Create a paginated query for employee transactions
 */
export const createEmployeeTransactionsQuery = (
  employeeId: string,
  pageSize: number = 20,
  lastDoc?: QueryDocumentSnapshot | null,
  startDate?: Date,
  endDate?: Date
): Query => {
  let q = query(collection(db, 'employeeTransactions'));

  q = query(q, where('employeeId', '==', employeeId));

  if (startDate) {
    q = query(q, where('date', '>=', startDate));
  }
  if (endDate) {
    q = query(q, where('date', '<=', endDate));
  }

  q = query(q, orderBy('date', 'desc'));

  if (lastDoc) {
    q = query(q, startAfter(lastDoc));
  }
  
  q = query(q, limit(pageSize));

  return q;
};

/**
 * Create a paginated query for monthly salaries
 */
export const createMonthlySalariesQuery = (
  employeeId: string,
  pageSize: number = 20,
  lastDoc?: QueryDocumentSnapshot | null,
  startYear?: number,
  endYear?: number
): Query => {
  let q = query(collection(db, 'monthlySalaries'));

  q = query(q, where('employeeId', '==', employeeId));

  if (startYear) {
    q = query(q, where('year', '>=', startYear));
  }
  if (endYear) {
    q = query(q, where('year', '<=', endYear));
  }

  q = query(q, orderBy('year', 'desc'), orderBy('month', 'desc'));

  if (lastDoc) {
    q = query(q, startAfter(lastDoc));
  }
  
  q = query(q, limit(pageSize));

  return q;
};

/**
 * Create a paginated query for salary adjustments (advances, bonuses, deductions)
 */
export const createSalaryAdjustmentsQuery = (
  employeeId: string,
  pageSize: number = 20,
  lastDoc?: QueryDocumentSnapshot | null
): Query => {
  let q = query(collection(db, 'salaryAdvances'));

  q = query(q, where('employeeId', '==', employeeId));
  q = query(q, orderBy('date', 'desc'));

  if (lastDoc) {
    q = query(q, startAfter(lastDoc));
  }
  
  q = query(q, limit(pageSize));

  return q;
};
