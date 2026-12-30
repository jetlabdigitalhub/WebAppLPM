import hashlib
import io
import json
import re
import sys
import zipfile
from datetime import datetime, timezone
from pathlib import Path

from openpyxl import load_workbook

try:
    import xlrd
except ImportError:
    xlrd = None


ROOT = Path(__file__).resolve().parents[1]
DATA_DIR = ROOT / "curriculum_data"
ARCHIVE = DATA_DIR / "source_workbooks.zip"
OUTPUT = DATA_DIR / "academic_catalog.json"

WORKBOOK_PROGRAMS = {
    "Revisi #1_TBIN.xlsx": ("TBIN-S1", True),
    "Revisi #1_TMM.xlsx": ("TMAT-S1", True),
    "REVISI DRAFT KURIKULUM BPI.xlsx": ("BPI-S1", True),
    "Revisi Kurikulum PS.xlsx": ("PS-S1", True),
    "Revisi#1_ IAT.xlsx": ("IAT-S1", True),
    "Revisi#1_IPII.xlsx": ("IPII-S1", True),
    "REVISI#1_PAI.xlsx": ("PAI-S1", True),
    "REVISI#1_PGMI S1.xlsx": ("PGMI-S1", True),
    "revisi#1_PIAUD.xlsx": ("PIAUD-S1", True),
    "Revisi#1_TBIng S2 UPDATED 03 NOVEMBER 2026.xlsx": ("TBI-S2", True),
    "Revisi#1_TBIng.xlsx": ("TBI-S1", True),
    "Worksheet Kurikulum BKPI REVISI.xlsx": ("BKPI-S1", True),
    "Worksheet Kurikulum BKPI.xlsx": ("BKPI-S1", False),
    "Worksheet Kurikulum HKI S2.xlsx": ("HKI-S2", True),
    "Worksheet Kurikulum HTN ok.xlsx": ("HTN-S1", True),
    "Worksheet Kurikulum MPI S2.xlsx": ("MPI-S2", True),
    "Worksheet Kurikulum PPG (5).xlsx": ("PPG-PROF", True),
    "Worksheet Kurikulum. draft HKI S1 xlsx.xlsx": ("HKI-S1", True),
    "Worksheet Kurikulum. Prodi PAI S2xlsx.xlsx": ("PAI-S2", True),
    "Draft #1 Worksheet Kurikulum_Prodi Ekonomi Syariah.xls": ("ES-S1", True),
    "Draft Revisi #1 Kurikulum MPI S3.xlsx": ("MPI-S3", True),
    "Draft Revisi#1 Kurikulum PGMI S2.xlsx": ("PGMI-S2", True),
    "KPI Worksheet Kurikulum.xlsx": ("KPI-S1", True),
    "Kurikulum Prodi S2 ES IAIN Curup Monev 2026.xlsx": ("ES-S2", True),
    "PRODI HESrevisi 1 # Worksheet Kurikulum.xlsx": ("HES-S1", True),
    "REVISI #1 _ PBA S1.xlsx": ("PBA-S1", True),
    "Revisi #1 MPI S1.xlsx": ("MPI-S1", True),
    "Revisi #1_Akuntansi Syariah.xlsx": ("AKS-S1", True),
    "Revisi #1_S2 PBA.xlsx": ("PBA-S2", True),
}

ALIASES = {
    "name": ("mata kuliah", "nama mata kuliah", "nama mk", "mata kuliah (mk)"),
    "code": ("kode mk", "kode mata kuliah", "kode mata kuliah (mk)"),
    "sks": ("sks", "bobot sks", "sks mata kuliah"),
    "classification": ("jenis mk", "jenis mata kuliah", "klasifikasi mk"),
    "description": ("deskripsi", "deskripsi mk", "deskripsi mata kuliah"),
    "bodyOfKnowledge": ("bahan kajian", "dosen bahan kajian", "pokok bahasan"),
    "semester": ("semester", "sem"),
}
FORMULA_REF = re.compile(r"^=\s*'((?:[^']|'')+)'!\$?([A-Z]{1,3})\$?(\d+)\s*$|^=\s*([A-Za-z0-9 _-]+)!\$?([A-Z]{1,3})\$?(\d+)\s*$")


