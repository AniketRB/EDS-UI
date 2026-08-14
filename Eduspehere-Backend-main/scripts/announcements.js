/**
 * Announcements CLI — manages docs in the Firestore `announcements` collection.
 *
 * Why this exists:
 *   Creating banners through the Firebase Console is tedious. This script lets
 *   us version banner specs as JSON files (in scripts/announcements/) and
 *   push/update them with a single command.
 *
 * Schema is documented in internal-docs/announcement-banners.md. Required
 * fields: enabled, text, type, target, order. Optional: cta_label, cta_url.
 *
 * Usage:
 *   npm run announce -- list
 *   npm run announce -- show <id>
 *   npm run announce -- create scripts/announcements/campus-wall.json
 *   npm run announce -- update <id> scripts/announcements/campus-wall.json
 *   npm run announce -- toggle <id>
 *   npm run announce -- delete <id>
 */

import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline/promises';
import admin from 'firebase-admin';
import { firebaseApp } from '@/config/app.config.js';

const COLLECTION = 'announcements';
const REQUIRED_FIELDS = ['enabled', 'text', 'type', 'target', 'order'];
const VALID_TYPES = ['info', 'warning', 'success'];
const VALID_TARGETS = ['student', 'admin', 'all'];

const db = admin.firestore(firebaseApp);

// ─── Helpers ──────────────────────────────────────────────────────────────────

const exit = (code = 0) => {
  // Firebase Admin keeps connections open; explicit exit is required.
  process.exit(code);
};

const die = (msg) => {
  console.error(`✗ ${msg}`);
  exit(1);
};

const formatDoc = (doc) => {
  const data = doc.data();
  const enabled = data.enabled ? '🟢' : '⚪️';
  const target = data.target ? `[${data.target}]` : '';
  const type = data.type ? `(${data.type})` : '';
  const text = data.text ? data.text.slice(0, 70) : '';
  return `${enabled} ${doc.id}  order=${data.order ?? '?'}  ${target}${type}  ${text}`;
};

const validateBanner = (banner) => {
  const missing = REQUIRED_FIELDS.filter((f) => !(f in banner));
  if (missing.length > 0) {
    die(`Missing required fields: ${missing.join(', ')}`);
  }
  if (!VALID_TYPES.includes(banner.type)) {
    die(`Invalid type "${banner.type}". Must be one of: ${VALID_TYPES.join(', ')}`);
  }
  if (!VALID_TARGETS.includes(banner.target)) {
    die(`Invalid target "${banner.target}". Must be one of: ${VALID_TARGETS.join(', ')}`);
  }
  if (typeof banner.enabled !== 'boolean') die('`enabled` must be a boolean');
  if (typeof banner.order !== 'number') die('`order` must be a number');
  if ((banner.cta_label && !banner.cta_url) || (banner.cta_url && !banner.cta_label)) {
    die('`cta_label` and `cta_url` must be set together (or both omitted)');
  }
};

const loadJson = (file) => {
  const abs = path.resolve(process.cwd(), file);
  if (!fs.existsSync(abs)) die(`File not found: ${abs}`);
  try {
    return JSON.parse(fs.readFileSync(abs, 'utf-8'));
  } catch (e) {
    die(`Failed to parse JSON: ${e.message}`);
  }
};

const confirm = async (question) => {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  const answer = await rl.question(`${question} (y/N) `);
  rl.close();
  return answer.trim().toLowerCase() === 'y';
};

// ─── Commands ─────────────────────────────────────────────────────────────────

const list = async () => {
  const snap = await db.collection(COLLECTION).orderBy('order', 'asc').get();
  if (snap.empty) {
    console.log('No announcements found.');
    return;
  }
  console.log(`\n${snap.size} announcement(s):\n`);
  snap.forEach((doc) => console.log(`  ${formatDoc(doc)}`));
  console.log('');
};

const show = async (id) => {
  if (!id) die('Usage: show <id>');
  const doc = await db.collection(COLLECTION).doc(id).get();
  if (!doc.exists) die(`No announcement with id "${id}"`);
  console.log(`\n${doc.id}:`);
  console.log(JSON.stringify(doc.data(), null, 2));
  console.log('');
};

const create = async (file) => {
  if (!file) die('Usage: create <json-file>');
  const banner = loadJson(file);
  validateBanner(banner);

  const ref = await db.collection(COLLECTION).add(banner);
  console.log(`✓ Created announcement ${ref.id}`);
  console.log(`  ${banner.text.slice(0, 80)}`);
};

const update = async (id, file) => {
  if (!id || !file) die('Usage: update <id> <json-file>');
  const docRef = db.collection(COLLECTION).doc(id);
  const existing = await docRef.get();
  if (!existing.exists) die(`No announcement with id "${id}"`);

  const banner = loadJson(file);
  validateBanner(banner);
  await docRef.set(banner); // full replace, matches the spec file 1:1
  console.log(`✓ Updated announcement ${id}`);
};

const toggle = async (id) => {
  if (!id) die('Usage: toggle <id>');
  const docRef = db.collection(COLLECTION).doc(id);
  const doc = await docRef.get();
  if (!doc.exists) die(`No announcement with id "${id}"`);
  const next = !doc.data().enabled;
  await docRef.update({ enabled: next });
  console.log(`✓ ${id} → enabled=${next}`);
};

const remove = async (id) => {
  if (!id) die('Usage: delete <id>');
  const docRef = db.collection(COLLECTION).doc(id);
  const doc = await docRef.get();
  if (!doc.exists) die(`No announcement with id "${id}"`);

  console.log(`\nAbout to delete:`);
  console.log(`  ${formatDoc(doc)}\n`);

  if (!(await confirm('Delete this announcement?'))) {
    console.log('Cancelled.');
    return;
  }
  await docRef.delete();
  console.log(`✓ Deleted ${id}`);
};

// ─── Entry ────────────────────────────────────────────────────────────────────

const [cmd, ...args] = process.argv.slice(2);

const commands = {
  list,
  show,
  create,
  update,
  toggle,
  delete: remove,
};

const handler = commands[cmd];
if (!handler) {
  console.log(`Usage: npm run announce -- <command> [args]

Commands:
  list                       List all announcements (ordered)
  show <id>                  Show full doc for an announcement
  create <json-file>         Create a new announcement from a JSON spec
  update <id> <json-file>    Replace an announcement's fields
  toggle <id>                Flip enabled on/off
  delete <id>                Delete an announcement (asks for confirmation)

JSON spec required fields: enabled, text, type, target, order
JSON spec optional fields: cta_label, cta_url
`);
  exit(cmd ? 1 : 0);
}

try {
  await handler(...args);
  exit(0);
} catch (e) {
  console.error(`✗ ${e.message}`);
  exit(1);
}
