"""Generate independent engraved plates. Requires fonttools[woff]."""
from pathlib import Path
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.varLib.instancer import instantiateVariableFont
root = Path(__file__).resolve().parents[1] / 'assets'
font = TTFont(root / 'fonts/cormorant-garamond-latin-wght-normal.woff2')
glyphs = instantiateVariableFont(font, {'wght': 550}).getGlyphSet()
defs = '''<defs>
<linearGradient id="metal" x2="85%" y2="100%">
<stop stop-color="#71421c"/><stop offset=".08" stop-color="#f8d993"/><stop offset=".16" stop-color="#91602b"/><stop offset=".29" stop-color="#ffedbd"/><stop offset=".4" stop-color="#b5803e"/><stop offset=".54" stop-color="#784318"/><stop offset=".64" stop-color="#f2cb85"/><stop offset=".77" stop-color="#fff5d5"/><stop offset=".86" stop-color="#b07c38"/><stop offset="1" stop-color="#643c16"/></linearGradient>
<linearGradient id="edge" x1="20%" x2="70%" y2="95%"><stop stop-color="#fffdea"/><stop offset=".38" stop-color="#dbab60"/><stop offset=".61" stop-color="#ffebbb"/><stop offset="1" stop-color="#734824"/></linearGradient>
<radialGradient id="ivory"><stop stop-color="#fffffc"/><stop offset=".85" stop-color="#fffcf2"/><stop offset=".96" stop-color="#f5eddb"/><stop offset="1" stop-color="#bba482"/></radialGradient>
<radialGradient id="enamel" cx=".28" cy=".22" r=".83"><stop stop-color="#375470"/><stop offset=".32" stop-color="#1b3959"/><stop offset=".84" stop-color="#091f39"/><stop offset="1" stop-color="#031629"/></radialGradient>
</defs>'''
def paint(c):
    return c if c.startswith('#') or c=='none' else f'url(#{c})'
def circle(r,c,stroke='none',w=1,y=0):
    return f'<circle cy="{y}" r="{r}" fill="{paint(c)}" stroke="{paint(stroke)}" stroke-width="{w}"/>'
def numeral(n,x,y,h,c):
    name=font.getBestCmap()[ord(str(n))]
    pen=SVGPathPen(glyphs)
    glyphs[name].draw(pen)
    bounds=font['glyf'][name]
    s=h/(bounds.yMax-bounds.yMin)
    return f'<path fill="{paint(c)}" transform="translate({x:.2f} {y:.2f}) scale({s:.5f} {-s:.5f}) translate({-(bounds.xMin+bounds.xMax)/2} {-(bounds.yMin+bounds.yMax)/2})" d="{pen.getCommands()}"/>'
def save(name,art):
    (root/'dial'/f'{name}.svg').write_text('<svg xmlns="http://www.w3.org/2000/svg" viewBox="-510 -510 1020 1020">'+defs+art+'</svg>')
def ticks(count,r,major,minor,step,color):
    return ''.join(f'<path transform="rotate({360*i/count:g})" stroke="{color}" stroke-width="{2 if i%step==0 else 1}" d="M0 -{r}v{major if i%step==0 else minor}"/>' for i in range(count))
art=circle(490,'metal','#6e4924',2,14)+circle(490,'edge','#ffecbb',2,7)+circle(490,'metal','#875426',2)+circle(483,'none','edge',4)+circle(475,'ivory','#70471e',3)+circle(465,'none','#a27e4d')
art+=ticks(180,457,22,10,5,'#8e6d3e')+circle(428,'none','#b59866')+circle(372,'none','#ad8b54')
for i in range(6):
    art+=f'<g transform="rotate({i*60})"><g transform="rotate({-i*60} 0 -400)">'+numeral(i+1,0,-400,45,'#0e2946')+'</g><path transform="rotate(30)" d="M0 -413l7 14 -7 14 -7 -14z" fill="#162d44"/><path transform="rotate(30)" d="M0 -428v14m0 29v13" stroke="#99652f" stroke-width="2"/></g>'
save('scale',art)
art=circle(357,'metal','#33220e',2,9)+circle(357,'edge')+circle(352,'enamel','metal',5)+circle(341,'none','#d2aa68')
art+=ticks(144,338,16,6,6,'#c9a771')+circle(315,'none','#c39b5c')
for i in range(36):
    art+=f'<ellipse cy="-100" rx="104" ry="212" transform="rotate({10*i})" fill="none" stroke="#e1c48c" stroke-opacity=".64" stroke-width="1.15"/>'
for i in range(12):
    art+=f'<g transform="rotate({30*i})"><path d="M0 -309l4 9 -4 9 -4 -9z" fill="#ffe8ac"/><circle cy="-275" r="2" fill="#ffe8ac"/></g>'
save('rose',art)
art=circle(194,'metal','#3f270d',3,13)+circle(194,'edge','metal',3,7)+circle(193,'metal','edge',2)+circle(181,'enamel','#f8d89a',3)+circle(170,'none','#9f8252',1)
for i in range(7,0,-2):
    art+=numeral(9,i/2,i,209,'#57330c')
art+=numeral(9,0,0,209,'edge')
save('nine',art)
