const http = require('http');
const { Server } = require('socket.io');
const app = require('./src/app');
const { setupSockets } = require('./src/sockets/assemblySocket');
require('dotenv').config();

const PORT = process.env.PORT || 3001;

const server = http.createServer(app);

const io = new Server(server, {
  cors: {
    origin: process.env.CLIENT_URL || 'http://localhost:5173',
    methods: ['GET', 'POST'],
  },
});

setupSockets(io);

server.listen(PORT, () => {
  console.log(`🚀 Easy-Ph server running on port ${PORT}`);
  console.log(`📡 WebSocket server ready`);
  console.log(`🌐 Client URL: ${process.env.CLIENT_URL || 'http://localhost:5173'}`);
});
