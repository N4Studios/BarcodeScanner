
import {
    BrowserMultiFormatReader
} from "https://cdn.jsdelivr.net/npm/@zxing/browser@0.1.5/+esm";

import {
    BarcodeFormat,
    DecodeHintType
} from "https://cdn.jsdelivr.net/npm/@zxing/library@0.21.3/+esm";


// ========================================
// HTML ELEMENTS
// ========================================

const video = document.getElementById("video");
const canvas = document.getElementById("overlay");
const ctx = canvas.getContext("2d");

const status = document.getElementById("status");
const zoomSlider = document.getElementById("zoomSlider");
const zoomValue = document.getElementById("zoomValue");
const copyButton = document.getElementById("copyButton");
const entries = document.getElementById("entries");
const cameraSelect = document.getElementById("cameraSelect");


// ========================================
// ZXING CONFIGURATION
// ========================================

const hints = new Map();

hints.set(DecodeHintType.TRY_HARDER, true);
hints.set(DecodeHintType.ALSO_INVERTED, true);

hints.set(DecodeHintType.POSSIBLE_FORMATS, [
    BarcodeFormat.UPC_A,
    BarcodeFormat.UPC_E,
    BarcodeFormat.EAN_13,
    BarcodeFormat.EAN_8,
    BarcodeFormat.CODE_39,
    BarcodeFormat.CODE_93,
    BarcodeFormat.CODE_128,
    BarcodeFormat.ITF,
    BarcodeFormat.CODABAR,
    BarcodeFormat.QR_CODE,
    BarcodeFormat.DATA_MATRIX,
    BarcodeFormat.PDF_417,
    BarcodeFormat.AZTEC
]);

const reader = new BrowserMultiFormatReader(hints);


// ========================================
// VARIABLES
// ========================================

let lastBarcode = "";
let lastScanTime = 0;

let videoTrack = null;
let audioContext = null;
let controls = null;

let currentCameraId = null;
let isSwitchingCamera = false;


// ========================================
// SCAN SOUND
// ========================================

function playScanSound() {

    try {

        if (!audioContext) {
            audioContext = new (
                window.AudioContext ||
                window.webkitAudioContext
            )();
        }

        if (audioContext.state === "suspended") {
            audioContext.resume();
        }

        const oscillator = audioContext.createOscillator();
        const gain = audioContext.createGain();

        oscillator.connect(gain);
        gain.connect(audioContext.destination);

        oscillator.type = "sine";
        oscillator.frequency.value = 1200;

        const now = audioContext.currentTime;

        gain.gain.setValueAtTime(0.2, now);

        gain.gain.exponentialRampToValueAtTime(
            0.001,
            now + 0.15
        );

        oscillator.start(now);
        oscillator.stop(now + 0.15);

    } catch (error) {

        console.warn("Audio error:", error);

    }

}


// ========================================
// START SCANNER
// ========================================

async function startScanner(cameraId = undefined) {

    if (isSwitchingCamera) return;

    isSwitchingCamera = true;

    try {

        status.textContent = "Starting camera...";

        // Stop previous scanner
        if (controls) {
            controls.stop();
            controls = null;
        }

        // Stop previous video stream
        if (video.srcObject) {

            video.srcObject.getTracks().forEach(track => {
                track.stop();
            });

            video.srcObject = null;
        }

        videoTrack = null;

        zoomSlider.disabled = true;
        zoomValue.textContent = "Loading...";

        ctx.clearRect(0, 0, canvas.width, canvas.height);


        // Start selected camera
        controls = await reader.decodeFromVideoDevice(
            cameraId,
            video,
            async (scan, error) => {

                if (!video.videoWidth || !video.videoHeight) {
                    return;
                }

                // Match canvas to camera resolution
                if (
                    canvas.width !== video.videoWidth ||
                    canvas.height !== video.videoHeight
                ) {

                    canvas.width = video.videoWidth;
                    canvas.height = video.videoHeight;

                }

                // Clear detection box
                ctx.clearRect(
                    0,
                    0,
                    canvas.width,
                    canvas.height
                );

                if (!scan) return;


                // BARCODE DATA

                const barcode = scan.getText();
                const now = Date.now();

                const points = scan.getResultPoints();


                // DRAW DETECTION BOX

                if (points && points.length > 0) {

                    const xs = points.map(p => p.getX());
                    const ys = points.map(p => p.getY());

                    const minX = Math.min(...xs);
                    const maxX = Math.max(...xs);

                    const minY = Math.min(...ys);
                    const maxY = Math.max(...ys);

                    const padding = 25;

                    ctx.strokeStyle = "#00ff00";
                    ctx.lineWidth = 4;

                    ctx.strokeRect(
                        minX - padding,
                        minY - padding,
                        maxX - minX + padding * 2,
                        maxY - minY + padding * 2
                    );

                }


                // PREVENT DUPLICATES

                if (
                    barcode === lastBarcode &&
                    now - lastScanTime < 1500
                ) {
                    return;
                }

                lastBarcode = barcode;
                lastScanTime = now;


                // PLAY SOUND

                playScanSound();


                // ENABLE COPY

                copyButton.disabled = false;


                // AUTOMATIC COPY

                try {

                    await navigator.clipboard.writeText(barcode);

                    status.textContent = "Copied: " + barcode;

                } catch (error) {

                    status.textContent = "Detected: " + barcode;

                    console.warn("Clipboard error:", error);

                }


                // HISTORY

                addEntry(barcode);


                // DEBUG

                console.log("[ZXING] Detected:", barcode);
                console.log("[ZXING] Format:", scan.getBarcodeFormat());

            }
        );


        // GET VIDEO TRACK

        videoTrack = video.srcObject?.getVideoTracks()[0];

        if (!videoTrack) {
            throw new Error("Camera stream was not created.");
        }

        currentCameraId =
            videoTrack.getSettings().deviceId || cameraId || null;


        // UPDATE CAMERA LIST

        await loadCameras();


        // CONFIGURE ZOOM

        setupZoom();

        status.textContent = "Camera active";


    } catch (error) {

        status.textContent = "Camera error: " + error.message;

        console.error("[ZXING] Startup error:", error);

    } finally {

        isSwitchingCamera = false;

    }

}


