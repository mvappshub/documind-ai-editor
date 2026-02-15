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

const normalizeForChecksum = (content: string): string =>
  content
    .replace(/\r\n/g, '\n')
    .replace(/\s+/g, ' ')
    .trim();

const toHex = (buffer: ArrayBuffer): string =>
  Array.from(new Uint8Array(buffer))
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('');

export const saveLayoutChecksum = async (content: string, fileName: string) => {
  const normalized = normalizeForChecksum(content);
  const encoder = new TextEncoder();
  const digest = await crypto.subtle.digest('SHA-256', encoder.encode(normalized));
  const hash = toHex(digest);
  const payload = [
    `file=${fileName}`,
    `algo=sha256`,
    `chars=${normalized.length}`,
    `hash=${hash}`,
  ].join('\n');

  const blob = new Blob([payload], { type: 'text/plain;charset=utf-8' });
  FileSaver.saveAs(blob, `${fileName}.sha256.txt`);
};
