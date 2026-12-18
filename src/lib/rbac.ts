export type UserRole =
  | 'admin'
  | 'executive'
  | 'pm'
  | 'support_sales'
  | 'ops'
  | 'tech'
  | 'supply';

export const ROLE_LABEL: Record<UserRole, string> = {
  admin: '管理员',
  executive: '管理层',
  pm: '产品经理',
  support_sales: '客服/商务',
  ops: '运营',
  tech: '技术研发',
  supply: '供应链调研',
};

export interface RolePermissions {
  canViewCustomerPrivacy: boolean;
  canExportRawCustomerData: boolean;
  canEditSupplyPricing: boolean;
  canEditRoadmap: boolean;
  canAuditDiscoveries: boolean;
  canMergeRecords: boolean;
}

export const ROLE_PERMISSIONS: Record<UserRole, RolePermissions> = {
  admin: {
    canViewCustomerPrivacy: true,
    canExportRawCustomerData: true,
    canEditSupplyPricing: true,
    canEditRoadmap: true,
    canAuditDiscoveries: true,
    canMergeRecords: true,
  },
  executive: {
    canViewCustomerPrivacy: true,
    canExportRawCustomerData: false,
    canEditSupplyPricing: false,
    canEditRoadmap: true,
    canAuditDiscoveries: false,
    canMergeRecords: false,
  },
  pm: {
    canViewCustomerPrivacy: true,
    canExportRawCustomerData: false,
    canEditSupplyPricing: false,
    canEditRoadmap: true,
    canAuditDiscoveries: true,
    canMergeRecords: true,
  },
  support_sales: {
    canViewCustomerPrivacy: true,
    canExportRawCustomerData: false,
    canEditSupplyPricing: false,
    canEditRoadmap: false,
    canAuditDiscoveries: false,
    canMergeRecords: false,
  },
  ops: {
    canViewCustomerPrivacy: false,
    canExportRawCustomerData: false,
    canEditSupplyPricing: false,
    canEditRoadmap: false,
    canAuditDiscoveries: true,
    canMergeRecords: true,
  },
  tech: {
    canViewCustomerPrivacy: false,
    canExportRawCustomerData: false,
    canEditSupplyPricing: false,
    canEditRoadmap: true,
    canAuditDiscoveries: true,
    canMergeRecords: false,
  },
  supply: {
    canViewCustomerPrivacy: false,
    canExportRawCustomerData: false,
    canEditSupplyPricing: true,
    canEditRoadmap: false,
    canAuditDiscoveries: false,
    canMergeRecords: false,
  },
};

const ROLE_STORAGE_KEY = 'captcha-intel:active-role:v1';

export function loadActiveRole(): UserRole {
  try {
    const raw = localStorage.getItem(ROLE_STORAGE_KEY) as UserRole | null;
    if (raw && raw in ROLE_LABEL) return raw;
  } catch {
    // ignore
  }
  return 'admin';
}

export function saveActiveRole(role: UserRole) {
  try {
    localStorage.setItem(ROLE_STORAGE_KEY, role);
  } catch {
    // ignore
  }
}

/** 客户账号脱敏显示（无隐私权限角色或对外导出时使用） */
export function maskCustomerAccount(account: string): string {
  const s = account.trim();
  if (!s) return '无账号';
  if (s.length <= 3) return `${s[0]}**`;
  return `${s.slice(0, 2)}***${s.slice(-2)}`;
}
