"""Build single-file offline demo from the GitHub Pages source."""
from pathlib import Path
root=Path(__file__).resolve().parent
web=root/'docs'
html=(web/'index.html').read_text(encoding='utf-8')
html=html.replace('<link rel="stylesheet" href="style.css">','<style>'+ (web/'style.css').read_text(encoding='utf-8')+'</style>')
script=''
for name in ['runtime.js','model.js','app.js']:
    html=html.replace(f'<script defer src="{name}"></script>','')
    script+='<script>'+ (web/name).read_text(encoding='utf-8').replace('</script','<\\/script')+'</script>'
html=html.replace('</body>',script+'</body>')
(root/'DeployLog-Demo.html').write_text(html,encoding='utf-8')
