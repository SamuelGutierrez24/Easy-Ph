const { pool } = require('../config/database');

const TenantModel = {
  async findById(id) {
    const { rows } = await pool.query('SELECT * FROM tenants WHERE id = $1', [id]);
    return rows[0] || null;
  },

  async findBySlug(slug) {
    const { rows } = await pool.query('SELECT * FROM tenants WHERE slug = $1', [slug]);
    return rows[0] || null;
  },

  async updateTotalUnits(id, totalUnits) {
    const { rows } = await pool.query(
      'UPDATE tenants SET total_units = $1 WHERE id = $2 RETURNING *',
      [totalUnits, id]
    );
    return rows[0];
  },
};

module.exports = TenantModel;
