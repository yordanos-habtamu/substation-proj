@echo off
REM ================================================================
REM   Final Project Runner - Windows Batch Script
REM   This script automates the setup and execution of the project
REM ================================================================

echo ===============================================
echo   Final Project Setup and Runner
echo ===============================================
echo.

REM Store the project root directory
set "PROJECT_DIR=%~dp0"
cd /d "%PROJECT_DIR%"

echo DEBUG: Project directory is: %PROJECT_DIR%
echo.

REM ================================================================
REM Step 1: Check for Python installation
REM ================================================================
echo [1/6] Checking Python installation...
python --version >nul 2>&1
if %ERRORLEVEL% NEQ 0 (
    echo [ERROR] Python is not installed or not in PATH.
    echo.
    echo Please install Python 3.7+ from https://www.python.org/downloads/
    echo Make sure to check "Add Python to PATH" during installation.
    echo.
    echo Alternatively, try installing via winget:
    echo   winget install Python.Python.3.12
    echo.
    pause
    exit /b 1
)
echo [OK] Python is installed.
python --version
echo.

REM ================================================================
REM Step 2: Check for Arduino CLI installation
REM ================================================================
echo [2/6] Checking Arduino CLI installation...
arduino-cli version >nul 2>&1
if %ERRORLEVEL% NEQ 0 (
    echo [WARNING] Arduino CLI is not installed.
    echo.
    
    REM First, try winget (fast if available)
    echo Attempting installation via winget...
    winget --version >nul 2>&1
    if %ERRORLEVEL% EQU 0 (
        echo Winget is available. Installing Arduino CLI...
        winget install --id ArduinoSA.CLI --exact --silent --accept-source-agreements --accept-package-agreements
        
        if %ERRORLEVEL% EQU 0 (
            echo [OK] Arduino CLI installed via winget.
            
            REM Add to current session PATH
            set "PATH=%PATH%;%LOCALAPPDATA%\Programs\Arduino CLI"
            set "PATH=%PATH%;%ProgramFiles%\Arduino CLI"
            
            REM Verify it's accessible now
            arduino-cli version >nul 2>&1
            if %ERRORLEVEL% NEQ 0 (
                echo [WARNING] Installed but not in PATH. Trying common locations...
                if exist "%LOCALAPPDATA%\Programs\Arduino CLI\arduino-cli.exe" (
                    set "PATH=%PATH%;%LOCALAPPDATA%\Programs\Arduino CLI"
                )
                if exist "%ProgramFiles%\Arduino CLI\arduino-cli.exe" (
                    set "PATH=%PATH%;%ProgramFiles%\Arduino CLI"
                )
            )
        ) else (
            echo [WARNING] Winget installation failed. Error code: %ERRORLEVEL%
            goto :manual_arduino_install
        )
    ) else (
        echo [WARNING] Winget is not available on this system.
        goto :manual_arduino_install
    )
    
    REM Verify installation
    arduino-cli version >nul 2>&1
    if %ERRORLEVEL% EQU 0 (
        echo [OK] Arduino CLI is ready!
        arduino-cli version
        set SKIP_ARDUINO_UPLOAD=0
        goto :arduino_install_done
    ) else (
        echo [ERROR] Installation succeeded but Arduino CLI still not accessible.
        goto :manual_arduino_install
    )
)

REM Arduino CLI already installed
echo [OK] Arduino CLI is already installed.
arduino-cli version
set SKIP_ARDUINO_UPLOAD=0
goto :arduino_install_done

:manual_arduino_install
echo.
echo ================================================================
echo   Downloading Arduino CLI directly...
echo ================================================================
echo.

REM Create temp directory for download
set "ARDUINO_INSTALL_DIR=%LOCALAPPDATA%\Programs\Arduino CLI"
if not exist "%ARDUINO_INSTALL_DIR%" mkdir "%ARDUINO_INSTALL_DIR%"

REM Detect architecture
if "%PROCESSOR_ARCHITECTURE%"=="AMD64" (
    set "ARDUINO_ARCH=Windows_64bit"
) else (
    set "ARDUINO_ARCH=Windows_32bit"
)

