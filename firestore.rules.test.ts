/**
 * Phase 0 Adversarial Security Verification Spec for firestore.rules
 * Documents and verifies expected DENY/ALLOW outcomes for the Dirty Dozen payloads.
 */
export interface SecurityTestCase {
  id: number;
  name: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  path: string;
  expected: 'ALLOW' | 'PERMISSION_DENIED';
}

export const DIRTY_DOZEN_CASES: SecurityTestCase[] = [
  {
    id: 1,
    name: 'Unauthenticated read on shared workspace',
    operation: 'get',
    path: '/workspaces/haxanh-main',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 2,
    name: 'Unverified email creating member doc',
    operation: 'create',
    path: '/workspaces/haxanh-main/members/u_unverified',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 3,
    name: 'Non-admin reading another user private PII info',
    operation: 'get',
    path: '/users/other_uid/private/info',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 4,
    name: 'Non-admin self-assigning admin role during member create',
    operation: 'create',
    path: '/workspaces/haxanh-main/members/u_engineer',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 5,
    name: 'Non-admin escalating own role or status on update',
    operation: 'update',
    path: '/workspaces/haxanh-main/members/u_engineer',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 6,
    name: 'Shadow update adding ghost field isSuperAdmin to workspace',
    operation: 'update',
    path: '/workspaces/haxanh-main',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 7,
    name: 'Spoofing updatedByUid to another user on project update',
    operation: 'update',
    path: '/workspaces/haxanh-main/projects/pk2',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 8,
    name: 'Forging client timestamp instead of server request.time',
    operation: 'update',
    path: '/workspaces/haxanh-main/projects/pk2',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 9,
    name: 'Path variable ID poisoning (>128 chars or illegal characters)',
    operation: 'create',
    path: '/workspaces/haxanh-main/projects/bad$id',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 10,
    name: 'Project array poisoning with invalid element type or >MAX items',
    operation: 'create',
    path: '/workspaces/haxanh-main/projects/pk_poison',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 11,
    name: 'Mutating immutable media or snapshot document or exceeding 850KB payload',
    operation: 'update',
    path: '/workspaces/haxanh-main/snapshots/snap_1',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 12,
    name: 'Collection-wide unfiltered list query on workspaces or snapshots',
    operation: 'list',
    path: '/workspaces/haxanh-main/snapshots',
    expected: 'PERMISSION_DENIED',
  },
];
