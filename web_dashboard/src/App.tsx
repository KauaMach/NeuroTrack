import { useState, useEffect } from 'react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, ReferenceLine } from 'recharts';
import { Activity, Pill, Clock, AlertTriangle, CheckCircle2, HeartPulse, Wifi, WifiOff } from 'lucide-react';
import { format } from 'date-fns';
import { io } from 'socket.io-client';

// Connect to the backend server dynamically based on where the app is being served
const socket = io(`http://${window.location.hostname}:3000`);

function App() {
  const [medTaken, setMedTaken] = useState(false);
  const [medTime, setMedTime] = useState<Date | null>(null);
  const [data, setData] = useState<any[]>([]);
  const [currentTremor, setCurrentTremor] = useState(0);
  const [isConnected, setIsConnected] = useState(false);
  const [hardwareMedStatus, setHardwareMedStatus] = useState(false);

  useEffect(() => {
    let timeoutId: number;

    // Listen for incoming sensor data
    socket.on('sensor-update', (incomingData) => {
      setIsConnected(true);
      clearTimeout(timeoutId);
      timeoutId = window.setTimeout(() => {
        setIsConnected(false);
      }, 3000);

      // incomingData: { accelX, accelY, accelZ, gyroX, gyroY, gyroZ, medicationTaken, timestamp }
      
      // O tremor do Parkinson (tipo "rolar pílulas") é fortemente rotacional.
      // O Giroscópio mede a velocidade de rotação em Graus por Segundo (deg/s).
      const gyroMagnitude = Math.sqrt(
        Math.pow(incomingData.gyroX, 2) + 
        Math.pow(incomingData.gyroY, 2) + 
        Math.pow(incomingData.gyroZ, 2)
      );
      
      // Como o giroscópio parado é = 0, não precisamos subtrair a gravidade!
      const displayIntensity = Number(gyroMagnitude.toFixed(2));

      setCurrentTremor(displayIntensity);

      // Update med status only if the hardware state explicitly changed!
      // This prevents the hardware from continuously overwriting the web button if it's just spamming 'false'
      if (incomingData.medicationTaken !== hardwareMedStatus) {
        setHardwareMedStatus(incomingData.medicationTaken);
        setMedTaken(incomingData.medicationTaken);
        
        if (incomingData.medicationTaken) {
          setMedTime(new Date(incomingData.timestamp));
        } else {
          // Efeito off
          setMedTime(null);
        }
      }

      const now = new Date(incomingData.timestamp || Date.now());

      setData(prevData => {
        const newData = [...prevData, {
          time: format(now, 'HH:mm:ss'),
          timestamp: now.getTime(),
          intensity: displayIntensity
        }];
        // Keep only last 60 readings
        if (newData.length > 60) return newData.slice(newData.length - 60);
        return newData;
      });
    });

    return () => {
      socket.off('sensor-update');
      clearTimeout(timeoutId);
    };
  }, [medTaken]);

  const handleMedicationClick = () => {
    if (!medTaken) {
      setMedTaken(true);
      setMedTime(new Date());
    } else {
      setMedTaken(false);
      setMedTime(null);
    }
  };

  const getStatusColor = () => {
    // Valores baseados em graus por segundo (deg/s)
    if (currentTremor < 40) return 'var(--success-color)';
    if (currentTremor < 80) return '#f59e0b'; // warning
    return 'var(--danger-color)';
  };

  return (
    <div className="dashboard-container">
      <header className="header">
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
            <h1><HeartPulse size={28} color="var(--accent-color)" /> NeuroTrack ESP32</h1>
            <span className={`status-badge ${isConnected ? 'status-active' : 'status-inactive'}`} style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
              {isConnected ? <Wifi size={14} /> : <WifiOff size={14} />}
              {isConnected ? 'Dispositivo Conectado' : 'Dispositivo Desconectado'}
            </span>
          </div>
          <p>Monitoramento de Tremores em Tempo Real</p>
        </div>
        <button 
          className={`medication-btn ${medTaken ? 'active' : ''}`}
          onClick={handleMedicationClick}
        >
          {medTaken ? <CheckCircle2 size={20} /> : <Pill size={20} />}
          {medTaken ? 'Medicação Ativa' : 'Registrar Medicação'}
        </button>
      </header>

      <div className="grid-cards">
        <div className="glass-card">
          <div className="card-header">
            <Activity size={20} color="var(--accent-color)" />
            <span>Intensidade Atual do Tremor</span>
          </div>
          <div className="card-value" style={{ color: getStatusColor() }}>
            {currentTremor.toFixed(1)} <span style={{ fontSize: '1rem', color: 'var(--text-secondary)' }}>deg/s</span>
          </div>
          <div className="card-subtitle">
            Velocidade Angular (Giroscópio MPU6050 via ESP32)
          </div>
        </div>

        <div className="glass-card">
          <div className="card-header">
            <AlertTriangle size={20} color="var(--danger-color)" />
            <span>Status Clínico Estimado</span>
          </div>
          <div className="card-value" style={{ fontSize: '1.5rem', marginTop: '1rem' }}>
            {currentTremor < 40 ? 'Estável (Efeito On)' : 'Tremores (Efeito Off)'}
          </div>
        </div>

        <div className="glass-card">
          <div className="card-header">
            <Clock size={20} color="var(--success-color)" />
            <span>Última Medicação</span>
          </div>
          <div className="card-value" style={{ fontSize: '1.5rem', marginTop: '1rem' }}>
            {medTime ? format(medTime, 'HH:mm') : 'Não registrada hoje'}
          </div>
          <div className="card-subtitle" style={{ marginTop: '0.5rem' }}>
            {medTaken ? <span className="status-badge status-active">Efeito Ativo</span> : <span className="status-badge status-inactive">Aguardando Dose</span>}
          </div>
        </div>
      </div>

      <div className="chart-container">
        <div className="chart-header">
          <div className="chart-title">
            <span className="live-indicator"></span>
            Evolução dos Tremores (Tempo Real)
          </div>
        </div>
        <ResponsiveContainer width="100%" height={300}>
          <LineChart data={data} margin={{ top: 5, right: 20, bottom: 5, left: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" vertical={false} />
            <XAxis dataKey="time" stroke="var(--text-secondary)" tick={{ fill: 'var(--text-secondary)' }} />
            <YAxis stroke="var(--text-secondary)" tick={{ fill: 'var(--text-secondary)' }} />
            <Tooltip 
              contentStyle={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-color)', borderRadius: '8px' }}
              itemStyle={{ color: 'var(--text-primary)' }}
            />
            {medTime && (
              <ReferenceLine 
                x={format(medTime, 'HH:mm:ss')} 
                stroke="var(--success-color)" 
                strokeDasharray="3 3" 
                label={{ position: 'top', value: 'Medicação', fill: 'var(--success-color)' }} 
              />
            )}
            <Line 
              type="monotone" 
              dataKey="intensity" 
              stroke="var(--accent-color)" 
              strokeWidth={3}
              dot={false}
              activeDot={{ r: 8, fill: 'var(--accent-color)' }}
              animationDuration={500}
              isAnimationActive={false} // Disable animation for real-time smoothness
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

export default App;
