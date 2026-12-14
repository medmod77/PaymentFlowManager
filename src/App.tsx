import React, { useState, useEffect } from 'react';
import { Header, AppTab } from './components/Header';
import { DashboardStats } from './components/DashboardStats';
import { RequestList } from './components/RequestList';
import { MeetingMinutesView } from './components/MeetingMinutesView';
import { WarehouseFormModal } from './components/WarehouseFormModal';
import { ManagerApprovalModal } from './components/ManagerApprovalModal';
import { FinanceCompletionModal } from './components/FinanceCompletionModal';
import { NewMeetingModal } from './components/NewMeetingModal';
import { AnalyticsDashboard } from './components/AnalyticsDashboard';
import { CalendarDashboard } from './components/CalendarDashboard';
import { CashRequisitionsView } from './components/CashRequisitionsView';
import { SettingsView } from './components/SettingsView';
import { PettyCashAlertBanner } from './components/PettyCashAlertBanner';
import { WarehouseReorderBanner } from './components/WarehouseReorderBanner';
import { LoginPage } from './components/LoginPage';
import {
  UserRole,
  PurchaseRequest,
  MeetingMinutes,
  FinanceDetails,
  CashRequisition,
  FactorySettings,
  PriorityScoringConfig,
  AppUser,
  UserPermissions,
} from './types';
import {
  getStoredRequests,
  saveRequests,
  getStoredMeetings,
  saveMeetings,
  getStoredCashRequisitions,
  saveCashRequisitions,
  getStoredSettings,
  saveSettings,
  resetToDemoData,
  defaultUsers,
  logAuditEvent,
  bootstrap,
  subscribeToData,
  startSyncLoop,
  getCachedUsers,
  authenticate,
} from './utils/storage';
import { getCurrentPersianDate, persianYearDigits } from './utils/persianDate';
import { calculatePriorityScore } from './utils/priorityScorer';
import { resolvePermissions } from './utils/permissions';
import { CheckCircle2, AlertCircle, X } from 'lucide-react';

