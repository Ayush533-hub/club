import express from 'express';
import { createServer } from 'node:http';
import { Server } from "socket.io";
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import cors from 'cors';
import { spawn } from 'child_process';


const app = express();
const server = createServer(app);

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOM =`group`;
app.use(express.static(join(__dirname, "../FrontEnd")));

app.get('/', (req, res) => {
  res.sendFile(join(__dirname, "../FrontEnd/Chatroom.html"));
});

app.get('/admin', (req, res) => {
  res.sendFile(join(__dirname, "../FrontEnd/Admin.html"));
});

app.get('/noticeboard', (req, res) => {
  res.sendFile(join(__dirname, "../FrontEnd/NoticeBoard.html"));
});

const io = new Server(server, {
  cors: {
    origin: "*",
    methods: ["GET", "POST"]
  }
});

// Track online users
const onlineUsers = new Set();

io.on('connection', (socket) => {
  console.log('User connected:', socket.id);

  // Listen for new user joining
  socket.on('newuser', (username) => {
    console.log(`User ${username} joined with socket id: ${socket.id}`);
    socket.username = username;
    socket.join(ROOM);
    onlineUsers.add(username);
    
    // Broadcast to all users in room that someone joined
    io.to(ROOM).emit('userJoined', { username: username });
    
    // Send list of all online users to the new user
    io.to(ROOM).emit('onlineUsers', Array.from(onlineUsers));
    
    console.log(`${username} joined room: ${ROOM}, Total users: ${onlineUsers.size}`);
  });

  socket.on('chat', (message) => {
    console.log(`Message from ${message.username}: ${message.text}`);
    // Broadcast to all users in the room including sender
    io.to(ROOM).emit('chat', message);
  }); 

  // Listen for notice posts to chatroom
  socket.on('postNotice', (notice) => {
    console.log(`Notice posted to chatroom: ${notice.title}`);
    const noticeMessage = {
      username: 'Admin Bot',
      text: `📢 **[${notice.club.toUpperCase()}] ${notice.title}**\n${notice.content}`,
      isNotice: true,
      noticeData: notice
    };
    io.to(ROOM).emit('chat', noticeMessage);
  });

  // Listen for notice creation
  socket.on('noticeCreated', (notice) => {
    console.log(`New notice created: ${notice.title}`);
    io.emit('noticeUpdated', { action: 'create', notice });
  });

  // Listen for notice deletion
  socket.on('noticeDeleted', (data) => {
    console.log(`Notice deleted: ${data.noticeId}`);
    io.emit('noticeUpdated', { action: 'delete', noticeId: data.noticeId });
  });

  socket.on('disconnect', () => {
    if (socket.username) {
      onlineUsers.delete(socket.username);
      io.to(ROOM).emit('userLeft', { username: socket.username });
      console.log(`${socket.username} disconnected. Remaining users: ${onlineUsers.size}`);
    }
    console.log('User disconnected:', socket.id);
  });
});

server.listen(4600, () => {
  console.log("server running at http://localhost:4600");
  
  // ============================================
  // SPAWN CHILD PROCESSES
  // ============================================
  console.log("\n🚀 Starting child processes...\n");
  
  // Spawn Routing.js
  const routingProcess = spawn('node', [join(__dirname, 'Routing.js')], {
    stdio: 'inherit',
    cwd: __dirname
  });
  
  routingProcess.on('error', (error) => {
    console.error('❌ Failed to start Routing.js:', error);
  });
  
  routingProcess.on('exit', (code) => {
    console.log(`⚠️ Routing.js exited with code ${code}`);
  });
  
  // Spawn index.js from root
  const indexProcess = spawn('node', [join(__dirname, '../../index.js')], {
    stdio: 'inherit',
    cwd: join(__dirname, '../..')
  });
  
  indexProcess.on('error', (error) => {
    console.error('❌ Failed to start index.js:', error);
  });
  
  indexProcess.on('exit', (code) => {
    console.log(`⚠️ index.js exited with code ${code}`);
  });
  
  // Handle server termination - cleanup child processes
  process.on('SIGINT', () => {
    console.log('\n🛑 Shutting down server and child processes...');
    routingProcess.kill();
    indexProcess.kill();
    server.close(() => {
      console.log('✅ Server closed');
      process.exit(0);
    });
  });
});
