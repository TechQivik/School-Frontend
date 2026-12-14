import { api, downloadFile } from '../../api/client'
import { capWords, classLabel } from '../../utils/format'
import LeaveApplicantPicker from './LeaveApplicantPicker'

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
  students: { path: '/school/students?limit=100', label: s => `${capWords(s.name)}${s.admissionNo ? ' (' + s.admissionNo + ')' : ''}`, empty: 'No students yet. Add one in "Students" first.' },
  'academic-years': { path: '/school/academic-years?limit=100', label: y => `${y.name}${y.isCurrent ? ' (current)' : ''}`, empty: 'No academic years yet. Open "Academic years" in the menu and add one first (e.g. 2026-27).' },
  subjects: { path: '/school/subjects?limit=100', label: s => capWords(s.name), empty: 'No subjects yet. Add one in "Subjects" first.' },
  teachers: { path: '/school/teachers?limit=100', label: t => `${capWords(t.name)}${t.staffId ? ' (' + t.staffId + ')' : ''}`, empty: 'No teachers yet. Add one in "Teachers" first.' },
}

export const SCHOOL_MODULES = [
  { key: 'students', module: 'STUDENTS', title: 'Students', path: 'students', cols: ['admissionNo', 'name', 'classId', 'gender', 'status'], fields: [['admissionNo', 'Admission No', 'text', null, '*'], ['name', 'Name', 'text', null, '*'], ['classId', 'Class', 'ref', 'classes', '*'], ['rollNo', 'Roll No', 'text'], ['dob', 'DOB', 'date'], ['gender', 'Gender', 'select', sel('MALE', 'FEMALE', 'OTHER')], ['status', 'Status', 'select', sel('ACTIVE', 'TC_ISSUED', 'ALUMNI')], ['address', 'Address', 'text']] },
  { key: 'teachers', module: 'TEACHERS', title: 'Teachers', path: 'teachers', cols: ['staffId', 'name', 'phone', 'basicSalary'], fields: [['staffId', 'Staff ID', 'text', null, '*'], ['name', 'Name', 'text', null, '*'], ['phone', 'Phone', 'text'], ['email', 'Email', 'text'], ['qualification', 'Qualification', 'text'], ['basicSalary', 'Basic salary', 'number']] },
  { key: 'parents', module: 'PARENTS', title: 'Parents', path: 'parents', cols: ['name', 'phone', 'email', 'occupation'], fields: [['name', 'Name', 'text', null, '*'], ['phone', 'Phone', 'text', null, '*'], ['email', 'Email', 'text'], ['occupation', 'Occupation', 'text']] },
  { key: 'admissions', module: 'ADMISSIONS', title: 'Admissions', path: 'admissions', cols: ['applicantName', 'appliedClass', 'phone', 'status'], fields: [['applicantName', 'Applicant', 'text', null, '*'], ['appliedClass', 'Applied class', 'text'], ['guardianName', 'Guardian', 'text'], ['phone', 'Phone', 'text'], ['status', 'Status', 'select', sel('APPLIED', 'SHORTLISTED', 'APPROVED', 'REJECTED')]],
    actions: [{ label: 'Enroll', show: i => i.status === 'APPROVED', fields: [['admissionNo', 'Admission No', 'text', null, '*'], ['classId', 'Class', 'ref', 'classes', '*']], submit: (i, v) => api(`/school/admissions/${i._id}/enroll`, { method: 'POST', body: v }), done: 'Student enrolled.' }] },
  { key: 'academic-years', module: 'ACADEMIC_YEAR', title: 'Academic years', path: 'academic-years', cols: ['name', 'startDate', 'endDate', 'isCurrent'], fields: [['name', 'Name (2026-27)', 'text', null, '*'], ['startDate', 'Start', 'date', null, '*'], ['endDate', 'End', 'date', null, '*'], ['isCurrent', 'Current year', 'checkbox']] },
  { key: 'classes', module: 'CLASSES', title: 'Classes & boards', path: 'classes', cols: ['name', 'section', 'board', 'academicYearId', 'capacity'], fields: [['name', 'Class', 'text', null, '*'], ['section', 'Section', 'text'], ['board', 'Board', 'select', sel('MATRIC', 'CBSE', 'ICSE', 'ISC', 'STATE', 'IGCSE'), '*'], ['academicYearId', 'Academic year', 'ref', 'academic-years', '*'], ['classTeacherId', 'Class teacher', 'ref', 'teachers'], ['capacity', 'Capacity', 'number']] },
  { key: 'subjects', module: 'STUDENTS', title: 'Subjects', path: 'subjects', cols: ['name', 'code', 'classId', 'teacherId', 'maxMarks'], fields: [['name', 'Subject', 'text', null, '*'], ['code', 'Code', 'text'], ['classId', 'Class', 'ref', 'classes'], ['teacherId', 'Teacher', 'ref', 'teachers'], ['maxMarks', 'Max marks', 'number']] },
  { key: 'homework', module: 'HOMEWORK', title: 'Homework', path: 'homework', cols: ['title', 'classId', 'dueDate'], fields: [['classId', 'Class', 'ref', 'classes', '*'], ['subjectId', 'Subject', 'ref', 'subjects'], ['title', 'Title', 'text', null, '*'], ['description', 'Description', 'text'], ['dueDate', 'Due date', 'date']] },
  { key: 'daily-activities', module: 'DAILY_ACTIVITIES', title: 'Daily activities', path: 'daily-activities', cols: ['title', 'classId', 'date', 'notes'], fields: [['classId', 'Class', 'ref', 'classes', '*'], ['title', 'Title', 'text', null, '*'], ['date', 'Date', 'date'], ['notes', 'Notes', 'text']] },
  { key: 'leaves', module: 'LEAVE', title: 'Leave', path: 'leaves', cols: ['applicantType', 'applicantId', 'academicYearId', 'classId', 'fromDate', 'toDate', 'reason', 'status'],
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
  { key: 'exams', module: 'EXAMS', title: 'Examinations', path: 'exams', cols: ['name', 'classId', 'term', 'startDate', 'published'], fields: [['name', 'Exam name', 'text', null, '*'], ['classId', 'Class', 'ref', 'classes', '*'], ['term', 'Term', 'text'], ['startDate', 'Start', 'date'], ['endDate', 'End', 'date'],
      ['schedule', 'Subjects & marks (needed for marks entry)', 'lines', [['subjectId', 'Subject', 'ref', 'subjects'], ['date', 'Date', 'date'], ['maxMarks', 'Max', 'number'], ['passMarks', 'Pass', 'number']]]],
    actions: [{ label: 'Publish results', show: i => !i.published, roles: ['SCHOOL_ADMIN'], confirm: 'Publish results to parents? Marks will be locked. (Check the Results page first if some marks are still missing.)', submit: i => api(`/school/exams/${i._id}/publish`, { method: 'POST', body: { force: true } }), done: 'Results published.' }] },
  { key: 'fee-structures', module: 'FEES', title: 'Fee structures', path: 'fee-structures', cols: ['name', 'classId', 'academicYearId', 'components'], fields: [['name', 'Name', 'text', null, '*'], ['academicYearId', 'Academic year', 'ref', 'academic-years', '*'], ['classId', 'Class (blank = all classes)', 'ref', 'classes'], ['components', 'Fee components', 'lines', [['title', 'Title', 'text'], ['amount', 'Amount', 'number'], ['dueDate', 'Due date', 'date']]]],
    actions: [{ label: 'Generate invoices', roles: ['SCHOOL_ADMIN'], confirm: 'Create invoices for every active student in scope? (Safe to repeat — no duplicates.)', submit: i => api(`/school/fee-structures/${i._id}/generate`, { method: 'POST' }), done: r => r.message }] },
  { key: 'fee-invoices', module: 'FEES', title: 'Fee invoices', path: 'fee-invoices', cols: ['studentId', 'title', 'amount', 'paid', 'status'], fields: [['studentId', 'Student', 'ref', 'students', '*'], ['title', 'Title', 'text', null, '*'], ['amount', 'Amount', 'number', null, '*'], ['discount', 'Discount', 'number'], ['dueDate', 'Due', 'date']],
    actions: [{ label: 'Download', roles: ['SCHOOL_ADMIN', 'TEACHER'], submit: i => downloadFile(`/school/fee-invoices/${i._id}/pdf`, 'invoice.pdf'), done: 'Invoice downloaded.' },
      { label: 'Record payment', show: i => i.status !== 'PAID', roles: ['SCHOOL_ADMIN'], fields: [['amount', 'Amount (₹)', 'number', null, '*'], ['mode', 'Mode', 'select', sel('CASH', 'UPI', 'CARD', 'ONLINE')], ['ref', 'Reference no', 'text']], submit: (i, v) => api(`/school/fee-invoices/${i._id}/pay`, { method: 'POST', body: v }), done: r => `Payment recorded. Receipt ${r.data.receiptNo}` }] },
  { key: 'timetable', module: 'TIMETABLE', title: 'Timetable', path: 'timetable', validate: v => v.startTime && v.endTime && v.endTime <= v.startTime ? 'End time must be after the start time.' : '', cols: ['classId', 'day', 'period', 'startTime', 'endTime', 'subjectId'], fields: [['classId', 'Class', 'ref', 'classes', '*'], ['day', 'Day (1 = Monday … 7)', 'number', null, '*'], ['period', 'Period', 'number', null, '*'], ['startTime', 'Start time', 'time'], ['endTime', 'End time', 'time'], ['subjectId', 'Subject', 'ref', 'subjects'], ['teacherId', 'Teacher', 'ref', 'teachers']] },
  { key: 'transport', module: 'TRANSPORT', title: 'Transport', path: 'transport-routes', cols: ['name', 'vehicleNo', 'driverName', 'monthlyFee'], fields: [['name', 'Route', 'text', null, '*'], ['vehicleNo', 'Vehicle no', 'text'], ['driverName', 'Driver', 'text'], ['driverPhone', 'Driver phone', 'text'], ['monthlyFee', 'Monthly fee', 'number']] },
  { key: 'payroll', module: 'PAYROLL', title: 'Payroll', path: 'payroll', cols: ['teacherId', 'month', 'basic', 'lopDays', 'net', 'status'], fields: [['status', 'Status', 'select', sel('DRAFT', 'PAID')]], noCreate: true,
    headerAction: { label: 'Run payroll for month', fields: [['month', 'Month (YYYY-MM)', 'text', null, '*']], submit: v => api('/school/payroll/run', { method: 'POST', body: v }), done: 'Payroll drafted for the month.' } },
  { key: 'inventory', module: 'INVENTORY', title: 'Inventory', path: 'inventory', cols: ['name', 'category', 'quantity', 'minStock'], fields: [['name', 'Item', 'text', null, '*'], ['category', 'Category', 'text'], ['quantity', 'Quantity', 'number'], ['minStock', 'Min stock', 'number'], ['unit', 'Unit', 'text']] },
  { key: 'events', module: 'EVENTS', title: 'Events & gallery', path: 'events', cols: ['name', 'date'], fields: [['name', 'Event', 'text', null, '*'], ['date', 'Date', 'date'], ['description', 'Description', 'text']] },
  { key: 'certificates', module: 'CERTIFICATES', title: 'Certificates', path: 'certificates', cols: ['studentId', 'type', 'serialNo', 'issuedOn'], fields: [['studentId', 'Student', 'ref', 'students', '*'], ['type', 'Type', 'select', sel('BONAFIDE', 'TC', 'CONDUCT', 'ACHIEVEMENT'), '*'], ['serialNo', 'Serial no', 'text']] },
  { key: 'portfolio', module: 'PORTFOLIO', title: 'Student portfolio', path: 'portfolio', cols: ['studentId', 'category', 'title', 'date'], fields: [['studentId', 'Student', 'ref', 'students', '*'], ['category', 'Category', 'text'], ['title', 'Title', 'text', null, '*'], ['description', 'Description', 'text']] },
  { key: 'notifications', module: 'NOTIFICATIONS', title: 'Notifications', path: 'notifications', cols: ['title', 'audience'], fields: [['title', 'Title', 'text', null, '*'], ['body', 'Message', 'text'], ['audience', 'Audience', 'select', sel('ALL', 'PARENTS', 'TEACHERS', 'CLASS')], ['classId', 'Class (only if audience is CLASS)', 'ref', 'classes']] },
  { key: 'meetings', module: 'MEETINGS', title: 'Online meetings', path: 'meetings', cols: ['title', 'scheduledAt', 'link'], fields: [['title', 'Title', 'text', null, '*'], ['scheduledAt', 'When', 'date'], ['link', 'Meeting link', 'text']] },
]
