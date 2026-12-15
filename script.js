
import {
    BrowserMultiFormatReader
} from "https://cdn.jsdelivr.net/npm/@zxing/browser@0.1.5/+esm";

const video = document.getElementById("video");
const status = document.getElementById("status");

const reader = new BrowserMultiFormatReader();

let lastBarcode = "";
let lastScanTime = 0;

async function startScanner() {
    try {
        const controls = await reader.decodeFromVideoDevice(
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

                try {
                    await navigator.clipboard.writeText(barcode);
                    status.textContent = "Copied: " + barcode;
                } catch (error) {
                    status.textContent = "Clipboard error: " + error.message;
                }
            }
        );

        status.textContent = "Camera active";

    } catch (error) {
        status.textContent = "Camera error: " + error.message;
        console.error(error);
    }
}

startScanner();