export default function App() {
  const [requests, setRequests] = useState<PurchaseRequest[]>([]);
  const [meetings, setMeetings] = useState<MeetingMinutes[]>([]);
  const [cashRequisitions, setCashRequisitions] = useState<CashRequisition[]>([]);
  const [settings, setSettings] = useState<FactorySettings>(getStoredSettings());
  const [activeMeeting, setActiveMeeting] = useState<MeetingMinutes | null>(null);

  // Authentication state. Only the session identity is kept in the browser;
  // every account and its password live in the server database.
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(() => {
    try {
      return sessionStorage.getItem('PFM_SESSION_ACTIVE') === 'true';
    } catch {
      return false;
    }
  });

  const [currentUser, setCurrentUser] = useState<AppUser>(() => {
    try {
      const savedUserJson = sessionStorage.getItem('PFM_SESSION_USER');
      if (savedUserJson) return JSON.parse(savedUserJson) as AppUser;
    } catch {}
    return defaultUsers[0];
  });

  const [currentTab, setCurrentTab] = useState<AppTab>('REQUESTS');
  const [currentRole, setCurrentRole] = useState<UserRole>(() => {
    try {
      const savedUserJson = sessionStorage.getItem('PFM_SESSION_USER');
      if (savedUserJson) return (JSON.parse(savedUserJson) as AppUser).role;
    } catch {}
    return defaultUsers[0].role;
  });

  const handleLoginSuccess = (user: AppUser) => {
    setCurrentUser(user);
    setCurrentRole(user.role);
    setIsAuthenticated(true);
    try {
      sessionStorage.setItem('PFM_SESSION_ACTIVE', 'true');
      sessionStorage.setItem('PFM_SESSION_USER', JSON.stringify(user));
    } catch {}
    logAuditEvent({
      action: 'LOGIN',
      actionTitle: 'ورود موفق به سامانه',
      actorName: user.name,
      actorUsername: user.username,
      actorRole: user.role,
      actorDepartment: user.department,
      details: `ورود کاربر ${user.name} (${user.title}) به سامانه`,
      severity: 'INFO',
    });
    showToast(`ورود با موفقیت انجام شد. خوش آمدید، ${user.name} (${user.title})`);
  };

  const handleLogout = () => {
    if (currentUser) {
      logAuditEvent({
        action: 'LOGOUT',
        actionTitle: 'خروج از حساب کاربری',
        actorName: currentUser.name,
        actorUsername: currentUser.username,
        actorRole: currentUser.role,
        actorDepartment: currentUser.department,
        details: `خروج کاربر ${currentUser.name} از سامانه`,
        severity: 'INFO',
      });
    }
    setIsAuthenticated(false);
    try {
      sessionStorage.removeItem('PFM_SESSION_ACTIVE');
      sessionStorage.removeItem('PFM_SESSION_USER');
    } catch {}
    showToast('شما با موفقیت از سیستم خارج شدید.');
  };

  // Modals
  const [isWarehouseModalOpen, setIsWarehouseModalOpen] = useState(false);
  const [warehouseModalPrefill, setWarehouseModalPrefill] = useState<Partial<PurchaseRequest> | null>(null);
  const [managerModalReq, setManagerModalReq] = useState<PurchaseRequest | null>(null);
  const [financeModalReq, setFinanceModalReq] = useState<PurchaseRequest | null>(null);
  const [isNewMeetingModalOpen, setIsNewMeetingModalOpen] = useState(false);

  const handleOpenWarehouseModal = (prefill?: Partial<PurchaseRequest>) => {
    setWarehouseModalPrefill(prefill || null);
    setIsWarehouseModalOpen(true);
  };

  // Toast notification
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage(null);
    }, 4000);
  };

  // Initial load: pull the shared dataset from the application server.
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    const applySnapshot = () => {
      if (cancelled) return;
      const loadedMeetings = getStoredMeetings();
      setRequests(getStoredRequests());
      setMeetings(loadedMeetings);
      setCashRequisitions(getStoredCashRequisitions());
      setSettings(getStoredSettings());
      setActiveMeeting((prev) => prev || loadedMeetings[0] || null);
    };

    bootstrap()
      .then(applySnapshot)
      .catch((err) => {
        if (!cancelled) setLoadError(err?.message || 'اتصال به سرور برقرار نشد.');
      });

    const unsubscribe = subscribeToData(applySnapshot);
    const stopSync = startSyncLoop();

    return () => {
      cancelled = true;
      unsubscribe();
      stopSync();
    };
  }, []);

  // Persistence happens inside the handlers (each one calls the matching save* function),
  // so there are no change-tracking effects that could echo a polled snapshot back.

  // Handler: Add request from Warehouse
  const handleAddWarehouseRequest = (
    newReqData: Omit<
      PurchaseRequest,
      'id' | 'createdAt' | 'status' | 'managerApproval' | 'financeDetails'
    >
  ) => {
    const newReq: PurchaseRequest = {
      ...newReqData,
      id: `req-${Date.now()}`,
      status: 'SUBMITTED_BY_WAREHOUSE',
      createdAt: new Date().toISOString(),
      managerApproval: { approved: false },
      financeDetails: { completed: false },
    };

    const updated = [newReq, ...requests];
    setRequests(updated);
    saveRequests(updated);

    logAuditEvent({
      action: 'REQUEST_CREATE',
      actionTitle: 'ثبت درخواست خرید کالا',
      actorName: currentUser?.name || newReq.registeredBy || 'آقای ترابی',
      actorUsername: currentUser?.username || 'torabi',
      actorRole: currentUser?.role || 'WAREHOUSE',
      actorDepartment: newReq.department,
      targetId: newReq.id,
      targetTitle: `${newReq.title} (${newReq.trackingCode})`,
      details: `ثبت نیاز کالا توسط انبار: مقدار ${newReq.requestedQty} ${newReq.unit} جهت واحد ${newReq.department} (برآورد: ${newReq.estimatedPriceTomans ? (newReq.estimatedPriceTomans / 1000000).toLocaleString() + ' میلیون تومان' : 'نامشخص'})`,
      severity: newReq.urgency === 'EMERGENCY' ? 'WARNING' : 'INFO',
    });

    showToast(`درخواست ${newReq.trackingCode} با موفقیت توسط انبار ثبت و به کارتابل مدیر ارسال شد.`);
  };

  // Handler: Factory Manager Approves
  const handleApproveManager = (
    requestId: string,
    notes: string,
    signatureUrl: string,
    managerName: string
  ) => {
    const targetReq = requests.find((r) => r.id === requestId);
    const updated = requests.map((req) => {
      if (req.id === requestId) {
        return {
          ...req,
          status: 'APPROVED_BY_MANAGER' as const,
          managerApproval: {
            approved: true,
            approvedAt: getCurrentPersianDate(),
            managerName,
            managerTitle: 'مدیر مجتمع و کارخانه',
            notes,
            signatureDataUrl: signatureUrl,
          },
        };
      }
      return req;
    });

    setRequests(updated);
    saveRequests(updated);

    logAuditEvent({
      action: 'REQUEST_APPROVE',
      actionTitle: 'تایید الکترونیکی درخواست خرید توسط مدیر کارخانه',
      actorName: managerName,
      actorUsername: currentUser?.username || 'heidarpour',
      actorRole: 'MANAGER',
      actorDepartment: 'مدیریت مجتمع',
      targetId: requestId,
      targetTitle: targetReq ? `${targetReq.title} (${targetReq.trackingCode})` : requestId,
      details: `تایید با امضای الکترونیکی دیجیتال مدیر: «${notes || 'تایید شد و جهت استعلام به مالی ارجاع گردید'}»`,
      severity: 'SUCCESS',
    });

    showToast('درخواست توسط مدیر کارخانه با امضای الکترونیکی تایید و جهت استعلام قیمت به مالی ارجاع شد.');
  };

  // Handler: Factory Manager Rejects
  const handleRejectManager = (requestId: string, notes: string, managerName: string) => {
    const targetReq = requests.find((r) => r.id === requestId);
    const updated = requests.map((req) => {
      if (req.id === requestId) {
        return {
          ...req,
          status: 'REJECTED_BY_MANAGER' as const,
          managerApproval: {
            approved: false,
            approvedAt: getCurrentPersianDate(),
            managerName,
            managerTitle: 'مدیر مجتمع و کارخانه',
            notes,
          },
        };
      }
      return req;
    });

    setRequests(updated);
    saveRequests(updated);

    logAuditEvent({
      action: 'REQUEST_REJECT',
      actionTitle: 'عدم تایید درخواست خرید توسط مدیر کارخانه',
      actorName: managerName,
      actorUsername: currentUser?.username || 'heidarpour',
      actorRole: 'MANAGER',
      actorDepartment: 'مدیریت مجتمع',
      targetId: requestId,
      targetTitle: targetReq ? `${targetReq.title} (${targetReq.trackingCode})` : requestId,
      details: `علت عدم تایید مدیر: «${notes || 'عدم تایید به دلایل فنی/بودجه‌ای'}»`,
      severity: 'CRITICAL',
    });

    showToast('درخواست توسط مدیر کارخانه رد شد.');
  };

  // Handler: Finance Completes details
  const handleSubmitFinance = (requestId: string, details: FinanceDetails) => {
    const targetReq = requests.find((r) => r.id === requestId);
    const updated = requests.map((req) => {
      if (req.id === requestId) {
        return {
          ...req,
          status: 'FINANCE_COMPLETED' as const,
          financeDetails: details,
          meetingId: activeMeeting?.id || req.meetingId,
        };
      }
      return req;
    });

    setRequests(updated);
    saveRequests(updated);

    // Auto add to active meeting if exists
    if (activeMeeting && !activeMeeting.itemIds.includes(requestId)) {
      const updatedMeeting: MeetingMinutes = {
        ...activeMeeting,
        itemIds: [...activeMeeting.itemIds, requestId],
        totalAmountTomans:
          activeMeeting.totalAmountTomans + (details.totalPrice || 0),
      };
      const updatedMeetings = meetings.map((m) =>
        m.id === activeMeeting.id ? updatedMeeting : m
      );
      setMeetings(updatedMeetings);
      setActiveMeeting(updatedMeeting);
      saveMeetings(updatedMeetings);
    }

    logAuditEvent({
      action: 'FINANCE_UPDATE',
      actionTitle: 'تکمیل و تغییر اطلاعات مالی خرید',
      actorName: details.financeOfficerName || currentUser?.name || 'آقای شفائی',
      actorUsername: currentUser?.username || 'shafaei',
      actorRole: 'FINANCE',
      actorDepartment: 'امور مالی و اداری',
      targetId: requestId,
      targetTitle: targetReq ? `${targetReq.title} (${targetReq.trackingCode})` : requestId,
      details: `تامین‌کننده: ${details.supplierName || 'تعیین نشده'} - مبلغ فاکتور: ${(details.totalPrice || 0).toLocaleString()} تومان - روش پرداخت: ${details.paymentMethod || 'چک/حواله'} - رتبه اولویت: ${details.priorityRank || 'عادی'}`,
      severity: 'SUCCESS',
    });

    showToast(`اطلاعات مالی، قیمت و رتبه اولویت (${details.priorityRank}) با موفقیت ثبت نهایی شد.`);
  };

  // Handler: Create New Meeting
  const handleCreateMeeting = (newMeeting: MeetingMinutes) => {
    const updatedMeetings = [newMeeting, ...meetings];
    setMeetings(updatedMeetings);
    setActiveMeeting(newMeeting);
    saveMeetings(updatedMeetings);

    const updatedReqs = requests.map((r) => {
      if (newMeeting.itemIds.includes(r.id)) {
        return { ...r, meetingId: newMeeting.id };
      }
      return r;
    });
    setRequests(updatedReqs);
    saveRequests(updatedReqs);

    logAuditEvent({
      action: 'MEETING_CREATE',
      actionTitle: 'صدور صورت‌جلسه کمیسیون تدارکات',
      actorName: currentUser?.name || 'آقای شفائی',
      actorUsername: currentUser?.username || 'shafaei',
      actorRole: currentUser?.role || 'FINANCE',
      actorDepartment: 'امور مالی و اداری',
      targetId: newMeeting.id,
      targetTitle: `${newMeeting.meetingNumber} - ${newMeeting.title}`,
      details: `تصویب و صدور صورت‌جلسه رسمی شامل ${newMeeting.itemIds.length} فقره خرید به مبلغ کل ${(newMeeting.totalAmountTomans || 0).toLocaleString()} تومان`,
      severity: 'SUCCESS',
    });

    setCurrentTab('MINUTES');
    showToast(`صورت‌جلسه جدید با شماره ${newMeeting.meetingNumber} با موفقیت صادر گردید.`);
  };

  // Handler: Create Cash Requisitions Meeting Minutes (واریز مستقیم توسط خزانه‌داری تهران)
  const handleCreateNewCashMeeting = () => {
    const unattachedCashReqs = cashRequisitions.filter(
      (c) => c.status === 'APPROVED_BY_MANAGER' || c.status === 'PENDING_MANAGER'
    );
    const targetItems = unattachedCashReqs.length > 0 ? unattachedCashReqs : cashRequisitions;
    const totalTomans = targetItems.reduce((sum, c) => sum + c.amountTomans, 0);
    const cashMeetingCount =
      meetings.filter((m) => m.meetingType === 'CASH_REQUISITIONS').length + 1;
    const newMeetingNumber = `ص‌ج-وجه-${persianYearDigits()}/${
      cashMeetingCount < 10 ? '۰' + cashMeetingCount : cashMeetingCount
    }`;

    const newCashMeeting: MeetingMinutes = {
      id: `meet-cash-${Date.now()}`,
      meetingNumber: newMeetingNumber,
      meetingDate: getCurrentPersianDate(),
      meetingType: 'CASH_REQUISITIONS',
      title: `صورت‌جلسه کمیسیون تایید درخواست‌های واریز وجه تهران شماره ${newMeetingNumber}`,
      factoryName: settings.factoryName,
      location: settings.location,
      agenda:
        'بررسی درخواست‌های وجه تامین مواد اولیه و اقلام استراتژیک کارخانه جهت واریز مستقیم توسط خزانه‌داری تهران',
      itemIds: [],
      cashItemIds: targetItems.map((c) => c.id),
      totalAmountTomans: totalTomans,
      signatories: {
        warehouseManager: {
          name: settings.warehouseManagerName || 'آقای ترابی',
          title: settings.warehouseManagerTitle || 'سرپرست انبار مرکزی',
          signed: true,
          signedAt: getCurrentPersianDate(),
          signatureUrl: settings.warehouseManagerSignatureUrl,
        },
        factoryDirector: {
          name: settings.managerName || 'مهندس حیدرپور',
          title: settings.managerTitle || 'مدیر مجتمع و کارخانه',
          signed: true,
          signedAt: getCurrentPersianDate(),
          signatureUrl: settings.managerSignatureUrl,
        },
        financeDirector: {
          name: settings.financeManagerName || 'آقای شفائی',
          title: settings.financeManagerTitle || 'مدیر مالی و اداری کارخانه',
          signed: true,
          signedAt: getCurrentPersianDate(),
          signatureUrl: settings.financeManagerSignatureUrl,
        },
      },
      resolutionText:
        'با عنایت به تایید مدیر محترم کارخانه، مبالغ فوق مستقیماً توسط خزانه‌داری دفتر مرکزی تهران از طریق حواله پایا/ساتنا واریز می‌گردد و از تنخواه کارخانه کسر نخواهد شد.',
      status: 'READY_TO_DISPATCH',
    };

    const updatedMeetings = [newCashMeeting, ...meetings];
    setMeetings(updatedMeetings);
    setActiveMeeting(newCashMeeting);
    saveMeetings(updatedMeetings);
    setCurrentTab('MINUTES');
    showToast(`صورت‌جلسه درخواست وجه تهران (${newMeetingNumber}) با موفقیت ایجاد گردید.`);
  };

  // Handler: Dispatch meeting to Tehran
  const handleDispatchToTehran = (meetingId: string, letterNo: string) => {
    const updatedMeetings = meetings.map((m) => {
      if (m.id === meetingId) {
        return {
          ...m,
          status: 'SENT_TO_TEHRAN' as const,
          trackingLetterNo: letterNo,
          tehranDispatchDate: getCurrentPersianDate(),
        };
      }
      return m;
    });

    setMeetings(updatedMeetings);
    saveMeetings(updatedMeetings);

    if (activeMeeting?.id === meetingId) {
      setActiveMeeting({
        ...activeMeeting,
        status: 'SENT_TO_TEHRAN',
        trackingLetterNo: letterNo,
        tehranDispatchDate: getCurrentPersianDate(),
      });
    }

    const targetMeeting = meetings.find((m) => m.id === meetingId);
    if (targetMeeting) {
      const updatedReqs = requests.map((r) => {
        if (targetMeeting.itemIds.includes(r.id)) {
          return { ...r, status: 'SENT_TO_TEHRAN' as const };
        }
        return r;
      });
      setRequests(updatedReqs);
      saveRequests(updatedReqs);
    }

    showToast(`صورت‌جلسه با شماره ${letterNo} به عنوان ارسال شده به دفتر مرکزی تهران ثبت شد.`);
  };

  // Handler: Cash Requisitions
  const handleCreateCashRequisition = (newCashReq: CashRequisition) => {
    const updated = [newCashReq, ...cashRequisitions];
    setCashRequisitions(updated);
    saveCashRequisitions(updated);
    showToast(`درخواست وجه ${newCashReq.trackingCode} ثبت شد و به کارتابل مدیر کارخانه ارجاع گردید.`);
  };

  const handleApproveCashRequisition = (id: string, notes: string, sigUrl: string) => {
    const updated = cashRequisitions.map((cr) => {
      if (cr.id === id) {
        return {
          ...cr,
          status: 'APPROVED_BY_MANAGER' as const,
          managerNotes: notes,
          managerSignatureUrl: sigUrl,
        };
      }
      return cr;
    });
    setCashRequisitions(updated);
    saveCashRequisitions(updated);
    showToast('درخواست وجه با امضای مدیر کارخانه تایید شد و آماده ارسال به تهران است.');
  };

  const handleDispatchCashRequisition = (id: string, letterNo: string) => {
    const updated = cashRequisitions.map((cr) => {
      if (cr.id === id) {
        return {
          ...cr,
          status: 'SENT_TO_TEHRAN' as const,
          tehranLetterNo: letterNo,
        };
      }
      return cr;
    });
    setCashRequisitions(updated);
    saveCashRequisitions(updated);
    showToast(`درخواست وجه با شماره نامه ${letterNo} به دفتر مرکزی تهران ارسال شد.`);
  };

  // Handler: Save Settings
  const handleSaveSettings = (newSettings: FactorySettings) => {
    setSettings(newSettings);
    saveSettings(newSettings);

    logAuditEvent({
      action: 'SETTINGS_UPDATE',
      actionTitle: 'بروزرسانی تنظیمات کارخانه',
      actorName: currentUser?.name || 'مدیر سیستم',
      actorUsername: currentUser?.username || 'admin',
      actorRole: currentUser?.role || 'FINANCE',
      actorDepartment: 'اداری و خدمات',
      details: 'ذخیره تنظیمات کارخانه توس پیوند، سقف بودجه، مشخصات امضاها یا دسترسی کاربران',
      severity: 'INFO',
    });

    showToast('تنظیمات کارخانه و سقف تنخواه با موفقیت به‌روزرسانی شد.');
  };

  // Handler: Recalculate priority of all requests with new configuration
  const handleRecalculateRequests = (newConfig: PriorityScoringConfig) => {
    const updatedReqs = requests.map((req) => {
      const evalRes = calculatePriorityScore(
        {
          productionImpact:
            req.financeDetails.productionImpact ||
            (req.urgency === 'EMERGENCY' ? 'FULL_STOP' : 'NEXT_SHIFT_RISK'),
          penaltyRisk:
            req.financeDetails.penaltyContractRisk ||
            (req.urgency === 'EMERGENCY' ? 'HEAVY_PENALTY' : 'PROJECT_DELAY'),
          urgency: req.urgency,
          leadTimeDays: req.financeDetails.leadTimeDays || 2,
          totalPrice: req.financeDetails.totalPrice || 0,
          paymentMethod: req.financeDetails.paymentMethod,
          isSoleSupplier: req.financeDetails.isSoleSupplier,
          isCriticalSparePart: req.financeDetails.isCriticalSparePart,
          hasCashDiscount: req.financeDetails.hasCashDiscount,
          priceHikeRisk: req.financeDetails.priceHikeRisk,
          isDueWithin48h: req.financeDetails.isDueWithin48h,
        },
        newConfig
      );
      return {
        ...req,
        financeDetails: {
          ...req.financeDetails,
          priorityScore: evalRes.score,
          priorityRank: evalRes.rank,
        },
      };
    });
    setRequests(updatedReqs);
    saveRequests(updatedReqs);
    showToast('امتیاز و رتبه اولویت تمام خریدهای موجود با ضرایب جدید بازمحاسبه شد.');
  };

  // Handler: Restore Backup
  const handleRestoreBackup = () => {
    setRequests(getStoredRequests());
    setMeetings(getStoredMeetings());
    setCashRequisitions(getStoredCashRequisitions());
    setSettings(getStoredSettings());
    showToast('کلیه اطلاعات و تنظیمات از فایل پشتیبان بازیابی شدند.');
  };

  // Handler: Reset to Demo Data
  const handleResetData = () => {
    if (confirm('آیا از بازنشانی داده‌های نمونه اولیه کارخانه اطمینان دارید؟')) {
      const demo = resetToDemoData();
      setRequests(demo.requests);
      setMeetings(demo.meetings);
      setCashRequisitions(demo.cashRequisitions);
      setSettings(demo.settings);
      setActiveMeeting(demo.meetings[0]);
      showToast('داده‌های نمونه اولیه با موفقیت بازنشانی شدند.');
    }
  };

  const handleTabChange = (tab: AppTab) => {
    if (tab === 'MINUTES') {
      const purchaseMeeting = meetings.find((m) => m.meetingType !== 'CASH_REQUISITIONS');
      if (purchaseMeeting) {
        setActiveMeeting(purchaseMeeting);
      }
    } else if (tab === 'MINUTES_CASH') {
      const cashMeeting = meetings.find((m) => m.meetingType === 'CASH_REQUISITIONS');
      if (cashMeeting) {
        setActiveMeeting(cashMeeting);
      } else {
        handleCreateNewCashMeeting();
        return;
      }
    }
    setCurrentTab(tab);
  };

  const availableForMeeting = requests.filter(
    (r) => r.financeDetails && r.financeDetails.completed
  );

  // Effective access for the signed-in user, driven by the per-account settings.
  const permissions = resolvePermissions(currentUser);

  // If an administrator revokes access to the tab currently open, fall back to the board.
  useEffect(() => {
    const allowed: Record<AppTab, keyof UserPermissions> = {
      REQUESTS: 'canRegisterPurchase',
      MINUTES: 'canMeetingMinutes',
      MINUTES_CASH: 'canMeetingMinutes',
      CALENDAR: 'canAccessAnalytics',
      CASH_REQUISITIONS: 'canCashRequisition',
      ANALYTICS: 'canAccessAnalytics',
      SETTINGS: 'canAccessSettings',
    };
    if (!permissions[allowed[currentTab]]) setCurrentTab('REQUESTS');
  }, [currentTab, permissions]);

  if (!isAuthenticated) {
    return (
      <LoginPage
        users={settings.users || defaultUsers}
        onLoginSuccess={handleLoginSuccess}
        factoryName={settings.factoryName}
      />
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800 flex flex-col font-sans">
      {/* Top Header */}
      <Header
        currentTab={currentTab}
        onTabChange={handleTabChange}
        currentRole={currentRole}
        onRoleChange={setCurrentRole}
        currentUser={currentUser}
        permissions={permissions}
        allUsers={settings.users || defaultUsers}
        onSelectUser={(u) => {
          setCurrentUser(u);
          setCurrentRole(u.role);
          try {
            sessionStorage.setItem('PFM_SESSION_USER', JSON.stringify(u));
          } catch {}
          showToast(`ورود موفقیت‌آمیز با حساب: ${u.name} (${u.title})`);
        }}
        onLogout={handleLogout}
        onOpenNewWarehouseModal={() => handleOpenWarehouseModal()}
        onResetData={handleResetData}
        onOpenWorkflowGuide={() => handleTabChange('SETTINGS')}
      />

      {/* Toast Notification */}
      {toastMessage && (
        <div className="no-print fixed bottom-5 left-5 z-50 bg-slate-900 text-white px-4 py-3 rounded-xl shadow-xl border border-slate-700 flex items-center gap-3 animate-in slide-in-from-bottom duration-200 text-xs">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{toastMessage}</span>
          <button
            onClick={() => setToastMessage(null)}
            className="text-slate-400 hover:text-white mr-1"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Main Container */}
      <main className="flex-1 max-w-7xl w-full mx-auto p-4 md:p-6 space-y-6">
        {/* Color-coded Petty Cash Alert Banner */}
        <div className="no-print">
          <PettyCashAlertBanner
            requests={requests}
            pettyCashCapTomans={settings.pettyCashTotalBudgetTomans}
            onNavigateToMinutes={() => handleTabChange('MINUTES')}
            onNavigateToCashRequisitions={() => handleTabChange('CASH_REQUISITIONS')}
          />
        </div>

        {/* KPI Stats overview - visible on Requests tab */}
        {currentTab === 'REQUESTS' && (
          <div className="no-print">
            <DashboardStats requests={requests} />
          </div>
        )}

        {/* Warehouse Reorder Point Forecasting Banner */}
        {currentTab === 'REQUESTS' && (
          <div className="no-print">
            <WarehouseReorderBanner
              requests={requests}
              currentRole={currentRole}
              stockRecords={settings.warehouseStockRecords}
              onOpenNewWarehouseModal={handleOpenWarehouseModal}
              onNavigateToAnalytics={() => handleTabChange('ANALYTICS')}
            />
          </div>
        )}

        {/* Tab 1: Requests Pipeline */}
        {currentTab === 'REQUESTS' && (
          <RequestList
            requests={requests}
            currentRole={currentRole}
            currentUser={currentUser}
            permissions={permissions}
            onOpenManagerModal={(req) => setManagerModalReq(req)}
            onOpenFinanceModal={(req) => setFinanceModalReq(req)}
            onViewInMinutes={(req) => {
              const foundMeeting = meetings.find((m) => m.itemIds.includes(req.id));
              if (foundMeeting) setActiveMeeting(foundMeeting);
              handleTabChange('MINUTES');
            }}
            onAddNewRequest={() => handleOpenWarehouseModal()}
          />
        )}

        {/* Tab 2: Meeting Minutes View & Print (Separated Purchase vs Cash Requisitions) */}
        {(currentTab === 'MINUTES' || currentTab === 'MINUTES_CASH') && (
          <MeetingMinutesView
            meeting={activeMeeting}
            requests={requests}
            cashRequisitions={cashRequisitions}
            allMeetings={meetings}
            settings={settings}
            onSelectMeeting={(m) => setActiveMeeting(m)}
            onCreateNewMeeting={() => setIsNewMeetingModalOpen(true)}
            onCreateNewCashMeeting={handleCreateNewCashMeeting}
            onDispatchToTehran={handleDispatchToTehran}
            onBackToBoard={() =>
              handleTabChange(currentTab === 'MINUTES_CASH' ? 'CASH_REQUISITIONS' : 'REQUESTS')
            }
          />
        )}

        {/* Tab 3: Calendar Dashboard & Petty Cash Tracker */}
        {currentTab === 'CALENDAR' && (
          <div className="no-print">
            <CalendarDashboard
              requests={requests}
              cashRequisitions={cashRequisitions}
              settings={settings}
              onOpenFinanceModal={(req) => setFinanceModalReq(req)}
            />
          </div>
        )}

        {/* Tab 4: Tehran Direct Cash Requisitions */}
        {currentTab === 'CASH_REQUISITIONS' && (
          <div className="no-print">
            <CashRequisitionsView
              requisitions={cashRequisitions}
              currentRole={currentRole}
              onCreateRequisition={handleCreateCashRequisition}
              onApproveByManager={handleApproveCashRequisition}
              onDispatchToTehran={handleDispatchCashRequisition}
              onViewCashMinutes={() => handleTabChange('MINUTES_CASH')}
            />
          </div>
        )}

        {/* Tab 5: Analytics & Recharts */}
        {currentTab === 'ANALYTICS' && (
          <div className="no-print">
            <AnalyticsDashboard
              requests={requests}
              pettyCashCapTomans={settings.pettyCashTotalBudgetTomans}
              stockRecords={settings.warehouseStockRecords}
              onOpenNewWarehouseModal={handleOpenWarehouseModal}
            />
          </div>
        )}

        {/* Tab 6: Settings & Backup */}
        {currentTab === 'SETTINGS' && (
          <div className="no-print">
            <SettingsView
              settings={settings}
              onSaveSettings={handleSaveSettings}
              onRestoreBackup={handleRestoreBackup}
              onResetData={handleResetData}
              onRecalculateRequests={handleRecalculateRequests}
            />
          </div>
        )}
      </main>

      {/* App Footer: Factory & Software Creator Attribution */}
      <footer className="no-print mt-10 py-4 px-6 border-t border-slate-200/80 bg-white/70 text-slate-500 text-xs">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2.5 text-center sm:text-right">
          <div className="flex items-center gap-2">
            <span className="font-extrabold text-slate-800">کارخانه توس پیوند</span>
            <span className="text-slate-300">|</span>
            <span className="text-slate-600 font-medium">سامانه اولویت پرداخت، تدارکات و صورت‌جلسات رسمی</span>
          </div>
          <div className="text-[11px] text-slate-700 font-semibold bg-slate-100/90 px-3 py-1 rounded-full border border-slate-200 shadow-2xs">
            تولید شده توسط سید محمود سید محمدی
          </div>
        </div>
      </footer>

      {/* Modals */}
      {/* 1. Warehouse Submission Modal */}
      <WarehouseFormModal
        isOpen={isWarehouseModalOpen}
        onClose={() => {
          setIsWarehouseModalOpen(false);
          setWarehouseModalPrefill(null);
        }}
        onSubmit={handleAddWarehouseRequest}
        currentUser={currentUser}
        initialData={warehouseModalPrefill}
      />

      {/* 2. Factory Manager Approval Modal */}
      <ManagerApprovalModal
        request={managerModalReq}
        isOpen={!!managerModalReq}
        onClose={() => setManagerModalReq(null)}
        onApprove={handleApproveManager}
        onReject={handleRejectManager}
      />

      {/* 3. Finance Completion Modal */}
      <FinanceCompletionModal
        request={financeModalReq}
        isOpen={!!financeModalReq}
        onClose={() => setFinanceModalReq(null)}
        onSubmitFinance={handleSubmitFinance}
        priorityConfig={settings.priorityConfig}
        currentUser={currentUser}
      />

      {/* 4. New Meeting Modal */}
      <NewMeetingModal
        isOpen={isNewMeetingModalOpen}
        onClose={() => setIsNewMeetingModalOpen(false)}
        availableRequests={availableForMeeting}
        onCreate={handleCreateMeeting}
        existingCount={meetings.length}
      />
    </div>
  );
}
