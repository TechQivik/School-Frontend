import { Navigate, Route, Routes } from 'react-router-dom'
import Login from './modules/auth/Login'
import ResetPassword from './modules/auth/ResetPassword'
import ProtectedRoute from './components/guards/ProtectedRoute'
import MainLayout from './components/layout/MainLayout'
import SuperAdminDashboard from './modules/super-admin/dashboard/SuperAdminDashboard'
import SchoolsPage from './modules/super-admin/schools/SchoolsPage'
import SubscriptionsPage from './modules/super-admin/subscriptions/SubscriptionsPage'
import PlansPage from './modules/super-admin/subscription-plans/PlansPage'
import ModuleManagementPage from './modules/super-admin/module-management/ModuleManagementPage'
import PlaceholderPage from './components/common/PlaceholderPage'
import ModulePage from './modules/school/ModulePage'
import { SCHOOL_MODULES, STAFF_LEAVE_REQUESTS, STUDENT_LEAVE_REQUESTS } from './modules/school/moduleConfig'
import AdminUsersPage from './modules/super-admin/admins/AdminUsersPage'
import UserRolesPage from './modules/super-admin/roles/UserRolesPage'
import ReportsPage from './modules/super-admin/reports/ReportsPage'
import SettingsPage from './modules/super-admin/settings/SettingsPage'
import BranchesPage from './modules/school/pages/BranchesPage'
import UserAccountsPage from './modules/school/pages/UserAccountsPage'
import SchoolReportsPage from './modules/school/pages/SchoolReportsPage'
import FeedbackPage from './modules/school/pages/FeedbackPage'
import SchoolSettingsPage from './modules/school/pages/SchoolSettingsPage'
import SchoolDashboardPage from './modules/school/pages/SchoolDashboardPage'
import LiveBusesPage from './modules/school/pages/LiveBusesPage'
import StudentLocationsPage from './modules/school/pages/StudentLocationsPage'
import MarksEntryPage from './modules/school/exams/MarksEntryPage'
import ResultsPage from './modules/school/exams/ResultsPage'
import ReportCardDesignPage from './modules/school/exams/ReportCardDesignPage'
import QuestionPapersPage from './modules/school/exams/QuestionPapersPage'
import AttendancePage from './modules/school/pages/AttendancePage'
import DynamicModulePage from './modules/school/DynamicModulePage'
import TimetablePage from './modules/school/TimetablePage'
import ChatPage from './modules/school/pages/ChatPage'
import StudentPromotionPage from './modules/school/pages/StudentPromotionPage'
import FinancePage from './modules/super-admin/finance/FinancePage'
import FeatureSettingsPage from './modules/school/pages/FeatureSettingsPage'
import IdCardsPage from './modules/school/pages/IdCardsPage'
import AiAssistantPage from './modules/school/pages/AiAssistantPage'
import PublicSitePage from './modules/website/PublicSitePage'
import PageBuilder from './modules/website/admin/PageBuilder'
import { WebsiteHome, TemplatesPage as WebsiteTemplates, DesignPage as WebsiteDesign, PagesPage as WebsitePages, MenusPage as WebsiteMenus, MediaPage as WebsiteMedia, EnquiriesPage as WebsiteEnquiries } from './modules/website/admin/WebsiteAdmin'
import WebsitesPage from './modules/super-admin/websites/WebsitesPage'
import ApplyPage from './modules/public/ApplyPage'
import BillingPage from './modules/school/pages/BillingPage'
import LogisticsPage from './modules/school/logistics/LogisticsPage'
import OnlinePaymentsPage from './modules/school/payments/OnlinePaymentsPage'
import PrivacyPage from './modules/public/PrivacyPage'
import { ConfirmProvider } from './components/common/ConfirmProvider'

