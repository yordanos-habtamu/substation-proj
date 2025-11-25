String command = ""; // Stores incoming serial data
bool ledState = false; // Tracks LED state
int blinkDelay = 1000; // Default blink delay (ms)

void setup() {
  pinMode(13, OUTPUT); // Set LED pin (13) as output
  Serial.begin(9600); // Start serial communication at 9600 baud
  command.reserve(50); // Reserve memory for command string
  Serial.println("Ready to receive commands (ON, OFF, or delay in ms)");
}

void loop() {
  // Check for incoming serial data
  while (Serial.available() > 0) {
    char c = Serial.read(); // Read one character
    if (c == '\n') { // End of command (newline)
      processCommand(command); // Process the received command
      command = ""; // Clear command buffer
    } else {
      command += c; // Append character to command
    }
  }

  // If LED is in blinking mode, handle blinking
  if (blinkDelay > 0) {
    digitalWrite(13, HIGH);
    delay(blinkDelay);
    digitalWrite(13, LOW);
    delay(blinkDelay);
  }
}

void processCommand(String cmd) {
  cmd.trim(); // Remove whitespace
  Serial.print("Received: ");
  Serial.println(cmd);

  if (cmd.equalsIgnoreCase("ON")) {
    digitalWrite(13, HIGH); // Turn LED on
    blinkDelay = 0; // Stop blinking
    ledState = true;
    Serial.println("LED ON");
  }
  else if (cmd.equalsIgnoreCase("OFF")) {
    digitalWrite(13, LOW); // Turn LED off
    blinkDelay = 0; // Stop blinking
    ledState = false;
    Serial.println("LED OFF");
  }
  else {
    // Try to parse as a number (blink delay in ms)
    int delayValue = cmd.toInt();
    if (delayValue > 0) { // Valid number
      blinkDelay = delayValue; // Set new blink delay
      ledState = false; // LED will blink, not stay on
      Serial.print("Blinking with delay: ");
      Serial.print(blinkDelay);
      Serial.println(" ms");
    } else {
      Serial.println("Invalid command. Use ON, OFF, or a number (ms)");
    }
  }
}