// ========================================
// CAMERA LIST
// ========================================

async function loadCameras() {

    try {

        const devices =
            await BrowserMultiFormatReader.listVideoInputDevices();

        const previousSelection = currentCameraId;

        cameraSelect.innerHTML = "";

        if (devices.length === 0) {

            cameraSelect.innerHTML =
                '<option value="">No cameras found</option>';

            cameraSelect.disabled = true;

            return;
        }


        devices.forEach((device, index) => {

            const option = document.createElement("option");

            option.value = device.deviceId;

            option.textContent =
                device.label || `Camera ${index + 1}`;

            cameraSelect.appendChild(option);

        });


        // Select active camera

        if (
            previousSelection &&
            devices.some(device => device.deviceId === previousSelection)
        ) {

            cameraSelect.value = previousSelection;

        } else {

            cameraSelect.value = devices[0].deviceId;

        }

        cameraSelect.disabled = devices.length <= 1;

    } catch (error) {

        console.error("Camera list error:", error);

        cameraSelect.innerHTML =
            '<option value="">Unable to load cameras</option>';

    }

}


// ========================================
// SWITCH CAMERA
// ========================================

cameraSelect.addEventListener("change", async () => {

    const selectedCamera = cameraSelect.value;

    if (!selectedCamera || selectedCamera === currentCameraId) {
        return;
    }

    await startScanner(selectedCamera);

});


// ========================================
// CONFIGURE ZOOM
// ========================================

function setupZoom() {

    if (!videoTrack) return;

    const capabilities = videoTrack.getCapabilities();

    if (!capabilities.zoom) {

        zoomSlider.disabled = true;
        zoomValue.textContent = "Unsupported";

        return;
    }


    zoomSlider.min = capabilities.zoom.min;
    zoomSlider.max = capabilities.zoom.max;

    zoomSlider.step = Math.max(
        capabilities.zoom.step || 0.1,
        0.5
    );


    // Current zoom

    zoomSlider.value =
        videoTrack.getSettings().zoom ?? capabilities.zoom.min;

    zoomSlider.disabled = false;

    zoomValue.textContent =
        Number(zoomSlider.value).toFixed(1) + "x";

}


// ========================================
// APPLY ZOOM
// ========================================

zoomSlider.addEventListener("input", async () => {

    if (!videoTrack) return;

    const zoom = Number(zoomSlider.value);

    try {

        await videoTrack.applyConstraints({
            advanced: [{ zoom: zoom }]
        });

        zoomValue.textContent = zoom.toFixed(1) + "x";

    } catch (error) {

        console.error("Zoom error:", error);

        zoomValue.textContent = "Zoom error";

    }

});


// ========================================
// MANUAL COPY
// ========================================

copyButton.addEventListener("click", async () => {

    if (!lastBarcode) return;

    try {

        await navigator.clipboard.writeText(lastBarcode);

        status.textContent = "Copied: " + lastBarcode;

    } catch (error) {

        status.textContent = "Clipboard error: " + error.message;

    }

});


// ========================================
// ADD HISTORY
// ========================================

function addEntry(barcode) {

    const entry = document.createElement("li");

    entry.textContent =
        `${new Date().toLocaleTimeString()} → ${barcode}`;

    entries.prepend(entry);

}


// ========================================
// INITIALIZE
// ========================================

async function initialize() {

    try {

        status.textContent = "Requesting camera permission...";

        await startScanner();

    } catch (error) {

        console.error(error);

    }

}

initialize();
