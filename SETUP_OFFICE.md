# Office Setup Guide

Follow these steps to run the payroll system on the office PC.

## Prerequisites
- PostgreSQL installed (any version 12+)
- Node.js installed (v18 or v20 recommended)

## Step 1: Extract the zip
Unzip the project folder to any location (e.g., `C:\payroll-system`)

## Step 2: Set up the database

1. Open **pgAdmin** (or psql)
2. Create a new database called `payroll_db`
3. Run the SQL script to create tables:
   - Look for `database_schema.sql` in the project root
   - Execute it in pgAdmin query tool

## Step 3: Configure environment variables

1. Go to `backend` folder
2. Copy `.env.example` to `.env`
3. Edit `.env` and fill in:
   ```
   PORT=5000
   DATABASE_URL=postgresql://postgres:YOUR_PASSWORD@localhost:5432/payroll_db
   NODE_ENV=production
   GMAIL_USER=office_email@gmail.com
   GMAIL_PASS=gmail_app_password
   ```
   
   **Important:** Replace `YOUR_PASSWORD` with the actual postgres password on this PC.

## Step 4: Install dependencies

Open **Command Prompt** or **PowerShell** in the project root:

```bash
# Install backend dependencies
cd backend
npm install

# Install frontend dependencies
cd ..
npm install
```

## Step 5: Start the application

**Terminal 1 — Backend:**
```bash
cd backend
npm start
```
You should see: `✅ Database connected` and `🚀 Server running on http://localhost:5000`

**Terminal 2 — Frontend:**
```bash
npm run dev
```
You should see: `Local: http://localhost:5173`

## Step 6: Open in browser

Go to: **http://localhost:5173**

---

## Troubleshooting

**"Database connection failed"**
- Check postgres is running
- Check the password in `.env` matches postgres password
- Check database `payroll_db` exists

**"CORS blocked"**
- Make sure backend is running on port 5000
- Check frontend URL in browser matches what `npm run dev` shows

**"Email not configured"**
- Email sending will fail if `GMAIL_USER` and `GMAIL_PASS` are not set
- You need a Gmail App Password (not your regular password)
- Go to: https://myaccount.google.com/apppasswords

**Port already in use**
- If 5000 or 5173 is taken, edit:
  - Backend: change `PORT=5000` in `.env`
  - Frontend: change port in `vite.config.js` (or just use the port Vite auto-assigns)

---

## Daily usage

Once set up, you only need to:
1. Start backend: `cd backend && npm start`
2. Start frontend: `npm run dev`
3. Open browser to the URL shown
