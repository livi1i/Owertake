"""Install and fill OVERTAKE's private, versioned Word templates."""
import argparse
import base64
from copy import deepcopy
from hashlib import sha256
from io import BytesIO
import json
from pathlib import Path, PurePosixPath
import re
import sys
from zipfile import ZIP_DEFLATED, ZipFile

from lxml import etree

WORD = "http://schemas.openxmlformats.org/wordprocessingml/2006/main"
W = "{" + WORD + "}"
TAG = re.compile(r"\{\{\s*([a-z_][a-z0-9_]*)\s*\}\}")
XML_SPACE = "{http://www.w3.org/XML/1998/namespace}space"
PARSER = etree.XMLParser(resolve_entities=False, no_network=True, load_dtd=False)


def digest(data):
    return sha256(data).hexdigest()


def install(source, directory):
    if directory.exists():
        raise ValueError("Используйте новую приватную папку для новой версии шаблонов.")
    with ZipFile(source) as package:
        manifest = json.loads(package.read("crm/document_manifest.json"))
        contract_map = json.loads(package.read("crm/contract_map_v5.json"))
        files = {}
        for kind, template in manifest["templates"].items():
            if not re.fullmatch(r"[a-z0-9_]+", kind):
                raise ValueError("Недопустимый идентификатор шаблона.")
            name = template["file"]
            if PurePosixPath(name).parts[0] != "templates" or len(PurePosixPath(name).parts) != 2:
                raise ValueError("Недопустимый путь к шаблону.")
            data = package.read(name)
            if digest(data) != template["sha256"]:
                raise ValueError(f"Контрольная сумма не совпадает: {kind}")
            validate_package(data)
            if template.get("qr_assets"):
                with ZipFile(BytesIO(data)) as word:
                    actual = {digest(word.read(n)) for n in word.namelist() if n.startswith("word/media/")}
                expected = {manifest["payment_qr"][n]["sha256"] for n in template["qr_assets"]}
                if actual != expected:
                    raise ValueError("Платёжные изображения внутри Word отличаются от оригиналов.")
            files[kind + ".docx"] = data
        for name, item in manifest["payment_qr"].items():
            if PurePosixPath(name).name != name or not name.endswith(".png"):
                raise ValueError("Недопустимый путь к QR.")
            data = package.read("qr/" + name)
            if digest(data) != item["sha256"]:
                raise ValueError("Контрольная сумма QR не совпадает.")
        catalog = {
            "version": manifest["version"],
            "templates": manifest["templates"],
            "descriptions": manifest["field_descriptions"],
            "schemes": contract_map["payment_schemes"],
            "qr": {name: item["sha256"] for name, item in manifest["payment_qr"].items()},
            "businessRequisites": dict(
                part.split("=", 1) for part in manifest["payment_qr"]["b2b_requisites.png"]["payload"].split("|")[1:]
            ),
        }
    directory.mkdir(parents=True)
    for name, data in files.items():
        (directory / name).write_bytes(data)
    (directory / "catalog.json").write_text(json.dumps(catalog, ensure_ascii=False), encoding="utf8")
    print(f"Проверено и установлено шаблонов: {len(files)}")


def validate_package(data):
    with ZipFile(BytesIO(data)) as source:
        entries = source.infolist()
        if len(entries) > 300 or sum(e.file_size for e in entries) > 12_000_000:
            raise ValueError("Размер распакованного Word-шаблона превышает лимит.")
        if len({e.filename for e in entries}) != len(entries):
            raise ValueError("Повторяющиеся части Word-шаблона.")
        for entry in entries:
            name = entry.filename
            if name.startswith("/") or ".." in PurePosixPath(name).parts or "\\" in name:
                raise ValueError("Недопустимый путь внутри Word.")
            if any(x in name.lower() for x in ("vbaproject", "activex", "embeddings/")):
                raise ValueError("Активное содержимое Word не поддерживается.")
            if name.endswith(".rels"):
                root = etree.fromstring(source.read(name), PARSER)
                if any(rel.get("TargetMode") == "External" for rel in root):
                    raise ValueError("В Word-шаблоне обнаружена внешняя зависимость.")


