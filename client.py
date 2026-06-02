#!/usr/bin/env python3
"""
AttendSync - Raspberry Pi RFID Attendance Client
RFID Reader: RC522 (via SPI)
Buzzer (+)  : BCM GPIO 18 (Physical Pin 12)
GND         : GND (Physical Pin 6)
"""

import sys
import time
import requests
import RPi.GPIO as GPIO
import mfrc522

# Configuration
BUZZER_PIN = 18
SERVER_URL = "http://localhost:5000/api/attendance"

# Setup GPIO
GPIO.setmode(GPIO.BCM)
GPIO.setwarnings(False)
GPIO.setup(BUZZER_PIN, GPIO.OUT)
GPIO.output(BUZZER_PIN, GPIO.LOW)

def beep(duration, count=1):
    """Flashes the buzzer pin HIGH and LOW."""
    for i in range(count):
        GPIO.output(BUZZER_PIN, GPIO.HIGH)
        time.sleep(duration)
        GPIO.output(BUZZER_PIN, GPIO.LOW)
        if i < count - 1:
            time.sleep(0.1)

def send_attendance_payload(uid_hex):
    """POSTs the raw UID hex string to the local server API."""
    payload = {"uid": uid_hex}
    headers = {"Content-Type": "application/json"}
    
    print(f"📡 Card Detected: UID={uid_hex}. Sending to server...")
    
    try:
        res = requests.post(SERVER_URL, json=payload, headers=headers, timeout=3)
        data = res.json()
        
        if res.status_code == 200:
            role = data.get("role")
            if role == "faculty":
                print("🔔 Session Opened by Faculty!")
                beep(1.0, 1) # 1s long beep for Faculty
            else:
                print("✅ Attendance logged successfully!")
                beep(2.0, 1) # 2s beep for Student
        else:
            status = data.get("status")
            print(f"❌ Scan Denied: {data.get('message')}")
            if status == "inactive_session":
                beep(0.1, 3) # 3 short beeps for inactive session
            else:
                beep(0.1, 2) # 2 short beeps for unregistered/general errors
                
    except requests.exceptions.RequestException as e:
        print(f"❌ Connection error: {e}")
        beep(0.08, 4) # 4 rapid short error beeps

def main():
    print("\n--- AttendSync Raspberry Pi Client Started ---")
    
    try:
        reader = mfrc522.MFRC522()
        print("RC522 module ready. Waiting for cards...")
    except Exception as e:
        print(f"❌ Failed to load MFRC522: {e}")
        sys.exit(1)
        
    beep(0.15, 2)
    
    try:
        while True:
            # Request card presence
            (status, TagType) = reader.MFRC522_Request(reader.PICC_REQIDL)
            
            if status == reader.MI_OK:
                # Retrieve card UID
                (status, uid) = reader.MFRC522_Anticoll()
                
                if status == reader.MI_OK:
                    # Parse bytes to hex string
                    uid_str = "".join([f"{x:02X}" for x in uid[:4]])
                    send_attendance_payload(uid_str)
                    
                    # Prevent duplicate reads by halts
                    reader.PICC_HaltA()
                    reader.MFRC522_StopCrypto1()
                    time.sleep(2.5) # Wait 2.5 seconds
                    
            time.sleep(0.1)
            
    except KeyboardInterrupt:
        print("\n👋 Shutting down client.")
    finally:
        GPIO.cleanup()
        print("GPIO resources cleaned.")

if __name__ == "__main__":
    main()
