import requests
import time
import subprocess
import sys
import os

# Set encoding to UTF-8 for the entire script environment
if sys.platform == 'win32':
    import codecs
    sys.stdout = codecs.getwriter('utf-8')(sys.stdout.detach())

def log(msg):
    # Plain text logging to avoid Windows console Unicode errors
    print(f"[{time.strftime('%H:%M:%S')}] {msg}")

def test_cortex():
    log("PROBE: Starting Monarch Neural Engine Verification...")
    
    # Ensure no previous instance is blocking the port
    log("PROBE: Cleaning up potential stale processes...")
    if sys.platform == 'win32':
        os.system("taskkill /F /IM python.exe /T 2>nul")

    # Start server
    log("PROBE: Launching Cortex Server (server.py)...")
    proc = subprocess.Popen([sys.executable, "neural_engine/server.py"], 
                            cwd="d:/Projects/Monarch-AI",
                            stdout=subprocess.PIPE,
                            stderr=subprocess.PIPE,
                            text=True)
    
    try:
        log("PROBE: Waiting 10s for model initialization...")
        time.sleep(10)
        
        # 1. Health
        log("TEST 1: Health Check")
        try:
            resp = requests.get("http://127.0.0.1:11435/health", timeout=5)
            log(f"RESULT: Status {resp.status_code}, Body: {resp.text[:100]}")
        except Exception as e:
            log(f"ERROR: Health failed: {e}")

        # 2. Math
        log("TEST 2: Symbolic Math (SymPy)")
        try:
            payload = {"problem": "integrate(x**2, x)"}
            resp = requests.post("http://127.0.0.1:11435/logic/math", json=payload, timeout=10)
            log(f"RESULT: {resp.json().get('solution')}")
        except Exception as e:
            log(f"ERROR: Math failed: {e}")

        # 3. Process Inspection (DPI)
        log("TEST 3: Deep Process Inspection (psutil)")
        try:
            resp = requests.post("http://127.0.0.1:11435/control/inspect_process", json={}, timeout=5)
            log(f"RESULT: Found {len(resp.json().get('system_snapshot', []))} processes.")
        except Exception as e:
            log(f"ERROR: Inspection failed: {e}")

    finally:
        log("PROBE: Shutting down test instance...")
        proc.terminate()
        try:
            proc.wait(timeout=5)
        except:
            proc.kill()
        log("PROBE: Verification Complete.")

if __name__ == "__main__":
    test_cortex()