def paragraphs(root):
    return list(root.iter(W + "p"))


def paragraph_text(paragraph):
    return "".join(el.text or "" for el in paragraph.iter(W + "t"))


def property_in(parent, tag, **attributes):
    element = parent.find(W + tag)
    if element is None:
        element = etree.SubElement(parent, W + tag)
    for name, value in attributes.items():
        element.set(W + name, value)
    return element


def properties_first(parent, tag):
    element = parent.find(W + tag)
    if element is None:
        element = etree.Element(W + tag)
        parent.insert(0, element)
    return element


def format_print(root, kind):
    presentation = kind in {"quotation", "brief", "technical_spec"}
    branded = presentation or kind.startswith(("act_", "invoice_"))
    if not branded:
        return
    body = root.find(W + "body")
    direct = list(body.iterchildren(W + "p"))
    title = next((paragraph for paragraph in direct if paragraph_text(paragraph).strip()), None)
    if title is None:
        return
    wordmark = etree.Element(W + "p")
    title.addprevious(wordmark)
    pr = properties_first(wordmark, "pPr")
    property_in(pr, "keepNext")
    property_in(pr, "spacing", before="0", after="60")
    run = etree.SubElement(wordmark, W + "r")
    etree.SubElement(run, W + "t").text = "OVERTAKE"
    for paragraph in [wordmark, *direct]:
        text = paragraph_text(paragraph)
        numbered = bool(re.match(r"^\d+\.\s+[^\d]", text))
        important = paragraph in {wordmark, title} or numbered or text.startswith(("Итого к оплате", "Стоимость принятых"))
        if important:
            ppr = properties_first(paragraph, "pPr")
            property_in(ppr, "keepNext")
            property_in(ppr, "spacing", before="140" if numbered else "0", after="70")
        if not important and not presentation:
            continue
        for item in paragraph.iter(W + "r"):
            rpr = properties_first(item, "rPr")
            property_in(rpr, "color", val="000000")
            property_in(rpr, "rFonts", ascii="Aptos", hAnsi="Aptos", cs="Aptos", eastAsia="Aptos")
            property_in(rpr, "sz", val="36" if paragraph is title else "25" if important else "22")
            if important:
                property_in(rpr, "b")
    for table in list(body.iterchildren(W + "tbl")):
        row = table.find(W + "tr")
        columns = list(row.iterchildren(W + "tc")) if row is not None else []
        if len(columns) < 4:
            continue
        property_in(properties_first(row, "trPr"), "tblHeader")
        for cell in columns:
            shade = property_in(properties_first(cell, "tcPr"), "shd", fill="E9EDF2", val="clear")
            shade.attrib.pop(W + "themeFill", None)
            for paragraph in paragraphs(cell):
                property_in(properties_first(paragraph, "pPr"), "keepNext")


def fill_paragraph(paragraph, values, seen):
    nodes = list(paragraph.iter(W + "t"))
    initial = "".join(node.text or "" for node in nodes)
    offsets = []
    position = 0
    for node in nodes:
        length = len(node.text or "")
        offsets.append((position, position + length))
        position += length
    for match in reversed(list(TAG.finditer(initial))):
        name = match[1]
        if name not in values or not values[name].strip():
            raise ValueError("Пустое поле: " + name)
        seen.add(name)
        first = next(i for i, (a, b) in enumerate(offsets) if a <= match.start() < b)
        last = next(i for i, (a, b) in enumerate(offsets) if a < match.end() <= b)
        prefix = (nodes[first].text or "")[:match.start() - offsets[first][0]]
        suffix = (nodes[last].text or "")[match.end() - offsets[last][0]:]
        # Put multiline text into the same run using actual Word line breaks.
        lines = values[name].split("\n")
        nodes[first].text = prefix + lines[0] + (suffix if first == last and len(lines) == 1 else "")
        nodes[first].set(XML_SPACE, "preserve")
        point = nodes[first]
        for i, line in enumerate(lines[1:], 1):
            br = etree.Element(W + "br")
            point.addnext(br)
            point = etree.Element(W + "t", {XML_SPACE: "preserve"})
            point.text = line + (suffix if first == last and i == len(lines) - 1 else "")
            br.addnext(point)
        for index in range(first + 1, last + 1):
            nodes[index].text = suffix if index == last else ""
    for highlight in paragraph.iter(W + "highlight"):
        if highlight.get(W + "val") == "yellow":
            highlight.getparent().remove(highlight)
    if "{{" in paragraph_text(paragraph) or "}}" in paragraph_text(paragraph):
        raise ValueError("Неразрешённая переменная в документе.")


