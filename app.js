// Set PRODUCTION_API_URL to your deployed Render backend URL before deploying the frontend as a Render Static Site.
const PRODUCTION_API_URL = 'https://your-conference-backend.onrender.com';

const isLocalEnvironment =
  window.location.hostname === 'localhost' ||
  window.location.hostname === '127.0.0.1' ||
  window.location.protocol === 'file:';

const API_BASE_URL = isLocalEnvironment
  ? 'http://localhost:5000'
  : PRODUCTION_API_URL.includes('your-conference-backend')
    ? window.location.origin
    : PRODUCTION_API_URL.replace(/\/+$/, '');

const CONFERENCES_ENDPOINT = `${API_BASE_URL}/api/conferences`;
const AUTHORS_ENDPOINT = `${API_BASE_URL}/api/authors`;
const PAYMENTS_ENDPOINT = `${API_BASE_URL}/api/payments`;
const ADMIN_LOGIN_ENDPOINT = `${API_BASE_URL}/api/admin/login`;
const ADMIN_STATUS_ENDPOINT = `${API_BASE_URL}/api/admin/status`;
const ADMIN_PASSWORD_ENDPOINT = `${API_BASE_URL}/api/admin/password`;
const ADMIN_FORGOT_PASSWORD_ENDPOINT = `${API_BASE_URL}/api/admin/forgot-password`;
const ADMIN_RESET_PASSWORD_ENDPOINT = `${API_BASE_URL}/api/admin/reset-password`;
const HEALTH_ENDPOINT = `${API_BASE_URL}/api/health`;

const ADMIN_TOKEN_STORAGE_KEY = 'authorhub_admin_token';
const PORTAL_TOKEN_STORAGE_KEY = 'kiwi_portal_token';
const PORTAL_REMEMBER_NAME_KEY = 'kiwi_portal_admin_name';

const state = {
  currentView: 'dashboard',
  portalToken:
    sessionStorage.getItem(PORTAL_TOKEN_STORAGE_KEY) ||
    localStorage.getItem(PORTAL_TOKEN_STORAGE_KEY) ||
    '',
  portalAuthorized: false,
  adminName: '',
  adminPhone: '',
  adminToken: '',
  adminAuthorized: false,
  adminPasswordConfigured: false,
  pendingAdminAction: null,

  // Conferences
  conferences: [],
  conferenceStats: null,
  searchQuery: '',
  activeFilter: 'all',
  editingId: null,
  searchTimer: null,

  // Authors & Payments
  authors: [],
  adSearch: '',
  adSearchTimer: null,
  isSavingAuthorDetails: false,
  payments: [],
  paymentSummary: null,
  pmSearch: '',
  pmStatus: '',
  pmDate: '',
  pmPage: 1,
  pmPageSize: 10,
  pmSearchTimer: null,
  isSubmittingPayment: false,
  activeHistoryAuthorId: null,

  // Delete modal
  deletingRecord: null,
  deletingType: null,
  toastTimer: null
};

const elements = {
  portalLoginScreen: document.getElementById('portalLoginScreen'),
  portalCardSubtitle: document.getElementById('portalCardSubtitle'),
  portalLoginForm: document.getElementById('portalLoginForm'),
  portalLoginAlert: document.getElementById('portalLoginAlert'),
  portalAdminNameInput: document.getElementById('portalAdminNameInput'),
  portalPasswordInput: document.getElementById('portalPasswordInput'),
  portalConfirmPasswordGroup: document.getElementById('portalConfirmPasswordGroup'),
  portalConfirmPasswordInput: document.getElementById('portalConfirmPasswordInput'),
  portalRecoveryPhoneGroup: document.getElementById('portalRecoveryPhoneGroup'),
  portalAdminPhoneInput: document.getElementById('portalAdminPhoneInput'),
  portalRememberMe: document.getElementById('portalRememberMe'),
  portalForgotBtn: document.getElementById('portalForgotBtn'),
  portalLoginSubmitBtn: document.getElementById('portalLoginSubmitBtn'),
  appShell: document.getElementById('appShell'),

  sidebar: document.getElementById('sidebar'),
  sidebarBackdrop: document.getElementById('sidebarBackdrop'),
  openSidebarBtn: document.getElementById('openSidebarBtn'),
  closeSidebarBtn: document.getElementById('closeSidebarBtn'),
  navItems: document.querySelectorAll('.nav-item[data-view]'),
  logoutBtn: document.getElementById('logoutBtn'),
  apiStatusDot: document.getElementById('apiStatusDot'),
  apiStatusText: document.getElementById('apiStatusText'),

  topbarBreadcrumb: document.getElementById('topbarBreadcrumb'),
  adminAuthStatusBtn: document.getElementById('adminAuthStatusBtn'),
  adminAuthLabel: document.getElementById('adminAuthLabel'),

  viewPayments: document.getElementById('viewPayments'),
  viewDashboard: document.getElementById('viewDashboard'),
  viewAuthorDetails: document.getElementById('viewAuthorDetails'),
  viewReports: document.getElementById('viewReports'),
  viewSettings: document.getElementById('viewSettings'),

  // Author Details DOM
  adRefreshBtn: document.getElementById('adRefreshBtn'),
  adSummary: document.getElementById('adSummary'),
  adSearchInput: document.getElementById('adSearchInput'),
  adClearSearchBtn: document.getElementById('adClearSearchBtn'),
  adTableBanner: document.getElementById('adTableBanner'),
  adTableBody: document.getElementById('adTableBody'),
  authorDetailsModal: document.getElementById('authorDetailsModal'),
  closeAuthorDetailsBtn: document.getElementById('closeAuthorDetailsBtn'),
  cancelAuthorDetailsBtn: document.getElementById('cancelAuthorDetailsBtn'),
  authorDetailsForm: document.getElementById('authorDetailsForm'),
  adAuthorId: document.getElementById('adAuthorId'),
  adErrorAlert: document.getElementById('adErrorAlert'),
  adAuthorName: document.getElementById('adAuthorName'),
  adOriginalEmail: document.getElementById('adOriginalEmail'),
  adPassword: document.getElementById('adPassword'),
  adConfirmPassword: document.getElementById('adConfirmPassword'),
  adPasswordHint: document.getElementById('adPasswordHint'),
  submitAuthorDetailsBtn: document.getElementById('submitAuthorDetailsBtn'),

  // Payment Management DOM
  openRecordPaymentBtn: document.getElementById('openRecordPaymentBtn'),
  exportExcelBtn: document.getElementById('exportExcelBtn'),
  exportPdfBtn: document.getElementById('exportPdfBtn'),
  printPaymentsBtn: document.getElementById('printPaymentsBtn'),
  pmPrintMeta: document.getElementById('pmPrintMeta'),

  pmTotalAuthors: document.getElementById('pmTotalAuthors'),
  pmTotalPaidAuthors: document.getElementById('pmTotalPaidAuthors'),
  pmTotalPendingAuthors: document.getElementById('pmTotalPendingAuthors'),
  pmTotalPartialAuthors: document.getElementById('pmTotalPartialAuthors'),
  pmTotalPaymentAmount: document.getElementById('pmTotalPaymentAmount'),
  pmTotalCollectedAmount: document.getElementById('pmTotalCollectedAmount'),
  pmRemainingPaymentAmount: document.getElementById('pmRemainingPaymentAmount'),

  pmSearchInput: document.getElementById('pmSearchInput'),
  pmClearSearchBtn: document.getElementById('pmClearSearchBtn'),
  pmStatusFilter: document.getElementById('pmStatusFilter'),
  pmDateFilter: document.getElementById('pmDateFilter'),
  pmResetFiltersBtn: document.getElementById('pmResetFiltersBtn'),
  pmLoadingBar: document.getElementById('pmLoadingBar'),
  pmTableBanner: document.getElementById('pmTableBanner'),
  pmTableBody: document.getElementById('pmTableBody'),

  pmPaginationInfo: document.getElementById('pmPaginationInfo'),
  pmPageSizeSelect: document.getElementById('pmPageSizeSelect'),
  pmPrevPageBtn: document.getElementById('pmPrevPageBtn'),
  pmPageIndicator: document.getElementById('pmPageIndicator'),
  pmNextPageBtn: document.getElementById('pmNextPageBtn'),

  // Conference Dashboard DOM
  searchInput: document.getElementById('searchInput'),
  clearSearchBtn: document.getElementById('clearSearchBtn'),
  addConferenceBtn: document.getElementById('addConferenceBtn'),
  refreshBtn: document.getElementById('refreshBtn'),
  confFilterChips: document.querySelectorAll('.chip-btn[data-filter]'),
  navCountAll: document.getElementById('navCountAll'),
  navCountAcceptance: document.getElementById('navCountAcceptance'),
  navCountIeee: document.getElementById('navCountIeee'),
  navCountScopus: document.getElementById('navCountScopus'),
  statTotalConferences: document.getElementById('statTotalConferences'),
  statAcceptanceMail: document.getElementById('statAcceptanceMail'),
  statIeeePaper: document.getElementById('statIeeePaper'),
  statScopusIndexed: document.getElementById('statScopusIndexed'),
  recordsSummary: document.getElementById('recordsSummary'),
  tableBanner: document.getElementById('tableBanner'),
  tableBody: document.getElementById('conferenceTableBody'),

  // Reports / Settings DOM
  reportExcelBtn: document.getElementById('reportExcelBtn'),
  reportPdfBtn: document.getElementById('reportPdfBtn'),
  reportPrintBtn: document.getElementById('reportPrintBtn'),
  repTotalAuthors: document.getElementById('repTotalAuthors'),
  repPaidAuthors: document.getElementById('repPaidAuthors'),
  repPartialAuthors: document.getElementById('repPartialAuthors'),
  repPendingAuthors: document.getElementById('repPendingAuthors'),
  repTotalAmount: document.getElementById('repTotalAmount'),
  repCollectedAmount: document.getElementById('repCollectedAmount'),
  repRemainingAmount: document.getElementById('repRemainingAmount'),
  repConfTotal: document.getElementById('repConfTotal'),
  repConfAcceptance: document.getElementById('repConfAcceptance'),
  repConfIeee: document.getElementById('repConfIeee'),
  repConfScopus: document.getElementById('repConfScopus'),

  settingsPasswordForm: document.getElementById('settingsPasswordForm'),
  settingsPasswordHeading: document.getElementById('settingsPasswordHeading'),
  settingsPasswordAlert: document.getElementById('settingsPasswordAlert'),
  settingsAdminNameInput: document.getElementById('settingsAdminNameInput'),
  settingsAdminPhoneInput: document.getElementById('settingsAdminPhoneInput'),
  settingsCurrentPassGroup: document.getElementById('settingsCurrentPassGroup'),
  settingsCurrentPassInput: document.getElementById('settingsCurrentPassInput'),
  settingsNewPassInput: document.getElementById('settingsNewPassInput'),
  settingsConfirmPassInput: document.getElementById('settingsConfirmPassInput'),
  settingsSavePasswordBtn: document.getElementById('settingsSavePasswordBtn'),

  // Record Payment Modal
  recordPaymentModal: document.getElementById('recordPaymentModal'),
  closeRecordPaymentBtn: document.getElementById('closeRecordPaymentBtn'),
  cancelRecordPaymentBtn: document.getElementById('cancelRecordPaymentBtn'),
  recordPaymentForm: document.getElementById('recordPaymentForm'),
  rpErrorAlert: document.getElementById('rpErrorAlert'),
  rpAuthorSearch: document.getElementById('rpAuthorSearch'),
  rpAuthorSelect: document.getElementById('rpAuthorSelect'),
  rpAuthorName: document.getElementById('rpAuthorName'),
  rpTotalAmount: document.getElementById('rpTotalAmount'),
  rpPaymentAmount: document.getElementById('rpPaymentAmount'),
  rpPaymentDate: document.getElementById('rpPaymentDate'),
  rpPaymentMethod: document.getElementById('rpPaymentMethod'),
  rpTransactionId: document.getElementById('rpTransactionId'),
  rpGenerateTxnBtn: document.getElementById('rpGenerateTxnBtn'),
  rpRemarks: document.getElementById('rpRemarks'),
  submitRecordPaymentBtn: document.getElementById('submitRecordPaymentBtn'),

  // Update Payment Details Modal
  editPaymentModal: document.getElementById('editPaymentModal'),
  closeEditPaymentBtn: document.getElementById('closeEditPaymentBtn'),
  cancelEditPaymentBtn: document.getElementById('cancelEditPaymentBtn'),
  editPaymentForm: document.getElementById('editPaymentForm'),
  epAuthorDbId: document.getElementById('epAuthorDbId'),
  epErrorAlert: document.getElementById('epErrorAlert'),
  epAuthorName: document.getElementById('epAuthorName'),
  epTitleNoPdf: document.getElementById('epTitleNoPdf'),
  epTitleNoConf: document.getElementById('epTitleNoConf'),
  epTotalAmount: document.getElementById('epTotalAmount'),
  epPrevPaidAmount: document.getElementById('epPrevPaidAmount'),
  epNewPaymentAmount: document.getElementById('epNewPaymentAmount'),
  epPaymentDate: document.getElementById('epPaymentDate'),
  epPaymentMethod: document.getElementById('epPaymentMethod'),
  epPaymentStatus: document.getElementById('epPaymentStatus'),
  epRemarks: document.getElementById('epRemarks'),
  submitEditPaymentBtn: document.getElementById('submitEditPaymentBtn'),

  // Payment History Modal
  historyModal: document.getElementById('historyModal'),
  closeHistoryModalBtn: document.getElementById('closeHistoryModalBtn'),
  closeHistoryFooterBtn: document.getElementById('closeHistoryFooterBtn'),
  printHistoryBtn: document.getElementById('printHistoryBtn'),
  historyAuthorSubtitle: document.getElementById('historyAuthorSubtitle'),
  histTotalAmount: document.getElementById('histTotalAmount'),
  histPaidAmount: document.getElementById('histPaidAmount'),
  histPendingAmount: document.getElementById('histPendingAmount'),
  histStatusBadge: document.getElementById('histStatusBadge'),
  historyTableBody: document.getElementById('historyTableBody'),

  // Forgot Password Modal
  forgotPasswordModal: document.getElementById('forgotPasswordModal'),
  closeForgotPasswordBtn: document.getElementById('closeForgotPasswordBtn'),
  cancelForgotPasswordBtn: document.getElementById('cancelForgotPasswordBtn'),
  forgotPasswordForm: document.getElementById('forgotPasswordForm'),
  forgotPasswordAlert: document.getElementById('forgotPasswordAlert'),
  forgotPasswordSuccess: document.getElementById('forgotPasswordSuccess'),
  fpPhoneInput: document.getElementById('fpPhoneInput'),
  fpOtpStepGroup: document.getElementById('fpOtpStepGroup'),
  fpOtpInput: document.getElementById('fpOtpInput'),
  fpNewPasswordInput: document.getElementById('fpNewPasswordInput'),
  fpConfirmPasswordInput: document.getElementById('fpConfirmPasswordInput'),
  fpSendOtpBtn: document.getElementById('fpSendOtpBtn'),
  fpResetSubmitBtn: document.getElementById('fpResetSubmitBtn'),

  // Admin Login Modal
  adminLoginModal: document.getElementById('adminLoginModal'),
  adminLoginTitle: document.getElementById('adminLoginTitle'),
  adminLoginSubtitle: document.getElementById('adminLoginSubtitle'),
  closeAdminLoginBtn: document.getElementById('closeAdminLoginBtn'),
  cancelAdminLoginBtn: document.getElementById('cancelAdminLoginBtn'),
  adminLoginForm: document.getElementById('adminLoginForm'),
  adminLoginAlert: document.getElementById('adminLoginAlert'),
  adminPasscodeLabel: document.getElementById('adminPasscodeLabel'),
  adminPasscodeInput: document.getElementById('adminPasscodeInput'),
  adminConfirmPasscodeGroup: document.getElementById('adminConfirmPasscodeGroup'),
  adminConfirmPasscodeInput: document.getElementById('adminConfirmPasscodeInput'),
  submitAdminLoginBtn: document.getElementById('submitAdminLoginBtn'),
  togglePasswordBtns: document.querySelectorAll('.toggle-password-btn'),

  // Conference Modal
  conferenceModal: document.getElementById('conferenceModal'),
  modalTitle: document.getElementById('modalTitle'),
  closeModalBtn: document.getElementById('closeModalBtn'),
  cancelModalBtn: document.getElementById('cancelModalBtn'),
  conferenceForm: document.getElementById('conferenceForm'),
  formErrorAlert: document.getElementById('formErrorAlert'),
  saveConferenceBtn: document.getElementById('saveConferenceBtn'),
  conferenceId: document.getElementById('conferenceId'),
  conferenceName: document.getElementById('conferenceName'),
  conferenceDate: document.getElementById('conferenceDate'),
  titleNoPdf: document.getElementById('titleNoPdf'),
  titleNoConference: document.getElementById('titleNoConference'),
  paperTitle: document.getElementById('paperTitle'),
  authorName: document.getElementById('authorName'),
  paymentStatus: document.getElementById('paymentStatus'),
  acceptanceMailLink: document.getElementById('acceptanceMailLink'),
  certificateLink: document.getElementById('certificateLink'),
  ieeeXploreOnlineLink: document.getElementById('ieeeXploreOnlineLink'),
  ieeeXplorePdfLink: document.getElementById('ieeeXplorePdfLink'),
  indexedScopusLink: document.getElementById('indexedScopusLink'),

  // Delete Confirmation Modal
  deleteModal: document.getElementById('deleteModal'),
  closeDeleteModalBtn: document.getElementById('closeDeleteModalBtn'),
  cancelDeleteBtn: document.getElementById('cancelDeleteBtn'),
  confirmDeleteBtn: document.getElementById('confirmDeleteBtn'),
  deletePromptText: document.getElementById('deletePromptText'),
  deleteTargetName: document.getElementById('deleteTargetName'),
  deleteTargetTitle: document.getElementById('deleteTargetTitle'),

  toast: document.getElementById('toast')
};

