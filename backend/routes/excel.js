// backend/routes/excel.js
// FIXES APPLIED:
// 1. col 21 (GPF A/c No) now reads e.gpfAccountNo || e.gpf_account_no instead of ''
// 2. col 31 (Non-Govt Deductions) and col 32 (Other Deduction) are now distinct:
//    col 31 = sum of all extra deductions (lic+smes+recovery+society+jrCollege)
//    col 32 = otherDeduction (as before)
// 3. totalFields[31] updated to match the new col-31 meaning
// 4. month validation added at top

const express = require('express');
const router  = express.Router();
const ExcelJS = require('exceljs');

const MONTHS = ['January','February','March','April','May','June',
  'July','August','September','October','November','December'];

const b = (style='thin') => ({ style, color:{ argb:'FF000000' } });
const border = () => ({ top:b(), left:b(), bottom:b(), right:b() });
const fill = (argb) => ({ type:'pattern', pattern:'solid', fgColor:{ argb } });
const font = (bold=false, sz=9, argb='FF000000') => ({ name:'Arial', bold, size:sz, color:{ argb } });
const aln  = (h='center', v='middle', wrap=true) => ({ horizontal:h, vertical:v, wrapText:wrap });

function val(e, camel, snake) {
  const v = e[camel] ?? e[snake] ?? 0;
  return isNaN(Number(v)) ? 0 : Number(v);
}

function colLetter(n) {
  let s = '';
  while (n > 0) {
    const r = (n - 1) % 26;
    s = String.fromCharCode(65 + r) + s;
    n = Math.floor((n - 1) / 26);
  }
  return s;
}

const TOTAL_COLS = 38; // A through AL

