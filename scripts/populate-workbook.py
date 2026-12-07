"""Merge resolved catalogue rows into an existing XLSX without touching other parts."""
import argparse
import copy
import json
import os
import re
import sys
import zipfile
from pathlib import Path, PurePosixPath
from xml.dom import minidom

SHEET_NS = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main'
REL_NS = 'http://schemas.openxmlformats.org/package/2006/relationships'
OFFICE_NS = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships'
CUSTOM_NS = 'http://schemas.openxmlformats.org/officeDocument/2006/custom-properties'
VT_NS = 'http://schemas.openxmlformats.org/officeDocument/2006/docPropsVTypes'
CONTENT_NS = 'http://schemas.openxmlformats.org/package/2006/content-types'
with (Path(__file__).resolve().parent.parent / 'lib/workbook/layouts.json').open(encoding='utf-8') as file:
    LIBRARY_LAYOUTS = {layout['sheet']: layout['headers'] for layout in json.load(file).values()}
CORE_COLUMNS = len(next(iter(LIBRARY_LAYOUTS.values())))
LIMITS = {'parts': 2000, 'uncompressed': 64 * 1024 * 1024, 'part': 16 * 1024 * 1024, 'rows': 100}
CELL = re.compile(r'^([A-Z]+)([1-9][0-9]*)$')

class MergeError(Exception):
    def __init__(self, code, message, location='workbook'):
        self.code, self.message, self.location = code, message, location
        super().__init__(message)

def fail(code, message, location='workbook'):
    raise MergeError(code, message, location)

def xml(data):
    if b'\x00' in data or b'<!DOCTYPE' in data.upper() or b'<!ENTITY' in data.upper():
        fail('unsafe_xml', 'Workbook XML contains unsupported declarations.')
    try:
        return minidom.parseString(data)
    except Exception:
        fail('invalid_xml', 'The workbook contains invalid XML.')

def elements(node, namespace, name):
    return list(node.getElementsByTagNameNS(namespace, name))

def new_element(document, namespace, name):
    prefix = document.documentElement.prefix
    return document.createElementNS(namespace, f'{prefix}:{name}' if prefix else name)

def content(node):
    return ''.join(child.data if child.nodeType in (child.TEXT_NODE, child.CDATA_SECTION_NODE) else content(child) for child in node.childNodes)

def attribute(node, name):
    return node.getAttribute(name)

def col_number(text):
    result = 0
    for char in text:
        result = result * 26 + ord(char) - 64
    return result

def col_name(number):
    result = ''
    while number:
        number, remainder = divmod(number - 1, 26)
        result = chr(65 + remainder) + result
    return result

def bounds(reference):
    parts = reference.replace('$', '').split(':')
    first, last = CELL.fullmatch(parts[0]), CELL.fullmatch(parts[-1])
    if not first or not last:
        fail('unsupported_table', 'The exercise table has an unsupported range.')
    return col_number(first[1]), int(first[2]), col_number(last[1]), int(last[2])

def overlaps(a, b):
    return a[0] <= b[2] and b[0] <= a[2] and a[1] <= b[3] and b[1] <= a[3]

def target(base, path):
    if path.startswith('/'):
        joined = path[1:]
    else:
        joined = str(PurePosixPath(base).parent / path)
    parts = []
    for component in joined.split('/'):
        if component == '..':
            if not parts:
                fail('unsafe_relationship', 'A workbook relationship leaves the package.')
            parts.pop()
        elif component not in ('', '.'):
            parts.append(component)
    return '/'.join(parts)

def relationships(parts, path):
    if path not in parts:
        fail('missing_relationships', 'The workbook is missing required relationships.')
    result = {}
    for node in elements(xml(parts[path]), REL_NS, 'Relationship'):
        if attribute(node, 'TargetMode') == 'External':
            continue
        result[attribute(node, 'Id')] = (attribute(node, 'Type'), attribute(node, 'Target'))
    return result

def value(cell, strings):
    if cell is None:
        return None
    if elements(cell, SHEET_NS, 'f'):
        return ('formula',)
    kind = attribute(cell, 't')
    values = elements(cell, SHEET_NS, 'v')
    if kind == 'inlineStr':
        return ''.join(content(node) for node in elements(cell, SHEET_NS, 't'))
    if not values:
        return None
    raw = content(values[0])
    if kind == 's':
        try:
            return strings[int(raw)]
        except (ValueError, IndexError):
            fail('invalid_strings', 'A workbook string reference is invalid.')
    if kind in ('str', 'e'):
        return raw
    if kind == 'b':
        return raw == '1'
    try:
        return float(raw)
    except ValueError:
        return raw

