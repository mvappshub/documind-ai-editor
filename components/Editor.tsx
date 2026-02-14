import React, { useRef } from 'react';
import ReactQuill from 'react-quill';

interface EditorProps {
  value: string;
  onChange: (content: string) => void;
  readOnly?: boolean;
}

const modules = {
  toolbar: [
    [{ 'header': [1, 2, 3, false] }],
    ['bold', 'italic', 'underline', 'strike'],
    [{ 'list': 'ordered'}, { 'list': 'bullet' }],
    [{ 'color': [] }, { 'background': [] }],
    ['clean']
  ],
};

const formats = [
  'header',
  'bold', 'italic', 'underline', 'strike',
  'list', 'bullet',
  'color', 'background'
];

export const Editor: React.FC<EditorProps> = ({ value, onChange, readOnly = false }) => {
  const quillRef = useRef<ReactQuill>(null);

  // Preserve selection if possible, though ReactQuill manages this mostly.
  
  return (
    <div className="editor-print-root flex flex-col items-center w-full bg-gray-100 py-12 pb-40 min-h-screen cursor-text print:bg-white print:p-0 print:m-0 print:min-h-0" onClick={() => quillRef.current?.focus()}>
      
      {/* Dimension Label */}
      <div className="no-print w-[210mm] flex justify-between items-end mb-2 px-1 print:hidden">
        <span className="text-xs font-medium text-gray-500 uppercase tracking-wider">A4 Format</span>
        <span className="text-xs text-gray-500 font-mono">210 x 297 mm</span>
      </div>

      {/* Ruler Visual (Top) */}
      <div className="no-print w-[210mm] h-6 bg-gray-50 border border-gray-200 mb-1 flex items-end justify-between px-[25mm] text-[10px] text-gray-400 select-none print:hidden">
        <div className="h-2 w-px bg-gray-300"></div>
        <div className="h-1.5 w-px bg-gray-200"></div>
        <div className="h-1.5 w-px bg-gray-200"></div>
        <div className="h-2 w-px bg-gray-300"></div>
        <div className="h-1.5 w-px bg-gray-200"></div>
        <div className="h-1.5 w-px bg-gray-200"></div>
        <div className="h-2 w-px bg-gray-300"></div>
      </div>

      <div className="no-print w-[210mm] flex justify-between mb-2 px-1 text-[10px] text-gray-400 font-mono print:hidden">
        <span>Left/Right margin: 25mm</span>
        <span>Text area: 160 x 247mm</span>
      </div>

      <div className="document-paper mx-auto bg-white text-gray-900 cursor-auto shadow-xl print:shadow-none print:m-0 print:w-full print:max-w-none relative" onClick={(e) => e.stopPropagation()}>
        <div className="no-print pointer-events-none absolute inset-0 z-[6] print:hidden">
          <div className="absolute left-[25mm] right-[25mm] top-[25mm] bottom-[25mm] border border-dashed border-indigo-200"></div>
          <div className="absolute left-0 right-0 top-[25mm] border-t border-dashed border-gray-300"></div>
          <div className="absolute left-0 right-0 bottom-[25mm] border-t border-dashed border-gray-300"></div>
          <div className="absolute left-[25mm] top-1 text-[10px] text-indigo-400 bg-white/90 px-1 rounded">25mm</div>
          <div className="absolute right-[25mm] top-1 text-[10px] text-indigo-400 bg-white/90 px-1 rounded">25mm</div>
          <div className="absolute left-1 top-[25mm] text-[10px] text-indigo-400 bg-white/90 px-1 rounded">Header safe zone</div>
          <div className="absolute left-1 bottom-[25mm] text-[10px] text-indigo-400 bg-white/90 px-1 rounded">Footer safe zone</div>
        </div>

        <ReactQuill 
          ref={quillRef}
          theme="snow" 
          value={value} 
          onChange={onChange} 
          modules={modules}
          formats={formats}
          readOnly={readOnly}
          className="h-full min-h-[297mm] border-none print:min-h-0"
        />
      </div>
      <style>{`
        .ql-toolbar.ql-snow {
          border: none;
          border-bottom: 1px solid #e2e8f0;
          background: #f8fafc;
          position: sticky;
          top: 0;
          z-index: 10;
          display: flex;
          justify-content: center;
          padding-top: 12px;
          padding-bottom: 12px;
          box-shadow: 0 2px 4px rgba(0,0,0,0.02);
        }
        .ql-container.ql-snow {
          border: none !important;
        }
        @media print {
          .ql-toolbar.ql-snow {
            display: none !important;
          }
        }
      `}</style>
    </div>
  );
};
