# ✈️ Aurelis — Corporate Travel Management System

<p align="center">
  <strong>A centralized platform for intelligent corporate travel, approval workflows, expense management, and employee reimbursements.</strong>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Angular-22-DD0031?logo=angular&logoColor=white" alt="Angular 22"/>
  <img src="https://img.shields.io/badge/Spring%20Boot-4.1.2-6DB33F?logo=springboot&logoColor=white" alt="Spring Boot"/>
  <img src="https://img.shields.io/badge/Java-25-ED8B00?logo=openjdk&logoColor=white" alt="Java 25"/>
  <img src="https://img.shields.io/badge/MySQL-8.4-4479A1?logo=mysql&logoColor=white" alt="MySQL 8.4"/>
  <img src="https://img.shields.io/badge/TypeScript-6.0-3178C6?logo=typescript&logoColor=white" alt="TypeScript"/>
  <img src="https://img.shields.io/badge/Status-Deployment%20Preparation-orange" alt="Project Status"/>
</p>

---

## 📌 Overview

**Aurelis** is a Corporate Travel Management System designed to simplify and centralize the complete corporate travel lifecycle.

It provides a structured environment where employees can submit business travel requests, managers can review and approve requests, administrators can manage organizational operations and provide final travel approval, and finance teams can process employee expenses and reimbursements.

The platform follows a role-based architecture with separate dashboards and controlled permissions for each user category.

Aurelis aims to improve transparency, accountability, operational efficiency, and control over corporate travel activities.

## 🎯 Project Objectives

- Centralize corporate travel request management.
- Automate multi-level travel approval workflows.
- Provide role-based dashboards and permissions.
- Manage employee travel itineraries and amendments.
- Simplify expense claims and receipt management.
- Support finance-led expense review and reimbursement.
- Maintain audit trails and approval history.
- Enforce configurable travel and expense policies.

## ✨ Key Features

### 1. Role-Based Access Control

Aurelis provides four distinct user experiences.

| Role | Responsibilities |
|---|---|
| ADMIN | User management, departments, policies, workflow oversight, final travel approval, audit and administrative operations. |
| MANAGER | Review assigned employee travel requests, approve or reject requests, review amendments and track decisions. |
| FINANCE | Review employee expense claims, inspect receipts, approve or reject claims and process reimbursements. |
| EMPLOYEE | Create travel requests, manage itineraries, submit amendments, upload receipts and track expenses and reimbursements. |

Each role has its own dashboard and access-controlled application workflows.

### 2. Employee Travel Management

- Create and manage travel requests.
- Save travel requests as drafts.
- Submit requests for approval.
- Manage travel segments and accommodation details.
- View personal travel request history.
- Track approval status.
- Request itinerary amendments through the controlled approval process.

### 3. Multi-Level Travel Approval

Aurelis follows a structured approval process.

**Travel Approval Workflow**

Employee → Manager → Admin → Approved Travel

- Employees submit travel requests.
- Managers review assigned employee requests.
- Managers approve or reject requests with a reason.
- Admin performs the final approval.
- Admin cannot bypass the Manager approval stage or override a Manager rejection.
- Approval decisions and history are maintained.

### 4. Travel Amendment Management

- Employees can request changes to eligible travel arrangements.
- Amendments follow a controlled review process.
- Manager and Admin approvals are required.
- Original itinerary information is preserved.
- Approved amendments become effective only after the required approvals.

### 5. Expense Management

- Employees can create expense claims for their approved trips.
- Add individual expense entries.
- Categorize expenses as FOOD, STAY and TRANSPORT.
- Upload supporting receipts.
- Preview applicable expense policies.
- Submit claims for Finance review.
- Track claim status and reimbursement history.

### 6. Finance Operations

Finance users have a dedicated expense-management dashboard.

Features include:

- Review submitted expense claims.
- Inspect individual expense entries.
- View receipt attachments.
- Review policy findings.
- Approve or reject expense claims.
- Provide mandatory rejection reasons.
- Acknowledge applicable policy warnings.
- Process approved reimbursements.
- View expense decision history.

### 7. Reimbursement Management

Aurelis supports the complete reimbursement lifecycle.

**Expense Workflow**

DRAFT → PENDING_FINANCE_REVIEW → APPROVED → REIMBURSED

Rejected claims follow a controlled reopening process:

REJECTED → DRAFT

Reimbursement is handled by authorized Finance users after expense approval.

### 8. Administration and Organization Management

Administrators can manage:

