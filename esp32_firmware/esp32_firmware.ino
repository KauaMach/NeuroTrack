#include <Wire.h>
#include <WiFi.h>
#include <HTTPClient.h>

//  Configurações do Wi-Fi
const char *ssid = "km";
const char *password = "km123456";

// URL do servidor (onde o Dashboard ou Backend estará recebendo os dados)
const char *serverName = "http://10.135.209.120:3000/api/sensor-data";

const int MPU_ADDR = 0x68; // Endereço I2C do MPU6050

// Pino do botão para registrar a medicação
const int buttonPin = 15;
bool medTaken = false;
unsigned long medTime = 0;

unsigned long lastTime = 0;
unsigned long timerDelay = 1000; // Enviar dados a cada 1 segundo (ajuste conforme necessário)

void setup()
{
  Serial.begin(115200);

  pinMode(buttonPin, INPUT_PULLUP);

  // Forçar os pinos padrão de I2C do ESP32 (SDA = 21, SCL = 22)
  Wire.begin(21, 22);

  // Acordar o MPU6050 via Wire puro
  Wire.beginTransmission(MPU_ADDR);
  Wire.write(0x6B); // Registrador PWR_MGMT_1
  Wire.write(0);    // Escrever 0 acorda o sensor
  if (Wire.endTransmission(true) == 0)
  {
    Serial.println("MPU6050 Iniciado com sucesso (Via Wire Bruto)!");
  }
  else
  {
    Serial.println("Falha de comunicacao basica no barramento I2C.");
  }

  // Conectar ao WiFi
  WiFi.begin(ssid, password);
  Serial.println("Conectando ao WiFi...");
  while (WiFi.status() != WL_CONNECTED)
  {
    delay(500);
    Serial.print(".");
  }
  Serial.println("");
  Serial.print("Conectado à rede! Endereço IP: ");
  Serial.println(WiFi.localIP());
}

void loop()
{
  // Leitura do botão (com debounce básico para evitar múltiplos cliques)
  if (digitalRead(buttonPin) == LOW)
  {
    if (!medTaken)
    {
      medTaken = true;
      medTime = millis();
      Serial.println("====== Medicação registrada! ======");
    }
    delay(300); // Tempo de debounce
  }

  // Resetar status de medicação após 4 horas (exemplo: 14400000 milissegundos)
  // Dependendo do medicamento, o tempo de efeito pode variar.
  if (medTaken && (millis() - medTime > 14400000))
  {
    medTaken = false;
    Serial.println("====== Fim do efeito estimado da medicação ======");
  }

  // Enviar dados do sensor em intervalos definidos
  if ((millis() - lastTime) > timerDelay)
  {
    if (WiFi.status() == WL_CONNECTED)
    {
      // Fazer a leitura manual via I2C
      Wire.beginTransmission(MPU_ADDR);
      Wire.write(0x3B); // Começa lendo pelo registrador 0x3B (ACCEL_XOUT_H)
      Wire.endTransmission(false);
      Wire.requestFrom(MPU_ADDR, 14, true); // Pede 14 bytes (Accel, Temp, Gyro)

      int16_t AcX = Wire.read() << 8 | Wire.read();
      int16_t AcY = Wire.read() << 8 | Wire.read();
      int16_t AcZ = Wire.read() << 8 | Wire.read();
      int16_t Tmp = Wire.read() << 8 | Wire.read();
      int16_t GyX = Wire.read() << 8 | Wire.read();
      int16_t GyY = Wire.read() << 8 | Wire.read();
      int16_t GyZ = Wire.read() << 8 | Wire.read();

      // Convertendo os dados brutos (Raw) para valores em m/s^2 e deg/s (Padrão Adafruit)
      // Range = +/- 2g (1g = 16384) -> m/s^2 = raw * 9.81 / 16384
      float accelX = AcX * 9.81 / 16384.0;
      float accelY = AcY * 9.81 / 16384.0;
      float accelZ = AcZ * 9.81 / 16384.0;

      // Range = +/- 250 deg/s (1 deg/s = 131 LSB) -> rad/s ou deg/s = raw / 131.0
      float gyroX = GyX / 131.0;
      float gyroY = GyY / 131.0;
      float gyroZ = GyZ / 131.0;

      HTTPClient http;
      http.begin(serverName);
      http.addHeader("Content-Type", "application/json");

      // Criar JSON string com os dados
      String httpRequestData = "{";
      httpRequestData += "\"accelX\":" + String(accelX, 4) + ",";
      httpRequestData += "\"accelY\":" + String(accelY, 4) + ",";
      httpRequestData += "\"accelZ\":" + String(accelZ, 4) + ",";
      httpRequestData += "\"gyroX\":" + String(gyroX, 4) + ",";
      httpRequestData += "\"gyroY\":" + String(gyroY, 4) + ",";
      httpRequestData += "\"gyroZ\":" + String(gyroZ, 4) + ",";
      httpRequestData += "\"medicationTaken\":" + String(medTaken ? "true" : "false");
      httpRequestData += "}";

      // Enviar requisição POST para o backend
      int httpResponseCode = http.POST(httpRequestData);

      if (httpResponseCode > 0)
      {
        Serial.print("Código de Resposta HTTP: ");
        Serial.println(httpResponseCode);
      }
      else
      {
        Serial.print("Erro no envio (HTTP): ");
        Serial.println(httpResponseCode);
      }
      http.end(); // Liberar recursos
    }
    else
    {
      Serial.println("Erro: WiFi Desconectado. Tentando reconectar...");
      WiFi.reconnect();
    }
    lastTime = millis(); // Atualizar temporizador
  }
}
