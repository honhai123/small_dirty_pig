"""把标题字体裁剪成只含游戏里用到的字，生成 fonts/title.ttf。
改了游戏文案后在仓库根目录运行：pip install fonttools && python3 tools/make-font.py"""
import pathlib
from fontTools import subset
from fontTools.ttLib import TTFont

root = pathlib.Path(__file__).resolve().parent.parent
src = root / 'tools' / 'ZCOOLKuaiLe-Regular.ttf'
chars = {chr(c) for c in range(32, 127)}
for f in (root / 'js').glob('*.js'):
    if f.name != 'pig-voice.js':
        chars |= {c for c in f.read_text(encoding='utf8') if ord(c) > 127}
missing = sorted(c for c in chars if ord(c) not in TTFont(src).getBestCmap())
opt = subset.Options()
opt.name_IDs = ['*']
font = subset.load_font(str(src), opt)
s = subset.Subsetter(opt)
s.populate(text=''.join(chars))
s.subset(font)
out = root / 'fonts' / 'title.ttf'
subset.save_font(font, str(out), opt)
print(f'{len(chars)} 个字，{out.stat().st_size // 1024} KB；字体里没有的字：{"".join(missing) or "无"}')
