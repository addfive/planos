import assert from "node:assert/strict";
import test from "node:test";
import { getTodayDateString } from "@/lib/date";
import { hashInvitationToken, normalizeEmail } from "@/lib/invitations";
import { validateExportDateRange } from "@/lib/project-export";
import { decryptSecret, encryptSecret, isEncryptedSecret } from "@/lib/secret-crypto";

test("export range accepts 366 days and rejects larger or malformed ranges", () => {
  assert.equal(validateExportDateRange("2024-01-01", "2024-12-31").days, 366);
  assert.throws(() => validateExportDateRange("2024-01-01", "2025-01-01"), /366/);
  assert.throws(() => validateExportDateRange("2026-02-30", "2026-03-01"), /YYYY-MM-DD/);
  assert.throws(() => validateExportDateRange("2026-03-02", "2026-03-01"), /早于/);
});

test("secret encryption is authenticated and does not retain plaintext", () => {
  const plainText = "sensitive-api-key-value";
  const encrypted = encryptSecret(plainText);

  assert.ok(encrypted);
  assert.equal(isEncryptedSecret(encrypted), true);
  assert.equal(encrypted?.includes(plainText), false);
  assert.equal(decryptSecret(encrypted), plainText);
  assert.throws(() => decryptSecret(`${encrypted}tampered`));
});

test("invitation tokens are normalized and hashed without retaining the token", () => {
  const token = "invite-token-123";
  const hash = hashInvitationToken(token);

  assert.equal(normalizeEmail("  USER@Example.COM "), "user@example.com");
  assert.equal(hash.length, 64);
  assert.equal(hash.includes(token), false);
  assert.equal(hashInvitationToken(token), hash);
});

test("today date is calculated independently for each user timezone", () => {
  const instant = new Date("2026-07-29T16:30:00.000Z");

  assert.equal(getTodayDateString(instant, "Asia/Shanghai"), "2026-07-30");
  assert.equal(getTodayDateString(instant, "America/Los_Angeles"), "2026-07-29");
});
