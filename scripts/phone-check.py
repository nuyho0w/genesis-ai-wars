"""폭마다 첫 화면부터 전화 수첩까지 한 판을 끝까지 누르며 배치를 재고 docs/phone-check.md에 적는다.
사용: pip install playwright; python scripts/phone-check.py http://localhost:3000"""
import datetime, pathlib, sys
from playwright.sync_api import sync_playwright

URL = sys.argv[1].rstrip('/')
SIZES = [(320, 640), (360, 740), (390, 844), (412, 915), (768, 1024), (844, 390), (1024, 768), (1440, 900), (1920, 1080)]
LOOK = """() => {
  const seen = (e) => { const r = e.getBoundingClientRect(); return r.width > 0 && getComputedStyle(e).visibility !== 'hidden'; };
  const all = (q) => [...document.querySelectorAll(q)].filter(seen), px = (q) => { const e = all(q)[0]; return e ? parseFloat(getComputedStyle(e).fontSize) : 0; };
  return {
    over: Math.max(document.documentElement.scrollWidth, document.querySelector('.scene').scrollWidth) - innerWidth,
    cut: all('.game button, .desk h2, .desk p, .call h3, .call button').filter((e) => e.scrollWidth > e.clientWidth + 2).map((e) => e.innerText.slice(0, 12)),
    low: Math.min(...all('.game button:not(.tag)').map((e) => Math.round(e.getBoundingClientRect().height))),
    title: px('.desk h2'), body: px('.desk .file p'),
    words: Math.round(Math.max(0, ...all('.words button').map((e) => e.getBoundingClientRect().bottom))), bar: Math.round(all('.ticker')[0].getBoundingClientRect().top),
    menu: getComputedStyle(all('.menu')[0] || document.body).position === 'fixed' ? (getComputedStyle(all('.menu')[0]).flexDirection === 'column' ? '왼쪽 세로 메뉴' : '아래 탭') : all('.menu').length ? '위 글자 메뉴' : '숨김',
    cols: getComputedStyle(document.querySelector('.desk') || document.body).gridTemplateColumns.split(' ').length,
    art: getComputedStyle(document.querySelector('.world') || document.body).getPropertyValue('--plate').includes('tall') ? '세로 거리' : '가로 거리',
  };
}"""


def play(page, note):
    note('첫 화면')
    page.locator('.words button').first.click()
    for turn in range(12):
        page.wait_for_selector('.lot.now')
        want = '.pick > .go' if 'place' in page.locator('.lot.now').get_attribute('class') else '.pick > .no'
        for n in range(4):
            if page.locator(want).count():
                break
            page.locator('.words button').nth(n).click()
        if turn == 0:
            note('추리하기')
        page.locator(want).click()
        page.wait_for_selector('.ways .go', timeout=12000)
        page.wait_for_timeout(700)
        page.locator('.ways .go').click()
        page.wait_for_timeout(300)
        if page.locator('.towers.done').count():
            break
    page.wait_for_timeout(1800)
    note('결과')
    page.locator('.ways .go').click()
    page.wait_for_selector('.call')
    page.wait_for_timeout(900)
    note('전화하기')


PAGES = ['/q/health-dental-best-implant-3', '/q/dental-network-brands-affordable', '/c/services-health-dental', '/rules']
rows, bad, pages = [], [], {}
with sync_playwright() as p:
    browser = p.chromium.launch()
    for w, h in SIZES:
        page = browser.new_page(viewport={'width': w, 'height': h})
        page.on('pageerror', lambda e: bad.append(f'{w}: {e}'))
        page.goto(URL)
        page.wait_for_timeout(2500)
        got = {}
        play(page, lambda name: got.update({name: page.evaluate(LOOK)}))
        a = got['첫 화면']
        over, low = max(g['over'] for g in got.values()), min(g['low'] for g in got.values())
        cut = [f'{k} {c}' for k, g in got.items() for c in g['cut']]
        rows.append(f"| {w}×{h} | {a['art']} | {a['cols']}칸 | {a['menu']} | {a['title']:g}px | {a['body']:g}px | {a['words']}px / {a['bar']}px | {low}px | {max(0, over)}px | {len(cut)}개 |")
        if over > 0 or low < 44 or cut or a['words'] > a['bar']:
            bad.append(f"{w}: 넘침 {over}, 가장 낮은 단추 {low}, 잘림 {cut}, 낱말 {a['words']}/{a['bar']}")
        print(rows[-1])
        for path in PAGES:
            page.goto(URL + path)
            page.wait_for_timeout(700)
            out = page.evaluate("() => [document.documentElement.scrollWidth - innerWidth, [...document.querySelectorAll('main *')].filter((e) => e.getBoundingClientRect().right > innerWidth + 1).length]")
            pages[path] = [max(a, b) for a, b in zip(pages.get(path, [0, 0]), out)]
            if max(out) > 0:
                bad.append(f'{w} {path}: 넘침 {out}')
        page.close()
    browser.close()

out = pathlib.Path(__file__).resolve().parent.parent / 'docs' / 'phone-check.md'
out.write_text(f"""# 화면 크기별 확인

{datetime.date.today()}에 크로미움으로 폭마다 첫 화면 → 추리하기 열 번 → 결과 → 전화하기를 끝까지 누르며 잰 값입니다. `python scripts/phone-check.py <주소>`로 다시 잽니다.

| 화면 | 거리 그림 | 아래 창 | 메뉴 | 제목 | 설명 글 | 낱말 단추 아래 끝 / 보이는 높이 | 가장 낮은 단추 | 가로 넘침 | 잘린 글 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
{chr(10).join(rows)}

「낱말 단추 아래 끝」이 「보이는 높이」보다 작으면, 스크롤하지 않고 첫 화면에서 바로 답을 고를 수 있습니다.

기록 페이지({', '.join(f'`{p}`' for p in PAGES)})도 같은 아홉 크기에서 열었고, 화면 밖으로 나간 요소는 {sum(v[1] for v in pages.values())}개입니다.

배치를 바꾸는 규칙은 `app/phone.css`에 폭별로 나누어 적었습니다. 실제 아이폰과 안드로이드 기기로는 확인하지 않았습니다.
""", encoding='utf-8')
print('문제', bad)
