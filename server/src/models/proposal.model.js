const { pool } = require('../config/database');

const ProposalModel = {
  async create({ assemblyId, tenantId, title, description, orderIndex }) {
    const { rows } = await pool.query(
      `INSERT INTO proposals (assembly_id, tenant_id, title, description, order_index)
       VALUES ($1, $2, $3, $4, $5) RETURNING *`,
      [assemblyId, tenantId, title, description || null, orderIndex || 0]
    );
    return rows[0];
  },

  async findByAssembly(assemblyId) {
    const { rows } = await pool.query(
      'SELECT * FROM proposals WHERE assembly_id = $1 ORDER BY order_index ASC',
      [assemblyId]
    );
    return rows;
  },

  async findById(id) {
    const { rows } = await pool.query('SELECT * FROM proposals WHERE id = $1', [id]);
    return rows[0] || null;
  },

  async update(id, { title, description, orderIndex }) {
    const { rows } = await pool.query(
      `UPDATE proposals SET title = COALESCE($1, title), description = COALESCE($2, description), order_index = COALESCE($3, order_index) WHERE id = $4 RETURNING *`,
      [title, description, orderIndex, id]
    );
    return rows[0];
  },

  async delete(id) {
    await pool.query('DELETE FROM proposals WHERE id = $1', [id]);
  },

  async updateStatus(id, status) {
    const { rows } = await pool.query(
      'UPDATE proposals SET status = $1 WHERE id = $2 RETURNING *',
      [status, id]
    );
    return rows[0];
  },

  async getVotingProposal(assemblyId) {
    const { rows } = await pool.query(
      "SELECT * FROM proposals WHERE assembly_id = $1 AND status = 'voting' LIMIT 1",
      [assemblyId]
    );
    return rows[0] || null;
  },

  async getResults(proposalId) {
    const { rows } = await pool.query(
      `SELECT 
        p.*,
        COUNT(v.id) as total_votes,
        COUNT(CASE WHEN v.vote_value = 'yes' THEN 1 END) as yes_votes,
        COUNT(CASE WHEN v.vote_value = 'no' THEN 1 END) as no_votes
       FROM proposals p
       LEFT JOIN votes v ON v.proposal_id = p.id
       WHERE p.id = $1
       GROUP BY p.id`,
      [proposalId]
    );
    return rows[0];
  },
};

module.exports = ProposalModel;
