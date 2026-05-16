import sys
from pathlib import Path
from xml.sax.saxutils import escape
from zipfile import ZipFile, ZIP_DEFLATED


PROJECT_ROOT = Path(__file__).resolve().parents[1]
DOCS_DIR = PROJECT_ROOT / "docs"
DEFAULT_SOURCE_MD = DOCS_DIR / "wiki-trail-view-test-guide.md"
DEFAULT_OUTPUT_DOCX = DOCS_DIR / "wiki-trail-view-test-guide.docx"


CONTENT_TYPES_XML = """<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
  <Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/>
  <Override PartName="/docProps/app.xml" ContentType="application/vnd.openxmlformats-officedocument.extended-properties+xml"/>
</Types>
"""


RELS_XML = """<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/>
  <Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/extended-properties" Target="docProps/app.xml"/>
</Relationships>
"""


APP_XML = """<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties"
            xmlns:vt="http://schemas.openxmlformats.org/officeDocument/2006/docPropsVTypes">
  <Application>Codex</Application>
</Properties>
"""


CORE_XML = """<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties"
                   xmlns:dc="http://purl.org/dc/elements/1.1/"
                   xmlns:dcterms="http://purl.org/dc/terms/"
                   xmlns:dcmitype="http://purl.org/dc/dcmitype/"
                   xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">
  <dc:title>Wiki Trail View MVP 테스트 가이드</dc:title>
  <dc:creator>Codex</dc:creator>
  <cp:lastModifiedBy>Codex</cp:lastModifiedBy>
</cp:coreProperties>
"""


def make_paragraph(text: str, bold: bool = False) -> str:
    escaped = escape(text)
    if not escaped:
        return '<w:p/>'
    run_props = '<w:rPr><w:b/></w:rPr>' if bold else ''
    return (
        '<w:p>'
        f'<w:r>{run_props}<w:t xml:space="preserve">{escaped}</w:t></w:r>'
        '</w:p>'
    )


def markdown_to_paragraphs(lines: list[str]) -> list[str]:
    paragraphs: list[str] = []
    in_code = False

    for raw in lines:
        line = raw.rstrip("\n")

        if line.startswith("```"):
            in_code = not in_code
            continue

        if in_code:
            paragraphs.append(make_paragraph(line))
            continue

        if not line.strip():
            paragraphs.append('<w:p/>')
            continue

        if line.startswith("# "):
            paragraphs.append(make_paragraph(line[2:].strip(), bold=True))
            continue
        if line.startswith("## "):
            paragraphs.append(make_paragraph(line[3:].strip(), bold=True))
            continue
        if line.startswith("### "):
            paragraphs.append(make_paragraph(line[4:].strip(), bold=True))
            continue
        if line.startswith("- "):
            paragraphs.append(make_paragraph("• " + line[2:].strip()))
            continue
        if line[0].isdigit() and ". " in line:
            paragraphs.append(make_paragraph(line))
            continue

        paragraphs.append(make_paragraph(line))

    return paragraphs


def build_document_xml(paragraphs: list[str]) -> str:
    body = "".join(paragraphs)
    return f"""<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:wpc="http://schemas.microsoft.com/office/word/2010/wordprocessingCanvas"
            xmlns:mc="http://schemas.openxmlformats.org/markup-compatibility/2006"
            xmlns:o="urn:schemas-microsoft-com:office:office"
            xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"
            xmlns:m="http://schemas.openxmlformats.org/officeDocument/2006/math"
            xmlns:v="urn:schemas-microsoft-com:vml"
            xmlns:wp14="http://schemas.microsoft.com/office/word/2010/wordprocessingDrawing"
            xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing"
            xmlns:w10="urn:schemas-microsoft-com:office:word"
            xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"
            xmlns:w14="http://schemas.microsoft.com/office/word/2010/wordml"
            xmlns:wpg="http://schemas.microsoft.com/office/word/2010/wordprocessingGroup"
            xmlns:wpi="http://schemas.microsoft.com/office/word/2010/wordprocessingInk"
            xmlns:wne="http://schemas.microsoft.com/office/2006/wordml"
            xmlns:wps="http://schemas.microsoft.com/office/word/2010/wordprocessingShape"
            mc:Ignorable="w14 wp14">
  <w:body>
    {body}
    <w:sectPr>
      <w:pgSz w:w="11906" w:h="16838"/>
      <w:pgMar w:top="1440" w:right="1440" w:bottom="1440" w:left="1440" w:header="708" w:footer="708" w:gutter="0"/>
    </w:sectPr>
  </w:body>
</w:document>
"""


def main() -> None:
    source_md = Path(sys.argv[1]) if len(sys.argv) > 1 else DEFAULT_SOURCE_MD
    output_docx = Path(sys.argv[2]) if len(sys.argv) > 2 else DEFAULT_OUTPUT_DOCX

    lines = source_md.read_text(encoding="utf-8").splitlines()
    paragraphs = markdown_to_paragraphs(lines)
    document_xml = build_document_xml(paragraphs)

    output_docx.parent.mkdir(parents=True, exist_ok=True)
    with ZipFile(output_docx, "w", ZIP_DEFLATED) as zf:
        zf.writestr("[Content_Types].xml", CONTENT_TYPES_XML)
        zf.writestr("_rels/.rels", RELS_XML)
        zf.writestr("docProps/app.xml", APP_XML)
        zf.writestr("docProps/core.xml", CORE_XML)
        zf.writestr("word/document.xml", document_xml)

    print(str(output_docx))


if __name__ == "__main__":
    main()
