"""Read scoring metadata and retain source provenance/column outlines after authoring."""
import argparse
import importlib.util
import json
import zipfile
import sys
from pathlib import Path

sys.dont_write_bytecode = True
spec = importlib.util.spec_from_file_location('populate', Path(__file__).with_name('populate-workbook.py'))
p = importlib.util.module_from_spec(spec)
spec.loader.exec_module(p)

def package(path):
    with zipfile.ZipFile(path) as archive:
        members = archive.infolist()
        if len(members) > p.LIMITS['parts'] or sum(m.file_size for m in members) > p.LIMITS['uncompressed'] or any(m.file_size > p.LIMITS['part'] or m.flag_bits & 1 for m in members):
            raise ValueError('Workbook exceeds package limits.')
        if len(set(m.filename for m in members)) != len(members):
            raise ValueError('Duplicate package parts.')
        return {m.filename: archive.read(m) for m in members}

def sheets(parts):
    rels = p.relationships(parts, 'xl/_rels/workbook.xml.rels')
    return {p.attribute(s, 'name'): p.target('xl/workbook.xml', rels[p.attribute(s, 'r:id')][1]) for s in p.elements(p.xml(parts['xl/workbook.xml']), p.SHEET_NS, 'sheet')}

def metadata(parts):
    tables, aliases, conventions = [], {}, {}
    for name, path in sheets(parts).items():
        relpath = str(Path(path).parent / '_rels' / (Path(path).name + '.rels'))
        for kind, target in (p.relationships(parts, relpath) if relpath in parts else {}).values():
            if not kind.endswith('/table'): continue
            table = p.xml(parts[p.target(path, target)]).documentElement
            tables.append({'name': p.attribute(table, 'name'), 'sheet': name, 'ref': p.attribute(table, 'ref'), 'headers': [p.attribute(c, 'name') for c in p.elements(table, p.SHEET_NS, 'tableColumn')]})
    for kind, target in p.relationships(parts, '_rels/.rels').values():
        if not kind.endswith('/custom-properties'): continue
        for prop in p.elements(p.xml(parts[p.target('', target)]), p.CUSTOM_NS, 'property'):
            if not p.attribute(prop, 'name').startswith('SportsCatalog.Export.'): continue
            data = json.loads(p.content(prop))
            for row in data.get('rows', []):
                names = row.get('metadata', {}).get('workbookAliases', [])
                if not isinstance(names, list) or any(not isinstance(n, str) or len(n) > 1000 for n in names): raise ValueError('Invalid aliases.')
                aliases.setdefault(row['id'], []).extend(names)
                source = row.get('metadata', {}).get('source') or {}
                conventions[row['id']] = {key: source[key] for key in ('countBasis', 'loadConvention') if key in source}
    return {'tables': tables, 'aliases': aliases, 'conventions': conventions}

def restore(source, authored, output):
    original, generated = package(source), package(authored)
    rels = p.xml(generated['_rels/.rels'])
    content = p.xml(generated['[Content_Types].xml'])
    for rid, (kind, target) in p.relationships(original, '_rels/.rels').items():
        if not kind.endswith('/custom-properties'): continue
        path = p.target('', target)
        generated[path] = original[path]
        for node in list(p.elements(rels, p.REL_NS, 'Relationship')):
            if p.attribute(node, 'Type').endswith('/custom-properties'): node.parentNode.removeChild(node)
        node = p.new_element(rels, p.REL_NS, 'Relationship')
        for key, value in {'Id': 'scoringOriginalProperties', 'Type': kind, 'Target': path}.items(): node.setAttribute(key, value)
        rels.documentElement.appendChild(node)
        if not any(p.attribute(node, 'PartName') == '/' + path for node in p.elements(content, p.CONTENT_NS, 'Override')):
            node = p.new_element(content, p.CONTENT_NS, 'Override'); node.setAttribute('PartName', '/' + path); node.setAttribute('ContentType', 'application/vnd.openxmlformats-officedocument.custom-properties+xml'); content.documentElement.appendChild(node)
    generated['_rels/.rels'] = rels.toxml(encoding='utf-8')
    generated['[Content_Types].xml'] = content.toxml(encoding='utf-8')
    originals = sheets(original)
    for name, path in sheets(generated).items():
        doc = p.xml(generated[path])
        if name in ('Scoring', 'Bewertung'):
            for node in p.elements(doc, p.SHEET_NS, 'sheetFormatPr'): node.setAttribute('outlineLevelCol', '1')
            for node in p.elements(doc, p.SHEET_NS, 'col'):
                first, last = int(p.attribute(node, 'min')), int(p.attribute(node, 'max'))
                if first == last and first in (16, 17): node.setAttribute('hidden', '1'); node.setAttribute('outlineLevel', '1')
                if first == last == 18: node.setAttribute('collapsed', '1')
        elif name in originals:
            src = p.xml(original[originals[name]])
            for tag in ('cols', 'sheetViews', 'sheetFormatPr'):
                old = p.elements(src, p.SHEET_NS, tag); new = p.elements(doc, p.SHEET_NS, tag)
                if old and new: new[0].parentNode.replaceChild(doc.importNode(old[0], True), new[0])
        generated[path] = doc.toxml(encoding='utf-8')
    with zipfile.ZipFile(output, 'x', compression=zipfile.ZIP_DEFLATED) as archive:
        for name, data in generated.items(): archive.writestr(name, data)

if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--metadata'); parser.add_argument('--source'); parser.add_argument('--authored'); parser.add_argument('--output')
    args = parser.parse_args()
    if args.metadata: print(json.dumps(metadata(package(args.metadata)), separators=(',', ':')))
    else: restore(args.source, args.authored, args.output)
