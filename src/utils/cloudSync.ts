import type { User } from 'firebase/auth';
import {
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  increment,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import {
  ADMIN_BOOTSTRAP_EMAIL,
  db,
  handleFirestoreError,
  OperationType,
  SHARED_WORKSPACE_ID,
} from '../firebase';
import type {
  AppState,
  DailyLogSheet,
  DailyPhotoItem,
  EquipmentPreset,
  LaborCrewPreset,
  LaborTuple,
  MaterialTuple,
  Project,
  QaTuple,
  RestoreSnapshotMeta,
  WeekBundle,
} from '../types';
import { getCat, getDefaultSafety, getDefaultSchedule } from './calculations';

export interface CloudSyncMeta {
  workspaceName: string;
  allowTeamJoin: boolean;
  ownerUid: string;
  role: 'admin' | 'engineer';
  projectIds: string[];
  activeProjectId: string;
  activeWeek: string;
  lastSyncedAt: Date | null;
  lastSyncedBy: string;
  lastSyncedByUid: string;
  syncCounter: number;
  recentSnapshots: RestoreSnapshotMeta[];
}

const WEEK_ID_RE = /^[0-9]{4}-W?[0-9]{1,2}$/;
const MAX_RECENT_SNAPSHOTS = 25;

const CLOUD_MEDIA_PREFIX = 'cloud-media://';
const mediaCache = new Map<string, string>();

export function sanitizeId(raw: string, fallback = 'item'): string {
  const cleaned = String(raw || '')
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .slice(0, 120);
  return cleaned.length > 0 ? cleaned : fallback;
}

function clampStr(val: unknown, max: number, fallback = ''): string {
  const s = typeof val === 'string' ? val : String(val ?? fallback);
  return s.length > max ? s.slice(0, max) : s;
}

export function getDisplayName(user: User): string {
  const raw =
    user.displayName?.trim() ||
    user.email?.split('@')[0]?.trim() ||
    'Kỹ sư Hà Xanh';
  return clampStr(raw, 120, 'Kỹ sư Hà Xanh') || 'Kỹ sư Hà Xanh';
}

export function isBootstrapAdmin(user: User | null): boolean {
  if (!user?.email) return false;
  return user.email.trim().toLowerCase() === ADMIN_BOOTSTRAP_EMAIL;
}

function simpleHash(str: string): string {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(36);
}

function stripUndefined<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => stripUndefined(item)) as unknown as T;
  }
  if (value && typeof value === 'object' && !(value instanceof Date) && !(value instanceof Timestamp)) {
    const out: Record<string, unknown> = {};
    Object.entries(value as Record<string, unknown>).forEach(([k, v]) => {
      if (v !== undefined) {
        out[k] = stripUndefined(v);
      }
    });
    return out as T;
  }
  return value;
}

function serializeLaborRows(rows: LaborTuple[]) {
  return (rows || []).slice(0, 20).map((r) => ({
    c0: String(r[0] ?? ''),
    c1: String(r[1] ?? ''),
    c2: Number(r[2]) || 0,
    c3: Number(r[3]) || 0,
    c4: String(r[4] ?? ''),
  }));
}

function deserializeLaborRows(raw: unknown): LaborTuple[] {
  if (!Array.isArray(raw)) return [];
  return raw.map((item) => {
    if (Array.isArray(item)) {
      return [
        String(item[0] ?? ''),
        String(item[1] ?? ''),
        Number(item[2]) || 0,
        Number(item[3]) || 0,
        String(item[4] ?? ''),
      ] as LaborTuple;
    }
    const obj = (item || {}) as Record<string, unknown>;
    return [
      String(obj.c0 ?? ''),
      String(obj.c1 ?? ''),
      Number(obj.c2) || 0,
      Number(obj.c3) || 0,
      String(obj.c4 ?? ''),
    ] as LaborTuple;
  });
}

function serializeMaterialRows(rows: MaterialTuple[]) {
  return (rows || []).slice(0, 200).map((r) => ({
    c0: String(r[0] ?? ''),
    c1: String(r[1] ?? ''),
    c2: String(r[2] ?? ''),
    c3: Number(r[3]) || 0,
    c4: String(r[4] ?? ''),
  }));
}

function deserializeMaterialRows(raw: unknown): MaterialTuple[] {
  if (!Array.isArray(raw)) return [];
  return raw.map((item) => {
    if (Array.isArray(item)) {
      return [
        String(item[0] ?? ''),
        String(item[1] ?? ''),
        String(item[2] ?? ''),
        Number(item[3]) || 0,
        String(item[4] ?? ''),
      ] as MaterialTuple;
    }
    const obj = (item || {}) as Record<string, unknown>;
    return [
      String(obj.c0 ?? ''),
      String(obj.c1 ?? ''),
      String(obj.c2 ?? ''),
      Number(obj.c3) || 0,
      String(obj.c4 ?? ''),
    ] as MaterialTuple;
  });
}

