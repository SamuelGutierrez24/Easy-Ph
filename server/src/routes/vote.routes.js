const express = require('express');
const VoteModel = require('../models/vote.model');
const ProposalModel = require('../models/proposal.model');
const AttendeeModel = require('../models/attendee.model');

const router = express.Router();

// POST /api/votes
router.post('/', async (req, res, next) => {
  try {
    const { proposalId, attendeeId, voteValue } = req.body;
    if (!proposalId || !attendeeId || !voteValue) {
      return res.status(400).json({ error: 'Datos de voto incompletos' });
    }
    if (!['yes', 'no'].includes(voteValue)) {
      return res.status(400).json({ error: 'Voto debe ser yes o no' });
    }

    // Validate proposal is in voting status
    const proposal = await ProposalModel.findById(proposalId);
    if (!proposal || proposal.status !== 'voting') {
      return res.status(400).json({ error: 'La propuesta no está en votación' });
    }

    // Validate attendee exists
    const attendee = await AttendeeModel.findById(attendeeId);
    if (!attendee) {
      return res.status(400).json({ error: 'Asistente no encontrado' });
    }

    // Check duplicate
    const alreadyVoted = await VoteModel.hasVoted(proposalId, attendeeId);
    if (alreadyVoted) {
      return res.status(409).json({ error: 'Ya votaste en esta propuesta' });
    }

    const vote = await VoteModel.cast({
      proposalId,
      attendeeId,
      tenantId: attendee.tenant_id,
      voteValue,
    });

    const stats = await VoteModel.getProposalStats(proposalId);
    res.status(201).json({ vote, stats });
  } catch (err) {
    next(err);
  }
});

// GET /api/votes/proposal/:proposalId/stats
router.get('/proposal/:proposalId/stats', async (req, res, next) => {
  try {
    const stats = await VoteModel.getProposalStats(req.params.proposalId);
    const voterIds = await VoteModel.getVoterIdsForProposal(req.params.proposalId);
    res.json({ ...stats, voterIds });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
