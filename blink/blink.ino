void setup() {
  // Initialize serial communication at 9600 baud rate
  Serial.begin(9600);
  while (!Serial) {
    ; // Wait for serial port to connect (needed for some boards)
  }
}

void loop() {
  // Check if data is available to read
  if (Serial.available() > 0) {
    // Read the incoming string until a newline character
    String data = Serial.readStringUntil('\n');
    
    // Parse the comma-separated values
    float voltage = 0.0, current = 0.0, power = 0.0;
    int comma1 = data.indexOf(',');
    int comma2 = data.indexOf(',', comma1 + 1);
    
    if (comma1 != -1 && comma2 != -1) {
      voltage = data.substring(0, comma1).toFloat();
      current = data.substring(comma1 + 1, comma2).toFloat();
      power = data.substring(comma2 + 1).toFloat();
      
      // Print received values to Serial Monitor
      Serial.print("Received - Voltage: ");
      Serial.print(voltage, 2); // 2 decimal places
      Serial.print(" V, Current: ");
      Serial.print(current, 2);
      Serial.print(" A, Power: ");
      Serial.print(power, 2);
      Serial.println(" W");
      
      // Send the values back to the PC
      Serial.print(voltage, 2);
      Serial.print(",");
      Serial.print(current, 2);
      Serial.print(",");
      Serial.print(power, 2);
      Serial.println();
    } else {
      // Handle invalid data format
      Serial.println("Error: Invalid data format");
    }
  }
}
