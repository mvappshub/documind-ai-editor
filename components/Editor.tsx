import React, { useRef } from 'react';
import ReactQuill from 'react-quill';
import { A4_LAYOUT, contentHeightMm, contentWidthMm, mm } from '../constants/layout';

interface EditorProps {
  value: string;
  onChange: (content: string) => void;
  readOnly?: boolean;
  showGuides?: boolean;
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

export const Editor: React.FC<EditorProps> = ({ value, onChange, readOnly = false, showGuides = false }) => {
  const quillRef = useRef<ReactQuill>(null);
  const pageSizeStyle = { width: mm(A4_LAYOUT.pageWidthMm) };
  const rulerPaddingStyle = {
    paddingLeft: mm(A4_LAYOUT.marginLeftMm),
    paddingRight: mm(A4_LAYOUT.marginRightMm),
  };
  const paperStyle = {
    width: mm(A4_LAYOUT.pageWidthMm),
    minHeight: mm(A4_LAYOUT.pageHeightMm),
  };

  // Preserve selection if possible, though ReactQuill manages this mostly.
  
  return (
    <div className="editor-print-root flex flex-col items-center w-full bg-gray-100 py-12 pb-40 min-h-screen cursor-text print:bg-white print:p-0 print:m-0 print:min-h-0" onClick={() => quillRef.current?.focus()}>
      
      {/* Dimension Label */}
      {showGuides && (
      <div className="no-print flex justify-between items-end mb-2 px-1 print:hidden" style={pageSizeStyle}>
        <span className="text-xs font-medium text-gray-500 uppercase tracking-wider">A4 Format</span>
        <span className="text-xs text-gray-500 font-mono">
          {A4_LAYOUT.pageWidthMm} x {A4_LAYOUT.pageHeightMm} mm
        </span>
      </div>
      )}

      {/* Ruler Visual (Top) */}
      {showGuides && (
      <div
        className="no-print h-6 bg-gray-50 border border-gray-200 mb-1 flex items-end justify-between text-[10px] text-gray-400 select-none print:hidden"
        style={{ ...pageSizeStyle, ...rulerPaddingStyle }}
      >
        <div className="h-2 w-px bg-gray-300"></div>
        <div className="h-1.5 w-px bg-gray-200"></div>
        <div className="h-1.5 w-px bg-gray-200"></div>
        <div className="h-2 w-px bg-gray-300"></div>
        <div className="h-1.5 w-px bg-gray-200"></div>
        <div className="h-1.5 w-px bg-gray-200"></div>
        <div className="h-2 w-px bg-gray-300"></div>
      </div>
      )}

      {showGuides && (
      <div className="no-print flex justify-between mb-2 px-1 text-[10px] text-gray-400 font-mono print:hidden" style={pageSizeStyle}>
        <span>Left/Right margin: {A4_LAYOUT.marginLeftMm}mm</span>
        <span>
          Text area: {contentWidthMm} x {contentHeightMm}mm
        </span>
      </div>
      )}

      <div
        className="document-paper mx-auto bg-white text-gray-900 cursor-auto shadow-xl print:shadow-none print:m-0 print:w-full print:max-w-none relative"
        style={paperStyle}
        onClick={(e) => e.stopPropagation()}
      >
        {showGuides && (
        <div className="no-print pointer-events-none absolute inset-0 z-[6] print:hidden">
          <div
            className="absolute border border-dashed border-indigo-200"
            style={{
              left: mm(A4_LAYOUT.marginLeftMm),
              right: mm(A4_LAYOUT.marginRightMm),
              top: mm(A4_LAYOUT.marginTopMm),
              bottom: mm(A4_LAYOUT.marginBottomMm),
            }}
          ></div>
          <div className="absolute left-0 right-0 border-t border-dashed border-gray-300" style={{ top: mm(A4_LAYOUT.marginTopMm) }}></div>
          <div className="absolute left-0 right-0 border-t border-dashed border-gray-300" style={{ bottom: mm(A4_LAYOUT.marginBottomMm) }}></div>
          <div className="absolute top-1 text-[10px] text-indigo-400 bg-white/90 px-1 rounded" style={{ left: mm(A4_LAYOUT.marginLeftMm) }}>
            {A4_LAYOUT.marginLeftMm}mm
          </div>
          <div className="absolute top-1 text-[10px] text-indigo-400 bg-white/90 px-1 rounded" style={{ right: mm(A4_LAYOUT.marginRightMm) }}>
            {A4_LAYOUT.marginRightMm}mm
          </div>
          <div className="absolute left-1 text-[10px] text-indigo-400 bg-white/90 px-1 rounded" style={{ top: mm(A4_LAYOUT.headerHeightMm) }}>
            Header safe zone
          </div>
          <div className="absolute left-1 text-[10px] text-indigo-400 bg-white/90 px-1 rounded" style={{ bottom: mm(A4_LAYOUT.footerHeightMm) }}>
            Footer safe zone
          </div>
        </div>
        )}

        <ReactQuill 
          ref={quillRef}
          theme="snow" 
          value={value} 
          onChange={onChange} 
          modules={modules}
          formats={formats}
          readOnly={readOnly}
          className="h-full border-none print:min-h-0"
          style={{
            minHeight: mm(A4_LAYOUT.pageHeightMm),
            '--a4-page-height': mm(A4_LAYOUT.pageHeightMm),
            '--a4-margin-top': mm(A4_LAYOUT.marginTopMm),
            '--a4-margin-bottom': mm(A4_LAYOUT.marginBottomMm),
            '--a4-margin-left': mm(A4_LAYOUT.marginLeftMm),
            '--a4-margin-right': mm(A4_LAYOUT.marginRightMm),
          } as React.CSSProperties}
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
        .document-paper .ql-editor {
          min-height: var(--a4-page-height);
          padding: var(--a4-margin-top) var(--a4-margin-right) var(--a4-margin-bottom) var(--a4-margin-left) !important;
          line-height: 1.6;
          background-image:
            repeating-linear-gradient(
              to bottom,
              transparent 0,
              transparent calc(var(--a4-page-height) - 1px),
              #cbd5e1 calc(var(--a4-page-height) - 1px),
              #cbd5e1 var(--a4-page-height)
            );
          background-attachment: local;
          background-origin: content-box;
          background-clip: content-box;
        }
        @media print {
          .ql-toolbar.ql-snow {
            display: none !important;
          }
          .document-paper .ql-editor {
            background-image: none !important;
          }
        }
      `}</style>
    </div>
  );
};
