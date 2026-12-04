"""Build two downloadable PDFs from one native-browser PDF; never rasterize text."""
import argparse
import hashlib
import json
import logging
import re
from io import BytesIO
from datetime import datetime, timezone
from pathlib import Path
from pypdf import PdfReader, PdfWriter
from pypdf.generic import NameObject
from PIL import Image

logging.getLogger('pypdf').setLevel(logging.ERROR)
ROOT = Path(__file__).resolve().parents[1]
DEST = ROOT / 'assets/pdf'
LIMIT = 10_000_000

def digest(data):
    return hashlib.sha256(data).hexdigest()

def links(page):
    result = []
    for ref in page.get('/Annots', []):
        item = ref.get_object()
        result.append({
            'subtype': str(item.get('/Subtype', '')),
            'rect': [float(x) for x in item.get('/Rect', [])],
            'uri': str(item.get('/A', {}).get('/URI', '')),
            'dest': str(item.get('/Dest', '')),
        })
    return result

def verify(high, low):
    a, b = PdfReader(high), PdfReader(low)
    def non_image_streams(reader):
        streams = []
        for generation, entries in reader.xref.items():
            for number in entries:
                if not number:
                    continue
                obj = reader.get_object(number)
                if hasattr(obj, 'get_data') and obj.get('/Subtype') != '/Image':
                    streams.append(digest(obj.get_data()))
        # The writer may duplicate a shared ICC profile; its byte-identical
        # copies do not change rendering. Every distinct non-image stream must remain.
        return set(streams)
    assert non_image_streams(a) == non_image_streams(b), 'Non-image streams differ'
    assert len(a.pages) == len(b.pages), 'Page counts differ'
    pages = []
    for number, (left, right) in enumerate(zip(a.pages, b.pages), 1):
        assert left.mediabox == right.mediabox and left.cropbox == right.cropbox, 'Page sizes differ'
        assert left.get_contents().get_data() == right.get_contents().get_data(), 'Text/vector drawing commands differ'
        text = left.extract_text()
        assert text == right.extract_text() and len(text.strip()) > 100, 'Selectable text differs or missing'
        assert links(left) == links(right), 'Links differ'
        assert all(x['subtype'] != '/Widget' for x in links(left)), 'Interactive form found'
        pages.append({'page': number, 'characters': len(text), 'links': len(links(left))})
    assert any(x['uri'] == 'https://hjcud.github.io/' for x in links(a.pages[0])), 'Top web link missing'
    assert low.stat().st_size < LIMIT, 'Submission PDF is not under 10,000,000 bytes'
    return pages

def compress(source, target, quality):
    writer = PdfWriter()
    writer.clone_document_from_reader(PdfReader(source))
    changed = []
    for number, obj in enumerate(writer._objects, 1):
        if not hasattr(obj, 'get') or obj.get('/Subtype') != '/Image' or obj.get('/Filter') != '/FlateDecode' or obj.get('/BitsPerComponent') != 8 or obj.get('/Decode'):
            continue
        width, height = obj.get('/Width', 0), obj.get('/Height', 0)
        colorspace = obj.get('/ColorSpace')
        rgb = colorspace == '/DeviceRGB' or (isinstance(colorspace, list) and colorspace[0] == '/ICCBased' and colorspace[1].get_object().get('/N') == 3)
        # Keep logos, source-character alpha, masks, icons, and tiny exact-grid sprites lossless.
        if not rgb or min(width, height) < 256 or len(obj._data) < 60_000 or ('/SMask' in obj and (width, height) != (842, 1192)):
            continue
        raw = obj.get_data()
        assert len(raw) == width * height * 3, 'Unexpected RGB image encoding'
        bitmap = Image.frombytes('RGB', (width, height), raw)
        encoded = BytesIO()
        bitmap.save(encoded, 'JPEG', quality=quality, optimize=True, subsampling=0)
        if len(encoded.getvalue()) >= len(obj._data):
            continue
        # Change only color image bytes; dimensions, /SMask, page commands,
        # fonts, links and tagged text remain untouched.
        obj._data = encoded.getvalue()
        obj[NameObject('/Filter')] = NameObject('/DCTDecode')
        obj[NameObject('/ColorSpace')] = NameObject('/DeviceRGB')
        obj.pop('/DecodeParms', None)
        changed.append({'object': number, 'width': width, 'height': height})
    with target.open('wb') as stream:
        writer.write(stream)
    return changed

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('source', type=Path, help='PDF rendered by Chrome with the portfolio print layout')
    args = parser.parse_args()
    DEST.mkdir(parents=True, exist_ok=True)
    high = DEST / 'portfolio-high-quality.pdf'
    low = DEST / 'portfolio-submission.pdf'
    high.write_bytes(args.source.read_bytes())
    for quality in [92, 88, 84, 80, 76, 72]:
        changed = compress(high, low, quality)
        print(json.dumps({'jpegQuality': quality, 'bytes': low.stat().st_size, 'images': len(changed)}))
        if low.stat().st_size < 9_800_000:
            break
    pages = verify(high, low)
    sources = ['index.html', 'scripts/portfolio-pdf-renderer.js', 'styles/portfolio-print.css', 'styles/baro-print.css']
    # Track the actual entry-page styles and snapshot providers, not standalone demos.
    html = (ROOT / 'index.html').read_text(encoding='utf-8')
    dependencies = re.findall(r'(?:src|href)="((?:styles|scripts)/[^"?]+\.(?:css|js))(?:\?[^\"]*)?"', html)
    sources += sorted(set(dependencies) - set(sources) - {'scripts/portfolio-print.js'})
    source_hashes = {name: digest((ROOT / name).read_bytes().replace(b'\r\n', b'\n')) for name in sources}
    manifest = {
        'version': 1,
        'generatedAt': datetime.now(timezone.utc).isoformat(),
        'pages': len(pages),
        'indexSha256': source_hashes['index.html'],
        'files': {},
        'verification': {'identicalTextAndDrawingCommands': True, 'identicalLinksAndPageSizes': True, 'pages': pages, 'jpegQuality': quality, 'compressedImages': changed},
        'sources': source_hashes,
    }
    for key, path, label in [('high', high, '고화질'), ('submission', low, '제출용')]:
        data = path.read_bytes()
        manifest['files'][key] = {'url': path.name, 'filename': f'손현준_포트폴리오_{label}.pdf', 'bytes': len(data), 'sha256': digest(data)}
    (DEST / 'manifest.json').write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    print(json.dumps({'files': manifest['files'], 'pages': pages}, ensure_ascii=False, indent=2))

if __name__ == '__main__':
    main()
