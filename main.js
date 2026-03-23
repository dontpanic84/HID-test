// main.js — HID Test App
// Läser joystick via node-hid direkt i main-processen.
// Fönsterfokus spelar ingen roll — datan flödar alltid.

const { app, BrowserWindow, ipcMain } = require('electron');
const path = require('path');

let mainWindow;
let hidDevice;
let HID;

try {
  HID = require('node-hid');
  HID.setDriverType('libusb'); // more stable on macOS
} catch (e) {
  console.error('node-hid failed to load:', e.message);
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 700,
    height: 520,
    title: 'HID Joystick Test',
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      preload: path.join(__dirname, 'preload.js')
    }
  });

  mainWindow.loadFile('index.html');
  mainWindow.on('closed', () => { mainWindow = null; });
}

// ─── Lista alla anslutna HID-enheter ────────────────────────────────────────
function listDevices() {
  try {
    return HID ? HID.devices() : [];
  } catch (e) {
    console.error('node-hid fel:', e.message);
    return [];
  }
}

// ─── Öppna joystick och börja lyssna ─────────────────────────────────────────
function openJoystick(vendorId, productId, devicePath) {
  try {
    if (!HID) return { success: false, error: 'node-hid not loaded' };

    if (hidDevice) {
      try { hidDevice.close(); } catch(e) {}
      hidDevice = null;
    }

    // Öppna via path om tillgänglig — säkerställer rätt interface
    if (devicePath) {
      hidDevice = new HID.HID(devicePath);
      console.log(`Öppnade enhet via path: ${devicePath}`);
    } else {
      hidDevice = new HID.HID(vendorId, productId);
      console.log(`Öppnade enhet: VID=${vendorId} PID=${productId}`);
    }

    hidDevice.on('data', (rawBuffer) => {
      // Skicka rådata till renderer-processen via IPC
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send('hid-data', {
          raw: Array.from(rawBuffer),
          timestamp: Date.now()
        });
      }
    });

    hidDevice.on('error', (err) => {
      console.error('HID-fel:', err);
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send('hid-error', err.message);
      }
    });

    return { success: true };
  } catch (e) {
    console.error('Kunde inte öppna enhet:', e.message);
    return { success: false, error: e.message };
  }
}

// ─── IPC-hanterare från renderer ─────────────────────────────────────────────
ipcMain.handle('list-devices', () => listDevices());
ipcMain.handle('open-device', (_, { vendorId, productId, path }) =>
  openJoystick(vendorId, productId, path)
);
ipcMain.handle('close-device', () => {
  if (hidDevice) {
    try { hidDevice.close(); } catch(e) {}
    hidDevice = null;
  }
  return { success: true };
});

// ─── App-livscykel ────────────────────────────────────────────────────────────
app.whenReady().then(createWindow);
app.on('quit', () => {
  if (hidDevice) {
    try { hidDevice.close(); } catch(e) {}
  }
});