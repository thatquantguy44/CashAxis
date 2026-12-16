"""Typeset the review editions from Markdown with Pandoc and offline Chromium."""
import html
import sys
import os
from pathlib import Path
import re
import shutil
import subprocess
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1] / 'docs/model'
STYLE = """
@page { size:A4; margin:0 }
* {box-sizing:border-box}
body {margin:0;color:#182f43;font:11pt/1.45 'Liberation Sans',sans-serif}
article {height:296.8mm;padding:22mm 19mm 20mm;position:relative;break-after:page}
article:last-child {break-after:auto}
header,footer {position:absolute;left:19mm;right:19mm;display:flex;justify-content:space-between;
  color:#35636b;font: bold 8.4pt 'Liberation Sans',sans-serif;letter-spacing:1.1px}
header {top:11mm;border-bottom:1px solid #b4c9c9;padding-bottom:2.6mm}
footer {bottom:9mm;border-top:1px solid #b4c9c9;padding-top:2.5mm}
h1,h2,h3 {line-height:1.12;text-align:left}
h1 {font-size:32pt;margin:11mm 0 8mm;max-width:95%}
h2 {font-size:23pt;margin:3mm 0 6mm;color:#103344}
h3 {font-size:13pt;color:#126961;margin:6mm 0 2mm}
p {margin:0 0 3.2mm}
ol,ul {padding-left:6mm;margin:3mm 0}
li {margin:0 0 2.5mm}
a {color:#0b6768;text-decoration:none}
table {width:100%;border-collapse:collapse;font-size:.91em;margin:4mm 0 5mm}
td,th {padding:2.3mm 2mm;border-bottom:1px solid #b6cdcf;text-align:left;vertical-align:top}
th {background:#164552;color:white}
tr:nth-child(even){background:#edf5f4}
code {font: .87em 'Liberation Mono',monospace;overflow-wrap:anywhere}
pre {white-space:pre-wrap;padding:4mm;background:#edf5f4;font-size:9.5pt}
figure {margin:3mm auto;text-align:center}
img {max-width:100%;height:auto;max-height:106mm;object-fit:contain}
figcaption {font-size:9pt;color:#456474}
math[display=block]{margin:4mm 0}
.cover {border-top:5mm solid #d28a36;background:#102f40;color:white;padding-top:24mm}
.cover a,.cover header,.cover footer {color:#94dfd2}
.cover p {margin-bottom:4mm}
.cover h3 {color:#fac680}
.cover header {top:8mm}
.cover .toc {display:flex;justify-content:space-between;gap:4mm;padding:2.1mm 0;border-bottom:1px solid #345260}
.cover .toc b {color:#fac680}
"""
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH") or shutil.which("chromium"))
    page = browser.new_page(offline=True)
    for i, src in enumerate(sorted(ROOT.glob('*.md'))):
        if src.stem == 'README' or (sys.argv[1:] and src.stem not in sys.argv[1:]):
            continue
        raw = src.read_text()
        for target in ["claims.csv","README.md"]:
            raw = raw.replace("]("+target+")","](https://github.com/thatquantguy44/CashAxis/blob/spec0009-0010-0012/docs/model/"+target+")")
        title = html.escape(raw.splitlines()[0][2:].removeprefix('CashAxis '))
        heads = re.findall(r'^## (.*)$', raw, re.M)
        toc = ''.join(f'<div class="toc"><span>{html.escape(h)}</span><b>{j:02}</b></div>' for j,h in enumerate(heads,2))
        chunks = re.split(r'(?m)(?=^## )',raw)
        doc = f'<meta charset="utf-8"><title>{title}</title><base href="{ROOT.as_uri()}/"><style>{STYLE}</style>'
        for j,chunk in enumerate(chunks,1):
            content = subprocess.check_output(['pandoc','-f','markdown+pipe_tables','-t','html5','--mathml','--no-highlight'],input=chunk,text=True)
            if j==1:
                content += '<h3>In this edition</h3>'+toc
            doc += f"""<article class="{'cover' if j==1 else 'page'}">
            <header><span>CASHAXIS &nbsp; / &nbsp; MMF</span><span>{title.upper()}</span></header>
            <main>{content}</main>
            <footer><span>REVIEW EDITION &nbsp; 02 &nbsp; / &nbsp; SYNTHETIC DATA</span><span>{j:02} &nbsp; / &nbsp; {len(chunks):02}</span></footer></article>"""
        tmp = ROOT / '.publication-print.html'
        try:
            tmp.write_text(doc)
            page.goto(tmp.as_uri())
            page.emulate_media(media='print')
            sizes = page.evaluate("""async () => {
              await document.fonts.ready;
              for(const img of document.images) if(!img.naturalWidth) throw Error('missing image')
              return [...document.querySelectorAll('main')].map(m=>{
                let size=11;
                while(m.getBoundingClientRect().bottom>m.nextElementSibling.getBoundingClientRect().top-16 && size>8.5){
                  size-=.25; m.style.fontSize=size+'pt';
                }
                if(m.getBoundingClientRect().bottom>m.nextElementSibling.getBoundingClientRect().top-8 || m.scrollWidth>m.clientWidth+2) throw Error(m.innerText.slice(0,60))
                return size
              })
            }""")
            print(src.name, sizes)
            page.pdf(path=str(src.with_suffix('.pdf')),print_background=True,prefer_css_page_size=True,outline=True,tagged=True)
        finally:
            tmp.unlink(missing_ok=True)
    browser.close()