def put_cell(document, row, reference, incoming, style):
    old = next((node for node in elements(row, SHEET_NS, 'c') if attribute(node, 'r') == reference), None)
    node = new_element(document, SHEET_NS, 'c')
    node.setAttribute('r', reference)
    if style:
        node.setAttribute('s', style)
    if isinstance(incoming, (int, float)) and not isinstance(incoming, bool):
        child = new_element(document, SHEET_NS, 'v')
        child.appendChild(document.createTextNode(str(incoming)))
        node.appendChild(child)
    elif incoming is not None:
        node.setAttribute('t', 'inlineStr')
        inline = new_element(document, SHEET_NS, 'is')
        text = new_element(document, SHEET_NS, 't')
        text.setAttribute('xml:space', 'preserve')
        text.appendChild(document.createTextNode(str(incoming)))
        inline.appendChild(text)
        node.appendChild(inline)
    if old:
        row.replaceChild(node, old)
    else:
        column = bounds(reference)[0]
        following = next((cell for cell in elements(row, SHEET_NS, 'c') if bounds(attribute(cell, 'r'))[0] > column), None)
        if following:
            row.insertBefore(node, following)
        else:
            row.appendChild(node)

def same_value(left, right):
    if isinstance(left, bool) or isinstance(right, bool):
        return type(left) is type(right) and left == right
    return left == right

