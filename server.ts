import express from "express";
import path from "path";
import fs from "fs";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI } from "@google/genai";
import dotenv from "dotenv";

dotenv.config();

const app = express();
const PORT = 3000;

// Initialize Google GenAI if API key is present
const apiKey = process.env.GEMINI_API_KEY;
let ai: GoogleGenAI | null = null;
if (apiKey) {
  ai = new GoogleGenAI({
    apiKey: apiKey,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });
}

app.use(express.json({ limit: "50mb" }));

// -------------------------------------------------------------
// IN-MEMORY SIMULATED PRODUCTION DATABASES (POSTGRES / MONGO)
// -------------------------------------------------------------
const DATA_FILE = path.join(process.cwd(), ".data.json");

interface UserProfile {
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

interface Organization {
  id: string;
  name: string;
  description: string;
  ownerId: string;
  tenantId: string;
  status: "ACTIVE" | "INACTIVE" | "ARCHIVED" | "DELETED";
  version: number;
  updatedAt: string;
}

interface Task {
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

interface SyncAuditLog {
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

interface UserIntegration {
  id: string;
  tenantId: string;
  userId: string;
  provider: string;
  providerAccountEmail: string;
  accessTokenEncrypted: string;
  refreshTokenEncrypted: string;
  scopes: string[];
  status: "CONNECTED" | "EXPIRED" | "DISCONNECTED" | "REVOKED";
  connectedAt: string;
  disconnectedAt?: string;
  lastTokenRefreshAt: string;
  createdAt: string;
  updatedAt: string;
}

interface IntegrationSyncJob {
  id: string;
  tenantId: string;
  userId: string;
  provider: string;
  integrationType: "DRIVE" | "TASKS" | "CALENDAR" | "CLASSROOM";
  entityType: string;
  entityId: string;
  externalEntityId?: string;
  operationType: "CREATE" | "UPDATE" | "DELETE";
  status: "QUEUED" | "IN_PROGRESS" | "COMPLETED" | "FAILED" | "RETRYING";
  retryCount: number;
  lastAttemptAt?: string;
  nextRetryAt?: string;
  errorCode?: string;
  errorMessage?: string;
  payloadHash: string;
  idempotencyKey: string;
  createdAt: string;
  updatedAt: string;
}

interface ExternalEntityMapping {
  id: string;
  tenantId: string;
  userId: string;
  provider: string;
  localEntityType: string;
  localEntityId: string;
  externalEntityType: string;
  externalEntityId: string;
  externalUpdatedAt: string;
  localUpdatedAt: string;
  syncStatus: "IN_SYNC" | "DIRTY" | "CONFLICT";
  conflictStatus?: "NONE" | "LWW_RESOLVED" | "MANUAL_OVERRIDE";
  createdAt: string;
  updatedAt: string;
}

// Seed Initial Mock Database State
let databaseState = {
  users: [
    {
      id: "usr_student",
      keycloakUserId: "kc_student_123",
      displayName: "Alex Carter (Student)",
      email: "alex.student@focusos.org",
      role: "Student",
      tenantId: "tenant_alpha",
      preferences: { theme: "light", language: "en", timezone: "America/New_York" }
    },
    {
      id: "usr_professional",
      keycloakUserId: "kc_professional_123",
      displayName: "Sarah Jenkins (Project Manager)",
      email: "sarah.pm@focusos.org",
      role: "Team Lead",
      tenantId: "tenant_beta",
      preferences: { theme: "dark", language: "en", timezone: "Europe/London" }
    }
  ] as UserProfile[],
  organizations: [
    {
      id: "org_alpha",
      name: "Alpha Learning Club",
      description: "Organization workspace for academic tasks and student study groups.",
      ownerId: "usr_student",
      tenantId: "tenant_alpha",
      status: "ACTIVE",
      version: 1,
      updatedAt: new Date(Date.now() - 3600000 * 24).toISOString() // 1 day ago
    },
    {
      id: "org_beta",
      name: "Beta Engineering Group",
      description: "Professional workplace for modern Agile delivery and software services.",
      ownerId: "usr_professional",
      tenantId: "tenant_beta",
      status: "ACTIVE",
      version: 1,
      updatedAt: new Date(Date.now() - 3600000 * 12).toISOString() // 12 hours ago
    }
  ] as Organization[],
  tasks: [
    {
      id: "task_1",
      organizationId: "org_alpha",
      title: "Review Midterm Study Guide",
      description: "Compile and summarize the notes from Advanced Systems Engineering lecture 1-6.",
      priority: "HIGH",
      status: "TODO",
      dueDate: new Date(Date.now() + 3600000 * 48).toISOString(),
      assigneeId: "usr_student",
      createdByUserId: "usr_student",
      version: 1,
      updatedAt: new Date(Date.now() - 3600000 * 10).toISOString()
    },
    {
      id: "task_2",
      organizationId: "org_alpha",
      title: "Volunteering Project Milestone 1",
      description: "Draft the project proposal and technology architecture for FocusOS.",
      priority: "URGENT",
      status: "IN_PROGRESS",
      dueDate: new Date(Date.now() + 3600000 * 24).toISOString(),
      assigneeId: "usr_student",
      createdByUserId: "usr_student",
      version: 1,
      updatedAt: new Date(Date.now() - 3600000 * 5).toISOString()
    },
    {
      id: "task_3",
      organizationId: "org_beta",
      title: "Integrate Keycloak Authentication Gateway",
      description: "Establish OAuth2/OIDC realm bindings and secure internal Go microservices.",
      priority: "URGENT",
      status: "TODO",
      dueDate: new Date(Date.now() + 3600000 * 72).toISOString(),
      assigneeId: "usr_professional",
      createdByUserId: "usr_professional",
      version: 1,
      updatedAt: new Date(Date.now() - 3600000 * 4).toISOString()
    }
  ] as Task[],
  userIntegrations: [
    {
      id: "int_google_alex",
      tenantId: "tenant_alpha",
      userId: "usr_student",
      provider: "google",
      providerAccountEmail: "alex.student@gmail.com",
      accessTokenEncrypted: "encrypted_access_token_value",
      refreshTokenEncrypted: "encrypted_refresh_token_value",
      scopes: [
        "https://www.googleapis.com/auth/drive.file",
        "https://www.googleapis.com/auth/tasks",
        "https://www.googleapis.com/auth/calendar.events"
      ],
      status: "CONNECTED",
      connectedAt: new Date(Date.now() - 3600000 * 48).toISOString(),
      lastTokenRefreshAt: new Date(Date.now() - 1800000).toISOString(),
      createdAt: new Date(Date.now() - 3600000 * 48).toISOString(),
      updatedAt: new Date(Date.now() - 3600000 * 48).toISOString()
    }
  ] as UserIntegration[],
  integrationSyncJobs: [] as IntegrationSyncJob[],
  externalEntityMappings: [] as ExternalEntityMapping[],
  syncLogs: [] as SyncAuditLog[]
};

// Load persisted state if exists
if (fs.existsSync(DATA_FILE)) {
  try {
    const data = fs.readFileSync(DATA_FILE, "utf-8");
    databaseState = { ...databaseState, ...JSON.parse(data) };
  } catch (err) {
    console.error("Failed to load persistent simulated database file, utilizing defaults:", err);
  }
}

function saveDatabase() {
  try {
    fs.writeFileSync(DATA_FILE, JSON.stringify(databaseState, null, 2));
  } catch (err) {
    console.error("Failed to write persistent data:", err);
  }
}

// -------------------------------------------------------------
// BACKEND SYNC AND BUSINESS API ENDPOINTS
// -------------------------------------------------------------

// OAuth / Mock Login Gateway Endpoint
app.post("/api/auth/login", (req, res) => {
  const { userId } = req.body;
  const user = databaseState.users.find(u => u.id === userId);
  if (!user) {
    return res.status(401).json({ success: false, error: "Authentication failed: User profile not found." });
  }

  // Generate a mock JWT representing OIDC/Keycloak token
  const mockToken = `focusos_jwt_token_for_${user.id}_with_role_${user.role}_at_tenant_${user.tenantId}`;
  res.json({
    success: true,
    token: mockToken,
    user: user,
    expiresIn: 3600
  });
});

// GET /api/users/me
app.get("/api/users/me", (req, res) => {
  const authHeader = req.headers.authorization || "";
  const token = authHeader.replace("Bearer ", "");
  if (!token.startsWith("focusos_jwt_token_for_")) {
    return res.status(401).json({ error: "Unauthorized JWT Token" });
  }

  const userId = token.split("_for_")[1]?.split("_with_")[0];
  const user = databaseState.users.find(u => u.id === userId);
  if (!user) {
    return res.status(404).json({ error: "User not found" });
  }
  res.json(user);
});

// GET /api/organizations
app.get("/api/organizations", (req, res) => {
  const authHeader = req.headers.authorization || "";
  const token = authHeader.replace("Bearer ", "");
  const userId = token.split("_for_")[1]?.split("_with_")[0];
  const user = databaseState.users.find(u => u.id === userId);

  if (!user) {
    return res.status(401).json({ error: "Unauthorized access" });
  }

  // Tenant-aware filtering
  const orgs = databaseState.organizations.filter(o => o.tenantId === user.tenantId && o.status !== "DELETED");
  res.json(orgs);
});

// GET /api/tasks
app.get("/api/tasks", (req, res) => {
  const authHeader = req.headers.authorization || "";
  const token = authHeader.replace("Bearer ", "");
  const userId = token.split("_for_")[1]?.split("_with_")[0];
  const user = databaseState.users.find(u => u.id === userId);

  if (!user) {
    return res.status(401).json({ error: "Unauthorized access" });
  }

  // Only return tasks for organizations within user's tenant
  const userOrgIds = databaseState.organizations
    .filter(o => o.tenantId === user.tenantId)
    .map(o => o.id);

  const tasks = databaseState.tasks.filter(t => userOrgIds.includes(t.organizationId) && t.status !== "ARCHIVED");
  res.json(tasks);
});

// -------------------------------------------------------------
// LOW-BANDWIDTH SECURE SYNCHRONIZATION ENGINE
// -------------------------------------------------------------

// POST /api/sync/push - Client sends batch changes
app.post("/api/sync/push", (req, res) => {
  const authHeader = req.headers.authorization || "";
  const token = authHeader.replace("Bearer ", "");
  const currentUserId = token.split("_for_")[1]?.split("_with_")[0];
  const currentUser = databaseState.users.find(u => u.id === currentUserId);

  if (!currentUser) {
    return res.status(401).json({ success: false, error: "Unauthorized: Invalid OAuth Token" });
  }

  const { changes, deviceId } = req.body;
  if (!Array.isArray(changes)) {
    return res.status(400).json({ success: false, error: "Invalid payload: 'changes' must be an array" });
  }

  const results: { id: string; status: "SUCCESS" | "CONFLICT" | "ERROR"; version?: number; error?: string }[] = [];

  for (const change of changes) {
    const { id, entityId, entityName, operation, payload, updatedAt, tenantId, version } = change;

    // Validate ownership/tenant boundary
    if (tenantId !== currentUser.tenantId) {
      results.push({ id, status: "ERROR", error: "Security validation failed: Tenant isolation breach." });
      databaseState.syncLogs.push({
        id: `log_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`,
        timestamp: new Date().toISOString(),
        userId: currentUser.id,
        tenantId: currentUser.tenantId,
        entityId,
        entityName,
        operation,
        status: "ERROR",
        details: `Access denied. Client tenant '${tenantId}' does not match authenticated user tenant '${currentUser.tenantId}'`
      });
      continue;
    }

    if (entityName === "Task") {
      const existingTaskIndex = databaseState.tasks.findIndex(t => t.id === entityId);
      const existingTask = existingTaskIndex !== -1 ? databaseState.tasks[existingTaskIndex] : null;

      if (operation === "CREATE") {
        if (existingTask) {
          // If task already exists, treat as conflict or update
          if (new Date(updatedAt) > new Date(existingTask.updatedAt)) {
            // Client is newer - Last Write Wins
            databaseState.tasks[existingTaskIndex] = {
              ...existingTask,
              ...payload,
              version: existingTask.version + 1,
              updatedAt: new Date().toISOString()
            };
            results.push({ id, status: "SUCCESS", version: existingTask.version + 1 });
          } else {
            // Server is newer - Conflict, server wins
            results.push({ id, status: "CONFLICT", version: existingTask.version, error: "Conflict: Server holds a newer revision." });
          }
        } else {
          // Normal creation
          const newTask: Task = {
            id: entityId,
            organizationId: payload.organizationId || "org_alpha",
            title: payload.title || "Untitled Task",
            description: payload.description || "",
            priority: payload.priority || "MEDIUM",
            status: payload.status || "TODO",
            dueDate: payload.dueDate,
            assigneeId: payload.assigneeId,
            createdByUserId: currentUser.id,
            version: 1,
            updatedAt: new Date().toISOString()
          };
          databaseState.tasks.push(newTask);
          results.push({ id, status: "SUCCESS", version: 1 });
        }
      } else if (operation === "UPDATE") {
        if (!existingTask) {
          // If update target not found, create it (Upsert)
          const newTask: Task = {
            id: entityId,
            organizationId: payload.organizationId || "org_alpha",
            title: payload.title || "Untitled Task",
            description: payload.description || "",
            priority: payload.priority || "MEDIUM",
            status: payload.status || "TODO",
            dueDate: payload.dueDate,
            assigneeId: payload.assigneeId,
            createdByUserId: currentUser.id,
            version: version || 1,
            updatedAt: new Date().toISOString()
          };
          databaseState.tasks.push(newTask);
          results.push({ id, status: "SUCCESS", version: version || 1 });
        } else {
          // Handle LWW Conflict Resolution
          const serverDate = new Date(existingTask.updatedAt);
          const clientDate = new Date(updatedAt);

          if (clientDate >= serverDate) {
            // Client is newer or equal, perform update (Last-Write-Wins)
            databaseState.tasks[existingTaskIndex] = {
              ...existingTask,
              ...payload,
              version: existingTask.version + 1,
              updatedAt: new Date().toISOString()
            };
            results.push({ id, status: "SUCCESS", version: existingTask.version + 1 });

            databaseState.syncLogs.push({
              id: `log_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`,
              timestamp: new Date().toISOString(),
              userId: currentUser.id,
              tenantId: currentUser.tenantId,
              entityId,
              entityName,
              operation,
              status: "SUCCESS",
              details: `Successfully synced Task ${entityId} using LWW resolution.`
            });
          } else {
            // Server is newer. Client update is rejected.
            results.push({
              id,
              status: "CONFLICT",
              version: existingTask.version,
              error: `LWW Conflict detected: server modified at ${existingTask.updatedAt}, client modified at ${updatedAt}. Server revision retained.`
            });

            databaseState.syncLogs.push({
              id: `log_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`,
              timestamp: new Date().toISOString(),
              userId: currentUser.id,
              tenantId: currentUser.tenantId,
              entityId,
              entityName,
              operation,
              status: "CONFLICT",
              conflictStrategyUsed: "Last-Write-Wins (Server-Retained)",
              details: `LWW Conflict: Server had newer data (${existingTask.updatedAt}) than Client (${updatedAt}). Client's update rejected.`
            });
          }
        }
      } else if (operation === "DELETE") {
        if (existingTaskIndex !== -1) {
          // Soft delete tasks to keep history
          databaseState.tasks[existingTaskIndex].status = "ARCHIVED";
          databaseState.tasks[existingTaskIndex].updatedAt = new Date().toISOString();
          databaseState.tasks[existingTaskIndex].version += 1;
          results.push({ id, status: "SUCCESS", version: databaseState.tasks[existingTaskIndex].version });
        } else {
          results.push({ id, status: "SUCCESS" }); // already gone
        }
      }
    } else if (entityName === "Organization") {
      const existingOrgIndex = databaseState.organizations.findIndex(o => o.id === entityId);
      const existingOrg = existingOrgIndex !== -1 ? databaseState.organizations[existingOrgIndex] : null;

      if (operation === "UPDATE") {
        if (existingOrg) {
          if (new Date(updatedAt) >= new Date(existingOrg.updatedAt)) {
            databaseState.organizations[existingOrgIndex] = {
              ...existingOrg,
              ...payload,
              version: existingOrg.version + 1,
              updatedAt: new Date().toISOString()
            };
            results.push({ id, status: "SUCCESS", version: existingOrg.version + 1 });
          } else {
            results.push({ id, status: "CONFLICT", version: existingOrg.version, error: "Conflict: server copy is newer." });
          }
        } else {
          results.push({ id, status: "ERROR", error: "Organization not found on server." });
        }
      }
    }
  }

  saveDatabase();
  res.json({ success: true, results });
});

// GET /api/sync/pull - Pull incremental changes since lastSyncedTimestamp
app.get("/api/sync/pull", (req, res) => {
  const authHeader = req.headers.authorization || "";
  const token = authHeader.replace("Bearer ", "");
  const currentUserId = token.split("_for_")[1]?.split("_with_")[0];
  const currentUser = databaseState.users.find(u => u.id === currentUserId);

  if (!currentUser) {
    return res.status(401).json({ success: false, error: "Unauthorized access" });
  }

  const { lastSyncedAt } = req.query;
  const cutoff = lastSyncedAt ? new Date(lastSyncedAt as string) : new Date(0);

  // Tenant-aware records
  const userOrgIds = databaseState.organizations
    .filter(o => o.tenantId === currentUser.tenantId)
    .map(o => o.id);

  const changedTasks = databaseState.tasks.filter(t => {
    return userOrgIds.includes(t.organizationId) && new Date(t.updatedAt) > cutoff;
  });

  const changedOrgs = databaseState.organizations.filter(o => {
    return o.tenantId === currentUser.tenantId && new Date(o.updatedAt) > cutoff;
  });

  res.json({
    success: true,
    serverTimestamp: new Date().toISOString(),
    changes: {
      tasks: changedTasks,
      organizations: changedOrgs
    }
  });
});

// GET /api/sync/status - Returns overall synchronization health and audit logs
app.get("/api/sync/status", (req, res) => {
  const authHeader = req.headers.authorization || "";
  const token = authHeader.replace("Bearer ", "");
  const currentUserId = token.split("_for_")[1]?.split("_with_")[0];
  const currentUser = databaseState.users.find(u => u.id === currentUserId);

  if (!currentUser) {
    return res.status(401).json({ error: "Unauthorized" });
  }

  // Filter logs relevant to this user's tenant
  const logs = databaseState.syncLogs
    .filter(log => log.tenantId === currentUser.tenantId)
    .slice(-30); // Last 30 events

  const conflictCount = databaseState.syncLogs.filter(log => log.tenantId === currentUser.tenantId && log.status === "CONFLICT").length;
  const errorCount = databaseState.syncLogs.filter(log => log.tenantId === currentUser.tenantId && log.status === "ERROR").length;

  res.json({
    tenantId: currentUser.tenantId,
    totalSyncEvents: logs.length,
    conflictsDetected: conflictCount,
    errorsDetected: errorCount,
    auditHistory: logs.reverse()
  });
});

// POST /api/sync/retry - Simulates re-evaluating failed/conflicted actions
app.post("/api/sync/retry", (req, res) => {
  // Clear conflict logs to simulate full resolution
  databaseState.syncLogs = databaseState.syncLogs.filter(l => l.status === "SUCCESS");
  saveDatabase();
  res.json({ success: true, message: "Sync conflicts resolved and queues flushed on server." });
});

// -------------------------------------------------------------
// INTELLIGENT PRODUCTIVITY COGNITIVE AGENTS (GEMINI 3.5 FLASH)
// -------------------------------------------------------------

// POST /api/ai/plan-day
app.post("/api/ai/plan-day", async (req, res) => {
  if (!ai) {
    return res.json({
      success: false,
      output: `### AI Scheduler Offline\n\nNo GEMINI_API_KEY detected in environment variables. Setting up your API key is required in Settings > Secrets to use this feature.\n\n**Offline Mock Schedule:**\n1. **09:00 AM - 10:30 AM**: Review Midterm Study Guide (Focus Session)\n2. **11:00 AM - 12:30 PM**: Draft FocusOS Technology Architecture document\n3. **02:00 PM - 03:30 PM**: Break & Mental Recharge`
    });
  }

  const { tasks, focusGoal } = req.body;
  const prompt = `You are the FocusOS Daily Planning Agent. Give the user a beautiful, highly structured, hour-by-hour daily calendar/plan combining their tasks, a focus session, and wellness/mental breaks.
  Here are their tasks: ${JSON.stringify(tasks)}.
  Their custom focus goals for today is: "${focusGoal || 'Maximize efficiency with high focus'}".
  Provide the output in clean, aesthetic Markdown. Highlight when they should run focus blocks (Pomodoro/Timeblocks) and when they should take standard mental breaks. Use emojis only for visual structural indicators.`;

  try {
    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: prompt,
      config: {
        tools: [{ googleSearch: {} }] // Request Search Grounding as per guidelines
      }
    });

    res.json({ success: true, output: response.text });
  } catch (err: any) {
    console.error("Gemini Plan Day error:", err);
    res.status(500).json({ success: false, error: err.message });
  }
});

// POST /api/ai/summarize-note
app.post("/api/ai/summarize-note", async (req, res) => {
  if (!ai) {
    return res.json({
      success: false,
      output: "### Notes Agent (Offline Mode)\nNo API key configured. Provide an API key in secrets to generate automated summaries.\n\n**Mock Summary:** The meeting notes outline the architecture standards of FocusOS. Major requirements include an offline-first data model, Keycloak auth, and Last-Write-Wins conflict resolution."
    });
  }

  const { noteTitle, noteContent } = req.body;
  const prompt = `You are the FocusOS Knowledge Summary Agent. Please summarize the following note content:
  Title: "${noteTitle}"
  Content: "${noteContent}"
  Provide:
  1. A one-sentence executive takeaway
  2. 3 key core concepts or discussion points in bold lists
  3. A brief wellness tip on screen-time or focus burnout related to the note topic.`;

  try {
    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: prompt,
    });
    res.json({ success: true, output: response.text });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// POST /api/ai/note-to-tasks
app.post("/api/ai/note-to-tasks", async (req, res) => {
  if (!ai) {
    return res.json({
      success: false,
      tasks: [
        { title: "Define GDL Entity Schemas", priority: "HIGH" },
        { title: "Construct docker-compose.yml with PostgreSQL and Keycloak", priority: "URGENT" }
      ]
    });
  }

  const { noteContent } = req.body;
  const prompt = `Identify actionable tasks from these notes and structure them as a valid JSON list.
  Notes: "${noteContent}"
  Return ONLY a valid JSON array of objects, with no other text, wrapping or markdown symbols. Each object must have fields:
  "title": (string, under 100 characters)
  "priority": (string: "LOW" or "MEDIUM" or "HIGH" or "URGENT")
  "description": (string, brief details)`;

  try {
    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: prompt,
      config: {
        responseMimeType: "application/json"
      }
    });

    const tasks = JSON.parse(response.text.trim());
    res.json({ success: true, tasks });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// POST /api/ai/weekly-review
app.post("/api/ai/weekly-review", async (req, res) => {
  if (!ai) {
    return res.json({
      success: false,
      output: `### Weekly Review & Coach (Offline Mode)\n\n**Stats Summary:**\n- Completed Tasks: 8\n- Focus Hours: 14.5 hrs\n- Habit Streak: 5 days\n\n**Offline Coaching Insight:** You are maintaining high consistency! Watch out for late-night study sessions that could affect your recovery.`
    });
  }

  const { stats } = req.body;
  const prompt = `You are the FocusOS AI Cognitive Coach. Review the following performance stats for this week: ${JSON.stringify(stats)}.
  Analyze their focus patterns, celebrate accomplishments, identify potential burnout signs (e.g., too many late-night sessions or back-to-back hours), and provide 2 highly custom, supportive productivity improvement tips. Keep it highly encouraging, empathetic, and professional.`;

  try {
    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: prompt,
    });
    res.json({ success: true, output: response.text });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// -------------------------------------------------------------
// VITE DEV MIDDLEWARE AND STATIC FILES
// -------------------------------------------------------------
async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`FocusOS Full-Stack Server boot complete.`);
    console.log(`Running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
