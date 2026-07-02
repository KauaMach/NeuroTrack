const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');
const swaggerUi = require('swagger-ui-express');
const swaggerJsdoc = require('swagger-jsdoc');

const app = express();
const server = http.createServer(app);

// Enable CORS for React frontend
app.use(cors());
app.use(express.json());

// Swagger Configuration
const swaggerOptions = {
  definition: {
    openapi: '3.0.0',
    info: {
      title: 'NeuroTrack ESP32 API',
      version: '1.0.0',
      description: 'API para receber dados do ESP32 e enviar ao Dashboard Web'
    },
    servers: [
      {
        url: 'http://localhost:3000',
        description: 'Servidor Local'
      }
    ]
  },
  apis: ['./server.js']
};

const swaggerDocs = swaggerJsdoc(swaggerOptions);
app.use('/docs', swaggerUi.serve, swaggerUi.setup(swaggerDocs));

const io = new Server(server, {
  cors: {
    origin: "*",
    methods: ["GET", "POST"]
  }
});

// Variable to store the last reading
let lastData = null;

/**
 * @swagger
 * /api/sensor-data:
 *   post:
 *     summary: Recebe os dados brutos do MPU6050 via ESP32
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               accelX:
 *                 type: number
 *               accelY:
 *                 type: number
 *               accelZ:
 *                 type: number
 *               gyroX:
 *                 type: number
 *               gyroY:
 *                 type: number
 *               gyroZ:
 *                 type: number
 *               medicationTaken:
 *                 type: boolean
 *     responses:
 *       200:
 *         description: Dados recebidos com sucesso e disparados via WebSocket
 */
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

/**
 * @swagger
 * /api/sensor-data:
 *   get:
 *     summary: Retorna a última leitura enviada pelo ESP32
 *     responses:
 *       200:
 *         description: Retorna os últimos dados registrados e o timestamp
 */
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