router.post('/salary-sheet', async (req, res) => {
  const { employees, college, month, year } = req.body;

  if (!employees || !college)
    return res.status(400).json({ error: 'employees and college required' });

  if (!Array.isArray(employees) || employees.length === 0)
    return res.status(400).json({ error: 'employees array must not be empty' });

  // FIX 4: validate month is a valid 0-based index (0=January … 11=December)
  const monthIndex = parseInt(month);
  if (isNaN(monthIndex) || monthIndex < 0 || monthIndex > 11)
    return res.status(400).json({ error: 'month must be a number between 0 and 11' });

  const monthName = MONTHS[monthIndex];

  try {
    const wb = new ExcelJS.Workbook();
    wb.creator = 'College Payroll System';
    const ws = wb.addWorksheet(`${monthName} ${year}`, {
      pageSetup: { paperSize: 9, orientation:'landscape', fitToPage:true, fitToWidth:1 }
    });

    // ── Column widths (A=1 … AL=38) ──
    ws.columns = [
      {width:5},{width:3},{width:3},{width:24},{width:16},    // A-E   (1-5)
      {width:18},{width:11},{width:8},{width:11},{width:9},   // F-J   (6-10)
      {width:9},{width:11},{width:11},{width:9},{width:7},    // K-O   (11-15)
      {width:7},{width:12},{width:13},{width:13},{width:13},  // P-T   (16-20)
      {width:22},{width:13},{width:10},{width:13},{width:10}, // U-Y   (21-25)
      {width:13},{width:14},{width:11},{width:8},{width:14},  // Z-AD  (26-30)
      {width:13},{width:13},                                   // AE-AF (31-32)
      {width:11},{width:13},{width:11},{width:14},             // AG-AJ (33-36)
      {width:13},                                              // AK    (37) JR College Credit
      {width:13},                                              // AL    (38) Net Salary
    ];

    // ── Row 1 ──
    ws.mergeCells(`A1:${colLetter(TOTAL_COLS)}1`);
    Object.assign(ws.getCell('A1'), {
      value: 'STATEMENT - A',
      font: font(true,13,'FF000000'),
      alignment: aln('center'),
    });
    ws.getRow(1).height = 22;

    // ── Row 2 ──
    ws.mergeCells(`A2:${colLetter(TOTAL_COLS)}2`);
    Object.assign(ws.getCell('A2'), {
      value: `STATEMENT SHOWING THE SALARY FOR THE MONTH OF ${monthName.toUpperCase()} ${year}`,
      font: font(true,11),
      alignment: aln('center'),
    });
    ws.getRow(2).height = 20;

    // ── Row 3 ──
    ws.mergeCells(`A3:${colLetter(TOTAL_COLS)}3`);
    Object.assign(ws.getCell('A3'), {
      value: `Name of the College :- ${college.name}`,
      font: font(false,10),
      alignment: aln('left','middle',false),
    });

    // ── Row 4 ──
    ws.mergeCells(`A4:${colLetter(TOTAL_COLS)}4`);
    Object.assign(ws.getCell('A4'), {
      value: `College Code : ${college.code}`,
      font: font(false,10),
      alignment: aln('left','middle',false),
    });
    ws.getRow(4).height = 16;

    // ── Row 5: Group headers ──
    ws.getRow(5).height = 28;
    const grpHdrs = [
      [1,  1,  'S. N.',                 'FF4472C4','FFFFFFFF'],
      [2,  3,  '',                      'FF4472C4','FFFFFFFF'],
      [4,  4,  'Name of the Employee',  'FF4472C4','FFFFFFFF'],
      [5,  5,  'Designation',           'FF4472C4','FFFFFFFF'],
      [6,  19, 'Pay Details',           'FF4472C4','FFFFFFFF'],
      [20, 20, 'Gross Total',           'FF4472C4','FFFFFFFF'],
      [21, 21, 'G.P.F / DCPS A/c No',  'FFED7D31','FFFFFFFF'],
      [22, 30, 'Government Deductions', 'FFED7D31','FFFFFFFF'],
      // FIX 2: col 31 is now "Non-Govt / Extra" (holds summed extra deductions)
      [31, 31, 'Non Govt / Extra',      'FFFFC000','FF000000'],
      [32, 32, 'Other Deduction',       'FFFFC000','FF000000'],
      [33, 37, 'Extra Deductions',      'FFFF6B6B','FFFFFFFF'],
      [38, 38, 'Net Salary',            'FF70AD47','FFFFFFFF'],
    ];
    grpHdrs.forEach(([s, e, lbl, bg, fc]) => {
      if (s !== e) ws.mergeCells(5, s, 5, e);
      const c = ws.getCell(5, s);
      c.value     = lbl;
      c.fill      = fill(bg);
      c.font      = font(true, 9, fc);
      c.alignment = aln('center');
      c.border    = border();
    });

    // ── Row 6: Column headers ──
    ws.getRow(6).height = 50;
    const colHdrs = [
      [1,  'S. N.',                     'FFD9E1F2'],
      [2,  '',                          'FFFFFFFF'],
      [3,  '',                          'FFFFFFFF'],
      [4,  'Name of the Employee',      'FFD9E1F2'],
      [5,  'Designation',               'FFD9E1F2'],
      [6,  'Pay Scale',                 'FFE2EFDA'],
      [7,  'Date of Appnt.',            'FFE2EFDA'],
      [8,  'Date of Incre.',            'FFE2EFDA'],
      [9,  'Basic Pay',                 'FFE2EFDA'],
      [10, 'G. Pay/\nD. Pay',           'FFE2EFDA'],
      [11, 'DA\nARRS',                  'FFE2EFDA'],
      [12, 'D.A\n58%',                  'FFFFFF00'],
      [13, 'H.R.A.\n30%',               'FFFFFF00'],
      [14, 'HRA\nARREARS',              'FFE2EFDA'],
      [15, 'C.L.A.',                    'FFE2EFDA'],
      [16, 'T.A.',                      'FFE2EFDA'],
      [17, 'Other\nAllowances',         'FFE2EFDA'],
      [18, 'NPS 14%\non BASIC+DA',      'FFFFF2CC'],
      [19, 'NPS 14%\non DA ARREARS',    'FFFFF2CC'],
      [20, 'Gross Total\n(Col 6 to 17)','FFBDD7EE'],
      [21, 'G.P.F / DCPS\nA/c No',     'FFFCE4D6'],
      [22, 'G.P.F Monthly\nSubscription','FFFCE4D6'],
      [23, 'NPS\n14%',                  'FFFFF2CC'],
      [24, 'NPS 14%\nDA ARREARS',       'FFFFF2CC'],
      [25, 'NPS\n10%',                  'FFFFF2CC'],
      [26, 'NPS 10%\nDA ARREARS',       'FFFFF2CC'],
      [27, 'Total GPF/DCPS\nDeduction', 'FFFCE4D6'],
      [28, 'Income\nTax',               'FFFCE4D6'],
      [29, 'Prof.\nTax',                'FFFCE4D6'],
      [30, 'Total Govt.\nDeduction',    'FFFCE4D6'],
      // FIX 2: col 31 header clarified
      [31, 'Non Govt./\nExtra Total',   'FFFFF2CC'],
      [32, 'Other\nDeduction',          'FFFFF2CC'],
      [33, 'LIC',                       'FFFFD7D7'],
      [34, 'SMES\nAdvance',             'FFFFD7D7'],
      [35, 'Recovery',                  'FFFFD7D7'],
      [36, 'Society\nCredit',           'FFFFD7D7'],
      [37, 'JR College\nCredit',        'FFFFD7D7'],
      [38, 'Net Salary',                'FFC6EFCE'],
    ];
    colHdrs.forEach(([col, lbl, bg]) => {
      const c = ws.getCell(6, col);
      c.value     = lbl;
      c.fill      = fill(bg);
      c.font      = font(true, 8);
      c.alignment = aln('center');
      c.border    = border();
    });

    // ── Row 7: Column numbers ──
    ws.getRow(7).height = 14;
    const nums = [
      '1','','','','',          // cols 1-5
      '2','3','4','5','6',      // cols 6-10
      '7','8','9','','10',      // cols 11-15
      '11','12','13','14',      // cols 16-19
      '15',                     // col  20
      '',                       // col  21 (GPF A/c No — no number)
      '16','17','18','19','20', // cols 22-26
      '21','22','23','24',      // cols 27-30
      '25','26',                // cols 31-32
      '27','28','29','30','31', // cols 33-37
      '32',                     // col  38
    ];
    nums.forEach((n2, i) => {
      const c = ws.getCell(7, i+1);
      c.value     = n2;
      c.font      = font(false, 8);
      c.fill      = fill('FFF2F2F2');
      c.alignment = aln('center');
      c.border    = border();
    });

    // ── Data rows ──
    const numFmt    = '#,##0';
    const DATA_START = 8;

    employees.forEach((e, idx) => {
      const row = ws.getRow(DATA_START + idx);
      row.height = 16;
      const bg = idx % 2 === 0 ? 'FFFFFFFF' : 'FFF5F5F5';

      const lic             = val(e,'lic','lic');
      const smesAdvance     = val(e,'smesAdvance','smes_advance');
      const recovery        = val(e,'recovery','recovery');
      const societyCredit   = val(e,'societyCredit','society_credit');
      const jrCollegeCredit = val(e,'jrCollegeCredit','jr_college_credit');

      // FIX 2: col 31 = sum of all extra deductions (distinct from col 32)
      const extraTotal = lic + smesAdvance + recovery + societyCredit + jrCollegeCredit;

      const rowData = [
        idx+1, '', '',                                          // cols 1-3
        e.name,                                                 // col 4
        e.designation,                                          // col 5
        e.pay_scale || e.payScale || '',                        // col 6
        e.date_of_appointment || e.dateOfAppointment || '',     // col 7
        e.date_of_increment   || e.dateOfIncrement   || '',     // col 8
        val(e,'basicPay','basic_pay'),                          // col 9
        val(e,'gradePay','grade_pay'),                          // col 10
        val(e,'daArrears','da_arrears'),                        // col 11
        val(e,'da','da'),                                       // col 12
        val(e,'hra','hra'),                                     // col 13
        val(e,'hraArrears','hra_arrears'),                      // col 14
        val(e,'cla','cla'),                                     // col 15
        val(e,'ta','ta'),                                       // col 16
        val(e,'otherAllowances','other_allowances'),            // col 17
        val(e,'nps14Basic','nps14_basic'),                      // col 18
        val(e,'nps14DaArrears','nps14_da_arrears'),             // col 19
        val(e,'grossTotal','gross_total'),                      // col 20
        // FIX 1: read gpfAccountNo from employee instead of hardcoded ''
        e.gpfAccountNo || e.gpf_account_no || '',               // col 21 GPF A/c No
        val(e,'gpfSubscription','gpf_subscription'),            // col 22
        val(e,'nps14','nps14'),                                 // col 23
        val(e,'nps14DArrears','nps14_d_arrears'),               // col 24
        val(e,'nps10','nps10'),                                 // col 25
        val(e,'nps10DArrears','nps10_d_arrears'),               // col 26
        val(e,'totalGpfDcps','total_gpf_dcps'),                 // col 27
        val(e,'incomeTax','income_tax'),                        // col 28
        val(e,'professionalTax','professional_tax'),            // col 29
        val(e,'totalGovtDeduction','total_govt_deduction'),     // col 30
        // FIX 2: col 31 = sum of all extra deductions (was duplicate of otherDeduction)
        extraTotal,                                             // col 31
        val(e,'otherDeduction','other_deduction'),              // col 32
        lic,                                                    // col 33
        smesAdvance,                                            // col 34
        recovery,                                               // col 35
        societyCredit,                                          // col 36
        jrCollegeCredit,                                        // col 37
        val(e,'netSalary','net_salary'),                        // col 38
      ];

      rowData.forEach((v, i) => {
        const col  = i + 1;
        const cell = ws.getCell(DATA_START + idx, col);
        cell.value  = v;
        cell.border = border();
        cell.font   = font(false, 9);

        if      (col === 20)                     cell.fill = fill('FFE2EFDA');
        else if (col === 38)                     cell.fill = fill('FFC6EFCE');
        else if (col === 12 || col === 13)       cell.fill = fill('FFFFFF99');
        else if (col >= 33 && col <= 37)         cell.fill = fill('FFFFD7D7');
        else                                     cell.fill = fill(bg);

        if (typeof v === 'number' && col >= 9) {
          cell.numFmt    = numFmt;
          cell.alignment = aln('right','middle',false);
          if (col === 20 || col === 38) cell.font = font(true, 9);
        } else if (col <= 5) {
          cell.alignment = aln('left','middle',false);
        } else {
          cell.alignment = aln('center','middle',false);
        }
      });
    });

    // ── Totals row ──
    const totalRow = DATA_START + employees.length;
    ws.getRow(totalRow).height = 18;

    ws.mergeCells(totalRow, 1, totalRow, 8);
    const labelCell = ws.getCell(totalRow, 1);
    labelCell.value     = 'TOTAL';
    labelCell.font      = font(true, 10);
    labelCell.fill      = fill('FFD9E1F2');
    labelCell.alignment = aln('center');
    labelCell.border    = border();

    const totalFields = {
      9:  ['basicPay','basic_pay'],
      10: ['gradePay','grade_pay'],
      11: ['daArrears','da_arrears'],
      12: ['da','da'],
      13: ['hra','hra'],
      14: ['hraArrears','hra_arrears'],
      15: ['cla','cla'],
      16: ['ta','ta'],
      17: ['otherAllowances','other_allowances'],
      18: ['nps14Basic','nps14_basic'],
      19: ['nps14DaArrears','nps14_da_arrears'],
      20: ['grossTotal','gross_total'],
      22: ['gpfSubscription','gpf_subscription'],
      23: ['nps14','nps14'],
      24: ['nps14DArrears','nps14_d_arrears'],
      25: ['nps10','nps10'],
      26: ['nps10DArrears','nps10_d_arrears'],
      27: ['totalGpfDcps','total_gpf_dcps'],
      28: ['incomeTax','income_tax'],
      29: ['professionalTax','professional_tax'],
      30: ['totalGovtDeduction','total_govt_deduction'],
      // FIX 2: col 31 total = sum of extra totals per employee
      // computed manually below since it's a derived sum
      32: ['otherDeduction','other_deduction'],
      33: ['lic','lic'],
      34: ['smesAdvance','smes_advance'],
      35: ['recovery','recovery'],
      36: ['societyCredit','society_credit'],
      37: ['jrCollegeCredit','jr_college_credit'],
      38: ['netSalary','net_salary'],
    };

    for (let col = 1; col <= TOTAL_COLS; col++) {
      const cell = ws.getCell(totalRow, col);
      if (col >= 1 && col <= 8) {
        if (col > 1) { cell.border = border(); cell.fill = fill('FFD9E1F2'); }
        continue;
      }
      cell.border = border();

      // FIX 2: col 31 total computed as sum of all extra fields
      if (col === 31) {
        const total = employees.reduce((s, e) => {
          return s +
            val(e,'lic','lic') +
            val(e,'smesAdvance','smes_advance') +
            val(e,'recovery','recovery') +
            val(e,'societyCredit','society_credit') +
            val(e,'jrCollegeCredit','jr_college_credit');
        }, 0);
        cell.value     = total;
        cell.numFmt    = numFmt;
        cell.font      = font(true, 9);
        cell.alignment = aln('right','middle',false);
        cell.fill      = fill('FFD9E1F2');
      } else if (totalFields[col]) {
        const [camel, snake] = totalFields[col];
        const total = employees.reduce((s, e) => s + val(e, camel, snake), 0);
        cell.value     = total;
        cell.numFmt    = numFmt;
        cell.font      = font(true, 9);
        cell.alignment = aln('right','middle',false);
        if      (col === 20)                   cell.fill = fill('FFC6E0B4');
        else if (col === 38)                   cell.fill = fill('FFA9D18E');
        else if (col >= 33 && col <= 37)       cell.fill = fill('FFFF9999');
        else                                   cell.fill = fill('FFD9E1F2');
      } else {
        cell.fill = fill('FFD9E1F2');
      }
    }

    // ── Freeze panes ──
    ws.views = [{ state:'frozen', xSplit:3, ySplit:7, activeCell:'D8' }];

    // ── Auto-filter ──
    ws.autoFilter = { from:{ row:6, column:1 }, to:{ row:6, column:TOTAL_COLS } };

    res.setHeader('Content-Type','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition',`attachment; filename="Salary_Sheet_${monthName}_${year}.xlsx"`);
    await wb.xlsx.write(res);
    res.end();

  } catch (err) {
    console.error('Excel generation error:', err);
    if (!res.headersSent) {
      res.status(500).json({ error: 'Failed to generate salary sheet', detail: err.message });
    }
  }
});

module.exports = router;