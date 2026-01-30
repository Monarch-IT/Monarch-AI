
import os
import sys
from PIL import Image, ImageFilter, ImageChops
# import numpy as np

def extract_cursor_sprites(image_path, output_dir):
    script_dir = os.path.dirname(os.path.abspath(__file__))
    # Adjust path to point to the artifacts execution root where image was saved
    # image_path is absolute path from generate_image tool
    input_path = image_path 
    if not os.path.isabs(input_path):
        input_path = os.path.join(script_dir, "..", "..", "..", image_path)

    output_abs_dir = os.path.join(script_dir, "..") # Rewriting to resources/
    
    if not os.path.exists(output_abs_dir):
        os.makedirs(output_abs_dir)

    print(f"Loading reference: {input_path}")
    try:
        img = Image.open(input_path).convert("RGBA")
    except Exception as e:
        print(f"Error loading image: {e}")
        return

    # Auto-alpha based on brightness
    gray = img.convert("L")
    # Threshold for content
    # ... previous logic ...
    
    # SIMPLIFIED LOGIC FOR SINGLE AI ASSET
    # The input is a centered, perfect black hole.
    # We want to generate 'normal.cur' from the center crop.
    
    # 1. Binarize for Alpha Mask optimization (Dark removal)
    datas = img.getdata()
    new_data = []
    for item in datas:
        # Texture: Purple glow. Background: Black.
        # Logic: Alpha = Brightness boost
        brightness = max(item[0], item[1], item[2])
        # If very dark, transparent
        if brightness < 10:
            alpha = 0
        else:
            alpha = min(255, brightness * 3) # Boost glow
        
        new_data.append((item[0], item[1], item[2], alpha))
    img.putdata(new_data)

    # Resize whole image to 32x32 (or crop center square first if not square)
    w, h = img.size
    min_dim = min(w, h)
    
    # Center Crop
    left = (w - min_dim) // 2
    top = (h - min_dim) // 2
    right = (w + min_dim) // 2
    bottom = (h + min_dim) // 2
    
    square_img = img.crop((left, top, right, bottom))
    
    # 2. Resize to 32x32
    target_size = (32, 32)
    final_cursor = square_img.resize(target_size, Image.Resampling.LANCZOS)
    
    # 3. Save as normal.cur
    save_cursor(final_cursor, "normal.cur", output_abs_dir, hotspot=(16, 16))
    
    # --- VARIATIONS ---
    
    # HAND CURSOR (Link Select)
    # Concept: Smaller, denser singularity, pulled towards the top-left (interaction point)
    # Resize to 24x24
    hand_img = square_img.resize((24, 24), Image.Resampling.LANCZOS)
    hand_canvas = Image.new("RGBA", (32, 32), (0, 0, 0, 0))
    # Paste at top-left-ish? Or Center?
    # Standard hand points with index finger at (x=?, y=0).
    # Let's put it at (4, 0)
    hand_canvas.paste(hand_img, (4, 4))
    
    # Boost brightness/blue tint for interaction
    # (Optional: enhance_color)
    
    save_cursor(hand_canvas, "hand.cur", output_abs_dir, hotspot=(16, 8)) 
    
    # BEAM CURSOR (Text Select)
    # Concept: Thin vertical event horizon (Spaghettification)
    # Resize to 10x32
    beam_img = square_img.resize((10, 32), Image.Resampling.LANCZOS)
    beam_canvas = Image.new("RGBA", (32, 32), (0, 0, 0, 0))
    beam_canvas.paste(beam_img, (11, 0)) # Center X=16 (width 10 -> start 11)
    
    save_cursor(beam_canvas, "beam.cur", output_abs_dir, hotspot=(16, 16))
    
    # BUSY CURSOR (Wait)
    # Concept: Large, expanding event horizon
    # Just the normal one but maybe rotated 45 deg? 
    # Or just use normal for now.
    busy_img = square_img.resize((32, 32), Image.Resampling.LANCZOS)
    busy_img = busy_img.rotate(180) # Inverted gravity
    
    save_cursor(busy_img, "busy.cur", output_abs_dir, hotspot=(16, 16))

def save_cursor(img, name, output_dir, hotspot=(16, 16)):
    temp_path = os.path.join(output_dir, f"temp_{name}.ico")
    final_path = os.path.join(output_dir, name)
    
    img.save(temp_path, format="ICO", sizes=[(32, 32)])
    
    with open(temp_path, "rb") as f:
        data = bytearray(f.read())
    
    # Patch CUR header
    data[2] = 2
    data[10] = hotspot[0] & 0xFF
    data[11] = (hotspot[0] >> 8) & 0xFF
    data[12] = hotspot[1] & 0xFF
    data[13] = (hotspot[1] >> 8) & 0xFF
    
    with open(final_path, "wb") as f_out:
        f_out.write(data)
    
    os.remove(temp_path)
    print(f"Generated {name}")

if __name__ == "__main__":
    # Absolute path to the generated image
    target_file = r"C:/Users/Mukhammadamin/.gemini/antigravity/brain/b58aa2f9-393b-4c2a-82be-b49953fa709b/black_hole_cursor_raw_1769266589502.png"
    extract_cursor_sprites(target_file, "src-tauri/resources")
