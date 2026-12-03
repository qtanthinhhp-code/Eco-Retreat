import type { AppState, LocalRestoreSnapshot, Project, RestoreSnapshotMeta } from '../types';

const LOCAL_SNAPSHOTS_KEY = 'hxh_restore_snapshots_v1';
const MAX_LOCAL_SNAPSHOTS = 18;

function cloneStateCompact(state: AppState, stripPhotos = false): AppState {
  const cloned = JSON.parse(JSON.stringify(state)) as AppState;
  if (!stripPhotos) return cloned;

  cloned.projects = (cloned.projects || []).map((p: Project) => ({
    ...p,
    photoData: (p.photoData || []).map(() => null),
    dailyLogs: Object.fromEntries(
      Object.entries(p.dailyLogs || {}).map(([d, log]) => [
        d,
        {
          ...log,
          photos: (log.photos || []).map((ph) => ({
            ...ph,
            dataUrl: ph.dataUrl?.startsWith('cloud-media://') ? ph.dataUrl : '',
          })),
        },
      ])
    ),
  }));
  return cloned;
}

export function loadLocalSnapshots(): LocalRestoreSnapshot[] {
  try {
    const raw = localStorage.getItem(LOCAL_SNAPSHOTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item): item is LocalRestoreSnapshot => Boolean(item && item.id && item.state))
      .sort((a, b) => Date.parse(b.createdAtIso) - Date.parse(a.createdAtIso));
  } catch {
    return [];
  }
}

function persistLocalSnapshots(list: LocalRestoreSnapshot[]): void {
  const trimmed = list.slice(0, MAX_LOCAL_SNAPSHOTS);
  try {
    localStorage.setItem(LOCAL_SNAPSHOTS_KEY, JSON.stringify(trimmed));
    return;
  } catch {
    // Fallback: strip embedded base64 photos from older snapshots first
    const compacted = trimmed.map((snap, idx) =>
      idx === 0 ? snap : { ...snap, state: cloneStateCompact(snap.state, true) }
    );
    for (let keep = compacted.length; keep >= 1; keep--) {
      try {
        localStorage.setItem(LOCAL_SNAPSHOTS_KEY, JSON.stringify(compacted.slice(0, keep)));
        return;
      } catch {
        // continue shrinking
      }
    }
  }
}

export function saveLocalSnapshot(
  state: AppState,
  reason: string,
  createdBy = 'Thiết bị này',
  syncCounter = 0
): LocalRestoreSnapshot[] {
  const existing = loadLocalSnapshots();
  const activeProj =
    state.projects.find((p) => p.id === state.activeProjectId) || state.projects[0];

  const entry: LocalRestoreSnapshot = {
    id: `local_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
    createdAtIso: new Date().toISOString(),
    createdBy,
    reason,
    syncCounter,
    projectCount: state.projects.length,
    activeProjectName: activeProj?.name || 'Dự án',
    week: state.week,
    source: 'local',
    state: cloneStateCompact(state, false),
  };

  const next = [entry, ...existing].slice(0, MAX_LOCAL_SNAPSHOTS);
  persistLocalSnapshots(next);
  return loadLocalSnapshots();
}

export function deleteLocalSnapshot(snapshotId: string): LocalRestoreSnapshot[] {
  const existing = loadLocalSnapshots().filter((s) => s.id !== snapshotId);
  persistLocalSnapshots(existing);
  return existing;
}

export function findSnapshotBeforeTimestamp<T extends RestoreSnapshotMeta>(
  snapshots: T[],
  targetMs: number
): T | null {
  if (!Number.isFinite(targetMs) || snapshots.length === 0) return null;
  const sorted = [...snapshots].sort(
    (a, b) => Date.parse(b.createdAtIso) - Date.parse(a.createdAtIso)
  );
  return sorted.find((s) => Date.parse(s.createdAtIso) <= targetMs) || null;
}

export function formatSnapshotTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  const ss = String(d.getSeconds()).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  const mo = String(d.getMonth() + 1).padStart(2, '0');
  const yyyy = d.getFullYear();
  return `${hh}:${mm}:${ss} · ${dd}/${mo}/${yyyy}`;
}
