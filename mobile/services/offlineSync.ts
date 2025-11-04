import { addDoc, collection, deleteDoc, doc, updateDoc } from 'firebase/firestore';
import { db } from '../config/firebase';
import { OfflineOperation } from '../contexts/NetworkContext';

/**
 * Execute an offline operation that was queued
 */
export const executeOfflineOperation = async (operation: OfflineOperation): Promise<void> => {
  const { type, collection: collectionName, data } = operation;

  switch (type) {
    case 'create':
      await addDoc(collection(db, collectionName), data);
      break;

    case 'update':
      if (data.id) {
        const { id, ...updateData } = data;
        await updateDoc(doc(db, collectionName, id), updateData);
      }
      break;

    case 'delete':
      if (data.id) {
        await deleteDoc(doc(db, collectionName, data.id));
      }
      break;

    default:
      throw new Error(`Unknown operation type: ${type}`);
  }
};

/**
 * Retry logic with exponential backoff
 */
export const retryWithBackoff = async <T,>(
  fn: () => Promise<T>,
  maxRetries: number = 3,
  initialDelay: number = 1000
): Promise<T> => {
  let lastError: Error | undefined;

  for (let attempt = 0; attempt < maxRetries; attempt++) {
    try {
      return await fn();
    } catch (error) {
      lastError = error as Error;
      
      // Don't retry on the last attempt
      if (attempt < maxRetries - 1) {
        // Exponential backoff: 1s, 2s, 4s, etc.
        const delay = initialDelay * Math.pow(2, attempt);
        await new Promise(resolve => setTimeout(resolve, delay));
      }
    }
  }

  throw lastError || new Error('Retry failed');
};
