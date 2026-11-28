# BantuSave Governance Refinement — Implementation Tasks

Maps every Acceptance Criterion from `spec.md` to concrete implementation work. Priority: **high** > medium > low. Dependency order is sequential unless explicitly marked parallel-safe.

---

## Task 1: Backend — Enum / Terminology Refinements + User Helper Methods

**Status**: pending
**Priority**: high
**Depends on**: none
**ACs covered**: AC-2, AC-3, AC-16, AR-2

### Work

1. **`backend/app/Enums/UserRole.php`**
   - Keep all 4 enum cases (MEMBER, GROUP_ADMIN, TREASURER, PLATFORM_ADMIN). Do NOT remove cases.
   - Update `label()` method:
     - `GROUP_ADMIN` → label `'Group Leader'` (user-facing; internal value remains `GROUP_ADMIN`)
     - `TREASURER` → label `'Group Leader (legacy)'` or keep as-is only if existing tests assert exact string; **decision**: use `'Group Leader (legacy)'` so presentation hides TREASURER without breaking existing code that still reads it.

2. **`backend/app/Enums/NotificationType.php`**
   - Add new cases for §5.12:
     ```
     MEMBER_APPROVED
     MEMBER_REJECTED
     LEADERSHIP_CHANGE_REQUESTED
     LEADERSHIP_CHANGE_APPROVED
     LEADERSHIP_CHANGE_REJECTED
     GROUP_LEADER_ASSIGNED
     GROUP_LEADER_REMOVED
     ```

3. **`backend/app/Models/User.php`**
   - Add `isGroupLeader(string $groupId): bool` method: delegates to `isGroupAdmin($groupId)` (same behavior, new semantic name).
   - Optionally deprecate `isGroupAdmin` PHPDoc (no removal).

### Test Requirements (Task-local)

- **rule T1-1**: `UserRole::GROUP_ADMIN->label()` returns `'Group Leader'` exactly. Unit test on enum.
- **rule T1-2**: `UserRole::TREASURER->label()` does NOT return `'Treasurer'` as a visible active label (returns legacy-compat string). Unit test.
- **rule T1-3**: `$user->isGroupLeader($g->id)` returns true for GROUP_ADMIN and TREASURER membership (backward compat — AR-2). Unit test.
- **rubric T1-4**: No TREASURER removal from enum cases, no DB migration renames attempted here. (0-2, pass ≥2)

---

## Task 2: Backend — AuditService + NotificationService Extensions

**Status**: pending
**Priority**: high
**Depends on**: Task 1 (new NotificationType cases)
**ACs covered**: AC-1, AC-8, AC-9, AC-10, AR-1

### Work

