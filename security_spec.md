# Security Specification & Payload-First TDD

## 1. Data Invariants
1. **Strict Ownership**: Every document in `companies`, `accounts`, `costCenters`, and `transactions` must carry `ownerId == request.auth.uid` on creation and preserve `ownerId` immutably on update.
2. **Verified Identity**: All writes require `request.auth != null && request.auth.token.email_verified == true`.
3. **Referential Integrity**: A `transaction` referencing a `costCenterId != 'geral'` or `accountId != 'sem_conta'` must reference an existing (or same-batch created) document owned by the same `request.auth.uid`.
4. **Temporal & Structural Integrity**: `createdAt` must equal `request.time` on create and remain immutable on update; `updatedAt` must equal `request.time` on both create and update. All string fields enforce `maxLength` bounds and all numeric amounts enforce finite numeric ranges.
5. **No Shadow Fields**: Every collection uses `keys().hasAll(...)` and `keys().hasOnly(...)` on create and `diff(existing()).affectedKeys().hasOnly(...)` on update.

## 2. The "Dirty Dozen" Adversarial Payloads (Expected: PERMISSION_DENIED)
1. **Identity Spoofing on Company**: `setDoc('/companies/uidA', { ownerId: 'uidB', ... })` by `uidA`.
2. **Unverified Email Write**: Creating an `account` while `request.auth.token.email_verified == false`.
3. **Shadow Ghost Field Injection**: Creating a `costCenter` with extra `{ isAdmin: true }` or `{ isVerified: true }`.
4. **Oversized ID Poisoning**: Creating a `transaction` at `/transactions/<150-char-id>` or with `../` characters.
5. **Oversized String Exhaustion**: Creating a `transaction` with `description` length > 160 chars.
6. **Negative / Zero Transaction Amount**: Creating a `transaction` with `amount: -500` or `amount: 0`.
7. **Orphaned Cost Center Reference**: Creating a `transaction` with `costCenterId: 'obra_de_outro_usuario'`.
8. **Orphaned Account Reference**: Creating a `transaction` with `accountId: 'conta_inexistente'`.
9. **Immutable Timestamp Tampering**: Updating a `transaction` while modifying `createdAt`.
10. **Client-Forged Timestamp**: Creating an `account` with `createdAt: new Date('2020-01-01')` instead of `serverTimestamp()`.
11. **Cross-Tenant List Scraping**: Querying `list` on `/transactions` without `where('ownerId', '==', uid)` or reading another user's document.
12. **Invalid Enum Value**: Creating a `costCenter` with `status: 'hacked_status'` or `transaction` with `type: 'transfer'`.
