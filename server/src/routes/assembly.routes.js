const express = require('express');
const AssemblyModel = require('../models/assembly.model');
const { authMiddleware } = require('../middleware/auth');

const router = express.Router();

// GET /api/assemblies - List all for tenant
router.get('/', authMiddleware, async (req, res, next) => {
  try {
    const assemblies = await AssemblyModel.findByTenant(req.user.tenantId);
    res.json(assemblies);
  } catch (err) {
    next(err);
  }
});

// POST /api/assemblies - Create
router.post('/', authMiddleware, async (req, res, next) => {
  try {
    const { title, scheduledAt, totalUnits } = req.body;
    if (!title || !scheduledAt) {
      return res.status(400).json({ error: 'Título y fecha son requeridos' });
    }
    const assembly = await AssemblyModel.create({
      tenantId: req.user.tenantId,
      title,
      scheduledAt,
      totalUnits: totalUnits || 20,
    });
    res.status(201).json(assembly);
  } catch (err) {
    next(err);
  }
});

// GET /api/assemblies/:id
router.get('/:id', authMiddleware, async (req, res, next) => {
  try {
    const assembly = await AssemblyModel.findById(req.params.id);
    if (!assembly) return res.status(404).json({ error: 'Asamblea no encontrada' });
    const stats = await AssemblyModel.getStats(req.params.id);
    res.json({ ...assembly, stats });
  } catch (err) {
    next(err);
  }
});

// PUT /api/assemblies/:id
router.put('/:id', authMiddleware, async (req, res, next) => {
  try {
    const assembly = await AssemblyModel.update(req.params.id, req.body);
    if (!assembly) return res.status(404).json({ error: 'Asamblea no encontrada' });
    res.json(assembly);
  } catch (err) {
    next(err);
  }
});

// POST /api/assemblies/:id/open - Open for registration (waiting)
router.post('/:id/open', authMiddleware, async (req, res, next) => {
  try {
    const assembly = await AssemblyModel.findById(req.params.id);
    if (!assembly) return res.status(404).json({ error: 'Asamblea no encontrada' });
    if (assembly.status !== 'draft') {
      return res.status(400).json({ error: 'Solo se puede abrir una asamblea en borrador' });
    }
    const updated = await AssemblyModel.updateStatus(req.params.id, 'waiting');
    res.json(updated);
  } catch (err) {
    next(err);
  }
});

// POST /api/assemblies/:id/start - Start assembly (validates quorum)
router.post('/:id/start', authMiddleware, async (req, res, next) => {
  try {
    const stats = await AssemblyModel.getStats(req.params.id);
    if (!stats.quorumReached) {
      return res.status(400).json({
        error: `Quórum no alcanzado. Se necesitan ${stats.quorumNeeded} asistentes, hay ${stats.attendeeCount}.`,
      });
    }
    const assembly = await AssemblyModel.findById(req.params.id);
    if (assembly.status !== 'waiting') {
      return res.status(400).json({ error: 'La asamblea debe estar en espera para iniciar' });
    }
    const updated = await AssemblyModel.updateStatus(req.params.id, 'active');
    res.json(updated);
  } catch (err) {
    next(err);
  }
});

// POST /api/assemblies/:id/finish
router.post('/:id/finish', authMiddleware, async (req, res, next) => {
  try {
    const assembly = await AssemblyModel.findById(req.params.id);
    if (!assembly) return res.status(404).json({ error: 'Asamblea no encontrada' });
    if (assembly.status !== 'active') {
      return res.status(400).json({ error: 'Solo se puede finalizar una asamblea activa' });
    }
    const updated = await AssemblyModel.updateStatus(req.params.id, 'finished');
    res.json(updated);
  } catch (err) {
    next(err);
  }
});

module.exports = router;