/* ---------------- Core Helpers ---------------- */

function isValidHttpUrl(value) {
  if (!value) return false;
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

function formatCurrency(amount) {
  const num = Number(amount || 0);
  if (!Number.isFinite(num)) return '₹0.00';
  return `₹${num.toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  })}`;
}

function formatTableCurrency(amount) {
  const num = Number(amount || 0);
  if (!Number.isFinite(num) || num <= 0) return '-';
  return formatCurrency(num);
}

function formatDisplayDate(dateVal) {
  if (!dateVal) return '-';
  const parsed = new Date(dateVal);
  if (Number.isNaN(parsed.getTime())) return '-';
  return parsed.toLocaleDateString('en-IN', {
    year: 'numeric',
    month: 'short',
    day: '2-digit'
  });
}

function todayIsoDate() {
  return new Date().toISOString().slice(0, 10);
}

function generateClientTransactionId() {
  const datePart = todayIsoDate().replace(/-/g, '');
  const rand = Math.random().toString(16).slice(2, 8).toUpperCase();
  return `TXN-${datePart}-${rand}`;
}

function setApiStatus(status, label) {
  elements.apiStatusDot.className = `status-dot ${status}`;
  elements.apiStatusText.textContent = label;
}

function showToast(message, type = 'success') {
  if (state.toastTimer) clearTimeout(state.toastTimer);
  elements.toast.textContent = message;
  elements.toast.className = `toast toast-${type}`;
  state.toastTimer = setTimeout(() => {
    elements.toast.className = 'toast hidden';
  }, 3400);
}

function showAlert(el, message) {
  if (!message) {
    el.textContent = '';
    el.classList.add('hidden');
    return;
  }
  el.textContent = message;
  el.classList.remove('hidden');
}

function toggleSidebar(open) {
  elements.sidebar.classList.toggle('open', open);
  elements.sidebarBackdrop.classList.toggle('open', open);
}

async function apiRequest(url, options = {}) {
  const headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {})
  };
  if (state.adminToken) {
    headers['x-admin-token'] = state.adminToken;
  }

  const response = await fetch(url, { ...options, headers });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    if (response.status === 401 && state.adminAuthorized) {
      setAdminSession('');
    }
    throw new Error(payload.error || `Request failed with status ${response.status}`);
  }
  return payload;
}

/* ---------------- Admin Authorization ---------------- */

function setAdminSession(token) {
  state.adminToken = token || '';
  state.adminAuthorized = Boolean(token);
  sessionStorage.removeItem(ADMIN_TOKEN_STORAGE_KEY);
  updateAdminUi();
}

function resetPasswordVisibility(scope = document) {
  scope.querySelectorAll('.toggle-password-btn').forEach((btn) => {
    const targetInput = document.getElementById(btn.dataset.target);
    if (targetInput) {
      targetInput.type = 'password';
    }
    btn.textContent = 'Show';
    btn.setAttribute('aria-pressed', 'false');
    btn.setAttribute('aria-label', 'Show password');
  });
}

function configureAdminModalMode() {
  if (state.adminPasswordConfigured) {
    elements.adminLoginTitle.textContent = 'Admin Authorization';
    elements.adminLoginSubtitle.textContent =
      'Enter your admin password to access payment edits and admin actions.';
    elements.adminPasscodeLabel.innerHTML = 'Admin Password <span class="required">*</span>';
    elements.adminPasscodeInput.placeholder = 'Enter admin password';
    elements.adminPasscodeInput.autocomplete = 'current-password';
    elements.adminConfirmPasscodeGroup.classList.add('hidden');
    elements.adminConfirmPasscodeInput.required = false;
    elements.submitAdminLoginBtn.textContent = 'Authorize';
  } else {
    elements.adminLoginTitle.textContent = 'Set Admin Password';
    elements.adminLoginSubtitle.textContent =
      'Create an admin password before editing payments. This password is required for future edits.';
    elements.adminPasscodeLabel.innerHTML = 'New Admin Password <span class="required">*</span>';
    elements.adminPasscodeInput.placeholder = 'Create admin password (min 4 characters)';
    elements.adminPasscodeInput.autocomplete = 'new-password';
    elements.adminConfirmPasscodeGroup.classList.remove('hidden');
    elements.adminConfirmPasscodeInput.required = true;
    elements.submitAdminLoginBtn.textContent = 'Save Password & Continue';
  }
}

function enterDashboardShell() {
  state.portalAuthorized = true;
  elements.portalLoginScreen.classList.add('hidden');
  elements.appShell.classList.remove('hidden');
}

function exitDashboardToLogin(message = '') {
  state.portalToken = '';
  state.portalAuthorized = false;
  sessionStorage.removeItem(PORTAL_TOKEN_STORAGE_KEY);
  localStorage.removeItem(PORTAL_TOKEN_STORAGE_KEY);
  setAdminSession('');
  toggleSidebar(false);
  elements.appShell.classList.add('hidden');
  elements.portalLoginScreen.classList.remove('hidden');
  elements.portalPasswordInput.value = '';
  elements.portalConfirmPasswordInput.value = '';
  resetPasswordVisibility(elements.portalLoginScreen);
  showAlert(elements.portalLoginAlert, '');
  configurePortalLoginMode();
  if (message) {
    showToast(message);
  }
  elements.portalAdminNameInput.focus();
}

function configurePortalLoginMode() {
  const rememberedName = localStorage.getItem(PORTAL_REMEMBER_NAME_KEY);
  if (rememberedName && !elements.portalAdminNameInput.value) {
    elements.portalAdminNameInput.value = rememberedName;
    elements.portalRememberMe.checked = true;
  }

  if (state.adminPasswordConfigured) {
    elements.portalCardSubtitle.textContent = 'Admin Login';
    elements.portalConfirmPasswordGroup.classList.add('hidden');
    elements.portalConfirmPasswordInput.required = false;
    elements.portalRecoveryPhoneGroup.classList.add('hidden');
    elements.portalLoginSubmitBtn.querySelector('span').textContent = 'Login';
  } else {
    elements.portalCardSubtitle.textContent = 'Set Admin Credentials';
    elements.portalConfirmPasswordGroup.classList.remove('hidden');
    elements.portalConfirmPasswordInput.required = true;
    elements.portalRecoveryPhoneGroup.classList.remove('hidden');
    elements.portalLoginSubmitBtn.querySelector('span').textContent = 'Save & Login';
  }
}

