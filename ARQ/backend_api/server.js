const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');

const app = express();
const server = http.createServer(app);

// Enable CORS for React frontend
app.use(cors());
app.use(express.json());

const io = new Server(server, {
  cors: {
    origin: "*",
    methods: ["GET", "POST"]
  }
});

// Variable to store the last reading
let lastData = null;

// Endpoint that receives data from ESP32
app.post('/api/sensor-data', (req, res) => {
  const data = req.body;
  
  if (!data) {
    return res.status(400).send('No data provided');
  }

  // Add timestamp
  const dataWithTime = {
    ...data,
    timestamp: new Date().toISOString()
  };

  lastData = dataWithTime;
  
  // Log received data
  console.log('Data received from ESP32:', dataWithTime);

  // Broadcast to all connected clients (React Dashboard)
  io.emit('sensor-update', dataWithTime);

  res.status(200).json({ message: 'Data received successfully', data: dataWithTime });
});

// Basic endpoint to check status or get last data
app.get('/api/sensor-data', (req, res) => {
  res.json(lastData || { message: "No data received yet" });
});

// Socket.io connection logging
io.on('connection', (socket) => {
  console.log('A client connected (Dashboard):', socket.id);

  if (lastData) {
    socket.emit('sensor-update', lastData);
  }

  socket.on('disconnect', () => {
    console.log('Client disconnected:', socket.id);
  });
});

const PORT = 3000;
server.listen(PORT, '0.0.0.0', () => {
  console.log(`Backend Server running on port ${PORT}`);
});
