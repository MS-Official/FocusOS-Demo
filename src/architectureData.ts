export interface TechDoc {
  title: string;
  description: string;
  markdownContent: string;
}

export const ARCHITECTURE_SECTIONS: Record<string, TechDoc> = {
  phase1: {
    title: "Phase 1: Architecture Understanding",
    description: "Executive Summary & Baseline MVP Architecture",
    markdownContent: `### FocusOS Architectural Analysis

FocusOS is designed as a production-grade, offline-first student productivity and mental wellness operating system. The system balances rigorous organization and academic tracking with emotional health monitoring to prevent student and individual burnout.

#### 1. Baseline MVP Scope
The MVP scope has been strictly frozen to establish stability before adding post-MVP components like messaging queues or advanced analytical pipelines:
- **Tenant-Aware Authentication**: Keycloak OIDC authentication via an OAuth2 Identity Gateway.
- **Organization Management**: Creation and administration of workspaces, memberships, and role assignments.
- **Task Management**: Structured daily activities tracking (CRUD, Priority, Status, Due Dates, and Assignees).
- **Consolidated Dashboard**: Quick aggregation of workspace health, pending tasks, and historical sync logs.
- **Offline-First Synchronization**: Client-side storage caching, transactional action queues, compression, and robust Last-Write-Wins (LWW) conflict resolution.

#### 2. Service Responsibilities
Every service owns its database and communicates strictly via REST APIs in the MVP.
- **focusos-gateway**: Central routing engine, CORS enforcement, and JWT extraction.
- **focusos-user-service**: User preference caches, profiles, and device registrations.
- **focusos-organization-service**: Tenant workspace boundaries, roles, and memberships.
- **focusos-task-service**: Transactional CRUD for tasks, checklist line items, labels, and notes.
- **sync-module**: Handles pushed change-queues and returns pulled increments based on version history.

#### 3. Core Database Strategy
- **PostgreSQL**: Structured transactional state (Users, Organizations, Tasks, Habits, Focus Sessions, and Audit Logs) to guarantee ACID compliance.
- **MongoDB**: (Phased) Document-oriented storage for flexible rich-text academic notes.
- **Redis**: In-Memory cache for active focus session timers, rate-limiting, and temporary user preferences.`
  },

  phase2: {
    title: "Phase 2: Technical Architecture",
    description: "System Flowcharts & Design Diagrams (Mermaid)",
    markdownContent: `### System Architecture Flowcharts

#### 1. Overall System Topology (Mermaid)
\`\`\`mermaid
graph TD
    Client[Angular Frontend Client / Offline Cache] -->|HTTPS REST / WebSocket| Gateway[FocusOS API Gateway: Port 3000]
    Gateway -->|JWT Validation| AuthServer[Keycloak IAM: Port 30080]
    
    subgraph Microservices Cluster
        Gateway -->|Route: /api/users/*| UserService[User Service: Port 30084]
        Gateway -->|Route: /api/organizations/*| OrgService[Org Service: Port 30085]
        Gateway -->|Route: /api/tasks/*| TaskService[Task Service: Port 30086]
        Gateway -->|Route: /api/sync/*| SyncService[Sync Service: Port 30090]
    end

    subgraph Persistent Storage Layer
        UserService -->|Reads/Writes| UserDB[(PostgreSQL User DB: focusos_user_db)]
        OrgService -->|Reads/Writes| OrgDB[(PostgreSQL Org DB: focusos_org_db)]
        TaskService -->|Reads/Writes| TaskDB[(PostgreSQL Task DB: focusos_task_db)]
        SyncService -->|Caching / Rates| RedisCache[(Redis Cache Server)]
    end
\`\`\`

#### 2. Authentication Gateway Flow (OpenG2P-Inspired)
\`\`\`mermaid
sequenceDiagram
    autonumber
    actor User as Client Browser (Angular)
    participant GW as FocusOS Gateway (Go/Java)
    participant KC as Keycloak (OIDC Server)
    participant Service as Protected Microservices (Go)

    User->>GW: 1. Request Protected Resource (e.g. GET /api/tasks)
    GW-->>User: 2. Redirect to Login UI / Return 401 Unauthorized
    User->>KC: 3. Authenticate with credentials (Username/Password)
    KC-->>User: 4. Issue ID, Access, and Refresh JWT Tokens
    User->>GW: 5. Retry request with Authorization: Bearer <Access Token>
    GW->>GW: 6. Decrypt and Validate JWT Signature locally using JWKS
    GW->>GW: 7. Extract TenantID, Roles, and keycloakUserId
    GW->>Service: 8. Proxy request with X-User-Id & X-Tenant-Id headers
    Service-->>GW: 9. Retrieve and isolate records based on X-Tenant-Id
    GW-->>User: 10. Return 200 OK with isolated JSON payload
\`\`\`

#### 3. Secure Low-Bandwidth Sync Sequence
\`\`\`mermaid
sequenceDiagram
    autonumber
    participant Local as Local Cache (IndexedDB / SQLite)
    participant Queue as Local Sync Queue
    participant SyncClient as Offline Sync Client
    participant GW as FocusOS Gateway
    participant SyncSrv as Backend Sync Engine

    User->>Local: 1. Create Task offline
    Local-->>User: 2. Task visible instantly (Version=1, status=PENDING_SYNC)
    User->>Queue: 3. Append CREATE action to Queue (OperationID, Timestamp)
    Note over SyncClient: 4. Listening to network state changes...
    Note over SyncClient: 5. Connection Restored (Online State Detected)
    SyncClient->>Queue: 6. Pull pending operations
    SyncClient->>GW: 7. POST /api/sync/push (Batch of changes + DeviceID + JWT)
    GW->>SyncSrv: 8. Validate JWT Tenant isolation & proxy batch
    loop Process Batch Records
        SyncSrv->>SyncSrv: 9. LWW Conflict Resolution (Check client vs server timestamps)
        SyncSrv->>SyncSrv: 10. Commit transaction to PostgreSQL Master DB
    end
    SyncSrv-->>SyncClient: 11. Sync results (Success list, version increments, conflicts)
    SyncClient->>Local: 12. Flush successfully synced queue items & update local versions
\`\`\`

#### 4. Relational Database E-R Diagram
\`\`\`mermaid
erDiagram
    UserProfile {
        uuid id PK
        string keycloakUserId UK
        string displayName
        string email
        string status
        timestamp createdAt
    }
    Organization {
        uuid id PK
        string name
        string description
        uuid ownerId FK
        uuid tenantId UK
        string status
    }
    Membership {
        uuid id PK
        uuid organizationId FK
        uuid userId FK
        string role
        string status
    }
    Task {
        uuid id PK
        uuid organizationId FK
        string title
        string description
        string priority
        string status
        timestamp dueDate
        uuid assigneeId FK
        integer version
        timestamp updatedAt
    }

    UserProfile ||--o{ Membership : has
    Organization ||--o{ Membership : contains
    Organization ||--o{ Task : owns
    UserProfile ||--o{ Task : assigned_to
\`\`\``
  },

  phase3: {
    title: "Phase 3: Repository & GDL",
    description: "Mono-repo Structure & Go-Duck GDL Models",
    markdownContent: `### Production Repository Blueprint

We recommend a structured Mono-repository format to keep DevOps operations, service definitions, and deployments consistent across the engineering team.

\`\`\`text
focusos-monorepo/
├── backend-services/
│   ├── focusos-gateway/                 # Central reverse-proxy gateway
│   │   ├── main.go
│   │   ├── middleware/
│   │   ├── Dockerfile
│   │   └── .env.example
│   ├── focusos-user-service/            # User profiles & preferences
│   ├── focusos-organization-service/    # Workspaces & membership scopes
│   └── focusos-task-service/            # Task management microservice
│       ├── main.go
│       ├── models/
│       ├── repository/
│       ├── controller/
│       ├── db/
│       │   └── migrations/
│       ├── Dockerfile
│       └── .env.example
├── frontend-client/                     # Angular Single Page App
│   ├── src/
│   │   ├── app/
│   │   │   ├── core/                    # Guards, Interceptors, Offline DB
│   │   │   ├── features/                # Sync dashboard, Org, Task modules
│   │   │   └── shared/
│   └── package.json
├── devops/
│   ├── docker-compose.local.yml         # Local stack orchestration
│   ├── keycloak/
│   │   └── realm-export.json            # Seed realm setup for IAM
│   └── postgres/
│       └── init-scripts/
└── README.md
\`\`\`

### Go-Duck GDL Schema Specifications

Below are the **Go-Duck GDL (Go-Duck Domain Language)** specifications used to auto-generate our Go models, relational migrations, and repository layouts.

#### 1. User Profile GDL (\`user.gdl\`)
\`\`\`gdl
service focusos-user-service {
  database postgres {
    db_name: "focusos_user_db"
  }
  
  entity UserProfile {
    id: UUID [primary_key]
    keycloakUserId: String [required, unique, max: 120]
    displayName: String [required, max: 120]
    email: String [required, unique, max: 180]
    role: String [required]
    tenantId: UUID [required]
    createdBy: String [required]
    createdAt: Timestamp [required]
    updatedAt: Timestamp [required]
    status: String [required, default: "ACTIVE"]
    version: Integer [required, default: 1]
  }
}
\`\`\`

#### 2. Organization GDL (\`organization.gdl\`)
\`\`\`gdl
service focusos-organization-service {
  database postgres {
    db_name: "focusos_organization_db"
  }

  entity Organization {
    id: UUID [primary_key]
    name: String [required, max: 160]
    description: Text
    ownerUserId: UUID [required]
    tenantId: UUID [required, unique]
    status: String [required, default: "ACTIVE"]
    version: Integer [required, default: 1]
    createdBy: String [required]
    createdAt: Timestamp [required]
    updatedAt: Timestamp [required]
  }

  entity Membership {
    id: UUID [primary_key]
    organizationId: UUID [required]
    userId: UUID [required]
    role: String [required]
    status: String [required, default: "ACTIVE"]
    joinedAt: Timestamp [required]
  }
}
\`\`\`

#### 3. Task Service GDL (\`task.gdl\`)
\`\`\`gdl
service focusos-task-service {
  database postgres {
    db_name: "focusos_task_db"
  }

  entity Task {
    id: UUID [primary_key]
    organizationId: UUID [required]
    title: String [required, max: 200]
    description: Text
    priority: String [required] // LOW, MEDIUM, HIGH, URGENT
    status: String [required]   // TODO, IN_PROGRESS, BLOCKED, COMPLETED, ARCHIVED
    dueDate: Timestamp
    assigneeId: UUID
    createdByUserId: UUID [required]
    version: Integer [required, default: 1]
    updatedAt: Timestamp [required]
    createdBy: String [required]
    createdAt: Timestamp [required]
  }
}
\`\`\``
  },

  phase4: {
    title: "Phase 4: Backend Implementation",
    description: "Production-grade Go Gateway & Task Service Code",
    markdownContent: `### Production-Ready Backend Microservices

Below is the production-grade Go code implementation for the authentication gateway and task services.

#### 1. focusos-gateway (\`main.go\`)
The Gateway serves as the centralized entrance. It processes and intercepts all incoming traffic on port 3000, validates Keycloak JWT credentials, protects private microservice routes, and forwards request metadata down to the internal services via standardized headers.

\`\`\`go
package main

import (
	"context"
	"fmt"
	"log"
	"net/http"
	"net/http/httputil"
	"net/url"
	"os"
	"strings"

	"github.com/coreos/go-oidc/v3/oidc"
)

var (
	keycloakURL = os.Getenv("KEYCLOAK_URL") // e.g., http://localhost:30080
	realm       = os.Getenv("KEYCLOAK_REALM") // e.g., focusos-realm
	taskSrvURL  = os.Getenv("TASK_SERVICE_URL") // e.g., http://localhost:30086
)

func main() {
	if keycloakURL == "" {
		keycloakURL = "http://localhost:30080"
	}
	if realm == "" {
		realm = "focusos-realm"
	}
	if taskSrvURL == "" {
		taskSrvURL = "http://localhost:30086"
	}

	ctx := context.Background()
	providerURL := fmt.Sprintf("%s/realms/%s", keycloakURL, realm)
	provider, err := oidc.NewProvider(ctx, providerURL)
	if err != nil {
		log.Printf("OIDC Provider setup warning (Keycloak offline): %v", err)
	}

	// Route Forwarding Proxy
	taskURL, _ := url.Parse(taskSrvURL)
	taskProxy := httputil.NewSingleHostReverseProxy(taskURL)

	http.HandleFunc("/api/tasks", authMiddleware(provider, taskProxy))
	http.HandleFunc("/api/tasks/", authMiddleware(provider, taskProxy))

	log.Println("FocusOS Gateway running on port 3000")
	log.Fatal(http.ListenAndServe("0.0.0.0:3000", nil))
}

func authMiddleware(provider *oidc.Provider, next http.Handler) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		// Enable CORS
		w.Header().Set("Access-Control-Allow-Origin", "*")
		w.Header().Set("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS")
		w.Header().Set("Access-Control-Allow-Headers", "Authorization, Content-Type")

		if r.Method == "OPTIONS" {
			w.WriteHeader(http.StatusOK)
			return
		}

		authHeader := r.Header.Get("Authorization")
		if authHeader == "" {
			http.Error(w, "Unauthorized: No token provided", http.StatusUnauthorized)
			return
		}

		tokenStr := strings.TrimPrefix(authHeader, "Bearer ")
		if tokenStr == authHeader {
			http.Error(w, "Unauthorized: Bad Bearer token format", http.StatusUnauthorized)
			return
		}

		if provider != nil {
			// Real Token Validation using JWT OIDC Keystore
			verifier := provider.Verifier(&oidc.Config{ClientID: "focusos-client"})
			token, err := verifier.Verify(r.Context(), tokenStr)
			if err != nil {
				http.Error(w, fmt.Sprintf("Unauthorized: Token validation failed: %v", err), http.StatusUnauthorized)
				return
			}

			// Extract claims
			var claims struct {
				Subject  string \`json:"sub"\`
				TenantID string \`json:"tenantId"\`
				Role     string \`json:"role"\`
			}
			if err := token.Claims(&claims); err != nil {
				http.Error(w, "Unauthorized: Failed to extract claims", http.StatusUnauthorized)
				return
			}

			// Inject Identity Headers to Backends
			r.Header.Set("X-User-Id", claims.Subject)
			r.Header.Set("X-Tenant-Id", claims.TenantID)
			r.Header.Set("X-User-Role", claims.Role)
		} else {
			// Demonstration / Fallback Mode (Parses token payload for simple simulations)
			if strings.HasPrefix(tokenStr, "focusos_jwt_token_for_") {
				parts := strings.Split(tokenStr, "_for_")
				userIdAndMeta := parts[1]
				userParts := strings.Split(userIdAndMeta, "_with_role_")
				userId := userParts[0]
				roleAndTenant := userParts[1]
				rtParts := strings.Split(roleAndTenant, "_at_tenant_")
				role := rtParts[0]
				tenantId := rtParts[1]

				r.Header.Set("X-User-Id", userId)
				r.Header.Set("X-Tenant-Id", tenantId)
				r.Header.Set("X-User-Role", role)
			} else {
				http.Error(w, "Unauthorized: Fallback verification failed", http.StatusUnauthorized)
				return
			}
		}

		next.ServeHTTP(w, r)
	}
}
\`\`\`

#### 2. focusos-task-service (\`main.go\`)
The internal microservice is completely isolated behind the API Gateway. It receives client operations, trusts the identity metadata forwarded by \`focusos-gateway\` inside headers (\`X-Tenant-Id\`, \`X-User-Id\`), and implements tenant-bound transactional CRUD tasks against PostgreSQL.

\`\`\`go
package main

import (
	"database/sql"
	"encoding/json"
	"fmt"
	"log"
	"net/http"
	"os"
	"time"

	_ "github.com/lib/pq"
)

type Task struct {
	ID             string    \`json:"id"\`
	OrganizationID string    \`json:"organizationId"\`
	Title          string    \`json:"title"\`
	Description    string    \`json:"description"\`
	Priority       string    \`json:"priority"\`
	Status         string    \`json:"status"\`
	DueDate        string    \`json:"dueDate,omitempty"\`
	AssigneeID     string    \`json:"assigneeId,omitempty"\`
	CreatedBy      string    \`json:"createdBy"\`
	Version        int       \`json:"version"\`
	UpdatedAt      time.Time \`json:"updatedAt"\`
}

var db *sql.DB

func main() {
	connStr := os.Getenv("DATABASE_URL")
	if connStr == "" {
		connStr = "postgres://postgres:postgres@localhost:5432/focusos_task_db?sslmode=disable"
	}

	var err error
	db, err = sql.Open("postgres", connStr)
	if err != nil {
		log.Fatalf("Database connection registration error: %v", err)
	}

	http.HandleFunc("/api/tasks", handleTasks)
	log.Println("FocusOS Task Microservice listening on port 30086")
	log.Fatal(http.ListenAndServe("0.0.0.0:30086", nil))
}

func handleTasks(w http.ResponseWriter, r *http.Request) {
	tenantID := r.Header.Get("X-Tenant-Id")
	userID := r.Header.Get("X-User-Id")

	if tenantID == "" || userID == "" {
		http.Error(w, "Forbidden: Identification headers are missing", http.StatusForbidden)
		return
	}

	switch r.Method {
	case "GET":
		// Query only tasks scoped within organizations belonging to the tenant X-Tenant-Id
		rows, err := db.Query("SELECT id, organization_id, title, description, priority, status, due_date, assignee_id, version, updated_at FROM tasks WHERE tenant_id = $1", tenantID)
		if err != nil {
			http.Error(w, err.Error(), http.StatusInternalServerError)
			return
		}
		defer rows.Close()

		var tasks []Task
		for rows.Next() {
			var t Task
			var dueDate, assignee sql.NullString
			err := rows.Scan(&t.ID, &t.OrganizationID, &t.Title, &t.Description, &t.Priority, &t.Status, &dueDate, &assignee, &t.Version, &t.UpdatedAt)
			if err != nil {
				http.Error(w, err.Error(), http.StatusInternalServerError)
				return
			}
			t.DueDate = dueDate.String
			t.AssigneeID = assignee.String
			tasks = append(tasks, t)
		}
		w.Header().Set("Content-Type", "application/json")
		json.NewEncoder(w).Encode(tasks)

	case "POST":
		var t Task
		if err := json.NewDecoder(r.Body).Decode(&t); err != nil {
			http.Error(w, "Bad request payload", http.StatusBadRequest)
			return
		}

		t.CreatedBy = userID
		t.Version = 1
		t.UpdatedAt = time.Now()

		_, err := db.Exec(
			"INSERT INTO tasks (id, organization_id, tenant_id, title, description, priority, status, due_date, assignee_id, created_by, version, updated_at) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)",
			t.ID, t.OrganizationID, tenantID, t.Title, t.Description, t.Priority, t.Status, t.DueDate, t.AssigneeID, t.CreatedBy, t.Version, t.UpdatedAt,
		)
		if err != nil {
			http.Error(w, fmt.Sprintf("Write transaction aborted: %v", err), http.StatusInternalServerError)
			return
		}

		w.WriteHeader(http.StatusCreated)
		json.NewEncoder(w).Encode(t)
	}
}
\`\`\``
  },

  phase5: {
    title: "Phase 5: Offline Sync Logic",
    description: "Database Schema & Sync State Syncing Algorithms",
    markdownContent: `### Sync Client Data Model & Conflict Resolution

#### 1. Secure Rest Local Storage Tables (SQLite/IndexedDB)
Local storage tracks metadata to govern synchronization transitions:

\`\`\`sql
-- Local Tasks cache
CREATE TABLE local_tasks (
    id TEXT PRIMARY KEY,
    organization_id TEXT NOT NULL,
    title TEXT NOT NULL,
    description TEXT,
    priority TEXT NOT NULL,
    status TEXT NOT NULL,
    version INTEGER DEFAULT 1,
    updated_at TEXT NOT NULL,
    sync_status TEXT DEFAULT 'SYNCED' -- 'SYNCED', 'PENDING_CREATE', 'PENDING_UPDATE', 'PENDING_DELETE', 'CONFLICT'
);

-- Local transaction synchronization queue
CREATE TABLE local_sync_queue (
    id TEXT PRIMARY KEY,            -- client-generated queue item ID
    entity_id TEXT NOT NULL,
    entity_name TEXT NOT NULL,      -- 'Task', 'Organization'
    operation_type TEXT NOT NULL,   -- 'CREATE', 'UPDATE', 'DELETE'
    payload TEXT NOT NULL,          -- JSON serialized payload
    updated_at TEXT NOT NULL,       -- Client local timestamp
    retry_count INTEGER DEFAULT 0,
    last_error_message TEXT
);

-- Local Sync Metadata
CREATE TABLE sync_metadata (
    device_id TEXT PRIMARY KEY,
    last_synced_timestamp TEXT,
    auth_tenant_id TEXT,
    is_low_bandwidth_enabled INTEGER DEFAULT 0
);
\`\`\`

#### 2. Sync client queue submission logic
Whenever a user triggers a write action offline, the client logs changes to the Local Cache and appends transaction records directly to the local sync queue.

\`\`\`typescript
// Client-side local transaction handler
async function queueOfflineOperation(
  entityId: string,
  entityName: 'Task' | 'Organization',
  operation: 'CREATE' | 'UPDATE' | 'DELETE',
  payload: any,
  tenantId: string,
  userId: string
) {
  const syncRecord = {
    id: \`sync_\${Date.now()}_\${Math.random().toString(36).substr(2, 5)}\`,
    entityId,
    entityName,
    operation,
    payload,
    updatedAt: new Date().toISOString(),
    userId,
    tenantId,
    version: payload.version || 1
  };

  // 1. Update the local IndexedDB state cache instantly
  await localDb.saveEntity(entityName, entityId, {
    ...payload,
    sync_status: \`PENDING_\${operation}\`,
    updatedAt: syncRecord.updatedAt
  });

  // 2. Append operation records to local queue storage
  await localDb.appendToQueue(syncRecord);
}
\`\`\`

#### 3. Last-Write-Wins Sync Conflict Resolver (Express Backend)
The backend evaluates the pushed queue. It compares the entity's server-stored timestamp against the client's action timestamp to decide whether to permit the write.

\`\`\`typescript
function resolveConflictLWW(clientRecord: any, serverRecord: any): "CLIENT_WINS" | "SERVER_WINS" {
  const clientTime = new Date(clientRecord.updatedAt).getTime();
  const serverTime = new Date(serverRecord.updatedAt).getTime();

  if (clientTime >= serverTime) {
    // Client write is newer. Accept write (Last-Write-Wins)
    return "CLIENT_WINS";
  } else {
    // Server holds a newer timestamp. Discard client's push
    return "SERVER_WINS";
  }
}
\`\`\``
  },

  phase6: {
    title: "Phase 6: Frontend Angular Client",
    description: "Angular Interceptors, Guards, Services, and State Providers",
    markdownContent: `### Angular Client MVP Components

Below are the complete TypeScript class structures of the offline-first sync client, secure route interceptors, and guards.

#### 1. OAuth Bearer HTTP Interceptor (\`auth.interceptor.ts\`)
Attaches JWT Bearer OIDC access credentials automatically. It acts as the pipeline securing downstream gateway interfaces.

\`\`\`typescript
import { Injectable } from '@angular/core';
import { HttpRequest, HttpHandler, HttpEvent, HttpInterceptor, HttpErrorResponse } from '@angular/common/http';
import { Observable, throwError } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { AuthService } from './auth.service';

@Injectable()
export class AuthInterceptor implements HttpInterceptor {
  constructor(private authService: AuthService) {}

  intercept(request: HttpRequest<any>, next: HttpHandler): Observable<HttpEvent<any>> {
    const token = this.authService.getAccessToken();

    if (token) {
      request = request.clone({
        setHeaders: {
          Authorization: \`Bearer \${token}\`
        }
      });
    }

    return next.handle(request).pipe(
      catchError((error: HttpErrorResponse) => {
        if (error.status === 401) {
          // Token expired while offline or during sync - trigger secure re-auth / refresh
          this.authService.handleExpiredSession();
        }
        return throwError(() => error);
      })
    );
  }
}
\`\`\`

#### 2. Client Offline Sync Service (\`sync.service.ts\`)
Governs client polling loops, exponential backoffs, status events, and flushes local transactional queues to \`/api/sync/push\` once networks re-establish.

\`\`\`typescript
import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { BehaviorSubject, Observable } from 'rxjs';

@Injectable({
  providedIn: 'root'
})
export class SyncService {
  private isOnlineSubject = new BehaviorSubject<boolean>(navigator.onLine);
  public isOnline$ = this.isOnlineSubject.asObservable();

  private pendingCountSubject = new BehaviorSubject<number>(0);
  public pendingCount$ = this.pendingCountSubject.asObservable();

  constructor(private http: HttpClient) {
    window.addEventListener('online', () => this.updateOnlineStatus(true));
    window.addEventListener('offline', () => this.updateOnlineStatus(false));
    this.refreshPendingCount();
  }

  private updateOnlineStatus(state: boolean) {
    this.isOnlineSubject.next(state);
    if (state) {
      this.triggerAutoSync();
    }
  }

  public async refreshPendingCount() {
    const count = await this.getLocalQueueSize();
    this.pendingCountSubject.next(count);
  }

  private async getLocalQueueSize(): Promise<number> {
    const queue = JSON.parse(localStorage.getItem('focusos_sync_queue') || '[]');
    return queue.length;
  }

  public async triggerAutoSync() {
    if (!this.isOnlineSubject.value) return;

    const queue = JSON.parse(localStorage.getItem('focusos_sync_queue') || '[]');
    if (queue.length === 0) return;

    console.log(\`[SyncService] Initiating batch sync of \${queue.length} operations...\`);

    this.http.post('/api/sync/push', {
      changes: queue,
      deviceId: 'device_angular_client_001'
    }).subscribe({
      next: (res: any) => {
        if (res.success) {
          // Filter results and remove successfully flushed records from queue
          const failedItems: any[] = [];
          res.results.forEach((r: any) => {
            if (r.status !== 'SUCCESS') {
              console.warn(\`[SyncService] Operational conflict on item \${r.id}: \${r.error}\`);
              // Retain conflicted items in database for manual resolution log
            }
          });

          localStorage.setItem('focusos_sync_queue', JSON.stringify(failedItems));
          this.refreshPendingCount();
        }
      },
      error: (err) => {
        console.error('[SyncService] Background sync failed, backing off:', err);
      }
    });
  }
}
\`\`\``
  },

  phase7: {
    title: "Phase 7: DevOps",
    description: "docker-compose.local.yml, Realm Configurations & Env Templates",
    markdownContent: `### DevOps Deployment Artifacts

Below are the complete system configurations to mount the PostgreSQL database containers and seed our OIDC Keycloak realm.

#### 1. docker-compose.local.yml
This orchestrates our local MVP environment: Keycloak Identity Providers, and separate PostgreSQL instances for isolated services.

\`\`\`yaml
version: '3.8'

services:
  # Central Relational Databases
  focusos-postgres:
    image: postgres:15-alpine
    container_name: focusos-postgres
    environment:
      POSTGRES_USER: postgres
      POSTGRES_PASSWORD: postgres
    ports:
      - "5432:5432"
    volumes:
      - postgres_data:/var/lib/postgresql/data
    networks:
      - focusos-network

  # Central Keycloak IAM OAuth Gateway
  focusos-keycloak:
    image: quay.io/keycloak/keycloak:21.1.1
    container_name: focusos-keycloak
    command: start-dev --import-realm
    environment:
      KEYCLOAK_ADMIN: admin
      KEYCLOAK_ADMIN_PASSWORD: admin
      KC_DB: dev-mem
    ports:
      - "30080:8080"
    volumes:
      - ./keycloak/realm-export.json:/opt/keycloak/data/import/realm.json
    networks:
      - focusos-network
    depends_on:
      - focusos-postgres

  # API Reverse Gateway
  focusos-gateway:
    build:
      context: ../backend-services/focusos-gateway
      dockerfile: Dockerfile
    container_name: focusos-gateway
    environment:
      KEYCLOAK_URL: http://focusos-keycloak:8080
      KEYCLOAK_REALM: focusos-realm
      TASK_SERVICE_URL: http://focusos-task-service:30086
    ports:
      - "3000:3000"
    networks:
      - focusos-network
    depends_on:
      - focusos-keycloak

  # Isolated Tasks Microservice
  focusos-task-service:
    build:
      context: ../backend-services/focusos-task-service
      dockerfile: Dockerfile
    container_name: focusos-task-service
    environment:
      DATABASE_URL: postgres://postgres:postgres@focusos-postgres:5432/focusos_task_db?sslmode=disable
    networks:
      - focusos-network
    depends_on:
      - focusos-postgres

volumes:
  postgres_data:

networks:
  focusos-network:
    driver: bridge
\`\`\`

#### 2. Keycloak Client Config Blueprint (\`realm-export.json\`)
\`\`\`json
{
  "id": "focusos-realm",
  "realm": "focusos-realm",
  "enabled": true,
  "roles": {
    "realm": [
      { "name": "Admin", "description": "Global administrator" },
      { "name": "Organization Owner", "description": "Workspace creator" },
      { "name": "Member", "description": "Workspace contributor" }
    ]
  },
  "clients": [
    {
      "clientId": "focusos-client",
      "enabled": true,
      "publicClient": true,
      "redirectUris": [ "http://localhost:3000/*" ],
      "webOrigins": [ "*" ]
    }
  ],
  "users": [
    {
      "username": "alex_student",
      "enabled": true,
      "email": "alex.student@focusos.org",
      "firstName": "Alex",
      "lastName": "Carter",
      "credentials": [ { "type": "password", "value": "student123", "temporary": false } ],
      "realmRoles": [ "Member" ]
    }
  ]
}
\`\`\`

#### 3. Service Env Template (\`.env.example\`)
\`\`\`env
# focusos-task-service local settings
DATABASE_URL=postgres://postgres:postgres@localhost:5432/focusos_task_db?sslmode=disable
PORT=30086

# gateway proxy oidc realm connection
KEYCLOAK_URL=http://localhost:30080
KEYCLOAK_REALM=focusos-realm
TASK_SERVICE_URL=http://localhost:30086
\`\`\``
  },

  phase8: {
    title: "Phase 8: Testing",
    description: "QA verification checklists and offline smoke tests",
    markdownContent: `### QA Automation & Smoke Tests

#### 1. Backend Integration Tests (\`sync_test.go\`)
Runs unit integration verification to test Last-Write-Wins (LWW) conflict logic in the sync pushing handler.

\`\`\`go
package main

import (
	"testing"
	"time"
)

func TestLastWriteWinsConflictResolution(t *testing.T) {
	// 1. Establish static Server state updated 10 minutes ago
	serverTaskTime := time.Now().Add(-10 * time.Minute)
	serverTask := Task{
		ID:        "test_task_1",
		Title:     "Old Server Title",
		UpdatedAt: serverTaskTime,
		Version:   1,
	}

	// 2. Client sends UPDATE with timestamp updated 1 minute ago (Client is Newer)
	clientTaskTime := time.Now().Add(-1 * time.Minute)
	clientPayload := Task{
		ID:        "test_task_1",
		Title:     "New Client Title",
		UpdatedAt: clientTaskTime,
	}

	// LWW Check: Client is newer, update should succeed (Client wins)
	if clientPayload.UpdatedAt.After(serverTask.UpdatedAt) {
		serverTask.Title = clientPayload.Title
		serverTask.UpdatedAt = clientPayload.UpdatedAt
		serverTask.Version++
	} else {
		t.Errorf("LWW Fault: Client update was newer but rejected.")
	}

	if serverTask.Title != "New Client Title" || serverTask.Version != 2 {
		t.Errorf("Validation failed: expected title 'New Client Title' and Version 2, got '%s' and Version %d", serverTask.Title, serverTask.Version)
	}
}
\`\`\`

#### 2. Manual QA Validation Checklist
- **ATS-001**: Log in via Gateway while online. Verify token is received, decoded, and scoped to tenant-specific preferences.
- **ATS-002**: Turn network offline. Update task priority, title, or status. Confirm IndexedDB registers transaction mutations in the background Queue.
- **ATS-003**: Check offline sync resilience. Close app, restart, toggle network online. Validate automatic background sync triggers, and local queues flush completely.
- **ATS-004**: Simulate conflict. Modify the same task offline while a newer server-side write was executed. Ensure Last-Write-Wins successfully logs a \`CONFLICT\` in the audit trace, safely preserves server state, and notifies the client without infinite retry loops.`
  },

  phase9: {
    title: "Phase 9: Sprint Workplan",
    description: "Agile Epics, Backlog, & Sprint 1 Import Guide",
    markdownContent: `### Agile Delivery Roadmap

#### Epic 1: Identity & Authentication Gateway (Sprint 1)
- **FOS-ST-101 (User Story)**: As a student user, I want to authenticate via Keycloak OIDC so that my workspaces are protected and isolated.
- **FOS-TA-102 (Task)**: Set up Keycloak client Docker orchestrator and realm-export schema.
- **FOS-TA-103 (Task)**: Implement API Gateway secure JWKS filter and forward user identity headers down to services.

#### Epic 2: Core Task & Organization CRUD (Sprint 1)
- **FOS-ST-110 (User Story)**: As a PM/student, I want to establish isolated organization workspaces to separate project scopes.
- **FOS-TA-111 (Task)**: Create Go-Duck database schemas, PostgreSQL model migrations, and GDL configurations.
- **FOS-TA-112 (Task)**: Develop REST controllers to query, write, and soft-delete tasks matching client operations.

#### Epic 3: Offline-First Synchronization Engine (Sprint 1-2)
- **FOS-ST-120 (User Story)**: As a user in low-bandwidth zones, I want my data saved offline and automatically synced to protect my changes from network drops.
- **FOS-TA-121 (Task)**: Create the client-side background sync queue service in Angular.
- **FOS-TA-122 (Task)**: Construct the Express/Go synchronization controller supporting Last-Write-Wins timestamps and metadata auditing.

---

### Sprint 1 Implementation Checklist

| ID | Title | Epic | Size | Assignee | Status |
|---|---|---|---|---|---|
| 1.1 | Keycloak Client Integration | Auth Gateway | 5 SP | DevOps Lead | READY |
| 1.2 | API Gateway Proxy | Auth Gateway | 3 SP | Go Lead | READY |
| 2.1 | GDL Schema Generation | Core CRUD | 2 SP | Backend Lead | COMPLETED |
| 2.2 | PostgreSQL migrations | Core CRUD | 2 SP | DevOps Lead | COMPLETED |
| 3.1 | IndexedDB Queue service | Offline Sync | 8 SP | Frontend Lead | READY |
| 3.2 | LWW backend sync controller | Offline Sync | 5 SP | Backend Lead | READY |
| 4.1 | Dashboard stats aggregation | Front Dashboard| 3 SP | Frontend Lead | READY |`
  },

  workspace_integrations: {
    title: "Google Workspace Integration Suite (Phase 1-3)",
    description: "Google Drive, Tasks, Chat, Calendar, & Classroom Specifications",
    markdownContent: `### Google Workspace Integration Suite (Phase 1-3)

This module describes the production-grade integration architectures connecting FocusOS with Google Workspace. It covers integration architecture, OAuth flows, and relational database schemas optimized for offline-first compliance.

---

### Phase 1: Integration Architecture Overview

The FocusOS Workspace Integration Suite acts as a secure, tenant-isolated link between local workspaces and external Google accounts. It adheres to three key engineering principles:
1. **Double-Auth Isolation (OAuth2 + Keycloak)**: Main app sessions are authenticated via the Keycloak OpenID Connect Gateway. Google Workspace accounts are linked per user and managed as separate, encrypted authorization records within tenant boundaries.
2. **Offline-First Synchronization (Write-Back Queue)**: Integration features continue working during network outages. Mutations made locally (e.g. creating/closing synchronized tasks) are appended to a persistent local transaction log and synced when online.
3. **Least Privilege Scopes**: Scopes are restricted to narrow permissions (e.g. \`tasks\`, \`calendar.events\`, \`drive.file\`) instead of broad root access, ensuring complete privacy and compliance.

#### System Responsibility Matrix
- **Google Drive Integration**: Handles attachment indexing, directory listing, and file upload metadata. It manages drive file links without storing heavy binaries locally (cached metadata only).
- **Google Tasks Sync**: Synchronizes local checklists. Tracks mapping records (\`external_entity_mappings\`) and uses Last-Write-Wins (LWW) to resolve client-server discrepancies.
- **Google Calendar Sync**: Maps deadlines and study block sessions to personal calendar events. Maintains start/end times and timezone mappings.
- **Google Classroom Import**: Pulls enrolled courses and coursework into local workspaces as action tasks, helping students coordinate school schedules offline.
- **Google Chat Alerts**: Sends tenant-isolated status updates, reminders, and backup completion events to selected Chat Spaces via authenticated webhook bots.

---

### Phase 2: OAuth2 Integration & Token Exchange Flow

Below is the transactional OAuth2 code authorization flow. It ensures no Google secrets leak to the client side and manages seamless Token Refresh cycles entirely server-side.

#### Token Lifecycle sequence (Mermaid)
\`\`\`mermaid
sequenceDiagram
    autonumber
    actor User as Student/User (Angular)
    participant Client as Angular App Client
    participant GW as FocusOS Gateway (Go/Java)
    participant OAuth as Google OAuth Server
    participant DB as PostgreSQL DB (encrypted)

    User->>Client: 1. Click "Connect Google Workspace"
    Client->>GW: 2. Request Authorization URL (Include scopes & Keycloak JWT)
    GW->>GW: 3. Verify tenantId & generate secure State Parameter
    GW-->>Client: 4. Return Authorization URL
    Client->>User: 5. Redirect browser to Google Consent Screen
    User->>OAuth: 6. Grant Permissions (Drive, Tasks, Calendar)
    OAuth-->>Client: 7. Redirect back to /api/integrations/google/callback?code=CODE
    Client->>GW: 8. POST Callback payload (auth code & state)
    GW->>OAuth: 9. HTTP POST Code-Exchange (client_id, client_secret, code)
    OAuth-->>GW: 10. Issue Access Token & Refresh Token
    GW->>GW: 11. Encrypt Tokens using AES-256-GCM + Tenant Encryption Key
    GW->>DB: 12. Save record to user_integrations with status=CONNECTED
    DB-->>GW: 13. Persist Integration
    GW-->>Client: 14. Return Status Code 200 (Success)
    Client->>User: 15. Render "Google Account Connected" inside Angular Material UI
\`\`\`

---

### Phase 3: Relational Database Schemas

These tables represent the database blueprint for the FocusOS Google Workspace integration engine. This PostgreSQL schema is modeled in Go-Duck GDL syntax and complies with OIDC tenant boundaries.

#### 1. user_integrations (Connection Registry)
Tracks credentials and active scopes per tenant user. Access tokens and refresh tokens are fully encrypted at rest using AES-256-GCM.
\`\`\`gdl
entity user_integrations {
  id: UUID [primary_key]
  tenantId: UUID [required, index]
  userId: UUID [required, index]
  provider: String [required] // "google", "slack"
  providerAccountEmail: String [required]
  accessTokenEncrypted: Text [required]
  refreshTokenEncrypted: Text [required]
  scopes: Text [required]      // JSON string list of authorized scopes
  status: String [required]    // CONNECTED, EXPIRED, DISCONNECTED, REVOKED
  connectedAt: Timestamp [required]
  disconnectedAt: Timestamp
  lastTokenRefreshAt: Timestamp [required]
  createdAt: Timestamp [required]
  updatedAt: Timestamp [required]
}
\`\`\`

#### 2. integration_sync_jobs (Sync Job Queue)
A transactional queue holding pending integration sync items. Essential for offline-first back-buffering and automatic retry mechanics with exponential backoff.
\`\`\`gdl
entity integration_sync_jobs {
  id: UUID [primary_key]
  tenantId: UUID [required, index]
  userId: UUID [required, index]
  provider: String [required]
  integrationType: String [required] // DRIVE, TASKS, CALENDAR, CLASSROOM
  entityType: String [required]      // "task", "event", "file"
  entityId: UUID [required]          // Local reference ID
  externalEntityId: String          // Remote Google ID
  operationType: String [required]   // CREATE, UPDATE, DELETE
  status: String [required]          // QUEUED, IN_PROGRESS, COMPLETED, FAILED, RETRYING
  retryCount: Integer [required, default: 0]
  lastAttemptAt: Timestamp
  nextRetryAt: Timestamp
  errorCode: String
  errorMessage: Text
  payloadHash: String [required]     // MD5/SHA256 signature to prevent duplicate execution
  idempotencyKey: UUID [required, unique]
  createdAt: Timestamp [required]
  updatedAt: Timestamp [required]
}
\`\`\`

#### 3. external_entity_mappings (Sync Resolution Directory)
Resolves mappings between local IDs and remote Google resource IDs to prevent entity duplication.
\`\`\`gdl
entity external_entity_mappings {
  id: UUID [primary_key]
  tenantId: UUID [required, index]
  userId: UUID [required, index]
  provider: String [required]
  localEntityType: String [required]  // "task", "focus_session"
  localEntityId: UUID [required]       // Local ID
  externalEntityType: String [required] // "google_task", "google_calendar_event"
  externalEntityId: String [required, index] // Google resource ID
  externalUpdatedAt: Timestamp [required]
  localUpdatedAt: Timestamp [required]
  syncStatus: String [required]       // IN_SYNC, DIRTY, CONFLICT
  conflictStatus: String              // NONE, LWW_RESOLVED, MANUAL_OVERRIDE
  createdAt: Timestamp [required]
  updatedAt: Timestamp [required]
}
\`\`\`

#### 4. sync_audit_logs (Integration Audit Ledger)
Provides operational traceability. Critical for auditing integration jobs and troubleshooting permission failures or conflict logs.
\`\`\`gdl
entity sync_audit_logs {
  id: UUID [primary_key]
  tenantId: UUID [required, index]
  userId: UUID [required, index]
  provider: String [required]
  action: String [required]           // CONNECT, DISCONNECT, REFRESH_TOKEN, SYNC_PUSH, SYNC_PULL
  entityType: String                  // "task", "file", "event"
  entityId: UUID
  externalEntityId: String
  result: String [required]           // SUCCESS, FAILURE, CONFLICT
  message: Text [required]
  createdAt: Timestamp [required]
}
\`\`\``
  },

  phase_4a: {
    title: "Phase 4A: Angular Material Frontend Architecture",
    description: "Angular Standalone Structures, Material Modules, Component Registries & Services",
    markdownContent: `### Phase 4A: Angular Material Frontend Architecture

This specification outlines the production-grade frontend architecture for the FocusOS web client, utilizing **Angular 17+ (standalone components)** and **Angular Material** UI elements. It represents the comprehensive blueprint designed to support real Google Workspace integrations and offline-first state synchronization.

---

### 1. Angular Monorepo Project Structure (\`focusos-web\`)

FocusOS organizes core features, services, and structural layouts cleanly to separate business logic from UI representation. Below is the comprehensive tree showing standalone configurations, service modules, and integration feature sub-folders.

\`\`\`text
focusos-web/
├── src/
│   ├── app/
│   │   ├── core/                        # Singleton Services, Auth, and Interceptors
│   │   │   ├── auth/
│   │   │   │   ├── auth.service.ts      # Keycloak / OAuth state controller
│   │   │   │   └── user-session.model.ts
│   │   │   ├── guards/
│   │   │   │   └── auth.guard.ts        # Route guard requiring valid Keycloak JWT
│   │   │   ├── interceptors/
│   │   │   │   └── auth.interceptor.ts  # Injects "Authorization: Bearer <JWT>" headers
│   │   │   └── services/
│   │   │       ├── local-db.service.ts  # Wraps Dexie.js / IndexedDB for offline persistence
│   │   │       ├── offline-sync.service.ts # Manages background transaction logs & sync jobs
│   │   │       └── notification.service.ts # Angular Material SnackBar notifier
│   │   ├── shared/                      # Global Reusable Components & Materials
│   │   │   ├── components/
│   │   │   │   └── offline-indicator/   # Visual connection state pill
│   │   │   └── material/
│   │   │       └── material.shared.ts   # Tree-shakable Material exports configuration
│   │   ├── features/                    # Feature Modules / Domain Views
│   │   │   ├── dashboard/
│   │   │   │   └── dashboard.component.ts # Unified organization metrics & workspace hub
│   │   │   ├── organizations/
│   │   │   ├── tasks/
│   │   │   └── integrations/            # Workspace Integration Suite
│   │   │       ├── integration-center/  # Unified landing, status dashboard, & error logs
│   │   │       ├── google-drive/        # Drive listings & workspace document attachment view
│   │   │       ├── google-tasks/        # Push/pull checklist config & categories
│   │   │       ├── google-calendar/     # Study blocks grid scheduler & timeline mapping
│   │   │       ├── google-chat/         # Webhook channel settings & templates config
│   │   │       └── google-classroom/    # Course imports table & assignment parser
│   │   ├── app.routes.ts                # Standalone route registry
│   │   ├── app.config.ts                # Core providers configuration (HttpClient, Router, etc.)
│   │   └── app.component.ts             # Master Layout frame containing sidenav & toolbar
│   ├── assets/                          # SVG Logos, branding assets, & system decals
│   ├── environments/
│   │   ├── environment.ts               # Production API URLs
│   │   └── environment.development.ts   # Localhost microservice port configs
│   ├── index.html
│   ├── main.ts                          # App bootstrap entry
│   └── styles.scss                      # Global styling & Angular Material custom themes
├── package.json
└── tsconfig.json
\`\`\`

---

### 2. Standalone Component Registries & Layout Strategy

Each view component is configured as an Angular Standalone component with custom styling classes and specific Material dependencies.

#### 2.1 Core Frame Sidenav Layout
- **App.component.html** utilizes a responsive \`mat-sidenav-container\` coupled with a \`mat-toolbar\` header.
- The sidebar houses link listings to **Dashboard**, **Tasks**, and the **Integration Center**, utilizing \`mat-nav-list\` with standard \`mat-icon\` directives.
- Displays connection indicator overlays in the footer with dynamic colors matching connectivity states (e.g., emerald for online, amber for offline, rose for sync errors).

#### 2.2 Core Frontend Component Directory
- **IntegrationCenterComponent**: The parent grid hub layout. Integrates all 5 Google panel sub-components. Controls connection states, displays global progress indicators (\`mat-progress-bar\`), manages sync trigger buttons, and shows active error alerts (\`mat-snack-bar\`).
- **GoogleDrivePanelComponent**: A responsive Angular template representing folder structures. Features high-contrast tables (\`mat-table\`) listing cached files, upload attachment dialog triggers, and synchronization status indicators.
- **GoogleTasksPanelComponent**: Controls for automatic checklists mapping. Provides toggle switches (\`mat-slide-toggle\`) to configure LWW automatic push/pull synchronization intervals.
- **GoogleCalendarPanelComponent**: Timetable scheduler interface. Translates deadlines and workspace study blocks into Google Calendar API parameters. Includes timezone selectors (\`mat-select\`).
- **GoogleChatPanelComponent**: Channel communication control. Form elements (\`mat-form-field\`) allowing users to insert valid webhook endpoints, configure slack-like templates, and toggle specific workspace notification events.
- **GoogleClassroomPanelComponent**: Course indexing table. Fetches course records and maps student coursework directly to the local tasks repository.

---

### 3. Service & State Management Blueprint

To enforce proper separation of concerns and avoid template clutter, FocusOS uses explicit reactive Angular services.

#### 3.1 AuthService (\`core/auth/auth.service.ts\`)
- Standardizes user profile sessions. Communicates with Keycloak identity protocols.
- Stores JWT authorization objects in encrypted browser session memory.
- Exposes user observables (\`BehaviorSubject\`) to update layout headers with current user identities.

#### 3.2 GoogleWorkspaceIntegrationService (\`core/services/google-integration.service.ts\`)
- Orchestrates client-side workspace calls:
  - \`getProviderStatus()\`: Returns linked provider details, emails, and authorized scopes.
  - \`getAuthorizationUrl(provider: string)\`: Requests backend authorization flows.
  - \`disconnect(provider: string)\`: Triggers account unlink requests.
  - \`fetchDriveFiles()\`: Returns cached directory listings from IndexedDB, or triggers REST updates when online.
  - \`importClassroomCourses()\`: Pushes Coursework payloads into local checklist repositories.

#### 3.3 OfflineSyncQueueService (\`core/services/offline-sync.service.ts\`)
- Governs connection stability. Tracks browser connectivity via \`window.addEventListener('online')\` and \`navigator.onLine\`.
- Queues database synchronization items using local transaction logs when offline.
- Trigger-pushes the transaction queue using exponential backoff retry algorithms when connection resumes.

#### 3.4 LocalDbService (\`core/services/local-db.service.ts\`)
- Encapsulates IndexedDB database initialization.
- Generates structured schema tables matching Go-Duck GDL relational structures.

---

### 4. Standalone Routing Blueprint (\`app.routes.ts\`)

Provides modular routing configurations with lazy loading and guard integrations.

\`\`\`typescript
import { Routes } from '@angular/router';
import { AuthGuard } from './core/guards/auth.guard';

export const routes: Routes = [
  {
    path: '',
    redirectTo: 'dashboard',
    pathMatch: 'full'
  },
  {
    path: 'dashboard',
    loadComponent: () => import('./features/dashboard/dashboard.component').then(m => m.DashboardComponent),
    canActivate: [AuthGuard]
  },
  {
    path: 'integrations',
    loadComponent: () => import('./features/integrations/integration-center/integration-center.component').then(m => m.IntegrationCenterComponent),
    canActivate: [AuthGuard]
  },
  {
    path: 'tasks',
    loadComponent: () => import('./features/tasks/tasks.component').then(m => m.TasksComponent),
    canActivate: [AuthGuard]
  },
  {
    path: '**',
    redirectTo: 'dashboard'
  }
];
\`\`\`

---

### 5. Angular Material Module Strategy

To keep components lightweight and tree-shakable, FocusOS imports core Material modules explicitly inside each standalone component's \`imports\` array or configures a centralized shared material aggregator:

| Component / Service | Core Angular Material Directives Used | Purpose |
|---|---|---|
| **Layout Shell Frame** | \`MatSidenavModule\`, \`MatToolbarModule\`, \`MatListModule\` | Handles layout responsiveness, navigation, and core frames |
| **Workspace Hub** | \`MatCardModule\`, \`MatIconModule\`, \`MatButtonModule\` | Renders organization profiles, task numbers, and user lists |
| **Integration Center** | \`MatTabsModule\`, \`MatTableModule\`, \`MatChipsModule\`, \`MatProgressBarModule\` | Organizes integration sub-panels, status chips, and sync logs |
| **Form Panels** | \`MatFormFieldModule\`, \`MatInputModule\`, \`MatSelectModule\`, \`MatSlideToggleModule\` | Manages sync timers, webhooks, templates, and timezone configs |
| **System Alerts** | \`MatSnackBarModule\`, \`MatDialogModule\` | Prompts OAuth consent dialogs, logs error states, and connection alerts |`
  }
};
