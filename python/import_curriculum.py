import sys, json, hashlib
from pathlib import Path
from openpyxl import load_workbook

if len(sys.argv) < 3:
    print(json.dumps({"error":"Argumen tidak lengkap"}))
    raise SystemExit(1)

path, original_name = sys.argv[1], sys.argv[2]
try:
    wb = load_workbook(path, data_only=True)
    sheets=[]
    for ws in wb.worksheets:
        preview=[]
        for row in ws.iter_rows(min_row=1,max_row=min(ws.max_row,12),values_only=True):
            preview.append([v if v is not None else "" for v in row[:15]])
        sheets.append({"name":ws.title,"rows":ws.max_row,"columns":ws.max_column,"preview":preview})
    result={"originalName":original_name,"sheetCount":len(sheets),"sheets":sheets,"workbookSha256":hashlib.sha256(Path(path).read_bytes()).hexdigest(),"errors":[]}
    print(json.dumps(result,ensure_ascii=False,default=str))
except Exception as exc:
    print(json.dumps({"error":"Gagal membaca workbook","details":str(exc)}))
    raise SystemExit(1)
