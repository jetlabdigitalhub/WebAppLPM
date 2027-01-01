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
   .venv\Scripts\python.exe -m pip install openpyxl python-docx xlrd pytest
   ```
3. Copy `.env.example` to `.env`. For Groq, set `LLM_API_KEY` and keep `LLM_PROVIDER=groq`, `LLM_BASE_URL=https://api.groq.com/openai/v1`, and `LLM_MODEL=openai/gpt-oss-20b`.
4. Start both API and frontend together from the project root: `npm run dev`

Frontend development server: `http://localhost:5173`
API: `http://localhost:3001/api`

The dev command stays active while both servers are running. Press `Ctrl+C` to stop both; Vite prints the frontend URL when ready.

For production, run `npm run build` and then `npm start`. The API server serves the built frontend at `http://localhost:3001`.

## Main API endpoints

- `GET /api/study-programs`, `GET /api/curricula`, `GET /api/courses`
- `POST /api/curriculum/analyze` for workbook structure analysis
- `POST /api/rps`, `PUT /api/rps/:id`, and `DELETE /api/rps/:id` for RPS drafts
- `POST /api/rps/:id/validate` for OBE validation
- `POST /api/rps/:id/export` with `{ "type": "draft" }` or `{ "type": "final" }`
- `POST /api/ai/generate-section` with `{ "rpsId", "section", "instruction" }`
- `POST /api/ai/generate-cpmk` with `{ "rpsId", "instruction" }`
- `POST /api/ai/generate-subcpmk` with `{ "rpsId", "parentId", "instruction" }`
- `POST /api/ai/generate-rps` with `{ "rpsId", "instruction" }`

In **Dokumen Saya**, users can check completeness, edit RPS sections A–F and appendices, save changes, download the saved DOCX, or delete an RPS document.

After creating a new RPS draft, users can select **Gunakan Template** in the editor to fill empty sections from the selected course's curriculum description and body of knowledge. The generated CPMK, weekly topics, and assessment plan are editable suggestions; users should verify them and add official CPL mappings where the catalog does not provide any.

## Verification

- `npm test`
- `cd frontend; npm run build`

Keep API keys in `.env`; never expose LLM credentials in frontend code.

## Curriculum data

`curriculum_data/programs.json` is the faculty and study-program catalog. The original 29-workbook archive is stored at `curriculum_data/source_workbooks.zip`; `academic_catalog.json` contains extracted course rows and source worksheet/row references used to seed SQLite on startup.

To rebuild the extracted course catalog after replacing the source archive, run:

```powershell
.venv\Scripts\python.exe python\build_curriculum_catalog.py
```

Workbook assignments and version activation are maintained in `python/build_curriculum_catalog.py`. The supplied archive has no workbook for Ilmu Falak S1, BKPI S2, or PAI S3; those programs therefore show no course choices until their curriculum sources are added.