def normalize(value):
    return re.sub(r"[^a-z0-9]+", " ", str(value or "").lower()).strip()


def resolve_formula(value, worksheets, depth=0):
    if not isinstance(value, str) or not value.startswith("=") or depth > 3:
        return value
    match = FORMULA_REF.match(value)
    if not match:
        return value
    if match.group(1):
        sheet_name, column, row = match.group(1).replace("''", "'"), match.group(2), int(match.group(3))
    else:
        sheet_name, column, row = match.group(4).strip(), match.group(5), int(match.group(6))
    sheet = worksheets.get(normalize(sheet_name))
    if sheet is None:
        return value
    try:
        resolved = sheet.cell(row=row, column=column_number(column)).value
    except (AttributeError, IndexError, KeyError):
        return value
    return resolve_formula(resolved, worksheets, depth + 1)


def column_number(letters):
    number = 0
    for char in letters:
        number = number * 26 + ord(char.upper()) - 64
    return number


def parse_number(value):
    if isinstance(value, bool) or value is None:
        return None
    if isinstance(value, (int, float)):
        return int(value) if float(value).is_integer() else value
    match = re.search(r"\d+(?:[.,]\d+)?", str(value))
    if not match:
        return None
    number = float(match.group().replace(",", "."))
    return int(number) if number.is_integer() else number


def semester_from_text(value):
    match = re.search(r"\bsemester\s*(?:ke[- ]?)?(\d{1,2})\b", str(value or ""), re.IGNORECASE)
    if match:
        semester = int(match.group(1))
        return semester if 1 <= semester <= 12 else None
    roman_match = re.search(
        r"\bsemester\s*(?:ke[- ]?)?(VIII|VII|VI|V|IV|III|II|I)\b",
        str(value or ""),
        re.IGNORECASE,
    )
    if not roman_match:
        return None
    return {"I": 1, "II": 2, "III": 3, "IV": 4, "V": 5, "VI": 6, "VII": 7, "VIII": 8}[
        roman_match.group(1).upper()
    ]


def semester_value(value, current=None):
    number = parse_number(value)
    if number is not None and 1 <= number <= 12:
        return number
    roman = normalize(value).upper()
    romans = {"I": 1, "II": 2, "III": 3, "IV": 4, "V": 5, "VI": 6, "VII": 7, "VIII": 8}
    return romans.get(roman, current)


def column_letters(number):
    letters = ""
    while number:
        number, remainder = divmod(number - 1, 26)
        letters = chr(65 + remainder) + letters
    return letters


def workbook_rows_xlsx(content):
    book = load_workbook(io.BytesIO(content), read_only=True, data_only=False)
    sheets = {normalize(sheet.title): sheet for sheet in book.worksheets}
    descriptions = [sheet for sheet in book.worksheets if "deskripsi mk" in normalize(sheet.title)]
    return book, sheets, descriptions


def values_xls(book, sheet):
    return (
        (row, [sheet.cell_value(row - 1, col) if col < sheet.ncols else None for col in range(sheet.ncols)])
        for row in range(1, sheet.nrows + 1)
    )


def find_columns(rows, is_xls=False):
    best = None
    for row_number, values in rows[:40]:
        found = {}
        for index, value in enumerate(values):
            label = normalize(value)
            for field, aliases in ALIASES.items():
                if field not in found and label in aliases:
                    found[field] = index
        score = sum(field in found for field in ("name", "code", "sks"))
        if score >= 2 and (best is None or score > best[0]):
            best = (score, row_number, found)
    return best


