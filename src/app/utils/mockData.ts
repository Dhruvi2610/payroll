import { College, Employee } from '../types/payroll';
import { recalculateEmployee } from './calculations';

export const mockColleges: College[] = [
  { id: '1', name: 'DR. BHANUBEN MAHENDRA NANAVATI COLLEGE OF HOME SCIENCE', code: 'DBMN-001' },
  { id: '2', name: 'SMT. HIRABEN MANILAL NANAVATI JR. COLLEGE OF HOME SCIENCE', code: 'SHMN-002' },
  { id: '3', name: 'SMT. SHARADABEN CHAMBAKLAL NANAVATI INSTITUTE OF POLYTECHNIC', code: 'SSCN-003' },
  { id: '4', name: 'SMT. SHARADABEN CHAMBAKLAL NANAVATI INST. OF POLYTECHNIC (HON.)', code: 'SSCNH-004' },
  { id: '5', name: 'DR. BHANUBEN MAHENDRA NANAVATI COLLEGE OF HOME SCIENCE (BCA)', code: 'DBMNB-005' },
];

const designations = [
  'Professor',
  'Associate Professor',
  'Assistant Professor',
  'Lecturer',
  'Lab Assistant',
  'Administrative Officer',
  'Clerk',
  'Librarian',
];

const names = [
  'Dr. Rajesh Kumar',
  'Dr. Priya Sharma',
  'Prof. Amit Patel',
  'Ms. Sneha Reddy',
  'Mr. Vikram Singh',
  'Dr. Anjali Desai',
  'Mr. Suresh Nair',
  'Ms. Kavita Iyer',
  'Prof. Rahul Gupta',
  'Dr. Meera Joshi',
  'Mr. Arun Verma',
  'Ms. Pooja Malhotra',
  'Dr. Karthik Menon',
  'Ms. Divya Krishnan',
  'Mr. Sanjay Rao',
];

export const generateMockEmployees = (count: number = 15, collegeId: string = '1'): Employee[] => {
  const employees: Employee[] = [];

  for (let i = 0; i < count; i++) {
    const basicPay = 30000 + Math.floor(Math.random() * 50000);
    const gradePay = [4200, 4600, 4800, 5400, 6600, 7600, 8700, 10000][
      Math.floor(Math.random() * 8)
    ];
    const daArrears = Math.random() > 0.7 ? Math.floor(Math.random() * 10000) : 0;
    const hraArrears = Math.random() > 0.8 ? Math.floor(Math.random() * 5000) : 0;
    
    // Generate date of birth (age between 25-55)
    const age = 25 + Math.floor(Math.random() * 30);
    const birthYear = new Date().getFullYear() - age;
    const birthMonth = Math.floor(Math.random() * 12) + 1;
    const birthDay = Math.floor(Math.random() * 28) + 1;
    const dateOfBirth = `${String(birthDay).padStart(2, '0')}/${String(birthMonth).padStart(2, '0')}/${birthYear}`;
    
    // Generate retirement date (at age 60)
    const retirementYear = birthYear + 60;
    const dateOfRetirement = `${String(birthDay).padStart(2, '0')}/${String(birthMonth).padStart(2, '0')}/${retirementYear}`;

    const employee: Employee = {
      id: `emp-${collegeId}-${i + 1}`,
      collegeId,
      sno: i + 1,
      name: names[i % names.length],
      designation: designations[Math.floor(Math.random() * designations.length)],
      payScale: `PB-${Math.floor(Math.random() * 4) + 2}`,
      dateOfAppointment: `01/0${(Math.floor(Math.random() * 9) + 1)}/201${Math.floor(Math.random() * 10)}`,
      dateOfIncrement: `01/07/202${Math.floor(Math.random() * 6)}`,
      dateOfBirth,
      dateOfRetirement,
      basicPay,
      gradePay,
      daArrears,
      da: 0,
      hra: 0,
      hraArrears,
      cla: Math.random() > 0.5 ? 1000 : 0,
      ta: Math.random() > 0.5 ? 1500 : 0,
      otherAllowances: Math.floor(Math.random() * 3000),
      nps14Basic: 0,
      nps14DaArrears: 0,
      grossTotal: 0,
      gpfSubscription: Math.floor(Math.random() * 5000),
      nps14: 0,
      nps14DArrears: 0,
      nps10: 0,
      nps10DArrears: 0,
      totalGpfDcps: 0,
      incomeTax: Math.floor(Math.random() * 3000),
      professionalTax: 200,
      totalGovtDeduction: 0,
      otherDeduction: Math.floor(Math.random() * 1000),
      netSalary: 0,
      email: `${names[i % names.length].toLowerCase().replace(/\s+/g, '.').replace('dr.', '').replace('prof.', '').replace('ms.', '').replace('mr.', '')}@college.edu`,
    };

    employees.push(recalculateEmployee(employee));
  }

  return employees;
};