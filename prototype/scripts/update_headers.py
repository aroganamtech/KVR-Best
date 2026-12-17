app_path = r'c:\Users\Naveen S\OneDrive\Desktop\Aroganam\Att\js\app.js'
with open(app_path, 'r', encoding='utf-8') as f:
    text = f.read()

text = text.replace('<div class="mobile-brand-name"><span class="brand-geo">Geo</span> <span class="brand-att">Attendance</span></div>', '<div class="mobile-brand-name"><span class="brand-geo" style="color:var(--color-brand-navy);">KVR</span> <span class="brand-att" style="color:var(--color-primary-cyan);">BEST</span></div>')
text = text.replace('<div class="mobile-brand-name"><span class="brand-geo">Geo</span> <span class="brand-att">Supervisor</span></div>', '<div class="mobile-brand-name"><span class="brand-geo" style="color:var(--color-brand-navy);">KVR</span> <span class="brand-att" style="color:var(--color-primary-cyan);">Supervisor</span></div>')
text = text.replace('<div class="mobile-brand-name"><span class="brand-geo">Geo</span> <span class="brand-att">Marketing</span></div>', '<div class="mobile-brand-name"><span class="brand-geo" style="color:var(--color-brand-navy);">KVR</span> <span class="brand-att" style="color:var(--color-primary-cyan);">Field App</span></div>')

with open(app_path, 'w', encoding='utf-8') as f:
    f.write(text)

print('Updated mobile brand headers successfully!')
