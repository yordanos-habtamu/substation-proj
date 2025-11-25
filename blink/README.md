# Blink - Arduino Firebase Data Logger

This project sends sensor data from an Arduino to Firebase Realtime Database.

## Setup Instructions

### 1. Firebase Credentials

You need to set up your Firebase credentials to use this project:

1. Go to [Firebase Console](https://console.firebase.google.com/)
2. Select your project (or create a new one)
3. Go to **Project Settings** → **Service Accounts**
4. Click **Generate New Private Key**
5. Save the downloaded JSON file as `firebase-credentials.json` in this directory

**Important:** The file must be named exactly `firebase-credentials.json` or you can customize the filename in `send.py`.

A template file `firebase-credentials.template.json` is provided to show the expected structure.

### 2. Firebase Database URL

Update the `databaseURL` in `send.py` (line 17) with your Firebase Realtime Database URL:
```python
'databaseURL': 'https://your-project-id-default-rtdb.firebaseio.com/'
```

### 3. Serial Port Configuration

The script automatically detects your OS and uses:
- **Windows:** `COM7` (you may need to change this)
- **Linux/Mac:** `/dev/ttyUSB0`

Update the port in `send.py` if your Arduino is on a different port.

### 4. Install Dependencies

```bash
pip install -r requirements.txt
```

### 5. Run the Script

```bash
python send.py
```

## Security Note

**Never commit your actual `firebase-credentials.json` file to Git!** It contains sensitive information. The `.gitignore` file is already configured to exclude it.