function serializeQaRows(rows: QaTuple[]) {
  return (rows || []).slice(0, 200).map((r) => ({
    c0: String(r[0] ?? ''),
    c1: String(r[1] ?? ''),
    c2: String(r[2] ?? ''),
  }));
}

function deserializeQaRows(raw: unknown): QaTuple[] {
  if (!Array.isArray(raw)) return [];
  return raw.map((item) => {
    if (Array.isArray(item)) {
      return [
        String(item[0] ?? ''),
        String(item[1] ?? ''),
        String(item[2] ?? ''),
      ] as QaTuple;
    }
    const obj = (item || {}) as Record<string, unknown>;
    return [
      String(obj.c0 ?? ''),
      String(obj.c1 ?? ''),
      String(obj.c2 ?? ''),
    ] as QaTuple;
  });
}

async function offloadDataUrl(
  dataUrl: string | null | undefined,
  projectId: string,
  user: User,
  hint: string
): Promise<string> {
  if (!dataUrl) return '';
  if (dataUrl.startsWith(CLOUD_MEDIA_PREFIX)) return dataUrl;
  if (!dataUrl.startsWith('data:')) return '';

  const mediaId = sanitizeId(`m_${projectId}_${hint}_${simpleHash(dataUrl)}`, 'm_photo');
  const refUrl = `${CLOUD_MEDIA_PREFIX}${mediaId}`;
  if (mediaCache.has(mediaId)) {
    return refUrl;
  }

  // Clamp if unexpectedly large (>840KB) so rules never reject
  const safeDataUrl = dataUrl.length > 840000 ? dataUrl.slice(0, 840000) : dataUrl;
  const mediaPath = `workspaces/${SHARED_WORKSPACE_ID}/media/${mediaId}`;
  const mediaRef = doc(db, 'workspaces', SHARED_WORKSPACE_ID, 'media', mediaId);

  try {
    const existingSnap = await getDoc(mediaRef);
    if (!existingSnap.exists()) {
      await setDoc(mediaRef, {
        id: mediaId,
        workspaceId: SHARED_WORKSPACE_ID,
        projectId: sanitizeId(projectId, 'proj'),
        dataUrl: safeDataUrl,
        uploadedByUid: user.uid,
        uploadedByName: getDisplayName(user),
        createdAt: serverTimestamp(),
      });
    }
    mediaCache.set(mediaId, safeDataUrl);
    return refUrl;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, mediaPath);
  }
}

async function resolveMediaUrl(refOrData: string | null | undefined): Promise<string | null> {
  if (!refOrData) return null;
  if (refOrData.startsWith('data:')) return refOrData;
  if (!refOrData.startsWith(CLOUD_MEDIA_PREFIX)) return null;

  const mediaId = refOrData.slice(CLOUD_MEDIA_PREFIX.length);
  if (!mediaId) return null;
  if (mediaCache.has(mediaId)) {
    return mediaCache.get(mediaId) || null;
  }

  const mediaPath = `workspaces/${SHARED_WORKSPACE_ID}/media/${mediaId}`;
  try {
    const snap = await getDoc(doc(db, 'workspaces', SHARED_WORKSPACE_ID, 'media', mediaId));
    if (snap.exists()) {
      const dataUrl = String(snap.data().dataUrl || '');
      if (dataUrl) {
        mediaCache.set(mediaId, dataUrl);
        return dataUrl;
      }
    }
    return null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, mediaPath);
  }
}

