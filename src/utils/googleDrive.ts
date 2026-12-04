export interface DriveFileItem {
  id: string;
  name: string;
  mimeType: string;
  size?: string;
  modifiedTime?: string;
  webViewLink?: string;
  iconLink?: string;
  parents?: string[];
  trashed?: boolean;
  owners?: { displayName?: string; emailAddress?: string }[];
}

export type DriveFileCategory = 'all' | 'folders' | 'spreadsheets' | 'pdfs' | 'images' | 'backups';

export class DriveAuthError extends Error {
  constructor(message = 'Phiên truy cập Google Drive đã hết hạn hoặc chưa được cấp quyền.') {
    super(message);
    this.name = 'DriveAuthError';
  }
}

const DRIVE_API_BASE = 'https://www.googleapis.com/drive/v3';
const DRIVE_UPLOAD_BASE = 'https://www.googleapis.com/upload/drive/v3';

export const DRIVE_ROOT_FOLDER_NAME = 'Ha Xanh House - Ho So Cong Trinh';

async function handleDriveResponse(res: Response, fallbackMsg: string) {
  if (res.status === 401 || res.status === 403) {
    let detail = '';
    try {
      const json = (await res.json()) as { error?: { message?: string } };
      detail = json?.error?.message || '';
    } catch {
      // ignore
    }
    if (res.status === 401 || /insufficient|scope|unauthorized|invalid credentials/i.test(detail)) {
      throw new DriveAuthError(
        'Quyền truy cập Google Drive đã hết hạn hoặc thiếu quyền. Vui lòng đăng nhập lại Google.'
      );
    }
    throw new Error(detail || fallbackMsg);
  }
  if (!res.ok) {
    let msg = fallbackMsg;
    try {
      const json = (await res.json()) as { error?: { message?: string } };
      if (json?.error?.message) msg = json.error.message;
    } catch {
      // ignore
    }
    throw new Error(msg);
  }
  return res;
}

function escapeDriveQueryValue(val: string): string {
  return val.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
}

