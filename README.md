
# 🍽️ ReserveDine – Restaurant Reservation & Food Ordering Platform

### ✨ Dine · Discover · Reserve

![React](https://img.shields.io/badge/React-61DAFB?style=for-the-badge&logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=for-the-badge&logo=typescript&logoColor=white)
![Node.js](https://img.shields.io/badge/Node.js-339933?style=for-the-badge&logo=nodedotjs&logoColor=white)
![MongoDB](https://img.shields.io/badge/MongoDB-47A248?style=for-the-badge&logo=mongodb&logoColor=white)
![Stripe](https://img.shields.io/badge/Stripe-635BFF?style=for-the-badge&logo=stripe&logoColor=white)
![Vercel](https://img.shields.io/badge/Vercel-000000?style=for-the-badge&logo=vercel&logoColor=white)

---

## 📖 Project Overview

**ReserveDine** is a modern full-stack restaurant management platform that combines online table reservations, digital food ordering, smart dining recommendations, and integrated online payments into a unified dining experience.

The application provides dedicated customer and administrator interfaces with responsive design, secure authentication, and role-based access control.

---

## 🚀 Live Application

🌐 **Live Website:**  
[Explore ReserveDine](https://restaurant-reservation-frontend-pli.vercel.app/)

⚙️ **Backend Repository:**  
[ReserveDine Backend](https://github.com/kadivendipranay/restaurant-reservation-backend)

---

## ✨ Key Features

### 👤 Customer Experience

- 🔐 User registration and secure login
- 📅 Online table reservations
- 🪑 Automatic table allocation based on guest count
- 📋 Personal reservation management
- ❌ Reservation cancellation
- 🍱 Interactive digital food menu
- 🔍 Food category filtering
- 🥗 Vegetarian and non-vegetarian food options
- 💡 Smart food recommendations
- 🛒 Shopping cart management
- 🛍️ Food ordering and takeaway checkout
- 💳 Stripe payment integration
- 🧾 Payment status tracking
- 🤖 Interactive dining and booking assistant

### 🛡️ Administration

- 📊 Dedicated admin dashboard
- 📋 Centralized reservation management
- 🔎 Reservation search and status filtering
- 📑 Pagination and sorting
- 🔄 Reservation cancellation and restoration
- ✅ Reservation completion management
- 📦 Customer order management
- 💰 Payment status monitoring
- 📈 Reservation analytics and business insights

### 🔒 Security & Authentication

- JWT-based authentication
- Role-based access control (RBAC)
- Protected application routes
- Secure backend API integration
- Stripe-hosted payment checkout

### 🎨 User Interface & Experience

- Modern restaurant-inspired design
- Responsive desktop and mobile layouts
- Interactive navigation
- High-quality food imagery
- Smooth hover effects and transitions
- Loading states and user notifications
- Dedicated customer and administrator dashboards

---

## 🛠️ Technology Stack

| Technology | Purpose |
|------------|---------|
| ⚛️ React.js | Frontend development |
| 🔷 TypeScript | Type-safe development |
| 🟨 JavaScript | Application functionality |
| 🎨 HTML5 & CSS3 | Responsive UI design |
| 🧭 React Router | Client-side navigation |
| 🔗 Axios | REST API communication |
| ✨ Lucide React | UI icons |
| 🔔 React Toastify | User notifications |
| 🔐 JWT | Authentication |
| 💳 Stripe Checkout | Online payments |
| ⚡ Vite | Development and build tooling |
| ▲ Vercel | Frontend deployment |

---

## 🏗️ Application Architecture

```mermaid
flowchart TD
    A[Customer / Administrator] --> B[React Frontend]
    B --> C[Node.js and Express REST API]
    C --> D[(MongoDB Atlas)]
    C --> E[Stripe Payment Gateway]
    E --> F[Stripe Webhooks]
    F --> C
```

---

## 🧩 Core Business Modules

| Module | Functionality |
|--------|---------------|
| 🔐 Authentication | User login and role-based access |
| 📅 Reservations | Table booking and management |
| 🪑 Table Allocation | Automatic seating assignment |
| 🍽️ Digital Menu | Food browsing and filtering |
| 💡 Recommendations | Smart dining suggestions |
| 🛒 Shopping Cart | Item and quantity management |
| 📦 Order Management | Customer food orders |
| 💳 Payment Integration | Stripe Checkout |
| 📊 Analytics | Administrative business insights |
| 🤖 Dining Assistant | Interactive dining assistance |

---

## 📸 Application Screenshots

Application screenshots will be added to showcase:

- 🏠 Restaurant homepage
- 🍔 Food menu and recommendations
- 📅 Customer reservation dashboard
- 🛒 Shopping cart and checkout
- 💳 Stripe payment checkout
- 📊 Admin management dashboard
- 📱 Mobile responsive interface

---

## ⚙️ Getting Started

### 📌 Prerequisites

- Node.js
- npm
- Git
- Running backend API

### 1️⃣ Clone the Repository

```bash
git clone https://github.com/kadivendipranay/restaurant-reservation-frontend.git
cd restaurant-reservation-frontend
```

### 2️⃣ Install Dependencies

```bash
npm install
```

### 3️⃣ Configure the Backend API

Configure the frontend API base URL to connect to the running backend application.

Deployed backend:

```text
https://restaurant-reservation-backend-6va5.onrender.com
```

### 4️⃣ Start the Development Server

```bash
npm run dev
```

### 5️⃣ Create a Production Build

```bash
npm run build
```

---

## ☁️ Cloud Deployment

| Component | Platform |
|-----------|----------|
| 🖥️ Frontend | Vercel |
| ⚙️ Backend | Render |
| 🗄️ Database | MongoDB Atlas |
| 💳 Payment Gateway | Stripe |

---

## 🌟 Project Highlights

- ✔️ Full-stack restaurant management workflow
- ✔️ RESTful API integration
- ✔️ Secure authentication and authorization
- ✔️ Automated table allocation
- ✔️ Integrated food ordering and checkout
- ✔️ Stripe payment integration
- ✔️ Administrative analytics
- ✔️ Responsive user interface
- ✔️ Cloud-hosted application architecture

---

## 🔮 Future Enhancements

- 📍 Real-time order tracking
- 📊 Advanced restaurant analytics
- 📧 Email and SMS notifications
- 🎁 Customer loyalty and reward programs
- 🧠 Enhanced personalized dining recommendations
- 🧪 Expanded automated test coverage

---

## 👨‍💻 Author

### Kadivendi Pranay Kumar

**Software Developer | Java | Spring Boot | React | REST APIs**

[![GitHub](https://img.shields.io/badge/GitHub-View_Profile-181717?style=for-the-badge&logo=github)](https://github.com/kadivendipranay)

---

<div align="center">

### 🍽️ ReserveDine

**Dine · Discover · Reserve**

⭐ If you find this project interesting, consider giving the repository a star!

**Built with passion for modern software development.**

</div>
