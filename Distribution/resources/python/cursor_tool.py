from PIL import Image
import struct
import sys
import io

def create_cursor(png_path, cur_path, hotspot_x, hotspot_y):
    try:
        img = Image.open(png_path)
        img = img.resize((32, 32), Image.Resampling.LANCZOS)
        
        # Windows Cursor BMP format requires BGRA, bottom-up
        # But for basics, we can try saving as BMP
        
        # Method 2: Create ICO and modify header to CUR
        # ICO type=1, CUR type=2
        # Hotspot in ICO is 0,0 usually. We need to patch it.
        
        byte_io = io.BytesIO()
        img.save(byte_io, format='ICO', sizes=[(32, 32)])
        ico_data = byte_io.getvalue()
        
        # Modify Type to 2 (CUR) at offset 2
        # Unpack header
        reserved, type_, count = struct.unpack('<HHH', ico_data[:6])
        if type_ != 1:
            print("Warning: Not an ICO?")
            
        new_header = struct.pack('<HHH', reserved, 2, count)
        
        # Patch header
        cur_data = bytearray(ico_data)
        cur_data[:6] = new_header
        
        # Patch Hotspot in Directory Entry
        # ICO Dir: W, H, Color, Res, Planes, BPP, Size, Offset
        # CUR Dir: W, H, Color, Res, HX, HY, Size, Offset
        # Offset 10 is Planes(2)+BPP(2). We want to overwrite with HX(2)+HY(2)
        # Entry starts at 6.
        # Bytes 6+4 = 10.
        
        struct.pack_into('<HH', cur_data, 10, hotspot_x, hotspot_y)
        
        with open(cur_path, 'wb') as f:
            f.write(cur_data)
            
        print(f"SUCCESS: Created {cur_path}")
        return True
    except Exception as e:
        print(f"ERROR: {e}")
        return False

if __name__ == "__main__":
    if len(sys.argv) < 3:
        print("Usage: python cursor_tool.py <input_png> <output_cur> [hotspot_x] [hotspot_y]")
    else:
        hx = int(sys.argv[3]) if len(sys.argv) > 3 else 16
        hy = int(sys.argv[4]) if len(sys.argv) > 4 else 16
        create_cursor(sys.argv[1], sys.argv[2], hx, hy)
