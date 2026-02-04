import * as pdfjsLib from 'pdfjs-dist';

// Explicitly set the worker source to the same version as the library from esm.sh
// This is required for pdf.js to run in the browser without a build step
pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://esm.sh/pdfjs-dist@4.0.379/build/pdf.worker.min.mjs';

export async function extractTextFromPdf(file: File): Promise<string> {
  try {
    const arrayBuffer = await file.arrayBuffer();
    
    // Load the PDF document
    const loadingTask = pdfjsLib.getDocument({ data: arrayBuffer });
    const pdf = await loadingTask.promise;
    
    let fullText = '';
    
    // Iterate through all pages
    for (let i = 1; i <= pdf.numPages; i++) {
      const page = await pdf.getPage(i);
      const textContent = await page.getTextContent();
      
      // Extract text items and join them with spaces
      // Note: This is a basic extraction. It preserves order but might lose layout structure (tables, columns).
      const pageText = textContent.items
        .map((item: any) => item.str)
        .join(' ');
        
      fullText += `[Page ${i}]\n${pageText}\n\n`;
    }
    
    return fullText.trim();
  } catch (error) {
    console.error("Error parsing PDF:", error);
    throw new Error("Failed to parse PDF file. Please ensure it is a valid PDF.");
  }
}