import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import { doc, onSnapshot, type Unsubscribe } from 'firebase/firestore';
import { CATALOG, SEED_PROJECTS } from './data/catalogData';
import {
  auth,
  clearDriveAccessToken,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
  setDriveAccessToken,
  SHARED_WORKSPACE_ID,
} from './firebase';
import type {
  AppState,
  BoqItem,
  CommandStaffMember,
  DailyAcceptanceItem,
  DailyEntry,
  DailyLogSheet,
  DailyPhotoItem,
  EquipmentPreset,
  LaborCrewPreset,
  LaborTuple,
  LocalRestoreSnapshot,
  MaterialPreset,
  Project,
  ProjectMeta,
  ProjectSchedule,
  QaStatus,
  QaTuple,
  RawSeedProject,
  RestoreSnapshotMeta,
  TabId,
  WeekBundle,
} from './types';
import {
  aggregate,
  DAY_NAMES,
  dayIndex,
  DEFAULT_WEEK,
  dmy,
  exportBoqCsv,
  fmtDateVn,
  getCat,
  getDefaultSafety,
  getDefaultSchedule,
  getProjectSchedule,
  getWeekBundle,
  STORAGE_KEY,
} from './utils/calculations';
import { HeaderBar } from './components/HeaderBar';
import { TabNav } from './components/TabNav';
import { OverviewTab } from './components/tabs/OverviewTab';
import { DailyReportTab } from './components/tabs/DailyReportTab';
import { WeeklyReportTab } from './components/tabs/WeeklyReportTab';
import { BoqTab } from './components/tabs/BoqTab';
import { QaTab } from './components/tabs/QaTab';
import { PhotosTab } from './components/tabs/PhotosTab';
import { SafetyTab } from './components/tabs/SafetyTab';
import {
  NewProjectModal,
  type NewProjectPayload,
} from './components/modals/NewProjectModal';
import { WeeklyReportModal } from './components/modals/WeeklyReportModal';
import { PWAInstallModal } from './components/modals/PWAInstallModal';
import { PrintExportModal } from './components/modals/PrintExportModal';
import { ScheduleModal } from './components/modals/ScheduleModal';
import { VariationModal } from './components/modals/VariationModal';
import {
  CloudSyncModal,
  formatSyncDateTime,
} from './components/modals/CloudSyncModal';
import { RestoreModal } from './components/modals/RestoreModal';
import {
  ScheduleBoqImportModal,
  type ScheduleBoqApplyPayload,
} from './components/modals/ScheduleBoqImportModal';
import {
  GoogleDriveModal,
  type DrivePickedAttachment,
  type DriveQuickUploadKind,
} from './components/modals/GoogleDriveModal';
import { UserGuideModal } from './components/modals/UserGuideModal';
import { useOnlineStatus, usePWAInstall } from './hooks/usePWAInstall';
import { exportDailyExcel, exportWeeklyExcel } from './utils/reportExport';
import { aggregateWeeklyFromDaily } from './utils/dailyConversions';
import {
  type CloudSyncMeta,
  createManualCloudSnapshot,
  ensureWorkspaceJoined,
  getDisplayName,
  hydrateProjectFromFirestore,
  loadCloudRestoreSnapshot,
  mergeProjects,
  parseWorkspaceMeta,
  sanitizeId,
  setWorkspaceTeamJoin,
  syncWorkspaceNow,
} from './utils/cloudSync';
import {
  formatSnapshotTime,
  loadLocalSnapshots,
  saveLocalSnapshot,
} from './utils/restoreSnapshots';
import { todayStr, weekRange } from './utils/calculations';
import { WifiOff } from 'lucide-react';

function createProjectFromSeed(seed: RawSeedProject): Project {
  const code = seed.id.toUpperCase();
  const cat = CATALOG[code];
  return {
    id: seed.id.toLowerCase(),
    code,
    name: seed.name,
    scope: seed.scope,
    meta: cat?.meta ? { ...cat.meta } : undefined,
    labor: seed.labor.map((r) => [...r] as Project['labor'][number]),
    materials: seed.materials.map((r) => [...r] as Project['materials'][number]),
    boq: cat?.boq ? cat.boq.map((b) => ({ ...b })) : [],
    cong: cat?.cong ? cat.cong.map((c) => ({ ...c })) : [],
    hoga: cat?.hoga ? cat.hoga.map((h) => ({ ...h })) : [],
    qa: seed.qa.map((q) => [...q] as Project['qa'][number]),
    photos: [...seed.photos],
    photoData: [],
    entries: [],
    dailyLogs: {},
    safety: getDefaultSafety(),
    schedule: getDefaultSchedule(),
    weekData: {},
  };
}

function createInitialState(): AppState {
  const projects = SEED_PROJECTS.map(createProjectFromSeed);
  return {
    activeProjectId: projects[0].id,
    week: DEFAULT_WEEK,
    projects,
  };
}

function hydrateProject(p: Project): Project {
  const cat = getCat(p);
  return {
    ...p,
    meta: p.meta ?? { ...cat.meta },
    schedule: p.schedule ?? getDefaultSchedule(p),
    boq: p.boq && p.boq.length > 0 ? p.boq : cat.boq.map((b) => ({ ...b })),
    cong: p.cong && p.cong.length > 0 ? p.cong : cat.cong.map((c) => ({ ...c })),
    hoga: p.hoga && p.hoga.length > 0 ? p.hoga : cat.hoga.map((h) => ({ ...h })),
    photoData: p.photoData ?? [],
    entries: p.entries ?? [],
    dailyLogs: p.dailyLogs ?? {},
    safety: p.safety ?? getDefaultSafety(),
    weekData: p.weekData ?? {},
  };
}

function loadInitialState(): AppState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<AppState>;
      if (parsed && Array.isArray(parsed.projects) && parsed.projects.length > 0) {
        return {
          activeProjectId: parsed.activeProjectId || parsed.projects[0].id,
          week: parsed.week || DEFAULT_WEEK,
          projects: parsed.projects.map(hydrateProject),
        };
      }
    }
  } catch {
    // fallback to seed state
  }
  return createInitialState();
}