export default function App() {
  return <ConfirmProvider><Routes>
    <Route path="/" element={<Navigate to="/school/login" replace />} />
    <Route path="/super-admin/login" element={<Login portal="super-admin" />} />
    <Route path="/school/login" element={<Login portal="school" />} />
    <Route path="/teacher/login" element={<Login portal="teacher" />} />
    <Route path="/reset-password" element={<ResetPassword />} />
    <Route path="/apply/:code" element={<ApplyPage />} />
    <Route path="/privacy/:code" element={<PrivacyPage />} />
    <Route path="/site/:code" element={<PublicSitePage />} />
    <Route path="/site/:code/:slug" element={<PublicSitePage />} />
    <Route path="/principal/login" element={<Login portal="principal" />} />
    <Route path="/correspondent/login" element={<Login portal="correspondent" />} />
    <Route element={<ProtectedRoute allowedRole="SUPER_ADMIN"><MainLayout portal="super-admin" /></ProtectedRoute>}>
      <Route path="/super-admin/dashboard" element={<SuperAdminDashboard />} />
      <Route path="/super-admin/schools" element={<SchoolsPage />} />
      <Route path="/super-admin/subscriptions" element={<SubscriptionsPage />} />
      <Route path="/super-admin/plans" element={<PlansPage />} />
      <Route path="/super-admin/modules" element={<ModuleManagementPage />} />
      <Route path="/super-admin/websites" element={<WebsitesPage />} />
      <Route path="/super-admin/admins" element={<AdminUsersPage />} />
      <Route path="/super-admin/roles" element={<UserRolesPage base="/admin" />} />
      <Route path="/super-admin/reports" element={<ReportsPage />} />
      <Route path="/super-admin/finance" element={<FinancePage />} />
      <Route path="/super-admin/settings" element={<SettingsPage />} />
      <Route path="/super-admin/*" element={<Navigate to="/super-admin/dashboard" replace />} />
    </Route>
    <Route element={<ProtectedRoute allowedRole={['SCHOOL_ADMIN', 'PRINCIPAL', 'CORRESPONDENT', 'TEACHER', 'TRANSPORT_MANAGER']}><MainLayout portal="school" /></ProtectedRoute>}>
      <Route path="/school/dashboard" element={<SchoolDashboardPage />} />
      <Route path="/school/features" element={<FeatureSettingsPage />} />
      <Route path="/school/id-cards" element={<IdCardsPage />} />
      <Route path="/school/ai" element={<AiAssistantPage />} />
      <Route path="/school/website" element={<WebsiteHome />} />
      <Route path="/school/website/pages" element={<WebsitePages />} />
      <Route path="/school/website/pages/:id" element={<PageBuilder />} />
      <Route path="/school/website/templates" element={<WebsiteTemplates />} />
      <Route path="/school/website/design" element={<WebsiteDesign />} />
      <Route path="/school/website/menus" element={<WebsiteMenus />} />
      <Route path="/school/website/media" element={<WebsiteMedia />} />
      <Route path="/school/website/enquiries" element={<WebsiteEnquiries />} />
      {SCHOOL_MODULES.filter(m => m.module !== 'TIMETABLE').map(m => <Route key={m.key} path={`/school/${m.key}`} element={<ModulePage cfg={m} />} />)}
      <Route path="/school/student-leave-requests" element={<ModulePage cfg={STUDENT_LEAVE_REQUESTS} />} />
      <Route path="/school/staff-leave-requests" element={<ModulePage cfg={STAFF_LEAVE_REQUESTS} />} />
      <Route path="/school/timetable" element={<TimetablePage />} />
      <Route path="/school/chat" element={<ChatPage />} />
      <Route path="/school/billing" element={<BillingPage />} />
      <Route path="/school/online-payments" element={<OnlinePaymentsPage />} />
      <Route path="/school/live-buses" element={<LiveBusesPage />} />
      <Route path="/school/logistics" element={<LogisticsPage />} />
      <Route path="/school/student-locations" element={<StudentLocationsPage />} />
      <Route path="/school/attendance" element={<AttendancePage key="student" type="STUDENT" />} />
      <Route path="/school/promotions" element={<StudentPromotionPage />} />
      <Route path="/school/staff-attendance" element={<AttendancePage key="staff" type="STAFF" />} />
      <Route path="/school/marks" element={<MarksEntryPage />} />
      <Route path="/school/results" element={<ResultsPage />} />
      <Route path="/school/report-card-design" element={<ReportCardDesignPage />} />
      <Route path="/school/question-papers" element={<QuestionPapersPage />} />
      <Route path="/school/branches" element={<BranchesPage />} />
      <Route path="/school/accounts" element={<UserAccountsPage />} />
      <Route path="/school/roles" element={<UserRolesPage base="/school" />} />
      <Route path="/school/reports" element={<SchoolReportsPage />} />
      <Route path="/school/feedback" element={<FeedbackPage />} />
      <Route path="/school/settings" element={<SchoolSettingsPage />} />
      <Route path="/school/modules/:moduleKey/:screenKey" element={<DynamicModulePage />} />
      <Route path="/school/modules/:moduleKey" element={<DynamicModulePage />} />
      <Route path="/school/*" element={<PlaceholderPage title="School workspace" />} />
    </Route>
    <Route path="*" element={<Navigate to="/school/login" replace />} />
  </Routes></ConfirmProvider>
}
