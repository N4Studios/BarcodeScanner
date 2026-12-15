
import {
    BrowserMultiFormatReader
} from "https://cdn.jsdelivr.net/npm/@zxing/browser@0.1.5/+esm";

import {
    BarcodeFormat,
    DecodeHintType
} from "https://cdn.jsdelivr.net/npm/@zxing/library@0.21.3/+esm";

// HTML elements
const video = document.getElementById("video");
const status = document.getElementById("status");

const zoomSlider = document.getElementById("zoomSlider");
const zoomValue = document.getElementById("zoomValue");
const copyButton = document.getElementById("copyButton");
const entries = document.getElementById("entries");

// Check HTML elements
if (
    !video || !status || !zoomSlider ||
    !zoomValue || !copyButton || !entries
) {
    throw new Error("One or more HTML elements are missing.");
}

// ZXing configuration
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

// Barcode reader
const reader = new BrowserMultiFormatReader(hints);

// Variables
let lastBarcode = "";
let lastScanTime = 0;
let videoTrack = null;


// START SCANNER
async function startScanner() {
    try {
        status.textContent = "Finding camera...";

        const devices =
            await BrowserMultiFormatReader.listVideoInputDevices();

        if (!devices.length) {
            throw new Error("No camera found.");
        }

        const camera = devices[0];

        status.textContent = "Starting camera...";

        await reader.decodeFromVideoDevice(
            camera.deviceId,
            video,
            async (scan, error) => {

                if (!scan) return;

                const barcode = scan.getText();
                const now = Date.now();

                // Prevent duplicate scans
                if (
                    barcode === lastBarcode &&
                    now - lastScanTime < 1500
                ) return;

                // Save barcode
                lastBarcode = barcode;
                lastScanTime = now;

                // Enable copy button
                copyButton.disabled = false;

                // Automatically copy barcode
                try {
                    await navigator.clipboard.writeText(barcode);

                    status.textContent = "Copied: " + barcode;

                } catch (error) {
                    status.textContent = "Detected: " + barcode;
                    console.warn("Clipboard error:", error);
                }

                // Add to history
                addEntry(barcode);

                // Debug information
                console.log("[ZXING] Detected:", barcode);
                console.log("[ZXING] Format:", scan.getBarcodeFormat());
            }
        );

        // Get camera track
        videoTrack = video.srcObject.getVideoTracks()[0];

        // Configure zoom
        setupZoom();

        status.textContent = "Camera active";

    } catch (error) {
        status.textContent = "Camera error: " + error.message;
        console.error("[ZXING]", error);
    }
}


// CONFIGURE ZOOM
function setupZoom() {

    const capabilities = videoTrack.getCapabilities();

    // Check zoom support
    if (!capabilities.zoom) {
        zoomSlider.disabled = true;
        zoomValue.textContent = "Unsupported";
        return;
    }

    // Set slider limits
    zoomSlider.min = capabilities.zoom.min;
    zoomSlider.max = capabilities.zoom.max;
    zoomSlider.step = capabilities.zoom.step || 0.1;

    // Set starting zoom
    zoomSlider.value =
        videoTrack.getSettings().zoom ?? capabilities.zoom.min;

    zoomSlider.disabled = false;

    zoomValue.textContent =
        Number(zoomSlider.value).toFixed(1) + "x";
}


// APPLY ZOOM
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


// MANUAL COPY BUTTON
copyButton.addEventListener("click", async () => {

    if (!lastBarcode) return;

    try {
        await navigator.clipboard.writeText(lastBarcode);

        status.textContent = "Copied: " + lastBarcode;

    } catch (error) {
        status.textContent = "Clipboard error: " + error.message;
    }
});


// ADD SCAN HISTORY
function addEntry(barcode) {

    const currentTime = new Date();

    const entry = document.createElement("li");

    entry.textContent =
        `${currentTime.toLocaleString()} → ${barcode}`;

    entries.appendChild(entry);
}


// START
startScanner();
