import { api, downloadFile, viewFile } from '../../api/client'
import { createElement } from 'react'
import { CLASS_OPTIONS, capWords, classLabel, isSenior } from '../../utils/format'
import LeaveApplicantPicker from './LeaveApplicantPicker'
import HomeworkTeacherPicker from './HomeworkTeacherPicker'
import ClassStudentPicker from './ClassStudentPicker'
import ParentStudentPicker from './ParentStudentPicker'
import BulkInvoicePicker from './BulkInvoicePicker'
import InvoicePaymentsPanel from './InvoicePaymentsPanel'
import TransportStudentsPanel from './TransportStudentsPanel'
import PortfolioStudentPicker from './PortfolioStudentPicker'
import TeacherCertificatesField from './TeacherCertificatesField'
import ClassStudentsPanel from './ClassStudentsPanel'
import ProfileImageField from './ProfileImageField'
import FeeComponentsViewer from './FeeComponentsViewer'
import ExamScheduleViewer from './ExamScheduleViewer'
import ClassStudentsMulti from './ClassStudentsMulti'
import SessionStudentMapping from './SessionStudentMapping'
import MaintenanceAssigneePicker from './MaintenanceAssigneePicker'
import MaintenanceHistoryPanel from './MaintenanceHistoryPanel'
import StaffCertificatesPanel from './StaffCertificatesPanel'
import StopPinsPanel from './StopPinsPanel'
import TransportStopSelect, { TransportDropStopSelect } from './TransportStopSelect'
import { StaffDocuments, VehicleDocuments } from './logistics/DocumentsField'
import MediaFilesField, { MediaFilesViewer, PortfolioDetailsViewer } from './MediaFilesField'
import CertificateDesignField from './CertificateDesignField'
import { Eye, FileText, History } from 'lucide-react'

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
  teachers: { path: '/school/teachers?limit=100', label: t => `${capWords(t.name)}${t.staffId ? ' (' + t.staffId + ')' : ''}`, filter: t => t.staffCategory !== 'OFFICE_STAFF', empty: 'No teaching staff yet. Add them in "Staff" first.' },
  'all-staff': { path: '/school/teachers?limit=100', label: t => `${capWords(t.name)}${t.staffId ? ' (' + t.staffId + ')' : ''}`, empty: 'No staff yet. Add one in "Staff" first.' },
  groups: { path: '/school/groups?active=true', label: g => g.name, value: g => g.name, empty: 'No active groups yet. Add or activate one in "Group master" first.' },   // stored by name
  'transport-routes': { path: '/school/transport-routes?limit=100', label: r => capWords(r.name), empty: 'No transport routes yet. Add one in "Transport" first.' },
  // live bus tracking: driver logins (User accounts → role Bus driver)
  // Transport Logistics add-on (module LOGISTICS): ref fields of these sources are hidden when the school does not have it
  vehicles: { module: 'LOGISTICS', path: '/school/logistics/vehicles?limit=100', label: v => `${v.regNo} · ${v.type === 'MINI_BUS' ? 'Mini bus' : capWords(String(v.type || '').toLowerCase())} · ${v.capacity} seats${v.status !== 'AVAILABLE' ? ' (' + String(v.status).toLowerCase().replace('_', ' ') + ')' : ''}`, empty: 'No vehicles yet. Add them in "Vehicles" first.' },
  'crew-drivers': { module: 'LOGISTICS', path: '/school/logistics/staff?limit=100&kind=DRIVER', label: s => `${capWords(s.name)} · ${s.phone}`, empty: 'No drivers yet. Add them in "Drivers & attendants".' },
  'crew-attendants': { module: 'LOGISTICS', path: '/school/logistics/staff?limit=100&kind=ATTENDANT', label: s => `${capWords(s.name)} · ${s.phone}`, empty: 'No attendants yet. Add them in "Drivers & attendants".' },
  'crew-all': { module: 'LOGISTICS', path: '/school/logistics/staff?limit=100', label: s => `${capWords(s.name)} (${s.kind === 'DRIVER' ? 'driver' : 'attendant'})`, empty: 'No drivers or attendants yet.' },
  attendants: { module: 'LOGISTICS', path: '/school/users?role=ATTENDANT&limit=100', label: u => `${capWords(u.name)}${u.email ? ' · ' + u.email : ''}`, empty: 'No attendant logins yet. Add one in "User accounts" with role "Bus attendant".' },
  'attendant-logins': { module: 'LOGISTICS', path: '/school/users?role=ATTENDANT&limit=100', label: u => `${capWords(u.name)}${u.email ? ' · ' + u.email : ''}`, empty: 'No attendant logins yet (User accounts → Bus attendant).' },
  drivers: { path: '/school/users?role=DRIVER&limit=100', label: u => `${capWords(u.name)}${u.email ? ' · ' + u.email : ''}`, empty: 'No driver logins yet. Add one in "User accounts" with role "Bus driver".' },
}

// Transport Logistics option lists
const LG_VEHICLE_TYPES = [['BUS', 'Bus'], ['MINI_BUS', 'Mini bus'], ['VAN', 'Van'], ['CAR', 'Car'], ['AUTO', 'Auto'], ['OTHER', 'Other']]
const LG_VEHICLE_STATUS = [['AVAILABLE', 'Available'], ['ON_TRIP', 'On a trip'], ['MAINTENANCE', 'In maintenance'], ['BREAKDOWN', 'Breakdown'], ['INACTIVE', 'Inactive']]
const LG_SERVICE_TYPES = [['SERVICE', 'Periodic service'], ['REPAIR', 'Repair'], ['TYRES', 'Tyres'], ['BATTERY', 'Battery'], ['INSURANCE_RENEWAL', 'Insurance renewal'], ['PERMIT_RENEWAL', 'Permit renewal'], ['FITNESS_RENEWAL', 'Fitness renewal'], ['INSPECTION', 'Inspection'], ['OTHER', 'Other']]
const LG_SERVICE_STATUS = [['SCHEDULED', 'Scheduled'], ['IN_PROGRESS', 'In progress'], ['DONE', 'Done'], ['CANCELLED', 'Cancelled']]
const LG_EXPENSES = [['REPAIR', 'Repairs'], ['SALARY', 'Driver / attendant salary'], ['TOLL', 'Toll'], ['PERMIT', 'Permit'], ['INSURANCE', 'Insurance'], ['TAX', 'Road tax'], ['PARKING', 'Parking'], ['CLEANING', 'Cleaning'], ['OTHER', 'Other']]
const LG_TRIP_STATUS = [['SCHEDULED', 'Scheduled'], ['STARTED', 'Started'], ['COMPLETED', 'Completed'], ['CANCELLED', 'Cancelled']]
const lgDate = d => d ? new Date(d).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '—'
const CERT_TYPES = [['BONAFIDE', 'Bonafide certificate'], ['TC', 'Transfer certificate (TC)'], ['CONDUCT', 'Conduct certificate'], ['ACHIEVEMENT', 'Achievement certificate']]
const EXTRA_CATEGORIES = [['SPORTS', 'Sports'], ['ARTS', 'Arts & crafts'], ['MUSIC', 'Music'], ['DANCE', 'Dance'], ['CLUBS', 'Clubs'], ['NCC_NSS', 'NCC / NSS'], ['COMPETITION', 'Competition'], ['OTHER', 'Other']]
const EXTRA_LEVELS = [['SCHOOL', 'School'], ['ZONE', 'Zone'], ['DISTRICT', 'District'], ['STATE', 'State'], ['NATIONAL', 'National'], ['INTERNATIONAL', 'International']]
const AUDIENCES = [['ALL', 'Everyone'], ['PARENTS', 'Parents'], ['TEACHERS', 'Teachers'], ['STUDENTS', 'Students'], ['CLASS', 'A class']]
const MEET_AUDIENCES = [['ALL', 'All'], ['PARENTS', 'Parents'], ['TEACHERS', 'Teachers'], ['STUDENTS', 'Students']]
const DAYS_OF_WEEK = [['MONDAY', 'Monday'], ['TUESDAY', 'Tuesday'], ['WEDNESDAY', 'Wednesday'], ['THURSDAY', 'Thursday'], ['FRIDAY', 'Friday'], ['SATURDAY', 'Saturday'], ['SUNDAY', 'Sunday']]
const toIsoDateTime = value => value ? new Date(value).toISOString() : value