def extract_sheet(sheet, workbook_sheets, workbook_name, sheet_name, xls=False):
    if xls:
        rows = list(values_xls(workbook_sheets, sheet))
        value_at = lambda row, col: rows[row - 1][1][col] if col < len(rows[row - 1][1]) else None
    else:
        rows = [
            (row_number, [cell.value for cell in row])
            for row_number, row in enumerate(sheet.iter_rows(), start=1)
        ]
        value_at = lambda row, col: sheet.cell(row=row, column=col + 1).value

    header = find_columns(rows, xls)
    if not header:
        return [], [f"{sheet_name}: header mata kuliah/kode/SKS tidak terdeteksi"]
    _, header_row, columns = header
    courses = []
    errors = []
    semester = None
    for row_number, raw_values in rows[header_row:]:
        values = [
            resolve_formula(value, workbook_sheets) if not xls else value
            for value in raw_values
        ]
        if row_number <= header_row:
            continue
        row_text = " ".join(str(value) for value in values if value is not None)
        row_semester = semester_from_text(row_text)
        if row_semester is not None:
            semester = row_semester
            continue

        def field(name):
            index = columns.get(name)
            return values[index] if index is not None and index < len(values) else None

        name = field("name")
        code = field("code")
        if isinstance(name, str) and name.startswith("="):
            name = None
        if isinstance(code, str) and code.startswith("="):
            code = None
        if not name and not code:
            continue
        name = str(name).strip() if name is not None else ""
        code = str(code).strip() if code is not None else ""
        if normalize(name) in ("mata kuliah", "nama mata kuliah", "semester", "keterangan", "jumlah", "total", "subtotal", "catatan") or not name:
            if code:
                errors.append(f"{sheet_name}!row {row_number}: kode {code} ditemukan tanpa nama mata kuliah")
            continue

        row_semester_value = field("semester")
        course_semester = semester_value(row_semester_value, semester)
        sks = parse_number(field("sks"))
        classification = field("classification")
        description = field("description")
        bok = field("bodyOfKnowledge")
        courses.append({
            "code": code or None,
            "name": name,
            "sks": sks,
            "semester": course_semester,
            "classification": str(classification).strip() if classification not in (None, "") else None,
            "description": str(description).strip() if description not in (None, "") else None,
            "bodyOfKnowledge": str(bok).strip() if bok not in (None, "") else None,
            "sourceSheet": sheet_name,
            "sourceCell": f"{column_letters(columns.get('name', 0) + 1)}{row_number}:{column_letters(max(columns.values()) + 1)}{row_number}",
        })
    return courses, errors


def extract_peta(sheet, workbook_sheets, sheet_name):
    courses = []
    semester = None
    for row_number, row in enumerate(sheet.iter_rows(min_row=3, max_col=8, values_only=True), start=3):
        values = [resolve_formula(value, workbook_sheets) for value in row]
        row_text = " ".join(str(value) for value in values if value is not None)
        row_semester = semester_from_text(row_text)
        if row_semester is not None:
            semester = row_semester
            continue
        name = values[1] if len(values) > 1 else None
        if not isinstance(name, str) or not name.strip() or name.startswith("="):
            continue
        normalized_name = normalize(name)
        if normalized_name.startswith(("keterangan", "i to indicate", "r indicates", "m indicates", "a indicates")):
            continue
        course_semester = semester_value(values[2] if len(values) > 2 else None, semester)
        code = values[4] if len(values) > 4 else None
        classification = values[5] if len(values) > 5 else None
        sks = parse_number(values[3] if len(values) > 3 else None)
        if code in (None, "") and sks is None and course_semester is None and classification in (None, ""):
            continue
        courses.append({
            "code": str(code).strip() if code not in (None, "") and not str(code).startswith("=") else None,
            "name": name.strip(),
            "sks": sks,
            "semester": course_semester,
            "classification": str(classification).strip() if classification not in (None, "") else None,
            "description": None,
            "bodyOfKnowledge": None,
            "sourceSheet": sheet_name,
            "sourceCell": f"B{row_number}:F{row_number}",
        })
    return courses


