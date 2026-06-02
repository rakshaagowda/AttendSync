# AttendSync: Simplified RFID Attendance System

AttendSync is a lightweight, zero-dependency version of the RFID Attendance tracking system. It operates on a Raspberry Pi client node that communicates with a central Node.js Express server. By utilizing a local JSON file (`db.json`) as a datastore instead of MongoDB, it provides a simple, plug-and-play evaluation model without database software dependencies.

---

## 1. System Architecture

The following diagram illustrates the flow of scan transactions through the simplified AttendSync architecture:

```mermaid
graph TD
    %% Hardware Client Node
    subgraph Hardware Node [Raspberry Pi Client]
        RFID[13.56MHz Card/Tag] -->|1. Tap| RC522[RC522 RFID Reader]
        RC522 -->|2. SPI bus| Pi[Raspberry Pi client.py]
        Pi -->|3. GPIO 18 Pin Pulse| Buzzer[Active Buzzer Beeper]
    end

    %% Network & Server Node
    subgraph Backend Node [Express API Server]
        Pi -->|4. HTTP POST JSON /api/attendance| Express[server.js]
        Express -->|5. fs Read/Write Operations| DB[db.json Local File]
    end

    %% Administrator Dashboard View
    subgraph Frontend View [Dashboard Webpage]
        Express -->|6. Static File Hosting| WebApp[HTML/CSS/JS Dashboard]
        WebApp -->|7. HTTP GET AJAX Polling every 2s| Express
        WebApp -->|8. HTTP POST Reset / Clear| Express
    end
    
    classDef hardware fill:#e3f2fd,stroke:#1565c0,stroke-width:2px;
    classDef server fill:#efebe9,stroke:#4e342e,stroke-width:2px;
    classDef client fill:#e8f5e9,stroke:#2e7d32,stroke-width:2px;
    
    class RFID,RC522,Pi,Buzzer hardware;
    class Express,DB server;
    class WebApp client;
```

### Component Details:
1. **Raspberry Pi Client (`client.py`)**: Runs Python 3. When an RFID tag is detected, the card's UID is parsed to a hex string and dispatched to the server via an HTTP POST request.
2. **Express.js API (`server.js`)**: An Express app listening on port `5000`. It matches incoming UIDs against hardcoded team rosters and appends scan logs directly to a local file (`db.json`).
3. **Web Dashboard (`public/index.html`)**: Served statically by Express. It uses vanilla HTML/CSS/JS and polls the server API every 2 seconds to synchronize status indicators, log lists, and statistics.

---

## 2. Hardware Wiring Configuration

Connect the RC522 Reader and Buzzer to the Raspberry Pi GPIO headers according to the table below:

| RC522 Pin | Raspberry Pi Pin Name | BCM GPIO | Physical Pin Number |
| :--- | :--- | :--- | :--- |
| **3.3V** | 3.3V Power | — | **Pin 1** |
| **RST** | Reset GPIO | **GPIO 25** | **Pin 22** |
| **GND** | Ground | — | **Pin 6** |
| **MISO** | SPI0 MISO | **GPIO 9** | **Pin 21** |
| **MOSI** | SPI0 MOSI | **GPIO 10** | **Pin 19** |
| **SCK** | SPI0 SCLK | **GPIO 11** | **Pin 23** |
| **SDA (SS)** | SPI0 CE0 | **GPIO 8** | **Pin 24** |

### Buzzer Connections
* **Positive terminal (+)**: Connect to **GPIO 18** (Physical Pin 12).
* **Negative terminal (-)**: Connect to **GND** (Physical Pin 14).

---

## 3. Installation & Run Steps

### Step 1: SPI Interface Setup on Raspberry Pi
Enable SPI on the Pi by running:
```bash
sudo raspi-config
```
*Navigate to Interface Options -> SPI -> Select Yes, then reboot your Raspberry Pi.*

### Step 2: Install Client Packages on the Pi
```bash
cd AttendSync
pip3 install spidev RPi.GPIO mfrc522 requests
```

### Step 3: Run the Python Client
Ensure the server URL matches the IP address of your host machine:
```bash
python3 client.py
```

### Step 4: Run the Backend Express Server
Ensure Node.js is installed, then run:
```bash
cd AttendSync
npm install
npm start
```
Open **[http://localhost:5000](http://localhost:5000)** in your browser to access the dashboard!
