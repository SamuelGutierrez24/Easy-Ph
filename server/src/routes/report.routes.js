const express = require('express');
const PDFDocument = require('pdfkit');
const ExcelJS = require('exceljs');
const AssemblyModel = require('../models/assembly.model');
const ProposalModel = require('../models/proposal.model');
const AttendeeModel = require('../models/attendee.model');
const VoteModel = require('../models/vote.model');
const { authMiddleware } = require('../middleware/auth');

const router = express.Router();

// GET /api/reports/:assemblyId/pdf
router.get('/:assemblyId/pdf', authMiddleware, async (req, res, next) => {
  try {
    const assembly = await AssemblyModel.findById(req.params.assemblyId);
    if (!assembly) return res.status(404).json({ error: 'Asamblea no encontrada' });

    const proposals = await ProposalModel.findByAssembly(assembly.id);
    const attendees = await AttendeeModel.findByAssembly(assembly.id);
    const stats = await AssemblyModel.getStats(assembly.id);

    const doc = new PDFDocument({ margin: 50 });

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="Acta_${assembly.title.replace(/\s+/g, '_')}.pdf"`);
    doc.pipe(res);

    // Title
    doc.fontSize(22).font('Helvetica-Bold').text('ACTA DE ASAMBLEA', { align: 'center' });
    doc.moveDown(0.5);
    doc.fontSize(16).font('Helvetica').text(assembly.title, { align: 'center' });
    doc.moveDown(1);

    // Info
    doc.fontSize(11).font('Helvetica');
    doc.text(`Fecha programada: ${new Date(assembly.scheduled_at).toLocaleString('es-CO')}`);
    if (assembly.started_at) doc.text(`Inicio: ${new Date(assembly.started_at).toLocaleString('es-CO')}`);
    if (assembly.finished_at) doc.text(`Fin: ${new Date(assembly.finished_at).toLocaleString('es-CO')}`);
    doc.text(`Estado: ${assembly.status}`);
    doc.text(`Viviendas totales: ${stats.totalUnits}`);
    doc.text(`Asistentes registrados: ${stats.attendeeCount}`);
    doc.text(`Quórum requerido: ${stats.quorumPercentage}% (${stats.quorumNeeded} viviendas)`);
    doc.text(`Quórum alcanzado: ${stats.quorumReached ? 'SÍ' : 'NO'}`);
    doc.moveDown(1);

    // Attendees
    doc.fontSize(14).font('Helvetica-Bold').text('ASISTENTES REGISTRADOS');
    doc.moveDown(0.3);
    doc.fontSize(10).font('Helvetica');
    attendees.forEach((a, i) => {
      doc.text(`${i + 1}. ${a.full_name} — ${a.unit_identifier}`);
    });
    doc.moveDown(1);

    // Proposals & Results
    doc.fontSize(14).font('Helvetica-Bold').text('PROPUESTAS Y RESULTADOS');
    doc.moveDown(0.5);

    for (const proposal of proposals) {
      const voteStats = await VoteModel.getProposalStats(proposal.id);
      doc.fontSize(12).font('Helvetica-Bold').text(`${proposal.order_index + 1}. ${proposal.title}`);
      if (proposal.description) {
        doc.fontSize(10).font('Helvetica').text(proposal.description);
      }
      doc.fontSize(10).font('Helvetica');
      doc.text(`   Estado: ${proposal.status === 'closed' ? 'Votación cerrada' : proposal.status}`);
      doc.text(`   Votos a favor: ${voteStats.yesVotes}`);
      doc.text(`   Votos en contra: ${voteStats.noVotes}`);
      doc.text(`   Total votos: ${voteStats.totalVotes}`);
      if (voteStats.totalVotes > 0) {
        const result = voteStats.yesVotes > voteStats.noVotes ? 'APROBADA' : voteStats.yesVotes === voteStats.noVotes ? 'EMPATE' : 'RECHAZADA';
        doc.font('Helvetica-Bold').text(`   Resultado: ${result}`);
      }
      doc.moveDown(0.5);
    }

    doc.moveDown(2);
    doc.fontSize(9).font('Helvetica').text(`Acta generada automáticamente por Easy-Ph el ${new Date().toLocaleString('es-CO')}`, { align: 'center' });

    doc.end();
  } catch (err) {
    next(err);
  }
});

// GET /api/reports/:assemblyId/excel
router.get('/:assemblyId/excel', authMiddleware, async (req, res, next) => {
  try {
    const assembly = await AssemblyModel.findById(req.params.assemblyId);
    if (!assembly) return res.status(404).json({ error: 'Asamblea no encontrada' });

    const proposals = await ProposalModel.findByAssembly(assembly.id);
    const attendees = await AttendeeModel.findByAssembly(assembly.id);
    const stats = await AssemblyModel.getStats(assembly.id);

    const workbook = new ExcelJS.Workbook();

    // Sheet 1: Summary
    const summarySheet = workbook.addWorksheet('Resumen');
    summarySheet.columns = [
      { header: 'Campo', key: 'field', width: 30 },
      { header: 'Valor', key: 'value', width: 40 },
    ];
    summarySheet.addRow({ field: 'Asamblea', value: assembly.title });
    summarySheet.addRow({ field: 'Fecha Programada', value: new Date(assembly.scheduled_at).toLocaleString('es-CO') });
    summarySheet.addRow({ field: 'Estado', value: assembly.status });
    summarySheet.addRow({ field: 'Viviendas Totales', value: stats.totalUnits });
    summarySheet.addRow({ field: 'Asistentes', value: stats.attendeeCount });
    summarySheet.addRow({ field: 'Quórum Requerido', value: `${stats.quorumPercentage}% (${stats.quorumNeeded})` });
    summarySheet.addRow({ field: 'Quórum Alcanzado', value: stats.quorumReached ? 'SÍ' : 'NO' });

    // Style header
    summarySheet.getRow(1).font = { bold: true };
    summarySheet.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF4F46E5' } };
    summarySheet.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } };

    // Sheet 2: Attendees
    const attendeeSheet = workbook.addWorksheet('Asistentes');
    attendeeSheet.columns = [
      { header: '#', key: 'num', width: 5 },
      { header: 'Nombre Completo', key: 'name', width: 30 },
      { header: 'Vivienda', key: 'unit', width: 20 },
      { header: 'Fecha Registro', key: 'date', width: 25 },
    ];
    attendees.forEach((a, i) => {
      attendeeSheet.addRow({ num: i + 1, name: a.full_name, unit: a.unit_identifier, date: new Date(a.registered_at).toLocaleString('es-CO') });
    });
    attendeeSheet.getRow(1).font = { bold: true };
    attendeeSheet.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF4F46E5' } };
    attendeeSheet.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } };

    // Sheet 3: Results
    const resultsSheet = workbook.addWorksheet('Resultados');
    resultsSheet.columns = [
      { header: '#', key: 'num', width: 5 },
      { header: 'Propuesta', key: 'title', width: 40 },
      { header: 'A Favor', key: 'yes', width: 12 },
      { header: 'En Contra', key: 'no', width: 12 },
      { header: 'Total Votos', key: 'total', width: 12 },
      { header: 'Resultado', key: 'result', width: 15 },
    ];
    for (const [i, proposal] of proposals.entries()) {
      const voteStats = await VoteModel.getProposalStats(proposal.id);
      const result = voteStats.totalVotes === 0 ? 'Sin votos' : voteStats.yesVotes > voteStats.noVotes ? 'APROBADA' : voteStats.yesVotes === voteStats.noVotes ? 'EMPATE' : 'RECHAZADA';
      resultsSheet.addRow({
        num: i + 1,
        title: proposal.title,
        yes: voteStats.yesVotes,
        no: voteStats.noVotes,
        total: voteStats.totalVotes,
        result,
      });
    }
    resultsSheet.getRow(1).font = { bold: true };
    resultsSheet.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF4F46E5' } };
    resultsSheet.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } };

    // Sheet 4: Detailed votes
    const detailSheet = workbook.addWorksheet('Votos Detallados');
    detailSheet.columns = [
      { header: 'Propuesta', key: 'proposal', width: 35 },
      { header: 'Votante', key: 'voter', width: 25 },
      { header: 'Vivienda', key: 'unit', width: 15 },
      { header: 'Voto', key: 'vote', width: 12 },
      { header: 'Fecha/Hora', key: 'date', width: 25 },
    ];
    for (const proposal of proposals) {
      const votes = await VoteModel.getProposalVotes(proposal.id);
      for (const v of votes) {
        detailSheet.addRow({
          proposal: proposal.title,
          voter: v.full_name,
          unit: v.unit_identifier,
          vote: v.vote_value === 'yes' ? 'A Favor' : 'En Contra',
          date: new Date(v.voted_at).toLocaleString('es-CO'),
        });
      }
    }
    detailSheet.getRow(1).font = { bold: true };
    detailSheet.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF4F46E5' } };
    detailSheet.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } };

    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename="Acta_${assembly.title.replace(/\s+/g, '_')}.xlsx"`);

    await workbook.xlsx.write(res);
    res.end();
  } catch (err) {
    next(err);
  }
});

module.exports = router;
