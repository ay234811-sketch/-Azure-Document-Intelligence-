const video = document.getElementById("video");
const canvas = document.getElementById("canvas");
const preview = document.getElementById("preview");
const resultText = document.getElementById("resultText");

let stream = null;

/* 🔑 YOUR AZURE DETAILS */
const AZURE_ENDPOINT = "https://docashish.cognitiveservices.azure.com/";
const AZURE_KEY = "CyyDGUSJfSZptPh8VW8UmFgVwA4VsOxRRjITAFURjDwQD9MA854qJQQJ99CCACGhslBXJ3w3AAALACOGE8AO";

/* 📷 START CAMERA */
async function startCamera(){
    try {
        stream = await navigator.mediaDevices.getUserMedia({ video: true });
        video.srcObject = stream;
        video.style.display = "block";
        document.getElementById("captureBtn").style.display = "block";
    } catch (err) {
        alert("Camera access denied!");
    }
}

/* ⛔ STOP CAMERA */
function stopCamera(){
    if(stream){
        stream.getTracks().forEach(track => track.stop());
    }
    video.style.display = "none";
    document.getElementById("captureBtn").style.display = "none";
}

/* 📸 CAPTURE IMAGE */
function captureImage(){
    const ctx = canvas.getContext("2d");

    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;

    ctx.drawImage(video, 0, 0);

    const imageData = canvas.toDataURL("image/png");

    preview.src = imageData;
    preview.style.display = "block";

    video.style.display = "none";
    document.getElementById("captureBtn").style.display = "none";

    resultText.innerText = "⏳ Processing document...";

    sendToAzure(base64ToBlob(imageData));
}

/* 📁 UPLOAD FILE */
function uploadFile(){
    const input = document.getElementById("fileInput");
    input.click();

    input.onchange = () => {
        const file = input.files[0];
        if(file){
            resultText.innerText = "⏳ Uploading document...";
            sendToAzure(file);
        }
    };
}

/* 🚀 SEND TO AZURE */
async function sendToAzure(file){
    try {
        const url = `${AZURE_ENDPOINT}formrecognizer/documentModels/prebuilt-read:analyze?api-version=2023-07-31`;

        const response = await fetch(url, {
            method: "POST",
            headers: {
                "Ocp-Apim-Subscription-Key": AZURE_KEY,
                "Content-Type": "application/octet-stream"
            },
            body: file
        });

        const operationLocation = response.headers.get("operation-location");

        if(!operationLocation){
            throw new Error("No operation-location returned");
        }

        // 🔁 POLLING RESULT
        let result;
        while(true){
            const res = await fetch(operationLocation, {
                headers: {
                    "Ocp-Apim-Subscription-Key": AZURE_KEY
                }
            });

            result = await res.json();

            if(result.status === "succeeded") break;
            if(result.status === "failed"){
                resultText.innerText = "❌ Analysis failed";
                return;
            }

            await new Promise(r => setTimeout(r, 1500));
        }

        displayResult(result);

    } catch (error) {
        console.error(error);
        resultText.innerText = "❌ Error: " + error.message;
    }
}

/* 📊 DISPLAY RESULT */
function displayResult(data){
    let html = "";

    const pages = data.analyzeResult.pages;

    pages.forEach((page, index) => {
        html += `<div style="margin-bottom:10px;"><b>📄 Page ${index + 1}</b></div>`;

        page.lines.forEach(line => {
            html += `<div>${line.content}</div>`;
        });
    });

    resultText.innerHTML = html;
}

/* 🔄 CONVERT BASE64 TO BLOB */
function base64ToBlob(base64){
    const byteString = atob(base64.split(',')[1]);
    const mimeString = base64.split(',')[0].split(':')[1].split(';')[0];

    const ab = new ArrayBuffer(byteString.length);
    const ia = new Uint8Array(ab);

    for(let i = 0; i < byteString.length; i++){
        ia[i] = byteString.charCodeAt(i);
    }

    return new Blob([ab], { type: mimeString });
}