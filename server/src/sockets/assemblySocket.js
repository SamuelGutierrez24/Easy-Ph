const AssemblyModel = require('../models/assembly.model');
const ProposalModel = require('../models/proposal.model');
const AttendeeModel = require('../models/attendee.model');
const VoteModel = require('../models/vote.model');

function setupSockets(io) {
  io.on('connection', (socket) => {
    console.log(`🔌 Socket connected: ${socket.id}`);

    // Join assembly room
    socket.on('join-assembly', async (assemblyId) => {
      socket.join(assemblyId);
      socket.assemblyId = assemblyId;
      console.log(`Socket ${socket.id} joined assembly ${assemblyId}`);

      // Send current state
      try {
        const assembly = await AssemblyModel.findById(assemblyId);
        const stats = await AssemblyModel.getStats(assemblyId);
        const proposals = await ProposalModel.findByAssembly(assemblyId);
        const attendees = await AttendeeModel.findByAssembly(assemblyId);
        const votingProposal = await ProposalModel.getVotingProposal(assemblyId);

        let voteStats = null;
        let voterIds = [];
        if (votingProposal) {
          voteStats = await VoteModel.getProposalStats(votingProposal.id);
          voterIds = await VoteModel.getVoterIdsForProposal(votingProposal.id);
        }

        socket.emit('assembly:state', {
          assembly,
          stats,
          proposals,
          attendees,
          votingProposal,
          voteStats,
          voterIds,
        });
      } catch (err) {
        console.error('Error sending assembly state:', err.message);
      }
    });

    // Attendee registered
    socket.on('attendee:registered', async (assemblyId) => {
      try {
        const stats = await AssemblyModel.getStats(assemblyId);
        const attendees = await AttendeeModel.findByAssembly(assemblyId);
        io.to(assemblyId).emit('attendee:list-updated', { attendees, stats });
      } catch (err) {
        console.error('Error updating attendee list:', err.message);
      }
    });

    // Attendee unlocked
    socket.on('attendee:unlocked', async (assemblyId) => {
      try {
        const stats = await AssemblyModel.getStats(assemblyId);
        const attendees = await AttendeeModel.findByAssembly(assemblyId);
        io.to(assemblyId).emit('attendee:list-updated', { attendees, stats });
      } catch (err) {
        console.error('Error updating after unlock:', err.message);
      }
    });

    // Assembly started
    socket.on('assembly:start', async (assemblyId) => {
      try {
        const assembly = await AssemblyModel.findById(assemblyId);
        io.to(assemblyId).emit('assembly:started', assembly);
      } catch (err) {
        console.error('Error starting assembly:', err.message);
      }
    });

    // Assembly finished
    socket.on('assembly:finish', async (assemblyId) => {
      try {
        const assembly = await AssemblyModel.findById(assemblyId);
        const proposals = await ProposalModel.findByAssembly(assemblyId);
        const results = [];
        for (const p of proposals) {
          const stats = await VoteModel.getProposalStats(p.id);
          results.push({ ...p, ...stats });
        }
        io.to(assemblyId).emit('assembly:finished', { assembly, results });
      } catch (err) {
        console.error('Error finishing assembly:', err.message);
      }
    });

    // Proposal activated
    socket.on('proposal:activate', async ({ assemblyId, proposalId }) => {
      try {
        const proposal = await ProposalModel.findById(proposalId);
        io.to(assemblyId).emit('proposal:activated', proposal);
      } catch (err) {
        console.error('Error activating proposal:', err.message);
      }
    });

    // Proposal closed
    socket.on('proposal:close', async ({ assemblyId, proposalId }) => {
      try {
        const results = await ProposalModel.getResults(proposalId);
        const proposals = await ProposalModel.findByAssembly(assemblyId);
        io.to(assemblyId).emit('proposal:closed', { results, proposals });
      } catch (err) {
        console.error('Error closing proposal:', err.message);
      }
    });

    // Vote cast
    socket.on('vote:cast', async ({ assemblyId, proposalId }) => {
      try {
        const stats = await VoteModel.getProposalStats(proposalId);
        const voterIds = await VoteModel.getVoterIdsForProposal(proposalId);
        const attendeeCount = await AttendeeModel.countByAssembly(assemblyId);
        io.to(assemblyId).emit('vote:updated', {
          proposalId,
          stats,
          voterIds,
          allVoted: stats.totalVotes >= attendeeCount,
        });
      } catch (err) {
        console.error('Error updating vote:', err.message);
      }
    });

    // Assembly opened for registration
    socket.on('assembly:opened', async (assemblyId) => {
      try {
        const assembly = await AssemblyModel.findById(assemblyId);
        io.to(assemblyId).emit('assembly:opened', assembly);
      } catch (err) {
        console.error('Error opening assembly:', err.message);
      }
    });

    socket.on('disconnect', () => {
      console.log(`🔌 Socket disconnected: ${socket.id}`);
    });
  });
}

module.exports = { setupSockets };
