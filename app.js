document.addEventListener('DOMContentLoaded', () => {
    let croppers = {
        normal: null,
        hit: null
    };

    const TARGET_WIDTH = 46;
    const TARGET_HEIGHT = 91;
    const ASPECT_RATIO = TARGET_WIDTH / TARGET_HEIGHT;

    function initCropper(imageId, fileInputId, type) {
        const input = document.getElementById(fileInputId);
        const image = document.getElementById(imageId);

        input.addEventListener('change', (e) => {
            const files = e.target.files;
            if (files && files.length > 0) {
                const file = files[0];
                const reader = new FileReader();

                reader.onload = (event) => {
                    image.src = event.target.result;
                    image.style.display = 'block';

                    if (croppers[type]) {
                        croppers[type].destroy();
                    }

                    // Initialize Cropper.js
                    croppers[type] = new Cropper(image, {
                        aspectRatio: ASPECT_RATIO,
                        viewMode: 1,
                        autoCropArea: 1,
                        background: false,
                        zoomable: true,
                        scalable: true
                    });

                    checkReadiness();
                };

                reader.readAsDataURL(file);
            }
        });
    }

    function checkReadiness() {
        const downloadBtn = document.getElementById('downloadBtn');
        // Enable button if at least one image is uploaded
        if (croppers.normal || croppers.hit) {
            downloadBtn.removeAttribute('disabled');
        } else {
            downloadBtn.setAttribute('disabled', 'true');
        }
    }

    initCropper('normalImage', 'normalInput', 'normal');
    initCropper('hitImage', 'hitInput', 'hit');

    document.getElementById('downloadBtn').addEventListener('click', async () => {
        const zip = new JSZip();
        
        // Helper function to extract 46x91 canvas and convert to blob
        const getBlob = (cropper) => {
            return new Promise(resolve => {
                const canvas = cropper.getCroppedCanvas({
                    width: TARGET_WIDTH,
                    height: TARGET_HEIGHT,
                    imageSmoothingEnabled: true,
                    imageSmoothingQuality: 'high'
                });
                
                canvas.toBlob(blob => resolve({ blob, canvas }), 'image/png');
            });
        };

        const promises = [];

        // Process Normal Image -> 5 duplicates for each prefix
        if (croppers.normal) {
            promises.push(getBlob(croppers.normal).then(({blob}) => {
                for (let i = 1; i <= 5; i++) {
                    zip.file(`squid1_${i}.png`, blob);
                    zip.file(`squid2_${i}.png`, blob);
                }
            }));
        }

        // Process Hit Image -> 1 normal, 1 with 50% transparency for each prefix
        if (croppers.hit) {
            promises.push(getBlob(croppers.hit).then(({blob, canvas}) => {
                // 1. Original hit cropped: squid1_hurt_1.png and squid2_hurt_1.png
                zip.file('squid1_hurt_1.png', blob);
                zip.file('squid2_hurt_1.png', blob);

                // 2. 50% transparency hit: squid1_hurt_2.png and squid2_hurt_2.png
                return new Promise(resolve => {
                    const transCanvas = document.createElement('canvas');
                    transCanvas.width = TARGET_WIDTH;
                    transCanvas.height = TARGET_HEIGHT;
                    const ctx = transCanvas.getContext('2d');
                    
                    // Draw image with globalAlpha = 0.5 for 50% transparency
                    ctx.globalAlpha = 0.5;
                    ctx.drawImage(canvas, 0, 0);

                    transCanvas.toBlob(transBlob => {
                        zip.file('squid1_hurt_2.png', transBlob);
                        zip.file('squid2_hurt_2.png', transBlob);
                        resolve();
                    }, 'image/png');
                });
            }));
        }

        const btn = document.getElementById('downloadBtn');
        const originalText = btn.innerText;
        btn.innerText = '正在產生 ZIP...';
        btn.disabled = true;

        try {
            await Promise.all(promises);
            const zipContent = await zip.generateAsync({ type: 'blob' });
            saveAs(zipContent, 'squid_sprites.zip');
        } catch (error) {
            console.error('Error generating zip:', error);
            alert('產生 ZIP 檔案時發生錯誤。');
        } finally {
            btn.innerText = originalText;
            btn.disabled = false;
        }
    });
});
