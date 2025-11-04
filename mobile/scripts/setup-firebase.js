#!/usr/bin/env node

const fs = require('fs');
const path = require('path');
const readline = require('readline');

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout
});

// ...removed console.log...

const questions = [
  'Enter your Firebase API Key: ',
  'Enter your Firebase Auth Domain (e.g., your-project.firebaseapp.com): ',
  'Enter your Firebase Project ID: ',
  'Enter your Firebase Storage Bucket (e.g., your-project.appspot.com): ',
  'Enter your Firebase Messaging Sender ID: ',
  'Enter your Firebase App ID: '
];

const config = {};

function askQuestion(index) {
  if (index >= questions.length) {
    generateFirebaseConfig();
    return;
  }

  rl.question(questions[index], (answer) => {
    if (!answer.trim()) {
  // ...removed console.log...
      askQuestion(index);
      return;
    }

    switch (index) {
      case 0:
        config.apiKey = answer.trim();
        break;
      case 1:
        config.authDomain = answer.trim();
        break;
      case 2:
        config.projectId = answer.trim();
        break;
      case 3:
        config.storageBucket = answer.trim();
        break;
      case 4:
        config.messagingSenderId = answer.trim();
        break;
      case 5:
        config.appId = answer.trim();
        break;
    }

    askQuestion(index + 1);
  });
}

function generateFirebaseConfig() {
  const firebaseConfigTemplate = `import { initializeApp } from 'firebase/app';
import { getAuth, initializeAuth, getReactNativePersistence } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
import { getStorage } from 'firebase/storage';
import AsyncStorage from '@react-native-async-storage/async-storage';

// Firebase configuration
const firebaseConfig = {
  apiKey: "${config.apiKey}",
  authDomain: "${config.authDomain}",
  projectId: "${config.projectId}",
  storageBucket: "${config.storageBucket}",
  messagingSenderId: "${config.messagingSenderId}",
  appId: "${config.appId}"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);

// Initialize Auth with AsyncStorage persistence
export const auth = initializeAuth(app, {
  persistence: getReactNativePersistence(AsyncStorage)
});

// Initialize Firestore
export const db = getFirestore(app);

// Initialize Storage
export const storage = getStorage(app);

export default app;
`;

  const configPath = path.join(__dirname, '..', 'config', 'firebase.ts');
  
  try {
    fs.writeFileSync(configPath, firebaseConfigTemplate);
  // ...removed console.log...
  // ...removed console.log...
    
  // ...removed console.log...
  // ...removed console.log...
  // ...removed console.log...
  // ...removed console.log...
  // ...removed console.log...
  // ...removed console.log...
    console.log('   - Go to Firestore Database');
    console.log('   - Create database in production mode');
    console.log('   - Set up security rules (see README.md)');
    console.log('');
    console.log('3. Run the app:');
    console.log('   npm start');
    
  } catch (error) {
    console.error('❌ Error creating Firebase configuration:', error.message);
  }
  
  rl.close();
}

console.log('This script will help you set up Firebase configuration.');
console.log('You can find these values in your Firebase Console > Project Settings > General > Your apps\n');

askQuestion(0);