def merge(args):
    if os.path.realpath(args.input) == os.path.realpath(args.output) or os.path.exists(args.output):
        fail('output_exists', 'Choose a new output file; the input workbook is never overwritten.')
    with open(args.rows, encoding='utf-8') as file:
        payload = json.load(file)
    row_records, metadata = payload.get('rows'), payload.get('versions', {})
    if not isinstance(row_records, list) or any(not isinstance(row, dict) for row in row_records):
        fail('invalid_rows', 'Supply resolved row objects.')
    incoming = [row.get('values') for row in row_records]
    if not isinstance(incoming, list) or not incoming or len(incoming) > LIMITS['rows'] or any(not isinstance(row, list) or len(row) != CORE_COLUMNS for row in incoming):
        fail('invalid_rows', 'Supply one to 100 resolved nine-column library rows.')
    if any(not isinstance(row[2], str) or not row[2].startswith('catalog:') for row in incoming) or len({row[2] for row in incoming}) != len(incoming):
        fail('invalid_ids', 'Resolved export rows need unique catalogue IDs.')
    with zipfile.ZipFile(args.input) as archive:
        members = archive.infolist()
        if len(members) > LIMITS['parts'] or sum(item.file_size for item in members) > LIMITS['uncompressed'] or any(item.file_size > LIMITS['part'] or item.flag_bits & 1 for item in members):
            fail('workbook_limit', 'The workbook exceeds the supported size or uses encryption.')
        if len({item.filename for item in members}) != len(members):
            fail('duplicate_parts', 'The workbook contains duplicate package parts.')
        parts = {item.filename: archive.read(item) for item in members}
        archive_comment = archive.comment
    if 'xl/workbook.xml' not in parts:
        fail('invalid_workbook', 'Supply an unencrypted XLSX workbook.')
    workbook = xml(parts['xl/workbook.xml'])
    libraries = [node for node in elements(workbook, SHEET_NS, 'sheet') if attribute(node, 'name') in LIBRARY_LAYOUTS]
    if len(libraries) != 1:
        fail('missing_library', 'The workbook needs exactly one Library or Übungsbibliothek worksheet.')
    library = libraries[0]
    library_name = attribute(library, 'name')
    book_rels = relationships(parts, 'xl/_rels/workbook.xml.rels')
    relation = book_rels.get(library.getAttributeNS(OFFICE_NS, 'id'))
    if not relation:
        fail('missing_library', 'The Library worksheet relationship is missing.')
    sheet_path = target('xl/workbook.xml', relation[1])
    sheet = xml(parts[sheet_path])
    sheet_rels_path = str(PurePosixPath(sheet_path).parent / '_rels' / (PurePosixPath(sheet_path).name + '.rels'))
    sheet_rels = relationships(parts, sheet_rels_path)
    tables = []
    for node in elements(sheet, SHEET_NS, 'tablePart'):
        relation = sheet_rels.get(node.getAttributeNS(OFFICE_NS, 'id'))
        if relation:
            path = target(sheet_path, relation[1])
            document = xml(parts[path])
            tables.append((path, document, document.documentElement))
    selected = next(((path, document, table) for path, document, table in tables if attribute(table, 'name') == 'ExerciseArsenal' or attribute(table, 'displayName') == 'ExerciseArsenal'), None)
    if not selected:
        fail('missing_exercise_table', 'Library needs the ExerciseArsenal table.')
    table_path, table_document, table = selected
    headers = [attribute(node, 'name') for node in elements(table, SHEET_NS, 'tableColumn')]
    if headers[:CORE_COLUMNS] != LIBRARY_LAYOUTS[library_name]:
        fail('unsupported_headers', 'ExerciseArsenal needs the supported library columns in the worksheet language.')
    if attribute(table, 'totalsRowCount') not in ('', '0') or attribute(table, 'totalsRowShown') == '1':
        fail('unsupported_totals', 'ExerciseArsenal totals rows are not supported for population.')
    start_col, header_row, end_col, end_row = bounds(attribute(table, 'ref'))
    if end_col - start_col + 1 != len(headers):
        fail('unsupported_table', 'The exercise table range does not match its columns.')
    strings = []
    if 'xl/sharedStrings.xml' in parts:
        strings = [''.join(content(t) for t in elements(node, SHEET_NS, 't')) for node in elements(xml(parts['xl/sharedStrings.xml']), SHEET_NS, 'si')]
    cell_nodes = elements(sheet, SHEET_NS, 'c')
    cells = {attribute(node, 'r'): node for node in cell_nodes}
    if len(cells) != len(cell_nodes):
        fail('duplicate_cells', 'The Library worksheet contains duplicate cell addresses.')
    rows = {int(attribute(node, 'r')): node for node in elements(sheet, SHEET_NS, 'row')}
    def at(row, col):
        return value(cells.get(f'{col_name(col)}{row}'), strings)
    occupied = {}
    free = []
    for row in range(header_row + 1, end_row + 1):
        row_id = at(row, start_col + 2)
        if isinstance(row_id, str) and row_id:
            occupied.setdefault(row_id, []).append(row)
        if all(at(row, col) in (None, '') for col in range(start_col, end_col + 1)):
            free.append(row)
    additions = []
    unchanged = 0
    for data in incoming:
        matches = occupied.get(data[2], [])
        if matches:
            if len(matches) != 1 or any(not same_value(at(matches[0], start_col + col), item) for col, item in enumerate(data)):
                fail('conflicting_id', 'An existing selected exercise ID has conflicting values. Nothing was overwritten.', f'{library_name}!{col_name(start_col + 2)}{matches[0]}')
            unchanged += 1
        else:
            additions.append(data)
    extension = max(0, len(additions) - len(free))
    if extension:
        extension_box = (start_col, end_row + 1, end_col, end_row + extension)
        for reference, node in cells.items():
            if overlaps(bounds(reference), extension_box) and value(node, strings) not in (None, ''):
                fail('table_growth_collision', 'The exercise table cannot grow without changing other Library content.', f'{library_name}!{reference}')
        for node in elements(sheet, SHEET_NS, 'mergeCell'):
            if overlaps(bounds(attribute(node, 'ref')), extension_box):
                fail('table_growth_collision', 'The exercise table cannot grow into merged cells.')
        for other_path, _, other in tables:
            if other_path != table_path and overlaps(bounds(attribute(other, 'ref')), extension_box):
                fail('table_growth_collision', 'The exercise table cannot grow into another table.')
        free.extend(range(end_row + 1, end_row + extension + 1))
    sheet_data = elements(sheet, SHEET_NS, 'sheetData')[0]
    for row_number, data in zip(free, additions):
        row = rows.get(row_number)
        if row is None:
            row = new_element(sheet, SHEET_NS, 'row')
            row.setAttribute('r', str(row_number))
            following = next((node for node in elements(sheet_data, SHEET_NS, 'row') if int(attribute(node, 'r')) > row_number), None)
            if following:
                sheet_data.insertBefore(row, following)
            else:
                sheet_data.appendChild(row)
        for col, item in enumerate(data, start_col):
            previous = cells.get(f'{col_name(col)}{row_number}') or cells.get(f'{col_name(col)}{end_row}')
            put_cell(sheet, row, f'{col_name(col)}{row_number}', item, attribute(previous, 's') if previous else '')
    changed = {}
    if additions:
        if extension:
            new_ref = f'{col_name(start_col)}{header_row}:{col_name(end_col)}{end_row + extension}'
            old_ref = attribute(table, 'ref')
            table.setAttribute('ref', new_ref)
            for autofilter in elements(sheet, SHEET_NS, 'autoFilter'):
                if attribute(autofilter, 'ref') == old_ref:
                    autofilter.setAttribute('ref', new_ref)
            for autofilter in elements(table, SHEET_NS, 'autoFilter'):
                autofilter.setAttribute('ref', new_ref)
            changed[table_path] = table_document.toxml(encoding='UTF-8')
            dimensions = elements(sheet, SHEET_NS, 'dimension')
            if dimensions:
                x1, y1, x2, y2 = bounds(attribute(dimensions[0], 'ref'))
                dimensions[0].setAttribute('ref', f'{col_name(x1)}{y1}:{col_name(max(x2, end_col))}{max(y2, end_row + extension)}')
        changed[sheet_path] = sheet.toxml(encoding='UTF-8')
    custom_path = 'docProps/custom.xml'
    custom_relation = next(((key, path) for key, (kind, path) in relationships(parts, '_rels/.rels').items() if kind == OFFICE_NS + '/custom-properties'), None)
    if custom_relation:
        custom_path = target('', custom_relation[1])
    custom = xml(parts[custom_path]) if custom_path in parts else minidom.parseString(f'<Properties xmlns="{CUSTOM_NS}" xmlns:vt="{VT_NS}"/>')
    custom.documentElement.setAttribute('xmlns:vt', VT_NS)
    properties = elements(custom, CUSTOM_NS, 'property')
    numbers = [int(attribute(node, 'pid')) for node in properties]
    pid = max(numbers + [1]) + 1
    export_property = new_element(custom, CUSTOM_NS, 'property')
    export_property.setAttribute('fmtid', '{D5CDD505-2E9C-101B-9397-08002B2CF9AE}')
    export_property.setAttribute('pid', str(pid))
    export_property.setAttribute('name', f'SportsCatalog.Export.{pid}')
    text = custom.createElementNS(VT_NS, 'vt:lpwstr')
    text.appendChild(custom.createTextNode(json.dumps({'scope': 'selected catalogue rows only', 'versions': metadata, 'rows': [{'id': row['values'][2], 'metadata': row.get('metadata', {})} for row in row_records]}, separators=(',', ':'))))
    export_property.appendChild(text)
    custom.documentElement.appendChild(export_property)
    changed[custom_path] = custom.toxml(encoding='UTF-8')
    if not custom_relation:
        rels = xml(parts['_rels/.rels'])
        ids = {attribute(node, 'Id') for node in elements(rels, REL_NS, 'Relationship')}
        index = 1
        while f'rIdCatalog{index}' in ids:
            index += 1
        node = new_element(rels, REL_NS, 'Relationship')
        for key, val in {'Id': f'rIdCatalog{index}', 'Type': OFFICE_NS + '/custom-properties', 'Target': custom_path}.items():
            node.setAttribute(key, val)
        rels.documentElement.appendChild(node)
        changed['_rels/.rels'] = rels.toxml(encoding='UTF-8')
        types = xml(parts['[Content_Types].xml'])
        node = new_element(types, CONTENT_NS, 'Override')
        node.setAttribute('PartName', '/' + custom_path)
        node.setAttribute('ContentType', 'application/vnd.openxmlformats-officedocument.custom-properties+xml')
        types.documentElement.appendChild(node)
        changed['[Content_Types].xml'] = types.toxml(encoding='UTF-8')
    with open(args.output, 'xb') as output:
        with zipfile.ZipFile(output, 'w') as archive:
            archive.comment = archive_comment
            for member in members:
                archive.writestr(copy.copy(member), changed.pop(member.filename, parts[member.filename]))
            for name, body in changed.items():
                archive.writestr(name, body, compress_type=zipfile.ZIP_DEFLATED)
    return {'ok': True, 'added': len(additions), 'unchanged': unchanged, 'preserved': sum(len(row_numbers) for row_numbers in occupied.values()) - unchanged, 'extendedRows': extension, 'issues': []}

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--input', required=True)
    parser.add_argument('--rows', required=True)
    parser.add_argument('--output', required=True)
    args = parser.parse_args()
    try:
        result = merge(args)
    except MergeError as error:
        result = {'ok': False, 'issues': [{'location': error.location, 'code': error.code, 'severity': 'error', 'message': error.message}]}
    except (OSError, ValueError, zipfile.BadZipFile, KeyError, IndexError, TypeError):
        result = {'ok': False, 'issues': [{'location': 'workbook', 'code': 'invalid_workbook', 'severity': 'error', 'message': 'The workbook or resolved row file could not be read safely.'}]}
    print(json.dumps(result, separators=(',', ':')))
    return 0 if result['ok'] else 1

if __name__ == '__main__':
    sys.exit(main())
