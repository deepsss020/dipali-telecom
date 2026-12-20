import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import assert from 'node:assert/strict';
import { DipaliStore } from './store';

test('stock changes only through admin product updates and are recorded in the inventory log', () => {
  const store = new DipaliStore(null);
  const prod = store.getPublicProducts()[0];
  store.updateProduct(prod.id, { stock: prod.stock + 3 });
  assert.equal(store.getPublicProducts().find((p) => p.id === prod.id)?.stock, prod.stock + 3);
  const tx = store.getInventoryTransactions();
  assert.ok(tx.some((t) => t.productId === prod.id && t.reason === 'manual_adjustment'));
});

test('dashboard summary counts only real stored records', () => {
  const store = new DipaliStore(null);
  const summary = store.getDashboardSummary();
  assert.equal(summary.metrics.enquiriesCount, 0);
  assert.equal(summary.metrics.pendingReviewsCount, 0);
  assert.ok(summary.metrics.totalProducts > 0);
  assert.ok(!('recordedRevenue' in summary.metrics));
});

test('legacy booking/order data in an old database file is backed up and dropped on load', () => {
  const tmpFile = path.join(os.tmpdir(), `dipali-legacy-test-${Date.now()}.json`);
  try {
    const seed = new DipaliStore(tmpFile);
    seed.claimAdminCredential('MySecurePass#99');
    const raw = JSON.parse(fs.readFileSync(tmpFile, 'utf8'));
    raw.bookings = [{ id: 'DT-REP-OLD', customerName: 'Old Customer' }];
    raw.orders = [];
    raw.settings = { ...(raw.settings || {}), gstNumber: 'X', codEnabled: true };
    fs.writeFileSync(tmpFile, JSON.stringify(raw));

    const reloaded = new DipaliStore(tmpFile);
    assert.equal(reloaded.verifyAdminCredential('MySecurePass#99'), true);
    assert.ok(fs.existsSync(`${tmpFile}.legacy-backup.json`));
    assert.ok(!('gstNumber' in reloaded.getPublicSettings()));
  } finally {
    for (const f of [tmpFile, `${tmpFile}.tmp`, `${tmpFile}.legacy-backup.json`]) fs.rmSync(f, { force: true });
  }
});

test('reviews remain unapproved until moderated by admin', () => {
  const store = new DipaliStore(null);
  const rev = store.submitReview({
    customerName: 'Rohan Verma',
    deviceOrItem: 'iPhone 13 Battery',
    rating: 5,
    comment: 'Quick battery check and clear pricing communication.',
  });
  assert.equal(store.getApprovedReviews().length, 0);
  store.moderateReview(rev.id, true);
  assert.equal(store.getApprovedReviews().length, 1);
});

test('first-run scrypt admin credential claim locks after first claim and persists across restarts', () => {
  const tmpFile = path.join(os.tmpdir(), `dipali-store-test-${Date.now()}.json`);
  try {
    const store1 = new DipaliStore(tmpFile);
    assert.equal(store1.hasClaimedAdminCredential(), false);

    const claim = store1.claimAdminCredential('MySecurePass#99');
    assert.equal(claim.ok, true);
    assert.equal(store1.hasClaimedAdminCredential(), true);
    assert.equal(store1.verifyAdminCredential('MySecurePass#99'), true);
    assert.equal(store1.verifyAdminCredential('WrongPasscode'), false);

    const secondClaim = store1.claimAdminCredential('AnotherPass#99');
    assert.equal(secondClaim.ok, false);

    // Restart store from same disk file
    const store2 = new DipaliStore(tmpFile);
    assert.equal(store2.hasClaimedAdminCredential(), true);
    assert.equal(store2.verifyAdminCredential('MySecurePass#99'), true);
  } finally {
    fs.rmSync(tmpFile, { force: true });
    fs.rmSync(`${tmpFile}.tmp`, { force: true });
  }
});

test('DATA_DIR env moves the database file to a mounted disk', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'dipali-datadir-'));
  const prev = process.env.DATA_DIR;
  process.env.DATA_DIR = dir;
  try {
    const store = new DipaliStore();
    store.claimAdminCredential('MySecurePass#99');
    assert.ok(fs.existsSync(path.join(dir, 'dipali-telecom-db.json')));
  } finally {
    if (prev === undefined) delete process.env.DATA_DIR; else process.env.DATA_DIR = prev;
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('database file is owner-only, damaged files are backed up, admin passcode hash uses strong scrypt and old hashes still verify', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'dipali-sec-'));
  const file = path.join(dir, 'db.json');
  try {
    const store = new DipaliStore(file);
    store.claimAdminCredential('MySecurePass#99');
    if (process.platform !== 'win32') {
      assert.equal(fs.statSync(file).mode & 0o077, 0, 'database must not be readable by other users');
    }
    const saved = JSON.parse(fs.readFileSync(file, 'utf8'));
    assert.equal(saved.adminCredential.scrypt.N, 65536);
    assert.ok(!JSON.stringify(saved).includes('MySecurePass#99'), 'passcode must never be stored in plain text');

    // A credential created by the old version (default scrypt, no stored parameters) still works.
    const oldSalt = 'ab'.repeat(16);
    saved.adminCredential = { salt: oldSalt, hash: crypto.scryptSync('OldPasscode#1', oldSalt, 64).toString('hex'), claimedAt: 'x' };
    fs.writeFileSync(file, JSON.stringify(saved));
    assert.equal(new DipaliStore(file).verifyAdminCredential('OldPasscode#1'), true);
    assert.equal(new DipaliStore(file).verifyAdminCredential('nope'), false);

    // A damaged file is copied aside before a fresh database is created.
    fs.writeFileSync(file, '{ this is not json');
    new DipaliStore(file);
    assert.ok(fs.readdirSync(dir).some((f) => f.includes('.corrupt-')));
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
