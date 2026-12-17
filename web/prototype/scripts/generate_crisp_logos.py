import os
from PIL import Image

src = r'C:\Users\Naveen S\.gemini\antigravity\brain\047bac51-91c1-4c0d-a576-133a47a2fbb9\.user_uploaded\media_1795582811127_ed332919.png'
dest_dir = r'c:\Users\Naveen S\OneDrive\Desktop\Aroganam\Att\assets'

im = Image.open(src).convert('RGBA')

# 1. Build White Emblem for dark headers
# (Frame -> silver/white, Cyan -> vivid cyan, Dark blue line -> pure white)
emblem_part = im.crop((300, 0, 724, 430))
emblem_bbox = emblem_part.getbbox()
emblem_clean = emblem_part.crop(emblem_bbox)

emblem_white = emblem_clean.copy()
epix = emblem_white.load()
for y in range(emblem_white.size[1]):
    for x in range(emblem_white.size[0]):
        r, g, b, a = epix[x, y]
        if a > 15:
            # If it's the cyan loop (b > 150 and g > 120 and r < 50)
            if b > 160 and g > 130 and r < 60:
                epix[x, y] = (0, 210, 255, a) # glowing cyan
            # If it's the dark blue line of the letter
            elif b > 70 and r < 40 and g < 60:
                epix[x, y] = (255, 255, 255, a) # pure white
            # If it's the square frame or grey
            else:
                epix[x, y] = (240, 246, 255, a) # crisp white/silver

# 2. Build White Text for dark headers
# ("KVR BEST" -> pure white, "THE IFMS COMPANY" -> pure white)
text_part = im.crop((0, 480, 1024, 827))
text_bbox = text_part.getbbox()
text_clean = text_part.crop(text_bbox)

text_white = text_clean.copy()
tpix = text_white.load()
for y in range(text_white.size[1]):
    for x in range(text_white.size[0]):
        r, g, b, a = tpix[x, y]
        if a > 15:
            # All text characters become crisp pure white with full opacity
            tpix[x, y] = (255, 255, 255, 255 if a > 100 else int(a * 2.2))

# 3. Assemble Horizontal Lockup for dark headers
emblem_w, emblem_h = emblem_white.size
new_emblem_h = 76
new_emblem_w = int(emblem_w * (new_emblem_h / emblem_h))
emblem_resized_white = emblem_white.resize((new_emblem_w, new_emblem_h), Image.LANCZOS)

text_target_h = 72
text_target_w = int(text_white.size[0] * (text_target_h / text_white.size[1]))
text_resized_white = text_white.resize((text_target_w, text_target_h), Image.LANCZOS)

horiz_w = new_emblem_w + 24 + text_target_w + 16
horiz_h = 90
horiz_white = Image.new('RGBA', (horiz_w, horiz_h), (0, 0, 0, 0))
horiz_white.paste(emblem_resized_white, (8, (horiz_h - new_emblem_h) // 2))
horiz_white.paste(text_resized_white, (new_emblem_w + 24, (horiz_h - text_target_h) // 2))
horiz_white.save(os.path.join(dest_dir, 'kvr-horizontal-white.png'), 'PNG')

# 4. Also update kvr-logo-white.png
logo_white = Image.new('RGBA', im.size, (0, 0, 0, 0))
logo_white.paste(emblem_white, (300, (430 - emblem_white.size[1]) // 2))
logo_white.paste(text_white, (0, 480))
logo_white.save(os.path.join(dest_dir, 'kvr-logo-white.png'), 'PNG')

print('Successfully generated 100% high-contrast white logo lockup!')