async function serializeProjectForFirestore(project: Project, user: User) {
  const pid = sanitizeId(project.id, 'proj');
  const cat = getCat(project);

  // Offload weekly photoData
  const photoRefs: string[] = [];
  for (let i = 0; i < (project.photoData || []).length && i < 100; i++) {
    const ref = await offloadDataUrl(project.photoData[i], pid, user, `w0_${i}`);
    photoRefs.push(ref);
  }

  // Offload dailyLog photos
  const cleanDailyLogs: Record<string, DailyLogSheet> = {};
  for (const [dateStr, sheet] of Object.entries(project.dailyLogs || {})) {
    const nextPhotos: DailyPhotoItem[] = [];
    for (const ph of sheet.photos || []) {
      const cloudUrl = await offloadDataUrl(ph.dataUrl, pid, user, `d_${dateStr}_${ph.id}`);
      nextPhotos.push({ ...ph, dataUrl: cloudUrl || ph.dataUrl });
    }
    cleanDailyLogs[dateStr] = {
      ...sheet,
      photos: nextPhotos,
    };
  }

  // Serialize weekData (tuple arrays -> maps, photoData -> photoRefs)
  const cleanWeekData: Record<string, Record<string, unknown>> = {};
  for (const [wk, bundle] of Object.entries(project.weekData || {})) {
    const wkPhotoRefs: string[] = [];
    for (let i = 0; i < (bundle.photoData || []).length && i < 100; i++) {
      const ref = await offloadDataUrl(bundle.photoData[i], pid, user, `wk_${wk}_${i}`);
      wkPhotoRefs.push(ref);
    }
    cleanWeekData[wk] = {
      labor: serializeLaborRows(bundle.labor || []),
      materials: serializeMaterialRows(bundle.materials || []),
      qa: serializeQaRows(bundle.qa || []),
      photos: (bundle.photos || []).slice(0, 100),
      photoRefs: wkPhotoRefs,
      safety: bundle.safety || getDefaultSafety(),
    };
  }

  return stripUndefined({
    id: pid,
    workspaceId: SHARED_WORKSPACE_ID,
    code: clampStr(project.code ?? '', 32, ''),
    name: clampStr(project.name, 160, 'Dự án mới') || 'Dự án mới',
    scope: clampStr(project.scope ?? '', 400, ''),
    meta: project.meta ?? cat.meta,
    schedule: project.schedule ?? getDefaultSchedule(project),
    labor: serializeLaborRows(project.labor || []),
    materials: serializeMaterialRows(project.materials || []),
    boq: (project.boq && project.boq.length > 0 ? project.boq : cat.boq).slice(0, 400),
    cong: (project.cong && project.cong.length > 0 ? project.cong : cat.cong).slice(0, 200),
    hoga: (project.hoga && project.hoga.length > 0 ? project.hoga : cat.hoga).slice(0, 200),
    qa: serializeQaRows(project.qa || []),
    photos: (project.photos || []).slice(0, 100),
    photoRefs,
    entries: (project.entries || []).slice(0, 1000),
    dailyLogs: cleanDailyLogs,
    safety: project.safety ?? getDefaultSafety(),
    weekData: cleanWeekData,
    ...(Array.isArray(project.crewPresets)
      ? { crewPresets: project.crewPresets.slice(0, 50) }
      : {}),
    ...(Array.isArray(project.equipmentPresets)
      ? { equipmentPresets: project.equipmentPresets.slice(0, 50) }
      : {}),
    updatedByUid: user.uid,
    updatedByName: getDisplayName(user),
  });
}

export async function hydrateProjectFromFirestore(
  raw: Record<string, unknown>
): Promise<Project> {
  const id = String(raw.id || 'pk2');
  const rawPhotoRefs = Array.isArray(raw.photoRefs) ? (raw.photoRefs as string[]) : [];
  const resolvedPhotoData = await Promise.all(rawPhotoRefs.map((r) => resolveMediaUrl(r)));

  const rawDailyLogs = (raw.dailyLogs || {}) as Record<string, DailyLogSheet>;
  const resolvedDailyLogs: Record<string, DailyLogSheet> = {};
  for (const [dateStr, sheet] of Object.entries(rawDailyLogs)) {
    const resolvedPhotos = await Promise.all(
      (sheet.photos || []).map(async (ph) => ({
        ...ph,
        dataUrl: (await resolveMediaUrl(ph.dataUrl)) || ph.dataUrl,
      }))
    );
    resolvedDailyLogs[dateStr] = {
      ...sheet,
      photos: resolvedPhotos,
    };
  }

  const rawWeekData = (raw.weekData || {}) as Record<string, Record<string, unknown>>;
  const resolvedWeekData: Record<string, WeekBundle> = {};
  for (const [wk, wb] of Object.entries(rawWeekData)) {
    const wkRefs = Array.isArray(wb.photoRefs) ? (wb.photoRefs as string[]) : [];
    const wkPhotoData = await Promise.all(wkRefs.map((r) => resolveMediaUrl(r)));
    resolvedWeekData[wk] = {
      labor: deserializeLaborRows(wb.labor),
      materials: deserializeMaterialRows(wb.materials),
      qa: deserializeQaRows(wb.qa),
      photos: Array.isArray(wb.photos) ? (wb.photos as string[]) : [],
      photoData: wkPhotoData,
      safety: (wb.safety as WeekBundle['safety']) || getDefaultSafety(),
    };
  }

  const base: Project = {
    id,
    code: raw.code ? String(raw.code) : null,
    name: String(raw.name || 'Dự án'),
    scope: String(raw.scope || ''),
    meta: (raw.meta as Project['meta']) || undefined,
    schedule: (raw.schedule as Project['schedule']) || undefined,
    labor: deserializeLaborRows(raw.labor),
    materials: deserializeMaterialRows(raw.materials),
    boq: Array.isArray(raw.boq) ? (raw.boq as Project['boq']) : undefined,
    cong: Array.isArray(raw.cong) ? (raw.cong as Project['cong']) : undefined,
    hoga: Array.isArray(raw.hoga) ? (raw.hoga as Project['hoga']) : undefined,
    qa: deserializeQaRows(raw.qa),
    photos: Array.isArray(raw.photos) ? (raw.photos as string[]) : [],
    photoData: resolvedPhotoData,
    entries: Array.isArray(raw.entries) ? (raw.entries as Project['entries']) : [],
    dailyLogs: resolvedDailyLogs,
    safety: (raw.safety as Project['safety']) || getDefaultSafety(),
    weekData: resolvedWeekData,
    crewPresets: Array.isArray(raw.crewPresets)
      ? (raw.crewPresets as LaborCrewPreset[])
      : undefined,
    equipmentPresets: Array.isArray(raw.equipmentPresets)
      ? (raw.equipmentPresets as EquipmentPreset[])
      : undefined,
  };

  const cat = getCat(base);
  return {
    ...base,
    meta: base.meta ?? { ...cat.meta },
    schedule: base.schedule ?? getDefaultSchedule(base),
    boq: base.boq && base.boq.length > 0 ? base.boq : cat.boq.map((b) => ({ ...b })),
    cong: base.cong && base.cong.length > 0 ? base.cong : cat.cong.map((c) => ({ ...c })),
    hoga: base.hoga && base.hoga.length > 0 ? base.hoga : cat.hoga.map((h) => ({ ...h })),
  };
}