export async function listDriveFiles(
  accessToken: string,
  options: {
    query?: string;
    folderId?: string | null;
    category?: DriveFileCategory;
    pageToken?: string;
    pageSize?: number;
  } = {}
): Promise<{ files: DriveFileItem[]; nextPageToken?: string }> {
  const clauses: string[] = ['trashed = false'];
  const qText = (options.query || '').trim();
  const category = options.category || 'all';

  if (options.folderId && !qText) {
    clauses.push(`'${escapeDriveQueryValue(options.folderId)}' in parents`);
  }

  if (qText) {
    clauses.push(`name contains '${escapeDriveQueryValue(qText)}'`);
  }

  if (category === 'folders') {
    clauses.push("mimeType = 'application/vnd.google-apps.folder'");
  } else if (category === 'spreadsheets') {
    clauses.push(
      "(mimeType = 'application/vnd.google-apps.spreadsheet' or mimeType = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' or mimeType = 'application/vnd.ms-excel' or mimeType = 'text/csv' or name contains '.xls' or name contains '.csv')"
    );
  } else if (category === 'pdfs') {
    clauses.push("(mimeType = 'application/pdf' or mimeType = 'application/vnd.google-apps.document')");
  } else if (category === 'images') {
    clauses.push("mimeType contains 'image/'");
  } else if (category === 'backups') {
    clauses.push("(mimeType = 'application/json' or name contains '.json')");
  }

  const params = new URLSearchParams({
    q: clauses.join(' and '),
    pageSize: String(options.pageSize || 40),
    orderBy: 'folder,modifiedTime desc',
    fields:
      'nextPageToken,files(id,name,mimeType,size,modifiedTime,webViewLink,iconLink,parents,trashed,owners(displayName,emailAddress))',
    supportsAllDrives: 'true',
    includeItemsFromAllDrives: 'true',
  });
  if (options.pageToken) {
    params.set('pageToken', options.pageToken);
  }

  const res = await fetch(`${DRIVE_API_BASE}/files?${params.toString()}`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  await handleDriveResponse(res, 'Không thể tải danh sách tệp từ Google Drive.');
  const data = (await res.json()) as { files?: DriveFileItem[]; nextPageToken?: string };
  return {
    files: data.files || [],
    nextPageToken: data.nextPageToken,
  };
}

export async function findDriveFolderByName(
  accessToken: string,
  folderName: string,
  parentId?: string | null
): Promise<DriveFileItem | null> {
  const clauses = [
    'trashed = false',
    "mimeType = 'application/vnd.google-apps.folder'",
    `name = '${escapeDriveQueryValue(folderName)}'`,
  ];
  if (parentId) {
    clauses.push(`'${escapeDriveQueryValue(parentId)}' in parents`);
  }
  const params = new URLSearchParams({
    q: clauses.join(' and '),
    pageSize: '5',
    fields: 'files(id,name,mimeType,webViewLink,parents)',
  });
  const res = await fetch(`${DRIVE_API_BASE}/files?${params.toString()}`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  await handleDriveResponse(res, 'Không thể tìm thư mục trên Google Drive.');
  const data = (await res.json()) as { files?: DriveFileItem[] };
  return data.files?.[0] || null;
}

export async function createDriveFolder(
  accessToken: string,
  folderName: string,
  parentId?: string | null
): Promise<DriveFileItem> {
  const metadata: Record<string, unknown> = {
    name: folderName,
    mimeType: 'application/vnd.google-apps.folder',
  };
  if (parentId) {
    metadata.parents = [parentId];
  }
  const res = await fetch(`${DRIVE_API_BASE}/files?fields=id,name,mimeType,webViewLink,parents`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(metadata),
  });
  await handleDriveResponse(res, 'Không thể tạo thư mục trên Google Drive.');
  return (await res.json()) as DriveFileItem;
}

export async function findOrCreateDriveFolder(
  accessToken: string,
  folderName: string,
  parentId?: string | null
): Promise<{ folder: DriveFileItem; created: boolean }> {
  const existing = await findDriveFolderByName(accessToken, folderName, parentId);
  if (existing) {
    return { folder: existing, created: false };
  }
  const created = await createDriveFolder(accessToken, folderName, parentId);
  return { folder: created, created: true };
}

export async function findExistingFileInFolder(
  accessToken: string,
  fileName: string,
  folderId?: string | null
): Promise<DriveFileItem | null> {
  const clauses = ['trashed = false', `name = '${escapeDriveQueryValue(fileName)}'`];
  if (folderId) {
    clauses.push(`'${escapeDriveQueryValue(folderId)}' in parents`);
  }
  const params = new URLSearchParams({
    q: clauses.join(' and '),
    pageSize: '5',
    fields: 'files(id,name,mimeType,size,modifiedTime,webViewLink)',
  });
  const res = await fetch(`${DRIVE_API_BASE}/files?${params.toString()}`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  await handleDriveResponse(res, 'Không thể kiểm tra tệp trùng trên Google Drive.');
  const data = (await res.json()) as { files?: DriveFileItem[] };
  return data.files?.[0] || null;
}

export async function uploadFileToDrive(
  accessToken: string,
  params: {
    name: string;
    mimeType: string;
    content: Blob | string;
    folderId?: string | null;
    overwriteFileId?: string | null;
  }
): Promise<DriveFileItem> {
  const blob =
    params.content instanceof Blob
      ? params.content
      : new Blob([params.content], { type: params.mimeType });

  const metadata: Record<string, unknown> = {
    name: params.name,
    mimeType: params.mimeType,
  };
  if (!params.overwriteFileId && params.folderId) {
    metadata.parents = [params.folderId];
  }

  const form = new FormData();
  form.append(
    'metadata',
    new Blob([JSON.stringify(metadata)], { type: 'application/json;charset=UTF-8' })
  );
  form.append('file', blob);

  const url = params.overwriteFileId
    ? `${DRIVE_UPLOAD_BASE}/files/${encodeURIComponent(params.overwriteFileId)}?uploadType=multipart&fields=id,name,mimeType,size,modifiedTime,webViewLink`
    : `${DRIVE_UPLOAD_BASE}/files?uploadType=multipart&fields=id,name,mimeType,size,modifiedTime,webViewLink`;

  const res = await fetch(url, {
    method: params.overwriteFileId ? 'PATCH' : 'POST',
    headers: { Authorization: `Bearer ${accessToken}` },
    body: form,
  });
  await handleDriveResponse(res, 'Không thể tải tệp lên Google Drive.');
  return (await res.json()) as DriveFileItem;
}

export async function downloadDriveFileContent(
  accessToken: string,
  file: DriveFileItem
): Promise<{
  blob: Blob;
  base64: string;
  mimeType: string;
  fileName: string;
  textContent?: string;
}> {
  let url = `${DRIVE_API_BASE}/files/${encodeURIComponent(file.id)}?alt=media&supportsAllDrives=true`;
  let targetMime = file.mimeType || 'application/octet-stream';
  let targetName = file.name;

  if (file.mimeType === 'application/vnd.google-apps.spreadsheet') {
    targetMime = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
    url = `${DRIVE_API_BASE}/files/${encodeURIComponent(file.id)}/export?mimeType=${encodeURIComponent(targetMime)}`;
    if (!targetName.toLowerCase().endsWith('.xlsx')) {
      targetName = `${targetName}.xlsx`;
    }
  } else if (file.mimeType === 'application/vnd.google-apps.document') {
    targetMime = 'application/pdf';
    url = `${DRIVE_API_BASE}/files/${encodeURIComponent(file.id)}/export?mimeType=${encodeURIComponent(targetMime)}`;
    if (!targetName.toLowerCase().endsWith('.pdf')) {
      targetName = `${targetName}.pdf`;
    }
  }

  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  await handleDriveResponse(res, `Không thể tải xuống tệp "${file.name}" từ Google Drive.`);
  const blob = await res.blob();
  const arrayBuffer = await blob.arrayBuffer();

  // Convert ArrayBuffer to base64 safely in chunks
  const bytes = new Uint8Array(arrayBuffer);
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  const base64 = btoa(binary);

  let textContent: string | undefined;
  if (
    targetMime.includes('json') ||
    targetMime.includes('csv') ||
    targetMime.startsWith('text/') ||
    targetName.toLowerCase().endsWith('.json') ||
    targetName.toLowerCase().endsWith('.csv')
  ) {
    textContent = new TextDecoder('utf-8').decode(bytes);
  }

  return {
    blob,
    base64,
    mimeType: blob.type || targetMime,
    fileName: targetName,
    textContent,
  };
}

export async function renameDriveFile(
  accessToken: string,
  fileId: string,
  newName: string
): Promise<DriveFileItem> {
  const res = await fetch(
    `${DRIVE_API_BASE}/files/${encodeURIComponent(fileId)}?fields=id,name,mimeType,size,modifiedTime,webViewLink&supportsAllDrives=true`,
    {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ name: newName }),
    }
  );
  await handleDriveResponse(res, 'Không thể đổi tên tệp trên Google Drive.');
  return (await res.json()) as DriveFileItem;
}

export async function trashDriveFile(accessToken: string, fileId: string): Promise<void> {
  const res = await fetch(
    `${DRIVE_API_BASE}/files/${encodeURIComponent(fileId)}?supportsAllDrives=true`,
    {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ trashed: true }),
    }
  );
  await handleDriveResponse(res, 'Không thể chuyển tệp vào thùng rác Google Drive.');
}

export async function deleteDriveFilePermanent(accessToken: string, fileId: string): Promise<void> {
  const res = await fetch(
    `${DRIVE_API_BASE}/files/${encodeURIComponent(fileId)}?supportsAllDrives=true`,
    {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${accessToken}` },
    }
  );
  await handleDriveResponse(res, 'Không thể xóa vĩnh viễn tệp trên Google Drive.');
}

export function formatDriveBytes(sizeStr?: string): string {
  const n = Number(sizeStr);
  if (!Number.isFinite(n) || n <= 0) return '—';
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(0)} KB`;
  return `${(n / (1024 * 1024)).toFixed(1)} MB`;
}

export function formatDriveDateTime(iso?: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}
