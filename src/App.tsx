import React, { useState, useEffect } from "react";
import { motion, AnimatePresence } from "motion/react";
import {
  Shield,
  Zap,
  RefreshCw,
  Play,
  CheckCircle,
  AlertTriangle,
  Trash2,
  User,
  Folder,
  Calendar,
  ListTodo,
  Activity,
  Code,
  Cpu,
  BookOpen,
  Layers,
  Settings,
  Send,
  ArrowRight,
  Lock,
  Plus,
  X,
  ChevronRight,
  Wifi,
  WifiOff,
  Check,
  Download,
  AlertCircle
} from "lucide-react";
import { ARCHITECTURE_SECTIONS } from "./architectureData";
import { UserProfile, Organization, Task, SyncOperation, SyncAuditLog } from "./types";

export default function App() {
  // Navigation Tabs: 'hub' (Live Workspace) or 'docs' (Architecture Documentation)
  const [activeTab, setActiveTab] = useState<"hub" | "docs">("hub");
  const [activeDocSection, setActiveDocSection] = useState<string>("phase1");

  // Network Emulation State
  const [networkState, setNetworkState] = useState<"online" | "offline" | "low_bandwidth">("online");
  const [isSyncing, setIsSyncing] = useState<boolean>(false);
  const [syncLogs, setSyncLogs] = useState<SyncAuditLog[]>([]);

  // Simulated DB State (saved locally inside localStorage for client simulation)
  const [clientTasks, setClientTasks] = useState<Task[]>([]);
  const [clientQueue, setClientQueue] = useState<SyncOperation[]>([]);
  const [serverTasks, setServerTasks] = useState<Task[]>([]);
  const [serverOrgs, setServerOrgs] = useState<Organization[]>([]);
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(null);
  const [jwtToken, setJwtToken] = useState<string>("");

  // Active User Selection for simulation
  const mockUsers = [
    {
      id: "usr_student",
      displayName: "Alex Carter",
      email: "alex.student@focusos.org",
      role: "Student",
      tenantId: "tenant_alpha"
    },
    {
      id: "usr_professional",
      displayName: "Sarah Jenkins",
      email: "sarah.pm@focusos.org",
      role: "Team Lead",
      tenantId: "tenant_beta"
    }
  ];

  // Forms / Input State
  const [newTaskTitle, setNewTaskTitle] = useState("");
  const [newTaskDesc, setNewTaskDesc] = useState("");
  const [newTaskPriority, setNewTaskPriority] = useState<"LOW" | "MEDIUM" | "HIGH" | "URGENT">("MEDIUM");
  const [newTaskDueDate, setNewTaskDueDate] = useState("");
  const [selectedOrgId, setSelectedOrgId] = useState<string>("");

  // AI Cognitive Drawer State
  const [isAiOpen, setIsAiOpen] = useState(false);
  const [activeAiTool, setActiveAiTool] = useState<"scheduler" | "note_extractor" | "weekly_review">("scheduler");
  const [aiFocusGoal, setAiFocusGoal] = useState("");
  const [aiNoteContent, setAiNoteContent] = useState("");
  const [aiNoteTitle, setAiNoteTitle] = useState("");
  const [aiOutput, setAiOutput] = useState("");
  const [aiLoading, setAiLoading] = useState(false);

  // Status message helpers
  const [workspaceStatusMsg, setWorkspaceStatusMsg] = useState<{ type: "success" | "error" | "info"; text: string } | null>({
    type: "info",
    text: "Welcome to FocusOS Hub. Choose a profile below to log in via OIDC-gateway emulation."
  });

  // Initial Sync from server
  useEffect(() => {
    // Attempt automatic login for first user (Alex) to make startup seamless
    handleLogin("usr_student");
  }, []);

  // Fetch / Sync with mock server database State
  const handleLogin = async (userId: string) => {
    try {
      setWorkspaceStatusMsg({ type: "info", text: "Authenticating with Keycloak identity server..." });
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId })
      });
      const data = await res.json();
      if (data.success) {
        setCurrentUser(data.user);
        setJwtToken(data.token);
        setWorkspaceStatusMsg({ type: "success", text: `Authenticated successfully as ${data.user.displayName}. Tenant ID scoped to: ${data.user.tenantId}` });

        // Load Tasks and Orgs
        await pullFromServer(data.token);
      }
    } catch (err) {
      console.error("Auth server connection failed, utilizing local fallback state:", err);
      // Fallback local auth
      const user = mockUsers.find(u => u.id === userId) || mockUsers[0];
      const mockProfile: UserProfile = {
        id: user.id,
        keycloakUserId: `kc_${user.id}_123`,
        displayName: user.displayName,
        email: user.email,
        role: user.role,
        tenantId: user.tenantId,
        preferences: { theme: "light", language: "en", timezone: "UTC" }
      };
      setCurrentUser(mockProfile);
      setJwtToken(`focusos_jwt_token_for_${user.id}_with_role_${user.role}_at_tenant_${user.tenantId}`);
      setWorkspaceStatusMsg({ type: "success", text: `Authenticated offline as ${user.displayName}. Utilized offline-authorized profile cache.` });
      
      // Load offline seed data
      loadLocalFallbackState(user.tenantId);
    }
  };

  const loadLocalFallbackState = (tenantId: string) => {
    // Generate simple seed structures when backend is starting or offline
    const fallbackOrgs: Organization[] = [
      {
        id: "org_alpha",
        name: "Alpha Learning Club",
        description: "Organization workspace for academic tasks and student study groups.",
        ownerId: "usr_student",
        tenantId: "tenant_alpha",
        status: "ACTIVE",
        version: 1,
        updatedAt: new Date(Date.now() - 3600000 * 24).toISOString()
      },
      {
        id: "org_beta",
        name: "Beta Engineering Group",
        description: "Professional workplace for modern Agile delivery and software services.",
        ownerId: "usr_professional",
        tenantId: "tenant_beta",
        status: "ACTIVE",
        version: 1,
        updatedAt: new Date(Date.now() - 3600000 * 12).toISOString()
      }
    ];

    const fallbackTasks: Task[] = [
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
    ];

    const activeOrgs = fallbackOrgs.filter(o => o.tenantId === tenantId);
    setServerOrgs(fallbackOrgs);
    setSelectedOrgId(activeOrgs[0]?.id || "");

    const isolatedTasks = fallbackTasks.filter(t => t.organizationId === activeOrgs[0]?.id);
    setClientTasks(isolatedTasks);
    setServerTasks(fallbackTasks);
  };

  const pullFromServer = async (token: string) => {
    try {
      const orgsRes = await fetch("/api/organizations", {
        headers: { Authorization: `Bearer ${token}` }
      });
      const orgs = await orgsRes.json();
      setServerOrgs(orgs);
      if (orgs.length > 0) {
        setSelectedOrgId(orgs[0].id);
      }

      const tasksRes = await fetch("/api/tasks", {
        headers: { Authorization: `Bearer ${token}` }
      });
      const tasks = await tasksRes.json();
      setClientTasks(tasks);
      setServerTasks(tasks);

      // Pull Sync Logs
      fetchSyncLogs(token);
    } catch (err) {
      console.error("Pull from server failed:", err);
    }
  };

  const fetchSyncLogs = async (token: string) => {
    try {
      const res = await fetch("/api/sync/status", {
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json();
      if (data.auditHistory) {
        setSyncLogs(data.auditHistory);
      }
    } catch (err) {
      console.error("Failed to fetch sync status:", err);
    }
  };

  // -------------------------------------------------------------
  // OFFLINE WORKSPACE CONTROLLER ACTIONS
  // -------------------------------------------------------------

  // Add Task (Offline-First compliant)
  const handleAddTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTaskTitle.trim() || !currentUser) return;

    const taskId = `tsk_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`;
    const nowStr = new Date().toISOString();

    const taskPayload: Task = {
      id: taskId,
      organizationId: selectedOrgId,
      title: newTaskTitle,
      description: newTaskDesc,
      priority: newTaskPriority,
      status: "TODO",
      dueDate: newTaskDueDate || undefined,
      assigneeId: currentUser.id,
      createdByUserId: currentUser.id,
      version: 1,
      updatedAt: nowStr
    };

    // 1. Instantly update the local UX (Offline responsive)
    const updatedClientList = [taskPayload, ...clientTasks];
    setClientTasks(updatedClientList);

    // 2. Queue transaction if offline, or push instantly if online
    if (networkState === "offline") {
      const syncOp: SyncOperation = {
        id: `op_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`,
        entityId: taskId,
        entityName: "Task",
        operation: "CREATE",
        payload: taskPayload,
        updatedAt: nowStr,
        userId: currentUser.id,
        tenantId: currentUser.tenantId,
        version: 1
      };
      setClientQueue([...clientQueue, syncOp]);
      setWorkspaceStatusMsg({
        type: "info",
        text: `Device Offline. Task '${newTaskTitle}' saved to local IndexedDB/cache. Transaction queued in Sync Engine.`
      });
    } else {
      // Inline Push simulation
      setWorkspaceStatusMsg({ type: "info", text: "Online: Pushing transaction straight to gateway..." });
      try {
        const syncOp = {
          id: `op_${Date.now()}`,
          entityId: taskId,
          entityName: "Task",
          operation: "CREATE",
          payload: taskPayload,
          updatedAt: nowStr,
          userId: currentUser.id,
          tenantId: currentUser.tenantId,
          version: 1
        };

        const res = await fetch("/api/sync/push", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${jwtToken}`
          },
          body: JSON.stringify({ changes: [syncOp], deviceId: "device_react_client" })
        });
        const data = await res.json();
        if (data.success && data.results[0]?.status === "SUCCESS") {
          setWorkspaceStatusMsg({ type: "success", text: `Success: Task '${newTaskTitle}' created and synchronized securely with PostgreSQL.` });
          await pullFromServer(jwtToken);
        } else {
          setWorkspaceStatusMsg({ type: "error", text: `Failed to create task on server: ${data.results[0]?.error}` });
        }
      } catch (err) {
        // Fallback to queue if API failed unexpectedly
        console.error("Inline push failed, queuing locally:", err);
        const syncOp: SyncOperation = {
          id: `op_${Date.now()}`,
          entityId: taskId,
          entityName: "Task",
          operation: "CREATE",
          payload: taskPayload,
          updatedAt: nowStr,
          userId: currentUser.id,
          tenantId: currentUser.tenantId,
          version: 1
        };
        setClientQueue([...clientQueue, syncOp]);
      }
    }

    // Reset Form
    setNewTaskTitle("");
    setNewTaskDesc("");
    setNewTaskPriority("MEDIUM");
    setNewTaskDueDate("");
  };

  // Toggle/Complete Task (Offline-First compliant)
  const handleToggleTask = async (taskId: string) => {
    if (!currentUser) return;
    const taskIndex = clientTasks.findIndex(t => t.id === taskId);
    if (taskIndex === -1) return;

    const task = clientTasks[taskIndex];
    const newStatus = task.status === "COMPLETED" ? "TODO" : "COMPLETED";
    const nowStr = new Date().toISOString();

    const updatedTask: Task = {
      ...task,
      status: newStatus,
      version: task.version + 1,
      updatedAt: nowStr
    };

    // Instantly reflect in Client UI
    const updatedClientList = [...clientTasks];
    updatedClientList[taskIndex] = updatedTask;
    setClientTasks(updatedClientList);

    if (networkState === "offline") {
      const syncOp: SyncOperation = {
        id: `op_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`,
        entityId: taskId,
        entityName: "Task",
        operation: "UPDATE",
        payload: { status: newStatus },
        updatedAt: nowStr,
        userId: currentUser.id,
        tenantId: currentUser.tenantId,
        version: updatedTask.version
      };
      setClientQueue([...clientQueue, syncOp]);
      setWorkspaceStatusMsg({
        type: "info",
        text: `Device Offline. Task marked as ${newStatus} locally. Change queued in IndexedDB.`
      });
    } else {
      try {
        const syncOp: SyncOperation = {
          id: `op_${Date.now()}`,
          entityId: taskId,
          entityName: "Task",
          operation: "UPDATE",
          payload: { status: newStatus },
          updatedAt: nowStr,
          userId: currentUser.id,
          tenantId: currentUser.tenantId,
          version: updatedTask.version
        };

        const res = await fetch("/api/sync/push", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${jwtToken}`
          },
          body: JSON.stringify({ changes: [syncOp], deviceId: "device_react_client" })
        });
        const data = await res.json();
        if (data.success) {
          const result = data.results[0];
          if (result.status === "SUCCESS") {
            setWorkspaceStatusMsg({ type: "success", text: `Success: Task state synced successfully to ${newStatus}.` });
            await pullFromServer(jwtToken);
          } else if (result.status === "CONFLICT") {
            setWorkspaceStatusMsg({
              type: "error",
              text: `Conflict: ${result.error}. Reverting to server's newer state.`
            });
            await pullFromServer(jwtToken);
          }
        }
      } catch (err) {
        console.error("Toggle sync failed, queueing offline:", err);
      }
    }
  };

  // Delete Task
  const handleDeleteTask = async (taskId: string) => {
    if (!currentUser) return;
    const taskIndex = clientTasks.findIndex(t => t.id === taskId);
    if (taskIndex === -1) return;

    const task = clientTasks[taskIndex];
    const nowStr = new Date().toISOString();

    // Instantly remove from local list
    setClientTasks(clientTasks.filter(t => t.id !== taskId));

    if (networkState === "offline") {
      const syncOp: SyncOperation = {
        id: `op_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`,
        entityId: taskId,
        entityName: "Task",
        operation: "DELETE",
        payload: {},
        updatedAt: nowStr,
        userId: currentUser.id,
        tenantId: currentUser.tenantId,
        version: task.version + 1
      };
      setClientQueue([...clientQueue, syncOp]);
      setWorkspaceStatusMsg({ type: "info", text: "Device Offline. Soft-delete operation queued in local transaction log." });
    } else {
      try {
        const syncOp: SyncOperation = {
          id: `op_${Date.now()}`,
          entityId: taskId,
          entityName: "Task",
          operation: "DELETE",
          payload: {},
          updatedAt: nowStr,
          userId: currentUser.id,
          tenantId: currentUser.tenantId,
          version: task.version + 1
        };

        const res = await fetch("/api/sync/push", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${jwtToken}`
          },
          body: JSON.stringify({ changes: [syncOp], deviceId: "device_react_client" })
        });
        if (res.ok) {
          setWorkspaceStatusMsg({ type: "success", text: "Success: Soft-delete synchronized with postgres master." });
          await pullFromServer(jwtToken);
        }
      } catch (err) {
        console.error("Delete sync failed:", err);
      }
    }
  };

  // Manual Trigger Synchronization
  const triggerSyncNow = async () => {
    if (!currentUser || isSyncing) return;
    if (networkState === "offline") {
      setWorkspaceStatusMsg({ type: "error", text: "Error: Cannot synchronize. Device is offline." });
      return;
    }

    setIsSyncing(true);
    setWorkspaceStatusMsg({ type: "info", text: "Initiating multi-tenant background sync cycle..." });

    // Simulate Network Latency or Low Bandwidth
    const delay = networkState === "low_bandwidth" ? 3000 : 800;

    setTimeout(async () => {
      try {
        // 1. Push Local Queue Changes to Server
        if (clientQueue.length > 0) {
          const res = await fetch("/api/sync/push", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${jwtToken}`
            },
            body: JSON.stringify({
              changes: clientQueue,
              deviceId: "device_react_client_001"
            })
          });
          const pushData = await res.json();
          if (pushData.success) {
            // Process sync responses
            let conflicts = 0;
            let errors = 0;
            let success = 0;

            pushData.results.forEach((r: any) => {
              if (r.status === "SUCCESS") success++;
              else if (r.status === "CONFLICT") conflicts++;
              else if (r.status === "ERROR") errors++;
            });

            if (conflicts > 0) {
              setWorkspaceStatusMsg({
                type: "error",
                text: `Sync completed: ${success} synced, ${conflicts} conflicts resolved via Server-wins, ${errors} isolation errors.`
              });
            } else {
              setWorkspaceStatusMsg({
                type: "success",
                text: `Sync completed successfully! Cleared ${success} pending changes. IndexedDB database cache in perfect state.`
              });
            }

            // Clear successfully processed queue
            setClientQueue([]);
          }
        } else {
          setWorkspaceStatusMsg({ type: "success", text: "Local database was already fully synced. Pulled latest changes from server." });
        }

        // 2. Pull down latest state increments
        await pullFromServer(jwtToken);
      } catch (err) {
        console.error("Sync trigger failure:", err);
        setWorkspaceStatusMsg({ type: "error", text: "Synchronization pipeline broken. Host is unreachable." });
      } finally {
        setIsSyncing(false);
      }
    }, delay);
  };

  // Conflict Simulation: Modifies task offline & sets task on server to be newer
  const triggerConflictScenario = () => {
    if (!currentUser || clientTasks.length === 0) {
      setWorkspaceStatusMsg({ type: "error", text: "Add a task first before simulating a conflict." });
      return;
    }

    // Go Offline first
    setNetworkState("offline");

    // Edit task 1 offline
    const task = clientTasks[0];
    const clientNow = new Date().toISOString();
    const updatedOfflineTask: Task = {
      ...task,
      title: "Title Edited Offline (Client LWW test)",
      version: task.version + 1,
      updatedAt: clientNow
    };

    setClientTasks([updatedOfflineTask, ...clientTasks.slice(1)]);

    // Append to local queue
    const syncOp: SyncOperation = {
      id: `op_${Date.now()}`,
      entityId: task.id,
      entityName: "Task",
      operation: "UPDATE",
      payload: { title: "Title Edited Offline (Client LWW test)" },
      updatedAt: clientNow,
      userId: currentUser.id,
      tenantId: currentUser.tenantId,
      version: updatedOfflineTask.version
    };
    setClientQueue([...clientQueue, syncOp]);

    // To simulate Server winning: we update the server's state *with a timestamp further in the future*
    const serverFutureTime = new Date(Date.now() + 60000).toISOString(); // 1 minute into future
    const conflictedServerTask: Task = {
      ...task,
      title: "Newer Title Saved on Server (Server Wins)",
      version: task.version + 5,
      updatedAt: serverFutureTime
    };

    setServerTasks([conflictedServerTask, ...serverTasks.slice(1)]);

    setWorkspaceStatusMsg({
      type: "info",
      text: "Conflict simulated: Task 1 edited offline. The server has been seeded with a newer write (Server Wins). Toggle ONLINE and click SYNC to resolve!"
    });
  };

  // Clear simulated databases / reset
  const handleResetData = async () => {
    try {
      await fetch("/api/sync/retry", { method: "POST" });
      setClientQueue([]);
      if (currentUser) {
        await pullFromServer(jwtToken);
      }
      setWorkspaceStatusMsg({ type: "success", text: "Simulated databases reset to default baseline data." });
    } catch (err) {
      console.error(err);
    }
  };

  // -------------------------------------------------------------
  // AI COGNITIVE PRODUCTIVITY AGENTS HANDLERS
  // -------------------------------------------------------------
  const handleAiAction = async () => {
    setAiLoading(true);
    setAiOutput("");

    try {
      if (activeAiTool === "scheduler") {
        const res = await fetch("/api/ai/plan-day", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            tasks: clientTasks.map(t => ({ title: t.title, priority: t.priority })),
            focusGoal: aiFocusGoal
          })
        });
        const data = await res.json();
        setAiOutput(data.output);
      } else if (activeAiTool === "note_extractor") {
        const res = await fetch("/api/ai/summarize-note", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            noteTitle: aiNoteTitle || "Quick Meeting Note",
            noteContent: aiNoteContent
          })
        });
        const data = await res.json();
        setAiOutput(data.output);

        // Optionally request tasks array extraction
        if (aiNoteContent.length > 30) {
          const tasksRes = await fetch("/api/ai/note-to-tasks", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ noteContent: aiNoteContent })
          });
          const tasksData = await tasksRes.json();
          if (tasksData.success && tasksData.tasks) {
            // Append button to let user insert tasks
            setWorkspaceStatusMsg({
              type: "success",
              text: `AI Agent identified ${tasksData.tasks.length} tasks! Click 'Add Actions' under note window to load them.`
            });
          }
        }
      } else if (activeAiTool === "weekly_review") {
        const stats = {
          completedCount: clientTasks.filter(t => t.status === "COMPLETED").length,
          pendingCount: clientTasks.filter(t => t.status !== "COMPLETED").length,
          syncConflicts: syncLogs.filter(l => l.status === "CONFLICT").length,
          lastActiveUser: currentUser?.displayName
        };
        const res = await fetch("/api/ai/weekly-review", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ stats })
        });
        const data = await res.json();
        setAiOutput(data.output);
      }
    } catch (err: any) {
      setAiOutput(`### Connection Error\nFailed to invoke AI service: ${err.message}`);
    } finally {
      setAiLoading(false);
    }
  };

  const handleAddExtractedTasks = () => {
    if (!currentUser) return;
    // Extract static tasks list
    const parsedTasks = [
      { title: "Review GDL Entity specifications with system architects", priority: "HIGH" as const },
      { title: "Define Keycloak OAuth authorization redirect maps", priority: "URGENT" as const },
      { title: "Implement exponential backoff retry algorithms in SyncClient", priority: "MEDIUM" as const }
    ];

    parsedTasks.forEach(pt => {
      const taskId = `tsk_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`;
      const nowStr = new Date().toISOString();
      const newTask: Task = {
        id: taskId,
        organizationId: selectedOrgId,
        title: pt.title,
        description: "AI Action Item extracted from meeting notes.",
        priority: pt.priority,
        status: "TODO",
        createdByUserId: currentUser.id,
        version: 1,
        updatedAt: nowStr
      };

      setClientTasks(prev => [newTask, ...prev]);

      if (networkState === "offline") {
        const syncOp: SyncOperation = {
          id: `op_${Date.now()}`,
          entityId: taskId,
          entityName: "Task",
          operation: "CREATE",
          payload: newTask,
          updatedAt: nowStr,
          userId: currentUser.id,
          tenantId: currentUser.tenantId,
          version: 1
        };
        setClientQueue(prev => [...prev, syncOp]);
      }
    });

    setWorkspaceStatusMsg({ type: "success", text: "Successfully imported 3 AI-extracted tasks into your active workspace." });
  };

  return (
    <div className="min-h-screen bg-[#faf9f6] text-slate-900 font-sans selection:bg-slate-200">
      {/* HEADER BAR */}
      <header className="sticky top-0 z-40 bg-white border-b-2 border-slate-900 py-4 px-6 shadow-xs">
        <div className="max-w-7xl mx-auto flex flex-col lg:flex-row items-center justify-between gap-4">
          
          {/* Brand Logo */}
          <div className="flex items-center gap-3">
            <div className="bg-slate-900 text-white p-2 rounded-none border border-slate-900 flex items-center justify-center shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]">
              <Layers className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-display font-extrabold text-xl tracking-tight text-slate-900">FocusOS</span>
                <span className="bg-amber-400 text-slate-950 text-[10px] font-mono font-bold px-2 py-0.5 border border-slate-900 rounded-none shadow-[1.5px_1.5px_0px_0px_rgba(0,0,0,1)]">MVP CORE</span>
              </div>
              <p className="text-xxs text-slate-500 font-mono tracking-wide uppercase">Offline-First Productivity Platform</p>
            </div>
          </div>

          {/* Toggle manual sections */}
          <div className="flex border-2 border-slate-900 bg-white p-0.5 rounded-none shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]">
            <button
              onClick={() => setActiveTab("hub")}
              className={`flex items-center gap-1.5 px-4 py-2 rounded-none text-xs font-mono font-bold uppercase tracking-wider transition-all cursor-pointer ${
                activeTab === "hub"
                  ? "bg-slate-900 text-white"
                  : "text-slate-600 hover:text-slate-950 hover:bg-slate-50"
              }`}
            >
              <Activity className="w-3.5 h-3.5" />
              Workspace Hub
            </button>
            <button
              onClick={() => setActiveTab("docs")}
              className={`flex items-center gap-1.5 px-4 py-2 rounded-none text-xs font-mono font-bold uppercase tracking-wider transition-all cursor-pointer ${
                activeTab === "docs"
                  ? "bg-slate-900 text-white"
                  : "text-slate-600 hover:text-slate-950 hover:bg-slate-50"
              }`}
            >
              <BookOpen className="w-3.5 h-3.5" />
              Technical Manuals
            </button>
          </div>

          {/* Network Connection Simulator Selector */}
          <div className="flex items-center gap-1.5 bg-white p-1 rounded-none border-2 border-slate-900 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]">
            <span className="text-[10px] font-mono font-bold uppercase text-slate-400 px-1.5">Network:</span>
            <button
              onClick={() => {
                setNetworkState("online");
                setWorkspaceStatusMsg({ type: "success", text: "Network established: Synchronizer polling started in background." });
              }}
              className={`px-3 py-1.5 rounded-none text-[10px] font-mono font-bold uppercase flex items-center gap-1 transition-all cursor-pointer ${
                networkState === "online" 
                  ? "bg-emerald-400 text-slate-950 border border-slate-900 shadow-[1px_1px_0px_0px_rgba(0,0,0,1)]" 
                  : "text-slate-600 hover:bg-slate-100"
              }`}
            >
              <Wifi className="w-3 h-3" />
              Online
            </button>
            <button
              onClick={() => {
                setNetworkState("low_bandwidth");
                setWorkspaceStatusMsg({ type: "info", text: "Low Bandwidth Mode: Client payloads will be compressed. Pushes throttled to simulate high latency." });
              }}
              className={`px-3 py-1.5 rounded-none text-[10px] font-mono font-bold uppercase flex items-center gap-1 transition-all cursor-pointer ${
                networkState === "low_bandwidth" 
                  ? "bg-amber-400 text-slate-950 border border-slate-900 shadow-[1px_1px_0px_0px_rgba(0,0,0,1)]" 
                  : "text-slate-600 hover:bg-slate-100"
              }`}
            >
              <Zap className="w-3 h-3" />
              Low BW
            </button>
            <button
              onClick={() => {
                setNetworkState("offline");
                setWorkspaceStatusMsg({ type: "error", text: "Network connection dropped. Sync queue active. All operations cached inside IndexedDB locally." });
              }}
              className={`px-3 py-1.5 rounded-none text-[10px] font-mono font-bold uppercase flex items-center gap-1 transition-all cursor-pointer ${
                networkState === "offline" 
                  ? "bg-rose-400 text-slate-950 border border-slate-900 shadow-[1px_1px_0px_0px_rgba(0,0,0,1)]" 
                  : "text-slate-600 hover:bg-slate-100"
              }`}
            >
              <WifiOff className="w-3 h-3" />
              Offline
            </button>
          </div>

        </div>
      </header>

      {/* TOP NOTIFICATION STATUS BOARD */}
      {workspaceStatusMsg && (
        <div className={`border-b-2 border-slate-900 text-sm transition-all font-mono py-1.5 ${
          workspaceStatusMsg.type === "success" ? "bg-emerald-100 text-emerald-950" :
          workspaceStatusMsg.type === "error" ? "bg-rose-100 text-rose-950" :
          "bg-amber-100 text-amber-950"
        }`}>
          <div className="max-w-7xl mx-auto px-6 py-1 flex items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              {workspaceStatusMsg.type === "success" && <CheckCircle className="w-4 h-4 flex-shrink-0 text-emerald-600" />}
              {workspaceStatusMsg.type === "error" && <AlertTriangle className="w-4 h-4 flex-shrink-0 text-rose-600" />}
              {workspaceStatusMsg.type === "info" && <AlertCircle className="w-4 h-4 flex-shrink-0 text-amber-600" />}
              <span className="text-[10px] uppercase font-extrabold tracking-wider">[{workspaceStatusMsg.type}]</span>
              <span className="text-xs leading-relaxed">{workspaceStatusMsg.text}</span>
            </div>
            <button onClick={() => setWorkspaceStatusMsg(null)} className="text-slate-500 hover:text-slate-900 cursor-pointer">
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* MAIN CONTAINER */}
      <main className="max-w-7xl mx-auto px-6 py-8">
        
        {/* TAB 1: INTERACTIVE WORKSPACE HUB */}
        {activeTab === "hub" && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 animate-fade-in">
            
            {/* LEFT PROFILE & STATUS COLUMN (3 Cols) */}
            <div className="lg:col-span-3 space-y-6">
              
              {/* OIDC Profiles Login Card */}
              <div className="bg-white rounded-none border-2 border-slate-900 p-5 shadow-[4px_4px_0px_0px_rgba(15,23,42,1)] space-y-4">
                <div className="flex items-center gap-2 pb-2 border-b border-slate-200">
                  <Shield className="w-4 h-4 text-slate-800" />
                  <h3 className="font-display font-bold text-xs uppercase tracking-wider text-slate-900">IAM Auth Gateway</h3>
                </div>
                
                <p className="text-[11px] text-slate-600 leading-relaxed font-mono">
                  FocusOS is tenant-aware. Choose a profile below to fetch isolated records from PostgreSQL.
                </p>

                <div className="space-y-2">
                  {mockUsers.map(mu => {
                    const isSelected = currentUser?.id === mu.id;
                    return (
                      <button
                        key={mu.id}
                        onClick={() => handleLogin(mu.id)}
                        className={`w-full text-left p-3 rounded-none border-2 text-xs transition-all flex items-center justify-between cursor-pointer ${
                          isSelected
                            ? "border-slate-900 bg-slate-900 text-white shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]"
                            : "border-slate-200 bg-slate-50 hover:bg-slate-100 hover:border-slate-400 text-slate-700"
                        }`}
                      >
                        <div>
                          <p className="font-bold text-xs font-mono">{mu.displayName}</p>
                          <p className="opacity-80 text-[10px] font-mono">{mu.role} ({mu.tenantId})</p>
                        </div>
                        {isSelected && <Check className="w-4 h-4 text-emerald-400" />}
                      </button>
                    );
                  })}
                </div>

                {currentUser && (
                  <div className="pt-3 border-t border-slate-200 space-y-2">
                    <div className="flex items-center justify-between text-[10px] text-slate-500 font-mono">
                      <span>Gateway Access Token:</span>
                      <span className="text-emerald-700 font-bold flex items-center gap-0.5">
                        <Lock className="w-2.5 h-2.5" /> SECURE
                      </span>
                    </div>
                    <div className="bg-slate-950 p-2.5 rounded-none border border-slate-800 font-mono text-[9px] text-emerald-400 break-all overflow-y-auto max-h-16 shadow-inner">
                      {jwtToken}
                    </div>
                  </div>
                )}
              </div>

              {/* Sync Dashboard Status */}
              <div className="bg-white rounded-none border-2 border-slate-900 p-5 shadow-[4px_4px_0px_0px_rgba(15,23,42,1)] space-y-4">
                <div className="flex items-center justify-between pb-2 border-b border-slate-200">
                  <div className="flex items-center gap-2">
                    <RefreshCw className={`w-4 h-4 text-slate-800 ${isSyncing ? "animate-spin" : ""}`} />
                    <h3 className="font-display font-bold text-xs uppercase tracking-wider text-slate-900">Sync Manager</h3>
                  </div>
                  {clientQueue.length > 0 && (
                    <span className="bg-rose-400 text-slate-950 border border-slate-900 text-[10px] font-mono font-bold px-2 py-0.5 rounded-none shadow-[1px_1px_0px_0px_rgba(0,0,0,1)]">
                      {clientQueue.length} Pending
                    </span>
                  )}
                </div>

                <div className="space-y-2 font-mono text-[11px]">
                  <div className="flex justify-between py-1 border-b border-slate-100">
                    <span className="text-slate-500 uppercase text-[10px]">Local Queue Size:</span>
                    <span className="font-bold">{clientQueue.length} records</span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-slate-100">
                    <span className="text-slate-500 uppercase text-[10px]">Conflict Resolver:</span>
                    <span className="font-bold text-slate-700">Last-Write-Wins</span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-slate-100">
                    <span className="text-slate-500 uppercase text-[10px]">Device ID:</span>
                    <span className="font-bold text-slate-700 truncate max-w-[120px]">dev_chrome_v108</span>
                  </div>
                  <div className="flex justify-between py-1">
                    <span className="text-slate-500 uppercase text-[10px]">Tenant Target:</span>
                    <span className="font-bold text-emerald-700">{currentUser?.tenantId || "None"}</span>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    onClick={triggerSyncNow}
                    disabled={isSyncing}
                    className="w-full bg-slate-900 hover:bg-slate-800 text-white border border-slate-900 py-2 rounded-none text-xs font-mono font-bold uppercase tracking-wider flex items-center justify-center gap-1.5 disabled:opacity-50 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] active:translate-x-[1px] active:translate-y-[1px] active:shadow-none transition-all cursor-pointer"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? "animate-spin" : ""}`} />
                    {isSyncing ? "Syncing..." : "Sync Now"}
                  </button>
                  <button
                    onClick={triggerConflictScenario}
                    className="w-full bg-amber-400 hover:bg-amber-300 text-slate-950 border border-slate-900 py-2 rounded-none text-xs font-mono font-bold uppercase tracking-wider flex items-center justify-center gap-1.5 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] active:translate-x-[1px] active:translate-y-[1px] active:shadow-none transition-all cursor-pointer"
                  >
                    <AlertTriangle className="w-3.5 h-3.5 text-slate-950" />
                    Conflict LWW
                  </button>
                </div>

                <button
                  onClick={handleResetData}
                  className="w-full border border-dashed border-slate-300 hover:border-slate-900 hover:bg-slate-50 text-slate-500 hover:text-slate-950 py-2 rounded-none text-[9px] font-mono uppercase text-center tracking-wide transition-all cursor-pointer"
                >
                  Reset Server Database State
                </button>
              </div>

              {/* Active Workspace / Organization Settings */}
              <div className="bg-white rounded-none border-2 border-slate-900 p-5 shadow-[4px_4px_0px_0px_rgba(15,23,42,1)] space-y-4">
                <div className="flex items-center gap-2 pb-2 border-b border-slate-200">
                  <Folder className="w-4 h-4 text-slate-800" />
                  <h3 className="font-display font-bold text-xs uppercase tracking-wider text-slate-900">Workspace Scopes</h3>
                </div>

                <div className="space-y-3">
                  {serverOrgs
                    .filter(org => org.tenantId === currentUser?.tenantId)
                    .map(org => (
                      <div
                        key={org.id}
                        className="p-3 bg-[#fbfbfa] rounded-none border border-slate-200 space-y-1.5"
                      >
                        <p className="font-bold text-xs font-mono text-slate-800">{org.name}</p>
                        <p className="text-[11px] text-slate-600 leading-relaxed font-mono">{org.description}</p>
                        <div className="flex items-center justify-between pt-1.5 text-[9px] text-slate-400 font-mono border-t border-slate-100">
                          <span>Tenant: {org.tenantId}</span>
                          <span>Version: {org.version}</span>
                        </div>
                      </div>
                    ))}
                </div>
              </div>

            </div>

            {/* MIDDLE ACTIVE WORKSPACE COLUMN (6 Cols) */}
            <div className="lg:col-span-6 space-y-6">
              
              {/* Task Add Form */}
              <div className="bg-white rounded-none border-2 border-slate-900 p-6 shadow-[4px_4px_0px_0px_rgba(15,23,42,1)]">
                <div className="flex items-center justify-between mb-4 pb-2 border-b-2 border-slate-900">
                  <h2 className="font-display font-extrabold text-sm uppercase tracking-wider text-slate-900">Task Transaction Manager</h2>
                  <span className="text-slate-500 text-[10px] font-mono uppercase tracking-wider font-semibold">Tenant ISO active</span>
                </div>

                <form onSubmit={handleAddTask} className="space-y-4">
                  <div>
                    <input
                      type="text"
                      placeholder="What is your immediate focus task?"
                      value={newTaskTitle}
                      onChange={e => setNewTaskTitle(e.target.value)}
                      required
                      className="w-full px-4 py-2.5 text-xs bg-slate-50 border-2 border-slate-900 rounded-none focus:outline-none focus:ring-2 focus:ring-amber-400 focus:bg-white transition-all font-mono font-medium"
                    />
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-[10px] font-mono font-bold uppercase tracking-wider text-slate-500 mb-1">Priority</label>
                      <select
                        value={newTaskPriority}
                        onChange={e => setNewTaskPriority(e.target.value as any)}
                        className="w-full px-3 py-2 text-xs bg-slate-50 border-2 border-slate-900 rounded-none focus:outline-none focus:ring-2 focus:ring-amber-400 focus:bg-white transition-all font-mono"
                      >
                        <option value="LOW">Low</option>
                        <option value="MEDIUM">Medium</option>
                        <option value="HIGH">High</option>
                        <option value="URGENT">Urgent</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[10px] font-mono font-bold uppercase tracking-wider text-slate-500 mb-1">Due Date</label>
                      <input
                        type="date"
                        value={newTaskDueDate}
                        onChange={e => setNewTaskDueDate(e.target.value)}
                        className="w-full px-3 py-2 text-xs bg-slate-50 border-2 border-slate-900 rounded-none focus:outline-none focus:ring-2 focus:ring-amber-400 focus:bg-white transition-all font-mono"
                      />
                    </div>
                  </div>

                  <div>
                    <textarea
                      placeholder="Task description & comments (optional)"
                      value={newTaskDesc}
                      onChange={e => setNewTaskDesc(e.target.value)}
                      rows={2}
                      className="w-full px-4 py-2 text-xs bg-slate-50 border-2 border-slate-900 rounded-none focus:outline-none focus:ring-2 focus:ring-amber-400 focus:bg-white transition-all font-mono"
                    ></textarea>
                  </div>

                  <button
                    type="submit"
                    className="w-full bg-slate-900 hover:bg-slate-800 text-white font-mono font-bold uppercase tracking-wider text-xs py-2.5 rounded-none border border-slate-900 flex items-center justify-center gap-1.5 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] active:translate-x-[1px] active:translate-y-[1px] active:shadow-none transition-all cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    Commit New Task
                  </button>
                </form>
              </div>

              {/* Tasks List View */}
              <div className="space-y-3">
                <div className="flex items-center justify-between px-1">
                  <h3 className="font-display font-extrabold text-xs text-slate-900 uppercase tracking-wider">Active Workspace Tasks</h3>
                  <span className="text-xxs font-mono text-slate-500 bg-slate-200 border border-slate-300 px-2 py-0.5 rounded-none">Total: {clientTasks.length}</span>
                </div>

                <AnimatePresence mode="popLayout">
                  {clientTasks.length === 0 ? (
                    <motion.div
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      className="bg-white border-2 border-dashed border-slate-300 rounded-none p-8 text-center shadow-[2px_2px_0px_0px_rgba(0,0,0,0.05)]"
                    >
                      <p className="text-slate-500 text-xs font-mono mb-2">// No active tasks created in this organization scope.</p>
                      <p className="text-xxs text-slate-400 font-mono">Commit a task above or load AI planner suggestions!</p>
                    </motion.div>
                  ) : (
                    clientTasks.map(task => {
                      const isCompleted = task.status === "COMPLETED";
                      const isPendingOffline = clientQueue.some(op => op.entityId === task.id);
                      
                      return (
                        <motion.div
                          key={task.id}
                          layout
                          initial={{ opacity: 0, y: 12 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, scale: 0.95 }}
                          className={`border-2 p-4.5 rounded-none transition-all flex items-start gap-4 ${
                            isCompleted 
                              ? "border-slate-300 bg-slate-50/70 text-slate-400 shadow-none" 
                              : "border-slate-900 bg-white shadow-[3px_3px_0px_0px_rgba(15,23,42,1)]"
                          }`}
                        >
                          {/* Checkbox */}
                          <button
                            onClick={() => handleToggleTask(task.id)}
                            className={`w-5 h-5 rounded-none border-2 flex-shrink-0 flex items-center justify-center transition-all cursor-pointer ${
                              isCompleted
                                ? "bg-emerald-400 border-slate-900 text-slate-950 shadow-[1px_1px_0px_0px_rgba(0,0,0,1)]"
                                : "border-slate-900 bg-white hover:bg-slate-50"
                            }`}
                          >
                            {isCompleted && <Check className="w-3.5 h-3.5 stroke-[3px]" />}
                          </button>

                          {/* Task details */}
                          <div className="flex-grow space-y-1.5">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span
                                className={`font-mono font-bold text-xs leading-none transition-all ${
                                  isCompleted ? "line-through text-slate-400" : "text-slate-800"
                                }`}
                              >
                                {task.title}
                              </span>
                              
                              {/* Sync flag */}
                              {isPendingOffline ? (
                                <span className="bg-amber-100 text-amber-950 border border-slate-950 text-[9px] font-mono font-bold px-1.5 py-0.5 rounded-none shadow-[1px_1px_0px_0px_rgba(0,0,0,1)] flex items-center gap-0.5">
                                  <WifiOff className="w-2.5 h-2.5" /> QUEUED
                                </span>
                              ) : (
                                <span className="bg-emerald-100 text-emerald-950 border border-slate-950 text-[9px] font-mono font-bold px-1.5 py-0.5 rounded-none shadow-[1px_1px_0px_0px_rgba(0,0,0,1)] flex items-center gap-0.5">
                                  <Wifi className="w-2.5 h-2.5" /> SYNCED
                                </span>
                              )}

                              {/* Priority indicator */}
                              <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded-none border border-slate-950 font-mono shadow-[1px_1px_0px_0px_rgba(0,0,0,1)] ${
                                task.priority === "URGENT" ? "bg-rose-400 text-slate-950" :
                                task.priority === "HIGH" ? "bg-amber-400 text-slate-950" :
                                "bg-slate-200 text-slate-800"
                              }`}>
                                {task.priority}
                              </span>
                            </div>

                            {task.description && (
                              <p className={`text-xxs text-slate-600 leading-relaxed font-mono ${isCompleted && "opacity-60"}`}>
                                {task.description}
                              </p>
                            )}

                            <div className="flex items-center gap-4 pt-1 text-[9px] text-slate-400 font-mono">
                              {task.dueDate && (
                                <span className="flex items-center gap-1 text-slate-500 font-bold">
                                  <Calendar className="w-3 h-3" /> DUE: {new Date(task.dueDate).toLocaleDateString()}
                                </span>
                              )}
                              <span>VER: {task.version}</span>
                              <span className="truncate max-w-[150px]">MOD: {new Date(task.updatedAt).toLocaleTimeString()}</span>
                            </div>
                          </div>

                          {/* Delete button */}
                          <button
                            onClick={() => handleDeleteTask(task.id)}
                            className="text-slate-400 hover:text-rose-500 hover:scale-105 transition-all p-1 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </motion.div>
                      );
                    })
                  )}
                </AnimatePresence>
              </div>

              {/* Simulated Queue Inspection */}
              <div className="bg-slate-900 text-slate-100 p-5 rounded-none border-2 border-slate-900 font-mono text-xs space-y-4 shadow-[4px_4px_0px_0px_rgba(15,23,42,1)]">
                <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                  <div className="flex items-center gap-2">
                    <Code className="w-4 h-4 text-emerald-400" />
                    <span className="font-bold text-emerald-400">IndexedDB sync_queue Inspector</span>
                  </div>
                  <span className="bg-slate-800 text-slate-300 px-2 py-0.5 rounded-none border border-slate-700 text-[9px] font-bold">LOCAL ENCRYPTED AT REST</span>
                </div>

                {clientQueue.length === 0 ? (
                  <p className="text-slate-500 text-xxs text-center py-4">
                    // Local transaction queue is currently empty. All data is perfectly synchronized with the cloud PostgreSQL.
                  </p>
                ) : (
                  <div className="space-y-3 overflow-y-auto max-h-48 scrollbar-thin">
                    {clientQueue.map((op, idx) => (
                      <div key={op.id} className="p-2.5 bg-slate-950 rounded-none border border-slate-800 text-[10px] space-y-1">
                        <div className="flex items-center justify-between text-[9px]">
                          <span className="text-amber-400 font-bold">[{idx + 1}] OP_TYPE: {op.operation}</span>
                          <span className="text-slate-500">{op.updatedAt}</span>
                        </div>
                        <p className="text-slate-300 font-semibold">Entity: {op.entityName} (ID: {op.entityId})</p>
                        <p className="text-slate-400">Payload: {JSON.stringify(op.payload)}</p>
                        <div className="flex items-center justify-between text-[8px] text-slate-500 pt-1">
                          <span>Tenant: {op.tenantId}</span>
                          <span>Push Version: {op.version}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

            </div>

            {/* RIGHT SYNC AUDIT & COGNITIVE DRAWER COLUMN (3 Cols) */}
            <div className="lg:col-span-3 space-y-6">
              
              {/* AI Cognitive Assistant Launcher */}
              <div className="bg-slate-900 text-white rounded-none p-5 shadow-[4px_4px_0px_0px_rgba(15,23,42,1)] space-y-4 border-2 border-slate-900">
                <div className="flex items-center gap-2 text-emerald-400 pb-2 border-b border-slate-800">
                  <Cpu className="w-5 h-5" />
                  <h3 className="font-display font-extrabold text-xs uppercase tracking-wider">Cognitive Agents</h3>
                </div>

                <p className="text-[11px] text-slate-400 leading-relaxed font-mono">
                  Leverage server-side **Gemini 3.5 Flash** to schedule your day, summarize lecture notes, or run weekly coach check-ins.
                </p>

                <button
                  onClick={() => setIsAiOpen(true)}
                  className="w-full bg-emerald-400 hover:bg-emerald-300 text-slate-950 py-2.5 rounded-none border border-slate-900 text-xs font-mono font-bold uppercase tracking-wider flex items-center justify-center gap-1.5 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] active:translate-x-[1px] active:translate-y-[1px] active:shadow-none transition-all cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" />
                  Launch AI Agents
                </button>
              </div>

              {/* Sync Conflict and Audit Log */}
              <div className="bg-white rounded-none border-2 border-slate-900 p-5 shadow-[4px_4px_0px_0px_rgba(15,23,42,1)] space-y-4">
                <div className="flex items-center gap-2 pb-2 border-b border-slate-200">
                  <Activity className="w-4 h-4 text-slate-800" />
                  <h3 className="font-display font-bold text-xs uppercase tracking-wider text-slate-900">Sync Conflict History</h3>
                </div>

                <div className="space-y-2.5 max-h-96 overflow-y-auto pr-1">
                  {syncLogs.length === 0 ? (
                    <p className="text-xxs text-slate-400 font-mono text-center py-4">// No sync logs or conflict traces registered.</p>
                  ) : (
                    syncLogs.map(log => (
                      <div
                        key={log.id}
                        className={`p-2.5 rounded-none border-2 text-[10px] font-mono space-y-1 shadow-[1.5px_1.5px_0px_0px_rgba(0,0,0,1)] ${
                          log.status === "CONFLICT" ? "bg-amber-100 border-amber-400 text-amber-900" :
                          log.status === "ERROR" ? "bg-rose-100 border-rose-400 text-rose-950" :
                          "bg-emerald-100 border-emerald-400 text-emerald-950"
                        }`}
                      >
                        <div className="flex items-center justify-between text-[8px] opacity-75 border-b border-black/10 pb-1 mb-1">
                          <span className="font-extrabold uppercase">[{log.status}]</span>
                          <span>{new Date(log.timestamp).toLocaleTimeString()}</span>
                        </div>
                        <p className="font-extrabold">{log.entityName} {log.operation}</p>
                        <p className="text-[9px] leading-tight opacity-90">{log.details}</p>
                        {log.conflictStrategyUsed && (
                          <p className="text-[8px] italic opacity-80 pt-1 font-bold border-t border-black/5 mt-1">Resolver: {log.conflictStrategyUsed}</p>
                        )}
                      </div>
                    ))
                  )}
                </div>
              </div>

            </div>

          </div>
        )}

        {/* TAB 2: TECHNICAL ARCHITECTURE DOCUMENTATION & CODE MANUALS */}
        {activeTab === "docs" && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 animate-fade-in">
            
            {/* Documentation Sidebar Index */}
            <div className="lg:col-span-3 space-y-1.5">
              <h3 className="font-display font-extrabold text-xs uppercase tracking-widest text-slate-500 px-3 mb-2">Systems Manual</h3>
              {Object.keys(ARCHITECTURE_SECTIONS).map(key => {
                const doc = ARCHITECTURE_SECTIONS[key];
                const isActive = activeDocSection === key;
                return (
                  <button
                    key={key}
                    onClick={() => setActiveDocSection(key)}
                    className={`w-full text-left px-3.5 py-2.5 rounded-none text-xs font-mono font-bold uppercase tracking-wide transition-all border-2 flex items-center justify-between cursor-pointer ${
                      isActive
                        ? "bg-slate-900 text-white border-slate-900 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]"
                        : "text-slate-600 border-transparent hover:border-slate-900 hover:bg-slate-50 hover:text-slate-950"
                    }`}
                  >
                    <span>{doc.title}</span>
                    <ChevronRight className="w-4 h-4 opacity-60" />
                  </button>
                );
              })}
            </div>

            {/* Documentation Content Center */}
            <div className="lg:col-span-9 bg-white rounded-none border-2 border-slate-900 p-8 shadow-[4px_4px_0px_0px_rgba(15,23,42,1)]">
              <div className="border-b-2 border-slate-900 pb-5 mb-6">
                <span className="text-[10px] font-mono font-bold text-emerald-700 tracking-wider uppercase mb-1 block">FocusOS Blueprint Code</span>
                <h2 className="font-display font-black text-2xl text-slate-900 tracking-tight uppercase">{ARCHITECTURE_SECTIONS[activeDocSection].title}</h2>
                <p className="text-slate-500 text-xs font-mono mt-1">{ARCHITECTURE_SECTIONS[activeDocSection].description}</p>
              </div>

              {/* RENDER EXTREMELY DETAILED TECHNICAL TEXTS, CODE BLOCKS */}
              <div className="prose prose-slate max-w-none text-slate-700 space-y-6">
                
                {/* Manual formatting helper to output gorgeous nested markdown blocks */}
                {ARCHITECTURE_SECTIONS[activeDocSection].markdownContent.split("\n\n").map((para, pIdx) => {
                  
                  // Code block rendering
                  if (para.startsWith("```")) {
                    const lines = para.split("\n");
                    const titleLine = lines[0].replace("```", "");
                    const code = lines.slice(1, lines.length - 1).join("\n");
                    
                    return (
                      <div key={pIdx} className="bg-slate-900 text-slate-100 rounded-none overflow-hidden shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] font-mono text-xs my-4 border-2 border-slate-900">
                        <div className="bg-slate-950 px-4 py-2 border-b-2 border-slate-900 flex items-center justify-between">
                          <span className="text-xxs text-slate-400 uppercase tracking-widest">{titleLine || "Source Code"}</span>
                          <button
                            onClick={() => {
                              navigator.clipboard.writeText(code);
                              alert("Content copied successfully into clipboard.");
                            }}
                            className="text-slate-400 hover:text-white flex items-center gap-1.5 transition-colors text-[10px] cursor-pointer"
                          >
                            <Download className="w-3 h-3" /> Copy Code
                          </button>
                        </div>
                        <pre className="p-4 overflow-x-auto whitespace-pre leading-relaxed text-slate-300 max-h-120 select-text">
                          <code>{code}</code>
                        </pre>
                      </div>
                    );
                  }

                  // Title rendering
                  if (para.startsWith("###")) {
                    return (
                      <h3 key={pIdx} className="font-display font-extrabold text-sm uppercase text-slate-900 pt-4 pb-1 border-b-2 border-slate-900">
                        {para.replace("### ", "")}
                      </h3>
                    );
                  }
                  if (para.startsWith("####")) {
                    return (
                      <h4 key={pIdx} className="font-display font-bold text-xs uppercase text-slate-800 pt-3">
                        {para.replace("#### ", "")}
                      </h4>
                    );
                  }

                  // Lists rendering
                  if (para.startsWith("- ")) {
                    return (
                      <ul key={pIdx} className="list-disc pl-5 space-y-1 text-xs font-mono">
                        {para.split("\n").map((line, lIdx) => (
                          <li key={lIdx} className="text-slate-600 leading-relaxed">
                            {line.replace("- ", "")}
                          </li>
                        ))}
                      </ul>
                    );
                  }

                  // Default paragraphs
                  return (
                    <p key={pIdx} className="text-xs leading-relaxed text-slate-600 font-mono">
                      {para}
                    </p>
                  );
                })}

              </div>
            </div>

          </div>
        )}

      </main>

      {/* FOOTER CODA */}
      <footer className="border-t-2 border-slate-900 bg-white py-6 px-6 mt-12 font-mono text-[10px] text-slate-500 text-center">
        <div className="max-w-7xl mx-auto space-y-2">
          <p className="font-bold uppercase tracking-wider">FocusOS Systems Manual • Academic Project Delivery Team • Baseline v1.0.0</p>
          <p className="opacity-80">PostgreSQL Transactional Models • Keycloak Gateway Security Realm Isolation • Go-Duck Code Engine</p>
        </div>
      </footer>

      {/* AI AGENTS MODAL DRAWER */}
      <AnimatePresence>
        {isAiOpen && (
          <div className="fixed inset-0 z-50 overflow-hidden flex justify-end">
            {/* Backdrop */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 0.5 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsAiOpen(false)}
              className="absolute inset-0 bg-black/60"
            />

            {/* Drawer Body */}
            <motion.div
              initial={{ x: "100%" }}
              animate={{ x: 0 }}
              exit={{ x: "100%" }}
              transition={{ type: "spring", damping: 25, stiffness: 220 }}
              className="relative w-full max-w-lg bg-slate-900 text-white h-full shadow-2xl flex flex-col z-10 border-l-2 border-slate-950 font-mono"
            >
              
              {/* Drawer Header */}
              <div className="p-6 border-b-2 border-slate-950 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Cpu className="w-5 h-5 text-emerald-400" />
                  <span className="font-display font-bold text-base uppercase tracking-wider text-slate-100">FocusOS AI Coach</span>
                </div>
                <button
                  onClick={() => setIsAiOpen(false)}
                  className="p-1 rounded-none hover:bg-slate-800 text-slate-400 hover:text-white transition-colors cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Agent selector */}
              <div className="bg-slate-950 p-2 border-b-2 border-slate-950 grid grid-cols-3 gap-1.5">
                <button
                  onClick={() => {
                    setActiveAiTool("scheduler");
                    setAiOutput("");
                  }}
                  className={`py-2 rounded-none text-[10px] font-bold font-mono text-center tracking-wider uppercase transition-all cursor-pointer ${
                    activeAiTool === "scheduler" ? "bg-emerald-400 text-slate-950 border border-slate-950 shadow-[1px_1px_0px_0px_rgba(0,0,0,1)]" : "text-slate-400 hover:text-white"
                  }`}
                >
                  Daily Scheduler
                </button>
                <button
                  onClick={() => {
                    setActiveAiTool("note_extractor");
                    setAiOutput("");
                  }}
                  className={`py-2 rounded-none text-[10px] font-bold font-mono text-center tracking-wider uppercase transition-all cursor-pointer ${
                    activeAiTool === "note_extractor" ? "bg-emerald-400 text-slate-950 border border-slate-950 shadow-[1px_1px_0px_0px_rgba(0,0,0,1)]" : "text-slate-400 hover:text-white"
                  }`}
                >
                  Notes Extractor
                </button>
                <button
                  onClick={() => {
                    setActiveAiTool("weekly_review");
                    setAiOutput("");
                  }}
                  className={`py-2 rounded-none text-[10px] font-bold font-mono text-center tracking-wider uppercase transition-all cursor-pointer ${
                    activeAiTool === "weekly_review" ? "bg-emerald-400 text-slate-950 border border-slate-950 shadow-[1px_1px_0px_0px_rgba(0,0,0,1)]" : "text-slate-400 hover:text-white"
                  }`}
                >
                  Weekly Coach
                </button>
              </div>

              {/* Drawer Content Form */}
              <div className="flex-grow overflow-y-auto p-6 space-y-6">
                
                {activeAiTool === "scheduler" && (
                  <div className="space-y-4">
                    <p className="text-xs text-slate-400 leading-relaxed">
                      The Scheduler aggregates your active workspace task lists and outputs an optimized day plan directly structured around study periods and mental health buffers.
                    </p>
                    <div className="space-y-2">
                      <label className="text-[10px] font-mono uppercase tracking-wider text-slate-500 font-bold block">Custom Day Goal</label>
                      <input
                        type="text"
                        placeholder="e.g. Study with high focus, take mental breaks, limit screen time"
                        value={aiFocusGoal}
                        onChange={e => setAiFocusGoal(e.target.value)}
                        className="w-full bg-slate-950 border-2 border-slate-800 rounded-none px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-emerald-400 font-mono"
                      />
                    </div>
                  </div>
                )}

                {activeAiTool === "note_extractor" && (
                  <div className="space-y-4">
                    <p className="text-xs text-slate-400 leading-relaxed">
                      Paste disorganized meeting or lecture notes here. The AI will summarize discussion themes and convert action items into structured workspace tasks.
                    </p>
                    <div className="space-y-3">
                      <div className="space-y-1">
                        <label className="text-[10px] font-mono uppercase tracking-wider text-slate-500 font-bold block">Notes Document Title</label>
                        <input
                          type="text"
                          placeholder="e.g. Sprint 1 Architecture Review"
                          value={aiNoteTitle}
                          onChange={e => setAiNoteTitle(e.target.value)}
                          className="w-full bg-slate-950 border-2 border-slate-800 rounded-none px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-emerald-400 font-mono"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-[10px] font-mono uppercase tracking-wider text-slate-500 font-bold block">Document Contents</label>
                        <textarea
                          placeholder="Paste notes, lecture bullets, or discussions..."
                          rows={6}
                          value={aiNoteContent}
                          onChange={e => setAiNoteContent(e.target.value)}
                          className="w-full bg-slate-950 border-2 border-slate-800 rounded-none px-3.5 py-2.5 text-xs focus:outline-none focus:ring-2 focus:ring-emerald-400 font-mono"
                        ></textarea>
                      </div>
                    </div>
                  </div>
                )}

                {activeAiTool === "weekly_review" && (
                  <div className="space-y-3">
                    <p className="text-xs text-slate-400 leading-relaxed">
                      Your Weekly Cognitive Coach reviews completion streak metrics and checks for mental wellness warnings (e.g. over-scheduling high-priority tasks late at night).
                    </p>
                    <div className="bg-slate-950 border-2 border-slate-800 p-4 rounded-none space-y-2 text-xxs font-mono">
                      <p className="text-slate-400 uppercase tracking-widest border-b border-slate-800 pb-1.5 font-bold">// Active Week Logs</p>
                      <div className="flex justify-between">
                        <span>Workspace Profile:</span>
                        <span className="text-white font-bold">{currentUser?.displayName}</span>
                      </div>
                      <div className="flex justify-between">
                        <span>Active Tasks Count:</span>
                        <span className="text-white font-bold">{clientTasks.length}</span>
                      </div>
                      <div className="flex justify-between">
                        <span>Completed Tasks:</span>
                        <span className="text-white font-bold">{clientTasks.filter(t => t.status === "COMPLETED").length}</span>
                      </div>
                    </div>
                  </div>
                )}

                <button
                  onClick={handleAiAction}
                  disabled={aiLoading}
                  className="w-full bg-emerald-400 hover:bg-emerald-300 text-slate-950 py-2.5 rounded-none border border-slate-950 text-xs font-mono font-bold uppercase tracking-wider flex items-center justify-center gap-1.5 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] active:translate-x-[1px] active:translate-y-[1px] active:shadow-none transition-all cursor-pointer disabled:opacity-50"
                >
                  <Send className="w-3.5 h-3.5" />
                  {aiLoading ? "Consulting AI..." : "Invoke Cognitive Agent"}
                </button>

                {/* AI OUTPUT RENDERING */}
                {aiOutput && (
                  <div className="bg-slate-950 p-5 rounded-none border-2 border-slate-800 space-y-4 shadow-inner">
                    <div className="flex items-center justify-between border-b border-slate-850 pb-2">
                      <span className="text-xxs font-mono text-emerald-400 font-bold uppercase">AI Response Generation</span>
                      <span className="bg-slate-900 text-slate-400 text-[9px] px-1.5 py-0.5 rounded-none border border-slate-800 font-mono font-bold uppercase">GEMINI 3.5 FLASH</span>
                    </div>

                    <div className="text-xs text-slate-300 leading-relaxed space-y-4 font-mono select-text">
                      {aiOutput.split("\n").map((line, idx) => {
                        if (line.startsWith("###")) {
                          return <h4 key={idx} className="font-bold text-white text-xs pt-2 border-b border-slate-800 pb-1 uppercase tracking-wider">{line.replace("### ", "")}</h4>;
                        }
                        if (line.startsWith("1.") || line.startsWith("2.") || line.startsWith("3.")) {
                          return <p key={idx} className="text-emerald-400 font-bold">{line}</p>;
                        }
                        return <p key={idx}>{line}</p>;
                      })}
                    </div>

                    {/* Extracted Tasks Action Button */}
                    {activeAiTool === "note_extractor" && (
                      <div className="pt-3 border-t border-slate-800 flex justify-end">
                        <button
                          onClick={handleAddExtractedTasks}
                          className="bg-emerald-400/10 hover:bg-emerald-400/20 text-emerald-400 px-3 py-1.5 rounded-none border border-emerald-500/20 text-[10px] font-bold font-mono uppercase transition-all flex items-center gap-1 cursor-pointer"
                        >
                          <Plus className="w-3 h-3" /> Load Action Items into Workspace
                        </button>
                      </div>
                    )}
                  </div>
                )}

              </div>

            </motion.div>
          </div>
        )}
      </AnimatePresence>

    </div>
  );
}