function mergeDailyLogSheets(remote: DailyLogSheet, local: DailyLogSheet): DailyLogSheet {
  const mergeById = <T extends { id: string }>(rList: T[] = [], lList: T[] = []): T[] => {
    const map = new Map<string, T>();
    rList.forEach((item) => map.set(item.id, item));
    lList.forEach((item) => map.set(item.id, item));
    return Array.from(map.values());
  };

  return {
    ...remote,
    ...local,
    commandStaff: mergeById(remote.commandStaff || [], local.commandStaff || []),
    crews: mergeById(remote.crews, local.crews),
    equipment: mergeById(remote.equipment, local.equipment),
    materials: mergeById(remote.materials || [], local.materials || []),
    photos: mergeById(remote.photos || [], local.photos || []),
    acceptances: mergeById(remote.acceptances || [], local.acceptances || []),
  };
}

export function mergeProjects(
  remoteProjects: Project[],
  localProjects: Project[],
  dirtyProjectIds: Set<string>,
  dirtyDates: Set<string>,
  deletedEntryIds: Set<string>,
  deletedProjectIds: Set<string>
): Project[] {
  const remoteMap = new Map<string, Project>();
  remoteProjects.forEach((p) => {
    if (!deletedProjectIds.has(p.id)) remoteMap.set(p.id, p);
  });
  const localMap = new Map<string, Project>();
  localProjects.forEach((p) => {
    if (!deletedProjectIds.has(p.id)) localMap.set(p.id, p);
  });

  const orderedIds: string[] = [];
  remoteProjects.forEach((p) => {
    if (!deletedProjectIds.has(p.id) && !orderedIds.includes(p.id)) orderedIds.push(p.id);
  });
  localProjects.forEach((p) => {
    if (!deletedProjectIds.has(p.id) && !orderedIds.includes(p.id)) orderedIds.push(p.id);
  });

  return orderedIds.map((pid) => {
    const rProj = remoteMap.get(pid);
    const lProj = localMap.get(pid);
    if (!rProj) return lProj!;
    if (!lProj) return rProj;
    if (!dirtyProjectIds.has(pid)) return rProj;

    // Union-merge entries by id
    const entryMap = new Map<string, Project['entries'][number]>();
    (rProj.entries || []).forEach((e) => {
      if (!deletedEntryIds.has(e.id)) entryMap.set(e.id, e);
    });
    (lProj.entries || []).forEach((e) => {
      if (!deletedEntryIds.has(e.id)) entryMap.set(e.id, e);
    });

    // Merge dailyLogs per date
    const mergedDailyLogs: Record<string, DailyLogSheet> = { ...(rProj.dailyLogs || {}) };
    Object.entries(lProj.dailyLogs || {}).forEach(([dateStr, lSheet]) => {
      const rSheet = mergedDailyLogs[dateStr];
      if (!rSheet) {
        mergedDailyLogs[dateStr] = lSheet;
      } else if (dirtyDates.has(`${pid}:${dateStr}`)) {
        mergedDailyLogs[dateStr] = mergeDailyLogSheets(rSheet, lSheet);
      }
    });

    const rCost = rProj.meta?.costConfig;
    const lCost = lProj.meta?.costConfig;
    const mergedCostConfig =
      rCost && lCost
        ? (lCost.updatedAtIso || '') >= (rCost.updatedAtIso || '')
          ? lCost
          : rCost
        : lCost || rCost;

    const mergedMeta =
      lProj.meta || rProj.meta
        ? {
            ...(rProj.meta || ({} as NonNullable<Project['meta']>)),
            ...(lProj.meta || ({} as NonNullable<Project['meta']>)),
            ...(mergedCostConfig ? { costConfig: mergedCostConfig } : {}),
            commandStaffDefaults:
              lProj.meta?.commandStaffDefaults ?? rProj.meta?.commandStaffDefaults,
            materialPresets:
              lProj.meta?.materialPresets ?? rProj.meta?.materialPresets,
          }
        : undefined;

    return {
      ...rProj,
      ...lProj,
      ...(mergedMeta ? { meta: mergedMeta } : {}),
      entries: Array.from(entryMap.values()),
      dailyLogs: mergedDailyLogs,
    };
  });
}

