const { pool } = require('../config/database');
const { nanoid } = require('nanoid');

const AssemblyModel = {
  async create({ tenantId, title, scheduledAt, totalUnits }) {
    const accessToken = nanoid(10);
    const { rows } = await pool.query(
      `INSERT INTO assemblies (tenant_id, title, scheduled_at, total_units, access_token)
       VALUES ($1, $2, $3, $4, $5) RETURNING *`,
      [tenantId, title, scheduledAt, totalUnits, accessToken]
    );
    return rows[0];
  },

  async findByTenant(tenantId) {
    const { rows } = await pool.query(
      'SELECT * FROM assemblies WHERE tenant_id = $1 ORDER BY created_at DESC',
      [tenantId]
    );
    return rows;
  },

  async findById(id) {
    const { rows } = await pool.query('SELECT * FROM assemblies WHERE id = $1', [id]);
    return rows[0] || null;
  },

  async findByToken(token) {
    const { rows } = await pool.query(
      'SELECT a.*, t.name as tenant_name FROM assemblies a JOIN tenants t ON a.tenant_id = t.id WHERE a.access_token = $1',
      [token]
    );
    return rows[0] || null;
  },

  async updateStatus(id, status) {
    const extra = status === 'active' ? ', started_at = NOW()' : status === 'finished' ? ', finished_at = NOW()' : '';
    const { rows } = await pool.query(
      `UPDATE assemblies SET status = $1${extra} WHERE id = $2 RETURNING *`,
      [status, id]
    );
    return rows[0];
  },

  async update(id, { title, scheduledAt, totalUnits }) {
    const { rows } = await pool.query(
      `UPDATE assemblies SET title = COALESCE($1, title), scheduled_at = COALESCE($2, scheduled_at), total_units = COALESCE($3, total_units) WHERE id = $4 RETURNING *`,
      [title, scheduledAt, totalUnits, id]
    );
    return rows[0];
  },

  async getStats(assemblyId) {
    const attendeeCount = await pool.query(
      'SELECT COUNT(*) as count FROM attendees WHERE assembly_id = $1', [assemblyId]
    );
    const assembly = await pool.query(
      'SELECT total_units, quorum_percentage, status FROM assemblies WHERE id = $1', [assemblyId]
    );
    const a = assembly.rows[0];
    const count = parseInt(attendeeCount.rows[0].count);
    const quorumNeeded = Math.ceil((a.total_units * a.quorum_percentage) / 100);
    return {
      attendeeCount: count,
      totalUnits: a.total_units,
      quorumPercentage: a.quorum_percentage,
      quorumNeeded,
      quorumReached: count >= quorumNeeded,
      status: a.status,
    };
  },
};

module.exports = AssemblyModel;
