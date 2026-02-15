

# DocuMind AI Editor

A professional AI-powered typesetting editor with A4 print-ready preview, intelligent layout engine, and Czech typography support.

## Features

- **AI Assistant** - Powered by Google Gemini for intelligent content generation, formatting, and typesetting suggestions
- **A4 Paged Preview** - WYSIWYG layout matching print output with deterministic page breaks
- **Professional Typesetting** - Widow/orphan control, heading break rules, and typographic quality gates
- **Mermaid Diagrams** - Native support for flowcharts, sequence diagrams, and more
- **Preflight Checks** - Automated quality validation before export
- **Czech Typography** - Language-aware spacing and punctuation normalization
- **Import/Export** - Support for DOCX, HTML, and TXT formats
- **Auto-save & Recovery** - Draft persistence with crash recovery

## Tech Stack

- **Frontend**: React 18 + TypeScript
- **Build**: Vite 6
- **Styling**: Tailwind CSS 4
- **AI**: Google Gemini API
- **Diagrams**: Mermaid 11
- **Rich Text**: React Quill

## Run Locally

**Prerequisites**: Node.js 18+

1. Install dependencies:
   ```bash
   npm install
   ```

2. Set your Gemini API key in `.env.local`:
   ```
   VITE_GEMINI_API_KEY=your_api_key_here
   ```

3. Run the development server:
   ```bash
   npm run dev
   ```

## Available Scripts

| Script | Description |
|--------|-------------|
| `npm run dev` | Start development server |
| `npm run build` | Build for production |
| `npm run preview` | Preview production build |
| `npm run test:unit` | Run unit tests |
| `npm run test:parity` | Run layout parity tests |
| `npm run test:preflight:audit` | Run preflight audit |
| `npm run test:e2e:chat` | Run E2E chat tests |

## Project Structure

```
├── components/         # React components
│   ├── AIAssistant.tsx # AI chat panel
│   ├── Editor.tsx      # Rich text editor
│   └── PagedA4Preview.tsx # Print preview
├── services/           # External services
│   └── geminiService.ts # Gemini AI integration
├── utils/              # Utility functions
│   ├── aiLayout.ts     # AI response processing
│   ├── preflight.ts    # Quality validation
│   ├── qualityGate.ts  # Typesetting rules
│   └── typesetEngine.ts # Layout engine
├── public/golden-docs/ # Test documents
└── docs/               # Documentation
```

## Documentation

- [Professional Typesetting Roadmap](docs/professional-typesetting-roadmap.md)
- [Schema v1](docs/schema-v1.md)
- [Implementation Plan](docs/implementation-plan-v1.md)
- [MVP Reports](docs/reports/)

## License

Private project - All rights reserved
