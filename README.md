# NeuroTrack

NeuroTrack é um sistema IoT voltado para o monitoramento em tempo real de tremores motores, como os presentes na Doença de Parkinson. Ele combina captura de movimento por giroscópio (via ESP32 e MPU6050) com um Dashboard web moderno e reativo.

## 🛠 Estrutura do Projeto

O projeto é dividido em três módulos principais:

1. **`esp32_firmware/`**: Código em C++ para o microcontrolador ESP32. Lê a velocidade angular do giroscópio (MPU6050) via barramento I2C e envia para o servidor via Wi-Fi (HTTP POST). Também gerencia um botão físico para marcação do horário de medicação.
2. **`backend_api/`**: Servidor Node.js (Express). Recebe os dados do hardware e os distribui em tempo real via **Socket.IO** (WebSockets) para o Dashboard. Contém documentação Swagger na rota `/docs`.
3. **`web_dashboard/`**: Interface web desenvolvida em React + Vite. Recebe os dados via Socket.IO, renderiza gráficos ao vivo (Recharts) e traduz a velocidade angular em status clínicos ("Efeito ON" e "Efeito OFF").

## 🚀 Tecnologias

- **Hardware:** ESP32, Sensor MPU6050.
- **Backend:** Node.js, Express, Socket.IO, Swagger-UI.
- **Frontend:** React, TypeScript, Vite, Recharts.

## ⚙️ Como Executar

### 1. Iniciar o Backend
```bash
cd backend_api
npm install
node server.js
```
O backend rodará na porta `3000`. A documentação da API ficará em `http://localhost:3000/docs`.

### 2. Iniciar o Dashboard Web
```bash
cd web_dashboard
npm install
npm run dev
```
O painel abrirá no navegador (geralmente na porta `5173`).

### 3. Configurar o ESP32
Abra `esp32_firmware/esp32_firmware.ino` na IDE do Arduino.
- Altere o `ssid` e `password` para as credenciais da sua rede Wi-Fi.
- Altere o IP em `serverName` para o IP da máquina onde o Backend está rodando.
- Faça o upload para a placa.
