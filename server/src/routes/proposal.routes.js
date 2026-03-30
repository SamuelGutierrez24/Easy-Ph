const express = require('express');
const ProposalModel = require('../models/proposal.model');
const { authMiddleware } = require('../middleware/auth');

const router = express.Router();

// GET /api/assemblies/:assemblyId/proposals
router.get('/assembly/:assemblyId', async (req, res, next) => {
  try {
    const proposals = await ProposalModel.findByAssembly(req.params.assemblyId);
    res.json(proposals);
  } catch (err) {
    next(err);
  }
});

// POST /api/proposals
router.post('/', authMiddleware, async (req, res, next) => {
  try {
    const { assemblyId, title, description, orderIndex } = req.body;
    if (!assemblyId || !title) {
      return res.status(400).json({ error: 'Assembly ID y título requeridos' });
    }
    const proposal = await ProposalModel.create({
      assemblyId,
      tenantId: req.user.tenantId,
      title,
      description,
      orderIndex,
    });
    res.status(201).json(proposal);
  } catch (err) {
    next(err);
  }
});

// PUT /api/proposals/:id
router.put('/:id', authMiddleware, async (req, res, next) => {
  try {
    const proposal = await ProposalModel.update(req.params.id, req.body);
    if (!proposal) return res.status(404).json({ error: 'Propuesta no encontrada' });
    res.json(proposal);
  } catch (err) {
    next(err);
  }
});

// DELETE /api/proposals/:id
router.delete('/:id', authMiddleware, async (req, res, next) => {
  try {
    await ProposalModel.delete(req.params.id);
    res.json({ message: 'Propuesta eliminada' });
  } catch (err) {
    next(err);
  }
});

// POST /api/proposals/:id/activate
router.post('/:id/activate', authMiddleware, async (req, res, next) => {
  try {
    const proposal = await ProposalModel.findById(req.params.id);
    if (!proposal) return res.status(404).json({ error: 'Propuesta no encontrada' });
    // Close any currently voting proposal in same assembly
    const currentVoting = await ProposalModel.getVotingProposal(proposal.assembly_id);
    if (currentVoting) {
      await ProposalModel.updateStatus(currentVoting.id, 'closed');
    }
    const updated = await ProposalModel.updateStatus(req.params.id, 'voting');
    res.json(updated);
  } catch (err) {
    next(err);
  }
});

// POST /api/proposals/:id/close
router.post('/:id/close', authMiddleware, async (req, res, next) => {
  try {
    const updated = await ProposalModel.updateStatus(req.params.id, 'closed');
    if (!updated) return res.status(404).json({ error: 'Propuesta no encontrada' });
    const results = await ProposalModel.getResults(req.params.id);
    res.json(results);
  } catch (err) {
    next(err);
  }
});

// GET /api/proposals/:id/results
router.get('/:id/results', async (req, res, next) => {
  try {
    const results = await ProposalModel.getResults(req.params.id);
    if (!results) return res.status(404).json({ error: 'Propuesta no encontrada' });
    res.json(results);
  } catch (err) {
    next(err);
  }
});

module.exports = router;