export const SCHOOL_MODULES = [
  { key: 'students', module: 'STUDENTS', title: 'Students', path: 'students', cols: ['photoUrl', 'admissionNo', 'name', 'classId', 'parentName', 'parentPhone', 'gender', 'status'], heads: { parentName: 'Parent', parentPhone: 'Parent mobile', photoUrl: 'Photo' }, lookups: ['classes'],
    defaults: { status: 'ACTIVE' }, filters: [['classId', 'All classes', 'ref', 'classes']],
    render: { photoUrl: i => i.photoUrl ? createElement('img', { src: i.photoUrl, alt: `${i.name} profile`, style: { width: 34, height: 34, borderRadius: '50%', objectFit: 'cover' } }) : '—' },
    fields: [['admissionNo', 'Admission No', 'text', null, '*'], ['name', 'Name', 'text', null, '*'], ['classId', 'Class / section', 'ref', 'classes', '*'], ['rollNo', 'Roll No', 'text'],
      ['photoUrl', 'Profile image', 'custom', ProfileImageField],
      ['parentName', 'Parent name', 'text', null, '*'], ['parentOccupation', 'Parent occupation', 'text'], ['parentPhone', 'Parent mobile number', 'text', null, '*'], ['guardianName', 'Guardian name', 'text'],
      ['dob', 'DOB', 'date', null, '*'], ['gender', 'Gender', 'select', [['MALE', 'Male'], ['FEMALE', 'Female'], ['OTHER', 'Other']], '*'], ['status', 'Status', 'select', [['ACTIVE', 'Active'], ['TC_ISSUED', 'TC issued'], ['ALUMNI', 'Alumni']], '*'],
      ['transportRouteId', 'Transport route (if the student uses the school bus)', 'ref', 'transport-routes'], ['transportStop', 'Bus stop', 'custom', TransportStopSelect],
      ['transportDropStop', 'Drop point', 'custom', TransportDropStopSelect],
      ['transportStatus', 'Transport facility', 'select', [['ACTIVE', 'Uses the bus'], ['SUSPENDED', 'Suspended (not tracked, not billed)']], null, v => !!v.transportRouteId],
      ['transportFeeApplicable', 'Transport fee', 'select', [['YES', 'Applicable'], ['NO', 'Not applicable (rides free)']], null, v => !!v.transportRouteId],
      ['transportFeeAmount', 'Own transport fee amount (blank = route fee, e.g. by distance)', 'number', null, null, v => !!v.transportRouteId && v.transportFeeApplicable !== 'NO'],
      ['address', 'Address', 'text'],
      // Government records (UDISE+ / APAAR) — used by School features → UDISE+ export
      ['apaarId', 'APAAR ID (12 digits) · UDISE+', 'text'], ['penNo', 'PEN – Permanent Education Number (11 digits) · UDISE+', 'text'],
      ['aadhaarLast4', 'Aadhaar – last 4 digits only · UDISE+', 'text'], ['motherName', "Mother's name · UDISE+", 'text'], ['fatherName', "Father's name · UDISE+", 'text'],
      ['socialCategory', 'Social category · UDISE+', 'select', [['GENERAL', 'General'], ['SC', 'SC'], ['ST', 'ST'], ['OBC', 'OBC'], ['EWS', 'EWS']]],
      ['religion', 'Religion · UDISE+', 'text'], ['motherTongue', 'Mother tongue · UDISE+', 'text'], ['nationality', 'Nationality · UDISE+', 'text'],
      ['cwsn', 'Child with special needs (CWSN) · UDISE+', 'checkbox'], ['disabilityType', 'Type of disability', 'text', null, null, v => !!v.cwsn],
      ['bpl', 'Below poverty line (BPL) · UDISE+', 'checkbox'], ['minority', 'Minority · UDISE+', 'checkbox'],
      ['admissionDate', 'Date of admission · UDISE+', 'date'], ['previousSchool', 'Previous school · UDISE+', 'text']],
    toForm: s => ({ ...s, transportStatus: s.transportStatus || 'ACTIVE', transportFeeApplicable: s.transportFeeApplicable === false ? 'NO' : 'YES', transportFeeAmount: s.transportFeeAmount ?? '' }),
    toBody: b => {
      if ('transportFeeApplicable' in b) b.transportFeeApplicable = b.transportFeeApplicable !== 'NO'
      if (!b.transportRouteId) { b.transportStop = ''; b.transportDropStop = '' }
      b.transportFeeAmount = b.transportFeeAmount === '' || b.transportFeeAmount == null ? null : Number(b.transportFeeAmount)
      return b
    } },
  { key: 'teachers', module: 'TEACHERS', title: 'Staff', path: 'teachers', cols: ['photoUrl', 'staffId', 'name', 'staffCategory', 'phone', 'experienceYears', 'employmentStatus', 'basicSalary'], heads: { experienceYears: 'Experience (years)', employmentStatus: 'Working status', staffCategory: 'Category', photoUrl: 'Photo' },
    createRequest: body => api('/school/teachers/with-certificates', { method: 'POST', body }),
    render: { employmentStatus: i => ({ WORKING: 'Working', NOTICE_PERIOD: 'Notice period', RELIEVED: 'Relieved' }[i.employmentStatus] || 'Working'),
      staffCategory: i => i.staffCategory === 'OFFICE_STAFF' ? 'Office Staff' : 'Teaching Staff',
      photoUrl: i => i.photoUrl ? createElement('img', { src: i.photoUrl, alt: `${i.name} profile`, style: { width: 34, height: 34, borderRadius: '50%', objectFit: 'cover' } }) : '—' },
    fields: [['staffCategory', 'Staff category', 'select', [['TEACHER', 'Teaching Staff'], ['OFFICE_STAFF', 'Office Staff']], '*'], ['photoUrl', 'Profile image', 'custom', ProfileImageField],
      ['staffId', 'Staff ID', 'text', null, '*'], ['name', 'Name', 'text', null, '*'], ['phone', 'Phone', 'text'], ['email', 'Email', 'text'], ['qualification', 'Qualification', 'text'], ['joiningDate', 'Joining date', 'date', null, '*'],
      ['experienceYears', 'Years of experience', 'number'], ['teacherCertificates', 'Previous institution certificates', 'custom', TeacherCertificatesField],
      ['guardianName', 'Guardian name', 'text'], ['guardianPhone', 'Guardian phone', 'text'], ['maritalStatus', 'Marital status', 'select', [['MARRIED', 'Married'], ['UNMARRIED', 'Unmarried']]],
      ['employmentStatus', 'Working status', 'select', [['WORKING', 'Working'], ['NOTICE_PERIOD', 'Notice period'], ['RELIEVED', 'Relieved']], '*'], ['noticePeriodDays', 'Notice period (days)', 'number', null, null, v => v.employmentStatus === 'NOTICE_PERIOD'],
      ['basicSalary', 'Basic salary (₹ / month)', 'number', null, '*'], ['hra', 'HRA (₹ / month)', 'number'], ['da', 'DA (₹ / month)', 'number'],
      ['salaryAllowances', 'Other allowances (₹ / month)', 'number', null, '*'], ['salaryDeductions', 'Other deductions (₹ / month)', 'number', null, '*'],
      ['pfApplicable', 'PF applicable (12% of basic + DA, max ₹15,000 wage)', 'checkbox'], ['esiApplicable', 'ESI applicable (0.75% when gross ≤ ₹21,000)', 'checkbox'],
      ['professionalTax', 'Professional tax (₹ / month)', 'number'], ['tdsMonthly', 'TDS / income tax (₹ / month)', 'number'],
      ['bankName', 'Bank name', 'text'], ['bankAccountNo', 'Bank account no', 'text'], ['ifsc', 'IFSC', 'text'], ['pan', 'PAN', 'text'], ['uan', 'UAN (PF)', 'text'], ['esiNo', 'ESI no', 'text'],
      ['showOnWebsite', 'Show on the school website (Faculty section)', 'checkbox'], ['websiteRole', 'Role shown on the website (e.g. Principal, Maths teacher)', 'text', null, null, v => !!v.showOnWebsite], ['websiteOrder', 'Order on the website (1 = first)', 'number', null, null, v => !!v.showOnWebsite]],
    defaults: { employmentStatus: 'WORKING' },
    actions: [{ label: 'Certificates', icon: FileText, perm: 'view', viewOnly: true, show: i => (i.previousInstitutionCertificates || []).length > 0,
      defaultValues: i => ({ teacherId: i._id, certificates: i.previousInstitutionCertificates || [] }), fields: [['certificates', 'Experience / previous institution certificates', 'custom', StaffCertificatesPanel]] }],
    validate: v => ['experienceYears', 'noticePeriodDays', 'basicSalary', 'salaryAllowances', 'salaryDeductions'].some(key => v[key] !== undefined && v[key] !== '' && Number(v[key]) < 0) ? 'Experience, notice period and salary values cannot be negative.' : '',
    toBody: v => { if (v.employmentStatus !== 'NOTICE_PERIOD') delete v.noticePeriodDays; return v } },
  { key: 'parents', module: 'PARENTS', title: 'Parents', path: 'parents', branchFromSelection: true, cols: ['name', 'phone', 'email', 'occupation', 'guardianName', 'studentNames'], lookups: ['students-all'],
    filters: [['studentClassId', 'All classes', 'ref', 'classes']],
    render: { studentNames: i => (i.studentNames || []).join(', ') || '—' },
    createRequest: body => api('/school/parents/with-login', { method: 'POST', body }),
    heads: { email: 'Username', studentNames: 'Students (class / section)' },
    toForm: item => ({ ...item, password: '' }),
    optionalOnEdit: ['password'],
    fields: [['name', 'Name', 'text', null, '*'], ['phone', 'Mobile number', 'text', null, '*'], ['email', 'Username / email', 'text', null, '*'], ['password', 'Password (minimum 10 characters)', 'password', null, '*'], ['occupation', 'Occupation', 'text'], ['guardianName', 'Guardian name', 'text'],
      ['studentIds', 'Children / students', 'custom', ParentStudentPicker, '*']],
    validate: v => !v.studentIds?.length ? 'Select at least one student for this parent.' : v.password && v.password.length < 10 ? 'Password must be at least 10 characters.' : '' },
  { key: 'admissions', module: 'ADMISSIONS', title: 'Admissions', path: 'admissions', cols: ['photoUrl', 'applicantName', 'appliedClass', 'appliedGroup', 'phone', 'status'], heads: { appliedClass: 'Class', appliedGroup: 'Group', photoUrl: 'Photo' },
    render: { photoUrl: i => i.photoUrl ? createElement('img', { src: i.photoUrl, alt: `${i.applicantName} profile`, style: { width: 34, height: 34, borderRadius: '50%', objectFit: 'cover' } }) : '—',
      appliedClass: i => (CLASS_OPTIONS.find(([v]) => v === i.appliedClass) || [, i.appliedClass])[1] || '—', appliedGroup: i => i.appliedGroup || '—',
      status: i => ({ APPLIED: 'Applied', SHORTLISTED: 'Shortlisted', APPROVED: 'Approved', REJECTED: 'Rejected', ENROLLED: 'Enrolled' }[i.status] || i.status || '—') },
    filters: [['appliedClass', 'All classes', 'select', CLASS_OPTIONS]],
    lookups: ['classes'],
    confirmImport: rows => rows.some(row => row.payload.status === 'APPROVED') ? 'This CSV includes approved admission applications. Continue importing them as approved?' : '',
    confirmTitle: 'Confirm approved admissions',
    confirmLabel: 'Import admissions',
    confirmChange: ({ item, values }) => values.status === 'APPROVED' && item?.status !== 'APPROVED'
      ? 'Approve this admission application?'
      : '',
    fields: [['applicantName', 'Applicant', 'text', null, '*'], ['photoUrl', 'Profile image', 'custom', ProfileImageField], ['appliedClass', 'Applied class', 'select', CLASS_OPTIONS, '*'], ['appliedGroup', 'Group', 'ref', 'groups', null, v => isSenior(v.appliedClass)],
      ['parentName', 'Parent name', 'text', null, '*'], ['parentOccupation', 'Parent occupation', 'text'], ['guardianName', 'Guardian name', 'text'], ['phone', 'Parent mobile number', 'text', null, '*'],
      ['status', 'Status', 'select', [['APPLIED', 'Applied'], ['SHORTLISTED', 'Shortlisted'], ['APPROVED', 'Approved'], ['REJECTED', 'Rejected'], ['ENROLLED', 'Enrolled (creates the student)']]],
      // Enrolled creates the student record; asked only the first time (an already enrolled applicant keeps its student)
      ['enrollAdmissionNo', 'Admission No (for the new student)', 'text', null, '*', v => v.status === 'ENROLLED' && !v.studentId],
      ['enrollClassId', 'Class / section (for the new student)', 'classByGrade', 'classes', '*', v => v.status === 'ENROLLED' && !v.studentId]],
    actions: [{ label: 'Enroll', show: i => i.status === 'APPROVED', defaultValues: i => ({ appliedClass: i.appliedClass }), fields: [['appliedClass', 'Applied class', 'hidden', null, null, () => false], ['admissionNo', 'Admission No', 'text', null, '*'], ['classId', 'Class / section', 'classByGrade', 'classes', '*']], submit: (i, v) => api(`/school/admissions/${i._id}/enroll`, { method: 'POST', body: v }), done: 'Student enrolled.' }] },
  { key: 'academic-years', module: 'ACADEMIC_YEAR', title: 'Academic years', path: 'academic-years', cols: ['name', 'startDate', 'endDate', 'isCurrent'], fields: [['name', 'Name (2026-27)', 'text', null, '*'], ['startDate', 'Start', 'date', null, '*'], ['endDate', 'End', 'date', null, '*'], ['isCurrent', 'Current year', 'checkbox']] },
  { key: 'classes', module: 'CLASSES', title: 'Classes & boards', path: 'classes', cols: ['name', 'section', 'group', 'board', 'academicYearId', 'classTeacherId', 'capacity'], heads: { name: 'Class', group: 'Group', classTeacherId: 'Class teacher' },
    render: { name: i => (CLASS_OPTIONS.find(([v]) => v === i.name) || [, capWords(i.name)])[1], group: i => i.group || '—',
      classTeacherId: (i, lk) => capWords((lk.teachers || []).find(t => String(t._id) === String(i.classTeacherId))?.name) || '—' },
    fields: [['name', 'Class', 'select', CLASS_OPTIONS, '*'], ['group', 'Group (11th and 12th only)', 'ref', 'groups', null, v => isSenior(v.name)], ['section', 'Section', 'text'], ['board', 'Board', 'select', sel('MATRIC', 'CBSE', 'ICSE', 'ISC', 'STATE', 'IGCSE'), '*'], ['academicYearId', 'Academic year', 'ref', 'academic-years', '*'], ['classTeacherId', 'Class teacher', 'ref', 'teachers'], ['capacity', 'Capacity', 'number']],
    actions: [{ label: 'View students', perm: 'view', roles: ['SCHOOL_ADMIN', 'TEACHER'], defaultValues: cls => ({ classId: cls._id }), fields: [['classId', 'Class', 'hidden'], ['students', 'Students', 'custom', ClassStudentsPanel]], submit: () => Promise.resolve({}), done: 'Student list closed.' }] },
  { key: 'groups', module: 'STUDENTS', title: 'Group master', path: 'groups', cols: ['name', 'isActive'], heads: { name: 'Group', isActive: 'Status' },
    defaults: { isActive: true }, render: { isActive: i => i.isActive === false ? 'Inactive' : 'Active' },
    fields: [['name', 'Group name', 'text', null, '*'], ['isActive', 'Active', 'checkbox']] },
  { key: 'subjects', module: 'STUDENTS', title: 'Subjects', path: 'subjects', cols: ['name', 'code', 'classId', 'teacherId', 'maxMarks'], fields: [['name', 'Subject', 'text', null, '*'], ['code', 'Code', 'text'], ['classId', 'Class', 'ref', 'classes'], ['teacherId', 'Teaching Staff', 'ref', 'teachers'], ['maxMarks', 'Max marks', 'number']] },
  { key: 'homework', module: 'HOMEWORK', title: 'Homework', path: 'homework', cols: ['title', 'classId', 'subjectId', 'assignedTeacherId', 'dueDate'], heads: { assignedTeacherId: 'Assigned teacher' }, lookups: ['teachers', 'subjects'],
    render: { subjectId: (i, lk) => {
      const subject = i.subjectId && typeof i.subjectId === 'object' ? i.subjectId : null
      const id = subject?._id || i.subjectId
      return capWords(i.subjectName || subject?.name || (lk.subjects || []).find(s => String(s._id) === String(id))?.name || '') || '—'
    },
      assignedTeacherId: (i, lk) => {
      const assigned = i.assignedTeacherId ?? i.assignedTeacher
      const id = assigned && typeof assigned === 'object' ? assigned._id : assigned
      const linked = (lk.teachers || []).find(t => String(t._id) === String(id))
      const name = i.assignedTeacherName || i.teacherName || (assigned && typeof assigned === 'object' ? assigned.name : '') || linked?.name
      return capWords(name) || (typeof assigned === 'string' && !/^[a-f\d]{24}$/i.test(assigned) ? capWords(assigned) : '—')
    } },
    fields: [['classId', 'Class', 'ref', 'classes', '*'], ['subjectId', 'Subject (subjects of the chosen class)', 'classSubject', 'subjects', '*'], ['assignedTeacherId', 'Assigned teacher', 'custom', HomeworkTeacherPicker, '*'], ['title', 'Title', 'text', null, '*'], ['description', 'Description', 'text'], ['dueDate', 'Due date', 'date']] },
  { key: 'daily-activities', module: 'DAILY_ACTIVITIES', title: 'Daily activities', path: 'daily-activities', cols: ['title', 'classId', 'date', 'notes'], fields: [['classId', 'Class', 'ref', 'classes', '*'], ['title', 'Title', 'text', null, '*'], ['date', 'Date', 'date'], ['notes', 'Notes', 'text']] },
  { key: 'leaves', branchFromStudent: true, createRoles: ['TEACHER', 'PARENT', 'STUDENT'], editRoles: ['SCHOOL_ADMIN', 'TEACHER', 'PARENT', 'STUDENT'], deleteRoles: ['SCHOOL_ADMIN', 'TEACHER', 'PARENT', 'STUDENT'], listQueryForUser: user => user.role === 'TEACHER' ? 'applicantType=STAFF' : '', module: 'LEAVE', title: 'Leave', path: 'leaves', cols: ['applicantType', 'applicantId', 'leaveType', 'academicYearId', 'classId', 'fromDate', 'toDate', 'fromTime', 'toTime', 'durationHours', 'reason', 'status'],
    heads: { applicantType: 'Type', applicantId: 'Name', academicYearId: 'Academic year', classId: 'Class' },
    lookups: ['academic-years', 'classes', 'teachers', 'students-all'],
    render: {
      applicantType: i => i.applicantType === 'STAFF' ? 'Staff' : 'Student',
      applicantId: (i, lk) => {
        const applicant = i.applicantId && typeof i.applicantId === 'object' ? i.applicantId : null
        const applicantId = applicant?._id || i.applicantId
        const records = i.applicantType === 'STAFF' ? lk.teachers || [] : lk['students-all'] || []
        return capWords(i.applicantName || applicant?.name || records.find(person => String(person._id) === String(applicantId))?.name) || '—'
      },
      academicYearId: (i, lk) => {
        const year = i.academicYearId && typeof i.academicYearId === 'object' ? i.academicYearId : null
        const years = lk['academic-years'] || []
        const linkedYear = years.find(item => String(item._id) === String(year?._id || i.academicYearId))
        const leaveDate = String(i.fromDate || '').slice(0, 10)
        const datedYear = years.find(item => item.startDate && item.endDate
          && leaveDate >= String(item.startDate).slice(0, 10)
          && leaveDate <= String(item.endDate).slice(0, 10))
        return year?.name || linkedYear?.name || datedYear?.name || '—'
      },
      classId: (i, lk) => {
        if (i.applicantType === 'STAFF') return '—'
        const classId = i.classId && typeof i.classId === 'object' ? i.classId._id : i.classId
        return classLabel((lk.classes || []).find(item => String(item._id) === String(classId)) || (typeof i.classId === 'object' ? i.classId : null))
      },
      leaveType: i => ({ LEAVE: 'Leave', OD: 'On duty (OD)', PERMISSION: 'Permission' }[i.leaveType] || 'Leave'),
      fromTime: i => i.fromTime || '—',
      toTime: i => i.toTime || '—',
      durationHours: i => i.durationHours == null ? '—' : `${i.durationHours} hour(s)`,
    },
    validate: v => v.fromDate && v.toDate && v.toDate < v.fromDate ? 'The "To" date cannot be before the "From" date.' : '',
    defaults: { leaveType: 'LEAVE' },
    fields: [['applicantType', 'Leave for', 'hidden'], ['academicYearId', 'Academic year', 'hidden'], ['classId', 'Class', 'hidden'], ['applicantId', 'Student / Staff', 'custom', LeaveApplicantPicker, '*'],
      ['leaveType', 'Request type', 'select', [['LEAVE', 'Leave'], ['OD', 'On duty (OD)'], ['PERMISSION', 'Permission']], '*', v => v.applicantType === 'STAFF' || v.applicantType === 'STUDENT'],
      ['fromDate', 'From / date', 'date', null, '*'], ['toDate', 'To', 'date', null, '*', v => v.leaveType !== 'PERMISSION'], ['fromTime', 'Start time', 'time', null, '*', v => v.leaveType === 'PERMISSION'], ['toTime', 'End time', 'time', null, '*', v => v.leaveType === 'PERMISSION'], ['reason', 'Reason', 'text']],
    // Approve / Reject need the Leave "Edit" right (User roles); teachers decide student leave of their classes, the school admin decides all
    actions: ['APPROVED', 'REJECTED'].map(s => ({ label: s === 'APPROVED' ? 'Approve' : 'Reject', perm: 'edit', show: (i, u) => i.status === 'PENDING' && (u?.role !== 'TEACHER' || i.applicantType === 'STUDENT'), roles: ['SCHOOL_ADMIN', 'TEACHER'],
      confirm: s === 'APPROVED' ? 'Approve this leave request?' : 'Reject this leave request?',
      confirmLabel: s === 'APPROVED' ? 'Approve leave' : 'Reject leave', destructive: s === 'REJECTED',
      submit: i => api(`/school/leaves/${i._id}/decision`, { method: 'PATCH', body: { status: s } }), done: `Leave ${s.toLowerCase()}.` })) },
  { key: 'exams', module: 'EXAMS', title: 'Examinations', path: 'exams', branchFromSelection: true, cols: ['name', 'classIds', 'term', 'startDate', 'endDate', 'schedule', 'published'], heads: { classIds: 'Classes', schedule: 'Subjects', published: 'Status' }, lookups: ['classes', 'subjects'],
    render: { classIds: (i, lk) => (i.classIds?.length ? i.classIds : i.classId ? [i.classId] : []).map(id => classLabel((lk.classes || []).find(c => c._id === id))).filter(Boolean).join(', ') || '—',
      schedule: i => { const n = (i.schedule || []).filter(r => r.subjectId).length; return n ? `${n} subject${n === 1 ? '' : 's'}` : '—' },
      published: i => i.published ? 'Published' : 'Not published' },
    // Published results are final: no Edit / Delete (unpublish in Results first)
    canEditRow: i => !i.published, canDeleteRow: i => !i.published, rowNote: i => i.published ? 'Published' : '',
    toForm: i => ({ ...i, classIds: i.classIds?.length ? i.classIds : i.classId ? [i.classId] : [] }),
    validate: v => {
      if (v.startDate && v.endDate && v.endDate < v.startDate) return 'The end date cannot be before the start date.'
      const schedule = v.schedule || [], subjectIds = schedule.map(r => r.subjectId).filter(Boolean).map(String)
      if (new Set(subjectIds).size !== subjectIds.length) return 'Choose a subject only once in the exam schedule.'
      for (const row of schedule) {
        if (!row.subjectId && Object.values(row).some(x => x !== '' && x != null)) return 'Choose a subject for every schedule row.'
        if (row.subjectId && (!row.startTime || !row.endTime)) return 'Choose both start and end times for every scheduled subject.'
        if (row.startTime && row.endTime && row.endTime <= row.startTime) return 'Each subject end time must be after its start time.'
        if (row.maxMarks !== undefined && row.passMarks !== undefined && Number(row.passMarks) > Number(row.maxMarks)) return 'Min marks cannot be more than the max marks.'
        const d = row.date ? String(row.date).slice(0, 10) : ''
        if (d && ((v.startDate && d < String(v.startDate).slice(0, 10)) || (v.endDate && d > String(v.endDate).slice(0, 10)))) return 'Each subject date must be between the exam start date and end date.'
      }
      return ''
    },
    fields: [['name', 'Exam name', 'text', null, '*'], ['classId', 'Class / section', 'ref', 'classes', '*'], ['term', 'Term', 'text'], ['startDate', 'Start date', 'date'], ['endDate', 'End date', 'date'],
      ['schedule', 'Subjects & marks (needed for marks entry)', 'lines', [['subjectId', 'Subject', 'classSubject', 'subjects'], ['date', 'Exam date', 'date'], ['startTime', 'Start time', 'time'], ['endTime', 'End time', 'time'], ['maxMarks', 'Max marks', 'number'], ['passMarks', 'Min marks', 'number']]]],
    actions: [{ label: 'View', icon: Eye, perm: 'view', viewOnly: true, defaultValues: i => ({ ...i }), fields: [['schedule', 'Exam details', 'custom', ExamScheduleViewer]] },
      { label: 'Publish results', show: i => !i.published, roles: ['SCHOOL_ADMIN'], confirm: 'Publish results? Marks will be locked. All marks must be entered first.', submit: i => api(`/school/exams/${i._id}/publish`, { method: 'POST' }), done: 'Results published.' }] },
  { key: 'fee-structures', module: 'FEES', title: 'Fee structures', path: 'fee-structures', cols: ['name', 'classIds', 'academicYearId', 'components'], heads: { classIds: 'Classes' }, render: { classIds: (i, lk) => (i.classIds?.length ? i.classIds : i.classId ? [i.classId] : []).map(id => classLabel((lk.classes || []).find(c => c._id === id))).filter(Boolean).join(', ') || '—' }, lookups: ['classes'], fields: [['name', 'Name', 'text', null, '*'], ['academicYearId', 'Academic year', 'ref', 'academic-years', '*'], ['classIds', 'Classes (select all sections sharing these fees)', 'multiRef', 'classes', '*'], ['components', 'Fee components', 'lines', [['title', 'Title', 'text'], ['amount', 'Amount', 'number'], ['dueDate', 'Due date', 'date']]]],
    actions: [{ label: 'View components', perm: 'view', viewOnly: true, defaultValues: i => ({ components: i.components || [] }), fields: [['components', 'Fee components', 'custom', FeeComponentsViewer]] },
      { label: 'Generate invoices', roles: ['SCHOOL_ADMIN'], confirm: 'Create invoices for every active student in scope? (Safe to repeat — no duplicates.)', submit: i => api(`/school/fee-structures/${i._id}/generate`, { method: 'POST' }), done: r => r.message }] },
  { key: 'extra-sessions', module: 'EXTRA_SESSIONS', title: 'Extra sessions', path: 'extra-sessions', cols: ['name', 'category', 'classIds', 'daysOfWeek', 'startTime', 'endTime', 'staffId', 'status'], heads: { classIds: 'Classes / sections', daysOfWeek: 'Days', staffId: 'In-charge' }, lookups: ['classes', 'students-all', 'teachers'],
    render: { category: i => i.category === 'ACADEMIC' ? 'Academic' : 'Non-academic', daysOfWeek: i => (i.daysOfWeek || []).map(day => (DAYS_OF_WEEK.find(([value]) => value === day) || [, day])[1]).join(', ') || '—',
      classIds: (i, lk) => (i.classIds || []).map(id => classLabel((lk.classes || []).find(cls => String(cls._id) === String(id)))).filter(Boolean).join(', ') || '—',
      staffId: (i, lk) => capWords((lk.teachers || []).find(staff => String(staff._id) === String(i.staffId))?.name) || '—',
      status: i => i.status === 'CANCELLED' ? 'Cancelled' : 'Active' },
    validate: v => {
      if (v.startTime && v.endTime && v.endTime <= v.startTime) return 'End time must be after start time.'
      if (v.startTime && v.endTime && Number(v.durationMinutes) !== (Number(v.endTime.slice(0, 2)) * 60 + Number(v.endTime.slice(3))) - (Number(v.startTime.slice(0, 2)) * 60 + Number(v.startTime.slice(3)))) return 'Duration must match the selected time range.'
      return ''
    },
    defaults: { category: 'ACADEMIC', status: 'ACTIVE', daysOfWeek: [] },
    fields: [['category', 'Category', 'select', [['ACADEMIC', 'Academic'], ['NON_ACADEMIC', 'Non-Academic']], '*'], ['name', 'Session name', 'text', null, '*'],
      ['classIds', 'Classes', 'hidden'], ['studentIds', 'Students', 'hidden'], ['sessionMapping', 'Class and student mapping', 'custom', SessionStudentMapping], ['staffId', 'Staff in-charge', 'ref', 'teachers', '*'],
      ['daysOfWeek', 'Recurring weekdays', 'multiSelect', DAYS_OF_WEEK, '*'], ['startTime', 'Start time', 'time', null, '*'], ['endTime', 'End time', 'time', null, '*'],
      ['durationMinutes', 'Duration (minutes)', 'number', null, '*'], ['status', 'Schedule status', 'select', [['ACTIVE', 'Active'], ['CANCELLED', 'Cancelled']]]],
    toForm: i => ({ ...i, sessionMapping: true }), toBody: v => { const { sessionMapping, ...body } = v; return body } },
  { key: 'visitors', module: 'VISITORS', title: 'Visitor management', path: 'visitors', cols: ['name', 'phone', 'purpose', 'personToVisit', 'entryAt', 'exitAt', 'status', 'visitHistory'], heads: { personToVisit: 'Person to visit', entryAt: 'Entry time', exitAt: 'Exit time', visitHistory: 'History' },
    render: { entryAt: i => i.entryAt ? new Date(i.entryAt).toLocaleString('en-IN') : '—', exitAt: i => i.exitAt ? new Date(i.exitAt).toLocaleString('en-IN') : '—',
      status: i => ({ EXPECTED: 'Expected', ON_CAMPUS: 'On campus', CHECKED_OUT: 'Checked out' }[i.status] || 'Expected'),
      visitHistory: i => { const latest = (i.history || []).at(-1); return latest ? `${latest.action.replaceAll('_', ' ')} · ${new Date(latest.at).toLocaleDateString('en-IN')}` : '—' } },
    defaults: { status: 'EXPECTED' },
    toBody: v => ({ ...v, entryAt: toIsoDateTime(v.entryAt), exitAt: toIsoDateTime(v.exitAt) }),
    fields: [['name', 'Visitor name', 'text', null, '*'], ['phone', 'Phone number', 'text'], ['purpose', 'Purpose of visit', 'text', null, '*'], ['personToVisit', 'Staff / person to visit', 'text'],
      ['entryAt', 'Entry date and time', 'datetime'], ['exitAt', 'Exit date and time', 'datetime'], ['status', 'Visit status', 'select', [['EXPECTED', 'Expected'], ['ON_CAMPUS', 'On campus'], ['CHECKED_OUT', 'Checked out']]]] },
  { key: 'gate-passes', module: 'GATE_PASSES', title: 'Gate passes', path: 'gate-passes', cols: ['studentId', 'classId', 'reason', 'requestedAt', 'status', 'exitAt', 'returnAt'], heads: { studentId: 'Student', classId: 'Class', requestedAt: 'Requested', exitAt: 'Exit time', returnAt: 'Return time' }, lookups: ['students-all', 'classes'],
    filters: [['classId', 'All classes', 'ref', 'classes']],
    toForm: (i, lk) => ({ ...i, classId: i.classId || (lk?.['students-all'] || []).find(s => String(s._id) === String(i.studentId))?.classId || '' }),
    render: { classId: (i, lk) => { const sid = i.classId || (lk['students-all'] || []).find(s => String(s._id) === String(i.studentId))?.classId; const c = (lk.classes || []).find(x => String(x._id) === String(sid)); return c ? REF_SOURCES.classes.label(c) : '—' },
      studentId: (i, lk) => { const student = (lk['students-all'] || []).find(item => String(item._id) === String(i.studentId)); return student ? `${capWords(student.name)} (${student.admissionNo || '—'})` : '—' },
      status: i => ({ PENDING: 'Pending approval', APPROVED: 'Approved', REJECTED: 'Rejected' }[i.status] || i.status),
      requestedAt: i => i.requestedAt ? new Date(i.requestedAt).toLocaleString('en-IN') : '—',
      exitAt: i => i.exitAt ? new Date(i.exitAt).toLocaleString('en-IN') : '—', returnAt: i => i.returnAt ? new Date(i.returnAt).toLocaleString('en-IN') : '—' },
    defaults: { status: 'PENDING' }, toBody: v => ({ ...v, exitAt: toIsoDateTime(v.exitAt), returnAt: toIsoDateTime(v.returnAt) }),
    fields: [['classId', 'Class', 'ref', 'classes', '*'], ['studentId', 'Student', 'classStudent', 'students-all', '*'], ['reason', 'Reason for early leave / outside permission', 'text', null, '*'], ['exitAt', 'Exit time', 'datetime'], ['returnAt', 'Expected / actual return time', 'datetime']],
    actions: ['APPROVED', 'REJECTED'].map(status => ({ label: status === 'APPROVED' ? 'Approve' : 'Reject', show: item => item.status === 'PENDING', roles: ['SCHOOL_ADMIN'], confirm: `Confirm ${status.toLowerCase()} of this gate pass?`, confirmLabel: status === 'APPROVED' ? 'Approve pass' : 'Reject pass', destructive: status === 'REJECTED',
      fields: [['decisionNote', 'Decision note', 'text']], submit: (item, values) => api(`/school/gate-passes/${item._id}/decision`, { method: 'PATCH', body: { status, decisionNote: values.decisionNote } }), done: `Gate pass ${status.toLowerCase()}.` })) },
  { key: 'maintenance', module: 'MAINTENANCE', title: 'School maintenance', path: 'maintenance', cols: ['location', 'category', 'description', 'assignedStaffId', 'status', 'startDate', 'completedAt'], heads: { assignedStaffId: 'Assigned staff', startDate: 'Start date', completedAt: 'Completed' }, lookups: ['all-staff'], editRoles: ['SCHOOL_ADMIN'],
    render: { assignedStaffId: (i, lk) => capWords((lk['all-staff'] || []).find(staff => String(staff._id) === String(i.assignedStaffId))?.name) || '—',
      status: i => ({ PENDING: 'Pending', IN_PROGRESS: 'In progress', COMPLETED: 'Completed' }[i.status] || 'Pending'),
      startDate: i => (i.startDate || i.createdAt) ? new Date(i.startDate || i.createdAt).toLocaleDateString('en-IN') : '—',
      completedAt: i => i.completedAt ? new Date(i.completedAt).toLocaleDateString('en-IN') : '—' },
    defaults: { status: 'PENDING' },
    fields: [['location', 'Location / asset', 'text', null, '*'], ['category', 'Category', 'select', [['CLASSROOM', 'Classroom'], ['WASHROOM', 'Washroom'], ['ELECTRICAL', 'Electrical'], ['PLUMBING', 'Plumbing'], ['EQUIPMENT', 'Equipment'], ['OTHER', 'Other']], '*'],
      ['description', 'Issue description', 'text', null, '*'], ['assignee', 'Staff category and assignee', 'custom', MaintenanceAssigneePicker], ['assignedStaffId', 'Assigned staff', 'hidden'], ['status', 'Status', 'select', [['PENDING', 'Pending'], ['IN_PROGRESS', 'In progress'], ['COMPLETED', 'Completed']]],
      ['resolutionNotes', 'Work / completion notes', 'text']],
    actions: [{ label: 'History', icon: History, perm: 'view', viewOnly: true, defaultValues: item => ({ history: item.history || [] }), fields: [['history', 'Maintenance history', 'custom', MaintenanceHistoryPanel]] },
      { label: 'Update progress', roles: ['TEACHER'], show: i => i.status !== 'COMPLETED',
      fields: [['status', 'Status', 'select', [['PENDING', 'Pending'], ['IN_PROGRESS', 'In progress'], ['COMPLETED', 'Completed']], '*'], ['resolutionNotes', 'Work / completion notes', 'text']],
      submit: (item, values) => api(`/school/maintenance/${item._id}`, { method: 'PATCH', body: values }), done: 'Maintenance progress updated.' }] },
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
    bulkFields: [['studentId', 'Student', 'ref', 'students-all', '*'], ['title', 'Title', 'text', null, '*'], ['amount', 'Amount', 'number', null, '*'], ['discount', 'Discount', 'number'], ['dueDate', 'Due date', 'date']],
    bulkRequest: body => api('/school/fee-invoices', { method: 'POST', body }),
    createRequest: body => api('/school/fee-invoices/bulk', { method: 'POST', body }),
    fields: [['classIds', 'Classes', 'hidden'], ['studentIds', 'Students', 'custom', BulkInvoicePicker, '*'], ['title', 'Title', 'text', null, '*'], ['amount', 'Amount', 'number', null, '*'], ['discount', 'Discount', 'number'], ['dueDate', 'Due', 'date']],
    actions: [{ label: 'Download', perm: 'view', roles: ['SCHOOL_ADMIN', 'TEACHER'], submit: i => downloadFile(`/school/fee-invoices/${i._id}/pdf`, 'invoice.pdf'), done: 'Invoice downloaded.' },
      { label: 'Record payment', show: i => i.status !== 'PAID', roles: ['SCHOOL_ADMIN'], fields: [['amount', 'Amount (₹)', 'number', null, '*'], ['mode', 'Mode', 'select', sel('CASH', 'UPI', 'CARD', 'ONLINE')], ['ref', 'Reference no', 'text']], submit: (i, v) => api(`/school/fee-invoices/${i._id}/pay`, { method: 'POST', body: v }), done: r => `Payment recorded. Receipt ${r.data.receiptNo}` },
      { label: 'Payment reports', show: i => (i.payments || []).some(payment => payment.approvalStatus === 'PENDING'), roles: ['SCHOOL_ADMIN'], perm: 'edit', fields: [['review', 'Payment reports', 'custom', InvoicePaymentsPanel]], submit: () => Promise.resolve({}), done: 'Payment review closed.' }] },
  { key: 'timetable', module: 'TIMETABLE', title: 'Timetable', path: 'timetable', validate: v => v.startTime && v.endTime && v.endTime <= v.startTime ? 'End time must be after the start time.' : '', cols: ['classId', 'day', 'period', 'startTime', 'endTime', 'subjectId'], fields: [['classId', 'Class', 'ref', 'classes', '*'], ['day', 'Day (1 = Monday … 7)', 'number', null, '*'], ['period', 'Period', 'number', null, '*'], ['startTime', 'Start time', 'time'], ['endTime', 'End time', 'time'], ['subjectId', 'Subject', 'ref', 'subjects'], ['teacherId', 'Teaching Staff', 'ref', 'teachers']] },
  { key: 'transport', module: 'TRANSPORT', title: 'Transport', path: 'transport-routes', cols: ['name', 'routeNumber', 'vehicleNo', 'driverName', 'startWorkflow', 'billingType', 'fee', 'billedTotal', 'collectedTotal', 'balanceTotal', 'invoiceTally'], heads: { billingType: 'Billing cycle', routeNumber: 'Route no', startWorkflow: 'Trip start', fee: 'Fee per billing cycle', billedTotal: 'Total billed', collectedTotal: 'Collected', balanceTotal: 'Outstanding', invoiceTally: 'Invoice status tally' },
    toForm: route => ({ ...route, billingType: route.billingType || 'MONTHLY', runDays: route.runDays || 'MON_SAT', status: route.status || 'ACTIVE', startWorkflow: route.startWorkflow || 'FROM_SCHOOL' }),
    toBody: body => ({ ...body, morningStart: body.morningStart || '', eveningStart: body.eveningStart || '' }),   // a cleared time removes the reminder
    render: {
      billingType: route => route.billingType === 'TERM' ? 'Term' : 'Monthly',
      startWorkflow: route => ({ FROM_CURRENT: 'B · from home', COLLECT_AT_SCHOOL: 'C · collect at school' }[route.startWorkflow] || 'A · from school') + (route.status === 'INACTIVE' ? ' (inactive)' : ''),
      fee: route => `₹${Number((route.billingType === 'TERM' ? route.termFee : route.monthlyFee) || 0).toLocaleString('en-IN')} / ${route.billingType === 'TERM' ? 'term' : 'month'}`,
      billedTotal: route => `₹${Number(route.feeSummary?.billed || 0).toLocaleString('en-IN')}`,
      collectedTotal: route => `₹${Number(route.feeSummary?.collected || 0).toLocaleString('en-IN')}`,
      balanceTotal: route => `₹${Number(route.feeSummary?.balance || 0).toLocaleString('en-IN')}`,
      invoiceTally: route => `${route.feeSummary?.fullyPaid || 0} paid · ${route.feeSummary?.partial || 0} partial · ${route.feeSummary?.unpaid || 0} unpaid`,
    },
    fields: [['name', 'Route', 'text', null, '*'], ['routeNumber', 'Route number', 'text'], ['status', 'Route status', 'select', [['ACTIVE', 'Active'], ['INACTIVE', 'Inactive (switched off)']]],
      ['vehicleNo', 'Vehicle no', 'text'], ['driverName', 'Driver name', 'text'], ['driverPhone', 'Driver phone', 'text'],
      ['startWorkflow', 'How the morning trip starts', 'select', [['FROM_SCHOOL', 'A – Driver starts at the school'], ['FROM_CURRENT', 'B – Driver starts from home / parking (current location)'], ['COLLECT_AT_SCHOOL', 'C – Driver first comes to school to collect the vehicle, then starts pickups']]],
      ['startPoint', 'Starting point', 'text'], ['endPoint', 'Ending point', 'text'],
      ['distanceKm', 'Route distance (km)', 'number'], ['durationMin', 'Estimated travel time (minutes)', 'number'],
      ['driverUserId', 'Driver login (the driver shares live location from the app)', 'ref', 'drivers'],
      ['vehicleId', 'Vehicle (Transport Logistics – sets the vehicle no)', 'ref', 'vehicles'], ['attendantUserId', 'Bus attendant login (scans students as they board)', 'ref', 'attendants'],
      ['shift', 'Shift', 'select', [['BOTH', 'Morning and afternoon'], ['MORNING', 'Morning only'], ['EVENING', 'Afternoon only']]],
      ['morningStart', 'Morning trip start time (driver is reminded if not started 5 min after)', 'time'],
      ['eveningStart', 'Evening trip start time', 'time'],
      ['runDays', 'Bus runs on', 'select', [['MON_SAT', 'Monday to Saturday'], ['MON_FRI', 'Monday to Friday'], ['EVERY_DAY', 'Every day']], null, values => !!(values.morningStart || values.eveningStart)],
      ['billingType', 'Billing cycle', 'select', [['MONTHLY', 'Monthly'], ['TERM', 'Term']], '*'],
      ['monthlyFee', 'Monthly fee', 'number', null, '*', values => (values.billingType || 'MONTHLY') === 'MONTHLY'],
      ['termFee', 'Fee per term', 'number', null, '*', values => values.billingType === 'TERM'],
      ['stops', 'Stops', 'custom', StopPinsPanel], ['stopPoints', 'Stop places', 'hidden'], ['schoolLocation', 'School gate', 'hidden']],
    actions: [{ label: 'View students', perm: 'view', roles: ['SCHOOL_ADMIN', 'TEACHER'], defaultValues: route => ({ routeId: route._id }), fields: [['routeId', 'Route', 'hidden'], ['students', 'Students', 'custom', TransportStudentsPanel]], submit: () => Promise.resolve({}), done: 'Student list closed.' },
      { label: 'Generate invoices', roles: ['SCHOOL_ADMIN'], defaultValues: route => ({ billingType: route.billingType || 'MONTHLY' }), fields: [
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
    fields: [['basic', 'Basic (₹)', 'number'], ['hra', 'HRA (₹)', 'number'], ['da', 'DA (₹)', 'number'], ['allowances', 'Other allowances (₹)', 'number'],
      ['lopDays', 'LOP days (loss of pay)', 'number'], ['pt', 'Professional tax (₹)', 'number'], ['tds', 'TDS (₹)', 'number'], ['deductions', 'Other deductions (₹)', 'number'], ['status', 'Status', 'select', sel('DRAFT', 'PAID')]], noCreate: true,
    rowNote: i => i.gross ? `Gross ₹${i.gross} · earned ₹${i.earned} (${i.paidDays} days) · PF ₹${i.pf || 0} · ESI ₹${i.esi || 0} · PT ₹${i.pt || 0} · TDS ₹${i.tds || 0}` : '',
    actions: [{ label: 'Payslip', perm: 'view', submit: i => viewFile(`/school/payroll/${i._id}/payslip.pdf?inline=1`), done: 'Payslip opened in a new tab.' }],
    headerActions: [{ label: 'Run payroll', roles: ['SCHOOL_ADMIN'], fields: [['date', 'Any date in the month', 'date', null, '*']], submit: v => api('/school/payroll/run', { method: 'POST', body: { month: v.date.slice(0, 7) } }), done: r => r.message },
      { label: 'Salary register (Excel)', perm: 'view', roles: ['SCHOOL_ADMIN'], fields: [['date', 'Any date in the month', 'date', null, '*']], submit: v => downloadFile(`/school/payroll/register.xlsx?month=${v.date.slice(0, 7)}`, `salary-register-${v.date.slice(0, 7)}.xlsx`), done: 'Salary register downloaded.' },
      { label: 'Mark month paid', roles: ['SCHOOL_ADMIN'], fields: [['date', 'Any date in the month', 'date', null, '*']], submit: v => api('/school/payroll/mark-paid', { method: 'POST', body: { month: v.date.slice(0, 7) } }), done: r => r.message }] },
  // ---- Transport Logistics add-on (module LOGISTICS, enabled per school by the Super Admin) – lists use the generic screen; dashboard etc. in LogisticsPage
  { key: 'vehicles', module: 'LOGISTICS', title: 'Vehicles', singular: 'Vehicle', path: 'logistics/vehicles', cols: ['regNo', 'type', 'capacity', 'status', 'routes', 'odometerKm', 'nextExpiry'],
    heads: { regNo: 'Reg. no', odometerKm: 'Odometer (km)', nextExpiry: 'Next document expiry', routes: 'Route(s)' },
    filters: [['status', 'All statuses', 'select', LG_VEHICLE_STATUS], ['type', 'All types', 'select', LG_VEHICLE_TYPES]],
    render: {
      type: v => (LG_VEHICLE_TYPES.find(t => t[0] === v.type) || [])[1] || v.type,
      status: v => (LG_VEHICLE_STATUS.find(t => t[0] === v.status) || [])[1] || v.status,
      nextExpiry: v => v.nextExpiry ? `${(v.nextExpiry.type || '').replace('_', ' ').toLowerCase()} · ${lgDate(v.nextExpiry.expiresOn)}${new Date(v.nextExpiry.expiresOn) < new Date() ? ' ⛔ expired' : v.expiringDocs ? ' ⚠️' : ''}` : '—',
    },
    fields: [['regNo', 'Registration number (e.g. TN 38 AB 1234)', 'text', null, '*'], ['type', 'Vehicle type', 'select', LG_VEHICLE_TYPES, '*'], ['capacity', 'Seating capacity', 'number', null, '*'],
      ['make', 'Make', 'text'], ['model', 'Model', 'text'], ['year', 'Model year', 'number'], ['color', 'Colour (shown to parents)', 'text'],
      ['fuelType', 'Fuel', 'select', [['DIESEL', 'Diesel'], ['PETROL', 'Petrol'], ['CNG', 'CNG'], ['ELECTRIC', 'Electric'], ['OTHER', 'Other']]],
      ['ownership', 'Ownership', 'select', [['OWNED', 'School owned'], ['HIRED', 'Hired / contract']]], ['vendorName', 'Contractor name', 'text', null, null, v => v.ownership === 'HIRED'],
      ['status', 'Status', 'select', LG_VEHICLE_STATUS], ['odometerKm', 'Odometer (km)', 'number'], ['expectedKmpl', 'Expected mileage (km per litre) – for fuel alerts', 'number'],
      ['gpsDeviceId', 'GPS tracker id (only if the bus has a GPS device)', 'text'], ['rfidReaderId', 'RFID / NFC reader id (only if fitted)', 'text'],
      ['documents', 'Documents', 'custom', VehicleDocuments], ['notes', 'Notes', 'text']],
    defaults: { type: 'BUS', status: 'AVAILABLE', fuelType: 'DIESEL', ownership: 'OWNED', documents: [] },
    toForm: v => ({ ...v, type: v.type || 'BUS', status: v.status || 'AVAILABLE', fuelType: v.fuelType || 'DIESEL', ownership: v.ownership || 'OWNED', documents: v.documents || [] }) },
  { key: 'transport-staff', module: 'LOGISTICS', title: 'Drivers & attendants', singular: 'Driver / attendant', path: 'logistics/staff', cols: ['name', 'kind', 'phone', 'licenceNo', 'licenceExpiry', 'verification', 'routeName', 'status'],
    heads: { kind: 'Role', licenceNo: 'Licence no', licenceExpiry: 'Licence expiry', verification: 'Police verification', routeName: 'Route' },
    filters: [['kind', 'Drivers & attendants', 'select', [['DRIVER', 'Drivers'], ['ATTENDANT', 'Attendants']]], ['status', 'All', 'select', [['ACTIVE', 'Active'], ['INACTIVE', 'Inactive']]]],
    render: { kind: s => s.kind === 'DRIVER' ? 'Driver' : 'Attendant', licenceExpiry: s => s.licenceExpiry ? `${lgDate(s.licenceExpiry)}${s.licenceExpired ? ' ⛔ expired' : ''}` : '—', verification: s => ({ VERIFIED: '✅ Verified', REJECTED: '❌ Rejected' })[s.verification] || 'Pending' },
    fields: [['kind', 'Role', 'select', [['DRIVER', 'Driver'], ['ATTENDANT', 'Attendant']], '*'], ['name', 'Name', 'text', null, '*'], ['phone', 'Phone', 'text', null, '*'], ['altPhone', 'Alternate phone', 'text'], ['address', 'Address', 'text'],
      ['licenceNo', 'Driving licence number', 'text', null, '*', v => v.kind === 'DRIVER'], ['licenceType', 'Licence class (e.g. HTV / LMV)', 'text', null, null, v => v.kind === 'DRIVER'], ['licenceExpiry', 'Licence expiry', 'date', null, '*', v => v.kind === 'DRIVER'],
      ['badgeNo', 'Badge number', 'text'], ['experienceYears', 'Experience (years)', 'number'],
      ['verification', 'Police verification', 'select', [['PENDING', 'Pending'], ['VERIFIED', 'Verified'], ['REJECTED', 'Rejected']]], ['verifiedOn', 'Verified on', 'date', null, null, v => v.verification === 'VERIFIED'],
      ['userId', 'App login (driver)', 'ref', 'drivers', null, v => v.kind === 'DRIVER'], ['userId', 'App login (attendant)', 'ref', 'attendant-logins', null, v => v.kind === 'ATTENDANT'],
      ['routeId', 'Duty: route', 'ref', 'transport-routes'], ['vehicleId', 'Duty: vehicle', 'ref', 'vehicles'], ['shift', 'Shift', 'select', [['BOTH', 'Morning and afternoon'], ['MORNING', 'Morning'], ['EVENING', 'Afternoon']]],
      ['emergencyName', 'Emergency contact name', 'text'], ['emergencyPhone', 'Emergency contact phone', 'text'], ['bloodGroup', 'Blood group', 'text'],
      ['monthlySalary', 'Monthly salary (₹)', 'number'], ['joinedOn', 'Joined on', 'date'], ['status', 'Status', 'select', [['ACTIVE', 'Active'], ['INACTIVE', 'Inactive']]],
      ['documents', 'Documents', 'custom', StaffDocuments]],
    defaults: { kind: 'DRIVER', verification: 'PENDING', shift: 'BOTH', status: 'ACTIVE', documents: [] },
    toForm: s => ({ ...s, kind: s.kind || 'DRIVER', verification: s.verification || 'PENDING', shift: s.shift || 'BOTH', status: s.status || 'ACTIVE', documents: s.documents || [] }) },
  { key: 'fuel-log', module: 'LOGISTICS', title: 'Fuel log', singular: 'Fuel entry', path: 'logistics/fuel', cols: ['date', 'vehicle', 'litres', 'amount', 'odometerKm', 'kmpl', 'station'],
    heads: { odometerKm: 'Odometer (km)', kmpl: 'Mileage (km/l)', amount: 'Amount (₹)' },
    filters: [['vehicleId', 'All vehicles', 'ref', 'vehicles']],
    render: { date: r => lgDate(r.date), kmpl: r => r.kmpl ? `${r.kmpl}${r.abnormal ? ' ⚠️ low' : ''}` : (r.fullTank === false ? 'part fill' : '—'), amount: r => `₹${Number(r.amount || 0).toLocaleString('en-IN')}` },
    fields: [['vehicleId', 'Vehicle', 'ref', 'vehicles', '*'], ['date', 'Date', 'date', null, '*'], ['litres', 'Litres', 'number', null, '*'], ['pricePerLitre', 'Price per litre (₹)', 'number'], ['amount', 'Amount (₹) – blank = litres × price', 'number'],
      ['odometerKm', 'Odometer reading (km)', 'number', null, '*'], ['fullTank', 'Tank filled full (needed for the mileage)', 'checkbox'], ['station', 'Fuel station', 'text'], ['billNo', 'Bill no', 'text'], ['note', 'Note', 'text']],
    defaults: { fullTank: true, date: new Date().toISOString().slice(0, 10) },
    toForm: r => ({ ...r, fullTank: r.fullTank !== false }) },
  { key: 'vehicle-maintenance', module: 'LOGISTICS', title: 'Vehicle maintenance', singular: 'Service / repair', path: 'logistics/services', cols: ['date', 'vehicle', 'type', 'status', 'cost', 'vendor', 'nextDueDate'],
    heads: { nextDueDate: 'Next due', cost: 'Cost (₹)' },
    filters: [['status', 'All statuses', 'select', LG_SERVICE_STATUS], ['vehicleId', 'All vehicles', 'ref', 'vehicles']],
    render: { date: r => lgDate(r.date), nextDueDate: r => [r.nextDueDate && lgDate(r.nextDueDate), r.nextDueKm && `${r.nextDueKm} km`].filter(Boolean).join(' / ') || '—', type: r => (LG_SERVICE_TYPES.find(t => t[0] === r.type) || [])[1] || r.type, status: r => (LG_SERVICE_STATUS.find(t => t[0] === r.status) || [])[1] || r.status, cost: r => `₹${Number(r.cost || 0).toLocaleString('en-IN')}` },
    fields: [['vehicleId', 'Vehicle', 'ref', 'vehicles', '*'], ['type', 'Type', 'select', LG_SERVICE_TYPES, '*'], ['status', 'Status', 'select', LG_SERVICE_STATUS, '*'], ['date', 'Date', 'date', null, '*'],
      ['odometerKm', 'Odometer (km)', 'number'], ['cost', 'Cost (₹)', 'number'], ['vendor', 'Garage / vendor', 'text'], ['invoiceNo', 'Invoice no', 'text'], ['description', 'Work done / problem', 'text'],
      ['nextDueDate', 'Next due date (renewals: the new expiry date)', 'date'], ['nextDueKm', 'Next due at (km)', 'number']],
    defaults: { type: 'SERVICE', status: 'SCHEDULED' },
    toForm: r => ({ ...r, type: r.type || 'SERVICE', status: r.status || 'SCHEDULED' }) },
  { key: 'transport-expenses', module: 'LOGISTICS', title: 'Transport expenses', singular: 'Expense', path: 'logistics/expenses', cols: ['date', 'category', 'amount', 'vehicleId', 'staffId', 'paidTo', 'note'],
    heads: { vehicleId: 'Vehicle', staffId: 'Driver / attendant', amount: 'Amount (₹)' },
    filters: [['category', 'All categories', 'select', LG_EXPENSES]],
    render: { date: r => lgDate(r.date), category: r => (LG_EXPENSES.find(t => t[0] === r.category) || [])[1] || r.category, amount: r => `₹${Number(r.amount || 0).toLocaleString('en-IN')}` },
    fields: [['category', 'Category (fuel goes in the Fuel log)', 'select', LG_EXPENSES, '*'], ['amount', 'Amount (₹)', 'number', null, '*'], ['date', 'Date', 'date', null, '*'], ['vehicleId', 'Vehicle', 'ref', 'vehicles'],
      ['routeId', 'Route', 'ref', 'transport-routes'], ['staffId', 'Driver / attendant (salary)', 'ref', 'crew-all', null, v => v.category === 'SALARY'], ['paidTo', 'Paid to', 'text'], ['reference', 'Bill / reference no', 'text'], ['note', 'Note', 'text']],
    headerActions: [{ label: "Add this month's salaries", perm: 'create', fields: [['month', 'Month', 'month', null, '*']], defaultValues: () => ({ month: new Date().toISOString().slice(0, 7) }),
      submit: v => api('/school/logistics/expenses/salaries', { method: 'POST', body: { month: v.month } }), done: r => r.message }] },
  { key: 'special-trips', module: 'LOGISTICS', title: 'Special trips', singular: 'Special trip', path: 'logistics/special-trips', cols: ['date', 'title', 'type', 'vehicle', 'driver', 'startTime', 'returnTime', 'students', 'status'],
    heads: { startTime: 'Leaves', returnTime: 'Returns' },
    filters: [['status', 'All', 'select', LG_TRIP_STATUS]],
    render: { date: r => lgDate(r.date), status: r => (LG_TRIP_STATUS.find(t => t[0] === r.status) || [])[1] || r.status, type: r => capWords(String(r.type || '').toLowerCase().replace('_', ' ')) },
    fields: [['title', 'Trip', 'text', null, '*'], ['type', 'Type', 'select', [['EXCURSION', 'Excursion / field trip'], ['EVENT', 'Event'], ['SPORTS', 'Sports'], ['EXAM', 'Exam centre'], ['EXTRA_CLASS', 'Extra class'], ['OTHER', 'Other']]],
      ['date', 'Date', 'date', null, '*'], ['startTime', 'Leaves at', 'time'], ['returnTime', 'Returns at', 'time'], ['destination', 'Destination', 'text'],
      ['vehicleId', 'Vehicle', 'ref', 'vehicles', '*'], ['driverStaffId', 'Driver', 'ref', 'crew-drivers'], ['attendantStaffId', 'Attendant', 'ref', 'crew-attendants'], ['expectedStudents', 'Number of students', 'number'],
      ['status', 'Status (Started / Completed update the vehicle)', 'select', LG_TRIP_STATUS], ['startOdometer', 'Start odometer (km)', 'number', null, null, v => ['STARTED', 'COMPLETED'].includes(v.status)], ['endOdometer', 'End odometer (km)', 'number', null, null, v => v.status === 'COMPLETED'], ['notes', 'Notes', 'text']],
    defaults: { status: 'SCHEDULED', type: 'EVENT' },
    toForm: r => ({ ...r, status: r.status || 'SCHEDULED', type: r.type || 'EVENT' }) },
  { key: 'boarding-cards', module: 'LOGISTICS', title: 'Boarding cards (RFID / NFC)', singular: 'Card', path: 'logistics/cards', cols: ['studentName', 'admissionNo', 'uid', 'tech', 'status'],
    heads: { studentName: 'Student', admissionNo: 'Adm. no', uid: 'Card number (UID)', tech: 'Card type' },
    fields: [['studentId', 'Student', 'ref', 'students', '*'], ['uid', 'Card number (UID printed on / read from the card)', 'text', null, '*'], ['tech', 'Card type', 'select', [['RFID', 'RFID'], ['NFC', 'NFC']]], ['status', 'Status', 'select', [['ACTIVE', 'Active'], ['LOST', 'Lost'], ['BLOCKED', 'Blocked']]]],
    defaults: { tech: 'RFID', status: 'ACTIVE' },
    toForm: r => ({ ...r, tech: r.tech || 'RFID', status: r.status || 'ACTIVE' }) },
  { key: 'inventory', module: 'INVENTORY', title: 'Inventory', path: 'inventory', cols: ['name', 'category', 'quantity', 'minStock'], fields: [['name', 'Item', 'text', null, '*'], ['category', 'Category', 'text'], ['quantity', 'Quantity', 'number'], ['minStock', 'Min stock', 'number'], ['unit', 'Unit', 'text']] },
  { key: 'events', module: 'EVENTS', title: 'Events & gallery', path: 'events', cols: ['name', 'classIds', 'date', 'endDate', 'participatingSchool', 'gallery', 'description'], heads: { classIds: 'Classes / sections', endDate: 'To date', participatingSchool: 'Participating school', gallery: 'Photos' }, lookups: ['classes'],
    render: { name: i => i.type === 'HOLIDAY' ? `${i.name} · Holiday` : i.name, classIds: (i, lk) => (i.classIds || []).map(id => classLabel((lk.classes || []).find(cls => String(cls._id) === String(id)))).filter(Boolean).join(', ') || 'All classes', gallery: i => `${(i.gallery || []).length} photo(s)`, description: i => i.description ? (i.description.length > 80 ? i.description.slice(0, 80) + '…' : i.description) : '—' },
    validate: v => v.date && v.endDate && String(v.endDate).slice(0, 10) < String(v.date).slice(0, 10) ? 'The to date cannot be before the date.' : '',
    toForm: i => ({ ...i, isHoliday: i.type === 'HOLIDAY' }),
    toBody: b => { b.type = b.isHoliday ? 'HOLIDAY' : 'EVENT'; delete b.isHoliday; return b },
    actions: [{ label: 'View photos', perm: 'view', viewOnly: true, show: i => !!i.gallery?.length, defaultValues: i => ({ gallery: i.gallery || [] }), fields: [['gallery', 'Event photos', 'custom', props => createElement(MediaFilesViewer, { ...props, fieldKey: 'gallery', label: 'Event photo' })]] }],
    fields: [['name', 'Event / holiday name', 'text', null, '*'], ['isHoliday', 'Holiday (no school, no bus reminders, shown on the parents\' calendar)', 'checkbox'], ['classIds', 'Classes / sections (leave empty for all)', 'multiRef', 'classes'], ['date', 'Date', 'date', null, '*'], ['endDate', 'To date (for several days)', 'date'], ['participatingSchool', 'Other participating school', 'text'], ['gallery', 'Event photos', 'custom', props => createElement(MediaFilesField, { ...props, fieldKey: 'gallery', label: 'Photos' })], ['description', 'Description', 'textarea']] },
  { key: 'certificates', branchFromStudent: true, module: 'CERTIFICATES', title: 'Certificates', singular: 'Certificate', path: 'certificates', cols: ['serialNo', 'classId', 'studentId', 'type', 'issuedOn', 'remark'], heads: { classId: 'Class', studentId: 'Student', type: 'Certificate', remark: 'Purpose / remarks' },
    lookups: ['classes', 'academic-years', 'students-all'],
    filters: [['type', 'All types', 'select', CERT_TYPES]],
    render: {
      classId: (i, lk) => i.className || classLabel((lk.classes || []).find(c => c._id === (lk['students-all'] || []).find(s => s._id === i.studentId)?.classId)) || '—',
      studentId: (i, lk) => { if (i.studentName) return `${capWords(i.studentName)}${i.admissionNo ? ` (${i.admissionNo})` : ''}`; const s = (lk['students-all'] || []).find(x => x._id === i.studentId); return s ? `${capWords(s.name)} (${s.admissionNo})` : '…' },
      type: i => (CERT_TYPES.find(([v]) => v === i.type) || [, i.type])[1],
    },
    fields: [['classId', 'Class', 'hidden'], ['studentId', 'Student', 'custom', ClassStudentPicker, '*'], ['type', 'Certificate type', 'select', CERT_TYPES, '*'], ['remark', 'Purpose / remarks (printed on the certificate)', 'text'], ['issuedOn', 'Issue date', 'date'], ['serialNo', 'Serial no (leave blank to generate)', 'text']],
    actions: [
      { label: 'View', perm: 'view', roles: ['SCHOOL_ADMIN', 'TEACHER', 'PARENT', 'STUDENT'], submit: i => viewFile(`/school/certificates/${i._id}/pdf?inline=1`), done: 'Certificate opened in a new tab.' },
      { label: 'Download', perm: 'view', roles: ['SCHOOL_ADMIN', 'TEACHER', 'PARENT', 'STUDENT'], submit: i => downloadFile(`/school/certificates/${i._id}/pdf`, 'certificate.pdf'), done: 'Certificate downloaded.' }],
    headerActions: [
      { label: 'Design certificates', perm: 'edit', roles: ['SCHOOL_ADMIN'], fields: [['design', 'Certificate design', 'custom', CertificateDesignField]], submit: values => api('/school/certificates/design', { method: 'PUT', body: { design: values.design } }), done: response => response.message },
      { label: 'Generate for several students', perm: 'create', roles: ['SCHOOL_ADMIN'], fields: [['classId', 'Class', 'ref', 'classes', '*'], ['studentIds', 'Students', 'custom', ClassStudentsMulti], ['type', 'Certificate type', 'select', CERT_TYPES, '*'], ['remark', 'Purpose / remarks', 'text'], ['issuedOn', 'Issue date', 'date']], submit: v => api('/school/certificates/bulk', { method: 'POST', body: v }), done: r => r.message },
      { label: 'Bulk view', perm: 'view', roles: ['SCHOOL_ADMIN', 'TEACHER'], fields: [['classId', 'Class', 'ref', 'classes', '*'], ['type', 'Certificate type', 'select', CERT_TYPES, '*']], submit: v => viewFile(`/school/certificates/bulk-pdf?classId=${v.classId}&type=${v.type}&inline=1`), done: 'Opened in a new tab.' },
      { label: 'Bulk download', perm: 'view', roles: ['SCHOOL_ADMIN', 'TEACHER'], fields: [['classId', 'Class', 'ref', 'classes', '*'], ['type', 'Certificate type', 'select', CERT_TYPES, '*']], submit: v => downloadFile(`/school/certificates/bulk-pdf?classId=${v.classId}&type=${v.type}`, 'certificates.pdf'), done: 'Certificates downloaded.' }] },
  { key: 'extra-curricular', branchFromStudent: true, module: 'EXTRA_CURRICULAR', title: 'Extra curricular', path: 'extra-curricular', cols: ['classId', 'studentId', 'activity', 'category', 'level', 'position', 'date', 'participatingSchool'], heads: { classId: 'Class', studentId: 'Student', position: 'Position / award', participatingSchool: 'Participating school' },
    lookups: ['classes', 'academic-years', 'students-all'],
    filters: [['classId', 'All classes', 'ref', 'classes'], ['studentId', 'All students', 'ref', 'students-all'], ['category', 'All categories', 'select', EXTRA_CATEGORIES]],
    render: {
      classId: (i, lk) => classLabel((lk.classes || []).find(c => c._id === i.classId)),
      studentId: (i, lk) => { const s = (lk['students-all'] || []).find(x => x._id === i.studentId); return s ? `${capWords(s.name)} (${s.admissionNo})` : '…' },
      category: i => (EXTRA_CATEGORIES.find(([v]) => v === i.category) || [, i.category])[1],
      level: i => (EXTRA_LEVELS.find(([v]) => v === i.level) || [, i.level])[1],
    },
    fields: [['classId', 'Class', 'hidden'], ['studentId', 'Student', 'custom', ClassStudentPicker, '*'], ['activity', 'Activity / event', 'text', null, '*'], ['category', 'Category', 'select', EXTRA_CATEGORIES], ['level', 'Level', 'select', EXTRA_LEVELS], ['position', 'Position / award', 'text'], ['achievement', 'Achievement details', 'text'], ['date', 'Date', 'date'], ['participatingSchool', 'Other participating school', 'text'], ['remarks', 'Remarks', 'text']],
    // Bulk upload (sheet 24 Dec #57): one row per student – give the admission number (or exact name)
    bulkFields: [['studentId', 'Student (admission no or name)', 'ref', 'students-all', '*'], ['activity', 'Activity / event', 'text', null, '*'], ['category', 'Category', 'select', EXTRA_CATEGORIES], ['level', 'Level', 'select', EXTRA_LEVELS], ['position', 'Position / award', 'text'], ['achievement', 'Achievement details', 'text'], ['date', 'Date', 'date'], ['participatingSchool', 'Other participating school', 'text'], ['remarks', 'Remarks', 'text']] },
  { key: 'portfolio', module: 'PORTFOLIO', title: 'Student portfolio', path: 'portfolio', cols: ['classId', 'studentId', 'category', 'title', 'date', 'participatingSchool'], heads: { classId: 'Class / section', participatingSchool: 'Participating school' }, lookups: ['classes', 'students-all'], render: { classId: (i, lk) => classLabel((lk.classes || []).find(c => String(c._id) === String(i.classId))), studentId: (i, lk) => { const student = (lk['students-all'] || []).find(s => s._id === i.studentId); return student ? `${capWords(student.name)} (${student.admissionNo})` : '…' } },
    actions: [{ label: 'View', perm: 'view', viewOnly: true, defaultValues: i => i, fields: [['details', 'Portfolio details', 'custom', PortfolioDetailsViewer]] }],
    fields: [['classId', 'Class', 'hidden', null, '*'], ['studentId', 'Class and student', 'custom', PortfolioStudentPicker, '*'], ['category', 'Achievement type', 'select', [['EXTRA_CURRICULAR', 'Extra-curricular'], ['CERTIFICATE', 'Certificate'], ['ACADEMIC', 'Academic'], ['AWARD', 'Award'], ['OTHER', 'Other']], '*'], ['title', 'Achievement title', 'text', null, '*'], ['description', 'Details', 'textarea'], ['date', 'Date', 'date'], ['participatingSchool', 'Other participating school', 'text'], ['mediaUrls', 'Certificates / photos', 'custom', props => createElement(MediaFilesField, { ...props, fieldKey: 'mediaUrls', label: 'Certificates / photos', allowPdf: true })]] },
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

const leaveConfig = SCHOOL_MODULES.find(module => module.key === 'leaves')
export const STUDENT_LEAVE_REQUESTS = {
  ...leaveConfig,
  key: 'student-leave-requests',
  title: 'Student leave requests',
  allowedRoles: ['TEACHER'],
  listQueryForUser: () => 'applicantType=STUDENT',
  noCreate: true,
  createRoles: [],
  editRoles: [],
  deleteRoles: [],
  actions: leaveConfig.actions.map(action => ({ ...action, roles: ['TEACHER'] })),
}

// Sheet 24 Dec #59: School admin – staff leave / OD / permission requests on their own screen (like "Student leave requests" for teachers)
export const STAFF_LEAVE_REQUESTS = {
  ...leaveConfig,
  key: 'staff-leave-requests',
  title: 'Staff leave requests',
  allowedRoles: ['SCHOOL_ADMIN'],
  listQueryForUser: () => 'applicantType=STAFF',
  noCreate: true,
  createRoles: [],
  editRoles: [],
  deleteRoles: [],
  actions: leaveConfig.actions.map(action => ({ ...action, roles: ['SCHOOL_ADMIN'] })),
}
