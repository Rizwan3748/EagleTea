# 🦅 Eagle Tea Corner - Business Management Mobile App# Restaurant Management App



<div align="center">A complete React Native restaurant management application built with Expo and Firebase, designed for personal use by restaurant owners.



[![React Native](https://img.shields.io/badge/React%20Native-0.81-61DAFB?style=for-the-badge&logo=react)](https://reactnative.dev/)## Features

[![Expo](https://img.shields.io/badge/Expo-~54.0-000020?style=for-the-badge&logo=expo)](https://expo.dev/)

[![Firebase](https://img.shields.io/badge/Firebase-12.4-FFCA28?style=for-the-badge&logo=firebase)](https://firebase.google.com/)### 🔐 Authentication

[![TypeScript](https://img.shields.io/badge/TypeScript-5.x-3178C6?style=for-the-badge&logo=typescript)](https://www.typescriptlang.org/)- PIN-based authentication system

- Secure 4-digit PIN with SHA-256 hashing

**A comprehensive business management system designed specifically for tea corners and small food businesses**- Local device storage with AsyncStorage

- Session management and PIN setup

[Features](#-features) • [Installation](#-installation) • [Tech Stack](#-tech-stack) • [Documentation](#-documentation)

### 👥 Employee Management

</div>- Add, edit, and delete employees

- Track daily attendance (present/absent/half day)

---- Manage salary advances and deductions

- Monthly salary reports

## 📋 Table of Contents

### 💳 Debt Manager

- [Overview](#-overview)- Manage customer profiles who buy food on debt

- [Features](#-features)- Track individual debt entries with amounts and descriptions

- [Tech Stack](#-tech-stack)- Record partial or full payments

- [Installation](#-installation)- Automatically calculate total owed per customer

- [Environment Setup](#-environment-setup)- Filter customers by status (active/cleared)

- [Project Structure](#-project-structure)- Monthly debt summaries

- [Key Modules](#-key-modules)

- [Documentation](#-documentation)### 💰 Expense Tracker

- [Building for Production](#-building-for-production)- Add expenses with categories (food supplies, utilities, rent, etc.)

- [Contributing](#-contributing)- Filter expenses by category and date range

- [License](#-license)- Monthly expense summaries and charts

- Sort by date or amount

---

### 📝 Notes & Reminders

## 🌟 Overview- Create text notes synced to Firestore

- Set reminders with notifications

Eagle Tea Corner is a full-featured mobile application built with React Native and Expo that helps small businesses manage their daily operations efficiently. The app provides tools for employee management, customer debt tracking, expense monitoring, and comprehensive business analytics—all in an intuitive, offline-capable interface.- Priority levels (high, medium, low)

- Filter by type and priority

**Perfect for:**

- ☕ Tea shops and cafes### 📊 Dashboard

- 🍽️ Small restaurants- Overview of key metrics

- 🥐 Food stalls- Quick access to all modules

- 🏪 Any small business with employees and customer credit systems- Real-time statistics



---## Tech Stack



## ✨ Features- **Frontend**: React Native with Expo

- **Backend**: Firebase (Firestore, Storage)

### 🔐 Secure Authentication- **Language**: TypeScript

- **Email-based authentication** with Firebase Auth- **Navigation**: Expo Router

- **Restricted access** - Only pre-approved emails can access the app- **Notifications**: Expo Notifications

- **Persistent sessions** with AsyncStorage- **State Management**: React Context

- **Password reset** functionality via email

## Setup Instructions

### 👥 Employee Management

- ✅ **Complete employee profiles** (name, position, contact, salary)### Prerequisites

- 📅 **Daily attendance tracking** (present/absent/half-day)

- 💰 **Salary management** with:1. Node.js (v18 or higher)

  - Daily salary rate configuration2. Expo CLI (`npm install -g @expo/cli`)

  - Automatic monthly salary calculation3. Firebase project

  - Salary history tracking with reasons

  - Mid-month salary updates (effective next day)### 1. Clone and Install Dependencies

- 💵 **Flexible payment system**:

  - Record partial or full salary payments   ```bash

  - Track payment historycd mobile

  - Support for overpayments   npm install

- 📊 **Salary adjustments**:   ```

  - Advances (tracked separately as employee debt)

  - Bonuses### 2. Firebase Setup

  - Deductions

- 🔄 **Employee debt management**:1. Create a new Firebase project at [Firebase Console](https://console.firebase.google.com/)

  - Track advances given to employees2. Create a Firestore database (Authentication not required)

  - Record debt repayments3. Copy your Firebase configuration

  - View comprehensive transaction history

  - Automatic debt calculation### 3. Configure Firebase



### 💳 Customer Debt Management1. Open `config/firebase.ts`

- 👤 **Customer profiles** with contact information2. Replace the placeholder configuration with your actual Firebase config:

- 📝 **Debt tracking** system:

  - Add individual debt entries with descriptions```typescript

  - Record payments (partial or full)const firebaseConfig = {

  - Automatic balance calculation  apiKey: "your-actual-api-key",

- 💰 **Surplus handling**:  authDomain: "your-project.firebaseapp.com",

  - Track customer overpayments  projectId: "your-actual-project-id",

  - Apply surplus to future purchases  storageBucket: "your-project.appspot.com",

  - Clear surplus with refunds  messagingSenderId: "your-actual-sender-id",

- 📋 **Customer bill generation**:  appId: "your-actual-app-id"

  - 📄 PDF bills with professional formatting};

  - 📝 Text format bills```

  - 📊 CSV/Excel export

  - Period-based billing (since last cleared date)### 4. Firestore Security Rules

  - Previous balance tracking

- 📈 **Customer history** view with filteringSet up your Firestore security rules in the Firebase Console:

- 🏷️ **Status tracking** (active/cleared/surplus)

```javascript

### 💰 Expense Managementrules_version = '2';

- 📦 **11 expense categories**:service cloud.firestore {

  - Food supplies, Utilities, Rent  match /databases/{database}/documents {

  - Equipment, Maintenance, Grocery    // Allow read/write access to all documents (PIN-based security)

  - Bakery, Plastic products, Water bottles    // In production, consider additional security measures

  - Milk, Other    match /{document=**} {

- 📝 **Detailed expense entries**:      allow read, write: if true;

  - Item name and description    }

  - Quantity and unit tracking  }

  - Employee linking}

  - Custom tags```

- 📊 **Expense analytics**:

  - Daily expense history with date navigation**Note**: Since this app uses PIN-based authentication instead of Firebase Auth, the security rules are simplified. For production use, consider implementing additional security measures.

  - Category-wise filtering

  - Monthly summaries### 5. Run the Application

  - Export to CSV

- 🔍 **Advanced filtering** by date and category   ```bash

# Start the development server

### 📱 Offline Supportnpm start

- ⚡ **Offline-first architecture** with Firestore

- 📦 **Persistent local cache** for web# Run on iOS simulator

- 🔄 **Automatic sync** when onlinenpm run ios

- 💾 **AsyncStorage persistence** for React Native

- 🌐 **Network status indicator**# Run on Android emulator

npm run android

### 📊 Dashboard & Analytics

- 📈 **Real-time business metrics**:# Run on web

  - Total active employeesnpm run web

  - Customer debt overview```

  - Monthly expenses

  - Attendance rates## App Structure

- 📱 **Quick action tiles** for common tasks

- 🎯 **At-a-glance business health**```

mobile/

### 🎨 User Experience├── app/                    # App screens and navigation

- 🌓 **Dark/Light theme support**│   ├── (tabs)/            # Tab navigation screens

- 📱 **Responsive design** for all screen sizes│   │   ├── index.tsx      # Dashboard

- ✨ **Smooth animations** and haptic feedback│   │   ├── employees.tsx  # Employee management

- 🔔 **Network status notifications**│   │   ├── debts.tsx      # Debt management

- 📲 **Pull-to-refresh** on all lists│   │   ├── expenses.tsx   # Expense tracking

- ♾️ **Infinite scroll pagination** for large datasets│   │   └── notes.tsx      # Notes & reminders

- 🎯 **Intuitive navigation** with Expo Router│   ├── auth/              # Authentication screens

│   │   ├── login.tsx      # PIN login screen

---│   │   └── setup.tsx      # PIN setup screen

│   └── _layout.tsx        # Root layout with PIN auth

## 🛠️ Tech Stack├── components/            # Reusable UI components

├── config/               # Configuration files

### Frontend│   └── firebase.ts       # Firebase configuration

- **React Native 0.81** - Cross-platform mobile framework├── contexts/             # React contexts

- **Expo ~54.0** - Development platform and tooling│   └── AuthContext.tsx   # Authentication context

- **Expo Router ~6.0** - File-based navigation├── services/             # API and business logic

- **TypeScript 5.x** - Type-safe JavaScript│   ├── pinAuth.ts        # PIN authentication service

- **React 19.1** - UI library│   └── firestore.ts      # Firestore operations

├── types/                # TypeScript type definitions

### Backend & Services│   └── index.ts          # All app types

- **Firebase 12.4**:└── hooks/                # Custom React hooks

  - 🔥 **Firestore** - NoSQL database with offline support```

  - 🔐 **Authentication** - Email/password authentication

  - 💾 **Storage** - File storage (for future features)## Data Models

- **AsyncStorage** - Local data persistence

### Employee

### UI & Libraries- Personal information (name, position, contact)

- **React Native Safe Area Context** - Handle device notches/insets- Salary and hire date

- **React Native Gesture Handler** - Touch gesture system- Status (active/inactive)

- **React Native Reanimated** - Smooth animations

- **Expo Vector Icons** - Icon library### Customer

- **Yup** - Form validation- Contact information

- **Expo Print** - PDF generation- Debt tracking

- **Expo Sharing** - File sharing capabilities- Status (active/cleared)

- **Expo File System** - File management

- **React Native DateTimePicker** - Date/time inputs### Debt

- **React Native NetInfo** - Network status detection- Amount and description

- Associated customer

### Development Tools- Payment status

- **EAS Build** - Cloud build service

- **ESLint** - Code linting### Expense

- Category and amount

---- Description and date

- Item name

## 📦 Installation

### Note

### Prerequisites- Title and content

- **Node.js** (v18 or higher)- Priority level

- **npm** or **yarn**- Reminder settings

- **Expo CLI** (installed globally)

- **EAS CLI** (for building APKs/IPAs)## Key Features Explained

- **Firebase account** with a project set up

### Authentication Flow

### Quick Start1. First-time users setup a 4-digit PIN

2. PIN is hashed with SHA-256 and stored locally

```bash3. Subsequent logins require PIN verification

# Clone the repository4. App redirects to main dashboard after successful authentication

git clone https://github.com/Rizwan3748/Eagle.git

cd Eagle/mobile### Debt Management

1. Create customer profiles

# Install dependencies2. Add individual debt entries

npm install3. System automatically calculates total owed

4. Record payments to reduce balance

# Set up environment variables5. Mark customers as cleared when fully paid

cp .env.example .env

# Edit .env with your Firebase credentials (see Environment Setup below)### Expense Tracking

1. Add expenses with categories

# Start the development server2. Filter by category, date range

npx expo start3. View monthly summaries

4. Sort by date or amount

# Run on Android

npx expo start --android### Notifications

1. Set reminders on notes

# Run on iOS2. Expo Notifications handles scheduling

npx expo start --ios3. Local notifications on device



# Run on Web## Customization

npx expo start --web

```### Adding New Expense Categories

Edit `EXPENSE_CATEGORIES` in `app/(tabs)/expenses.tsx`:

---

```typescript

## 🔐 Environment Setupconst EXPENSE_CATEGORIES = [

  // Add your custom categories here

### 1. Create `.env` File  { value: 'custom_category', label: 'Custom Category', icon: 'icon.name', color: '#FF0000' }

];

Copy the example file and fill in your values:```



```bash### Modifying UI Colors

cp .env.example .envUpdate the color scheme in individual component styles or create a global theme file.

```

### Adding New Features

### 2. Configure Firebase1. Create new types in `types/index.ts`

2. Add Firestore operations in `services/firestore.ts`

Get your Firebase configuration from the [Firebase Console](https://console.firebase.google.com/):3. Create new screens in `app/(tabs)/`

4. Update navigation in `app/(tabs)/_layout.tsx`

1. Go to **Project Settings** → **Your apps** → **Web app**

2. Copy the config values## Troubleshooting

3. Add to `.env`:

### Common Issues

```env

EXPO_PUBLIC_FIREBASE_API_KEY=your_api_key1. **Firebase connection errors**: Check your Firebase configuration

EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN=your_project.firebaseapp.com2. **Authentication not working**: Verify Auth is enabled in Firebase Console

EXPO_PUBLIC_FIREBASE_PROJECT_ID=your_project_id3. **Notifications not working**: Ensure permissions are granted

EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET=your_project.appspot.com4. **Build errors**: Clear cache with `expo start --clear`

EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=your_sender_id

EXPO_PUBLIC_FIREBASE_APP_ID=your_app_id### Development Tips

```

1. Use Expo DevTools for debugging

### 3. Configure Allowed Emails2. Check Firebase Console for data

3. Use React Native Debugger for state inspection

Add comma-separated email addresses that can access the app:4. Test on both iOS and Android devices



```env## Security Considerations

EXPO_PUBLIC_ALLOWED_EMAILS=admin@example.com,manager@example.com,owner@example.com

```- PIN is hashed with SHA-256 before storage

- Data is stored locally on device

### 4. Enable Firebase Services- Firestore rules allow access (consider additional security for production)

- PIN cannot be recovered if forgotten (app reset required)

In Firebase Console, enable:- Regular security audits recommended for production use

- ✅ **Authentication** → Email/Password provider

- ✅ **Firestore Database** → Create database in production mode## Deployment

- ✅ **Storage** (optional, for future features)

### Building for Production

### 5. Firestore Security Rules

```bash

Apply these security rules in Firestore:# Build for iOS

expo build:ios

```javascript

rules_version = '2';# Build for Android

service cloud.firestore {expo build:android

  match /databases/{database}/documents {```

    // Allow authenticated users to read/write their data

    match /{document=**} {### App Store Submission

      allow read, write: if request.auth != null;

    }1. Follow Expo's publishing guide

  }2. Configure app icons and splash screens

}3. Set up proper app store metadata

```4. Test thoroughly on real devices



### 6. Restart Development Server## Support



```bashFor issues or questions:

npx expo start --clear1. Check the troubleshooting section

```2. Review Firebase documentation

3. Check Expo documentation

📖 **For detailed setup instructions, see [ENV_SETUP.md](./ENV_SETUP.md)**4. Create an issue in the repository



---## License



## 📂 Project StructureThis project is for personal use. Modify as needed for your restaurant management needs.

```
mobile/
├── app/                          # Expo Router screens
│   ├── (tabs)/                   # Bottom tab navigation
│   │   ├── index.tsx            # Dashboard/Home
│   │   ├── employees.tsx        # Employee list
│   │   ├── debts.tsx            # Customer debt list
│   │   └── expenses.tsx         # Expense list
│   ├── auth/                     # Authentication screens
│   │   ├── login.tsx            # Login screen
│   │   ├── signup.tsx           # Signup screen
│   │   └── reset-password.tsx  # Password reset
│   ├── employee/                 # Employee management
│   │   ├── attendance.tsx       # Mark attendance
│   │   ├── salary.tsx           # Salary management
│   │   ├── debt.tsx             # Employee debt tracking
│   │   └── history.tsx          # Salary history
│   ├── debt/                     # Customer debt management
│   │   ├── [id].tsx             # Customer details
│   │   ├── customer-history.tsx # Transaction history
│   │   └── summary.tsx          # Debt summary
│   ├── expense/                  # Expense management
│   │   ├── analytics.tsx        # Expense analytics
│   │   └── history.tsx          # Expense history
│   └── _layout.tsx              # Root layout
├── assets/                       # Images and static files
├── components/                   # Reusable UI components
├── config/                       # Configuration files
│   ├── firebase.ts              # Firebase setup
│   └── allowedEmails.ts         # Email whitelist
├── contexts/                     # React contexts
│   ├── AuthContext.tsx          # Authentication state
│   ├── NetworkContext.tsx       # Network status
│   └── ThemeContext.tsx         # Theme state
├── hooks/                        # Custom React hooks
│   ├── use-pagination.ts        # Pagination logic
│   └── use-offline-aware.ts     # Offline detection
├── services/                     # Business logic & API
│   ├── firestore.ts             # Firestore operations
│   ├── offlineSync.ts           # Offline sync
│   └── paginationQueries.ts     # Paginated queries
├── types/                        # TypeScript definitions
│   └── index.ts                 # All type definitions
├── .env                          # Environment variables (not committed)
├── .env.example                  # Environment template
├── app.json                      # Expo configuration
├── eas.json                      # EAS Build configuration
└── package.json                  # Dependencies
```

---

## 🔑 Key Modules

### Employee Management Module
**Core Features:**
- Employee CRUD operations with form validation
- Daily attendance tracking (present/absent/half-day)
- Salary calculation with historical rate preservation
- Mid-month salary updates (effective next day)
- Payment recording with overpayment support
- Employee debt management (advances tracking)
- Comprehensive transaction history

**Key Files:**
- `app/(tabs)/employees.tsx` - Employee list with pagination
- `app/employee/attendance.tsx` - Attendance marking
- `app/employee/salary.tsx` - Salary management & payments
- `app/employee/debt.tsx` - Employee debt tracking
- `app/employee/history.tsx` - Salary history

### Customer Debt Module
**Core Features:**
- Customer profile management
- Debt entry tracking with descriptions
- Payment recording (partial/full)
- Surplus balance handling
- Professional bill generation (PDF/Text/CSV)
- Customer transaction history
- Status management

**Key Files:**
- `app/(tabs)/debts.tsx` - Customer list
- `app/debt/[id].tsx` - Customer details & bill generation
- `app/debt/customer-history.tsx` - Transaction history
- `app/debt/summary.tsx` - Debt summary

### Expense Module
**Core Features:**
- Multi-category expense tracking
- Date-based filtering and navigation
- Category-wise analytics
- Employee linking for expenses
- Quantity and unit tracking
- CSV export functionality

**Key Files:**
- `app/(tabs)/expenses.tsx` - Expense list
- `app/expense/history.tsx` - Daily expense history
- `app/expense/analytics.tsx` - Expense analytics

### Offline Support Module
**Core Features:**
- Firestore offline persistence
- Network status detection
- Automatic sync on reconnection
- Visual network indicators
- Optimistic UI updates

**Key Files:**
- `services/offlineSync.ts` - Sync logic
- `contexts/NetworkContext.tsx` - Network state
- `components/network-status-bar.tsx` - Status indicator

---

## 📚 Documentation

### Additional Documentation Files

- **[ENV_SETUP.md](./ENV_SETUP.md)** - Detailed environment setup guide
- **[SALARY_LOGIC_FIXED.md](./SALARY_LOGIC_FIXED.md)** - Salary calculation logic
- **[SALARY_UPDATE_FEATURE.md](./SALARY_UPDATE_FEATURE.md)** - Salary update feature
- **[OFFLINE_SUPPORT.md](./OFFLINE_SUPPORT.md)** - Offline capabilities guide
- **[EXPENSE_HISTORY_FIX.md](./EXPENSE_HISTORY_FIX.md)** - Expense debugging guide
- **[MIGRATION_GUIDE.md](./MIGRATION_GUIDE.md)** - Data migration guidelines
- **[CODE_REVIEW.md](./CODE_REVIEW.md)** - Code review guide

### Key Concepts

#### Salary Calculation Logic
- Daily salary rates are **frozen at attendance time** for historical accuracy
- Salary changes are **effective from the next day**, not retroactive
- Monthly salary = Σ(attendance.salaryPerDay × status multiplier)
  - Present = 1.0
  - Half day = 0.5
  - Absent = 0.0
- Advances are tracked separately as **employee debt**
- Supports **unlimited payments** (overpayments tracked separately)

#### Debt Management Logic
- **Customer debt**: Money customers owe for purchases
- **Customer surplus**: Overpayments applied to future purchases
- **Employee debt**: Advances given to employees
- All debt entries are **immutable** with complete audit trails
- Payments can be **partial or full**
- Automatic **status updates** (active/cleared/surplus)

#### Offline Behavior
- All data is **cached locally** using Firestore persistence
- Changes are **queued** when offline
- Automatic **sync on reconnection**
- **Optimistic UI updates** for better UX
- Network status is **always visible** to users

---

## 🏗️ Building for Production

### Android APK

```bash
# Install EAS CLI (if not installed)
npm install -g eas-cli

# Login to Expo account
eas login

# Configure EAS Build
eas build:configure

# Build APK (for testing)
eas build -p android --profile preview

# Build for Google Play (AAB)
eas build -p android --profile production
```

### iOS IPA

```bash
# Build iOS app
eas build -p ios --profile production
```

### Environment Variables for EAS Build

Add secrets to EAS:

```bash
eas secret:create --scope project --name EXPO_PUBLIC_FIREBASE_API_KEY --value "your_value"
eas secret:create --scope project --name EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN --value "your_value"
eas secret:create --scope project --name EXPO_PUBLIC_FIREBASE_PROJECT_ID --value "your_value"
eas secret:create --scope project --name EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET --value "your_value"
eas secret:create --scope project --name EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID --value "your_value"
eas secret:create --scope project --name EXPO_PUBLIC_FIREBASE_APP_ID --value "your_value"
eas secret:create --scope project --name EXPO_PUBLIC_ALLOWED_EMAILS --value "email1@example.com,email2@example.com"
```

---

## 🧪 Testing

```bash
# Run linter
npm run lint

# Type checking
npx tsc --noEmit

# Start development server
npm start

# Run on Android emulator
npm run android

# Run on iOS simulator
npm run ios
```

---

## 🤝 Contributing

Contributions are welcome! Please follow these steps:

1. **Fork the repository**
2. **Create a feature branch** (`git checkout -b feature/AmazingFeature`)
3. **Commit your changes** (`git commit -m 'Add some AmazingFeature'`)
4. **Push to the branch** (`git push origin feature/AmazingFeature`)
5. **Open a Pull Request**

### Coding Standards
- Use **TypeScript** for all new code
- Follow **React Native best practices**
- Write **meaningful commit messages**
- Add **comments** for complex logic
- Update **documentation** for new features
- Test on both **Android and iOS** when possible

---

## 🐛 Known Issues

- PDF generation on Android may require additional permissions
- Large datasets (>1000 records) may experience performance issues
- Offline sync conflicts are not yet handled automatically

---

## 🔜 Roadmap

- [ ] **Reports & Analytics** - Advanced business insights
- [ ] **Inventory Management** - Track stock levels
- [ ] **Multi-currency Support** - For international users
- [ ] **Backup & Restore** - Manual data backup
- [ ] **Push Notifications** - Payment reminders
- [ ] **Receipt Printer Integration** - Print customer bills
- [ ] **Multi-user Roles** - Owner, manager, staff roles
- [ ] **Cloud Backup** - Automatic Firestore backups
- [ ] **Mobile App Updates** - Over-the-air updates

---

## 📄 License

This project is licensed under the **MIT License** - see the [LICENSE](LICENSE) file for details.

---

## 👨‍💻 Author

**Rizwan**
- GitHub: [@Rizwan3748](https://github.com/Rizwan3748)
- Email: rizwan3748@gmail.com

---

## 🙏 Acknowledgments

- **Expo Team** - For the amazing development platform
- **Firebase Team** - For the robust backend services
- **React Native Community** - For the excellent libraries and tools
- **Open Source Community** - For inspiration and support

---

## 💡 Support

If you found this project helpful, please consider:
- ⭐ **Starring the repository**
- 🐛 **Reporting bugs** via GitHub Issues
- 💬 **Sharing feedback** and suggestions
- 🤝 **Contributing** to the project

---

<div align="center">

**Made with ❤️ for small businesses**

[Report Bug](https://github.com/Rizwan3748/Eagle/issues) • [Request Feature](https://github.com/Rizwan3748/Eagle/issues)

</div>
