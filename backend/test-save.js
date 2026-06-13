require('dotenv').config();
const http = require('http');

const payload = JSON.stringify({
  college_id: 1,
  month: 5,
  year: 2026,
  employees: [{
    id: '1',
    employeeId: 1,
    basicPay: 50000, gradePay: 0, daArrears: 0, da: 29000,
    hra: 15000, hraArrears: 0, cla: 0, ta: 0, otherAllowances: 0,
    nps14Basic: 11060, nps14DaArrears: 0, grossTotal: 105060,
    gpfSubscription: 0, nps14: 11060, nps14DArrears: 0,
    nps10: 7900, nps10DArrears: 0, totalGpfDcps: 18960,
    incomeTax: 0, professionalTax: 200, totalGovtDeduction: 19160,
    otherDeduction: 0, lic: 0, smesAdvance: 0, recovery: 0, societyCredit: 0,
    netSalary: 85900,
  }]
});

const req = http.request({
  hostname: 'localhost', port: 5000,
  path: '/api/payroll/save-records', method: 'POST',
  headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(payload) }
}, res => {
  let data = '';
  res.on('data', d => data += d);
  res.on('end', () => {
    console.log('Status:', res.statusCode);
    console.log('Response:', data);
  });
});
req.on('error', e => console.error('Request error:', e.message));
req.write(payload);
req.end();
