self.onmessage = async function(e) {
  const { fileUrl, targetFormat, id } = e.data;

  try {
    // Fetch the blob from the object URL
    const response = await fetch(fileUrl);
    const blob = await response.blob();

    // Use createImageBitmap which is highly optimized and available in workers
    const imageBitmap = await createImageBitmap(blob);

    // Create an OffscreenCanvas
    const canvas = new OffscreenCanvas(imageBitmap.width, imageBitmap.height);
    const ctx = canvas.getContext('2d');

    // Fill white background for JPEG
    if (targetFormat === 'image/jpeg') {
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }

    ctx.drawImage(imageBitmap, 0, 0);

    // Convert to target format
    const convertedBlob = await canvas.convertToBlob({
      type: targetFormat,
      quality: 0.95
    });

    // We can't send Blob object URLs back easily without memory leaks, 
    // so we send the Blob itself. The main thread will create the URL.
    self.postMessage({
      status: 'success',
      id,
      blob: convertedBlob
    });

    // Clean up
    imageBitmap.close();

  } catch (error) {
    self.postMessage({
      status: 'error',
      id,
      error: error.message
    });
  }
};
