const { MongoMemoryServer } = require('mongodb-memory-server');
const mongoose = require('mongoose');
const express = require('express');
const request = require('supertest');
const jwt = require('jsonwebtoken');

const User = require('../src/models/User');
const Category = require('../src/models/Category');
const Transaction = require('../src/models/Transaction');
const Budget = require('../src/models/Budget');
const Wallet = require('../src/models/Wallet');
const ChatConversation = require('../src/models/ChatConversation');
const ChatAction = require('../src/models/ChatAction');
const ChatPolicy = require('../src/models/ChatPolicy');
const adminRoutes = require('../src/routes/admin.routes');

const app = express();
app.use(express.json());
app.use('/api/admin', adminRoutes);

let mongo;
let adminToken;
let adminId;
let userToken;
let secondAdminId;
let regularUserId;

jest.setTimeout(180000);

beforeAll(async () => {
  mongo = await MongoMemoryServer.create({ binary: { version: '7.0.14' } });
  await mongoose.connect(mongo.getUri(), { dbName: 'admin_upgrade_test' });
  await Promise.all([
    User.init(),
    Category.init(),
    Transaction.init(),
    Budget.init(),
    Wallet.init(),
    ChatConversation.init(),
    ChatAction.init(),
    ChatPolicy.init(),
  ]);
});

afterAll(async () => {
  await mongoose.disconnect();
  if (mongo) await mongo.stop();
});

beforeEach(async () => {
  await Promise.all([
    User.deleteMany({}),
    Category.deleteMany({}),
    Transaction.deleteMany({}),
    Budget.deleteMany({}),
    Wallet.deleteMany({}),
    ChatConversation.deleteMany({}),
    ChatAction.deleteMany({}),
    ChatPolicy.deleteMany({}),
  ]);

  const secret = process.env.JWT_SECRET || 'financeflow_dev_jwt_secret_2026';
  const [adm, adm2, usr] = await User.create([
    { username: 'Main Admin', email: 'admin@test.vn', passwordHash: 'x', role: 'admin', status: 'active' },
    { username: 'Backup Admin', email: 'admin2@test.vn', passwordHash: 'x', role: 'admin', status: 'active' },
    { username: 'Regular User', email: 'user@test.vn', passwordHash: 'x', role: 'user', status: 'active' },
  ]);

  adminId = String(adm._id);
  secondAdminId = String(adm2._id);
  regularUserId = String(usr._id);
  adminToken = jwt.sign({ id: adminId, role: 'admin' }, secret);
  userToken = jwt.sign({ id: regularUserId, role: 'user' }, secret);
});