async function handlePortalLoginSubmit(event) {
  event.preventDefault();
  showAlert(elements.portalLoginAlert, '');

  const admin_name = elements.portalAdminNameInput.value.trim();
  const passcode = elements.portalPasswordInput.value.trim();
  const remember = elements.portalRememberMe.checked;

  if (!admin_name) {
    showAlert(elements.portalLoginAlert, 'Please enter the Admin Name.');
    elements.portalAdminNameInput.focus();
    return;
  }
  if (!passcode) {
    showAlert(elements.portalLoginAlert, 'Please enter your Password.');
    elements.portalPasswordInput.focus();
    return;
  }

  elements.portalLoginSubmitBtn.disabled = true;
  elements.portalLoginSubmitBtn.querySelector('span').textContent = 'Signing in...';

  try {
    let res;
    if (!state.adminPasswordConfigured) {
      const confirmPass = elements.portalConfirmPasswordInput.value.trim();
      const admin_phone = elements.portalAdminPhoneInput.value.trim();
      if (passcode.length < 4) {
        showAlert(elements.portalLoginAlert, 'Admin Password must be at least 4 characters.');
        return;
      }
      if (passcode !== confirmPass) {
        showAlert(elements.portalLoginAlert, 'Password and Confirm Password do not match.');
        return;
      }
      res = await apiRequest(ADMIN_PASSWORD_ENDPOINT, {
        method: 'POST',
        body: JSON.stringify({
          admin_name,
          admin_phone,
          new_password: passcode,
          confirm_password: confirmPass
        })
      });
    } else {
      res = await apiRequest(ADMIN_LOGIN_ENDPOINT, {
        method: 'POST',
        body: JSON.stringify({ admin_name, passcode })
      });
    }

    state.adminPasswordConfigured = true;
    state.adminName = res.adminName || admin_name;
    state.portalToken = res.token || '';

    sessionStorage.setItem(PORTAL_TOKEN_STORAGE_KEY, state.portalToken);
    if (remember) {
      localStorage.setItem(PORTAL_TOKEN_STORAGE_KEY, state.portalToken);
      localStorage.setItem(PORTAL_REMEMBER_NAME_KEY, admin_name);
    } else {
      localStorage.removeItem(PORTAL_TOKEN_STORAGE_KEY);
      localStorage.removeItem(PORTAL_REMEMBER_NAME_KEY);
    }

    elements.portalPasswordInput.value = '';
    elements.portalConfirmPasswordInput.value = '';
    elements.portalAdminPhoneInput.value = '';
    resetPasswordVisibility(elements.portalLoginScreen);
    updateAdminUi();
    enterDashboardShell();

    const initialHash = window.location.hash.replace('#', '').toLowerCase();
    const safeInitialView = initialHash && initialHash !== 'payments' ? initialHash : 'dashboard';
    switchView(safeInitialView);
    loadConferences();
    showToast(`Welcome back, ${state.adminName}!`);
  } catch (err) {
    showAlert(elements.portalLoginAlert, err.message);
  } finally {
    elements.portalLoginSubmitBtn.disabled = false;
    configurePortalLoginMode();
  }
}

function updateAdminUi() {
  if (state.adminAuthorized) {
    elements.adminAuthStatusBtn.className = 'auth-pill auth-unlocked';
    elements.adminAuthLabel.textContent = 'Admin Authorized';
  } else {
    elements.adminAuthStatusBtn.className = 'auth-pill auth-locked';
    elements.adminAuthLabel.textContent = state.adminPasswordConfigured
      ? 'Admin Sign In'
      : 'Set Admin Password';
  }

  if (state.adminPasswordConfigured) {
    elements.settingsPasswordHeading.textContent = 'Admin Details';
    elements.settingsCurrentPassGroup.classList.remove('hidden');
    elements.settingsCurrentPassInput.required = true;
    elements.settingsSavePasswordBtn.textContent = 'Update Admin Details';
  } else {
    elements.settingsPasswordHeading.textContent = 'Set Admin Details';
    elements.settingsCurrentPassGroup.classList.add('hidden');
    elements.settingsCurrentPassInput.required = false;
    elements.settingsSavePasswordBtn.textContent = 'Save Admin Details';
  }
  if (elements.settingsAdminNameInput) {
    elements.settingsAdminNameInput.value = state.adminAuthorized && state.adminName ? state.adminName : '';
  }
  if (elements.settingsAdminPhoneInput) {
    elements.settingsAdminPhoneInput.value = state.adminAuthorized && state.adminPhone ? state.adminPhone : '';
  }
}

async function checkAdminStatus() {
  try {
    const statusHeaders = state.portalToken ? { 'x-admin-token': state.portalToken } : {};
    const res = await apiRequest(ADMIN_STATUS_ENDPOINT, { headers: statusHeaders });
    state.adminPasswordConfigured = Boolean(res.passwordConfigured);
    state.adminName = res.adminName || '';
    state.adminPhone = res.adminPhone || '';

    if (state.portalToken && res.authorized && res.passwordConfigured) {
      enterDashboardShell();
      const initialHash = window.location.hash.replace('#', '').toLowerCase();
      const safeInitialView =
        initialHash && initialHash !== 'payments' && initialHash !== 'settings'
          ? initialHash
          : 'dashboard';
      switchView(safeInitialView);
      loadConferences();
    } else if (state.portalToken && (!res.authorized || !res.passwordConfigured)) {
      exitDashboardToLogin();
    } else {
      configurePortalLoginMode();
    }
  } catch {
    configurePortalLoginMode();
  }
  updateAdminUi();
}

function openAdminLoginModal(onAuthorized = null) {
  state.pendingAdminAction = onAuthorized;
  showAlert(elements.adminLoginAlert, '');
  elements.adminLoginForm.reset();
  resetPasswordVisibility(elements.adminLoginModal);
  configureAdminModalMode();
  elements.adminLoginModal.classList.remove('hidden');
  elements.adminPasscodeInput.focus();
}

function closeAdminLoginModal() {
  state.pendingAdminAction = null;
  resetPasswordVisibility(elements.adminLoginModal);
  elements.adminLoginModal.classList.add('hidden');
}

function ensureAdminAuthorized(action) {
  if (state.adminAuthorized) {
    action();
    return;
  }
  openAdminLoginModal(action);
}

function promptAdminPassword(action) {
  setAdminSession('');
  openAdminLoginModal(action);
}

async function handleAdminLoginSubmit(event) {
  event.preventDefault();
  showAlert(elements.adminLoginAlert, '');
  const passcode = elements.adminPasscodeInput.value.trim();

  if (!state.adminPasswordConfigured) {
    const confirmPass = elements.adminConfirmPasscodeInput.value.trim();
    if (!passcode || passcode.length < 4) {
      showAlert(elements.adminLoginAlert, 'Admin password must be at least 4 characters.');
      return;
    }
    if (passcode !== confirmPass) {
      showAlert(elements.adminLoginAlert, 'New password and confirm password do not match.');
      return;
    }

    elements.submitAdminLoginBtn.disabled = true;
    elements.submitAdminLoginBtn.textContent = 'Saving...';

    try {
      const res = await apiRequest(ADMIN_PASSWORD_ENDPOINT, {
        method: 'POST',
        body: JSON.stringify({
          new_password: passcode,
          confirm_password: confirmPass
        })
      });
      state.adminPasswordConfigured = true;
      setAdminSession(res.token);
      const nextAction = state.pendingAdminAction;
      closeAdminLoginModal();
      showToast('Admin password saved and authorized.');
      if (typeof nextAction === 'function') {
        nextAction();
      }
    } catch (err) {
      showAlert(elements.adminLoginAlert, err.message);
    } finally {
      elements.submitAdminLoginBtn.disabled = false;
      configureAdminModalMode();
    }
    return;
  }

  if (!passcode) {
    showAlert(elements.adminLoginAlert, 'Please enter your admin password.');
    return;
  }

  elements.submitAdminLoginBtn.disabled = true;
  elements.submitAdminLoginBtn.textContent = 'Verifying...';

  try {
    const res = await apiRequest(ADMIN_LOGIN_ENDPOINT, {
      method: 'POST',
      body: JSON.stringify({ passcode })
    });
    state.adminPasswordConfigured = true;
    setAdminSession(res.token);
    const nextAction = state.pendingAdminAction;
    closeAdminLoginModal();
    showToast('Admin session authorized.');
    if (typeof nextAction === 'function') {
      nextAction();
    }
  } catch (err) {
    showAlert(elements.adminLoginAlert, err.message);
  } finally {
    elements.submitAdminLoginBtn.disabled = false;
    configureAdminModalMode();
  }
}

async function handleSettingsPasswordSubmit(event) {
  event.preventDefault();
  showAlert(elements.settingsPasswordAlert, '');

  const adminName = elements.settingsAdminNameInput.value.trim();
  const adminPhone = elements.settingsAdminPhoneInput.value.trim();
  const currentPassword = elements.settingsCurrentPassInput.value.trim();
  const newPassword = elements.settingsNewPassInput.value.trim();
  const confirmPassword = elements.settingsConfirmPassInput.value.trim();

  if (adminName && adminName.length < 2) {
    showAlert(elements.settingsPasswordAlert, 'Admin Name must be at least 2 characters.');
    return;
  }
  if (state.adminPasswordConfigured && !currentPassword) {
    showAlert(elements.settingsPasswordAlert, 'Please enter your current admin password.');
    return;
  }
  if (!newPassword || newPassword.length < 4) {
    showAlert(elements.settingsPasswordAlert, 'New admin password must be at least 4 characters.');
    return;
  }
  if (newPassword !== confirmPassword) {
    showAlert(elements.settingsPasswordAlert, 'New password and confirm password do not match.');
    return;
  }

  elements.settingsSavePasswordBtn.disabled = true;
  elements.settingsSavePasswordBtn.textContent = 'Saving...';

  try {
    const res = await apiRequest(ADMIN_PASSWORD_ENDPOINT, {
      method: 'POST',
      body: JSON.stringify({
        admin_name: adminName,
        admin_phone: adminPhone,
        current_password: currentPassword,
        new_password: newPassword,
        confirm_password: confirmPassword
      })
    });
    state.adminPasswordConfigured = true;
    state.adminName = res.adminName || adminName || state.adminName;
    if (adminPhone) state.adminPhone = adminPhone;
    elements.settingsPasswordForm.reset();
    resetPasswordVisibility(elements.settingsPasswordForm);
    setAdminSession('');
    updateAdminUi();
    switchView('dashboard');
    showToast(res.message || 'Admin credentials updated.');
  } catch (err) {
    showAlert(elements.settingsPasswordAlert, err.message);
  } finally {
    elements.settingsSavePasswordBtn.disabled = false;
    updateAdminUi();
  }
}

function openForgotPasswordModal() {
  showAlert(elements.forgotPasswordAlert, '');
  showAlert(elements.forgotPasswordSuccess, '');
  elements.forgotPasswordForm.reset();
  resetPasswordVisibility(elements.forgotPasswordModal);
  elements.fpOtpStepGroup.classList.add('hidden');
  elements.fpResetSubmitBtn.classList.add('hidden');
  elements.fpSendOtpBtn.classList.remove('hidden');
  elements.fpSendOtpBtn.textContent = 'Send OTP via SMS';
  elements.fpPhoneInput.readOnly = false;
  elements.fpPhoneInput.classList.remove('input-readonly');
  elements.forgotPasswordModal.classList.remove('hidden');
  elements.fpPhoneInput.focus();
}

function closeForgotPasswordModal() {
  resetPasswordVisibility(elements.forgotPasswordModal);
  elements.forgotPasswordModal.classList.add('hidden');
}

async function handleSendResetOtp() {
  showAlert(elements.forgotPasswordAlert, '');
  showAlert(elements.forgotPasswordSuccess, '');
  const phone_number = elements.fpPhoneInput.value.trim();
  if (!phone_number) {
    showAlert(elements.forgotPasswordAlert, 'Please enter your original Admin mobile number.');
    elements.fpPhoneInput.focus();
    return;
  }

  elements.fpSendOtpBtn.disabled = true;
  elements.fpSendOtpBtn.textContent = 'Sending SMS...';

  try {
    const res = await apiRequest(ADMIN_FORGOT_PASSWORD_ENDPOINT, {
      method: 'POST',
      body: JSON.stringify({ phone_number })
    });
    showAlert(
      elements.forgotPasswordSuccess,
      res.message || 'Verification OTP sent via SMS to your mobile number.'
    );
    elements.fpPhoneInput.readOnly = true;
    elements.fpPhoneInput.classList.add('input-readonly');
    elements.fpOtpStepGroup.classList.remove('hidden');
    elements.fpResetSubmitBtn.classList.remove('hidden');
    elements.fpSendOtpBtn.textContent = 'Resend OTP';
    elements.fpOtpInput.focus();
  } catch (err) {
    showAlert(elements.forgotPasswordAlert, err.message);
    elements.fpSendOtpBtn.textContent = 'Send OTP via SMS';
  } finally {
    elements.fpSendOtpBtn.disabled = false;
  }
}

