# BantuSave Governance Model Refinement — Specification

## 1. Problem

The existing BantuSave application conflates two distinct levels of authorization:

1. **Global system role** (stored on `users.role`): MEMBER / GROUP_ADMIN / TREASURER / PLATFORM_ADMIN
2. **Group-scoped role** (stored on `group_members.role_in_group`): reuses the same `UserRole` enum including TREASURER and GROUP_ADMIN

The product model now requires a cleaner two-tier role system and a formal leadership-change workflow:

- Global roles are reduced to: **MEMBER** and **PLATFORM_ADMIN** only.
- Group-level roles are reduced to: **GROUP_LEADER** (user-facing label) and **MEMBER**.
- There is no permanent TREASURER role — Group Leader absorbs those duties.
- Leadership change must go through a formal request/review workflow mediated by Platform Admin.
- Group leadership must remain **scoped to GroupMember**, never to the User record.

## 2. Users

| Role | Concern |
|---|---|
| Newly registered user | Onboards as global MEMBER. Can create groups (becomes Group Leader of the new group) or join existing groups (as MEMBER pending review). |
| Group Leader | Day-to-day group admin: member management, loan approvals, rules, treasury oversight within *their* group only. |
| Ordinary Group Member | Contributes, borrows, repays, views group info and rules; sees who the Group Leader is; can report/request leadership change via structured path. |
| Platform Admin | Platform-wide support: overview, audit, user/group suspension, leadership-change adjudication. Does **not** normally approve village loans or change group rules directly. |

## 3. Goals

1. Decouple global vs group-scoped roles so a user can be Group Leader in one group and MEMBER in another, while remaining a global MEMBER.
2. Replace user-facing "Group Admin" / "Treasurer" terminology with "Group Leader" and "Member", **without** breaking existing GROUP_ADMIN database values (backward-compatible internal mapping).
3. Remove TREASURER from active group workflows; preserve for historical data only.
4. Add a lightweight leadership-change request model: PENDING → APPROVED/REJECTED/CANCELLED, mediated by Platform Admin, atomic transaction at approval time.
5. Group creation flow already assigns GROUP_ADMIN to the creator — preserve this mechanism (it already correctly scopes leadership to GroupMember).
6. Group join flow: existing flow auto-activates new members; adjust to require Group Leader approval (PENDING → ACTIVE) unless the requester is Platform Admin or the group is explicitly open-join.
7. Loan authorization: only the Group Leader (and Platform Admin as support override) may approve/reject loans; PLATFORM_ADMIN must not automatically become normal group decision-maker for every group.
8. Audit: every role change, leadership request (create/approve/reject/cancel), member status change, and rule change is recorded via the **existing** `AuditService`.
9. Notifications: relevant events dispatch via the **existing** `NotificationService`.
10. All existing tests continue to pass; add tests covering the new requirements.
11. Backend tests, route list, migrate status clean; frontend lint, typecheck, build clean.

## 4. Non-Goals

- Do NOT implement Stellar / Soroban / any blockchain integration.
- Do NOT implement a full voting/quorum system now; keep clean boundaries so it can be added later.
- Do NOT rename database enums via migration unless strictly necessary; prefer API-layer mapping.
- Do NOT restructure the ledger, loan calculation logic, contribution logic, or auth flow.
- Do NOT redesign the UI layout; only change labels, role options, and add the leadership-change action + admin review flows.
- Do NOT create duplicate audit/notification/ledger services or duplicate tables.

## 5. Functional Requirements

### 5.1 Roles & Presentation Layer Mapping

**Internal enum (preserved for backward compatibility):**
```
UserRole: MEMBER | GROUP_ADMIN | TREASURER | PLATFORM_ADMIN
```

