import serial
import time
import firebase_admin
from firebase_admin import credentials
from firebase_admin import db
import datetime
import random
import platform
import os

# Initialize Firebase
# Get the directory where this script is located
script_dir = os.path.dirname(os.path.abspath(__file__))
cred_path = os.path.join(script_dir, 'mini-data-mang-2-firebase-adminsdk-fbsvc-87ba08bdde.json')
cred = credentials.Certificate(cred_path)
firebase_admin.initialize_app(cred, {
    'databaseURL': 'https://substation-2bfd3-default-rtdb.firebaseio.com/' 
})

# References to Firebase Realtime Database nodes
substation_ref = db.reference('Substation')
datalogs_ref = db.reference('dataLogs')

# Determine serial port based on operating system
if platform.system() == "Windows":
    serial_port = 'COM7'
else:
    serial_port = '/dev/ttyUSB0'

# Initialize serial connection
try:
    ser = serial.Serial(serial_port, 9600, timeout=1)
    print(f"Connected to serial port: {serial_port}")
    time.sleep(2)  # Wait for connection to establish
except serial.SerialException as e:
    print(f"Failed to connect to {serial_port}: {e}")
    exit(1)

try:
    while True:
        # Generate random data
        voltage = round(random.uniform(200.0, 240.0), 2)  # Voltage between 200-240 V
        current = round(random.uniform(5.0, 15.0), 2)    # Current between 5-15 A
        power = round(voltage * current, 2)              # Power = Voltage * Current
        data = f"{voltage},{current},{power}\n"
        
        # Send data to Arduino
        ser.write(data.encode())
        
        # Read response from Arduino
        if ser.in_waiting > 0:
            response = ser.readline().decode().strip()
            print(f"Received from Arduino: {response}")
            
            # Parse the response (assuming format: "voltage,current,power")
            try:
                voltage, current, power = map(float, response.split(','))
                
                # Format timestamp as DD-MM-YYYY HH:MM:SS in EAT (UTC+3)
                now = datetime.datetime.now()
                timestamp = now.strftime('%d-%m-%Y %H:%M:%S')
                
                # Prepare data for Firebase
                substation_data = {
                    'Voltage': voltage,
                    'Current': current,
                    'Power': power
                }
                datalog_entry = {
                    'voltage': voltage,
                    'current': current,
                    'power': power,
                    'timestamp': timestamp
                }
                
                # Update Substation node (real-time data)
                substation_ref.set(substation_data)
                print(f"Updated Substation: {substation_data}")
                
                # Add to dataLogs node (historical log)
                datalogs_ref.push(datalog_entry)
                print(f"Added to dataLogs: {datalog_entry}")
                
            except ValueError:
                print("Error: Invalid data format from Arduino")
        
        time.sleep(1)  # Wait before sending next data
except KeyboardInterrupt:
    print("Program terminated")
except Exception as e:
    print(f"An error occurred: {e}")
finally:
    ser.close()  # Close the serial port
    firebase_admin.delete_app(firebase_admin.get_app())  # Clean up Firebase app
