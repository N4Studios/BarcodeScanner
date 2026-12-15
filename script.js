
import {
    BrowserMultiFormatReader
} from "https://cdn.jsdelivr.net/npm/@zxing/browser@0.1.5/+esm";

const video = document.getElementById("video");
const status = document.getElementById("status");

const zoomSlider = document.getElementById("zoomSlider");
const zoomValue = document.getElementById("zoomValue");
const copyButton = document.getElementById("copyButton");
const entries = document.getElementById("entries");

const reader = new BrowserMultiFormatReader();

let lastBarcode = "";
let lastScanTime = 0;
let videoTrack = null;

// Start scanner
async function startScanner() {
    try {
        await reader.decodeFromVideoDevice(
            undefined,
            video,
            async (scan, error) => {
                if (!scan) return;

                const barcode = scan.getText();
                const now = Date.now();

                // Avoid copying the same barcode repeatedly
                if (
                    barcode === lastBarcode &&
                    now - lastScanTime < 1500
                ) return;

                lastBarcode = barcode;
                lastScanTime = now;

                // Enable copy button
                copyButton.disabled = false;

                // Automatic clipboard copy
                try {
                    await navigator.clipboard.writeText(barcode);
                    status.textContent = "Copied: " + barcode;
                } catch (error) {
                    status.textContent = "Clipboard error: " + error.message;
                }

                // Add barcode to history
                addEntry(barcode);
            }
        );

        status.textContent = "Camera active";

        videoTrack = video.srcObject.getVideoTracks()[0];

        setupZoom();

    } catch (error) {
        status.textContent = "Camera error: " + error.message;
        console.error(error);
    }
}

// Configure zoom
function setupZoom() {
    const capabilities = videoTrack.getCapabilities();

    if (!capabilities.zoom) {
        zoomSlider.disabled = true;
        zoomValue.textContent = "Unsupported";
        return;
    }

    zoomSlider.min = capabilities.zoom.min;
    zoomSlider.max = capabilities.zoom.max;
    zoomSlider.step = capabilities.zoom.step || 0.1;

    zoomSlider.value =
        videoTrack.getSettings().zoom || capabilities.zoom.min;

    zoomSlider.disabled = false;

    zoomValue.textContent =
        Number(zoomSlider.value).toFixed(1) + "x";
}

// Apply zoom
zoomSlider.addEventListener("input", async () => {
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

// Manual copy button
copyButton.addEventListener("click", async () => {
    if (!lastBarcode) return;

    try {
        await navigator.clipboard.writeText(lastBarcode);
        status.textContent = "Copied: " + lastBarcode;
    } catch (error) {
        status.textContent = "Clipboard error: " + error.message;
    }
});

// Add barcode to history
function addEntry(bc) {
    const currentTime = new Date();

    const entry = document.createElement("li");

    entry.textContent =
        `${currentTime.toLocaleString()} -> ${bc}`;

    entries.appendChild(entry);
}

// Start scanner
startScanner();