**Presentation-layer mapping (API response → frontend):**
| Internal | User-facing label | Valid group-scoped role? | Valid global role? |
|---|---|---|---|
| MEMBER | Member | Yes | Yes |
| GROUP_ADMIN | **Group Leader** | Yes (only valid active group-leader role internally) | No — never stored on `users.role` going forward |
| TREASURER | **(hidden from new creation; historical records treated as "Group Leader" equivalent for auth check during transition)** | No — reject new assignments | No |
| PLATFORM_ADMIN | Platform Admin | No — reject group-level assignment | Yes |

Backend enforcement on `updateMember` (GroupGovernanceController):
- New `role_in_group` MUST be one of: `MEMBER`, `GROUP_ADMIN`.
- `TREASURER` and `PLATFORM_ADMIN` MUST be rejected at the group level with a 422.

### 5.2 User Model — Group-Leader Detection

`User::isGroupAdmin($groupId)` (already exists) currently accepts both GROUP_ADMIN and TREASURER. Keep this signature but rename/add an alias for clarity:

- Keep `isGroupAdmin($groupId)` as the low-level helper (existing tests depend on it).
- Add `isGroupLeader($groupId): bool` as the primary semantically-named method (delegates to `isGroupAdmin`, matching the new terminology).
- No behavior change to the TREASURER auth check yet (historical data must still work). TREASURER will only not be **assignable** anymore.

### 5.3 Group Creator Becomes Group Leader

Already implemented in `GroupController@store` (creator added as GROUP_ADMIN via GroupMember). Requirements:

- **Preserve this mechanism.**
- Add an audit action `GROUP_LEADER_ASSIGNED` (via AuditService) when the creator GroupMember is created.
- Ensure the creator's global role remains MEMBER (it already does — no change needed, but test it explicitly).

### 5.4 Group Join — Pending Approval by Default

Current `GroupGovernanceController@join` auto-activates members (`status=ACTIVE`, `approved_at=now`). Change the default for non-admin joiners to:

- `status = PENDING`
- `approved_at = null`
- `approved_by_id = null`

Then the Group Leader (or Platform Admin) can approve via `updateMember` setting `status=ACTIVE` (with `approved_at` and `approved_by_id` filled).

Keep Platform Admin ability to force-activate for support.

### 5.5 Member Management (Group Leader)

Reuse `GroupGovernanceController@updateMember`. Extend it so:

- Only GROUP_ADMIN / PLATFORM_ADMIN may call it (already enforced).
- Add specific validation for status transitions:
  - PENDING → ACTIVE (approval): sets `approved_at = now()`, `approved_by_id = actor`
  - ACTIVE → SUSPENDED: allowed
  - ACTIVE → REMOVED: allowed
  - Any status → LEFT: member-initiated (leave-group endpoint can reuse this for now)
- Audit each change (already done via `memberStatusChanged` / `memberRoleChanged`).
- Dispatch notification on member approved / rejected / suspended / removed via NotificationService (add new methods if needed, reusing the `notify()` core).

### 5.6 Loan Authorization

`LoanPolicy@approve` / `@reject` and `LoanController@approve/@reject` currently accept both `isPlatformAdmin()` and `isGroupAdmin()`. Requirements:

- Keep `isGroupAdmin()` check → this becomes "Group Leader" effectively.
- Keep Platform Admin override as **support override only**. Do not add Platform Admin to every group's normal UI for loan approval.
- Frontend loan-approve UI only shows approve/reject buttons if the viewer is the group's Group Leader (not merely PLATFORM_ADMIN global role — Platform Admin will still be able to act via the admin dashboard or direct API if genuinely required for support).

### 5.7 Leadership-Change Request Workflow

**New model: `LeadershipChangeRequest`** (smallest new table; no existing model fits cleanly):

| Column | Type | Notes |
|---|---|---|
| id | uuid PK | |
| group_id | uuid FK groups | |
| current_leader_id | uuid FK users | the Group Leader at request time |
| proposed_new_leader_id | uuid FK users | |
| reason | text | |
| requested_by_id | uuid FK users | |
| status | string enum | PENDING / APPROVED / REJECTED / CANCELLED |
| review_notes | text nullable | |
| reviewed_by_id | uuid FK users nullable | Platform Admin who decided |
| reviewed_at | timestamp nullable | |
| created_at / updated_at | timestamps | |