async function handleResetPasswordSubmit(event) {
  event.preventDefault();
  showAlert(elements.forgotPasswordAlert, '');

  const phone_number = elements.fpPhoneInput.value.trim();
  const otp = elements.fpOtpInput.value.trim();
  const new_password = elements.fpNewPasswordInput.value.trim();
  const confirm_password = elements.fpConfirmPasswordInput.value.trim();

  if (!/^\d{6}$/.test(otp)) {
    showAlert(elements.forgotPasswordAlert, 'Please enter the 6-digit SMS OTP.');
    elements.fpOtpInput.focus();
    return;
  }
  if (!new_password || new_password.length < 4) {
    showAlert(elements.forgotPasswordAlert, 'New password must be at least 4 characters.');
    elements.fpNewPasswordInput.focus();
    return;
  }
  if (new_password !== confirm_password) {
    showAlert(elements.forgotPasswordAlert, 'New password and confirm password do not match.');
    elements.fpConfirmPasswordInput.focus();
    return;
  }

  elements.fpResetSubmitBtn.disabled = true;
  elements.fpResetSubmitBtn.textContent = 'Resetting...';

  try {
    const res = await apiRequest(ADMIN_RESET_PASSWORD_ENDPOINT, {
      method: 'POST',
      body: JSON.stringify({ phone_number, otp, new_password, confirm_password })
    });
    closeForgotPasswordModal();
    showToast(res.message || 'Admin password reset successfully.');
  } catch (err) {
    showAlert(elements.forgotPasswordAlert, err.message);
  } finally {
    elements.fpResetSubmitBtn.disabled = false;
    elements.fpResetSubmitBtn.textContent = 'Verify & Reset Password';
  }
}

/* ---------------- Navigation / Views ---------------- */

function switchView(viewName) {
  const validViews = ['dashboard', 'authors', 'payments', 'reports', 'settings'];
  const target = validViews.includes(viewName) ? viewName : 'dashboard';

  if (target === 'settings' && !state.adminAuthorized) {
    toggleSidebar(false);
    promptAdminPassword(() => switchView('settings'));
    return;
  }

  if (target !== 'settings' && state.adminAuthorized) {
    setAdminSession('');
  }

  state.currentView = target;

  elements.navItems.forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.view === target);
  });

  elements.viewPayments.classList.toggle('hidden', target !== 'payments');
  elements.viewDashboard.classList.toggle('hidden', target !== 'dashboard');
  elements.viewAuthorDetails.classList.toggle('hidden', target !== 'authors');
  elements.viewReports.classList.toggle('hidden', target !== 'reports');
  elements.viewSettings.classList.toggle('hidden', target !== 'settings');

  const labels = {
    dashboard: 'AuthorHub / Dashboard (Conferences)',
    authors: 'AuthorHub / Author Details',
    payments: 'AuthorHub / Payment Management',
    reports: 'AuthorHub / Reports',
    settings: 'AuthorHub / Settings'
  };
  elements.topbarBreadcrumb.textContent = labels[target];

  if (window.location.hash !== `#${target}`) {
    window.history.replaceState(null, '', `#${target}`);
  }

  toggleSidebar(false);

  if (target === 'payments') {
    loadPayments();
  } else if (target === 'dashboard') {
    loadConferences();
  } else if (target === 'authors') {
    loadAuthorDetails();
  } else if (target === 'reports') {
    refreshReportsView();
  }
}

/* ---------------- Author Details Module ---------------- */

function renderAuthorDetailsTable(authors) {
  elements.adTableBody.innerHTML = '';
  elements.adSummary.textContent = `${authors.length} author(s)`;

  if (!authors.length) {
    const tr = document.createElement('tr');
    const td = document.createElement('td');
    td.colSpan = 5;
    td.className = 'empty-cell';
    td.textContent = state.adSearch
      ? 'No conference authors match your search.'
      : 'No conference authors found yet. Add a conference record first.';
    tr.appendChild(td);
    elements.adTableBody.appendChild(tr);
    return;
  }

  const fragment = document.createDocumentFragment();
  authors.forEach((author, index) => {
    const tr = document.createElement('tr');

    const snoTd = document.createElement('td');
    snoTd.className = 'col-sno';
    snoTd.textContent = String(index + 1);
    tr.appendChild(snoTd);

    const nameTd = document.createElement('td');
    nameTd.className = 'cell-strong';
    nameTd.textContent = author.author_name;
    tr.appendChild(nameTd);

    const emailTd = document.createElement('td');
    if (author.email) {
      emailTd.textContent = author.email;
    } else {
      emailTd.textContent = '-';
      emailTd.className = 'cell-muted';
    }
    tr.appendChild(emailTd);

    const pwTd = document.createElement('td');
    const pwBadge = document.createElement('span');
    pwBadge.className = author.password_set
      ? 'pm-status-badge pm-badge-paid'
      : 'pm-status-badge pm-badge-pending';
    pwBadge.textContent = author.password_set ? 'SET BY USER' : 'NOT SET';
    pwTd.appendChild(pwBadge);
    tr.appendChild(pwTd);

    const actTd = document.createElement('td');
    const editBtn = document.createElement('button');
    editBtn.type = 'button';
    editBtn.className = 'action-btn action-edit';
    editBtn.textContent = author.email || author.password_set ? 'Edit Details' : 'Set Details';
    editBtn.addEventListener('click', () => openAuthorDetailsModal(author));
    actTd.appendChild(editBtn);
    tr.appendChild(actTd);

    fragment.appendChild(tr);
  });

  elements.adTableBody.appendChild(fragment);
}

async function loadAuthorDetails() {
  showAlert(elements.adTableBanner, '');
  const params = new URLSearchParams();
  if (state.adSearch) params.set('search', state.adSearch);
  const qs = params.toString();
  const url = qs ? `${AUTHORS_ENDPOINT}?${qs}` : AUTHORS_ENDPOINT;

  try {
    const data = await apiRequest(url);
    const list = Array.isArray(data.authors) ? data.authors : [];
    if (!state.adSearch) {
      state.authors = list;
    }
    renderAuthorDetailsTable(list);
    setApiStatus('status-online', 'API & DB Connected');
  } catch (error) {
    setApiStatus('status-offline', 'API Unreachable');
    showAlert(elements.adTableBanner, `Unable to load author details: ${error.message}`);
  }
}

function openAuthorDetailsModal(author) {
  showAlert(elements.adErrorAlert, '');
  elements.authorDetailsForm.reset();
  resetPasswordVisibility(elements.authorDetailsModal);
  elements.adAuthorId.value = String(author.id);
  elements.adAuthorName.value = author.author_name || '';
  elements.adOriginalEmail.value = author.email || '';
  elements.adPassword.value = '';
  elements.adConfirmPassword.value = '';
  elements.adPasswordHint.textContent = author.password_set
    ? 'Password is already set. Leave blank to keep existing password, or enter a new password.'
    : 'Password can only be set by the user.';
  elements.authorDetailsModal.classList.remove('hidden');
  elements.adOriginalEmail.focus();
}

function closeAuthorDetailsModal() {
  resetPasswordVisibility(elements.authorDetailsModal);
  elements.authorDetailsModal.classList.add('hidden');
}

async function handleAuthorDetailsSubmit(event) {
  event.preventDefault();
  if (state.isSavingAuthorDetails) return;
  showAlert(elements.adErrorAlert, '');

  const authorId = Number(elements.adAuthorId.value);
  const email = elements.adOriginalEmail.value.trim();
  const password = elements.adPassword.value.trim();
  const confirm_password = elements.adConfirmPassword.value.trim();

  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    showAlert(elements.adErrorAlert, 'Please enter a valid original email ID.');
    return;
  }
  if (password) {
    if (password.length < 4) {
      showAlert(elements.adErrorAlert, 'Password must be at least 4 characters.');
      return;
    }
    if (password !== confirm_password) {
      showAlert(elements.adErrorAlert, 'Password and confirm password do not match.');
      return;
    }
  }

  state.isSavingAuthorDetails = true;
  elements.submitAuthorDetailsBtn.disabled = true;
  elements.submitAuthorDetailsBtn.textContent = 'Saving...';

  try {
    const res = await apiRequest(`${AUTHORS_ENDPOINT}/${authorId}/details`, {
      method: 'PUT',
      body: JSON.stringify({ email, password, confirm_password })
    });
    closeAuthorDetailsModal();
    await loadAuthorDetails();
    showToast(res.message || 'Author details saved.');
  } catch (err) {
    showAlert(elements.adErrorAlert, err.message);
  } finally {
    state.isSavingAuthorDetails = false;
    elements.submitAuthorDetailsBtn.disabled = false;
    elements.submitAuthorDetailsBtn.textContent = 'Save Details';
  }
}

/* ---------------- Payment Status Badges (SVG + Color) ---------------- */

function createStatusSvg(status) {
  const svgNS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(svgNS, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '2.4');
  svg.setAttribute('aria-hidden', 'true');

  if (status === 'Paid') {
    const poly = document.createElementNS(svgNS, 'polyline');
    poly.setAttribute('points', '20 6 9 17 4 12');
    svg.appendChild(poly);
  } else if (status === 'Pending') {
    const circle = document.createElementNS(svgNS, 'circle');
    circle.setAttribute('cx', '12');
    circle.setAttribute('cy', '12');
    circle.setAttribute('r', '9');
    const poly = document.createElementNS(svgNS, 'polyline');
    poly.setAttribute('points', '12 7 12 12 15 14');
    svg.appendChild(circle);
    svg.appendChild(poly);
  } else {
    const p1 = document.createElementNS(svgNS, 'path');
    p1.setAttribute('d', 'M21.21 15.89A10 10 0 1 1 8 2.83');
    const p2 = document.createElementNS(svgNS, 'path');
    p2.setAttribute('d', 'M22 12A10 10 0 0 0 12 2v10z');
    svg.appendChild(p1);
    svg.appendChild(p2);
  }
  return svg;
}

function createPaymentStatusBadge(status) {
  const normalized = ['Paid', 'Pending', 'Partial'].includes(status) ? status : 'Pending';
  const span = document.createElement('span');
  span.className = `pm-status-badge pm-badge-${normalized.toLowerCase()}`;
  const descriptions = {
    Paid: 'Payment completed',
    Pending: 'No payment received',
    Partial: 'Some payment received, balance pending'
  };
  span.title = descriptions[normalized];
  span.appendChild(createStatusSvg(normalized));
  const label = document.createElement('span');
  label.textContent = normalized.toUpperCase();
  span.appendChild(label);
  return span;
}

/* ---------------- Payment Management Data & Rendering ---------------- */

function updatePaymentSummaryCards(summary) {
  const s = summary || {
    total_authors: 0,
    total_paid_authors: 0,
    total_pending_authors: 0,
    total_partial_authors: 0,
    total_payment_amount: 0,
    total_collected_amount: 0,
    remaining_payment_amount: 0
  };
  state.paymentSummary = s;

  elements.pmTotalAuthors.textContent = s.total_authors;
  elements.pmTotalPaidAuthors.textContent = s.total_paid_authors;
  elements.pmTotalPendingAuthors.textContent = s.total_pending_authors;
  elements.pmTotalPartialAuthors.textContent = s.total_partial_authors;
  elements.pmTotalPaymentAmount.textContent = formatTableCurrency(s.total_payment_amount);
  elements.pmTotalCollectedAmount.textContent = formatTableCurrency(s.total_collected_amount);
  elements.pmRemainingPaymentAmount.textContent = formatTableCurrency(s.remaining_payment_amount);

  if (state.currentView === 'reports') {
    refreshReportsView();
  }
}