echo Downloading Arduino CLI for %ARDUINO_ARCH%...
echo This may take a minute...
echo.

REM Download using PowerShell
powershell -Command "& { $ProgressPreference = 'SilentlyContinue'; try { Invoke-WebRequest -Uri 'https://downloads.arduino.cc/arduino-cli/arduino-cli_latest_%ARDUINO_ARCH%.zip' -OutFile '%TEMP%\arduino-cli.zip' -UseBasicParsing; exit 0 } catch { Write-Host 'Download failed:' $_.Exception.Message; exit 1 } }"

if %ERRORLEVEL% NEQ 0 (
    echo [ERROR] Failed to download Arduino CLI.
    echo.
    echo Please check:
    echo   1. Internet connection is working
    echo   2. Firewall is not blocking downloads
    echo.
    echo You can skip Arduino upload if you've already uploaded the code.
    set /p SKIP_ARDUINO="Skip Arduino upload and continue? (Y/N): "
    if /i "%SKIP_ARDUINO%"=="Y" (
        echo [OK] Skipping Arduino upload.
        set SKIP_ARDUINO_UPLOAD=1
        goto :arduino_install_done
    ) else (
        echo Script cannot continue without Arduino CLI.
        pause
        exit /b 1
    )
)

echo Extracting Arduino CLI...
powershell -Command "& { Expand-Archive -Path '%TEMP%\arduino-cli.zip' -DestinationPath '%ARDUINO_INSTALL_DIR%' -Force }"

if %ERRORLEVEL% NEQ 0 (
    echo [ERROR] Failed to extract Arduino CLI.
    pause
    exit /b 1
)

REM Clean up zip file
del "%TEMP%\arduino-cli.zip" >nul 2>&1

REM Add to current session PATH
set "PATH=%PATH%;%ARDUINO_INSTALL_DIR%"

echo [OK] Arduino CLI installed to: %ARDUINO_INSTALL_DIR%

REM Verify installation
arduino-cli version >nul 2>&1
if %ERRORLEVEL% NEQ 0 (
    echo [ERROR] Arduino CLI installed but not working properly.
    pause
    exit /b 1
)

echo [OK] Arduino CLI is ready!
arduino-cli version
set SKIP_ARDUINO_UPLOAD=0

:arduino_install_done

REM ================================================================
REM Step 3: Setup Python Virtual Environment
REM ================================================================
echo [3/6] Setting up Python environment...
cd /d "%PROJECT_DIR%\blink"

REM Check if venv exists and is valid
if exist "venv\" (
    echo Checking if virtual environment is valid...
    call venv\Scripts\activate.bat >nul 2>&1
    if %ERRORLEVEL% NEQ 0 (
        echo [WARNING] Existing venv is broken (probably from folder move/extraction).
        echo Deleting and recreating virtual environment...
        rmdir /s /q venv
        python -m venv venv
        if %ERRORLEVEL% NEQ 0 (
            echo [ERROR] Failed to create virtual environment.
            pause
            exit /b 1
        )
        echo [OK] Virtual environment recreated.
    ) else (
        echo [OK] Virtual environment exists and is valid.
    )
) else (
    echo Creating virtual environment...
    python -m venv venv
    if %ERRORLEVEL% NEQ 0 (
        echo [ERROR] Failed to create virtual environment.
        pause
        exit /b 1
    )
    echo [OK] Virtual environment created.
)

echo Activating virtual environment...
call venv\Scripts\activate.bat
if %ERRORLEVEL% NEQ 0 (
    echo [ERROR] Failed to activate virtual environment.
    pause
    exit /b 1
)

echo Installing Python dependencies...
pip install --upgrade pip >nul 2>&1
pip install -r requirements.txt
if %ERRORLEVEL% NEQ 0 (
    echo [ERROR] Failed to install dependencies.
    pause
    exit /b 1
)
echo [OK] Dependencies installed.
echo.