Statuses: `PENDING`, `APPROVED`, `REJECTED`, `CANCELLED`.

**API endpoints (extend existing routes):**

| Method | Path | Purpose | Auth |
|---|---|---|---|
| GET | `/groups/{group}/leadership` | Get current leader info + any pending requests | Group member or Platform Admin |
| POST | `/groups/{group}/leadership/requests` | Create a leadership-change request (by current leader to step down, or by member via support path) | Active group member |
| GET | `/groups/{group}/leadership/requests` | List requests for a group | Group Leader or Platform Admin |
| POST | `/admin/leadership-requests/{request}/approve` | Approve + atomically swap leader | Platform Admin only |
| POST | `/admin/leadership-requests/{request}/reject` | Reject request with notes | Platform Admin only |
| POST | `/groups/{group}/leadership/requests/{request}/cancel` | Cancel pending request (by requester, or Group Leader if it's their own step-down) | Author |

**Approval (atomic DB transaction):**

1. Lock group membership rows for `group_id`.
2. Validate:
   - Current leader is still GROUP_ADMIN + ACTIVE in that group.
   - Proposed new leader is a MEMBER + ACTIVE of that group (not suspended/removed/left).
   - Proposed ≠ current.
   - Request status = PENDING.
3. Demote current leader: set `role_in_group = MEMBER` on their GroupMember.
4. Promote proposed leader: set `role_in_group = GROUP_ADMIN` on their GroupMember.
5. Mark request APPROVED, set `reviewed_by_id`, `reviewed_at`.
6. Audit:
   - `GROUP_LEADER_CHANGED` with old_leader, new_leader metadata.
   - Also call `memberRoleChanged` for each member's role change (keeps existing audit consistency).
7. Notify:
   - Old leader: "You are no longer Group Leader of X"
   - New leader: "You are now the Group Leader of X"
   - Group members (announcement): "Y has become the new Group Leader"
8. COMMIT. On any failure, ROLLBACK.

### 5.8 Group Rules

`GroupGovernanceController@updateRules` is correct. Extend the audit action mapping:

- Existing `GROUP_RULE_CHANGED` action is fine.
- Add a `GROUP_RULE_UPDATED` higher-level wrapper only if helpful (not required).
- **Preserve the rule snapshot behavior for loans**: loan terms are recalculated at approval time from active rules. This is already done in `LoanController@approve` — no change.

### 5.9 Platform Admin Boundaries

Platform Admin CAN:
- View platform overview, users, groups, transactions, audit logs (existing routes).
- Review and approve/reject leadership-change requests.
- Force-activate pending members for support.
- Suspend users/groups for platform-policy reasons (existing suspend pattern in member status).

Platform Admin SHOULD NOT (product boundary, not hard auth block in every case — but UI must not surface ordinary-decision controls):
- Be the normal approver of every village loan (auth override is preserved for genuine support).
- Change group rules without a support/administrative reason.
- Be assignable as a group-level role (already blocked by updateMember validation; ensure it stays blocked).

### 5.10 TREASURER Handling

- Keep `TREASURER` in `UserRole` enum (backward compat — historical records exist).
- TREASURER records in `group_members.role_in_group`: they continue to satisfy `isGroupAdmin()` → `isGroupLeader()` check (so existing treasurer users keep working during transition).
- **Block new TREASURER assignments** in `GroupGovernanceController@updateMember` validation rule list and in frontend role dropdown.
- UI: do not show "Treasurer" as a user-facing label. When rendering a historical TREASURER role, present it as "Group Leader" (or legacy badge if helpful, but requirement says remove "Treasurer" from normal workflows → treat as Group Leader in presentation, document the compat).
- Never create new TREASURER users/groups going forward.

### 5.11 Audit Events (existing AuditService — extend)

Add new methods to AuditService:
- `groupLeaderAssigned(memberId, groupId, userId, actor?)` → `GROUP_LEADER_ASSIGNED`
- `groupLeaderChangeRequested(requestId, groupId, metadata, actor?)` → `GROUP_LEADER_CHANGE_REQUESTED`
- `groupLeaderChanged(requestId, groupId, oldUserId, newUserId, actor?)` → `GROUP_LEADER_CHANGED`
- `groupLeaderChangeRejected(requestId, groupId, actor?)` → `GROUP_LEADER_CHANGE_REJECTED`
- `memberApproved(memberId, groupId, userId, actor?)` → `MEMBER_APPROVED`
- `memberSuspended(memberId, groupId, userId, actor?)` → `MEMBER_SUSPENDED`
- `memberRemoved(memberId, groupId, userId, actor?)` → `MEMBER_REMOVED`
- `groupRuleUpdated(ruleId, groupId, field, old, new, actor?)` → alias to existing `groupRuleChanged` (action name updated or keep both)

Existing actions preserved.

### 5.12 Notifications (existing NotificationService — extend)

New notification types in `NotificationType` enum:
- `MEMBER_APPROVED`
- `MEMBER_REJECTED`
- `LEADERSHIP_CHANGE_REQUESTED`
- `LEADERSHIP_CHANGE_APPROVED`
- `LEADERSHIP_CHANGE_REJECTED`
- `GROUP_LEADER_ASSIGNED`
- `GROUP_LEADER_REMOVED`

New NotificationService methods:
- `memberApproved(GroupMember $member)`
- `memberRejected(GroupMember $member, string $reason)` — note: if we don't have separate reject path, we can fold into status change
- `leadershipChangeRequested(LeadershipChangeRequest $request)`
- `leadershipChangeApproved(LeadershipChangeRequest $request)`
- `leadershipChangeRejected(LeadershipChangeRequest $request, string $reason)`
- `becameGroupLeader(GroupMember $member)`
- `lostGroupLeaderRole(GroupMember $member)`

All reuse the existing `notify()` helper.

### 5.13 API Changes (routes/api.php — additive + small validation adjustments)

Add to authenticated group routes:
```
GET  /groups/{group}/leadership
POST /groups/{group}/leadership/requests
GET  /groups/{group}/leadership/requests
POST /groups/{group}/leadership/requests/{request}/cancel
```

Add to admin-prefixed (middleware('admin')) routes:
```
GET  /admin/leadership-requests
POST /admin/leadership-requests/{request}/approve
POST /admin/leadership-requests/{request}/reject
```

Extend `GroupGovernanceController` with the leadership endpoints, and `AdminController` with the admin review endpoints.

### 5.14 Frontend Changes

**Terminology mapping (frontend):**
- All user-facing "Group Admin" → "Group Leader"
- All user-facing "Treasurer" → removed from active flows; map any API-returned TREASURER on member list to display "Group Leader (legacy)" or just "Group Leader"

**Files:**
- `src/types/index.ts`: keep `UserRole` as-is (backend still returns them), but add/use presentation helpers.
- `src/lib/api/services.ts` groupService:
  - add `getLeadership(groupId)`
  - add `createLeadershipRequest(groupId, {newLeaderUserId, reason})`
  - add `cancelLeadershipRequest(groupId, requestId)`
- `src/lib/api/services.ts` adminService:
  - add `getLeadershipRequests(params?)`
  - add `approveLeadershipRequest(requestId)`
  - add `rejectLeadershipRequest(requestId, reason)`
- `src/app/(dashboard)/groups/[id]/page.tsx`:
  - Governance tab shows "Leadership" section with current Group Leader name.
  - If current user is Group Leader → show button: "Request Leadership Change" → open modal to pick another active member + enter reason.
  - Member management role dropdown: remove TREASURER option; rename GROUP_ADMIN option from "Group Admin" → "Group Leader".
  - Governance & Admin tab only shown when `canManageGroup` (Group Leader + Platform Admin). **Show Leadership section to all members (read-only)**, but show actions only to Group Leader / Platform Admin.
- `src/app/(dashboard)/admin/` pages: add leadership-requests list view (reuse existing cards/tables).
- `src/app/(dashboard)/admin/users/page.tsx`: role filter/dropdown — TREASURER hidden from new assignments, kept for existing records only.

### 5.15 Database Migration

One new migration: create `leadership_change_requests` table (see §5.7 schema). No enum renames. No changes to existing `group_members.role_in_group` column type.

## 6. Non-Functional Requirements

1. **Backward compatibility**: existing GROUP_ADMIN and TREASURER `group_members` rows continue to work for authorization (`isGroupAdmin` returns true). New assignments only allow MEMBER / GROUP_ADMIN at group level.
2. **Atomicity**: all multi-step writes (leadership approval, member approval + audit + notification) run in DB transactions.
3. **Security**: all new endpoints authorized via existing `auth:sanctum` + `admin` middleware where needed, plus per-entity policy checks.
4. **Performance**: new queries use indexed FK columns; do not introduce N+1 queries in the group detail view.
5. **Testability**: design services so leadership swap can be unit/integration tested with RefreshDatabase (existing pattern).
6. **Clean service boundaries**: leadership-change logic lives in a dedicated `LeadershipService` (calls GroupMember updates, AuditService, NotificationService, wrapped in DB::transaction) so future voting can swap the approval path without rewriting controllers.

## 7. Constraints, Dependencies, Assumptions

- **Constraints**:
  - Laravel 13, Next.js (as-is version in repo), Sanctum, Eloquent, MySQL/sqlite testing.
  - No database enum renames (spec explicitly forbids risky migrations).
  - TREASURER cannot be assigned but can be read.
  - PLATFORM_ADMIN cannot be assigned as group role.
- **Dependencies**:
  - Existing `AuditService`, `NotificationService`, `GroupGovernanceController`, `AdminController`, `GroupMember`, `Group`, `User`.
  - Existing factories: `UserFactory`, `GroupFactory`.
- **Assumptions**:
  - Only one Group Leader per group is enforced at transaction time (during approval — demote old + promote new atomically). If multiple GROUP_ADMIN rows exist for a group (legacy data), leadership-change approval explicitly targets one "current leader" from the request record.
  - Group join PENDING status is the new default. Existing auto-joined members with ACTIVE status remain unchanged.
  - Platform Admin UI for loan approval is not shown by default; existing API auth override remains for support cases.

## 8. Open Questions

None at specification time. Any ambiguities resolved via smallest-change principle and existing code patterns.

---

## 9. Acceptance Criteria

### Rule (objectively verifiable)

| ID | Rule | Evidence Source |
|---|---|---|
| AC-1 | Group creator's GroupMember row has `role_in_group = GROUP_ADMIN`; `users.role` remains MEMBER; audit record `GROUP_LEADER_ASSIGNED` exists. | Feature test + DB assert |
| AC-2 | User Grace (global MEMBER) is Group Leader in Group A, MEMBER in Group B; `isGroupLeader(A)=true`, `isGroupLeader(B)=false`; `isPlatformAdmin=false`. | Unit test on User model |
| AC-3 | `updateMember` rejects role_in_group values TREASURER, PLATFORM_ADMIN with 422; accepts MEMBER, GROUP_ADMIN. | HTTP test |
| AC-4 | New member join via group_code results in status=PENDING, approved_at=null; subsequent updateMember to ACTIVE by Group Leader sets approved_at + approved_by_id and dispatches MEMBER_APPROVED notification. | Feature test, notification count assert |
| AC-5 | Group Leader can approve/reject/suspend/remove members; ordinary MEMBER gets 403 on updateMember. | HTTP tests |
| AC-6 | Group Leader CAN approve/reject pending loans; Platform Admin API can still approve (override); ordinary group member gets 403 on loan approve/reject. | Feature tests |
| AC-7 | Rule change POST /groups/{g}/rules does not modify terms of existing APPROVED/ACTIVE loans; only new approvals pick up new rules. | Feature test: create loan → change rule → check loan unchanged |
| AC-8 | `POST /groups/{g}/leadership/requests` creates PENDING LeadershipChangeRequest; `GROUP_LEADER_CHANGE_REQUESTED` audit + `LEADERSHIP_CHANGE_REQUESTED` notification created; current leader still GROUP_ADMIN. | HTTP + DB test |
| AC-9 | `POST /admin/leadership-requests/{r}/approve` by Platform Admin atomically demotes old leader, promotes new, writes APPROVED, creates GROUP_LEADER_CHANGED audit, notifies both; normal MEMBER gets 403. | Feature test + transaction failure injection if possible |
| AC-10 | `POST /admin/leadership-requests/{r}/reject` marks REJECTED, stores review_notes, audits GROUP_LEADER_CHANGE_REJECTED; no role changes. | Feature test |
| AC-11 | Approval fails if proposed leader is not ACTIVE member of the group (suspended/removed/left → 422); no changes persisted. | Feature test |
| AC-12 | Approval fails if proposed == current; no changes persisted. | Feature test |
| AC-13 | After approval, exactly one GroupMember in the group has role_in_group = GROUP_ADMIN (the new leader). | Count assert |
| AC-14 | Approval fails (transaction rolled back) if notification/audit write fails inside transaction. | Mock failure or constraint violation test |
| AC-15 | Group Leader in Group X gets 403 when attempting to manage members/rules of Group Y. | Feature test |
| AC-16 | TREASURER option not present in frontend member-management role dropdown; TREASURER not accepted as new assignment via API. | Frontend inspection + HTTP test |
| AC-17 | Frontend labels: every visible "Group Admin" → "Group Leader"; "Treasurer" absent from normal workflows (members list, role select, badges). | Code grep of rendered strings + manual review |
| AC-18 | `/groups/{g}/leadership` returns current leader info to any group member; includes pending requests for Group Leader / Platform Admin. | HTTP tests |
| AC-19 | Admin page can list all leadership requests; route requires admin middleware; normal user gets 403. | HTTP tests |
| AC-20 | All **existing** tests pass: `php artisan test`. | Command run output |
| AC-21 | Frontend: `npm run lint` passes; `npm run typecheck` passes; `npm run build` passes. | Command run output |
| AC-22 | Backend: `php artisan route:list` returns without error; `php artisan migrate:status` clean (Pending migrations count is 0 or the newly added one that was run). | Command run output |

### Rubric (evaluative; pass threshold given)

| ID | Dimension | Scale | Low | Mid | High | Threshold | Evidence |
|---|---|---|---|---|---|---|---|
| AR-1 | Service boundary cleanliness: leadership swap logic is centralized in single service call (LeadershipService@approveRequest) rather than duplicated across controllers | 0-2 | Logic scattered in controllers with raw DB writes | Service exists but controllers duplicate some checks | Single atomic `approveRequest()` wraps transaction + audit + notify; controllers thin | ≥2 | Code inspection of `LeadershipService` and controllers |
| AR-2 | Backward-compat safety: TREASURER existing rows still satisfy isGroupLeader/isGroupAdmin; no data loss, no silent migration that drops old values | 0-2 | TREASURER broken or deleted | Reads work but new assignment not blocked | Existing records preserved, reads work, assignment blocked with message | ≥2 | Unit tests + manual code path |
| AR-3 | Terminology consistency across UI labels, badge text, modal titles, confirm buttons, toast messages | 0-2 | Mixed terminology throughout | Most strings updated | Zero occurrences of user-facing "Group Admin" / "Treasurer" outside debug data | ≥2 | Grep through src/**/*.tsx for strings, excluding comment-only lines |
| AR-4 | Test coverage density for new rules (see AC list — at least 20 distinct test cases implemented and passing) | 0-2 | <10 cases | 10-19 cases | ≥20 cases all passing | ≥2 | phpunit test list + counts |
