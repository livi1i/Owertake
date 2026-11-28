"""Produce private QA specimens and assert the supplied Word pack still renders."""
import argparse
import importlib.util
import json
from pathlib import Path
from zipfile import ZipFile
from io import BytesIO

spec = importlib.util.spec_from_file_location("renderer", Path(__file__).with_name("render-os5-document.py"))
renderer = importlib.util.module_from_spec(spec)
spec.loader.exec_module(renderer)

parser = argparse.ArgumentParser()
parser.add_argument("templates", type=Path)
parser.add_argument("output", type=Path)
args = parser.parse_args()
args.output.mkdir(parents=True, exist_ok=True)
catalog = json.loads((args.templates / "catalog.json").read_text(encoding="utf8"))
assert len(catalog["templates"]) == 17
for kind, template in catalog["templates"].items():
    source = (args.templates / (kind + ".docx")).read_bytes()
    assert renderer.digest(source) == template["sha256"]
    versions = (False, True) if kind in {"brief", "quotation", "technical_spec"} else (False,)
    for long in versions:
        # These examples are deliberately labelled and contain no customer data.
        values = {name: "Проверочный пример · & < >" for name in template["fields"]}
        for name in ("project_name", "customer_display", "customer_preamble", "customer_requisites"):
            if name in values:
                values[name] = "Тестовый проект · образец для проверки\nДанные демонстрационные"
        if long:
            for name in ("requirements", "project_brief", "business_description", "desired_features", "scope_limits"):
                if name in values:
                    values[name] = "\n".join(f"{index}. Проверка переноса длинного технического описания и приложений." for index in range(1, 32))
        fields = template["repeat_rows"][0]["fields"] if template["repeat_rows"] else []
        rows = [{name: f"Строка {index}" for name in fields} for index in range(1, 15 if long else 3)]
        result = renderer.fill(source, template, values, rows, preview_without_qr=True, kind=kind)
        with ZipFile(BytesIO(result)) as output:
            xml = output.read("word/document.xml")
            assert b"{{" not in xml and b'val="yellow"' not in xml
            assert b"<w:br" in xml
            if fields:
                assert "Строка 2" in xml.decode()
            if template.get("qr_assets"):
                assert not any(name.startswith("word/media/") for name in output.namelist())
        (args.output / (kind + ("-long" if long else "") + ".docx")).write_bytes(result)
print("PASS: 17 templates, 20 specimens, split placeholders, multiline text, table rows and QR isolation.")