def extract_workbook(filename, content):
    mapped = WORKBOOK_PROGRAMS.get(filename)
    if not mapped:
        return {"filename": filename, "status": "unmapped", "errors": ["Nama workbook belum memiliki pemetaan program studi"]}
    program_code, active = mapped
    errors = []
    courses = []
    sheet_names = []
    if filename.lower().endswith(".xls"):
        if xlrd is None:
            return {"filename": filename, "programCode": program_code, "status": "error", "errors": ["Pembaca XLS (xlrd) tidak tersedia"]}
        book = xlrd.open_workbook(file_contents=content, on_demand=True)
        sheet_names = book.sheet_names()
        description_sheets = [name for name in sheet_names if "deskripsi mk" in normalize(name)]
        for name in description_sheets:
            values = book.sheet_by_name(name)
            extracted, sheet_errors = extract_sheet(values, values, filename, name, xls=True)
            courses.extend(extracted)
            errors.extend(sheet_errors)
    else:
        try:
            book, sheets, description_sheets = workbook_rows_xlsx(content)
        except Exception as error:
            return {"filename": filename, "programCode": program_code, "status": "error", "errors": [str(error)]}
        sheet_names = [sheet.title for sheet in book.worksheets]
        for sheet in description_sheets:
            extracted, sheet_errors = extract_sheet(sheet, sheets, filename, sheet.title)
            courses.extend(extracted)
            errors.extend(sheet_errors)
        peta_sheets = [sheet for sheet in book.worksheets if normalize(sheet.title) == "peta kurikulum"]
        for sheet in peta_sheets:
            courses.extend(extract_peta(sheet, sheets, sheet.title))
        course_table_sheets = [
            sheet for sheet in book.worksheets
            if any(name in normalize(sheet.title) for name in (
                "cpl mk", "mk per semester", "sebaran mk per profil", "sebaran mk per semester"
            ))
        ]
        for sheet in course_table_sheets:
            extracted, sheet_errors = extract_sheet(sheet, sheets, filename, sheet.title)
            courses.extend(extracted)
            errors.extend(sheet_errors)
        book.close()

    merged = []
    for course in courses:
        normalized_code = normalize(course.get("code")).replace(" ", "")
        match = next(
            (
                current for current in merged
                if (
                    normalized_code
                    and len(normalized_code) >= 5
                    and normalized_code == normalize(current.get("code")).replace(" ", "")
                )
                or (
                    normalize(course["name"]) == normalize(current["name"])
                    and (
                        not course.get("code")
                        or not current.get("code")
                        or normalize(course["code"]) == normalize(current["code"])
                    )
                )
            ),
            None,
        )
        if match is None:
            merged.append(course)
            continue
        for field in ("sks", "semester", "classification", "description", "bodyOfKnowledge"):
            if match.get(field) in (None, "") and course.get(field) not in (None, ""):
                match[field] = course[field]
        if course.get("description") and len(course["description"]) > len(match.get("description") or ""):
            match["description"] = course["description"]
        if not match.get("code") and course.get("code"):
            match["code"] = course["code"]
        if course.get("sourceSheet") == "PETA KURIKULUM":
            match["sourceSheet"] = course["sourceSheet"]
            match["sourceCell"] = course["sourceCell"]

    final_courses = merged
    return {
        "filename": filename,
        "programCode": program_code,
        "active": active,
        "sha256": hashlib.sha256(content).hexdigest(),
        "status": "processed" if final_courses else "needs_mapping",
        "sheetNames": sheet_names,
        "courseCount": len(final_courses),
        "courses": final_courses,
        "errors": errors,
    }


def main():
    if not ARCHIVE.is_file():
        raise FileNotFoundError(f"Arsip kurikulum tidak ditemukan: {ARCHIVE}")
    output = {
        "generatedAt": datetime.now(timezone.utc).isoformat(),
        "archive": ARCHIVE.name,
        "workbooks": [],
    }
    with zipfile.ZipFile(ARCHIVE) as archive:
        for item in archive.infolist():
            if item.is_dir() or not item.filename.lower().endswith((".xlsx", ".xls")):
                continue
            print(f"Memproses {item.filename}", file=sys.stderr, flush=True)
            output["workbooks"].append(extract_workbook(item.filename, archive.read(item)))
    output["summary"] = {
        "workbooks": len(output["workbooks"]),
        "processed": sum(item["status"] == "processed" for item in output["workbooks"]),
        "courses": sum(item.get("courseCount", 0) for item in output["workbooks"]),
        "workbooksNeedingReview": [
            {"filename": item["filename"], "programCode": item.get("programCode"), "status": item["status"], "errors": item["errors"]}
            for item in output["workbooks"] if item["status"] != "processed" or item["errors"]
        ],
    }
    OUTPUT.write_text(json.dumps(output, ensure_ascii=False, indent=2), encoding="utf-8")
    print(json.dumps(output["summary"], ensure_ascii=False))


if __name__ == "__main__":
    main()
