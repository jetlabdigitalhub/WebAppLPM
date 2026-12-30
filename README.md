# RPS OBE IAIN Curup

A lightweight full-stack application for curriculum import, RPS drafting, OBE validation, and editable DOCX export.

## Development

1. Install Node dependencies:
   ```powershell
   npm install
   cd frontend
   npm install
   cd ..
   ```
2. Create and configure the Python environment:
   ```powershell
   python -m venv .venv
   .venv\Scripts\python.exe -m pip install openpyxl python-docx pytest
   ```
3. Copy `.env.example` to `.env` and configure optional LLM variables.
4. Start API: `npm run dev`
5. Start frontend: `cd frontend; npm run dev`

Frontend development server: `http://localhost:5173`
API: `http://localhost:3001/api`

## Main API endpoints

- `GET /api/study-programs`, `GET /api/curricula`, `GET /api/courses`
- `POST /api/curriculum/analyze` for workbook structure analysis
- `POST /api/rps` and `PUT /api/rps/:id` for RPS drafts
- `POST /api/rps/:id/validate` for OBE validation
- `POST /api/rps/:id/export` with `{ "type": "draft" }` or `{ "type": "final" }`

## Verification

- `npm test`
- `cd frontend; npm run build`

Keep API keys in `.env`; never expose LLM credentials in frontend code.