function renderAuthorPaymentsTable() {
  elements.pmTableBody.innerHTML = '';

  const totalItems = state.payments.length;
  const pageSize = state.pmPageSize;
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  if (state.pmPage > totalPages) state.pmPage = totalPages;

  const startIdx = (state.pmPage - 1) * pageSize;
  const pageRows = state.payments.slice(startIdx, startIdx + pageSize);

  if (totalItems === 0) {
    const tr = document.createElement('tr');
    const td = document.createElement('td');
    td.colSpan = 11;
    td.className = 'empty-cell';
    td.textContent =
      state.pmSearch || state.pmStatus || state.pmDate
        ? 'No author payment records match your search or filters.'
        : 'No authors registered yet.';
    tr.appendChild(td);
    elements.pmTableBody.appendChild(tr);

    elements.pmPaginationInfo.textContent = 'Showing 0 records';
    elements.pmPageIndicator.textContent = 'Page 1 of 1';
    elements.pmPrevPageBtn.disabled = true;
    elements.pmNextPageBtn.disabled = true;
    return;
  }

  const fragment = document.createDocumentFragment();

  pageRows.forEach((record, index) => {
    const tr = document.createElement('tr');

    // 1. S.No
    const snoTd = document.createElement('td');
    snoTd.className = 'col-sno';
    snoTd.textContent = String(startIdx + index + 1);
    tr.appendChild(snoTd);

    // 2. Author Name
    const nameTd = document.createElement('td');
    nameTd.className = 'cell-strong';
    nameTd.textContent = record.author_name;
    tr.appendChild(nameTd);

    // 3. Title (No)
    const titlePdfTd = document.createElement('td');
    if (record.title_no_pdf) {
      titlePdfTd.textContent = record.title_no_pdf;
    } else {
      titlePdfTd.textContent = '-';
      titlePdfTd.className = 'cell-muted';
    }
    tr.appendChild(titlePdfTd);

    // 4. Title (Conference)
    const titleConfTd = document.createElement('td');
    if (record.title_no_conference) {
      titleConfTd.textContent = record.title_no_conference;
    } else {
      titleConfTd.textContent = '-';
      titleConfTd.className = 'cell-muted';
    }
    tr.appendChild(titleConfTd);

    // 5. Email
    const emailTd = document.createElement('td');
    if (record.email) {
      emailTd.textContent = record.email;
    } else {
      emailTd.textContent = '-';
      emailTd.className = 'cell-muted';
    }
    tr.appendChild(emailTd);

    // 5. Total Amount
    const totalTd = document.createElement('td');
    totalTd.className = 'col-amount';
    const totalVal = formatTableCurrency(record.total_amount);
    totalTd.textContent = totalVal;
    if (totalVal === '-') totalTd.classList.add('cell-muted');
    tr.appendChild(totalTd);

    // 6. Paid Amount
    const paidTd = document.createElement('td');
    paidTd.className = 'col-amount';
    const paidVal = formatTableCurrency(record.paid_amount);
    paidTd.textContent = paidVal;
    if (paidVal === '-') paidTd.classList.add('cell-muted');
    tr.appendChild(paidTd);

    // 7. Pending Amount
    const pendTd = document.createElement('td');
    pendTd.className = 'col-amount';
    const pendVal = formatTableCurrency(record.pending_amount);
    pendTd.textContent = pendVal;
    if (pendVal === '-') pendTd.classList.add('cell-muted');
    tr.appendChild(pendTd);

    // 8. Payment Status
    const statusTd = document.createElement('td');
    statusTd.appendChild(createPaymentStatusBadge(record.payment_status));
    tr.appendChild(statusTd);

    // 9. Last Payment Date
    const dateTd = document.createElement('td');
    dateTd.textContent = formatDisplayDate(record.last_payment_date);
    if (!record.last_payment_date) dateTd.className = 'cell-muted';
    tr.appendChild(dateTd);

    // 10. Actions (History, Edit, Delete)
    const actionsTd = document.createElement('td');
    const actionsWrap = document.createElement('div');
    actionsWrap.className = 'row-actions';

    const histBtn = document.createElement('button');
    histBtn.type = 'button';
    histBtn.className = 'action-btn action-history';
    histBtn.textContent = 'History';
    histBtn.addEventListener('click', () => openHistoryModal(record.author_id));

    const editBtn = document.createElement('button');
    editBtn.type = 'button';
    editBtn.className = 'action-btn action-edit';
    editBtn.textContent = 'Edit';
    editBtn.addEventListener('click', () =>
      promptAdminPassword(() => openEditPaymentModal(record.author_id))
    );

    const delBtn = document.createElement('button');
    delBtn.type = 'button';
    delBtn.className = 'action-btn action-delete';
    delBtn.textContent = 'Delete';
    delBtn.addEventListener('click', () =>
      ensureAdminAuthorized(() => openDeleteAuthorPaymentsModal(record))
    );

    actionsWrap.appendChild(histBtn);
    actionsWrap.appendChild(editBtn);
    actionsWrap.appendChild(delBtn);
    actionsTd.appendChild(actionsWrap);
    tr.appendChild(actionsTd);

    fragment.appendChild(tr);
  });

  elements.pmTableBody.appendChild(fragment);

  const endIdx = Math.min(startIdx + pageRows.length, totalItems);
  elements.pmPaginationInfo.textContent = `Showing ${startIdx + 1}–${endIdx} of ${totalItems} authors`;
  elements.pmPageIndicator.textContent = `Page ${state.pmPage} of ${totalPages}`;
  elements.pmPrevPageBtn.disabled = state.pmPage <= 1;
  elements.pmNextPageBtn.disabled = state.pmPage >= totalPages;
}

async function loadPayments() {
  showAlert(elements.pmTableBanner, '');
  elements.pmLoadingBar.classList.remove('hidden');

  const params = new URLSearchParams();
  if (state.pmSearch) params.set('search', state.pmSearch);
  if (state.pmStatus) params.set('status', state.pmStatus);
  if (state.pmDate) params.set('date', state.pmDate);

  const qs = params.toString();
  const url = qs ? `${PAYMENTS_ENDPOINT}?${qs}` : PAYMENTS_ENDPOINT;

  try {
    const data = await apiRequest(url);
    state.payments = Array.isArray(data.payments) ? data.payments : [];
    updatePaymentSummaryCards(data.summary);
    renderAuthorPaymentsTable();
    setApiStatus('status-online', 'API & DB Connected');
  } catch (error) {
    setApiStatus('status-offline', 'API Unreachable');
    showAlert(elements.pmTableBanner, `Unable to load payment records: ${error.message}`);
    elements.pmTableBody.innerHTML = '';
    const tr = document.createElement('tr');
    const td = document.createElement('td');
    td.colSpan = 11;
    td.className = 'empty-cell';
    td.textContent = 'Could not load author payment records.';
    tr.appendChild(td);
    elements.pmTableBody.appendChild(tr);
  } finally {
    elements.pmLoadingBar.classList.add('hidden');
  }
}

/* ---------------- Record Payment Modal ---------------- */

async function loadAuthorsList() {
  const data = await apiRequest(AUTHORS_ENDPOINT);
  state.authors = Array.isArray(data.authors) ? data.authors : [];
  return state.authors;
}

function populateRecordPaymentAuthorSelect(filterText = '') {
  const term = filterText.trim().toLowerCase();
  const currentSelected = elements.rpAuthorSelect.value;
  elements.rpAuthorSelect.innerHTML = '';

  const placeholder = document.createElement('option');
  placeholder.value = '';
  placeholder.textContent = '-- Select an author --';
  elements.rpAuthorSelect.appendChild(placeholder);

  const filtered = state.authors.filter((a) => {
    if (!term) return true;
    return (
      a.author_name.toLowerCase().includes(term) ||
      (a.title_no_pdf || '').toLowerCase().includes(term) ||
      (a.title_no_conference || '').toLowerCase().includes(term) ||
      (a.email || '').toLowerCase().includes(term)
    );
  });

  filtered.forEach((a) => {
    const opt = document.createElement('option');
    opt.value = String(a.id);
    const labelSuffix = a.title_no_conference || a.title_no_pdf;
    opt.textContent = labelSuffix ? `${a.author_name} (${labelSuffix})` : a.author_name;
    elements.rpAuthorSelect.appendChild(opt);
  });

  if (currentSelected && filtered.some((a) => String(a.id) === currentSelected)) {
    elements.rpAuthorSelect.value = currentSelected;
  } else if (term && filtered.length === 1) {
    elements.rpAuthorSelect.value = String(filtered[0].id);
    syncSelectedRecordPaymentAuthor();
  }
}

function syncSelectedRecordPaymentAuthor() {
  const id = Number(elements.rpAuthorSelect.value);
  const author = state.authors.find((a) => a.id === id);
  if (!author) {
    elements.rpAuthorName.value = '';
    elements.rpTotalAmount.value = '';
    return;
  }
  elements.rpAuthorName.value = author.author_name;
  elements.rpTotalAmount.value =
    Number(author.total_amount) > 0 ? Number(author.total_amount).toFixed(2) : '';
}

async function openRecordPaymentModal() {
  showAlert(elements.rpErrorAlert, '');
  elements.recordPaymentForm.reset();
  elements.rpPaymentDate.value = todayIsoDate();
  elements.rpTransactionId.value = '';
  elements.recordPaymentModal.classList.remove('hidden');

  try {
    await loadAuthorsList();
    populateRecordPaymentAuthorSelect('');
  } catch (err) {
    showAlert(elements.rpErrorAlert, `Failed to load authors: ${err.message}`);
  }
  elements.rpAuthorSearch.focus();
}

function closeRecordPaymentModal() {
  elements.recordPaymentModal.classList.add('hidden');
}

async function handleRecordPaymentSubmit(event) {
  event.preventDefault();
  if (state.isSubmittingPayment) return;
  showAlert(elements.rpErrorAlert, '');

  const author_id = Number(elements.rpAuthorSelect.value);
  const total_amount = elements.rpTotalAmount.value.trim();
  const payment_amount = Number(elements.rpPaymentAmount.value);
  const payment_date = elements.rpPaymentDate.value;
  const payment_method = elements.rpPaymentMethod.value;
  const transaction_id = elements.rpTransactionId.value.trim();
  const remarks = elements.rpRemarks.value.trim();

  if (!author_id) {
    showAlert(elements.rpErrorAlert, 'Please select an author.');
    return;
  }
  if (!Number.isFinite(payment_amount) || payment_amount <= 0) {
    showAlert(elements.rpErrorAlert, 'Payment Amount must be greater than 0.');
    return;
  }
  if (!payment_date) {
    showAlert(elements.rpErrorAlert, 'Payment Date is required.');
    return;
  }
  if (!transaction_id) {
    showAlert(elements.rpErrorAlert, 'Transaction ID is required.');
    return;
  }

  state.isSubmittingPayment = true;
  elements.submitRecordPaymentBtn.disabled = true;
  elements.submitRecordPaymentBtn.textContent = 'Saving...';

  try {
    const res = await apiRequest(PAYMENTS_ENDPOINT, {
      method: 'POST',
      body: JSON.stringify({
        author_id,
        total_amount: total_amount === '' ? null : Number(total_amount),
        payment_amount,
        payment_date,
        payment_method,
        transaction_id,
        remarks
      })
    });

    closeRecordPaymentModal();
    await loadPayments();
    showToast(res.message || 'Payment recorded successfully.');
  } catch (err) {
    showAlert(elements.rpErrorAlert, err.message);
  } finally {
    state.isSubmittingPayment = false;
    elements.submitRecordPaymentBtn.disabled = false;
    elements.submitRecordPaymentBtn.textContent = 'Save Payment';
  }
}

/* ---------------- Update Payment Details Modal ---------------- */

async function openEditPaymentModal(authorId) {
  showAlert(elements.epErrorAlert, '');
  elements.editPaymentForm.reset();
  elements.epAuthorDbId.value = String(authorId);
  elements.editPaymentModal.classList.remove('hidden');

  try {
    const res = await apiRequest(`${PAYMENTS_ENDPOINT}/${authorId}`);
    const p = res.payment;
    elements.epAuthorName.value = p.author_name;
    elements.epTitleNoPdf.value = p.title_no_pdf || '-';
    elements.epTitleNoConf.value = p.title_no_conference || '-';
    elements.epTotalAmount.value =
      Number(p.total_amount) > 0 ? Number(p.total_amount).toFixed(2) : '';
    elements.epPrevPaidAmount.value =
      Number(p.paid_amount) > 0 ? Number(p.paid_amount).toFixed(2) : '';
    elements.epNewPaymentAmount.value = '';
    elements.epPaymentDate.value = todayIsoDate();
    elements.epPaymentMethod.value = 'UPI';
    elements.epPaymentStatus.value = p.payment_status || 'Pending';
    elements.epRemarks.value = '';
  } catch (err) {
    showAlert(elements.epErrorAlert, err.message);
  }
}

function closeEditPaymentModal() {
  elements.editPaymentModal.classList.add('hidden');
  setAdminSession('');
}

