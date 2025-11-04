import { useCallback } from 'react';
import { Alert } from 'react-native';
import { useNetwork } from '../contexts/NetworkContext';
import { retryWithBackoff } from '../services/offlineSync';

interface UseOfflineAwareOptions {
  showErrorAlert?: boolean;
  retryOnFailure?: boolean;
  maxRetries?: number;
}

/**
 * Hook for handling operations that should work offline
 * Automatically queues operations when offline and retries on failure
 */
export const useOfflineAware = (options: UseOfflineAwareOptions = {}) => {
  const {
    showErrorAlert = true,
    retryOnFailure = true,
    maxRetries = 3,
  } = options;

  const { isConnected, queueOfflineOperation } = useNetwork();

  /**
   * Execute an operation with automatic offline handling and retry logic
   */
  const executeOperation = useCallback(
    async <T,>(
      operation: () => Promise<T>,
      offlineData?: {
        type: 'create' | 'update' | 'delete';
        collection: string;
        data: any;
      }
    ): Promise<T | null> => {
      // If offline and offline data provided, queue the operation
      if (!isConnected && offlineData) {
        await queueOfflineOperation({
          id: `${Date.now()}-${Math.random()}`,
          ...offlineData,
          timestamp: Date.now(),
        });

        if (showErrorAlert) {
          Alert.alert(
            'Saved Offline',
            'You are offline. This change will be synced when you reconnect.',
            [{ text: 'OK' }]
          );
        }

        return null;
      }

      // Execute with retry logic if enabled
      try {
        if (retryOnFailure) {
          return await retryWithBackoff(operation, maxRetries);
        } else {
          return await operation();
        }
      } catch (error: any) {
        // If network error and offline data provided, queue it
        if (
          !isConnected &&
          offlineData &&
          (error.code === 'unavailable' || error.message?.includes('network'))
        ) {
          await queueOfflineOperation({
            id: `${Date.now()}-${Math.random()}`,
            ...offlineData,
            timestamp: Date.now(),
          });

          if (showErrorAlert) {
            Alert.alert(
              'Connection Lost',
              'Your change has been saved locally and will sync when connection is restored.',
              [{ text: 'OK' }]
            );
          }

          return null;
        }

        // Show error alert if enabled
        if (showErrorAlert) {
          Alert.alert(
            'Error',
            error.message || 'An error occurred. Please try again.',
            [{ text: 'OK' }]
          );
        }

        throw error;
      }
    },
    [isConnected, queueOfflineOperation, showErrorAlert, retryOnFailure, maxRetries]
  );

  return {
    executeOperation,
    isConnected,
  };
};
