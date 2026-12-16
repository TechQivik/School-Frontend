import { api, downloadFile, viewFile } from '../../api/client'
import { CLASS_OPTIONS, capWords, classLabel, isSenior } from '../../utils/format'
import LeaveApplicantPicker from './LeaveApplicantPicker'
import ClassStudentPicker from './ClassStudentPicker'

// One config entry = one working screen (list + search + add + EDIT + DELETE) against /school/<path>.
//   field = [key, label, type, opts, required]
//   type: text | number | date | select | checkbox | ref | lines
//     ref   = dropdown of another record; opts = a key of REF_SOURCES below (classes | students | academic-years | subjects | teachers)
//     lines = repeating rows (e.g. fee components); opts = the sub-fields
//   5th value '*' marks a required field.
//   actions      = extra row buttons (approve leave, record payment ...). fields => opens a small form first.
//   headerAction = extra button next to "Add" (e.g. Run payroll)
const sel = (...o) => o

// Where each 'ref' dropdown gets its options, and how an option is labelled.
export const REF_SOURCES = {
  classes: { path: '/school/classes?limit=100', label: classLabel, empty: 'No classes yet. Add one in "Classes & boards" first.' },
  // dropdowns offer ACTIVE students only (TC issued and alumni are left out); 'students-all' is used to show names on older records
  students: { path: '/school/students?limit=100&status=ACTIVE', label: s => `${capWords(s.name)}${s.admissionNo ? ' (' + s.admissionNo + ')' : ''}`, empty: 'No students yet. Add one in "Students" first.' },
  'students-all': { path: '/school/students?limit=100', label: s => `${capWords(s.name)}${s.admissionNo ? ' (' + s.admissionNo + ')' : ''}`, empty: '' },
  'academic-years': { path: '/school/academic-years?limit=100', label: y => `${y.name}${y.isCurrent ? ' (current)' : ''}`, empty: 'No academic years yet. Open "Academic years" in the menu and add one first (e.g. 2026-27).' },
  subjects: { path: '/school/subjects?limit=100', label: s => capWords(s.name), empty: 'No subjects yet. Add one in "Subjects" first.' },
  teachers: { path: '/school/teachers?limit=100', label: t => `${capWords(t.name)}${t.staffId ? ' (' + t.staffId + ')' : ''}`, empty: 'No teachers yet. Add one in "Teachers" first.' },
  groups: { path: '/school/groups', label: g => g.name, value: g => g.name, empty: 'No groups yet. Add them under "Group master" first.' },   // stored by name
  'transport-routes': { path: '/school/transport-routes?limit=100', label: r => capWords(r.name), empty: 'No transport routes yet. Add one in "Transport" first.' },
}

const CERT_TYPES = [['BONAFIDE', 'Bonafide certificate'], ['TC', 'Transfer certificate (TC)'], ['CONDUCT', 'Conduct certificate'], ['ACHIEVEMENT', 'Achievement certificate']]
const EXTRA_CATEGORIES = [['SPORTS', 'Sports'], ['ARTS', 'Arts & crafts'], ['MUSIC', 'Music'], ['DANCE', 'Dance'], ['CLUBS', 'Clubs'], ['NCC_NSS', 'NCC / NSS'], ['COMPETITION', 'Competition'], ['OTHER', 'Other']]
const EXTRA_LEVELS = [['SCHOOL', 'School'], ['ZONE', 'Zone'], ['DISTRICT', 'District'], ['STATE', 'State'], ['NATIONAL', 'National'], ['INTERNATIONAL', 'International']]
const AUDIENCES = [['ALL', 'Everyone'], ['PARENTS', 'Parents'], ['TEACHERS', 'Teachers'], ['STUDENTS', 'Students'], ['CLASS', 'A class']]
const MEET_AUDIENCES = [['ALL', 'All'], ['PARENTS', 'Parents'], ['TEACHERS', 'Teachers'], ['STUDENTS', 'Students']]