async function ensurePrivateProfile(user: User) {
  const path = `users/${user.uid}/private/info`;
  const ref = doc(db, 'users', user.uid, 'private', 'info');
  const displayName = getDisplayName(user);
  const email = clampStr(user.email || `${user.uid}@user.local`, 160);
  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        uid: user.uid,
        email,
        displayName,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        email,
        displayName,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function ensureWorkspaceJoined(
  user: User,
  localState: AppState
): Promise<{
  meta: CloudSyncMeta;
  remoteProjects: Project[];
  isNewlyCreated: boolean;
}> {
  await ensurePrivateProfile(user);

  const wsRef = doc(db, 'workspaces', SHARED_WORKSPACE_ID);
  const memberRef = doc(db, 'workspaces', SHARED_WORKSPACE_ID, 'members', user.uid);
  const displayName = getDisplayName(user);
  const role: 'admin' | 'engineer' = isBootstrapAdmin(user) ? 'admin' : 'engineer';

  let wsSnap;
  try {
    wsSnap = await getDocFromServer(wsRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `workspaces/${SHARED_WORKSPACE_ID}`);
  }

  let isNewlyCreated = false;

  if (!wsSnap.exists()) {
    // Batch 1: Create workspace & self-member atomically
    const projectIds = localState.projects
      .slice(0, 30)
      .map((p) => sanitizeId(p.id, 'pk2'));
    const activeProjectId = sanitizeId(
      localState.activeProjectId || projectIds[0] || 'pk2',
      'pk2'
    );
    const activeWeek = WEEK_ID_RE.test(localState.week)
      ? localState.week
      : '2026-48';

    try {
      const batch = writeBatch(db);
      batch.set(wsRef, {
        id: SHARED_WORKSPACE_ID,
        name: 'CÔNG TY TNHH HÀ XANH HOUSE',
        ownerUid: user.uid,
        allowTeamJoin: true,
        activeProjectId,
        activeWeek,
        projectIds,
        recentSnapshots: [],
        lastSyncedBy: displayName,
        lastSyncedByUid: user.uid,
        syncCounter: 1,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      batch.set(memberRef, {
        uid: user.uid,
        displayName,
        role,
        status: 'active',
        joinedAt: serverTimestamp(),
        lastSyncAt: serverTimestamp(),
      });
      await batch.commit();
      isNewlyCreated = true;
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `workspaces/${SHARED_WORKSPACE_ID}`);
    }

    // Batch 2: Seed initial projects into workspace
    for (const proj of localState.projects.slice(0, 30)) {
      const pid = sanitizeId(proj.id, 'pk2');
      const payload = await serializeProjectForFirestore(proj, user);
      const pRef = doc(db, 'workspaces', SHARED_WORKSPACE_ID, 'projects', pid);
      try {
        await setDoc(pRef, {
          ...payload,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(
          error,
          OperationType.CREATE,
          `workspaces/${SHARED_WORKSPACE_ID}/projects/${pid}`
        );
      }
    }

    const freshWs = await getDocFromServer(wsRef);
    const wsData = freshWs.data() || {};
    return {
      isNewlyCreated,
      remoteProjects: localState.projects,
      meta: parseWorkspaceMeta(wsData, role),
    };
  }

  // Workspace exists: ensure member doc exists & is active
  let memberRole = role;
  try {
    const memberSnap = await getDocFromServer(memberRef);
    if (!memberSnap.exists()) {
      await setDoc(memberRef, {
        uid: user.uid,
        displayName,
        role,
        status: 'active',
        joinedAt: serverTimestamp(),
        lastSyncAt: serverTimestamp(),
      });
    } else {
      const existingRole = memberSnap.data().role;
      if (existingRole === 'admin' || existingRole === 'engineer') {
        memberRole = existingRole;
      }
      await updateDoc(memberRef, {
        displayName,
        lastSyncAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.WRITE,
      `workspaces/${SHARED_WORKSPACE_ID}/members/${user.uid}`
    );
  }

  const wsData = wsSnap.data() || {};
  const projectIds = Array.isArray(wsData.projectIds)
    ? (wsData.projectIds as string[])
    : [];

  const remoteProjects: Project[] = [];
  for (const pid of projectIds) {
    try {
      const pSnap = await getDocFromServer(
        doc(db, 'workspaces', SHARED_WORKSPACE_ID, 'projects', pid)
      );
      if (pSnap.exists()) {
        remoteProjects.push(await hydrateProjectFromFirestore(pSnap.data()));
      }
    } catch (error) {
      handleFirestoreError(
        error,
        OperationType.GET,
        `workspaces/${SHARED_WORKSPACE_ID}/projects/${pid}`
      );
    }
  }

  return {
    isNewlyCreated: false,
    remoteProjects,
    meta: parseWorkspaceMeta(wsData, memberRole),
  };
}

function parseRecentSnapshots(raw: unknown): RestoreSnapshotMeta[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
    .map((s) => ({
      id: String(s.id || ''),
      createdAtIso: String(s.createdAtIso || ''),
      createdBy: String(s.createdBy || 'Kỹ sư Hà Xanh'),
      reason: String(s.reason || 'Mốc đồng bộ'),
      syncCounter: Number(s.syncCounter) || 0,
      projectCount: Number(s.projectCount) || 0,
      activeProjectName: String(s.activeProjectName || ''),
      week: String(s.week || '2026-48'),
      source: 'cloud' as const,
    }))
    .filter((s) => Boolean(s.id));
}

function serializeRecentSnapshotsForFirestore(list: RestoreSnapshotMeta[]) {
  return list.slice(0, MAX_RECENT_SNAPSHOTS).map((s) => ({
    id: sanitizeId(s.id, 'snap'),
    createdAtIso: clampStr(s.createdAtIso, 40),
    createdBy: clampStr(s.createdBy, 120, 'Kỹ sư Hà Xanh'),
    reason: clampStr(s.reason, 160, 'Mốc đồng bộ'),
    syncCounter: Math.max(0, Math.round(Number(s.syncCounter) || 0)),
    projectCount: Math.max(0, Math.round(Number(s.projectCount) || 0)),
    activeProjectName: clampStr(s.activeProjectName, 160, ''),
    week: clampStr(s.week, 20, '2026-48'),
  }));
}

export function parseWorkspaceMeta(
  wsData: Record<string, unknown>,
  role: 'admin' | 'engineer'
): CloudSyncMeta {
  const ts = wsData.updatedAt instanceof Timestamp ? wsData.updatedAt.toDate() : null;
  return {
    workspaceName: String(wsData.name || 'CÔNG TY TNHH HÀ XANH HOUSE'),
    allowTeamJoin: Boolean(wsData.allowTeamJoin ?? true),
    ownerUid: String(wsData.ownerUid || ''),
    role,
    projectIds: Array.isArray(wsData.projectIds) ? (wsData.projectIds as string[]) : [],
    activeProjectId: String(wsData.activeProjectId || 'pk2'),
    activeWeek: String(wsData.activeWeek || '2026-48'),
    lastSyncedAt: ts,
    lastSyncedBy: String(wsData.lastSyncedBy || ''),
    lastSyncedByUid: String(wsData.lastSyncedByUid || ''),
    syncCounter: Number(wsData.syncCounter) || 0,
    recentSnapshots: parseRecentSnapshots(wsData.recentSnapshots),
  };
}

async function createCloudSnapshotDoc(params: {
  projects: Project[];
  activeProjectId: string;
  week: string;
  user: User;
  reason: string;
  syncCounter: number;
  existingRecent: RestoreSnapshotMeta[];
}): Promise<RestoreSnapshotMeta[]> {
  const { projects, activeProjectId, week, user, reason, syncCounter, existingRecent } = params;
  const snapshotId = sanitizeId(`snap_${Date.now()}_${Math.floor(Math.random() * 1000)}`, 'snap');
  const displayName = getDisplayName(user);
  const safeWeek = WEEK_ID_RE.test(week) ? week : '2026-48';
  const safeActiveId = sanitizeId(activeProjectId || projects[0]?.id || 'pk2', 'pk2');
  const activeProj = projects.find((p) => sanitizeId(p.id, 'proj') === safeActiveId) || projects[0];

  const serializedProjects = [];
  for (const proj of projects.slice(0, 30)) {
    const s = await serializeProjectForFirestore(proj, user);
    serializedProjects.push(s);
  }

  // Keep under Firestore 1MB limit safely
  const payloadBase = {
    id: snapshotId,
    workspaceId: SHARED_WORKSPACE_ID,
    reason: clampStr(reason, 160, 'Mốc sao lưu dữ liệu'),
    createdByUid: user.uid,
    createdByName: displayName,
    syncCounter: Math.max(0, Math.round(syncCounter)),
    activeProjectId: safeActiveId,
    activeWeek: safeWeek,
    projects: serializedProjects,
    createdAt: serverTimestamp(),
  };

  const snapPath = `workspaces/${SHARED_WORKSPACE_ID}/snapshots/${snapshotId}`;
  try {
    await setDoc(doc(db, 'workspaces', SHARED_WORKSPACE_ID, 'snapshots', snapshotId), payloadBase);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, snapPath);
  }

  const newMeta: RestoreSnapshotMeta = {
    id: snapshotId,
    createdAtIso: new Date().toISOString(),
    createdBy: displayName,
    reason: clampStr(reason, 160, 'Mốc sao lưu dữ liệu'),
    syncCounter: Math.max(0, Math.round(syncCounter)),
    projectCount: serializedProjects.length,
    activeProjectName: activeProj?.name || 'Dự án',
    week: safeWeek,
    source: 'cloud',
  };

  return [newMeta, ...existingRecent.filter((s) => s.id !== snapshotId)].slice(
    0,
    MAX_RECENT_SNAPSHOTS
  );
}

export async function createManualCloudSnapshot(params: {
  state: AppState;
  user: User;
  reason: string;
  syncCounter: number;
  existingRecent: RestoreSnapshotMeta[];
}): Promise<RestoreSnapshotMeta[]> {
  const nextRecent = await createCloudSnapshotDoc({
    projects: params.state.projects,
    activeProjectId: params.state.activeProjectId,
    week: params.state.week,
    user: params.user,
    reason: params.reason,
    syncCounter: params.syncCounter,
    existingRecent: params.existingRecent,
  });

  const wsRef = doc(db, 'workspaces', SHARED_WORKSPACE_ID);
  try {
    await updateDoc(wsRef, {
      recentSnapshots: serializeRecentSnapshotsForFirestore(nextRecent),
      lastSyncedBy: getDisplayName(params.user),
      lastSyncedByUid: params.user.uid,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `workspaces/${SHARED_WORKSPACE_ID}`);
  }
  return nextRecent;
}

export async function loadCloudRestoreSnapshot(snapshotId: string): Promise<AppState | null> {
  const cleanId = sanitizeId(snapshotId, '');
  if (!cleanId) return null;
  const path = `workspaces/${SHARED_WORKSPACE_ID}/snapshots/${cleanId}`;
  try {
    const snap = await getDocFromServer(
      doc(db, 'workspaces', SHARED_WORKSPACE_ID, 'snapshots', cleanId)
    );
    if (!snap.exists()) return null;
    const data = snap.data() as Record<string, unknown>;
    const rawProjects = Array.isArray(data.projects)
      ? (data.projects as Record<string, unknown>[])
      : [];
    const hydratedProjects = await Promise.all(
      rawProjects.map((raw) => hydrateProjectFromFirestore(raw))
    );
    if (hydratedProjects.length === 0) return null;
    const activeId = String(data.activeProjectId || hydratedProjects[0].id);
    const activeExists = hydratedProjects.some((p) => p.id === activeId);
    return {
      activeProjectId: activeExists ? activeId : hydratedProjects[0].id,
      week: String(data.activeWeek || '2026-48'),
      projects: hydratedProjects,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function syncWorkspaceNow(params: {
  localState: AppState;
  user: User;
  role: 'admin' | 'engineer';
  dirtyProjectIds: Set<string>;
  dirtyDates: Set<string>;
  deletedEntryIds: Set<string>;
  deletedProjectIds: Set<string>;
  forcePushAll?: boolean;
}): Promise<{
  mergedState: AppState;
  meta: CloudSyncMeta;
}> {
  const {
    localState,
    user,
    role,
    dirtyProjectIds,
    dirtyDates,
    deletedEntryIds,
    deletedProjectIds,
    forcePushAll = false,
  } = params;

  const wsRef = doc(db, 'workspaces', SHARED_WORKSPACE_ID);
  const memberRef = doc(db, 'workspaces', SHARED_WORKSPACE_ID, 'members', user.uid);
  const displayName = getDisplayName(user);

  let wsSnap;
  try {
    wsSnap = await getDocFromServer(wsRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `workspaces/${SHARED_WORKSPACE_ID}`);
  }

  if (!wsSnap.exists()) {
    const init = await ensureWorkspaceJoined(user, localState);
    return {
      mergedState: {
        ...localState,
        projects: init.remoteProjects,
      },
      meta: init.meta,
    };
  }

  const wsData = wsSnap.data() || {};
  const remoteIds = Array.isArray(wsData.projectIds) ? (wsData.projectIds as string[]) : [];

  const remoteProjects: Project[] = [];
  for (const pid of remoteIds) {
    if (deletedProjectIds.has(pid)) continue;
    try {
      const pSnap = await getDocFromServer(
        doc(db, 'workspaces', SHARED_WORKSPACE_ID, 'projects', pid)
      );
      if (pSnap.exists()) {
        remoteProjects.push(await hydrateProjectFromFirestore(pSnap.data()));
      }
    } catch (error) {
      handleFirestoreError(
        error,
        OperationType.GET,
        `workspaces/${SHARED_WORKSPACE_ID}/projects/${pid}`
      );
    }
  }

  const mergedProjects = mergeProjects(
    remoteProjects,
    localState.projects,
    dirtyProjectIds,
    dirtyDates,
    deletedEntryIds,
    deletedProjectIds
  );

  const existingRecent = parseRecentSnapshots(wsData.recentSnapshots);
  const currentCounter = Number(wsData.syncCounter) || 0;
  const hasMutationsToPush =
    forcePushAll || dirtyProjectIds.size > 0 || deletedProjectIds.size > 0;

  let nextRecentSnapshots = existingRecent;
  if (hasMutationsToPush && remoteProjects.length > 0) {
    try {
      nextRecentSnapshots = await createCloudSnapshotDoc({
        projects: remoteProjects,
        activeProjectId: String(wsData.activeProjectId || remoteProjects[0]?.id || 'pk2'),
        week: String(wsData.activeWeek || localState.week || '2026-48'),
        user,
        reason: forcePushAll
          ? `Trước khi cập nhật/khôi phục toàn bộ (#${currentCounter})`
          : `Trước khi đồng bộ dữ liệu (#${currentCounter})`,
        syncCounter: currentCounter,
        existingRecent,
      });
    } catch (snapErr) {
      console.warn('Could not save pre-sync cloud snapshot:', snapErr);
    }
  }

  // Push dirty / new projects (or all if forcePushAll)
  const existingRemoteIdSet = new Set(remoteProjects.map((p) => sanitizeId(p.id, 'proj')));
  for (const proj of mergedProjects) {
    const pid = sanitizeId(proj.id, 'proj');
    const needsPush =
      forcePushAll || dirtyProjectIds.has(proj.id) || !existingRemoteIdSet.has(pid);
    if (!needsPush) continue;

    const payload = await serializeProjectForFirestore(proj, user);
    const pRef = doc(db, 'workspaces', SHARED_WORKSPACE_ID, 'projects', pid);
    const pPath = `workspaces/${SHARED_WORKSPACE_ID}/projects/${pid}`;
    try {
      if (existingRemoteIdSet.has(pid)) {
        const { id: _id, workspaceId: _wsId, ...updatableFields } = payload;
        await updateDoc(pRef, {
          ...updatableFields,
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(pRef, {
          ...payload,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, pPath);
    }
  }

  // Delete any deleted projects on server
  for (const delId of deletedProjectIds) {
    if (!existingRemoteIdSet.has(delId)) continue;
    try {
      await deleteDoc(doc(db, 'workspaces', SHARED_WORKSPACE_ID, 'projects', delId));
    } catch (error) {
      handleFirestoreError(
        error,
        OperationType.DELETE,
        `workspaces/${SHARED_WORKSPACE_ID}/projects/${delId}`
      );
    }
  }

  const nextProjectIds = mergedProjects
    .slice(0, 30)
    .map((p) => sanitizeId(p.id, 'proj'));
  const nextActiveProjectId = nextProjectIds.includes(sanitizeId(localState.activeProjectId))
    ? sanitizeId(localState.activeProjectId)
    : nextProjectIds[0] || String(wsData.activeProjectId || 'pk2');
  const nextWeek = WEEK_ID_RE.test(localState.week)
    ? localState.week
    : String(wsData.activeWeek || '2026-48');

  try {
    await updateDoc(wsRef, {
      activeProjectId: nextActiveProjectId,
      activeWeek: nextWeek,
      projectIds: nextProjectIds,
      recentSnapshots: serializeRecentSnapshotsForFirestore(nextRecentSnapshots),
      lastSyncedBy: displayName,
      lastSyncedByUid: user.uid,
      syncCounter: increment(1),
      updatedAt: serverTimestamp(),
    });
    await updateDoc(memberRef, {
      displayName,
      lastSyncAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `workspaces/${SHARED_WORKSPACE_ID}`);
  }

  const latestWs = await getDocFromServer(wsRef);
  return {
    mergedState: {
      activeProjectId: nextActiveProjectId,
      week: nextWeek,
      projects: mergedProjects,
    },
    meta: parseWorkspaceMeta(latestWs.data() || {}, role),
  };
}

export async function setWorkspaceTeamJoin(
  allowTeamJoin: boolean,
  user: User
): Promise<void> {
  const wsRef = doc(db, 'workspaces', SHARED_WORKSPACE_ID);
  try {
    await updateDoc(wsRef, {
      allowTeamJoin,
      lastSyncedBy: getDisplayName(user),
      lastSyncedByUid: user.uid,
      syncCounter: increment(1),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `workspaces/${SHARED_WORKSPACE_ID}`);
  }
}