- User provisioning.
- Role assignments.
- Department creation and management.
- Expense policy management.
- Policy versions and activation.
- Travel approval oversight.
- Amendment oversight.
- Audit records.
- Administrative dashboard operations.

### 9. Security and Authentication

- JWT-based authentication.
- Role-based authorization.
- Spring Security integration.
- Password hashing.
- Protected API endpoints.
- Controlled initial Admin bootstrap.
- Backend-enforced permissions.

---

## 🏗️ System Architecture

Aurelis uses a frontend-backend architecture with a relational database.

```text
                    AURELIS SYSTEM
                          |
              +-----------+-----------+
              |                       |
        Angular Frontend        Spring Boot Backend
              |                       |
        Angular Router           REST APIs
        Role Dashboards          Spring Security
        HTTP Services            JWT Authentication
        UI Components            Business Logic
              |                       |
              +-----------+-----------+
                          |
                      MySQL 8.4
                          |
                Persistent Application Data
```

### Technology Stack

| Layer | Technology |
|---|---|
| Frontend Framework | Angular 22 |
| Frontend Language | TypeScript 6 |
| UI | HTML, CSS, Angular Components |
| Backend Framework | Spring Boot 4.1.2 |
| Backend Language | Java 25 |
| API Architecture | REST API |
| Security | Spring Security 7 |
| Authentication | JWT |
| ORM | Hibernate / Spring Data JPA |
| Database | MySQL 8.4 |
| Database Migration | Flyway |
| Build Tool | Maven |
| Frontend Testing | Vitest |
| Backend Testing | JUnit and Spring Boot Test |
| Development IDE | Visual Studio Code / IntelliJ IDEA |

---

## 📂 Project Structure

```text
Aurelis - the travel managment system/
│
├── backend/
│   └── aurelis-backend/
│       │
│       ├── src/
│       │   ├── main/
│       │   │   ├── java/
│       │   │   │   └── com/aurelis/travel/
│       │   │   │       ├── auth/
│       │   │   │       ├── security/
│       │   │   │       ├── user/
│       │   │   │       ├── department/
│       │   │   │       ├── travel/
│       │   │   │       ├── approval/
│       │   │   │       ├── expense/
│       │   │   │       ├── reimbursement/
│       │   │   │       ├── policy/
│       │   │   │       ├── audit/
│       │   │   │       └── bootstrap/
│       │   │   │
│       │   │   └── resources/
│       │   │       ├── application.properties
│       │   │       └── db/
│       │   │           └── migration/
│       │   │
│       │   └── test/
│       │
│       ├── docs/
│       ├── pom.xml
│       └── mvnw
│
├── frontend/
│   ├── src/
│   │   ├── app/
│   │   ├── assets/
│   │   ├── environments/
│   │   └── styles/
│   │
│   ├── angular.json
│   ├── package.json
│   └── proxy.conf.json
│
└── README.md
```

*Note: The directory structure above illustrates the logical organization. Actual feature folder names may differ in the repository.*

---

## ⚙️ Installation and Local Setup

### Prerequisites

Install the following software:

- Node.js and npm compatible with your Angular project.
- Angular CLI.
- Java JDK 25.
- MySQL Server 8.4.
- Git.
- Visual Studio Code or IntelliJ IDEA.

### 1. Clone the Repository

```bash
git clone https://github.com/YOUR_USERNAME/aurelis-travel-management.git

cd aurelis-travel-management
```

Replace `YOUR_USERNAME` with your GitHub username.

### 2. Backend Setup

Navigate to the backend directory:

```bash
cd backend/aurelis-backend
```

Configure your MySQL database.

Create the database:

```sql
CREATE DATABASE aurelis_travel
CHARACTER SET utf8mb4
COLLATE utf8mb4_unicode_ci;
```

Configure the backend environment variables securely:

```properties
DB_PASSWORD=your_database_password
JWT_SECRET=your_secure_jwt_secret
JWT_ACCESS_TOKEN_EXPIRATION=900
```

The application uses environment-based configuration. Configure the corresponding Spring properties for your runtime.

Run the backend:

```bash
./mvnw spring-boot:run
```

On Windows PowerShell:

```powershell
.\mvnw.cmd spring-boot:run
```

The backend runs locally at:

```text
http://localhost:8080
```

API base path:

```text
http://localhost:8080/api/v1
```

Flyway manages database migrations when enabled in the application configuration.

### 3. Frontend Setup

Open another terminal:

```bash
cd frontend
```

Install dependencies:

```bash
npm install
```

Run Angular:

```bash
npm start
```

Alternatively:

```bash
ng serve
```

