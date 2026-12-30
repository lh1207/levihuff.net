"""Structural regression checks; not a PDF/UA or screen-reader certification.

Requires pypdf. Run after generation, or pass a PDF path as the first argument.
"""
from collections import Counter
from pathlib import Path
import sys
from pypdf import PdfReader

pdf = Path(sys.argv[1]) if len(sys.argv) > 1 else Path(__file__).resolve().parents[1] / 'src/files/Levi_Huff_Resume.pdf'
reader = PdfReader(pdf)
root = reader.trailer['/Root']
assert len(reader.pages) == 1, 'Resume must remain one page'
assert root.get('/Lang') == 'en-US', 'Missing document language'
assert root['/MarkInfo']['/Marked'], 'PDF is not marked as tagged'
assert reader.metadata.title == 'Levi Huff - IT support resume', 'Missing document title'
assert '/ParentTree' in root['/StructTreeRoot'], 'Missing structure parent tree'
roles = Counter()
objects = []
mcids = []
def walk(value):
    value = value.get_object() if hasattr(value, 'get_object') else value
    if isinstance(value, list):
        for child in value:
            walk(child)
    elif isinstance(value, dict):
        if '/S' in value:
            roles[str(value['/S'])] += 1
        if value.get('/Type') == '/OBJR':
            objects.append(value['/Obj'].indirect_reference)
        if '/K' in value:
            walk(value['/K'])
    elif isinstance(value, int):
        mcids.append(value)
walk(root['/StructTreeRoot'])
assert roles['/H1'] == 1 and roles['/H2'] == 4 and roles['/H3'] == 5, roles
assert roles['/L'] == 2 and roles['/LI'] == 4, roles
assert mcids and len(mcids) == len(set(mcids)), 'Missing or duplicate marked content IDs'
links = [ref for page in reader.pages for ref in page.get('/Annots', []) if ref.get_object().get('/Subtype') == '/Link']
assert len(links) == roles['/Link'] == 6, 'Missing tagged links'
for ref in links:
    annotation = ref.get_object()
    assert ref in objects and '/StructParent' in annotation, 'Link not connected to structure tree'
    assert annotation['/A']['/URI'].startswith(('https://', 'mailto:')), 'Invalid link target'
for page in reader.pages:
    assert '/StructParents' in page, 'Page not connected to structure tree'
    assert b'/MCID' in page.get_contents().get_data(), 'Missing marked page content'
    for font in page['/Resources']['/Font'].values():
        font = font.get_object()
        assert '/ToUnicode' in font, 'Missing Unicode mapping'
        for descendant in font.get('/DescendantFonts', []):
            descriptor = descendant.get_object()['/FontDescriptor']
            assert any(key in descriptor for key in ['/FontFile', '/FontFile2', '/FontFile3']), 'Font not embedded'
print('Resume: one page, language, title, headings, lists, six tagged links, marked content and embedded Unicode fonts verified.')