function previewEditPaymentStatus() {
  const total = Number(elements.epTotalAmount.value || 0);
  const prevPaid = Number(elements.epPrevPaidAmount.value || 0);
  const newPay = Number(elements.epNewPaymentAmount.value || 0);
  const combined = prevPaid + Math.max(0, newPay);

  if (total > 0 && combined >= total) {
    elements.epPaymentStatus.value = 'Paid';
  } else if (combined <= 0) {
    elements.epPaymentStatus.value = 'Pending';
  } else {
    elements.epPaymentStatus.value = 'Partial';
  }
}

async function handleEditPaymentSubmit(event) {
  event.preventDefault();
  if (state.isSubmittingPayment) return;
  showAlert(elements.epErrorAlert, '');

  const authorId = Number(elements.epAuthorDbId.value);
  const payment_status = elements.epPaymentStatus.value;
  const isStatusOnlyLocked = elements.epTotalAmount.disabled;

  let payload;
  if (isStatusOnlyLocked) {
    payload = {
      status_only: true,
      payment_status
    };
  } else {
    const total_amount = Number(elements.epTotalAmount.value);
    const new_payment_amount = Number(elements.epNewPaymentAmount.value || 0);
    const payment_date = elements.epPaymentDate.value || todayIsoDate();
    const payment_method = elements.epPaymentMethod.value;
    const remarks = elements.epRemarks.value.trim();

    if (!Number.isFinite(total_amount) || total_amount < 0) {
      showAlert(elements.epErrorAlert, 'Total Amount must be a valid non-negative number.');
      return;
    }
    if (!Number.isFinite(new_payment_amount) || new_payment_amount < 0) {
      showAlert(elements.epErrorAlert, 'New Payment Amount must be a valid non-negative number.');
      return;
    }

    payload = {
      total_amount,
      new_payment_amount,
      payment_date,
      payment_method,
      payment_status,
      remarks
    };
  }

  state.isSubmittingPayment = true;
  elements.submitEditPaymentBtn.disabled = true;
  elements.submitEditPaymentBtn.textContent = 'Updating...';

  try {
    const res = await apiRequest(`${PAYMENTS_ENDPOINT}/${authorId}`, {
      method: 'PUT',
      body: JSON.stringify(payload)
    });

    closeEditPaymentModal();
    await loadPayments();
    showToast(res.message || 'Payment details updated.');
  } catch (err) {
    showAlert(elements.epErrorAlert, err.message);
  } finally {
    state.isSubmittingPayment = false;
    elements.submitEditPaymentBtn.disabled = false;
    elements.submitEditPaymentBtn.textContent = 'Update Payment';
  }
}

/* ---------------- Payment History Modal ---------------- */

async function openHistoryModal(authorId) {
  state.activeHistoryAuthorId = authorId;
  elements.historyTableBody.innerHTML =
    '<tr><td colspan="7" class="empty-cell">Loading payment history...</td></tr>';
  elements.historyModal.classList.remove('hidden');

  try {
    const res = await apiRequest(`${PAYMENTS_ENDPOINT}/${authorId}/history`);
    const { author, history } = res;

    const infoParts = [author.author_name];
    if (author.title_no_pdf) infoParts.push(`Title (No): ${author.title_no_pdf}`);
    if (author.title_no_conference) infoParts.push(`Title (Conference): ${author.title_no_conference}`);
    if (author.email) infoParts.push(author.email);
    elements.historyAuthorSubtitle.textContent = infoParts.join(' • ');
    elements.histTotalAmount.textContent = formatCurrency(author.total_amount);
    elements.histPaidAmount.textContent = formatCurrency(author.paid_amount);
    elements.histPendingAmount.textContent = formatCurrency(author.pending_amount);
    elements.histStatusBadge.innerHTML = '';
    elements.histStatusBadge.appendChild(createPaymentStatusBadge(author.payment_status));

    elements.historyTableBody.innerHTML = '';
    if (!history.length) {
      elements.historyTableBody.innerHTML =
        '<tr><td colspan="7" class="empty-cell">No payment transactions recorded for this author yet.</td></tr>';
      return;
    }

    const fragment = document.createDocumentFragment();
    history.forEach((txn) => {
      const tr = document.createElement('tr');

      const dateTd = document.createElement('td');
      dateTd.textContent = formatDisplayDate(txn.payment_date);
      tr.appendChild(dateTd);

      const txnTd = document.createElement('td');
      const code = document.createElement('span');
      code.className = 'code-tag';
      code.textContent = txn.transaction_id;
      txnTd.appendChild(code);
      tr.appendChild(txnTd);

      const amtTd = document.createElement('td');
      amtTd.className = 'col-amount cell-strong';
      amtTd.textContent = formatCurrency(txn.payment_amount);
      tr.appendChild(amtTd);

      const methodTd = document.createElement('td');
      methodTd.textContent = txn.payment_method;
      tr.appendChild(methodTd);

      const statusTd = document.createElement('td');
      statusTd.appendChild(createPaymentStatusBadge(txn.payment_status));
      tr.appendChild(statusTd);

      const remTd = document.createElement('td');
      remTd.textContent = txn.remarks || '-';
      if (!txn.remarks) remTd.className = 'cell-muted';
      tr.appendChild(remTd);

      const actTd = document.createElement('td');
      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'action-btn action-delete';
      delBtn.textContent = 'Delete';
      delBtn.addEventListener('click', () =>
        ensureAdminAuthorized(() => openDeleteTransactionModal(txn, author.author_name))
      );
      actTd.appendChild(delBtn);
      tr.appendChild(actTd);

      fragment.appendChild(tr);
    });
    elements.historyTableBody.appendChild(fragment);
  } catch (err) {
    elements.historyTableBody.innerHTML = '';
    const tr = document.createElement('tr');
    const td = document.createElement('td');
    td.colSpan = 7;
    td.className = 'empty-cell';
    td.textContent = `Failed to load history: ${err.message}`;
    tr.appendChild(td);
    elements.historyTableBody.appendChild(tr);
  }
}

function closeHistoryModal() {
  state.activeHistoryAuthorId = null;
  elements.historyModal.classList.add('hidden');
}

/* ---------------- Reports, Export Excel, Export PDF & Print ---------------- */

async function refreshReportsView() {
  if (!state.paymentSummary) {
    try {
      const res = await apiRequest(`${PAYMENTS_ENDPOINT}/summary`);
      state.paymentSummary = res.summary;
    } catch {
      // Ignore error
    }
  }
  if (!state.conferenceStats) {
    try {
      const res = await apiRequest(CONFERENCES_ENDPOINT);
      state.conferenceStats = res.stats;
    } catch {
      // Ignore error
    }
  }

  const s = state.paymentSummary || {};
  elements.repTotalAuthors.textContent = s.total_authors || 0;
  elements.repPaidAuthors.textContent = s.total_paid_authors || 0;
  elements.repPartialAuthors.textContent = s.total_partial_authors || 0;
  elements.repPendingAuthors.textContent = s.total_pending_authors || 0;
  elements.repTotalAmount.textContent = formatTableCurrency(s.total_payment_amount || 0);
  elements.repCollectedAmount.textContent = formatTableCurrency(s.total_collected_amount || 0);
  elements.repRemainingAmount.textContent = formatTableCurrency(s.remaining_payment_amount || 0);

  const c = state.conferenceStats || {};
  elements.repConfTotal.textContent = c.total_conferences || 0;
  elements.repConfAcceptance.textContent = c.acceptance_mail_count || 0;
  elements.repConfIeee.textContent = c.ieee_paper_count || 0;
  elements.repConfScopus.textContent = c.scopus_indexed_count || 0;
}

function escapeCsvCell(value) {
  const str = String(value ?? '');
  return `"${str.replace(/"/g, '""')}"`;
}

