export interface UserProfile {
  id: string;
  keycloakUserId: string;
  displayName: string;
  email: string;
  role: string;
  tenantId: string;
  preferences: {
    theme: "light" | "dark" | "system";
    language: string;
    timezone: string;
  };
}

export interface Organization {
  id: string;
  name: string;
  description: string;
  ownerId: string;
  tenantId: string;
  status: "ACTIVE" | "INACTIVE" | "ARCHIVED" | "DELETED";
  version: number;
  updatedAt: string;
}

export interface Task {
  id: string;
  organizationId: string;
  title: string;
  description: string;
  priority: "LOW" | "MEDIUM" | "HIGH" | "URGENT";
  status: "TODO" | "IN_PROGRESS" | "BLOCKED" | "COMPLETED" | "ARCHIVED";
  dueDate?: string;
  assigneeId?: string;
  createdByUserId: string;
  version: number;
  updatedAt: string;
}

export interface SyncOperation {
  id: string; // client-generated operation ID
  entityId: string;
  entityName: "Task" | "Organization";
  operation: "CREATE" | "UPDATE" | "DELETE";
  payload: any;
  updatedAt: string;
  userId: string;
  tenantId: string;
  version: number;
}

export interface SyncAuditLog {
  id: string;
  timestamp: string;
  userId: string;
  tenantId: string;
  entityId: string;
  entityName: string;
  operation: string;
  status: "SUCCESS" | "CONFLICT" | "ERROR";
  conflictStrategyUsed?: string;
  details: string;
}
