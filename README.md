# THE AGRI WORLD - Coupon Automation System

A complete, production-ready **Coupon Automation System** built with **HTML5, CSS3, JavaScript, and Firebase**. Designed for agricultural equipment dealerships to generate referral coupons, manage employees, track sales, and share coupons via WhatsApp.

![License](https://img.shields.io/badge/license-MIT-green)
![Firebase](https://img.shields.io/badge/Firebase-FFCA28?logo=firebase&logoColor=black)
![Chart.js](https://img.shields.io/badge/Chart.js-FF6384?logo=chartdotjs&logoColor=white)

---

## Features

### Authentication & Security
- **Firebase Authentication** with email/password
- **Role-based login** (Admin / Employee)
- **Session management** with automatic redirects
- **Back button prevention** after logout
- **Firestore security rules** for data protection

### Admin Dashboard
- **Dashboard Overview**: KPI stats, coupon chart, recent activity feed
- **All Sales**: Search, filter by employee, pagination, CSV export
- **Employee Management**: Add, edit, delete employees
- **Access Control**: Per-employee module permissions
- **Coupon Reports**: Date-range filtering with bar charts (Chart.js)

### Employee Dashboard
- **Dashboard Overview**: KPI stats, coupon chart, recent activity feed (own sales)
- **New Sale**: Generate 4 referral coupons per customer
- **Customer Lookup**: Search existing customers by phone
- **Coupon Cards**: Beautiful canvas-rendered coupon images
- **WhatsApp Share**: One-click manual share, **plus fully automatic
  WhatsApp delivery** via the Meta WhatsApp Cloud API the moment a
  sale is created — see [`README-WHATSAPP.md`](README-WHATSAPP.md)
  for setup
- **My Sales**: Searchable, filterable, paginated sales history
- **Quick Stats**: Total sales, today's sales, weekly sales

### UI/UX
- **Modern Premium Design**: Green Agriculture Theme
- **Poppins Font** throughout
- **Glassmorphism Effects** on login and cards
- **Dark Mode Toggle** with system preference detection
- **Toast Notifications** for all actions
- **Responsive Design** for mobile, tablet, and desktop
- **Smooth Animations** and transitions
- **Print Styles** for reports

---

## Project Structure

```
the-agri-world/
├── admin-login.html          # Unified login (Admin + Employee)
├── admin-dashboard.html      # Admin dashboard
├── employee-dashboard.html   # Employee dashboard
├── firestore.rules           # Firestore security rules
├── storage.rules             # Firebase Storage rules
├── firebase.json             # Firebase project config (functions, hosting, rules)
├── .firebaserc                # Firebase project alias
├── README.md                  # This file
├── README-WHATSAPP.md         # Automatic WhatsApp delivery setup guide
├── functions/
│   ├── index.js               # Cloud Function: auto-sends coupons via WhatsApp
│   ├── package.json
│   └── .gitignore
├── css/
│   ├── common.css            # Base styles, variables, components
│   ├── login.css             # Login page styles
│   ├── admin.css             # Admin dashboard styles
│   ├── employee.css          # Employee dashboard styles
│   ├── dashboard.css         # Shared dashboard widgets
│   ├── dark-mode.css         # Dark mode overrides
│   └── responsive.css        # Mobile & tablet responsive
├── js/
│   ├── firebase-init.js      # Firebase SDK initialization
│   ├── common.js             # Shared logic, DB layer, coupon drawing
│   ├── auth.js               # Authentication & session management
│   ├── admin-login.js        # Login page logic
│   ├── admin-dashboard.js    # Admin dashboard logic
│   ├── employee-dashboard.js # Employee dashboard logic
│   ├── toast.js              # Toast notification system
│   ├── theme.js              # Dark/light mode toggle
│   ├── pagination.js         # Pagination helper
│   └── back-button-guard.js  # Back button prevention
└── assets/
    └── logo.png               # THE AGRI WORLD logo (login + dashboard headers)
```

---

## Quick Start

### Prerequisites
- A Firebase project (free tier works)
- A web server (for local development)

### 1. Firebase Setup

1. Go to [Firebase Console](https://console.firebase.google.com/)
2. Create a new project (or use existing)
3. Enable **Authentication** -> Sign-in method -> **Email/Password**
4. Create **Firestore Database** (start in production mode)
5. Enable **Storage**

### 2. Configure Firebase

Edit `js/firebase-init.js` with your project config:

```javascript
const firebaseConfig = {
  apiKey: "YOUR_API_KEY",
  authDomain: "YOUR_PROJECT.firebaseapp.com",
  projectId: "YOUR_PROJECT",
  storageBucket: "YOUR_PROJECT.appspot.com",
  messagingSenderId: "YOUR_SENDER_ID",
  appId: "YOUR_APP_ID"
};
```

### 3. Deploy Security Rules

**Firestore Rules:**
```bash
firebase deploy --only firestore:rules
```
Or paste the contents of `firestore.rules` into Firestore -> Rules -> Publish.

**Storage Rules:**
```bash
firebase deploy --only storage
```
Or paste the contents of `storage.rules` into Storage -> Rules -> Publish.

### 4. Create First Admin

1. Firebase Console -> Authentication -> Users -> **Add User**
   - Email: `admin@agriworld.app`
   - Password: `agri@2024` (change later)
2. Copy the new user's **UID**
3. Firestore -> Start collection `users` -> Document ID = that UID:

| Field       | Type    | Value                  |
|-------------|---------|------------------------|
| name        | string  | `Admin`                |
| username    | string  | `admin`                |
| email       | string  | `admin@agriworld.app`  |
| role        | string  | `admin`                |
| active      | number  | `1`                    |
| permissions | map     | `{}`                   |
| canDelete   | boolean | `true`                 |

### 5. Run the App

Serve the folder over HTTP(S) (ES modules require a server):

```bash
# Using npx
npx serve .

# Using Python 3
python3 -m http.server 8080

# Using Node.js http-server
npx http-server -p 8080

# Using PHP
php -S localhost:8080
```

Open `http://localhost:8080/admin-login.html`

---

## Login Credentials

### Admin Login
- **Username:** `admin`
- **Password:** `agri@2024`

### Employee Login
Employees are created by the admin from the Admin Dashboard -> Employee Management.

---

## CSS Architecture

| File            | Purpose                                          |
|-----------------|--------------------------------------------------|
| `common.css`    | CSS variables, reset, header, nav, cards, forms, buttons, tables, modals, alerts, toast, login base |
| `login.css`     | Login-specific: particles, password toggle, remember me, security badges |
| `admin.css`     | Admin-specific: stat colors, employee badges, KPI cards, search toolbar, timeline |
| `employee.css`  | Employee-specific: machine select, card index, coupon list, lookup result, empty states, quick stats |
| `dashboard.css` | Shared widgets: glass cards, stat icon cards, charts, activity feed, progress rings, pagination, skeleton loading, tooltips |
| `dark-mode.css` | Dark theme overrides for all components            |
| `responsive.css`| Mobile/tablet breakpoints, reduced motion, print styles |

---

## JavaScript Architecture

| File                    | Purpose                                           |
|-------------------------|---------------------------------------------------|
| `firebase-init.js`      | Firebase SDK v9+ modular init, secondary auth app |
| `common.js`             | Data layer (Store, DB), coupon generation, card drawing (canvas), employee permissions |
| `auth.js`               | Authentication: login, logout, guards, password change |
| `toast.js`              | Toast notification system (success/error/warning/info) |
| `theme.js`              | Dark/light mode toggle with localStorage persistence |
| `pagination.js`         | Generic pagination: paginate() + render()         |
| `back-button-guard.js`  | Prevents back-button access after logout          |
| `admin-login.js`        | Login form: role selection, error handling        |
| `admin-dashboard.js`    | Admin: stats, chart, sales CRUD, employee CRUD, access control |
| `employee-dashboard.js` | Employee: coupon generation, sales history, stats |

---

## Firestore Data Model

### Collections

```
users/{uid}
  - name: string
  - username: string
  - email: string
  - phone: string
  - role: "admin" | "employee"
  - active: 1 | 0 (soft delete)
  - permissions: map { moduleKey: boolean }
  - canDelete: boolean
  - joined: string (date)
  - createdAt: timestamp

sales/{autoId}
  - employeeId: string (uid)
  - employeeName: string
  - name: string (customer)
  - phone: string
  - machine: string
  - invoice: string
  - coupon: string (pipe-separated)
  - coupons: array[string]
  - waNum: string
  - saleDate: string (YYYY-MM-DD)
  - status: "Claim" | "Not Claim"
  - active: 1 | 0 (soft delete)
  - createdAt: timestamp
  - ts: string (locale date)

customers/{phone}
  - name: string
  - phone: string
  - machine: string
  - active: 1 | 0
  - updatedAt: timestamp
```

### Soft Delete
Records are never hard-deleted. A delete sets `active = 0`. All queries filter `active == 1`, so deleted rows disappear from the UI while remaining in Firestore for audit/restore.

---

## Coupon Generation Algorithm

Coupons are deterministically generated from the customer's name and phone:

1. Take first 4 letters of the name (letters only, uppercase)
2. Take last 4 digits of the phone number
3. Combine: `NAME1234`
4. Generate 4 variants: `NAME1234-1`, `NAME1234-2`, `NAME1234-3`, `NAME1234-4`

Same customer always gets the same base codes.

---

## Key Features Explained

### Toast Notifications
All user actions show toast notifications instead of alerts:
```javascript
toast.success('Employee added!');
toast.error('Invalid credentials');
toast.warning('Please fill all fields');
toast.info('Loading data...');
```

### Dark Mode
- Auto-detects system preference
- Toggle button in header
- Persists choice in localStorage
- Syncs across tabs
- All components have dark overrides

### Pagination
Tables use generic pagination:
```javascript
const result = Pagination.paginate(array, page, perPage);
Pagination.render(container, page, pages, callback);
```

### Back Button Guard
After logout, pressing the back button redirects to the login page instead of showing cached dashboard data.

---

## Browser Support

- Chrome 90+
- Firefox 88+
- Safari 14+
- Edge 90+
- Mobile browsers (iOS Safari, Chrome Mobile)

---

## Development Notes

### Adding a New Module
1. Add entry to `MODULES` array in `common.js`
2. Add nav button in the dashboard HTML with `data-module="key"`
3. Add page container with `id="page-yourpage"`
4. Everything else works automatically

### Customizing the Theme
Edit CSS variables in `common.css`:
```css
:root {
  --green: #2d7a33;
  --green-dark: #1e5a24;
  /* ... etc */
}
```

### Changing the Coupon Template
The coupon card template is a base64-encoded JPEG in `common.js` (`TEMPLATE_B64`). Replace it with your own design.

---

## License

This project is provided as-is for The Agri World. All rights reserved.

---

## Support

For issues or questions:
- Check the browser console for errors
- Verify Firebase configuration in `js/firebase-init.js`
- Ensure Firestore rules are deployed
- Create the composite index if prompted by Firestore (employee sales query)

---

**Built with** HTML5, CSS3, Vanilla JavaScript, Firebase Auth, Firestore, Storage, Chart.js, and Poppins font.

**The Agri World** - Farmers Trust Our Commitment