export default function App() {
  const [state, setState] = useState<AppState>(() => loadInitialState());
  const [activeTab, setActiveTab] = useState<TabId>('t1');
  const [newProjectOpen, setNewProjectOpen] = useState(false);
  const [dailyInitialBoqR, setDailyInitialBoqR] = useState<number | null>(null);
  const [weeklyModalOpen, setWeeklyModalOpen] = useState(false);
  const [installModalOpen, setInstallModalOpen] = useState(false);
  const [printExportOpen, setPrintExportOpen] = useState(false);
  const [scheduleModalOpen, setScheduleModalOpen] = useState(false);
  const [scheduleBoqImportOpen, setScheduleBoqImportOpen] = useState(false);
  const [variationModalOpen, setVariationModalOpen] = useState(false);
  const [cloudModalOpen, setCloudModalOpen] = useState(false);
  const [restoreModalOpen, setRestoreModalOpen] = useState(false);
  const [guideModalOpen, setGuideModalOpen] = useState(false);
  const [guideSection, setGuideSection] = useState<'guide' | 'install'>('guide');
  const [driveModalOpen, setDriveModalOpen] = useState(false);
  const [driveModalMode, setDriveModalMode] = useState<'manage' | 'pick_schedule' | 'pick_daily'>(
    'manage'
  );
  const [driveQuickUpload, setDriveQuickUpload] = useState<DriveQuickUploadKind | null>(null);
  const [pendingScheduleDriveFile, setPendingScheduleDriveFile] =
    useState<DrivePickedAttachment | null>(null);
  const [pendingDailyDriveFile, setPendingDailyDriveFile] =
    useState<DrivePickedAttachment | null>(null);
  const [dailySmartOpenSignal, setDailySmartOpenSignal] = useState(0);
  const [restoring, setRestoring] = useState(false);
  const [localSnapshots, setLocalSnapshots] = useState<LocalRestoreSnapshot[]>(() =>
    loadLocalSnapshots()
  );
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const { isInstallable, isInstalled, isIOS, isAndroid, install } = usePWAInstall();
  const isOnline = useOnlineStatus();

  // Firebase Cloud Sync State
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [cloudMeta, setCloudMeta] = useState<CloudSyncMeta | null>(null);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [hasPendingLocalChanges, setHasPendingLocalChanges] = useState(false);

  const stateRef = useRef<AppState>(state);
  stateRef.current = state;
  const dirtyProjectIdsRef = useRef<Set<string>>(new Set());
  const dirtyDatesRef = useRef<Set<string>>(new Set());
  const deletedEntryIdsRef = useRef<Set<string>>(new Set());
  const deletedProjectIdsRef = useRef<Set<string>>(new Set());

  const currentDailyDate = useMemo(() => {
    const [a, b] = weekRange(state.week);
    const t = todayStr();
    return t >= a && t <= b ? t : a;
  }, [state.week]);
  const [activeDailyDate, setActiveDailyDate] = useState<string>(currentDailyDate);

  useEffect(() => {
    setActiveDailyDate(currentDailyDate);
  }, [currentDailyDate]);

  const openDailyReport = useCallback((boqRowR?: number) => {
    setDailyInitialBoqR(boqRowR ?? null);
    setActiveTab('daily');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const openDailyDate = useCallback((dateStr: string) => {
    setDailyInitialBoqR(null);
    setActiveDailyDate(dateStr);
    setActiveTab('daily');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handlePrintDaily = useCallback(() => {
    document.body.classList.remove('print-weekly');
    setActiveTab('daily');
    window.setTimeout(() => {
      window.print();
    }, 180);
  }, []);

  const handlePrintWeekly = useCallback(() => {
    setWeeklyModalOpen(true);
    window.setTimeout(() => {
      document.body.classList.add('print-weekly');
      const cleanup = () => document.body.classList.remove('print-weekly');
      window.addEventListener('afterprint', cleanup, { once: true });
      window.print();
    }, 180);
  }, []);

  const openUserGuide = useCallback((section: 'guide' | 'install' = 'guide') => {
    setGuideSection(section);
    setGuideModalOpen(true);
  }, []);

  const openDriveManage = useCallback((quickUpload: DriveQuickUploadKind | null = null) => {
    setDriveModalMode('manage');
    setDriveQuickUpload(quickUpload);
    setDriveModalOpen(true);
  }, []);

  const openDrivePicker = useCallback((mode: 'pick_schedule' | 'pick_daily') => {
    setDriveModalMode(mode);
    setDriveQuickUpload(null);
    setDriveModalOpen(true);
  }, []);

  const warnedFullRef = useRef(false);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastMsg(null);
    }, 3200);
  }, []);

  // Persist to localStorage whenever state updates
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      if (!warnedFullRef.current) {
        warnedFullRef.current = true;
        showToast(
          'Bộ nhớ trình duyệt đã đầy — ảnh mới chỉ lưu tạm, hãy xóa bớt ảnh cũ.'
        );
      }
    }
  }, [state, showToast]);

  // Firebase Auth listener & initial workspace join
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      if (!nextUser) {
        setCloudMeta(null);
        setSyncError(null);
        return;
      }

      setSyncing(true);
      setSyncError(null);
      try {
        const joined = await ensureWorkspaceJoined(nextUser, stateRef.current);
        setCloudMeta(joined.meta);
        if (!joined.isNewlyCreated && joined.remoteProjects.length > 0) {
          setState((prev) => {
            const mergedProjects = mergeProjects(
              joined.remoteProjects,
              prev.projects,
              dirtyProjectIdsRef.current,
              dirtyDatesRef.current,
              deletedEntryIdsRef.current,
              deletedProjectIdsRef.current
            );
            const activeExists = mergedProjects.some((p) => p.id === prev.activeProjectId);
            return {
              ...prev,
              activeProjectId: activeExists
                ? prev.activeProjectId
                : mergedProjects[0]?.id || prev.activeProjectId,
              projects: mergedProjects,
            };
          });
        }
        showToast(
          `Đã kết nối dữ liệu chung (${formatSyncDateTime(joined.meta.lastSyncedAt)}).`
        );
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        setSyncError(
          msg.includes('permission') || msg.includes('PERMISSION_DENIED')
            ? 'Tài khoản chưa được cấp quyền vào nhóm chung hoặc quản trị viên đã khóa tự động tham gia.'
            : 'Không thể kết nối máy chủ đồng bộ. Vui lòng kiểm tra mạng.'
        );
      } finally {
        setSyncing(false);
      }
    });
    return () => unsub();
  }, [showToast]);

  // Real-time workspace & projects listeners when signed in
  const subscribedIdsKey = (cloudMeta?.projectIds || []).join(',');
  useEffect(() => {
    if (!user) return;
    const wsPath = `workspaces/${SHARED_WORKSPACE_ID}`;
    const unsubWs = onSnapshot(
      doc(db, 'workspaces', SHARED_WORKSPACE_ID),
      (snap) => {
        if (!snap.exists()) return;
        const nextMeta = parseWorkspaceMeta(
          snap.data() as Record<string, unknown>,
          cloudMeta?.role || 'engineer'
        );
        setCloudMeta((prev) => ({
          ...nextMeta,
          role: prev?.role || nextMeta.role,
        }));
      },
      (error) => {
        handleFirestoreError(error, OperationType.GET, wsPath);
      }
    );

    const projectUnsubs: Unsubscribe[] = (cloudMeta?.projectIds || []).map((pid) => {
      const cleanId = sanitizeId(pid, 'proj');
      const pPath = `workspaces/${SHARED_WORKSPACE_ID}/projects/${cleanId}`;
      return onSnapshot(
        doc(db, 'workspaces', SHARED_WORKSPACE_ID, 'projects', cleanId),
        async (snap) => {
          if (!snap.exists() || snap.metadata.hasPendingWrites) return;
          try {
            const hydrated = await hydrateProjectFromFirestore(
              snap.data() as Record<string, unknown>
            );
            setState((prev) => {
              const mergedList = mergeProjects(
                [hydrated],
                prev.projects,
                dirtyProjectIdsRef.current,
                dirtyDatesRef.current,
                deletedEntryIdsRef.current,
                deletedProjectIdsRef.current
              );
              return {
                ...prev,
                projects: mergedList,
              };
            });
          } catch (err) {
            console.error('Error hydrating project snapshot:', err);
          }
        },
        (error) => {
          handleFirestoreError(error, OperationType.GET, pPath);
        }
      );
    });

    return () => {
      unsubWs();
      projectUnsubs.forEach((u) => u());
    };
  }, [user, subscribedIdsKey, cloudMeta?.role]);

  const handleGoogleSignIn = useCallback(async () => {
    setAuthLoading(true);
    setSyncError(null);
    try {
      const result = await signInWithPopup(auth, googleProvider);
      const credential = GoogleAuthProvider.credentialFromResult(result);
      if (credential?.accessToken) {
        setDriveAccessToken(credential.accessToken);
      }
      setCloudModalOpen(false);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (!msg.includes('popup-closed-by-user')) {
        setSyncError('Đăng nhập Google chưa thành công. Vui lòng thử lại.');
      }
    } finally {
      setAuthLoading(false);
    }
  }, []);

  const handleGoogleSignOut = useCallback(async () => {
    clearDriveAccessToken();
    await signOut(auth);
    setCloudMeta(null);
    setHasPendingLocalChanges(false);
    dirtyProjectIdsRef.current.clear();
    dirtyDatesRef.current.clear();
    deletedEntryIdsRef.current.clear();
    deletedProjectIdsRef.current.clear();
    showToast('Đã đăng xuất khỏi tài khoản đồng bộ.');
  }, [showToast]);

  const recordLocalSnapshot = useCallback(
    (reason: string) => {
      const next = saveLocalSnapshot(
        stateRef.current,
        reason,
        user ? getDisplayName(user) : 'Thiết bị này',
        cloudMeta?.syncCounter || 0
      );
      setLocalSnapshots(next);
    },
    [user, cloudMeta?.syncCounter]
  );

  const handleSyncNow = useCallback(
    async (forcePushAll = false) => {
      if (!user) {
        setCloudModalOpen(true);
        return;
      }
      recordLocalSnapshot(
        forcePushAll
          ? 'Trước khi đẩy toàn bộ lên đám mây chung'
          : 'Trước khi đồng bộ hóa dữ liệu'
      );
      setSyncing(true);
      setSyncError(null);
      try {
        const res = await syncWorkspaceNow({
          localState: stateRef.current,
          user,
          role: cloudMeta?.role || 'engineer',
          dirtyProjectIds: dirtyProjectIdsRef.current,
          dirtyDates: dirtyDatesRef.current,
          deletedEntryIds: deletedEntryIdsRef.current,
          deletedProjectIds: deletedProjectIdsRef.current,
          forcePushAll,
        });
        dirtyProjectIdsRef.current.clear();
        dirtyDatesRef.current.clear();
        deletedEntryIdsRef.current.clear();
        deletedProjectIdsRef.current.clear();
        setHasPendingLocalChanges(false);
        setState(res.mergedState);
        setCloudMeta(res.meta);
        showToast(
          `Đã đồng bộ dữ liệu chung lúc ${formatSyncDateTime(res.meta.lastSyncedAt)}.`
        );
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        setSyncError(
          msg.includes('PERMISSION_DENIED') || msg.includes('permission')
            ? 'Không có quyền ghi dữ liệu. Vui lòng kiểm tra trạng thái thành viên.'
            : 'Đồng bộ thất bại — dữ liệu vẫn lưu an toàn trên máy để thử lại.'
        );
        showToast('Chưa đồng bộ được lên đám mây — vui lòng thử lại.');
      } finally {
        setSyncing(false);
      }
    },
    [user, cloudMeta?.role, recordLocalSnapshot, showToast]
  );

  const handleToggleAllowTeamJoin = useCallback(
    async (nextAllow: boolean) => {
      if (!user) return;
      try {
        await setWorkspaceTeamJoin(nextAllow, user);
        setCloudMeta((prev) => (prev ? { ...prev, allowTeamJoin: nextAllow } : prev));
        showToast(
          nextAllow
            ? 'Đã bật cho phép kỹ sư tự động tham gia nhóm chung.'
            : 'Đã khóa tự động tham gia nhóm mới.'
        );
      } catch {
        showToast('Không thể thay đổi quyền tham gia nhóm.');
      }
    },
    [user, showToast]
  );

  const activeProject = useMemo(
    () =>
      state.projects.find((p) => p.id === state.activeProjectId) ||
      state.projects[0],
    [state.projects, state.activeProjectId]
  );

  const weekBundle = useMemo(
    () => getWeekBundle(activeProject, state.week),
    [activeProject, state.week]
  );

  const activeAgg = useMemo(
    () => aggregate(activeProject, state.week),
    [activeProject, state.week]
  );

  const weeklyDailySummary = useMemo(
    () => aggregateWeeklyFromDaily(activeProject, state.week),
    [activeProject, state.week]
  );

  const markProjectDirty = useCallback((projectId: string) => {
    dirtyProjectIdsRef.current.add(projectId);
    setHasPendingLocalChanges(true);
  }, []);

  const updateActiveProject = useCallback(
    (updater: (prev: Project) => Project) => {
      markProjectDirty(activeProject.id);
      setState((prev) => ({
        ...prev,
        projects: prev.projects.map((p) =>
          p.id === activeProject.id ? updater(p) : p
        ),
      }));
    },
    [activeProject.id, markProjectDirty]
  );

  const updateCurrentWeekBundle = useCallback(
    (patch: Partial<WeekBundle>) => {
      updateActiveProject((prev) => {
        const current = getWeekBundle(prev, state.week);
        const merged: WeekBundle = { ...current, ...patch };
        if (state.week === DEFAULT_WEEK) {
          return {
            ...prev,
            labor: merged.labor,
            materials: merged.materials,
            qa: merged.qa,
            photos: merged.photos,
            photoData: merged.photoData,
            safety: merged.safety,
          };
        }
        return {
          ...prev,
          weekData: {
            ...(prev.weekData || {}),
            [state.week]: merged,
          },
        };
      });
    },
    [updateActiveProject, state.week]
  );

  const handleCreateProject = (payload: NewProjectPayload) => {
    const id = 'proj_' + Date.now();
    let newProj: Project;

    if (payload.template === 'PK2' || payload.template === 'PK5') {
      const tpl = CATALOG[payload.template];
      newProj = {
        id,
        code: payload.template,
        name: payload.name,
        scope: payload.scope,
        meta: {
          ...tpl.meta,
          congtrinh: payload.meta.congtrinh || payload.name,
          hangmuc: payload.meta.hangmuc || payload.scope,
          nhathau: payload.meta.nhathau || 'CÔNG TY TNHH HÀ XANH HOUSE',
        },
        labor: [
          ['Thứ 2', 'Nắng ráo', 25, 25, 'Chuẩn bị mặt bằng & định vị tim tuyến'],
          ['Thứ 3', 'Nắng ráo', 25, 25, 'Triển khai thi công'],
          ['Thứ 4', 'Nắng ráo', 25, 25, 'Triển khai thi công'],
          ['Thứ 5', 'Nắng ráo', 25, 25, 'Triển khai thi công'],
          ['Thứ 6', 'Nắng ráo', 25, 25, 'Kiểm tra chất lượng & nghiệm thu'],
          ['Thứ 7', 'Nắng nhẹ', 20, 20, 'Tập kết vật tư & vệ sinh công trường'],
          ['Chủ nhật', 'Nghỉ / Trực bảo vệ', 4, 4, 'Trực bảo vệ công trường'],
        ],
        materials: [
          ['VT-01', 'Vật tư thi công chính', 'm3', 100, 'Tập kết tại công trường'],
        ],
        boq: tpl.boq.map((b) => ({ ...b, prev: 0, cur: 0 })),
        cong: tpl.cong.map((c) => ({ ...c, kyNay: false })),
        hoga: tpl.hoga.map((h) => ({ ...h, kyNay: false })),
        qa: [['Nghiệm thu chất lượng công việc', 'Đạt', 'Cập nhật theo tuần']],
        photos: [`Ảnh hiện trường dự án ${payload.name}`],
        photoData: [],
        entries: [],
        safety: getDefaultSafety(),
        weekData: {},
      };
    } else {
      newProj = {
        id,
        code: null,
        name: payload.name,
        scope: payload.scope,
        meta: payload.meta,
        labor: [
          ['Thứ 2', 'Nắng ráo', 20, 20, ''],
          ['Thứ 3', 'Nắng ráo', 20, 20, ''],
          ['Thứ 4', 'Nắng ráo', 20, 20, ''],
          ['Thứ 5', 'Nắng ráo', 20, 20, ''],
          ['Thứ 6', 'Nắng ráo', 20, 20, ''],
          ['Thứ 7', 'Nắng ráo', 15, 15, ''],
          ['Chủ nhật', 'Nghỉ', 0, 0, ''],
        ],
        materials: [
          ['VT-01', 'Vật tư thi công chính', 'm3', 100, 'Tập kết tại công trường'],
        ],
        boq: [
          {
            r: 1,
            stt: '1',
            name: payload.sampleTask,
            unit: payload.sampleUnit,
            hd: payload.sampleHd,
            prev: 0,
            cur: 0,
            s1: payload.name,
            s2: null,
            s3: null,
          },
        ],
        cong: [],
        hoga: [],
        qa: [['Nghiệm thu chất lượng công việc', 'Đạt', 'Đang cập nhật']],
        photos: [`Ảnh hiện trường dự án ${payload.name}`],
        photoData: [],
        entries: [],
        safety: getDefaultSafety(),
        weekData: {},
      };
    }

    markProjectDirty(id);
    setState((prev) => ({
      ...prev,
      activeProjectId: id,
      projects: [...prev.projects, newProj],
    }));
    showToast(`Đã tạo dự án "${payload.name}"`);
  };

  const handleDuplicateProject = () => {
    const id = 'proj_' + Date.now();
    const clone: Project = {
      ...JSON.parse(JSON.stringify(activeProject)),
      id,
      name: `${activeProject.name} (Bản sao)`,
    };
    markProjectDirty(id);
    setState((prev) => ({
      ...prev,
      activeProjectId: id,
      projects: [...prev.projects, clone],
    }));
    showToast(`Đã nhân bản dự án "${activeProject.name}"`);
  };

  const handleDeleteProject = () => {
    if (state.projects.length <= 1) return;
    deletedProjectIdsRef.current.add(activeProject.id);
    dirtyProjectIdsRef.current.delete(activeProject.id);
    setHasPendingLocalChanges(true);
    const remaining = state.projects.filter((p) => p.id !== activeProject.id);
    setState((prev) => ({
      ...prev,
      activeProjectId: remaining[0].id,
      projects: remaining,
    }));
    showToast(`Đã xóa dự án "${activeProject.name}"`);
  };

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], {
      type: 'application/json;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `HaXanhHouse_Backup_${state.week}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Đã xuất file sao lưu JSON.');
  };

  const restoreFromJsonText = useCallback(
    (text: string, sourceLabel = 'file JSON'): boolean => {
      try {
        const parsed = JSON.parse(text) as Partial<AppState>;
        if (!parsed || !Array.isArray(parsed.projects) || parsed.projects.length === 0) {
          showToast('File JSON không đúng định dạng báo cáo.');
          return false;
        }
        recordLocalSnapshot(`Trước khi khôi phục từ ${sourceLabel}`);
        const nextProjects = parsed.projects.map(hydrateProject);
        nextProjects.forEach((p) => markProjectDirty(p.id));
        setState({
          activeProjectId: parsed.activeProjectId || nextProjects[0].id,
          week: parsed.week || DEFAULT_WEEK,
          projects: nextProjects,
        });
        setRestoreModalOpen(false);
        showToast(`Đã khôi phục dữ liệu từ ${sourceLabel} thành công.`);
        return true;
      } catch {
        showToast(`Không thể đọc ${sourceLabel} sao lưu.`);
        return false;
      }
    },
    [recordLocalSnapshot, markProjectDirty, showToast]
  );

  const handleImportJson = async (file: File) => {
    try {
      const text = await file.text();
      restoreFromJsonText(text, `tệp ${file.name}`);
    } catch {
      showToast('Không thể đọc file JSON sao lưu.');
    }
  };

  const handleResetDefaults = () => {
    recordLocalSnapshot('Trước khi đặt lại dữ liệu mẫu gốc');
    const fresh = createInitialState();
    fresh.projects.forEach((p) => markProjectDirty(p.id));
    setState(fresh);
    showToast('Đã khôi phục dữ liệu mẫu ban đầu.');
  };

  const handleCreateCheckpoint = useCallback(
    async (reason: string) => {
      recordLocalSnapshot(reason);
      if (user) {
        try {
          const nextRecent = await createManualCloudSnapshot({
            state: stateRef.current,
            user,
            reason,
            syncCounter: cloudMeta?.syncCounter || 0,
            existingRecent: cloudMeta?.recentSnapshots || [],
          });
          setCloudMeta((prev) => (prev ? { ...prev, recentSnapshots: nextRecent } : prev));
          showToast('Đã tạo mốc sao lưu trên máy & đám mây chung.');
          return;
        } catch {
          showToast('Đã lưu mốc trên máy (chưa đẩy được lên đám mây).');
          return;
        }
      }
      showToast('Đã tạo mốc sao lưu trên máy này.');
    },
    [recordLocalSnapshot, user, cloudMeta?.syncCounter, cloudMeta?.recentSnapshots, showToast]
  );

  const handleRestoreSnapshot = useCallback(
    async (snapshot: RestoreSnapshotMeta, syncToCloudAfter: boolean) => {
      setRestoring(true);
      try {
        recordLocalSnapshot(`Dự phòng tự động trước khi khôi phục về ${formatSnapshotTime(snapshot.createdAtIso)}`);

        let targetState: AppState | null = null;
        if (snapshot.source === 'cloud') {
          targetState = await loadCloudRestoreSnapshot(snapshot.id);
        } else {
          const localMatch = loadLocalSnapshots().find((s) => s.id === snapshot.id);
          targetState = localMatch?.state ?? null;
        }

        if (!targetState || !Array.isArray(targetState.projects) || targetState.projects.length === 0) {
          showToast('Không tìm thấy dữ liệu của mốc thời gian đã chọn.');
          return;
        }

        const restoredProjects = targetState.projects.map(hydrateProject);
        const restoredIdSet = new Set(restoredProjects.map((p) => sanitizeId(p.id, 'proj')));
        const currentIds = new Set([
          ...stateRef.current.projects.map((p) => sanitizeId(p.id, 'proj')),
          ...(cloudMeta?.projectIds || []).map((id) => sanitizeId(id, 'proj')),
        ]);

        deletedEntryIdsRef.current.clear();
        dirtyDatesRef.current.clear();
        dirtyProjectIdsRef.current.clear();
        deletedProjectIdsRef.current.clear();
        currentIds.forEach((pid) => {
          if (!restoredIdSet.has(pid)) {
            deletedProjectIdsRef.current.add(pid);
          }
        });
        restoredProjects.forEach((p) => dirtyProjectIdsRef.current.add(p.id));

        const activeExists = restoredProjects.some((p) => p.id === targetState.activeProjectId);
        const nextState: AppState = {
          activeProjectId: activeExists ? targetState.activeProjectId : restoredProjects[0].id,
          week: targetState.week || DEFAULT_WEEK,
          projects: restoredProjects,
        };

        stateRef.current = nextState;
        setState(nextState);
        setHasPendingLocalChanges(true);

        if (syncToCloudAfter && user) {
          setSyncing(true);
          try {
            const res = await syncWorkspaceNow({
              localState: nextState,
              user,
              role: cloudMeta?.role || 'engineer',
              dirtyProjectIds: dirtyProjectIdsRef.current,
              dirtyDates: dirtyDatesRef.current,
              deletedEntryIds: deletedEntryIdsRef.current,
              deletedProjectIds: deletedProjectIdsRef.current,
              forcePushAll: true,
            });
            dirtyProjectIdsRef.current.clear();
            dirtyDatesRef.current.clear();
            deletedEntryIdsRef.current.clear();
            deletedProjectIdsRef.current.clear();
            setHasPendingLocalChanges(false);
            setState(res.mergedState);
            setCloudMeta(res.meta);
            showToast(
              `Đã khôi phục & đồng bộ về mốc ${formatSnapshotTime(snapshot.createdAtIso)}.`
            );
          } catch {
            showToast(
              `Đã khôi phục trên máy về mốc ${formatSnapshotTime(snapshot.createdAtIso)} (nhấn Đồng bộ hóa để đẩy lại lên nhóm).`
            );
          } finally {
            setSyncing(false);
          }
        } else {
          showToast(
            `Đã khôi phục dữ liệu trên máy về mốc ${formatSnapshotTime(snapshot.createdAtIso)}.`
          );
        }
        setRestoreModalOpen(false);
      } catch {
        showToast('Không thể khôi phục mốc dữ liệu này.');
      } finally {
        setRestoring(false);
      }
    },
    [recordLocalSnapshot, cloudMeta?.projectIds, cloudMeta?.role, user, showToast]
  );

  const handleUpdateProjectPresets = useCallback(
    (
      crewPresets: LaborCrewPreset[],
      equipmentPresets: EquipmentPreset[],
      commandStaffDefaults: CommandStaffMember[],
      materialPresets: MaterialPreset[]
    ) => {
      updateActiveProject((prev) => ({
        ...prev,
        crewPresets,
        equipmentPresets,
        meta: {
          ...(prev.meta ?? getCat(prev).meta),
          commandStaffDefaults,
          materialPresets,
        },
      }));
    },
    [updateActiveProject]
  );

  const handleUpdateProjectMeta = (patch: {
    name: string;
    scope: string;
    meta: ProjectMeta;
    toastMessage?: string;
  }) => {
    updateActiveProject((prev) => ({
      ...prev,
      name: patch.name,
      scope: patch.scope,
      meta: patch.meta,
    }));
    showToast(patch.toastMessage || 'Đã cập nhật thông tin dự án & hợp đồng.');
  };

  const handleUpdateSchedule = (nextSchedule: ProjectSchedule) => {
    updateActiveProject((prev) => ({
      ...prev,
      schedule: nextSchedule,
    }));
    showToast('Đã cập nhật tiến độ & gia hạn hợp đồng.');
  };

  const handleApplyScheduleBoqUpdate = useCallback(
    (payload: ScheduleBoqApplyPayload) => {
      recordLocalSnapshot('Trước khi AI cập nhật BOQ từ file tiến độ');
      let updatedCount = 0;
      let addedCount = 0;

      updateActiveProject((prev) => {
        const baseCat = getCat(prev);
        let nextBoq = (prev.boq && prev.boq.length > 0 ? prev.boq : baseCat.boq).map((b) => ({
          ...b,
        }));
        let maxR = nextBoq.reduce((m, b) => Math.max(m, b.r), 0);

        const entryCumMap: Record<string, number> = {};
        (prev.entries || []).forEach((e) => {
          Object.entries(e.q || {}).forEach(([k, v]) => {
            entryCumMap[k] = (entryCumMap[k] || 0) + (Number(v) || 0);
          });
        });

        const deltaQtyMap: Record<string, number> = {};
        const handledRs = new Set<number>();

        if (payload.applyBoq) {
          payload.boqRows.forEach((row) => {
            if (row.boqRowR > 0) {
              const targetIdx = nextBoq.findIndex((b) => b.r === row.boqRowR);
              if (targetIdx !== -1) {
                const curItem = nextBoq[targetIdx];
                handledRs.add(curItem.r);
                const eCum = entryCumMap[String(curItem.r)] || 0;
                const oldCum = (curItem.prev || 0) + (curItem.cur || 0) + eCum;

                const nextHd =
                  row.contractQty !== null && row.contractQty !== undefined
                    ? row.contractQty
                    : curItem.hd;
                const nextVarQty =
                  row.variationQty !== null && row.variationQty !== undefined
                    ? row.variationQty
                    : curItem.varQty;
                const nextUnitPrice =
                  row.unitPrice !== null && row.unitPrice !== undefined
                    ? row.unitPrice
                    : curItem.unitPrice;
                const nextVarNote = row.note ? row.note : curItem.varNote;

                if (payload.boqUpdateMode === 'sync_cumulative') {
                  const nextPrev = Math.max(
                    0,
                    Number((row.targetCompletedQty - eCum).toFixed(3))
                  );
                  nextBoq[targetIdx] = {
                    ...curItem,
                    hd: nextHd,
                    prev: nextPrev,
                    cur: 0,
                    varQty: nextVarQty,
                    unitPrice: nextUnitPrice,
                    varNote: nextVarNote,
                  };
                } else {
                  const delta = Number((row.targetCompletedQty - oldCum).toFixed(3));
                  if (delta > 0) {
                    deltaQtyMap[String(curItem.r)] =
                      (deltaQtyMap[String(curItem.r)] || 0) + delta;
                  }
                  nextBoq[targetIdx] = {
                    ...curItem,
                    hd: nextHd,
                    varQty: nextVarQty,
                    unitPrice: nextUnitPrice,
                    varNote: nextVarNote,
                  };
                }
                updatedCount++;
                return;
              }
            }

            // Add brand-new BOQ row
            maxR += 1;
            const newR = maxR;
            handledRs.add(newR);
            const hdVal =
              row.contractQty !== null && row.contractQty !== undefined
                ? row.contractQty
                : row.targetCompletedQty;
            nextBoq = [
              ...nextBoq,
              {
                r: newR,
                stt: row.stt || `PS.${nextBoq.length + 1}`,
                name: row.workName,
                unit: row.unit || 'đv',
                hd: hdVal,
                prev:
                  payload.boqUpdateMode === 'sync_cumulative'
                    ? Math.max(0, Number(row.targetCompletedQty.toFixed(3)))
                    : 0,
                cur: 0,
                s1: row.s1 || 'CẬP NHẬT TỪ TIẾN ĐỘ',
                s2: row.s2 || null,
                s3: null,
                unitPrice: row.unitPrice ?? 0,
                varQty: row.variationQty ?? 0,
                varNote: row.note || `Bổ sung từ tiến độ ${fmtDateVn(payload.asOfDate)}`,
                isVariationItem: true,
              },
            ];
            if (payload.boqUpdateMode === 'delta_entry' && row.targetCompletedQty > 0) {
              deltaQtyMap[String(newR)] = row.targetCompletedQty;
            }
            addedCount++;
          });

          // Apply converted high-level fieldTasks (e.g. "Cống D600: 50m")
          const taskAggByR: Record<string, number> = {};
          payload.convertedTasks.forEach((ct) => {
            Object.entries(ct.q || {}).forEach(([k, v]) => {
              const rNum = Number(k);
              if (!handledRs.has(rNum) && Number(v) > 0) {
                taskAggByR[k] = (taskAggByR[k] || 0) + Number(v);
              }
            });
          });

          Object.entries(taskAggByR).forEach(([k, qtyVal]) => {
            const rNum = Number(k);
            const idx = nextBoq.findIndex((b) => b.r === rNum);
            if (idx === -1) return;
            const curItem = nextBoq[idx];
            const eCum = entryCumMap[k] || 0;
            const oldCum = (curItem.prev || 0) + (curItem.cur || 0) + eCum;
            if (payload.boqUpdateMode === 'sync_cumulative') {
              nextBoq[idx] = {
                ...curItem,
                prev: Math.max(0, Number((qtyVal - eCum).toFixed(3))),
                cur: 0,
              };
            } else {
              const delta = Number((qtyVal - oldCum).toFixed(3));
              if (delta > 0) {
                deltaQtyMap[k] = (deltaQtyMap[k] || 0) + delta;
              }
            }
            updatedCount++;
          });
        }

        const nextEntries = [...(prev.entries || [])];
        if (payload.applyBoq && Object.keys(deltaQtyMap).length > 0) {
          nextEntries.push({
            id: 'e' + Date.now() + Math.floor(Math.random() * 1000),
            date: payload.asOfDate || todayStr(),
            kind: 'khac',
            title: `Cập nhật BOQ theo tiến độ (${fmtDateVn(payload.asOfDate || todayStr())})`,
            q: deltaQtyMap,
            note: 'Tự động cập nhật từ file Excel / PDF tiến độ',
          });
        }

        let nextSchedule = prev.schedule ?? getDefaultSchedule(prev);
        if (payload.applySchedule) {
          const sp = payload.schedulePatch;
          const nextContractEnd = sp.contractEndDate || nextSchedule.contractEndDate;
          const nextExtDays =
            sp.extensionDays !== null && sp.extensionDays !== undefined
              ? sp.extensionDays
              : nextSchedule.extensionDays;
          const nextExtEnd = sp.extendedEndDate || nextSchedule.extendedEndDate;

          const nextMilestones =
            payload.milestones.length > 0
              ? payload.milestones.map((m, idx) => ({
                  id: `ms_ai_${Date.now()}_${idx}`,
                  name: m.name,
                  plannedStart: m.plannedStart || sp.startDate || nextSchedule.startDate,
                  plannedEnd: m.plannedEnd || nextContractEnd,
                  extendedEnd: m.extendedEnd || m.plannedEnd || nextExtEnd,
                  progressPct: m.progressPct,
                  note: m.note,
                }))
              : nextSchedule.milestones;

          nextSchedule = {
            ...nextSchedule,
            startDate: sp.startDate || nextSchedule.startDate,
            contractEndDate: nextContractEnd,
            extendedEndDate: nextExtEnd,
            extensionDays: nextExtDays,
            actualProgressPct:
              sp.actualProgressPct !== null && sp.actualProgressPct !== undefined
                ? sp.actualProgressPct
                : nextSchedule.actualProgressPct,
            status: sp.status || nextSchedule.status,
            updateNote: sp.updateNote || nextSchedule.updateNote,
            milestones: nextMilestones,
          };
        }

        return {
          ...prev,
          boq: nextBoq,
          entries: nextEntries,
          schedule: nextSchedule,
        };
      });

      const summaryParts: string[] = [];
      if (updatedCount > 0) summaryParts.push(`cập nhật ${updatedCount} đầu mục BOQ`);
      if (addedCount > 0) summaryParts.push(`bổ sung ${addedCount} đầu mục mới`);
      if (payload.applySchedule) summaryParts.push('đồng bộ tiến độ dự án');
      showToast(
        summaryParts.length > 0
          ? `Đã ${summaryParts.join(', ')} từ file tiến độ.`
          : 'Đã lưu cập nhật từ file tiến độ.'
      );
    },
    [recordLocalSnapshot, updateActiveProject, showToast]
  );

  const handleAddBoqItem = (item: Omit<BoqItem, 'r'>) => {
    updateActiveProject((prev) => {
      const currentBoq = prev.boq && prev.boq.length > 0 ? prev.boq : getCat(prev).boq;
      const maxR = currentBoq.reduce((m, b) => Math.max(m, b.r), 0);
      const nextItem: BoqItem = { ...item, r: maxR + 1 };
      return {
        ...prev,
        boq: [...currentBoq, nextItem],
      };
    });
  };

  const handleUpdateBoqItem = (r: number, patch: Partial<BoqItem>) => {
    updateActiveProject((prev) => {
      const currentBoq = prev.boq && prev.boq.length > 0 ? prev.boq : getCat(prev).boq;
      return {
        ...prev,
        boq: currentBoq.map((b) => (b.r === r ? { ...b, ...patch } : b)),
      };
    });
  };

  const handleDeleteBoqItem = (r: number) => {
    updateActiveProject((prev) => {
      const currentBoq = prev.boq && prev.boq.length > 0 ? prev.boq : getCat(prev).boq;
      return {
        ...prev,
        boq: currentBoq.filter((b) => b.r !== r),
      };
    });
    showToast('Đã xóa đầu mục BOQ.');
  };

  const handleAddDailyEntry = (entry: Omit<DailyEntry, 'id'>) => {
    const newEntry: DailyEntry = {
      ...entry,
      id: 'e' + Date.now() + Math.floor(Math.random() * 1000),
    };
    updateActiveProject((prev) => ({
      ...prev,
      entries: [...(prev.entries || []), newEntry],
    }));
    showToast('Đã ghi nhận khối lượng ngày.');
  };

  const handleUpdateDailyEntry = (id: string, patch: Partial<DailyEntry>) => {
    updateActiveProject((prev) => ({
      ...prev,
      entries: (prev.entries || []).map((e) => (e.id === id ? { ...e, ...patch } : e)),
    }));
    showToast('Đã cập nhật bản ghi.');
  };

  const handleDeleteDailyEntry = (id: string) => {
    deletedEntryIdsRef.current.add(id);
    updateActiveProject((prev) => ({
      ...prev,
      entries: (prev.entries || []).filter((e) => e.id !== id),
    }));
    showToast('Đã xóa bản ghi khối lượng.');
  };

  const handleSaveDailyLog = useCallback(
    (date: string, log: DailyLogSheet) => {
      dirtyDatesRef.current.add(`${activeProject.id}:${date}`);
      updateActiveProject((prev) => {
        const nextDailyLogs = { ...(prev.dailyLogs || {}), [date]: log };
        const idx = dayIndex(date, state.week);
        if (idx >= 0 && idx <= 6) {
          const bundle = getWeekBundle(prev, state.week);
          const plannedSum = log.crews.reduce((s, c) => s + (Number(c.planned) || 0), 0);
          const actualSum = log.crews.reduce((s, c) => s + (Number(c.actual) || 0), 0);
          const weatherCombined =
            log.weatherMorning === log.weatherAfternoon
              ? log.weatherMorning
              : `${log.weatherMorning} / ${log.weatherAfternoon}`;
          const ms = Date.parse(date + 'T00:00:00Z');
          const defaultLabel = `${DAY_NAMES[idx]} (${dmy(ms)})`;
          const workSummary = log.crews
            .map((c) => c.workContent.trim())
            .filter(Boolean)
            .slice(0, 2)
            .join('; ');

          const nextLabor = bundle.labor.map((row, rIdx) =>
            rIdx === idx
              ? ([
                  row[0] || defaultLabel,
                  weatherCombined,
                  plannedSum,
                  actualSum,
                  workSummary || row[4],
                ] as Project['labor'][number])
              : row
          );

          if (state.week === DEFAULT_WEEK) {
            return {
              ...prev,
              dailyLogs: nextDailyLogs,
              labor: nextLabor,
            };
          }
          return {
            ...prev,
            dailyLogs: nextDailyLogs,
            weekData: {
              ...(prev.weekData || {}),
              [state.week]: {
                ...bundle,
                labor: nextLabor,
              },
            },
          };
        }
        return {
          ...prev,
          dailyLogs: nextDailyLogs,
        };
      });
    },
    [activeProject.id, updateActiveProject, state.week]
  );

  const handleSyncDailyPhotoToWeekly = useCallback(
    (photo: DailyPhotoItem, dateStr: string) => {
      const label = [
        fmtDateVn(dateStr),
        photo.location.trim(),
        photo.caption.trim(),
      ]
        .filter(Boolean)
        .join(' — ');

      const nextPhotos = [...weekBundle.photos];
      const nextData = [...weekBundle.photoData];
      while (nextData.length < nextPhotos.length) nextData.push(null);

      const emptyIdx = nextData.findIndex((item, i) => i < nextPhotos.length && !item);
      if (emptyIdx !== -1) {
        nextPhotos[emptyIdx] = label;
        nextData[emptyIdx] = photo.dataUrl;
      } else {
        nextPhotos.push(label);
        nextData.push(photo.dataUrl);
      }

      updateCurrentWeekBundle({ photos: nextPhotos, photoData: nextData });
      showToast('Đã đưa hình chụp vào mục Hình ảnh tuần.');
    },
    [weekBundle.photos, weekBundle.photoData, updateCurrentWeekBundle, showToast]
  );

  const handleSyncDailyAcceptanceToWeeklyQa = useCallback(
    (item: DailyAcceptanceItem, dateStr: string) => {
      const qaStatus: QaStatus =
        item.result === 'Chưa đạt - Làm lại'
          ? 'Không đạt'
          : item.result === 'Đang chờ TVGS'
            ? 'Đang chờ'
            : 'Đạt';

      const title = [fmtDateVn(dateStr), item.workName.trim(), item.location.trim()]
        .filter(Boolean)
        .join(' — ');
      const note = [
        item.completedQty ? `KL: ${item.completedQty}` : '',
        item.tvgsPerson ? `TVGS: ${item.tvgsPerson}` : '',
        item.result === 'Đạt có điều kiện' ? item.result : '',
        item.note,
      ]
        .filter(Boolean)
        .join(' · ');

      const existingIdx = weekBundle.qa.findIndex(
        (row) => row[0].trim().toLowerCase() === title.toLowerCase()
      );
      const nextQa: QaTuple[] = [...weekBundle.qa];
      if (existingIdx !== -1) {
        nextQa[existingIdx] = [title, qaStatus, note];
      } else {
        nextQa.push([title, qaStatus, note]);
      }
      updateCurrentWeekBundle({ qa: nextQa });
      showToast('Đã đưa kết quả nghiệm thu ngày vào bảng Nghiệm thu tuần.');
    },
    [weekBundle.qa, updateCurrentWeekBundle, showToast]
  );

  const handleSyncDailyToWeekly = useCallback(() => {
    const nextLabor: LaborTuple[] = weeklyDailySummary.days.map((d) => [
      `${d.dayName} (${d.shortDate})`,
      d.weather,
      d.planned,
      d.actual,
      d.workContent,
    ]);
    updateCurrentWeekBundle({ labor: nextLabor });
    showToast(`Đã đồng bộ số liệu tuần ${state.week} từ ${weeklyDailySummary.savedDayCount} báo cáo ngày.`);
  }, [weeklyDailySummary, state.week, updateCurrentWeekBundle, showToast]);

  const handleSyncAllAcceptancesToWeeklyQa = useCallback(
    (items: { date: string; item: DailyAcceptanceItem }[]) => {
      if (items.length === 0) return;
      const nextQa: QaTuple[] = [...weekBundle.qa];
      let addedOrUpdated = 0;

      items.forEach(({ date, item }) => {
        const qaStatus: QaStatus =
          item.result === 'Chưa đạt - Làm lại'
            ? 'Không đạt'
            : item.result === 'Đang chờ TVGS'
              ? 'Đang chờ'
              : 'Đạt';
        const title = [fmtDateVn(date), item.workName.trim(), item.location.trim()]
          .filter(Boolean)
          .join(' — ');
        if (!title) return;
        const note = [
          item.completedQty ? `KL: ${item.completedQty}` : '',
          item.tvgsPerson ? `TVGS: ${item.tvgsPerson}` : '',
          item.result === 'Đạt có điều kiện' ? item.result : '',
          item.note,
        ]
          .filter(Boolean)
          .join(' · ');

        const existingIdx = nextQa.findIndex(
          (row) => row[0].trim().toLowerCase() === title.toLowerCase()
        );
        if (existingIdx !== -1) {
          nextQa[existingIdx] = [title, qaStatus, note];
        } else {
          nextQa.push([title, qaStatus, note]);
        }
        addedOrUpdated += 1;
      });

      updateCurrentWeekBundle({ qa: nextQa });
      showToast(`Đã đồng bộ ${addedOrUpdated} mục nghiệm thu ngày vào Tab Nghiệm thu tuần.`);
    },
    [weekBundle.qa, updateCurrentWeekBundle, showToast]
  );

  const cat = useMemo(() => getCat(activeProject), [activeProject]);
  const activeSchedule = useMemo(() => getProjectSchedule(activeProject), [activeProject]);
  const boqActiveCount = useMemo(
    () => cat.boq.filter((l) => (activeAgg.wk[String(l.r)] || 0) > 0).length,
    [cat.boq, activeAgg.wk]
  );
  const boqComputedPct = useMemo(() => {
    const validBoq = cat.boq.filter((l) => (l.hd || 0) + (Number(l.varQty) || 0) > 0);
    if (validBoq.length === 0) return 0;
    return (
      validBoq.reduce((sum, l) => {
        const adjHd = Math.max(0.0001, (l.hd || 0) + (Number(l.varQty) || 0));
        const cum = (l.prev || 0) + (l.cur || 0) + (activeAgg.cum[String(l.r)] || 0);
        return sum + Math.min(100, (cum / adjHd) * 100);
      }, 0) / validBoq.length
    );
  }, [cat.boq, activeAgg.cum]);

  return (
    <div className="min-h-screen pb-24 md:pb-14">
      <HeaderBar
        projects={state.projects}
        activeProject={activeProject}
        week={state.week}
        showInstallButton={!isInstalled}
        isSignedIn={Boolean(user)}
        syncing={syncing}
        hasPendingSync={hasPendingLocalChanges}
        lastSyncedAt={cloudMeta?.lastSyncedAt || null}
        lastSyncedBy={cloudMeta?.lastSyncedBy || null}
        onSyncNow={() => void handleSyncNow(false)}
        onOpenCloudSync={() => setCloudModalOpen(true)}
        onOpenRestore={() => setRestoreModalOpen(true)}
        onOpenInstall={() => setInstallModalOpen(true)}
        onSelectProject={(id) => setState((prev) => ({ ...prev, activeProjectId: id }))}
        onSelectWeek={(week) => setState((prev) => ({ ...prev, week }))}
        onOpenNewProject={() => setNewProjectOpen(true)}
        onOpenPrintExport={() => setPrintExportOpen(true)}
        onOpenGoogleDrive={() => openDriveManage(null)}
        onOpenGuide={openUserGuide}
      />

      {!isOnline && (
        <div className="no-print border-b border-amber-200 bg-amber-50 px-3 py-1.5 text-center text-xs font-semibold text-amber-900">
          <span className="inline-flex items-center gap-1.5">
            <WifiOff className="h-3.5 w-3.5" />
            <span>
              Đang ngoại tuyến — Dữ liệu hiện trường vẫn lưu an toàn trên thiết bị của bạn.
            </span>
          </span>
        </div>
      )}

      <main className="mx-auto mt-3 max-w-[1280px] px-3 md:mt-5 md:px-4">
        <TabNav
          activeTab={activeTab}
          onSelectTab={(tab) => {
            if (tab !== 'daily') setDailyInitialBoqR(null);
            setActiveTab(tab);
          }}
          showInstallOption={!isInstalled}
          onOpenInstall={() => setInstallModalOpen(true)}
          onOpenPrintExport={() => setPrintExportOpen(true)}
          onOpenGoogleDrive={() => openDriveManage(null)}
          onOpenRestore={() => setRestoreModalOpen(true)}
          onOpenGuide={openUserGuide}
          counts={{
            dailyEntries: activeAgg.inWeek.length,
            weeklyDays: weeklyDailySummary.savedDayCount,
            boqActive: boqActiveCount,
            qa: weekBundle.qa.length,
            photosFilled: weekBundle.photoData.filter(Boolean).length,
            proposals: weekBundle.safety.proposals.length,
          }}
        />

        {activeTab === 't1' && (
          <OverviewTab
            project={activeProject}
            week={state.week}
            canDeleteProject={state.projects.length > 1}
            onOpenScheduleModal={() => setScheduleModalOpen(true)}
            onOpenScheduleBoqImport={() => setScheduleBoqImportOpen(true)}
            onOpenVariationModal={() => setVariationModalOpen(true)}
            onOpenRestore={() => setRestoreModalOpen(true)}
            onUpdateProjectMeta={handleUpdateProjectMeta}
            onDuplicateProject={handleDuplicateProject}
            onDeleteProject={handleDeleteProject}
            onResetDefaults={handleResetDefaults}
          />
        )}

        {activeTab === 'daily' && (
          <DailyReportTab
            project={activeProject}
            week={state.week}
            initialDate={activeDailyDate}
            initialBoqRowR={dailyInitialBoqR}
            externalOpenSmartTrigger={dailySmartOpenSignal}
            pendingDriveAttachment={pendingDailyDriveFile}
            onConsumeDriveAttachment={() => setPendingDailyDriveFile(null)}
            onOpenDrivePickerForDaily={() => openDrivePicker('pick_daily')}
            onDateChange={setActiveDailyDate}
            onSaveDailyLog={handleSaveDailyLog}
            onUpdateProjectPresets={handleUpdateProjectPresets}
            onAddEntry={handleAddDailyEntry}
            onUpdateEntry={handleUpdateDailyEntry}
            onDeleteEntry={handleDeleteDailyEntry}
            onSyncPhotoToWeekly={handleSyncDailyPhotoToWeekly}
            onSyncAcceptanceToWeekly={handleSyncDailyAcceptanceToWeeklyQa}
            onPrintReport={handlePrintDaily}
            onExportDailyExcel={(d) => {
              exportDailyExcel(activeProject, state.week, d);
              showToast(`Đã xuất Excel báo cáo ngày ${fmtDateVn(d)}.`);
            }}
            onToast={showToast}
          />
        )}

        {activeTab === 'weekly' && (
          <WeeklyReportTab
            project={activeProject}
            week={state.week}
            onSelectWeek={(week) => setState((prev) => ({ ...prev, week }))}
            onOpenDailyDate={openDailyDate}
            onOpenBoqTab={() => {
              setActiveTab('t4');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onChangeMaterials={(materials) => updateCurrentWeekBundle({ materials })}
            onSyncDailyToWeekly={handleSyncDailyToWeekly}
            onSyncAcceptancesToWeeklyQa={handleSyncAllAcceptancesToWeeklyQa}
            onExportCsv={() => exportBoqCsv(activeProject, state.week)}
            onExportWeeklyExcel={() => {
              exportWeeklyExcel(activeProject, state.week);
              showToast(`Đã xuất Excel báo cáo tuần ${state.week}.`);
            }}
            onPrintWeekly={handlePrintWeekly}
            onToast={showToast}
          />
        )}

        {activeTab === 't4' && (
          <BoqTab
            project={activeProject}
            week={state.week}
            onOpenDaily={openDailyReport}
            onOpenVariationModal={() => setVariationModalOpen(true)}
            onOpenScheduleBoqImport={() => setScheduleBoqImportOpen(true)}
            onAddBoqItem={handleAddBoqItem}
            onUpdateBoqItem={handleUpdateBoqItem}
            onDeleteBoqItem={handleDeleteBoqItem}
            onToast={showToast}
          />
        )}

        {activeTab === 't5' && (
          <QaTab
            week={state.week}
            rows={weekBundle.qa}
            onChangeRows={(qa) => updateCurrentWeekBundle({ qa })}
            onToast={showToast}
          />
        )}

        {activeTab === 't6' && (
          <PhotosTab
            week={state.week}
            photos={weekBundle.photos}
            photoData={weekBundle.photoData}
            onChangePhotos={(photos, photoData) =>
              updateCurrentWeekBundle({ photos, photoData })
            }
            onToast={showToast}
          />
        )}

        {activeTab === 't7' && (
          <SafetyTab
            week={state.week}
            safety={weekBundle.safety}
            onChangeSafety={(safety) => updateCurrentWeekBundle({ safety })}
            onToast={showToast}
          />
        )}
      </main>

      <NewProjectModal
        open={newProjectOpen}
        onClose={() => setNewProjectOpen(false)}
        onCreate={handleCreateProject}
      />

      <WeeklyReportModal
        open={weeklyModalOpen}
        project={activeProject}
        week={state.week}
        onSelectWeek={(week) => setState((prev) => ({ ...prev, week }))}
        onExportCsv={() => exportBoqCsv(activeProject, state.week)}
        onExportWeeklyExcel={() => {
          exportWeeklyExcel(activeProject, state.week);
          showToast(`Đã xuất Excel báo cáo tuần ${state.week}.`);
        }}
        onClose={() => setWeeklyModalOpen(false)}
      />

      <PrintExportModal
        open={printExportOpen}
        projectName={activeProject.name}
        week={state.week}
        dailyDate={activeDailyDate}
        onPrintDaily={handlePrintDaily}
        onExportDailyExcel={() => {
          exportDailyExcel(activeProject, state.week, activeDailyDate);
          showToast(`Đã xuất Excel báo cáo ngày ${fmtDateVn(activeDailyDate)}.`);
        }}
        onPrintWeekly={handlePrintWeekly}
        onExportWeeklyExcel={() => {
          exportWeeklyExcel(activeProject, state.week);
          showToast(`Đã xuất Excel báo cáo tuần ${state.week}.`);
        }}
        onExportBoqCsv={() => {
          exportBoqCsv(activeProject, state.week);
          showToast('Đã xuất file CSV BOQ.');
        }}
        onUploadToDrive={(kind) => openDriveManage(kind)}
        onClose={() => setPrintExportOpen(false)}
      />

      <ScheduleModal
        open={scheduleModalOpen}
        projectName={activeProject.name}
        schedule={activeSchedule}
        boqComputedPct={boqComputedPct}
        onSave={handleUpdateSchedule}
        onClose={() => setScheduleModalOpen(false)}
        onToast={showToast}
      />

      <ScheduleBoqImportModal
        open={scheduleBoqImportOpen}
        project={activeProject}
        externalAttachment={pendingScheduleDriveFile}
        onConsumeExternalAttachment={() => setPendingScheduleDriveFile(null)}
        onOpenDrivePicker={() => openDrivePicker('pick_schedule')}
        onApply={handleApplyScheduleBoqUpdate}
        onClose={() => setScheduleBoqImportOpen(false)}
        onToast={showToast}
      />

      <GoogleDriveModal
        open={driveModalOpen}
        mode={driveModalMode}
        initialQuickUpload={driveQuickUpload}
        project={activeProject}
        appState={state}
        week={state.week}
        dailyDate={activeDailyDate}
        onImportScheduleFile={(file) => {
          setPendingScheduleDriveFile(file);
          setScheduleBoqImportOpen(true);
        }}
        onImportDailyFile={(file) => {
          setPendingDailyDriveFile(file);
          setActiveTab('daily');
          setDailySmartOpenSignal((n) => n + 1);
        }}
        onRestoreBackupJson={(jsonText, fileName) => {
          restoreFromJsonText(jsonText, `Google Drive (${fileName})`);
        }}
        onClose={() => {
          setDriveModalOpen(false);
          setDriveQuickUpload(null);
        }}
        onToast={showToast}
      />

      <VariationModal
        open={variationModalOpen}
        projectName={activeProject.name}
        boq={cat.boq}
        onUpdateBoqItem={handleUpdateBoqItem}
        onAddVariationBoqItem={handleAddBoqItem}
        onClose={() => setVariationModalOpen(false)}
        onToast={showToast}
      />

      <PWAInstallModal
        open={installModalOpen}
        isInstallable={isInstallable}
        isIOS={isIOS}
        isAndroid={isAndroid}
        onInstallNative={install}
        onOpenUserGuide={() => openUserGuide('guide')}
        onClose={() => setInstallModalOpen(false)}
        onToast={showToast}
      />

      <UserGuideModal
        open={guideModalOpen}
        initialSection={guideSection}
        isInstallable={isInstallable}
        isIOS={isIOS}
        isAndroid={isAndroid}
        onInstallNative={install}
        onClose={() => setGuideModalOpen(false)}
        onToast={showToast}
      />

      <CloudSyncModal
        open={cloudModalOpen}
        user={user}
        authLoading={authLoading}
        syncing={syncing}
        hasPendingLocalChanges={hasPendingLocalChanges}
        syncMeta={cloudMeta}
        syncError={syncError}
        localSnapshotCount={localSnapshots.length}
        onSignIn={() => void handleGoogleSignIn()}
        onSignOut={() => void handleGoogleSignOut()}
        onSyncNow={(force) => void handleSyncNow(force)}
        onToggleAllowTeamJoin={(next) => void handleToggleAllowTeamJoin(next)}
        onOpenRestore={() => setRestoreModalOpen(true)}
        onClose={() => setCloudModalOpen(false)}
      />

      <RestoreModal
        open={restoreModalOpen}
        isSignedIn={Boolean(user)}
        restoring={restoring}
        cloudSnapshots={cloudMeta?.recentSnapshots || []}
        localSnapshots={localSnapshots}
        onCreateCheckpoint={handleCreateCheckpoint}
        onRestoreSnapshot={handleRestoreSnapshot}
        onExportJson={handleExportJson}
        onImportJson={handleImportJson}
        onClose={() => setRestoreModalOpen(false)}
      />

      {/* Non-blocking Toast */}
      {toastMsg && (
        <div
          role="status"
          className="no-print fixed bottom-20 left-1/2 z-[90] max-w-[92vw] -translate-x-1/2 rounded-xl bg-[#17211b] px-4 py-2.5 text-sm font-medium text-white shadow-lg md:bottom-6"
        >
          {toastMsg}
        </div>
      )}
    </div>
  );
}