describe('Admin Upgrade: Categories Color/Icon, Soft-Delete, Users & Chatbot Governance', () => {
  test('GET/POST/PUT/DELETE /api/admin/categories validates, round-trips color & icon, and soft-deletes safely', async () => {
    // Rejects invalid color & type
    const badColor = await request(app)
      .post('/api/admin/categories')
      .auth(adminToken, { type: 'bearer' })
      .send({ name: 'Test', type: 'expense', icon: 'utensils', color: 'not-hex' });
    expect(badColor.status).toBe(400);

    const badType = await request(app)
      .post('/api/admin/categories')
      .auth(adminToken, { type: 'bearer' })
      .send({ name: 'Test', type: 'transfer', icon: 'utensils', color: '#EF4444' });
    expect(badType.status).toBe(400);

    // Create with custom color & icon
    const created = await request(app)
      .post('/api/admin/categories')
      .auth(adminToken, { type: 'bearer' })
      .send({ name: 'Cà phê đặc sản', type: 'expense', icon: 'coffee', color: '#8B5CF6' });
    expect(created.status).toBe(201);
    expect(created.body.category.icon).toBe('coffee');
    expect(created.body.category.color).toBe('#8B5CF6');
    const catId = created.body.category._id;

    // Duplicate name blocked (409)
    const dup = await request(app)
      .post('/api/admin/categories')
      .auth(adminToken, { type: 'bearer' })
      .send({ name: 'cà phê đặc sản', type: 'expense', icon: 'coffee', color: '#8B5CF6' });
    expect(dup.status).toBe(409);

    // List returns it with both _id and id
    const listRes = await request(app)
      .get('/api/admin/categories')
      .auth(adminToken, { type: 'bearer' });
    expect(listRes.status).toBe(200);
    expect(listRes.body.categories).toHaveLength(1);
    expect(listRes.body.categories[0]).toMatchObject({
      id: catId,
      icon: 'coffee',
      color: '#8B5CF6',
    });

    // Update color & icon
    const updated = await request(app)
      .put(`/api/admin/categories/${catId}`)
      .auth(adminToken, { type: 'bearer' })
      .send({ name: 'Trà & Cà phê', icon: 'utensils', color: '#10B981' });
    expect(updated.status).toBe(200);
    expect(updated.body.category).toMatchObject({
      name: 'Trà & Cà phê',
      icon: 'utensils',
      color: '#10B981',
    });

    // Create referencing transaction so delete must soft-delete
    const wallet = await Wallet.create({ userId: regularUserId, name: 'Ví', balance: 200000 });
    await Transaction.create({
      userId: regularUserId,
      walletId: wallet._id,
      categoryId: catId,
      type: 'expense',
      amount: 50000,
    });

    const delRes = await request(app)
      .delete(`/api/admin/categories/${catId}`)
      .auth(adminToken, { type: 'bearer' });
    expect(delRes.status).toBe(200);
    expect(delRes.body.softDeleted).toBe(true);
    expect(delRes.body.referencedTransactions).toBe(1);

    // Still exists in DB as soft-deleted, excluded from active list & metrics
    const rawCat = await Category.findById(catId);
    expect(rawCat).not.toBeNull();
    expect(rawCat.isDeleted).toBe(true);

    const listAfter = await request(app)
      .get('/api/admin/categories')
      .auth(adminToken, { type: 'bearer' });
    expect(listAfter.body.categories).toHaveLength(0);
  });

  test('users endpoints normalize id, escape regex search, and prevent locking last active admin', async () => {
    const searchRes = await request(app)
      .get('/api/admin/users?search=user@test.vn')
      .auth(adminToken, { type: 'bearer' });
    expect(searchRes.status).toBe(200);
    expect(searchRes.body.users).toHaveLength(1);
    expect(searchRes.body.users[0].id).toBe(regularUserId);

    // Lock backup admin -> ok (1 active admin left)
    const lockBackup = await request(app)
      .patch(`/api/admin/users/${secondAdminId}/status`)
      .auth(adminToken, { type: 'bearer' })
      .send({ status: 'locked' });
    expect(lockBackup.status).toBe(200);

    // Unlock backup admin -> ok, then lock again? Instead test locking last active admin from backup admin
    // Make backup admin active again and test self-lock
    const selfLock = await request(app)
      .patch(`/api/admin/users/${adminId}/status`)
      .auth(adminToken, { type: 'bearer' })
      .send({ status: 'locked' });
    expect(selfLock.status).toBe(400);
  });

  test('chatbot overview & policy endpoints enforce admin RBAC, expose no secrets, and persist policy', async () => {
    expect(
      (await request(app).get('/api/admin/chatbot/overview').auth(userToken, { type: 'bearer' })).status
    ).toBe(403);

    const overview = await request(app)
      .get('/api/admin/chatbot/overview')
      .auth(adminToken, { type: 'bearer' });
    expect(overview.status).toBe(200);
    expect(JSON.stringify(overview.body)).not.toContain('GEMINI_API_KEY');
    expect(overview.body.data.roleMatrix.user.canChat).toBe(true);
    expect(overview.body.data.rules.length).toBeGreaterThanOrEqual(4);

    const patchBad = await request(app)
      .patch('/api/admin/chatbot/policy')
      .auth(adminToken, { type: 'bearer' })
      .send({ messageQuotaPerMinute: 999 });
    expect(patchBad.status).toBe(400);

    const patchOk = await request(app)
      .patch('/api/admin/chatbot/policy')
      .auth(adminToken, { type: 'bearer' })
      .send({ allowBillOcr: false, messageQuotaPerMinute: 15 });
    expect(patchOk.status).toBe(200);
    expect(patchOk.body.data.policy).toMatchObject({
      allowBillOcr: false,
      messageQuotaPerMinute: 15,
    });
  });
});