function exportPaymentsToExcel() {
  if (!state.payments.length) {
    showToast('No payment records available to export.', 'error');
    return;
  }

  const headers = [
    'S.No',
    'Author Name',
    'Title (No)',
    'Title (Conference)',
    'Email',
    'Total Amount',
    'Paid Amount',
    'Pending Amount',
    'Payment Status',
    'Last Payment Date'
  ];

  const rows = state.payments.map((r, idx) => [
    idx + 1,
    r.author_name,
    r.title_no_pdf || '-',
    r.title_no_conference || '-',
    r.email || '',
    Number(r.total_amount || 0) > 0 ? Number(r.total_amount).toFixed(2) : '-',
    Number(r.paid_amount || 0) > 0 ? Number(r.paid_amount).toFixed(2) : '-',
    Number(r.pending_amount || 0) > 0 ? Number(r.pending_amount).toFixed(2) : '-',
    r.payment_status,
    r.last_payment_date ? formatDisplayDate(r.last_payment_date) : '-'
  ]);

  const csvContent =
    '\uFEFF' + [headers, ...rows].map((row) => row.map(escapeCsvCell).join(',')).join('\r\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `authorhub-payments-${todayIsoDate()}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
  showToast('Payment report exported to Excel (CSV).');
}

function exportPaymentsToPdf() {
  if (!state.payments.length) {
    showToast('No payment records available to export.', 'error');
    return;
  }

  if (window.jspdf && typeof window.jspdf.jsPDF === 'function') {
    const doc = new window.jspdf.jsPDF({ orientation: 'landscape' });
    doc.setFontSize(16);
    doc.setTextColor(91, 33, 182);
    doc.text('AuthorHub — Payment Management Report', 14, 16);

    doc.setFontSize(10);
    doc.setTextColor(71, 85, 105);
    doc.text(`Generated on ${new Date().toLocaleString('en-IN')}`, 14, 23);

    const bodyRows = state.payments.map((r, idx) => [
      idx + 1,
      r.author_name,
      r.title_no_pdf || '-',
      r.title_no_conference || '-',
      r.email || '-',
      Number(r.total_amount || 0) > 0 ? `INR ${Number(r.total_amount).toFixed(2)}` : '-',
      Number(r.paid_amount || 0) > 0 ? `INR ${Number(r.paid_amount).toFixed(2)}` : '-',
      Number(r.pending_amount || 0) > 0 ? `INR ${Number(r.pending_amount).toFixed(2)}` : '-',
      r.payment_status,
      r.last_payment_date ? formatDisplayDate(r.last_payment_date) : '-'
    ]);

    if (typeof doc.autoTable === 'function') {
      doc.autoTable({
        startY: 28,
        head: [[
          'S.No',
          'Author Name',
          'Title (No)',
          'Title (Conference)',
          'Email',
          'Total Amount',
          'Paid Amount',
          'Pending Amount',
          'Status',
          'Last Payment Date'
        ]],
        body: bodyRows,
        headStyles: { fillColor: [109, 40, 217] },
        styles: { fontSize: 9 }
      });
    }

    doc.save(`authorhub-payments-${todayIsoDate()}.pdf`);
    showToast('Payment report exported to PDF.');
  } else {
    printPayments();
  }
}

function printPayments() {
  elements.pmPrintMeta.textContent = `Records: ${state.payments.length} | Printed on ${new Date().toLocaleString('en-IN')}`;
  window.print();
}

/* ---------------- Conference Dashboard Logic (Preserved) ---------------- */

function updateConferenceStats(stats) {
  const safeStats = stats || {
    total_conferences: 0,
    acceptance_mail_count: 0,
    ieee_paper_count: 0,
    scopus_indexed_count: 0
  };
  state.conferenceStats = safeStats;

  elements.statTotalConferences.textContent = safeStats.total_conferences;
  elements.statAcceptanceMail.textContent = safeStats.acceptance_mail_count;
  elements.statIeeePaper.textContent = safeStats.ieee_paper_count;
  elements.statScopusIndexed.textContent = safeStats.scopus_indexed_count;

  elements.navCountAll.textContent = safeStats.total_conferences;
  elements.navCountAcceptance.textContent = safeStats.acceptance_mail_count;
  elements.navCountIeee.textContent = safeStats.ieee_paper_count;
  elements.navCountScopus.textContent = safeStats.scopus_indexed_count;
}

function createTextCell(value, className = '') {
  const td = document.createElement('td');
  const trimmed = (value || '').trim();
  if (className) td.className = className;
  if (trimmed) {
    td.textContent = trimmed;
  } else {
    td.textContent = '-';
    td.classList.add('cell-muted');
  }
  return td;
}

function createLinkCell(urlValue, label) {
  const td = document.createElement('td');
  const trimmed = (urlValue || '').trim();

  if (isValidHttpUrl(trimmed)) {
    const anchor = document.createElement('a');
    anchor.href = trimmed;
    anchor.target = '_blank';
    anchor.rel = 'noopener noreferrer';
    anchor.className = 'view-link';
    anchor.title = `${label}: ${trimmed}`;
    anchor.textContent = 'View Link';
    td.appendChild(anchor);
  } else {
    td.textContent = '-';
    td.classList.add('cell-muted');
  }
  return td;
}

function applyPaymentSelectStyle(selectEl, status) {
  const normalized = (status || 'Pending').toLowerCase();
  selectEl.className = `payment-select payment-${normalized}`;
}

async function navigateToPaymentManagementForConference(record, updatedStatus = null) {
  let syncedAuthors = [];
  try {
    const syncRes = await apiRequest(`${CONFERENCES_ENDPOINT}/${record.id}/sync-payment`, {
      method: 'POST'
    });
    syncedAuthors = Array.isArray(syncRes.synced_authors) ? syncRes.synced_authors : [];
  } catch {
    // Proceed to Payment Management view even if sync fallback hits an error
  }

  state.pmStatus = '';
  state.pmDate = '';
  state.pmPage = 1;
  elements.pmStatusFilter.value = '';
  elements.pmDateFilter.value = '';

  if (syncedAuthors.length === 1) {
    state.pmSearch = syncedAuthors[0].author_name;
    elements.pmSearchInput.value = state.pmSearch;
    elements.pmClearSearchBtn.classList.remove('hidden');
  } else {
    state.pmSearch = '';
    elements.pmSearchInput.value = '';
    elements.pmClearSearchBtn.classList.add('hidden');
  }

  switchView('payments');

  const statusNote = updatedStatus ? ` (Conference status set to ${updatedStatus})` : '';
  const targetLabel =
    syncedAuthors.length === 1
      ? syncedAuthors[0].author_name
      : syncedAuthors.length > 1
        ? `${syncedAuthors.length} conference authors`
        : record.conference_name;
  showToast(`Moved to Payment Management for ${targetLabel}${statusNote}.`);
}

function createConferencePaymentCell(record) {
  const td = document.createElement('td');
  td.className = 'col-payment';

  const wrap = document.createElement('div');
  wrap.className = 'conf-payment-cell';

  const select = document.createElement('select');
  select.className = 'payment-select';
  ['Paid', 'Partial', 'Pending'].forEach((statusOption) => {
    const opt = document.createElement('option');
    opt.value = statusOption;
    opt.textContent = statusOption;
    select.appendChild(opt);
  });

  const currentStatus = ['Paid', 'Partial', 'Pending'].includes(record.payment_status)
    ? record.payment_status
    : 'Pending';
  select.value = currentStatus;
  applyPaymentSelectStyle(select, currentStatus);

  select.addEventListener('click', (event) => {
    event.stopPropagation();
  });

  select.addEventListener('change', async (event) => {
    event.stopPropagation();
    const previousStatus = record.payment_status || 'Pending';
    const nextStatus = event.target.value;
    applyPaymentSelectStyle(select, nextStatus);
    select.disabled = true;

    try {
      const response = await apiRequest(`${CONFERENCES_ENDPOINT}/${record.id}/payment`, {
        method: 'PATCH',
        body: JSON.stringify({ payment_status: nextStatus })
      });
      record.payment_status = response.conference?.payment_status || nextStatus;
      applyPaymentSelectStyle(select, record.payment_status);
      showToast(`Conference payment status updated to ${record.payment_status}.`);
    } catch (error) {
      select.value = previousStatus;
      applyPaymentSelectStyle(select, previousStatus);
      showToast(`Failed to update payment status: ${error.message}`, 'error');
    } finally {
      select.disabled = false;
    }
  });

  const manageBtn = document.createElement('button');
  manageBtn.type = 'button';
  manageBtn.className = 'payment-manage-btn';
  manageBtn.textContent = 'Manage →';
  manageBtn.title = 'Open in Payment Management';
  manageBtn.addEventListener('click', () => navigateToPaymentManagementForConference(record));

  wrap.appendChild(select);
  wrap.appendChild(manageBtn);
  td.appendChild(wrap);
  return td;
}

function createConferenceActionsCell(record) {
  const td = document.createElement('td');
  td.className = 'col-actions';

  const wrapper = document.createElement('div');
  wrapper.className = 'row-actions';

  const editBtn = document.createElement('button');
  editBtn.type = 'button';
  editBtn.className = 'action-btn action-edit';
  editBtn.textContent = 'Edit';
  editBtn.addEventListener('click', () => openEditModal(record));

  const deleteBtn = document.createElement('button');
  deleteBtn.type = 'button';
  deleteBtn.className = 'action-btn action-delete';
  deleteBtn.textContent = 'Delete';
  deleteBtn.addEventListener('click', () => openDeleteConferenceModal(record));

  wrapper.appendChild(editBtn);
  wrapper.appendChild(deleteBtn);
  td.appendChild(wrapper);
  return td;
}

function renderConferenceTable(conferences) {
  elements.tableBody.innerHTML = '';

  if (!conferences.length) {
    const emptyRow = document.createElement('tr');
    const emptyCell = document.createElement('td');
    emptyCell.colSpan = 13;
    emptyCell.className = 'empty-cell';
    emptyCell.textContent = state.searchQuery
      ? 'No matching conference records found for your search.'
      : 'No conference records added yet. Click "+ Add Conference" to create your first entry.';
    emptyRow.appendChild(emptyCell);
    elements.tableBody.appendChild(emptyRow);
    elements.recordsSummary.textContent = '0 records displayed';
    return;
  }

  const fragment = document.createDocumentFragment();

  conferences.forEach((record) => {
    const row = document.createElement('tr');
    row.appendChild(createTextCell(record.conference_name, 'col-conf-name cell-strong'));
    row.appendChild(createTextCell(record.conference_date, 'col-conf-date'));
    row.appendChild(createTextCell(record.title_no_pdf, 'col-title-no'));
    row.appendChild(createTextCell(record.title_no_conference, 'col-title-no'));
    row.appendChild(createTextCell(record.title, 'col-title'));
    row.appendChild(createTextCell(record.author_name, 'col-author'));
    row.appendChild(createConferencePaymentCell(record));
    row.appendChild(createLinkCell(record.acceptance_mail_link, 'Acceptance Mail Link'));
    row.appendChild(createLinkCell(record.certificate_link, 'Certificate Link'));
    row.appendChild(createLinkCell(record.ieee_xplore_online_link, 'IEEE Xplore Online Paper Link'));
    row.appendChild(createLinkCell(record.ieee_xplore_pdf_link, 'IEEE Xplore Published PDF Link'));
    row.appendChild(createLinkCell(record.indexed_scopus_link, 'Indexed Scopus Link'));
    row.appendChild(createConferenceActionsCell(record));
    fragment.appendChild(row);
  });

  elements.tableBody.appendChild(fragment);
  elements.recordsSummary.textContent =
    conferences.length === 1 ? '1 record displayed' : `${conferences.length} records displayed`;
}

async function loadConferences() {
  showAlert(elements.tableBanner, '');
  const params = new URLSearchParams();
  if (state.searchQuery) params.set('search', state.searchQuery);
  if (state.activeFilter && state.activeFilter !== 'all') {
    params.set('filter', state.activeFilter);
  }

  const qs = params.toString();
  const url = qs ? `${CONFERENCES_ENDPOINT}?${qs}` : CONFERENCES_ENDPOINT;

  try {
    const data = await apiRequest(url);
    state.conferences = Array.isArray(data.conferences) ? data.conferences : [];
    renderConferenceTable(state.conferences);
    updateConferenceStats(data.stats);
    setApiStatus('status-online', 'API & DB Connected');
  } catch (error) {
    setApiStatus('status-offline', 'API Unreachable');
    showAlert(elements.tableBanner, `Unable to load conference records: ${error.message}`);
  }
}

function openAddModal() {
  elements.conferenceForm.reset();
  elements.conferenceId.value = '';
  elements.paymentStatus.value = 'Pending';
  state.editingId = null;
  showAlert(elements.formErrorAlert, '');
  elements.modalTitle.textContent = 'Add Conference';
  elements.saveConferenceBtn.textContent = 'Save Conference';
  elements.conferenceModal.classList.remove('hidden');
  elements.conferenceName.focus();
}

function openEditModal(record) {
  elements.conferenceForm.reset();
  showAlert(elements.formErrorAlert, '');
  state.editingId = record.id;
  elements.conferenceId.value = record.id;
  elements.modalTitle.textContent = 'Edit Conference';
  elements.saveConferenceBtn.textContent = 'Update Conference';

  elements.conferenceName.value = record.conference_name || '';
  elements.conferenceDate.value = record.conference_date || '';
  elements.titleNoPdf.value = record.title_no_pdf || '';
  elements.titleNoConference.value = record.title_no_conference || '';
  elements.paperTitle.value = record.title || '';
  elements.authorName.value = record.author_name || '';
  elements.paymentStatus.value = ['Paid', 'Partial', 'Pending'].includes(record.payment_status)
    ? record.payment_status
    : 'Pending';
  elements.acceptanceMailLink.value = record.acceptance_mail_link || '';
  elements.certificateLink.value = record.certificate_link || '';
  elements.ieeeXploreOnlineLink.value = record.ieee_xplore_online_link || '';
  elements.ieeeXplorePdfLink.value = record.ieee_xplore_pdf_link || '';
  elements.indexedScopusLink.value = record.indexed_scopus_link || '';

  elements.conferenceModal.classList.remove('hidden');
  elements.conferenceName.focus();
}

function closeConferenceModal() {
  elements.conferenceModal.classList.add('hidden');
}

async function handleConferenceFormSubmit(event) {
  event.preventDefault();
  showAlert(elements.formErrorAlert, '');

  const payload = {
    conference_name: elements.conferenceName.value.trim(),
    conference_date: elements.conferenceDate.value.trim(),
    title_no_pdf: elements.titleNoPdf.value.trim(),
    title_no_conference: elements.titleNoConference.value.trim(),
    title: elements.paperTitle.value.trim(),
    author_name: elements.authorName.value.trim(),
    payment_status: elements.paymentStatus.value,
    acceptance_mail_link: elements.acceptanceMailLink.value.trim(),
    certificate_link: elements.certificateLink.value.trim(),
    ieee_xplore_online_link: elements.ieeeXploreOnlineLink.value.trim(),
    ieee_xplore_pdf_link: elements.ieeeXplorePdfLink.value.trim(),
    indexed_scopus_link: elements.indexedScopusLink.value.trim()
  };

  if (!payload.conference_name) {
    showAlert(elements.formErrorAlert, 'Conference Name is required.');
    return;
  }
  if (!payload.title) {
    showAlert(elements.formErrorAlert, 'Conference Title is required.');
    return;
  }

  const isEditing = Boolean(state.editingId);
  const url = isEditing ? `${CONFERENCES_ENDPOINT}/${state.editingId}` : CONFERENCES_ENDPOINT;
  const method = isEditing ? 'PUT' : 'POST';

  elements.saveConferenceBtn.disabled = true;
  elements.saveConferenceBtn.textContent = isEditing ? 'Updating...' : 'Saving...';

  try {
    await apiRequest(url, { method, body: JSON.stringify(payload) });
    closeConferenceModal();
    await loadConferences();
    showToast(isEditing ? 'Conference record updated.' : 'Conference record saved.');
  } catch (err) {
    showAlert(elements.formErrorAlert, err.message);
  } finally {
    elements.saveConferenceBtn.disabled = false;
    elements.saveConferenceBtn.textContent = isEditing ? 'Update Conference' : 'Save Conference';
  }
}

/* ---------------- Delete Confirmation Modal (Conferences & Payments) ---------------- */

function openDeleteConferenceModal(record) {
  state.deletingRecord = record;
  state.deletingType = 'conference';
  elements.deletePromptText.textContent = 'Are you sure you want to delete this conference record?';
  elements.deleteTargetName.textContent = record.conference_name || 'Untitled Conference';
  elements.deleteTargetTitle.textContent = record.title || '';
  elements.deleteModal.classList.remove('hidden');
}

function openDeleteAuthorPaymentsModal(record) {
  state.deletingRecord = record;
  state.deletingType = 'author_payment';
  elements.deletePromptText.textContent =
    'Clear all recorded payment transactions and reset paid balance for this author?';
  elements.deleteTargetName.textContent = record.author_name;
  elements.deleteTargetTitle.textContent = `Paid: ${formatCurrency(record.paid_amount)} • Status: ${record.payment_status}`;
  elements.deleteModal.classList.remove('hidden');
}

function openDeleteTransactionModal(txn, authorName) {
  state.deletingRecord = txn;
  state.deletingType = 'payment_transaction';
  elements.deletePromptText.textContent = 'Are you sure you want to delete this payment transaction?';
  elements.deleteTargetName.textContent = `${authorName} — ${txn.transaction_id}`;
  elements.deleteTargetTitle.textContent = `${formatCurrency(txn.payment_amount)} (${txn.payment_method})`;
  elements.deleteModal.classList.remove('hidden');
}

function closeDeleteModal() {
  state.deletingRecord = null;
  state.deletingType = null;
  elements.deleteModal.classList.add('hidden');
}

async function handleDeleteConfirm() {
  if (!state.deletingRecord) return;

  let url = '';
  if (state.deletingType === 'conference') {
    url = `${CONFERENCES_ENDPOINT}/${state.deletingRecord.id}`;
  } else if (state.deletingType === 'author_payment') {
    url = `${PAYMENTS_ENDPOINT}/${state.deletingRecord.author_id}`;
  } else if (state.deletingType === 'payment_transaction') {
    url = `${PAYMENTS_ENDPOINT}/transactions/${state.deletingRecord.id}`;
  }

  elements.confirmDeleteBtn.disabled = true;
  elements.confirmDeleteBtn.textContent = 'Deleting...';

  try {
    const res = await apiRequest(url, { method: 'DELETE' });
    const typeDeleted = state.deletingType;
    closeDeleteModal();

    if (typeDeleted === 'conference') {
      await loadConferences();
      showToast('Conference record deleted.');
    } else if (typeDeleted === 'author_payment') {
      await loadPayments();
      showToast(res.message || 'Author payment records cleared.');
    } else if (typeDeleted === 'payment_transaction') {
      await loadPayments();
      if (state.activeHistoryAuthorId) {
        await openHistoryModal(state.activeHistoryAuthorId);
      }
      showToast(res.message || 'Payment transaction deleted.');
    }
  } catch (err) {
    showToast(`Delete failed: ${err.message}`, 'error');
  } finally {
    elements.confirmDeleteBtn.disabled = false;
    elements.confirmDeleteBtn.textContent = 'Delete Record';
  }
}

/* ---------------- Health & Event Binding ---------------- */

async function checkApiHealth() {
  try {
    await apiRequest(HEALTH_ENDPOINT);
    setApiStatus('status-online', 'API & DB Connected');
  } catch {
    setApiStatus('status-offline', 'API Offline');
  }
}

function bindEvents() {
  elements.portalLoginForm.addEventListener('submit', handlePortalLoginSubmit);
  elements.portalForgotBtn.addEventListener('click', openForgotPasswordModal);
  elements.closeForgotPasswordBtn.addEventListener('click', closeForgotPasswordModal);
  elements.cancelForgotPasswordBtn.addEventListener('click', closeForgotPasswordModal);
  elements.fpSendOtpBtn.addEventListener('click', handleSendResetOtp);
  elements.forgotPasswordForm.addEventListener('submit', handleResetPasswordSubmit);

  elements.openSidebarBtn.addEventListener('click', () => toggleSidebar(true));
  elements.closeSidebarBtn.addEventListener('click', () => toggleSidebar(false));
  elements.sidebarBackdrop.addEventListener('click', () => toggleSidebar(false));

  elements.navItems.forEach((btn) => {
    btn.addEventListener('click', (event) => {
      if (btn.dataset.view === 'payments') {
        event.preventDefault();
        return;
      }
      switchView(btn.dataset.view);
    });
  });

  elements.logoutBtn.addEventListener('click', () => {
    exitDashboardToLogin('Signed out of Kiwi Innovate Admin Portal.');
  });

  elements.adminAuthStatusBtn.addEventListener('click', () => {
    if (state.adminAuthorized) {
      switchView('settings');
    } else {
      openAdminLoginModal();
    }
  });

  elements.settingsPasswordForm.addEventListener('submit', handleSettingsPasswordSubmit);

  // Toggle Show / Hide Password buttons
  elements.togglePasswordBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const targetInput = document.getElementById(btn.dataset.target);
      if (!targetInput) return;
      const shouldShow = targetInput.type === 'password';
      targetInput.type = shouldShow ? 'text' : 'password';
      btn.textContent = shouldShow ? 'Hide' : 'Show';
      btn.setAttribute('aria-pressed', String(shouldShow));
      btn.setAttribute('aria-label', shouldShow ? 'Hide password' : 'Show password');
    });
  });

  // Admin Login Modal
  elements.closeAdminLoginBtn.addEventListener('click', closeAdminLoginModal);
  elements.cancelAdminLoginBtn.addEventListener('click', closeAdminLoginModal);
  elements.adminLoginForm.addEventListener('submit', handleAdminLoginSubmit);

  // Payment Management Actions
  elements.openRecordPaymentBtn.addEventListener('click', () =>
    ensureAdminAuthorized(openRecordPaymentModal)
  );
  elements.exportExcelBtn.addEventListener('click', exportPaymentsToExcel);
  elements.exportPdfBtn.addEventListener('click', exportPaymentsToPdf);
  elements.printPaymentsBtn.addEventListener('click', printPayments);

  elements.reportExcelBtn.addEventListener('click', exportPaymentsToExcel);
  elements.reportPdfBtn.addEventListener('click', exportPaymentsToPdf);
  elements.reportPrintBtn.addEventListener('click', () => {
    switchView('payments');
    setTimeout(printPayments, 150);
  });

  // Payment Search, Filter, Sort & Pagination
  elements.pmSearchInput.addEventListener('input', (e) => {
    const val = e.target.value.trim();
    state.pmSearch = val;
    state.pmPage = 1;
    elements.pmClearSearchBtn.classList.toggle('hidden', !val);
    if (state.pmSearchTimer) clearTimeout(state.pmSearchTimer);
    state.pmSearchTimer = setTimeout(loadPayments, 200);
  });

  elements.pmClearSearchBtn.addEventListener('click', () => {
    elements.pmSearchInput.value = '';
    state.pmSearch = '';
    state.pmPage = 1;
    elements.pmClearSearchBtn.classList.add('hidden');
    loadPayments();
    elements.pmSearchInput.focus();
  });

  elements.pmStatusFilter.addEventListener('change', (e) => {
    state.pmStatus = e.target.value;
    state.pmPage = 1;
    loadPayments();
  });

  elements.pmDateFilter.addEventListener('change', (e) => {
    state.pmDate = e.target.value;
    state.pmPage = 1;
    loadPayments();
  });

  elements.pmResetFiltersBtn.addEventListener('click', () => {
    elements.pmSearchInput.value = '';
    elements.pmStatusFilter.value = '';
    elements.pmDateFilter.value = '';
    elements.pmClearSearchBtn.classList.add('hidden');
    state.pmSearch = '';
    state.pmStatus = '';
    state.pmDate = '';
    state.pmPage = 1;
    loadPayments();
  });

  elements.pmPageSizeSelect.addEventListener('change', (e) => {
    state.pmPageSize = Number(e.target.value) || 10;
    state.pmPage = 1;
    renderAuthorPaymentsTable();
  });

  elements.pmPrevPageBtn.addEventListener('click', () => {
    if (state.pmPage > 1) {
      state.pmPage -= 1;
      renderAuthorPaymentsTable();
    }
  });

  elements.pmNextPageBtn.addEventListener('click', () => {
    const totalPages = Math.max(1, Math.ceil(state.payments.length / state.pmPageSize));
    if (state.pmPage < totalPages) {
      state.pmPage += 1;
      renderAuthorPaymentsTable();
    }
  });

  // Record Payment Modal Events
  elements.closeRecordPaymentBtn.addEventListener('click', closeRecordPaymentModal);
  elements.cancelRecordPaymentBtn.addEventListener('click', closeRecordPaymentModal);
  elements.rpAuthorSearch.addEventListener('input', (e) =>
    populateRecordPaymentAuthorSelect(e.target.value)
  );
  elements.rpAuthorSelect.addEventListener('change', syncSelectedRecordPaymentAuthor);
  elements.rpGenerateTxnBtn.addEventListener('click', () => {
    elements.rpTransactionId.value = generateClientTransactionId();
  });
  elements.recordPaymentForm.addEventListener('submit', handleRecordPaymentSubmit);

  // Edit Payment Modal Events
  elements.closeEditPaymentBtn.addEventListener('click', closeEditPaymentModal);
  elements.cancelEditPaymentBtn.addEventListener('click', closeEditPaymentModal);
  elements.epTotalAmount.addEventListener('input', previewEditPaymentStatus);
  elements.epNewPaymentAmount.addEventListener('input', previewEditPaymentStatus);
  elements.editPaymentForm.addEventListener('submit', handleEditPaymentSubmit);

  // History Modal Events
  elements.closeHistoryModalBtn.addEventListener('click', closeHistoryModal);
  elements.closeHistoryFooterBtn.addEventListener('click', closeHistoryModal);
  elements.printHistoryBtn.addEventListener('click', () => window.print());

  // Conference Dashboard Events
  elements.confFilterChips.forEach((chip) => {
    chip.addEventListener('click', () => {
      elements.confFilterChips.forEach((c) => c.classList.remove('active'));
      chip.classList.add('active');
      state.activeFilter = chip.dataset.filter || 'all';
      loadConferences();
    });
  });

  elements.addConferenceBtn.addEventListener('click', openAddModal);
  elements.refreshBtn.addEventListener('click', loadConferences);
  elements.closeModalBtn.addEventListener('click', closeConferenceModal);
  elements.cancelModalBtn.addEventListener('click', closeConferenceModal);
  elements.conferenceForm.addEventListener('submit', handleConferenceFormSubmit);

  elements.searchInput.addEventListener('input', (event) => {
    const query = event.target.value.trim();
    state.searchQuery = query;
    elements.clearSearchBtn.classList.toggle('hidden', !query);
    if (state.searchTimer) clearTimeout(state.searchTimer);
    state.searchTimer = setTimeout(loadConferences, 200);
  });

  elements.clearSearchBtn.addEventListener('click', () => {
    elements.searchInput.value = '';
    state.searchQuery = '';
    elements.clearSearchBtn.classList.add('hidden');
    loadConferences();
    elements.searchInput.focus();
  });

  // Author Details Events
  elements.adRefreshBtn.addEventListener('click', loadAuthorDetails);
  elements.adSearchInput.addEventListener('input', (event) => {
    const val = event.target.value.trim();
    state.adSearch = val;
    elements.adClearSearchBtn.classList.toggle('hidden', !val);
    if (state.adSearchTimer) clearTimeout(state.adSearchTimer);
    state.adSearchTimer = setTimeout(loadAuthorDetails, 200);
  });
  elements.adClearSearchBtn.addEventListener('click', () => {
    elements.adSearchInput.value = '';
    state.adSearch = '';
    elements.adClearSearchBtn.classList.add('hidden');
    loadAuthorDetails();
    elements.adSearchInput.focus();
  });
  elements.closeAuthorDetailsBtn.addEventListener('click', closeAuthorDetailsModal);
  elements.cancelAuthorDetailsBtn.addEventListener('click', closeAuthorDetailsModal);
  elements.authorDetailsForm.addEventListener('submit', handleAuthorDetailsSubmit);

  // Delete Modal Events
  elements.closeDeleteModalBtn.addEventListener('click', closeDeleteModal);
  elements.cancelDeleteBtn.addEventListener('click', closeDeleteModal);
  elements.confirmDeleteBtn.addEventListener('click', handleDeleteConfirm);

  // Escape closes top-most modal
  document.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape') return;
    if (!elements.deleteModal.classList.contains('hidden')) {
      closeDeleteModal();
    } else if (!elements.forgotPasswordModal.classList.contains('hidden')) {
      closeForgotPasswordModal();
    } else if (!elements.authorDetailsModal.classList.contains('hidden')) {
      closeAuthorDetailsModal();
    } else if (!elements.adminLoginModal.classList.contains('hidden')) {
      closeAdminLoginModal();
    } else if (!elements.recordPaymentModal.classList.contains('hidden')) {
      closeRecordPaymentModal();
    } else if (!elements.editPaymentModal.classList.contains('hidden')) {
      closeEditPaymentModal();
    } else if (!elements.historyModal.classList.contains('hidden')) {
      closeHistoryModal();
    } else if (!elements.conferenceModal.classList.contains('hidden')) {
      closeConferenceModal();
    } else if (elements.sidebar.classList.contains('open')) {
      toggleSidebar(false);
    }
  });
}

document.addEventListener('DOMContentLoaded', () => {
  bindEvents();
  checkApiHealth();
  checkAdminStatus();
});
