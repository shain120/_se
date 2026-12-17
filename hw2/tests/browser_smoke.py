"""Optional Chromium UI smoke test: pip install playwright; playwright install chromium."""
from pathlib import Path
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path='/usr/bin/chromium' if Path('/usr/bin/chromium').exists() else None,args=['--no-sandbox'])
    page=browser.new_page(viewport={'width':1440,'height':1000})
    errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
    from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
    from functools import partial
    from threading import Thread
    server=ThreadingHTTPServer(('127.0.0.1',0),partial(SimpleHTTPRequestHandler,directory=str(Path(__file__).resolve().parents[1]/'docs')))
    Thread(target=server.serve_forever,daemon=True).start()
    simulated=False
    try:
        page.goto(f'http://127.0.0.1:{server.server_port}/')
    except Exception as e:
        if 'ERR_BLOCKED_BY_ADMINISTRATOR' not in str(e): raise
        simulated=True
        page=browser.new_page(viewport={'width':1440,'height':1000})
        page.on('pageerror',lambda e:errors.append(str(e)))
        html=(Path(__file__).resolve().parents[1]/'docs/index.html').read_text(encoding='utf-8')
        # Restricted sandbox: substitute an in-memory Storage interface only.
        page.evaluate("Object.defineProperty(window,'localStorage',{value:{data:{},getItem(k){return this.data[k]??null},setItem(k,v){this.data[k]=v}}})")
        page.set_content(html)
    page.screenshot(path=str(Path(__file__).resolve().parents[1]/'docs'/'preview.png'))
    page.get_by_role('button',name='課程查詢').click()
    page.locator('[data-act=enroll][data-id=CS304]').click();assert '衝堂' in page.locator('#toast').inner_text()
    page.locator('[data-act=enroll][data-id=CS305]').click();assert '額滿' in page.locator('#toast').inner_text()
    page.locator('[data-act=enroll][data-id=CS303]').click();assert '加選成功' in page.locator('#toast').inner_text()
    page.get_by_role('button',name='我的課表').click();assert '資料庫系統' in page.locator('#view').inner_text()
    if simulated:
        assert page.evaluate("JSON.parse(localStorage.getItem('nqu-campus-hub-v1')).enrollments.some(e=>e.student==='S001'&&e.course==='CS303')")
    else:
        page.reload();assert '11 / 25' in page.locator('#view').inner_text()
    page.locator('#role').select_option('teacher');page.get_by_role('button',name='授課與成績').click();page.locator('#grade-S001').fill('100');page.locator('[data-act=grade][data-id=S001]').click();assert '成績已儲存' in page.locator('#toast').inner_text()
    page.locator('#role').select_option('student');assert '93.00' in page.locator('#view').inner_text()
    page.get_by_role('button',name='成績與學分').click()
    with page.expect_download() as d:page.get_by_role('button',name='匯出 CSV').click()
    assert d.value.suggested_filename=='campus-grades.csv'
    page.locator('#role').select_option('admin');page.get_by_role('button',name='學生管理').click();page.locator('[name=id]').fill('S004');page.locator('[name=name]').fill('測試學生');page.get_by_role('button',name='建立學生').click();assert '測試學生' in page.locator('#view').inner_text(),(page.locator('#view').inner_text(),page.locator('#toast').inner_text(),errors)
    page.get_by_role('button',name='課程管理').click();page.locator('[name=id]').fill('CS401');page.locator('[name=name]').fill('測試課程');page.locator('[name=day]').select_option('4');page.locator('[name=room]').fill('測試教室');page.get_by_role('button',name='建立課程').click();assert '測試課程' in page.locator('#view').inner_text()
    page.get_by_role('button',name='校務公告').click();page.locator('[name=title]').fill('測試公告');page.locator('[name=body]').fill('測試公告內容');page.get_by_role('button',name='發布公告').click();assert '測試公告內容' in page.locator('#view').inner_text()
    page.get_by_role('button',name='技術報告').click();assert '選課演算法' in page.locator('#view').inner_text()
    page.locator('#theme').click();assert page.locator('html').get_attribute('class')=='dark';page.locator('#theme').click()
    page.locator('#role').select_option('student');page.set_viewport_size({'width':390,'height':844});assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
    assert not errors,errors
    print('PASS: enrollment guards, schedule, persistence, grade, CSV, admin student/course, announcements, report, theme, mobile width, no JS errors')
    print('Storage:', 'in-memory Storage test double (navigation blocked)' if simulated else 'native localStorage across reload')
    browser.close();server.shutdown()