The frontend is available at:

```text
http://localhost:4200
```

The development proxy forwards `/api/**` requests to the local Spring Boot backend.

---

## 🔐 User Roles and Workflow

### Role Responsibilities

**ADMIN**
- Manage organization and users.
- Configure departments and policies.
- Assign roles.
- Review final travel approvals.
- Monitor administrative activity.

**MANAGER**
- Review assigned employee travel requests.
- Approve or reject requests.
- Review amendment requests.
- Access approval history.

**FINANCE**
- Review expense claims.
- Inspect supporting receipts.
- Approve or reject expense claims.
- Process reimbursements.

**EMPLOYEE**
- Submit travel requests.
- Manage personal itineraries.
- Request travel amendments.
- Submit expense claims.
- Upload receipts.
- Track reimbursements.

### Complete Business Workflow

```text
             EMPLOYEE
                 |
          Create Travel Request
                 |
          Submit for Approval
                 |
                 v
              MANAGER
                 |
          Review Travel Request
                 |
          Approve / Reject
                 |
                 v
               ADMIN
                 |
          Final Travel Approval
                 |
                 v
           APPROVED TRAVEL
                 |
                 v
             EMPLOYEE
                 |
          Submit Expense Claim
                 |
                 v
              FINANCE
                 |
          Review Expense Claim
                 |
          Approve / Reject
                 |
                 v
          Process Reimbursement
                 |
                 v
             COMPLETED
```

---

## 🧪 Testing

Aurelis includes frontend and backend automated tests.

### Frontend

Run from the frontend directory:

```bash
npm test
```

Production build:

```bash
npm run build
```

### Backend

Run from the backend directory:

```bash
./mvnw test
```

On Windows:

```powershell
.\mvnw.cmd test
```

Compile the backend:

```powershell
.\mvnw.cmd clean compile
```

For integration testing, configure an isolated test database and appropriate test environment variables.

Never run destructive tests against the production database.

### Manual Workflow Testing

Important scenarios to verify:

- Authentication for all four roles.
- Role-specific dashboard access.
- Employee travel request creation and submission.
- Manager approval and rejection.
- Admin final travel approval.
- Travel amendment approval.
- Expense claim creation and submission.
- Finance expense approval and rejection.
- Receipt access restrictions.
- Reimbursement processing.
- Unauthorized access restrictions.

---

## 🔒 Security Considerations

Security is a core part of Aurelis.

Before production deployment:

- Use strong production JWT secrets.
- Store database credentials in environment variables.
- Enable HTTPS.
- Restrict CORS to trusted frontend domains.
- Keep database access private.
- Protect receipt uploads and downloads.
- Configure persistent storage for uploaded receipts.
- Restrict administrative operations.
- Disable initial Admin bootstrap after account provisioning.
- Never commit `.env` files or credentials to GitHub.
- Maintain regular database backups.

Production deployment should use a validated database migration strategy and a production configuration that does not expose development settings.

---

## 🚀 Deployment

The planned deployment architecture is:

| Component | Platform |
|---|---|
| Angular frontend | Vercel |
| Spring Boot backend | Hostinger VPS or Railway |
| MySQL database | Hosted MySQL |
| Source code | Private GitHub repository |
| Initial application URLs | Platform-provided URLs |

Deployment configuration and production environment variables will be documented separately once the hosting environment is finalized.

---

## 📈 Future Enhancements

Potential future improvements include:

- Advanced travel policy automation.
- Employee designation-based travel limits.
- Travel booking provider integrations.
- Automated notifications and email alerts.
- Analytics and expense reporting.
- Advanced travel budget forecasting.
- Mobile application integration.
- Enhanced audit and compliance reporting.
- Cloud-based receipt storage and document processing.

These are potential enhancements, not claims about existing functionality.

---

## 🎯 Project Vision

Aurelis aims to bring corporate travel operations into one centralized digital platform.

By connecting employees, managers, administrators and finance teams through structured workflows, Aurelis helps organizations manage travel requests, approvals, expenses and reimbursements with greater visibility and control.

**One platform. Four roles. One connected travel management workflow.**

---

## 👨‍💻 Development

**Project:** Aurelis — Corporate Travel Management System

**Category:** Full-Stack Enterprise Web Application

**Frontend:** Angular 22

**Backend:** Spring Boot 4.1.2

**Database:** MySQL 8.4

**Architecture:** Role-Based Full-Stack Application

---

<p align="center">
  <strong>Built with ❤️ using Angular, Spring Boot and MySQL.</strong>
</p>
