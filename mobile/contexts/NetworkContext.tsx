import AsyncStorage from '@react-native-async-storage/async-storage';
import NetInfo from '@react-native-community/netinfo';
import React, { createContext, useContext, useEffect, useState } from 'react';
import { Alert } from 'react-native';

interface NetworkContextType {
  isConnected: boolean;
  isInternetReachable: boolean | null;
  queueOfflineOperation: (operation: OfflineOperation) => Promise<void>;
  processOfflineQueue: () => Promise<void>;
}

export interface OfflineOperation {
  id: string;
  type: 'create' | 'update' | 'delete';
  collection: string;
  data: any;
  timestamp: number;
}

const NetworkContext = createContext<NetworkContextType | undefined>(undefined);

const OFFLINE_QUEUE_KEY = '@offline_queue';

export const NetworkProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [isConnected, setIsConnected] = useState<boolean>(true);
  const [isInternetReachable, setIsInternetReachable] = useState<boolean | null>(null);
  const [offlineQueue, setOfflineQueue] = useState<OfflineOperation[]>([]);
  const [hasShownOfflineAlert, setHasShownOfflineAlert] = useState(false);

  // Load offline queue from storage on mount
  useEffect(() => {
    loadOfflineQueue();
  }, []);

  // Monitor network status
  useEffect(() => {
    const unsubscribe = NetInfo.addEventListener(state => {
      const wasOffline = !isConnected;
      const isNowOnline = state.isConnected ?? false;
      
      setIsConnected(isNowOnline);
      setIsInternetReachable(state.isInternetReachable);

      // Show offline alert when going offline
      if (isNowOnline === false && !hasShownOfflineAlert) {
        Alert.alert(
          'Offline Mode',
          'You are currently offline. Your changes will be saved locally and synced when you reconnect.',
          [{ text: 'OK' }]
        );
        setHasShownOfflineAlert(true);
      }

      // Process offline queue when coming back online
      if (wasOffline && isNowOnline) {
        setHasShownOfflineAlert(false);
        Alert.alert(
          'Back Online',
          'Connection restored. Syncing your offline changes...',
          [{ text: 'OK' }]
        );
        processOfflineQueue();
      }
    });

    return () => unsubscribe();
  }, [isConnected, hasShownOfflineAlert]);

  const loadOfflineQueue = async () => {
    try {
      const queueJson = await AsyncStorage.getItem(OFFLINE_QUEUE_KEY);
      if (queueJson) {
        const queue = JSON.parse(queueJson);
        setOfflineQueue(queue);
      }
    } catch (error) {
      // Failed to load queue
    }
  };

  const saveOfflineQueue = async (queue: OfflineOperation[]) => {
    try {
      await AsyncStorage.setItem(OFFLINE_QUEUE_KEY, JSON.stringify(queue));
    } catch (error) {
      // Failed to save queue
    }
  };

  const queueOfflineOperation = async (operation: OfflineOperation) => {
    const newQueue = [...offlineQueue, operation];
    setOfflineQueue(newQueue);
    await saveOfflineQueue(newQueue);
  };

  const processOfflineQueue = async () => {
    if (offlineQueue.length === 0) {
      return;
    }

    try {
      // Import firestore functions dynamically to avoid circular dependencies
      const { executeOfflineOperation } = await import('../services/offlineSync');
      
      const successfulIds: string[] = [];
      
      for (const operation of offlineQueue) {
        try {
          await executeOfflineOperation(operation);
          successfulIds.push(operation.id);
        } catch (error) {
          // Operation failed, keep it in queue for next attempt
        }
      }

      // Remove successful operations from queue
      const remainingQueue = offlineQueue.filter(op => !successfulIds.includes(op.id));
      setOfflineQueue(remainingQueue);
      await saveOfflineQueue(remainingQueue);

      if (successfulIds.length > 0) {
        Alert.alert(
          'Sync Complete',
          `Successfully synced ${successfulIds.length} offline ${successfulIds.length === 1 ? 'change' : 'changes'}.`,
          [{ text: 'OK' }]
        );
      }
    } catch (error) {
      Alert.alert(
        'Sync Error',
        'Some changes could not be synced. We will retry automatically.',
        [{ text: 'OK' }]
      );
    }
  };

  return (
    <NetworkContext.Provider
      value={{
        isConnected,
        isInternetReachable,
        queueOfflineOperation,
        processOfflineQueue,
      }}
    >
      {children}
    </NetworkContext.Provider>
  );
};

export const useNetwork = () => {
  const context = useContext(NetworkContext);
  if (context === undefined) {
    throw new Error('useNetwork must be used within a NetworkProvider');
  }
  return context;
};
