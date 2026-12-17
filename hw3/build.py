from pathlib import Path
root=Path(__file__).resolve().parent
src=root/'src'
html=(src/'template.html').read_text(encoding='utf-8')
for key,name in [('CSS','style.css'),('MODEL','model.js'),('APP','app.js')]:
    html=html.replace(f'/*{key}*/',(src/name).read_text(encoding='utf-8'))
(root/'docs').mkdir(exist_ok=True)
(root/'docs'/'index.html').write_text(html,encoding='utf-8')