REM ================================================================
REM Step 4: Upload Arduino Code
REM ================================================================
echo [4/6] Uploading Arduino code...

if %SKIP_ARDUINO_UPLOAD%==1 (
    echo [SKIPPED] Arduino upload skipped as requested.
    echo.
    goto :skip_arduino
)

REM Update Arduino CLI core index
echo Updating Arduino board definitions...
arduino-cli core update-index
if %ERRORLEVEL% NEQ 0 (
    echo [WARNING] Failed to update Arduino core index. Continuing anyway...
)

REM Try to detect connected board
echo Detecting connected Arduino board...
arduino-cli board list

REM Prompt for board type and port
echo.
echo Please enter your Arduino board FQBN (e.g., arduino:avr:uno, arduino:avr:mega):
echo Common options:
echo   - arduino:avr:uno (Arduino Uno)
echo   - arduino:avr:mega (Arduino Mega)
echo   - arduino:avr:nano (Arduino Nano)
set /p BOARD_FQBN="Board FQBN: "

echo.
echo Please enter the COM port (e.g., COM3, COM7):
set /p ARDUINO_PORT="COM Port: "

REM Install the core if needed
echo Installing/updating Arduino core...
for /f "tokens=1,2 delims=:" %%a in ("%BOARD_FQBN%") do (
    set PLATFORM=%%a:%%b
)
arduino-cli core install %PLATFORM%
if %ERRORLEVEL% NEQ 0 (
    echo [WARNING] Failed to install core. It may already be installed.
)

REM Compile the sketch
echo Compiling Arduino sketch...
arduino-cli compile --fqbn %BOARD_FQBN% "%PROJECT_DIR%\blink\blink.ino"
if %ERRORLEVEL% NEQ 0 (
    echo [ERROR] Failed to compile Arduino sketch.
    echo Please check the board FQBN and try again.
    pause
    exit /b 1
)
echo [OK] Sketch compiled successfully.

REM Upload to board
echo Uploading to Arduino board on %ARDUINO_PORT%...
arduino-cli upload -p %ARDUINO_PORT% --fqbn %BOARD_FQBN% "%PROJECT_DIR%\blink\blink.ino"
if %ERRORLEVEL% NEQ 0 (
    echo [ERROR] Failed to upload sketch to Arduino.
    echo Please check:
    echo   1. The board is connected to %ARDUINO_PORT%
    echo   2. The board type (%BOARD_FQBN%) is correct
    echo   3. No other program is using the serial port
    pause
    exit /b 1
)
echo [OK] Sketch uploaded successfully.
echo.

:skip_arduino

REM ================================================================
REM Step 5: Run Python Script
REM ================================================================
echo [5/6] Starting Python data logger...
echo.
echo The Python script will start sending data to Firebase.
echo It will run in a new window.
echo.
echo IMPORTANT: Keep the new window open while the system is running.
echo           Press Ctrl+C in that window to stop the data logger.
echo.

REM Update the COM port in send.py if needed
echo Please verify the COM port in the new window matches your Arduino.
echo If needed, you can edit blink\send.py and change the COM port.
echo.

REM Start send.py in a new window
start "Arduino Data Logger" cmd /k "cd /d "%PROJECT_DIR%\blink" && venv\Scripts\activate.bat && python send.py && echo. && echo Data logger stopped. && pause"

echo [OK] Data logger started in new window.
timeout /t 3 >nul
echo.

REM ================================================================
REM Step 6: Open Frontend
REM ================================================================
echo [6/6] Opening web interface...
echo.

REM Open login.html in default browser
start "" "%PROJECT_DIR%\login.html"

echo [OK] Web interface opened in default browser.
echo.
echo ===============================================
echo   Setup Complete!
echo ===============================================
echo.
echo The system is now running:
echo   1. Arduino is logging data via serial
echo   2. Python script is sending data to Firebase
echo   3. Web interface is open in your browser
echo.
echo To stop the system:
echo   - Close the "Arduino Data Logger" window
echo   - Close this window
echo.
echo Press any key to exit this window...
pause >nul
