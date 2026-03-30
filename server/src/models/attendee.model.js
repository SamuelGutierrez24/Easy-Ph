const { pool } = require('../config/database');

const AttendeeModel = {
  async register({ assemblyId, tenantId, fullName, unitIdentifier }) {
    const { rows } = await pool.query(
      `INSERT INTO attendees (assembly_id, tenant_id, full_name, unit_identifier)
       VALUES ($1, $2, $3, $4) RETURNING *`,
      [assemblyId, tenantId, fullName, unitIdentifier]
    );
    return rows[0];
  },

  async findByAssembly(assemblyId) {
    const { rows } = await pool.query(
      'SELECT * FROM attendees WHERE assembly_id = $1 ORDER BY registered_at ASC',
      [assemblyId]
    );
    return rows;
  },

  async findById(id) {
    const { rows } = await pool.query('SELECT * FROM attendees WHERE id = $1', [id]);
    return rows[0] || null;
  },

  async getRegisteredUnits(assemblyId) {
    const { rows } = await pool.query(
      'SELECT unit_identifier FROM attendees WHERE assembly_id = $1 AND is_locked = true',
      [assemblyId]
    );
    return rows.map(r => r.unit_identifier);
  },

  async unlock(id) {
    await pool.query('DELETE FROM attendees WHERE id = $1', [id]);
  },

  async countByAssembly(assemblyId) {
    const { rows } = await pool.query(
      'SELECT COUNT(*) as count FROM attendees WHERE assembly_id = $1',
      [assemblyId]
    );
    return parseInt(rows[0].count);
  },
};

module.exports = AttendeeModel;