4. **`backend/app/Services/AuditService.php`** — add methods per §5.11:
   - `groupLeaderAssigned(memberId, groupId, userId, actor?): AuditLog` → action `GROUP_LEADER_ASSIGNED`
   - `groupLeaderChangeRequested(requestId, groupId, metadata, actor?): AuditLog` → action `GROUP_LEADER_CHANGE_REQUESTED`
   - `groupLeaderChanged(requestId, groupId, oldUserId, newUserId, actor?): AuditLog` → action `GROUP_LEADER_CHANGED`
   - `groupLeaderChangeRejected(requestId, groupId, actor?): AuditLog` → action `GROUP_LEADER_CHANGE_REJECTED`
   - `memberApproved(memberId, groupId, userId, actor?): AuditLog` → action `MEMBER_APPROVED`
   - `memberSuspended(memberId, groupId, userId, actor?): AuditLog` → action `MEMBER_SUSPENDED`
   - `memberRemoved(memberId, groupId, userId, actor?): AuditLog` → action `MEMBER_REMOVED`
   - `groupRuleUpdated(...)` — alias to existing `groupRuleChanged` (same method body, action name `GROUP_RULE_UPDATED` instead of or in addition to old action; preserve existing action so existing tests don't break). **Decision**: keep old `GROUP_RULE_CHANGED` action; add new method that logs both or just logs with same action. To avoid test breakage, keep the action string identical and just add a `groupRuleUpdated()` convenience alias.

5. **`backend/app/Services/NotificationService.php`** — add methods per §5.12, reusing `notify()`:
   - `memberApproved(GroupMember $member)` → NotificationType::MEMBER_APPROVED
   - `memberRejected(GroupMember $member, string $reason)` → NotificationType::MEMBER_REJECTED (for when PENDING → REMOVED means rejected)
   - `leadershipChangeRequested(LeadershipChangeRequest $request)` → NotificationType::LEADERSHIP_CHANGE_REQUESTED (notify Platform Admins + current Group Leader)
   - `leadershipChangeApproved(LeadershipChangeRequest $request)` → NotificationType::LEADERSHIP_CHANGE_APPROVED
   - `leadershipChangeRejected(LeadershipChangeRequest $request, string $reason)` → NotificationType::LEADERSHIP_CHANGE_REJECTED
   - `becameGroupLeader(GroupMember $member)` → NotificationType::GROUP_LEADER_ASSIGNED
   - `lostGroupLeaderRole(GroupMember $member)` → NotificationType::GROUP_LEADER_REMOVED
   - For `leadershipChangeRequested`, also iterate all users with global PLATFORM_ADMIN role and notify each one.

### Test Requirements

- **rule T2-1**: Calling `AuditService::groupLeaderAssigned()` persists an `AuditLog` with action = `GROUP_LEADER_ASSIGNED` and correct group/user/member IDs. Feature test with DB assert.
- **rule T2-2**: Calling `NotificationService::memberApproved()` creates a Notification row with type `MEMBER_APPROVED` for the correct user + group. Feature test.
- **rubric T2-3**: All new services call existing `log()` / `notify()` bases (no duplicated persistence logic). (0-2, pass ≥2)

---

## Task 3: Backend — DB Migration + LeadershipChangeRequest Model

**Status**: pending
**Priority**: high
**Depends on**: none (parallel-safe with T1, T2)
**ACs covered**: AC-8, AC-9, AC-10, AC-11, AC-12, AC-13, AC-14

### Work

6. **New migration `backend/database/migrations/YYYY_MM_DD_HHMMSS_create_leadership_change_requests_table.php`** (use current timestamp) with schema from spec §5.7 plus FK indexes. Use UUIDs matching the existing pattern. Status stored as `string` with check via enum in model casts, not DB enum (avoids enum rename risk).

7. **New model `backend/app/Models/LeadershipChangeRequest.php`**:
   - `HasFactory`, `HasUuids`
   - `$fillable`: group_id, current_leader_id, proposed_new_leader_id, reason, requested_by_id, status, review_notes, reviewed_by_id, reviewed_at
   - `$casts`: status as new enum `LeadershipChangeRequestStatus` (see below)
   - Relations: `group()`, `currentLeader()`, `proposedNewLeader()`, `requestedBy()`, `reviewedBy()`

8. **New enum `backend/app/Enums/LeadershipChangeRequestStatus.php`**:
   - Cases: `PENDING`, `APPROVED`, `REJECTED`, `CANCELLED`
   - Simple `label()` optional.

### Test Requirements

- **rule T3-1**: `migrate:fresh` succeeds; `Schema::hasTable('leadership_change_requests')` true. Test setup assertion.
- **rule T3-2**: Model `LeadershipChangeRequest::create(...)` with valid UUIDs + status PENDING saves correctly. Feature test.
- **rule T3-3**: Status cast returns enum instance. Unit test.

---

## Task 4: Backend — LeadershipService (Atomic Swap Logic)

**Status**: pending
**Priority**: high
**Depends on**: Task 2 (AuditService, NotificationService methods), Task 3 (Model)
**ACs covered**: AC-9, AC-11, AC-12, AC-13, AC-14, AR-1

### Work

9. **New service `backend/app/Services/LeadershipService.php`**:
   - Constructor injects: `AuditService`, `NotificationService`
   - **`createRequest(Group $group, User $requestedBy, User $proposedNewLeader, string $reason): LeadershipChangeRequest`**
     - Validates: proposed ∈ active members (status ACTIVE, role_in_group MEMBER/GROUP_ADMIN but not current same person)
     - Creates PENDING request
     - Audits `GROUP_LEADER_CHANGE_REQUESTED`
     - Notifies via `leadershipChangeRequested()`
     - Returns request
   - **`approveRequest(LeadershipChangeRequest $request, User $platformAdmin, ?string $notes = null): LeadershipChangeRequest`**
     - Wraps entire body in `DB::transaction` with `lockForUpdate()` on group member rows
     - Validates per spec §5.7 step 2 (current still GROUP_ADMIN+ACTIVE, proposed ACTIVE MEMBER, proposed≠current, request=PENDING, etc.)
     - Demotes old leader → MEMBER, Promotes new → GROUP_ADMIN
     - Sets request status, reviewed_by_id, reviewed_at
     - Audits: `memberRoleChanged` ×2 + `groupLeaderChanged`
     - Notifies: `lostGroupLeaderRole`, `becameGroupLeader`, `leadershipChangeApproved`
     - Returns request
   - **`rejectRequest(LeadershipChangeRequest $request, User $platformAdmin, string $reason): LeadershipChangeRequest`**
     - Mark REJECTED, review_notes = reason, reviewed_by_id, reviewed_at
     - Audit `groupLeaderChangeRejected`
     - Notify `leadershipChangeRejected`
   - **`cancelRequest(LeadershipChangeRequest $request, User $actor): LeadershipChangeRequest`**
     - Only if status = PENDING and (actor is requestedBy or actor is current leader of that group)
     - Mark CANCELLED
   - Helper `getCurrentLeader(Group $group): ?GroupMember` — returns first (oldest) GROUP_ADMIN/TREASURER ACTIVE row; used by `createRequest` to set `current_leader_id` automatically (can be overridden but default is sensible).
   - Helper `validateProposedLeader(Group $group, User $user): void` — throws ValidationException/abort if user not active member, is suspended, etc. (reused by createRequest and approveRequest).

### Test Requirements

- **rule T4-1**: `createRequest` succeeds with valid active member; status=PENDING row + audit row created. Feature test.
- **rule T4-2**: `createRequest` aborts if proposed user has SUSPENDED/REMOVED/LEFT status or is not a member of the group. Feature test asserts 0 new rows.
- **rule T4-3**: `approveRequest` atomically swaps roles (old leader → MEMBER, new → GROUP_ADMIN) and marks request APPROVED. DB asserts.
- **rule T4-4**: After approveRequest, count of GROUP_ADMIN in group = 1 exactly.
- **rule T4-5**: `approveRequest` does nothing (rollback) when proposed is already leader (proposed = current).
- **rule T4-6**: Notification rows exist for old leader + new leader + leadership change approved after approveRequest.
- **rubric T4-7**: All DB writes per `approveRequest` are inside ONE `DB::transaction` call with pessimistic locks. Code inspection. (0-2, ≥2)

---

## Task 5: Backend — GroupController + GroupGovernanceController Adjustments

**Status**: pending
**Priority**: high
**Depends on**: Task 1, Task 2, Task 4 (LeadershipService created)
**ACs covered**: AC-1, AC-3, AC-4, AC-5, AC-18

### Work

10. **`backend/app/Http/Controllers/Api/V1/GroupController.php`**:
    - `store()`: after creating the creator's GROUP_ADMIN GroupMember, call `AuditService::groupLeaderAssigned(memberId, groupId, userId, actor)`.
    - Keep everything else identical.

11. **`backend/app/Http/Controllers/Api/V1/GroupGovernanceController.php`**:
    - **Constructor** — also inject `LeadershipService`.
    - **`join()`** — change default to PENDING status (no approved_at / approved_by_id) for non-admin users; if the requesting user is PLATFORM_ADMIN, keep ACTIVE behavior as now (support override).
    - **`updateMember()`** — extend:
      - Narrow role_in_group validation rule to `in:MEMBER,GROUP_ADMIN` (remove TREASURER, per AC-3). PLATFORM_ADMIN also rejected here (already rejected via separate check but also remove from in-list).
      - When status changes to ACTIVE (from PENDING), also set `approved_at = now()` and `approved_by_id = $user->id`. Call `AuditService::memberApproved()` and `NotificationService::memberApproved()`.
      - When status changes to SUSPENDED: call `AuditService::memberSuspended()`.
      - When status changes to REMOVED: call `AuditService::memberRemoved()`. If prior status was PENDING, treat as rejection and call `NotificationService::memberRejected($member, "Request rejected")`.
      - Wrap updates in a single DB transaction (already is — keep it).
    - **Add leadership endpoints** in this same controller (per reuse → extend policy):
      - `getLeadership(Request, Group): JsonResponse` — returns `{ current_leader: {...}, pending_requests: [...] }`. For ordinary members, only current leader; for Group Leader/Platform Admin, also pending requests.
      - `listLeadershipRequests(Request, Group): JsonResponse` — same view as above but paginated/list form. Only Group Leader / Platform Admin.
      - `createLeadershipRequest(Request, Group): JsonResponse` — validates newLeaderUserId + reason. Uses `LeadershipService::createRequest()`.
      - `cancelLeadershipRequest(Request, Group, LeadershipChangeRequest): JsonResponse` — `LeadershipService::cancelRequest()`.

### Test Requirements

- **rule T5-1**: Creating a group produces `GROUP_LEADER_ASSIGNED` audit row. Feature test DB assert.
- **rule T5-2**: Join via `POST /groups/join` by a regular user → status=PENDING, approved_at=null. DB assert.
- **rule T5-3**: Platform Admin joining → status=ACTIVE (support override preserved). Feature test.
- **rule T5-4**: Group Leader updating member status PENDING → ACTIVE sets approved_at and approved_by_id; MEMBER_APPROVED notification sent.
- **rule T5-5**: POST updateMember with role_in_group=TREASURER returns 422.
- **rule T5-6**: POST updateMember with role_in_group=PLATFORM_ADMIN returns 422.
- **rule T5-7**: GET `/groups/{g}/leadership` as a member returns 200 with current_leader info; ordinary member does NOT see pending_requests array length >0 even when pending exists.

---

## Task 6: Backend — Loan Policy/Controller Authorization Boundaries

**Status**: pending
**Priority**: medium
**Depends on**: Task 1 (isGroupLeader name defined)
**ACs covered**: AC-6, AC-23

### Work

12. **`backend/app/Policies/LoanPolicy.php`**:
    - No behavior change needed for `approve`/`reject` (both isGroupAdmin and isPlatformAdmin return true — preserves override).
    - **Add clarity via code comment** — isPlatformAdmin is SUPPORT OVERRIDE ONLY; UI will not show approve buttons to mere Platform Admins of other groups.
    - Keep repay logic identical.

13. **`backend/app/Http/Controllers/Api/V1/LoanController.php`**:
    - Same policy; no behavior change. Add PHPDoc documenting the support-override boundary.
    - In `index()`: non-Platform Admin user only sees their own loans AND loans where they are Group Leader. Current code only filters by `user_id`. **Extend** for Group Leader visibility — a Group Leader should see their group's pending loans too:
      ```php
      if (! $user->isPlatformAdmin()) {
          $leaderGroupIds = $user->groupMemberships()
              ->whereIn('role_in_group', [UserRole::GROUP_ADMIN->value, UserRole::TREASURER->value])
              ->pluck('group_id');
          $query->where(function ($q) use ($user, $leaderGroupIds) {
              $q->where('user_id', $user->id)
                ->orWhereIn('group_id', $leaderGroupIds);
          });
      }
      ```
      This ensures Group Leader CAN see group loans for approval, matching the UI requirement (AC-6 completeness).

### Test Requirements

- **rule T6-1**: Group Leader A queries loans index; result includes pending loans of Group A members (not just their own loans).
- **rule T6-2**: Group Member B (non-leader) queries loans index; result only contains loans where user_id=B.

---

## Task 7: Backend — AdminController + Routes for Leadership Review

**Status**: pending
**Priority**: high
**Depends on**: Task 4 (LeadershipService), Task 3 (Model)
**ACs covered**: AC-9, AC-10, AC-19, AC-20

### Work

14. **`routes/api.php`** — add routes:
    - Group routes (inside auth groups prefix):
      ```php
      Route::get('/{group}/leadership', [GroupGovernanceController::class, 'getLeadership'])->name('leadership.show');
      Route::get('/{group}/leadership/requests', [GroupGovernanceController::class, 'listLeadershipRequests'])->name('leadership.requests.index');
      Route::post('/{group}/leadership/requests', [GroupGovernanceController::class, 'createLeadershipRequest'])->name('leadership.requests.store');
      Route::post('/{group}/leadership/requests/{request}/cancel', [GroupGovernanceController::class, 'cancelLeadershipRequest'])->name('leadership.requests.cancel');
      ```
      (Add explicit model binding: resolve LeadershipChangeRequest by `{request}` → add `Route::model` in boot or use `resolveRouteBinding` via model UUID — should work with HasUuids.)
    - Admin routes (inside `prefix('admin') middleware('admin')`):
      ```php
      Route::get('/leadership-requests', [AdminController::class, 'leadershipRequests'])->name('leadership-requests.index');
      Route::post('/leadership-requests/{request}/approve', [AdminController::class, 'approveLeadershipRequest'])->name('leadership-requests.approve');
      Route::post('/leadership-requests/{request}/reject', [AdminController::class, 'rejectLeadershipRequest'])->name('leadership-requests.reject');
      ```

15. **`backend/app/Http/Controllers/Api/V1/AdminController.php`** — inject `LeadershipService` in constructor.
    - `leadershipRequests(Request)`: list paginated LeadershipChangeRequests with group/currentLeader/proposed relations, filter by status if given.
    - `approveLeadershipRequest(Request, LeadershipChangeRequest)`: call `LeadershipService::approveRequest`.
    - `rejectLeadershipRequest(Request, LeadershipChangeRequest)`: validate rejection_reason, call `LeadershipService::rejectRequest`.

### Test Requirements

- **rule T7-1**: `GET /api/v1/admin/leadership-requests` with Platform Admin → 200, paginated structure.
- **rule T7-2**: `POST /api/v1/admin/leadership-requests/{r}/approve` with MEMBER user → 403 (admin middleware).
- **rule T7-3**: `POST /api/v1/admin/leadership-requests/{r}/approve` with Platform Admin on valid PENDING → request.approved + roles swapped.
- **rule T7-4**: `POST /api/v1/admin/leadership-requests/{r}/reject` with Platform Admin + rejection_reason → status REJECTED, review_notes stored.

---

## Task 8: Backend — Full Feature Test Suite (20+ new test cases)

**Status**: pending
**Priority**: high
**Depends on**: Tasks 1-7 complete
**ACs covered**: AC-1 through AC-22, AR-4

### Work

16. **Extend `tests/Feature/LoanSystemTest.php`** — in-place additions (avoid duplicate file):
    - Test: Platform Admin still can approve loan via API (override preserved) → but for another group, they are NOT in the member list.
    - Test: Group Leader sees group loans in index (T6-1).
    - Test: Rule change does not modify existing loan (AC-7).

17. **Extend `tests/Feature/AdminTest.php`** — in-place:
    - Tests for T7-1, T7-2, T7-3, T7-4.
    - Add: `test_platform_admin_cannot_assign_platform_admin_role_at_group_level`.
    - Add: `test_treasurer_cannot_be_assigned_new_group_role`.

18. **Extend `tests/Feature/DashboardTest.php`** — small touch-ups only if needed.

19. **Create `tests/Feature/GroupGovernanceTest.php`** (new test file is acceptable because there is no Governance test class yet; this is NOT a duplicate of existing governance — it is brand-new coverage for the 24 required cases from user):
    Cases covered (from spec list):
    1. group creator becomes Group Leader
    2. ordinary member cannot assign themselves Group Leader (403 on updateMember)
    3. ordinary member cannot change another member's role (403)
    4. group leader can manage group members (status updates)
    5. group leader can update rules (200)
    6. rule change does not modify existing loans (AC-7)
    7. active member can request leadership change (AC-8)
    8. current leader remains leader while request is pending (AC-8)
    9. platform admin can review leadership change (T7-1)
    10. platform admin can approve valid leadership change (T7-3)
    11. platform admin can reject leadership change (T7-4)
    12. new leader must be active group member (T4-2)
    13. suspended member cannot become leader
    14. removed member cannot become leader
    15. exactly one active Group Leader after change (T4-4)
    16. atomic rollback on failure — test by mocking failure condition or using invalid FK to force error. (Pragmatic: test that passing in non-existent proposed user ID to createRequest doesn't create half-written rows)
    17. GROUP_LEADER_ASSIGNED / GROUP_LEADER_CHANGED audit records exist
    18. notifications created for leadership change (T4-6)
    19. normal member 403 on admin leadership endpoints (T7-2)
    20. normal member cannot access /admin/users → 403 (already tested; include for completeness)
    21. Group Leader in group X — manage members in group Y returns 403 (AC-15)
    22. Group Leader cannot approve/reject loans of group Y (403)
    23. Platform Admin does not become Group Leader automatically (i.e., platform admin global role does not confer group leadership)
    24. No new TREASURER membership can be created via updateMember (AC-16)

### Test Requirements (Task-local → these tests ARE the TRs for earlier ACs)

- **rule T8-1**: All 24 new test cases exist and pass when run individually.
- **rubric T8-2**: No existing tests broken; every existing test still passes. (0-2, pass ≥2)
- **rubric T8-3**: 20+ distinct test cases implemented (AR-4 scale 0-2, ≥2)

---

## Task 9: Frontend — Types, API Services, Resource Mapper Additions

**Status**: pending
**Priority**: high
**Depends on**: Backend routes stable (Task 5, Task 7) — **can be developed in parallel against spec-defined route contracts**
**ACs covered**: AC-17, AR-3

### Work

20. **`src/types/index.ts`**:
    - Keep `UserRole` the same.
    - Add:
      ```ts
      export type LeadershipRequestStatus = "PENDING" | "APPROVED" | "REJECTED" | "CANCELLED";
      export interface LeadershipChangeRequest {
        id: string;
        groupId: string;
        currentLeaderId: string;
        proposedNewLeaderId: string;
        reason: string;
        requestedById: string;
        status: LeadershipRequestStatus;
        reviewNotes?: string | null;
        reviewedById?: string | null;
        reviewedAt?: string | null;
        currentLeader?: Pick<User,"id"|"firstName"|"lastName"|"email">;
        proposedNewLeader?: Pick<User,"id"|"firstName"|"lastName"|"email">;
        requestedBy?: Pick<User,"id"|"firstName"|"lastName"|"email">;
        createdAt?: string;
        updatedAt?: string;
      }
      export interface GroupLeadershipInfo {
        currentLeader: GroupMemberWithUser | null;
        pendingRequests?: LeadershipChangeRequest[];
      }
      ```

21. **`src/lib/api/resource-mapper.ts`** — add:
    - Type `ApiLeadershipChangeRequest` matching backend snake_case.
    - `mapApiLeadershipChangeRequest(api): LeadershipChangeRequest`
    - `mapApiGroupLeadership(api): GroupLeadershipInfo` (for `/groups/{g}/leadership` response)

22. **`src/lib/api/services.ts`**:
    - groupService additions:
      ```ts
      getLeadership(groupId: string): Promise<GroupLeadershipInfo>
      createLeadershipRequest(groupId: string, payload: { new_leader_user_id: string; reason: string }): Promise<LeadershipChangeRequest>
      listLeadershipRequests(groupId: string): Promise<LeadershipChangeRequest[]>
      cancelLeadershipRequest(groupId: string, requestId: string): Promise<void>
      ```
    - adminService additions:
      ```ts
      getLeadershipRequests(params?: { status?: string; per_page?: number; page?: number }): Promise<{ requests: LeadershipChangeRequest[]; total: number }>
      approveLeadershipRequest(requestId: string): Promise<LeadershipChangeRequest>
      rejectLeadershipRequest(requestId: string, payload: { rejection_reason: string }): Promise<LeadershipChangeRequest>
      ```

### Test Requirements

- **rule T9-1**: TypeScript compiles without errors for new types (`npm run typecheck` — see Task 11).
- **rubric T9-2**: All new service methods use the existing `apiClient` wrapper, no duplicate fetch calls. Code inspection. (0-2, ≥2)

---

## Task 10: Frontend — UI Terminology + Leadership Section

**Status**: pending
**Priority**: high
**Depends on**: Task 9
**ACs covered**: AC-17, AR-3

### Work

23. **`src/app/(dashboard)/groups/[id]/page.tsx`** — the main UI change:
    - Fix `canManageGroup` — rename helper to `canManageGroup` but condition becomes `isGroupLeader(myMembership.roleInGroup) || user?.role === "PLATFORM_ADMIN"`. Add function `isGroupLeader(role: UserRole): boolean { return role === "GROUP_ADMIN" || role === "TREASURER"; }` so legacy treasurer is considered leader for UI visibility purposes (matches backend behavior).
    - **Read-only Leadership Card in Overview tab** (visible to ALL members):
      ```
      Leadership
      ┌────────────────────────────────────────────┐
      │ Group Leader: [First Last]                 │
      │ (Show Group Leader name/avatar)            │
      │ (if current user is leader → show          │
      │  "Request Leadership Change" button here)  │
      └────────────────────────────────────────────┘
      ```
    - Governance tab member management role dropdown:
      - Remove `<option value="TREASURER">Treasurer</option>`
      - Rename `<option value="GROUP_ADMIN">Group Admin</option>` → `<option value="GROUP_ADMIN">Group Leader</option>`
    - Add Leadership Change modal/dialog:
      - When current leader clicks "Request Leadership Change", open a modal with:
        - Select: choose another active member (exclude self)
        - Textarea: reason (required)
        - Cancel / Submit buttons
      - On submit: call `groupService.createLeadershipRequest(...)`; show success toast, close modal.
    - In Governance tab, add a section **Leadership Change Requests** (only if `canManageGroup`): list pending requests for this group, with Cancel button.
    - Any `member.roleInGroup.replace("_"," ")` display: pass through a display helper:
      ```ts
      function displayRole(role: UserRole): string {
        if (role === "GROUP_ADMIN") return "Group Leader";
        if (role === "TREASURER") return "Group Leader";  // legacy rendered as Leader
        return role;  // MEMBER stays
      }
      ```
      So no member list ever shows "Group Admin" or "Treasurer".

24. **`src/app/(dashboard)/admin/users/page.tsx`** — admin user filter dropdown:
    - Global role filter is fine as-is (users.role still has PLATFORM_ADMIN, MEMBER, etc.)
    - The existing `GROUP_ADMIN`/`TREASURER` options there are GLOBAL role filters. But `GROUP_ADMIN` should not be a valid global user role anymore — hide TREASURER and GROUP_ADMIN from the GLOBAL role filter/dropdown in Admin Users page. Only show MEMBER and PLATFORM_ADMIN options there. (Global role = `users.role`; GROUP_ADMIN/TREASURER are only group-level from now on.)

25. **Grep the entire `src/` directory** for:
    - `"Group Admin"` user-facing strings → replace with `"Group Leader"` (but keep `roleInGroup === "GROUP_ADMIN"` checks — that's the internal value)
    - `"Treasurer"` user-facing strings → remove or map per the helper.

### Test Requirements

- **rule T10-1**: Manual code review — `src/` contains zero occurrences of visible-string `>Group Admin<` outside TS enum/comment/raw API value tests. Use grep with context.
- **rule T10-2**: Visible-string `Treasurer` not present in group member dropdown, governance tab, badges, or page headings.
- **rubric T10-3**: Role display uses single shared helper function `displayRole()` rather than inline string replacements everywhere. (0-2, ≥2)

---

## Task 11: Frontend — Admin Leadership Requests Page

**Status**: pending
**Priority**: medium
**Depends on**: Task 9, Task 10
**ACs covered**: AC-19, AR-3

### Work

26. **Create `src/app/(dashboard)/admin/leadership-requests/page.tsx`** — new page under existing admin layout (reuse cards, tables, buttons):
    - Shows paginated table of leadership requests (use `adminService.getLeadershipRequests`).
    - Columns: Group, Current Leader, Proposed New Leader, Status, Requested By, Requested At, Actions.
    - For PENDING rows: Approve button + Reject button.
    - Approve: confirm dialog → call `approveLeadershipRequest`.
    - Reject: modal prompt for reason → call `rejectLeadershipRequest`.
    - Success toast + refetch list.
    - Show status badge (PENDING = warning, APPROVED = success, REJECTED = destructive, CANCELLED = muted).

27. **Update admin sidebar/nav** if needed: add link "Leadership Requests" in admin layout (`admin/layout.tsx` or `DashboardShell` nav list) — **only** if navigation already exists there. Do NOT redesign the layout shell; just add an item.

### Test Requirements

- **rule T11-1**: New page has no TS/lint errors (covered in T12/T13).
- **rule T11-2**: Approve/Reject buttons only render when status = PENDING.

---

## Task 12: Validate — Backend

**Status**: pending
**Priority**: high
**Depends on**: Tasks 1-8 (all backend tasks)
**ACs covered**: AC-20, AC-22

### Work

28. Run:
    ```
    cd backend && php artisan test
    cd backend && php artisan route:list
    cd backend && php artisan migrate:fresh --env=testing (or check migrate:status)
    ```
    Fix any failures. All existing tests + new tests pass.

### Test Requirements

- **rule T12-1**: `php artisan test` exit code 0.
- **rule T12-2**: `php artisan route:list` exits 0, includes all new routes.
- **rule T12-3**: `php artisan migrate:status` shows no pending migrations (or `migrate:fresh` succeeds cleanly).
- **rubric T12-4**: 0 regressions — pre-existing test classes (`AdminTest`, `DashboardTest`, `LoanSystemTest`, `ProfileTest`) all pass without modifications to their assertions beyond what is justified. (0-2, ≥2)

---

## Task 13: Validate — Frontend

**Status**: pending
**Priority**: high
**Depends on**: Tasks 9, 10, 11
**ACs covered**: AC-21

### Work

29. Run:
    ```
    npm run lint
    npm run typecheck
    npm run build
    ```
    Fix issues.

### Test Requirements

- **rule T13-1**: `npm run lint` exit 0.
- **rule T13-2**: `npm run typecheck` exit 0.
- **rule T13-3**: `npm run build` exit 0.

---

## Task 14: Final Report Compilation

**Status**: pending
**Priority**: medium
**Depends on**: All tasks complete (status: completed)
**ACs covered**: User-requested final report 1-19

### Work

30. Compile the 19-item final report using the actual evidence from each task's Completion Evidence section. Deliver as plain text in the final response (not a separate file).
