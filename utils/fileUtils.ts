import mammoth from 'mammoth';
import FileSaver from 'file-saver';

export const readDocxFile = async (file: File): Promise<string> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = async (e) => {
      const arrayBuffer = e.target?.result as ArrayBuffer;
      try {
        const result = await mammoth.convertToHtml({ arrayBuffer });
        resolve(result.value);
      } catch (error) {
        reject(error);
      }
    };
    reader.onerror = (error) => reject(error);
    reader.readAsArrayBuffer(file);
  });
};

export const readTextFile = async (file: File): Promise<string> =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => resolve((e.target?.result as string) || '');
    reader.onerror = (error) => reject(error);
    reader.readAsText(file, 'utf-8');
  });

export const saveAsHtml = (content: string, fileName: string) => {
  // Wrap content in a basic HTML structure for better compatibility when opening in Word
  const fullHtml = `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <title>${fileName}</title>
    </head>
    <body>
      ${content}
    </body>
    </html>
  `;
  const blob = new Blob([fullHtml], { type: 'application/msword;charset=utf-8' });
  FileSaver.saveAs(blob, fileName.endsWith('.doc') || fileName.endsWith('.docx') ? fileName : `${fileName}.doc`);
};

export const saveAsTxt = (content: string, fileName: string) => {
  // Simple strip tags for TXT export
  const tempDiv = document.createElement('div');
  tempDiv.innerHTML = content;
  const text = tempDiv.textContent || tempDiv.innerText || '';
  const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
  FileSaver.saveAs(blob, `${fileName}.txt`);
};