def fill(data, template, values, rows, preview_without_qr, kind=""):
    validate_package(data)
    seen = set()
    out = BytesIO()
    qr = bool(template.get("qr_assets")) and preview_without_qr
    with ZipFile(BytesIO(data)) as source, ZipFile(out, "w", ZIP_DEFLATED) as target:
        for name in source.namelist():
            content = source.read(name)
            if qr and name.startswith("word/media/"):
                continue
            if qr and name.startswith("word/_rels/") and name.endswith(".rels"):
                root = etree.fromstring(content, PARSER)
                for rel in list(root):
                    if rel.get("Type", "").endswith("/image"):
                        root.remove(rel)
                content = etree.tostring(root, encoding="UTF-8", xml_declaration=True)
            if re.fullmatch(r"word/(document|header\d+|footer\d+|footnotes|endnotes)\.xml", name):
                root = etree.fromstring(content, PARSER)
                if qr:
                    for drawing in list(root.iter(W + "drawing")):
                        drawing.getparent().remove(drawing)
                for repeat in template.get("repeat_rows", []):
                    fields = set(repeat["fields"])
                    matches = [
                        row for row in root.iter(W + "tr")
                        if fields <= set(TAG.findall(" ".join(map(paragraph_text, paragraphs(row)))))
                    ]
                    if name == "word/document.xml" and len(matches) != 1:
                        raise ValueError("Строка-прототип таблицы должна быть одна.")
                    for row in matches:
                        if len(rows) < repeat["min_rows"]:
                            raise ValueError("Добавьте позиции в документ.")
                        for values_row in rows:
                            clone = deepcopy(row)
                            row.addprevious(clone)
                            for paragraph in paragraphs(clone):
                                fill_paragraph(paragraph, {**values, **values_row}, seen)
                        row.getparent().remove(row)
                for paragraph in paragraphs(root):
                    fill_paragraph(paragraph, values, seen)
                if name == "word/document.xml":
                    format_print(root, kind)
                content = etree.tostring(root, encoding="UTF-8", xml_declaration=True)
            target.writestr(name, content)
    if set(template["fields"]) != seen:
        raise ValueError("Список найденных переменных отличается от карты шаблона.")
    return out.getvalue()


def main():
    parser = argparse.ArgumentParser()
    sub = parser.add_subparsers(dest="mode", required=True)
    installer = sub.add_parser("install")
    installer.add_argument("archive", type=Path)
    installer.add_argument("directory", type=Path)
    renderer = sub.add_parser("render")
    renderer.add_argument("directory", type=Path)
    args = parser.parse_args()
    if args.mode == "install":
        install(args.archive, args.directory)
        return
    payload = json.load(sys.stdin)
    catalog = json.loads((args.directory / "catalog.json").read_text(encoding="utf8"))
    kind = payload["kind"]
    template = catalog["templates"][kind]
    data = (args.directory / (kind + ".docx")).read_bytes()
    if digest(data) != payload["hash"] or template["sha256"] != payload["hash"]:
        raise ValueError("Шаблон изменился. Обновите карточку документа.")
    rendered = fill(data, template, payload["values"], payload["rows"], preview_without_qr=not payload.get("qrEnabled"), kind=kind)
    print(base64.b64encode(rendered).decode("ascii"))


if __name__ == "__main__":
    main()
