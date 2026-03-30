const express = require('express');
const AttendeeModel = require('../models/attendee.model');
const AssemblyModel = require('../models/assembly.model');
const { authMiddleware } = require('../middleware/auth');

const router = express.Router();

// POST /api/join/:token - Register as attendee
router.post('/join/:token', async (req, res, next) => {
  try {
    const assembly = await AssemblyModel.findByToken(req.params.token);
    if (!assembly) return res.status(404).json({ error: 'Asamblea no encontrada' });
    if (assembly.status === 'draft') {
      return res.status(400).json({ error: 'La asamblea aún no está abierta para registro' });
    }
    if (assembly.status === 'finished') {
      return res.status(400).json({ error: 'La asamblea ya finalizó' });
    }

    const { fullName, unitIdentifier } = req.body;
    if (!fullName || !unitIdentifier) {
      return res.status(400).json({ error: 'Nombre completo y vivienda son requeridos' });
    }

    const attendee = await AttendeeModel.register({
      assemblyId: assembly.id,
      tenantId: assembly.tenant_id,
      fullName,
      unitIdentifier,
    });

    res.status(201).json({ attendee, assembly });
  } catch (err) {
    if (err.code === '23505') {
      return res.status(409).json({ error: 'Esta vivienda ya está registrada en la asamblea' });
    }
    next(err);
  }
});

// GET /api/join/:token/info - Get assembly info for voters
router.get('/join/:token/info', async (req, res, next) => {
  try {
    const assembly = await AssemblyModel.findByToken(req.params.token);
    if (!assembly) return res.status(404).json({ error: 'Asamblea no encontrada' });
    const registeredUnits = await AttendeeModel.getRegisteredUnits(assembly.id);
    const stats = await AssemblyModel.getStats(assembly.id);
    res.json({ assembly, registeredUnits, stats });
  } catch (err) {
    next(err);
  }
});

// GET /api/attendees/assembly/:assemblyId
router.get('/assembly/:assemblyId', authMiddleware, async (req, res, next) => {
  try {
    const attendees = await AttendeeModel.findByAssembly(req.params.assemblyId);
    res.json(attendees);
  } catch (err) {
    next(err);
  }
});

// DELETE /api/attendees/:id/unlock
router.delete('/:id/unlock', authMiddleware, async (req, res, next) => {
  try {
    await AttendeeModel.unlock(req.params.id);
    res.json({ message: 'Asistente desbloqueado' });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
