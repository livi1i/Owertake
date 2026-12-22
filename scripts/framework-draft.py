"""Fill only highlighted framework fields. Keep the uncompleted order form intact."""
import base64, io, json, sys
from pathlib import Path
from zipfile import ZipFile
import xml.etree.ElementTree as ET
from xml.sax.saxutils import escape
import re

def draft(folder, payload):
    kind = payload["kind"]
    if kind not in ("B2B", "B2C"):
        raise ValueError("type")
    path = Path(folder) / f"Enowave_Framework_{kind}_10.27_Universal.docx"
    values = {k: payload[k].strip() for k in ("contract_number","contract_date","customer_preamble","customer_requisites","customer_signer")}
    if any(not v or len(v)>3000 or "{{" in v for v in values.values()):
        raise ValueError("fields")
    result = io.BytesIO()
    ns = "{http://schemas.openxmlformats.org/wordprocessingml/2006/main}"
    with ZipFile(path) as source, ZipFile(result,"w") as out:
        for item in source.infolist():
            data = source.read(item)
            if item.filename == "word/document.xml":
                xml = data.decode("utf8")
                seen = set()
                for run in ET.fromstring(data).iter(ns+"r"):
                    for t in run.iter(ns+"t"):
                        for key in values:
                            if "{{"+key+"}}" in (t.text or ""):
                                if run.find(ns+"rPr/"+ns+"highlight") is None or run.find(ns+"rPr/"+ns+"highlight").get(ns+"val")!="yellow":
                                    raise ValueError("unexpected template")
                                seen.add(key)
                if seen!=set(values):raise ValueError("incomplete template")
                def replace(m):
                    value=escape(values[m[1]])
                    return '</w:t><w:br/><w:t xml:space="preserve">'.join(value.splitlines())
                data=re.sub(r"{{("+"|".join(values)+r")}}",replace,xml).encode("utf8")
                ET.fromstring(data)
            out.writestr(item,data)
    return result.getvalue()

if __name__=="__main__":
    print(base64.b64encode(draft(sys.argv[1],json.load(sys.stdin))).decode("ascii"))
