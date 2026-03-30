const { pool } = require('../config/database');

const VoteModel = {
  async cast({ proposalId, attendeeId, tenantId, voteValue }) {
    const { rows } = await pool.query(
      `INSERT INTO votes (proposal_id, attendee_id, tenant_id, vote_value)
       VALUES ($1, $2, $3, $4) RETURNING *`,
      [proposalId, attendeeId, tenantId, voteValue]
    );
    return rows[0];
  },

  async hasVoted(proposalId, attendeeId) {
    const { rows } = await pool.query(
      'SELECT id FROM votes WHERE proposal_id = $1 AND attendee_id = $2',
      [proposalId, attendeeId]
    );
    return rows.length > 0;
  },

  async getProposalVotes(proposalId) {
    const { rows } = await pool.query(
      `SELECT v.*, a.full_name, a.unit_identifier 
       FROM votes v 
       JOIN attendees a ON v.attendee_id = a.id 
       WHERE v.proposal_id = $1
       ORDER BY v.voted_at ASC`,
      [proposalId]
    );
    return rows;
  },

  async getProposalStats(proposalId) {
    const { rows } = await pool.query(
      `SELECT 
        COUNT(*) as total_votes,
        COUNT(CASE WHEN vote_value = 'yes' THEN 1 END) as yes_votes,
        COUNT(CASE WHEN vote_value = 'no' THEN 1 END) as no_votes
       FROM votes WHERE proposal_id = $1`,
      [proposalId]
    );
    const r = rows[0];
    return {
      totalVotes: parseInt(r.total_votes),
      yesVotes: parseInt(r.yes_votes),
      noVotes: parseInt(r.no_votes),
    };
  },

  async getVoterIdsForProposal(proposalId) {
    const { rows } = await pool.query(
      'SELECT attendee_id FROM votes WHERE proposal_id = $1',
      [proposalId]
    );
    return rows.map(r => r.attendee_id);
  },
};

module.exports = VoteModel;