export const SCHOOL_MODULES = [
  { key: 'students', module: 'STUDENTS', title: 'Students', path: 'students', cols: ['admissionNo', 'name', 'classId', 'gender', 'status'], lookups: ['classes'], fields: [['admissionNo', 'Admission No', 'text', null, '*'], ['name', 'Name', 'text', null, '*'], ['classId', 'Class', 'ref', 'classes', '*'], ['rollNo', 'Roll No', 'text'], ['dob', 'DOB', 'date'], ['gender', 'Gender', 'select', [['MALE', 'Male'], ['FEMALE', 'Female'], ['OTHER', 'Other']]], ['status', 'Status', 'select', [['ACTIVE', 'Active'], ['TC_ISSUED', 'TC issued'], ['ALUMNI', 'Alumni']]], ['transportRouteId', 'Transport route (if the student uses the school bus)', 'ref', 'transport-routes'], ['address', 'Address', 'text']] },
  { key: 'teachers', module: 'TEACHERS', title: 'Teachers', path: 'teachers', cols: ['staffId', 'name', 'phone', 'basicSalary'], fields: [['staffId', 'Staff ID', 'text', null, '*'], ['name', 'Name', 'text', null, '*'], ['phone', 'Phone', 'text'], ['email', 'Email', 'text'], ['qualification', 'Qualification', 'text'], ['basicSalary', 'Basic salary', 'number']] },
  { key: 'parents', module: 'PARENTS', title: 'Parents', path: 'parents', cols: ['name', 'phone', 'email', 'occupation'], fields: [['name', 'Name', 'text', null, '*'], ['phone', 'Phone', 'text', null, '*'], ['email', 'Email', 'text'], ['occupation', 'Occupation', 'text']] },
  { key: 'admissions', module: 'ADMISSIONS', title: 'Admissions', path: 'admissions', cols: ['applicantName', 'appliedClass', 'appliedGroup', 'phone', 'status'], heads: { appliedClass: 'Class', appliedGroup: 'Group' },
    render: { appliedClass: i => (CLASS_OPTIONS.find(([v]) => v === i.appliedClass) || [, i.appliedClass])[1] || '—', appliedGroup: i => i.appliedGroup || '—' },
    fields: [['applicantName', 'Applicant', 'text', null, '*'], ['appliedClass', 'Applied class', 'select', CLASS_OPTIONS], ['appliedGroup', 'Group', 'ref', 'groups', null, v => isSenior(v.appliedClass)], ['guardianName', 'Guardian', 'text'], ['phone', 'Phone', 'text'], ['status', 'Status', 'select', sel('APPLIED', 'SHORTLISTED', 'APPROVED', 'REJECTED')]],
    actions: [{ label: 'Enroll', show: i => i.status === 'APPROVED', fields: [['admissionNo', 'Admission No', 'text', null, '*'], ['classId', 'Class', 'ref', 'classes', '*']], submit: (i, v) => api(`/school/admissions/${i._id}/enroll`, { method: 'POST', body: v }), done: 'Student enrolled.' }] },
  { key: 'academic-years', module: 'ACADEMIC_YEAR', title: 'Academic years', path: 'academic-years', cols: ['name', 'startDate', 'endDate', 'isCurrent'], fields: [['name', 'Name (2026-27)', 'text', null, '*'], ['startDate', 'Start', 'date', null, '*'], ['endDate', 'End', 'date', null, '*'], ['isCurrent', 'Current year', 'checkbox']] },
  { key: 'classes', module: 'STUDENTS', title: 'Classes & boards', path: 'classes', cols: ['name', 'section', 'group', 'board', 'academicYearId', 'capacity'], heads: { name: 'Class', group: 'Group' },
    render: { name: i => (CLASS_OPTIONS.find(([v]) => v === i.name) || [, capWords(i.name)])[1], group: i => i.group || '—' },
    fields: [['name', 'Class', 'select', CLASS_OPTIONS, '*'], ['group', 'Group (11th and 12th only)', 'ref', 'groups', null, v => isSenior(v.name)], ['section', 'Section', 'text'], ['board', 'Board', 'select', sel('MATRIC', 'CBSE', 'ICSE', 'ISC', 'STATE', 'IGCSE'), '*'], ['academicYearId', 'Academic year', 'ref', 'academic-years', '*'], ['classTeacherId', 'Class teacher', 'ref', 'teachers'], ['capacity', 'Capacity', 'number']] },
  { key: 'groups', module: 'STUDENTS', title: 'Group master', path: 'groups', cols: ['name'], heads: { name: 'Group' }, fields: [['name', 'Group name', 'text', null, '*']] },
  { key: 'subjects', module: 'STUDENTS', title: 'Subjects', path: 'subjects', cols: ['name', 'code', 'classId', 'teacherId', 'maxMarks'], fields: [['name', 'Subject', 'text', null, '*'], ['code', 'Code', 'text'], ['classId', 'Class', 'ref', 'classes'], ['teacherId', 'Teacher', 'ref', 'teachers'], ['maxMarks', 'Max marks', 'number']] },
  { key: 'homework', module: 'HOMEWORK', title: 'Homework', path: 'homework', cols: ['title', 'classId', 'dueDate'], fields: [['classId', 'Class', 'ref', 'classes', '*'], ['subjectId', 'Subject', 'ref', 'subjects'], ['title', 'Title', 'text', null, '*'], ['description', 'Description', 'text'], ['dueDate', 'Due date', 'date']] },
  { key: 'daily-activities', module: 'DAILY_ACTIVITIES', title: 'Daily activities', path: 'daily-activities', cols: ['title', 'classId', 'date', 'notes'], fields: [['classId', 'Class', 'ref', 'classes', '*'], ['title', 'Title', 'text', null, '*'], ['date', 'Date', 'date'], ['notes', 'Notes', 'text']] },
  { key: 'leaves', branchFromStudent: true, module: 'LEAVE', title: 'Leave', path: 'leaves', cols: ['applicantType', 'applicantId', 'academicYearId', 'classId', 'fromDate', 'toDate', 'reason', 'status'],
    heads: { applicantType: 'Type', applicantId: 'Name', academicYearId: 'Academic year', classId: 'Class' },
    lookups: ['academic-years', 'classes', 'teachers'],
    render: {
      applicantType: i => i.applicantType === 'STAFF' ? 'Staff' : 'Student',
      applicantId: (i, lk) => capWords(i.applicantName || (lk.teachers || []).find(t => t._id === i.applicantId)?.name) || '—',
      academicYearId: (i, lk) => (lk['academic-years'] || []).find(y => y._id === i.academicYearId)?.name || '—',
      classId: (i, lk) => i.applicantType === 'STAFF' ? '—' : classLabel((lk.classes || []).find(c => c._id === i.classId)),
    },
    validate: v => v.fromDate && v.toDate && v.toDate < v.fromDate ? 'The "To" date cannot be before the "From" date.' : '',
    fields: [['applicantType', 'Leave for', 'hidden'], ['academicYearId', 'Academic year', 'hidden'], ['classId', 'Class', 'hidden'], ['applicantId', 'Student / Staff', 'custom', LeaveApplicantPicker, '*'],
      ['fromDate', 'From', 'date', null, '*'], ['toDate', 'To', 'date', null, '*'], ['reason', 'Reason', 'text']],
    actions: ['APPROVED', 'REJECTED'].map(s => ({ label: s === 'APPROVED' ? 'Approve' : 'Reject', show: i => i.status === 'PENDING', roles: ['SCHOOL_ADMIN', 'TEACHER'], submit: i => api(`/school/leaves/${i._id}/decision`, { method: 'PATCH', body: { status: s } }), done: `Leave ${s.toLowerCase()}.` })) },
  { key: 'exams', module: 'EXAMS', title: 'Examinations', path: 'exams', cols: ['name', 'classId', 'term', 'startDate', 'published'], lookups: ['classes'],
    validate: v => (v.schedule || []).some(r => r.maxMarks !== undefined && r.passMarks !== undefined && Number(r.passMarks) > Number(r.maxMarks)) ? 'Min marks cannot be more than the max marks.' : (v.startDate && v.endDate && v.endDate < v.startDate ? 'The end date cannot be before the start date.' : ''),
    fields: [['name', 'Exam name', 'text', null, '*'], ['classId', 'Class', 'ref', 'classes', '*'], ['term', 'Term', 'text'], ['startDate', 'Start', 'date'], ['endDate', 'End', 'date'],
      ['schedule', 'Subjects & marks (needed for marks entry)', 'lines', [['subjectId', 'Subject', 'ref', 'subjects'], ['date', 'Exam date', 'date'], ['maxMarks', 'Max marks', 'number'], ['passMarks', 'Min marks', 'number']]]],
    actions: [{ label: 'Publish results', show: i => !i.published, roles: ['SCHOOL_ADMIN'], confirm: 'Publish results? Marks will be locked.', submit: i => api(`/school/exams/${i._id}/publish`, { method: 'POST' }), done: 'Results published.' }] },
  { key: 'fee-structures', module: 'FEES', title: 'Fee structures', path: 'fee-structures', cols: ['name', 'classId', 'academicYearId', 'components'], fields: [['name', 'Name', 'text', null, '*'], ['academicYearId', 'Academic year', 'ref', 'academic-years', '*'], ['classId', 'Class (blank = all classes)', 'ref', 'classes'], ['components', 'Fee components', 'lines', [['title', 'Title', 'text'], ['amount', 'Amount', 'number'], ['dueDate', 'Due date', 'date']]]],
    actions: [{ label: 'Generate invoices', roles: ['SCHOOL_ADMIN'], confirm: 'Create invoices for every active student in scope? (Safe to repeat — no duplicates.)', submit: i => api(`/school/fee-structures/${i._id}/generate`, { method: 'POST' }), done: r => r.message }] },
  { key: 'fee-invoices', branchFromStudent: true, module: 'FEES', title: 'Fee invoices', path: 'fee-invoices', cols: ['classId', 'studentId', 'title', 'category', 'amount', 'paid', 'balance', 'status'], heads: { classId: 'Class', studentId: 'Student', category: 'Type', amount: 'Fee total', paid: 'Collected', balance: 'Balance' },
    lookups: ['classes', 'academic-years', 'students-all'],
    filters: [['classId', 'All classes', 'ref', 'classes'], ['category', 'All types', 'select', [['FEES', 'Fees'], ['TRANSPORT', 'Transport']]]],
    render: {
      classId: (i, lk) => classLabel((lk.classes || []).find(c => c._id === (i.classId || (lk['students-all'] || []).find(s => s._id === i.studentId)?.classId))),
      studentId: (i, lk) => { const s = (lk['students-all'] || []).find(x => x._id === i.studentId); return s ? `${capWords(s.name)} (${s.admissionNo})` : '…' },
      category: i => i.category === 'TRANSPORT' ? 'Transport' : 'Fees',
      amount: i => `₹${Math.max(0, i.amount - (i.discount || 0)).toLocaleString('en-IN')}`,
      paid: i => `₹${Number(i.paid || 0).toLocaleString('en-IN')}`,
      balance: i => `₹${Math.max(0, i.amount - (i.discount || 0) - (i.paid || 0)).toLocaleString('en-IN')}`,
      status: i => i.status === 'PAID' ? 'Fully paid' : i.status === 'PARTIAL' ? 'Partial' : 'Unpaid',
    },
    fields: [['classId', 'Class', 'hidden'], ['studentId', 'Student', 'custom', ClassStudentPicker, '*'], ['title', 'Title', 'text', null, '*'], ['amount', 'Amount', 'number', null, '*'], ['discount', 'Discount', 'number'], ['dueDate', 'Due', 'date']],
    actions: [{ label: 'Download', perm: 'view', roles: ['SCHOOL_ADMIN', 'TEACHER'], submit: i => downloadFile(`/school/fee-invoices/${i._id}/pdf`, 'invoice.pdf'), done: 'Invoice downloaded.' },
      { label: 'Record payment', show: i => i.status !== 'PAID', roles: ['SCHOOL_ADMIN'], fields: [['amount', 'Amount (₹)', 'number', null, '*'], ['mode', 'Mode', 'select', sel('CASH', 'UPI', 'CARD', 'ONLINE')], ['ref', 'Reference no', 'text']], submit: (i, v) => api(`/school/fee-invoices/${i._id}/pay`, { method: 'POST', body: v }), done: r => `Payment recorded. Receipt ${r.data.receiptNo}` }] },
  { key: 'timetable', module: 'TIMETABLE', title: 'Timetable', path: 'timetable', validate: v => v.startTime && v.endTime && v.endTime <= v.startTime ? 'End time must be after the start time.' : '', cols: ['classId', 'day', 'period', 'startTime', 'endTime', 'subjectId'], fields: [['classId', 'Class', 'ref', 'classes', '*'], ['day', 'Day (1 = Monday … 7)', 'number', null, '*'], ['period', 'Period', 'number', null, '*'], ['startTime', 'Start time', 'time'], ['endTime', 'End time', 'time'], ['subjectId', 'Subject', 'ref', 'subjects'], ['teacherId', 'Teacher', 'ref', 'teachers']] },
  { key: 'transport', module: 'TRANSPORT', title: 'Transport', path: 'transport-routes', cols: ['name', 'vehicleNo', 'driverName', 'billingType', 'fee', 'billedTotal', 'collectedTotal', 'balanceTotal', 'invoiceTally'], heads: { billingType: 'Billing cycle', fee: 'Fee per billing cycle', billedTotal: 'Total billed', collectedTotal: 'Collected', balanceTotal: 'Outstanding', invoiceTally: 'Invoice status tally' },
    toForm: route => ({ ...route, billingType: route.billingType || 'MONTHLY' }),
    render: {
      billingType: route => route.billingType === 'TERM' ? 'Term' : 'Monthly',
      fee: route => `₹${Number((route.billingType === 'TERM' ? route.termFee : route.monthlyFee) || 0).toLocaleString('en-IN')} / ${route.billingType === 'TERM' ? 'term' : 'month'}`,
      billedTotal: route => `₹${Number(route.feeSummary?.billed || 0).toLocaleString('en-IN')}`,
      collectedTotal: route => `₹${Number(route.feeSummary?.collected || 0).toLocaleString('en-IN')}`,
      balanceTotal: route => `₹${Number(route.feeSummary?.balance || 0).toLocaleString('en-IN')}`,
      invoiceTally: route => `${route.feeSummary?.fullyPaid || 0} paid · ${route.feeSummary?.partial || 0} partial · ${route.feeSummary?.unpaid || 0} unpaid`,
    },
    fields: [['name', 'Route', 'text', null, '*'], ['vehicleNo', 'Vehicle no', 'text'], ['driverName', 'Driver name', 'text'], ['driverPhone', 'Driver phone', 'text'],
      ['billingType', 'Billing cycle', 'select', [['MONTHLY', 'Monthly'], ['TERM', 'Term']], '*'],
      ['monthlyFee', 'Monthly fee', 'number', null, '*', values => (values.billingType || 'MONTHLY') === 'MONTHLY'],
      ['termFee', 'Fee per term', 'number', null, '*', values => values.billingType === 'TERM']],
    actions: [{ label: 'Generate invoices', roles: ['SCHOOL_ADMIN'], defaultValues: route => ({ billingType: route.billingType || 'MONTHLY' }), fields: [
      ['month', 'Month to bill', 'month', null, '*', values => values.billingType === 'MONTHLY'],
      ['term', 'Term', 'select', [['TERM_1', 'Term 1'], ['TERM_2', 'Term 2'], ['TERM_3', 'Term 3']], '*', values => values.billingType === 'TERM'],
    ], submit: (i, v) => api(`/school/transport-routes/${i._id}/invoices`, { method: 'POST', body: { ...v, billingType: i.billingType || 'MONTHLY' } }), done: r => r.message }] },
  { key: 'payroll', module: 'PAYROLL', title: 'Payroll', path: 'payroll', cols: ['staffId', 'teacherName', 'month', 'basic', 'lopDays', 'allowances', 'deductions', 'net', 'status'], heads: { staffId: 'Staff ID', teacherName: 'Staff name', lopDays: 'LOP days' },
    lookups: ['teachers'],
    render: {
      staffId: (i, lk) => i.staffId || (lk.teachers || []).find(t => t._id === i.teacherId)?.staffId || '—',
      teacherName: (i, lk) => capWords(i.teacherName || (lk.teachers || []).find(t => t._id === i.teacherId)?.name) || '—',
      lopDays: i => i.lopDays ?? 0,
    },
    fields: [['allowances', 'Allowances (₹)', 'number'], ['deductions', 'Deductions (₹)', 'number'], ['lopDays', 'LOP days (loss of pay)', 'number'], ['status', 'Status', 'select', sel('DRAFT', 'PAID')]], noCreate: true,
    headerActions: [{ label: 'Run payroll', roles: ['SCHOOL_ADMIN'], fields: [['date', 'Date', 'date', null, '*']], submit: v => api('/school/payroll/run', { method: 'POST', body: { month: v.date.slice(0, 7) } }), done: r => r.message }] },
  { key: 'inventory', module: 'INVENTORY', title: 'Inventory', path: 'inventory', cols: ['name', 'category', 'quantity', 'minStock'], fields: [['name', 'Item', 'text', null, '*'], ['category', 'Category', 'text'], ['quantity', 'Quantity', 'number'], ['minStock', 'Min stock', 'number'], ['unit', 'Unit', 'text']] },
  { key: 'events', module: 'EVENTS', title: 'Events & gallery', path: 'events', cols: ['name', 'date'], fields: [['name', 'Event', 'text', null, '*'], ['date', 'Date', 'date'], ['description', 'Description', 'text']] },
  { key: 'certificates', branchFromStudent: true, module: 'CERTIFICATES', title: 'Certificates', path: 'certificates', cols: ['serialNo', 'classId', 'studentId', 'type', 'issuedOn', 'remark'], heads: { classId: 'Class', studentId: 'Student', type: 'Certificate', remark: 'Purpose / remarks' },
    lookups: ['classes', 'academic-years', 'students-all'],
    filters: [['type', 'All types', 'select', CERT_TYPES]],
    render: {
      classId: (i, lk) => classLabel((lk.classes || []).find(c => c._id === (lk['students-all'] || []).find(s => s._id === i.studentId)?.classId)),
      studentId: (i, lk) => { const s = (lk['students-all'] || []).find(x => x._id === i.studentId); return s ? `${capWords(s.name)} (${s.admissionNo})` : '…' },
      type: i => (CERT_TYPES.find(([v]) => v === i.type) || [, i.type])[1],
    },
    fields: [['classId', 'Class', 'hidden'], ['studentId', 'Student', 'custom', ClassStudentPicker, '*'], ['type', 'Certificate type', 'select', CERT_TYPES, '*'], ['remark', 'Purpose / remarks (printed on the certificate)', 'text'], ['issuedOn', 'Issue date', 'date'], ['serialNo', 'Serial no (leave blank to generate)', 'text']],
    actions: [
      { label: 'View', perm: 'view', roles: ['SCHOOL_ADMIN', 'TEACHER'], submit: i => viewFile(`/school/certificates/${i._id}/pdf?inline=1`), done: 'Certificate opened in a new tab.' },
      { label: 'Download', perm: 'view', roles: ['SCHOOL_ADMIN', 'TEACHER'], submit: i => downloadFile(`/school/certificates/${i._id}/pdf`, 'certificate.pdf'), done: 'Certificate downloaded.' }],
    headerActions: [
      { label: 'Bulk generate', perm: 'create', roles: ['SCHOOL_ADMIN'], fields: [['classId', 'Class', 'ref', 'classes', '*'], ['type', 'Certificate type', 'select', CERT_TYPES, '*'], ['remark', 'Purpose / remarks', 'text'], ['issuedOn', 'Issue date', 'date']], submit: v => api('/school/certificates/bulk', { method: 'POST', body: v }), done: r => r.message },
      { label: 'Bulk view', perm: 'view', roles: ['SCHOOL_ADMIN', 'TEACHER'], fields: [['classId', 'Class', 'ref', 'classes', '*'], ['type', 'Certificate type', 'select', CERT_TYPES, '*']], submit: v => viewFile(`/school/certificates/bulk-pdf?classId=${v.classId}&type=${v.type}&inline=1`), done: 'Opened in a new tab.' },
      { label: 'Bulk download', perm: 'view', roles: ['SCHOOL_ADMIN', 'TEACHER'], fields: [['classId', 'Class', 'ref', 'classes', '*'], ['type', 'Certificate type', 'select', CERT_TYPES, '*']], submit: v => downloadFile(`/school/certificates/bulk-pdf?classId=${v.classId}&type=${v.type}`, 'certificates.pdf'), done: 'Certificates downloaded.' }] },
  { key: 'extra-curricular', branchFromStudent: true, module: 'EXTRA_CURRICULAR', title: 'Extra curricular', path: 'extra-curricular', cols: ['classId', 'studentId', 'activity', 'category', 'level', 'position', 'date'], heads: { classId: 'Class', studentId: 'Student', position: 'Position / award' },
    lookups: ['classes', 'academic-years', 'students-all'],
    filters: [['classId', 'All classes', 'ref', 'classes'], ['studentId', 'All students', 'ref', 'students-all'], ['category', 'All categories', 'select', EXTRA_CATEGORIES]],
    render: {
      classId: (i, lk) => classLabel((lk.classes || []).find(c => c._id === i.classId)),
      studentId: (i, lk) => { const s = (lk['students-all'] || []).find(x => x._id === i.studentId); return s ? `${capWords(s.name)} (${s.admissionNo})` : '…' },
      category: i => (EXTRA_CATEGORIES.find(([v]) => v === i.category) || [, i.category])[1],
      level: i => (EXTRA_LEVELS.find(([v]) => v === i.level) || [, i.level])[1],
    },
    fields: [['classId', 'Class', 'hidden'], ['studentId', 'Student', 'custom', ClassStudentPicker, '*'], ['activity', 'Activity / event', 'text', null, '*'], ['category', 'Category', 'select', EXTRA_CATEGORIES], ['level', 'Level', 'select', EXTRA_LEVELS], ['position', 'Position / award', 'text'], ['achievement', 'Achievement details', 'text'], ['date', 'Date', 'date'], ['remarks', 'Remarks', 'text']] },
  { key: 'portfolio', module: 'PORTFOLIO', title: 'Student portfolio', path: 'portfolio', cols: ['studentId', 'category', 'title', 'date'], fields: [['studentId', 'Student', 'ref', 'students', '*'], ['category', 'Category', 'text'], ['title', 'Title', 'text', null, '*'], ['description', 'Description', 'text']] },
  { key: 'notifications', module: 'NOTIFICATIONS', title: 'Notifications', path: 'notifications', cols: ['title', 'audience', 'fromDate', 'toDate', 'state'], heads: { audience: 'Send to', fromDate: 'From date', toDate: 'To date', state: 'Status' },
    render: {
      audience: i => (AUDIENCES.find(([v]) => v === i.audience) || [, i.audience])[1],
      fromDate: i => i.fromDate ? String(i.fromDate).slice(0, 10) : 'Immediately', toDate: i => i.toDate ? String(i.toDate).slice(0, 10) : 'No end date',
      state: i => { const t = new Date().toISOString().slice(0, 10); return i.fromDate && String(i.fromDate).slice(0, 10) > t ? 'Scheduled' : i.toDate && String(i.toDate).slice(0, 10) < t ? 'Expired' : 'Active' },
    },
    validate: v => v.fromDate && v.toDate && v.toDate < v.fromDate ? 'The "To" date cannot be before the "From" date.' : '',
    lookups: ['classes'],
    fields: [['title', 'Title', 'text', null, '*'], ['body', 'Message', 'text'], ['audience', 'Send to', 'select', AUDIENCES], ['classId', 'Class', 'ref', 'classes', null, v => v.audience === 'CLASS'], ['fromDate', 'From date (when to start showing / pushing)', 'date'], ['toDate', 'To date (when to stop)', 'date']] },
  { key: 'meetings', module: 'MEETINGS', title: 'Online meetings', path: 'meetings', cols: ['title', 'scheduledAt', 'audience', 'link'], heads: { scheduledAt: 'Date & time', audience: 'Notify' },
    render: { scheduledAt: i => i.scheduledAt ? new Date(i.scheduledAt).toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit', hour12: true }) : '—', audience: i => (MEET_AUDIENCES.find(([v]) => v === i.audience) || [, 'All'])[1] },
    // the form has a date and a time; they are joined into one date-time for the server (and split again when editing)
    toForm: i => { const d = i.scheduledAt ? new Date(i.scheduledAt) : null, p = n => String(n).padStart(2, '0'); return d ? { ...i, meetingDate: `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`, meetingTime: `${p(d.getHours())}:${p(d.getMinutes())}` } : i },
    toBody: b => { const { meetingDate, meetingTime, ...rest } = b; return { ...rest, scheduledAt: new Date(`${meetingDate}T${meetingTime}`).toISOString() } },
    fields: [['title', 'Title', 'text', null, '*'], ['meetingDate', 'Date', 'date', null, '*'], ['meetingTime', 'Time', 'time', null, '*'], ['audience', 'Send notification to', 'select', MEET_AUDIENCES, '*'], ['link', 'Meeting link', 'text']] },
]
