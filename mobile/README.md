# Restaurant Management App

A complete React Native restaurant management application built with Expo and Firebase, designed for personal use by restaurant owners.

## Features

### 🔐 Authentication
- PIN-based authentication system
- Secure 4-digit PIN with SHA-256 hashing
- Local device storage with AsyncStorage
- Session management and PIN setup

### 👥 Employee Management
- Add, edit, and delete employees
- Track daily attendance (present/absent/half day)
- Manage salary advances and deductions
- Monthly salary reports

### 💳 Debt Manager
- Manage customer profiles who buy food on debt
- Track individual debt entries with amounts and descriptions
- Record partial or full payments
- Automatically calculate total owed per customer
- Filter customers by status (active/cleared)
- Monthly debt summaries

### 💰 Expense Tracker
- Add expenses with categories (food supplies, utilities, rent, etc.)
- Filter expenses by category and date range
- Monthly expense summaries and charts
- Sort by date or amount

### 📝 Notes & Reminders
- Create text notes synced to Firestore
- Set reminders with notifications
- Priority levels (high, medium, low)
- Filter by type and priority

### 📊 Dashboard
- Overview of key metrics
- Quick access to all modules
- Real-time statistics

## Tech Stack

- **Frontend**: React Native with Expo
- **Backend**: Firebase (Firestore, Storage)
- **Language**: TypeScript
- **Navigation**: Expo Router
- **Notifications**: Expo Notifications
- **State Management**: React Context

## Setup Instructions

### Prerequisites

1. Node.js (v18 or higher)
2. Expo CLI (`npm install -g @expo/cli`)
3. Firebase project

### 1. Clone and Install Dependencies

   ```bash
cd mobile
   npm install
   ```

### 2. Firebase Setup

1. Create a new Firebase project at [Firebase Console](https://console.firebase.google.com/)
2. Create a Firestore database (Authentication not required)
3. Copy your Firebase configuration

### 3. Configure Firebase

1. Open `config/firebase.ts`
2. Replace the placeholder configuration with your actual Firebase config:

```typescript
const firebaseConfig = {
  apiKey: "your-actual-api-key",
  authDomain: "your-project.firebaseapp.com",
  projectId: "your-actual-project-id",
  storageBucket: "your-project.appspot.com",
  messagingSenderId: "your-actual-sender-id",
  appId: "your-actual-app-id"
};
```

### 4. Firestore Security Rules

Set up your Firestore security rules in the Firebase Console:

```javascript
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    // Allow read/write access to all documents (PIN-based security)
    // In production, consider additional security measures
    match /{document=**} {
      allow read, write: if true;
    }
  }
}
```

**Note**: Since this app uses PIN-based authentication instead of Firebase Auth, the security rules are simplified. For production use, consider implementing additional security measures.

### 5. Run the Application

   ```bash
# Start the development server
npm start

# Run on iOS simulator
npm run ios

# Run on Android emulator
npm run android

# Run on web
npm run web
```

## App Structure

```
mobile/
├── app/                    # App screens and navigation
│   ├── (tabs)/            # Tab navigation screens
│   │   ├── index.tsx      # Dashboard
│   │   ├── employees.tsx  # Employee management
│   │   ├── debts.tsx      # Debt management
│   │   ├── expenses.tsx   # Expense tracking
│   │   └── notes.tsx      # Notes & reminders
│   ├── auth/              # Authentication screens
│   │   ├── login.tsx      # PIN login screen
│   │   └── setup.tsx      # PIN setup screen
│   └── _layout.tsx        # Root layout with PIN auth
├── components/            # Reusable UI components
├── config/               # Configuration files
│   └── firebase.ts       # Firebase configuration
├── contexts/             # React contexts
│   └── AuthContext.tsx   # Authentication context
├── services/             # API and business logic
│   ├── pinAuth.ts        # PIN authentication service
│   └── firestore.ts      # Firestore operations
├── types/                # TypeScript type definitions
│   └── index.ts          # All app types
└── hooks/                # Custom React hooks
```

## Data Models

### Employee
- Personal information (name, position, contact)
- Salary and hire date
- Status (active/inactive)

### Customer
- Contact information
- Debt tracking
- Status (active/cleared)

### Debt
- Amount and description
- Associated customer
- Payment status

### Expense
- Category and amount
- Description and date
- Item name

### Note
- Title and content
- Priority level
- Reminder settings

## Key Features Explained

### Authentication Flow
1. First-time users setup a 4-digit PIN
2. PIN is hashed with SHA-256 and stored locally
3. Subsequent logins require PIN verification
4. App redirects to main dashboard after successful authentication

### Debt Management
1. Create customer profiles
2. Add individual debt entries
3. System automatically calculates total owed
4. Record payments to reduce balance
5. Mark customers as cleared when fully paid

### Expense Tracking
1. Add expenses with categories
2. Filter by category, date range
3. View monthly summaries
4. Sort by date or amount

### Notifications
1. Set reminders on notes
2. Expo Notifications handles scheduling
3. Local notifications on device

## Customization

### Adding New Expense Categories
Edit `EXPENSE_CATEGORIES` in `app/(tabs)/expenses.tsx`:

```typescript
const EXPENSE_CATEGORIES = [
  // Add your custom categories here
  { value: 'custom_category', label: 'Custom Category', icon: 'icon.name', color: '#FF0000' }
];
```

### Modifying UI Colors
Update the color scheme in individual component styles or create a global theme file.

### Adding New Features
1. Create new types in `types/index.ts`
2. Add Firestore operations in `services/firestore.ts`
3. Create new screens in `app/(tabs)/`
4. Update navigation in `app/(tabs)/_layout.tsx`

## Troubleshooting

### Common Issues

1. **Firebase connection errors**: Check your Firebase configuration
2. **Authentication not working**: Verify Auth is enabled in Firebase Console
3. **Notifications not working**: Ensure permissions are granted
4. **Build errors**: Clear cache with `expo start --clear`

### Development Tips

1. Use Expo DevTools for debugging
2. Check Firebase Console for data
3. Use React Native Debugger for state inspection
4. Test on both iOS and Android devices

## Security Considerations

- PIN is hashed with SHA-256 before storage
- Data is stored locally on device
- Firestore rules allow access (consider additional security for production)
- PIN cannot be recovered if forgotten (app reset required)
- Regular security audits recommended for production use

## Deployment

### Building for Production

```bash
# Build for iOS
expo build:ios

# Build for Android
expo build:android
```

### App Store Submission

1. Follow Expo's publishing guide
2. Configure app icons and splash screens
3. Set up proper app store metadata
4. Test thoroughly on real devices

## Support

For issues or questions:
1. Check the troubleshooting section
2. Review Firebase documentation
3. Check Expo documentation
4. Create an issue in the repository

## License

This project is for personal use. Modify as needed for your restaurant management needs.