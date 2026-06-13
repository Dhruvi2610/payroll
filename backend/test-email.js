require('dotenv').config();
const nodemailer = require('nodemailer');

console.log('GMAIL_USER:', process.env.GMAIL_USER);
console.log('GMAIL_PASS length:', process.env.GMAIL_PASS?.length);

const transporter = nodemailer.createTransport({
  host: 'smtp.gmail.com',
  port: 465,
  secure: true,
  auth: {
    user: process.env.GMAIL_USER,
    pass: process.env.GMAIL_PASS,
  },
});

transporter.verify()
  .then(() => console.log('✅ SMTP verified - credentials are correct!'))
  .catch((err) => console.error('❌ SMTP failed:', err.message, 'Code:', err.code));