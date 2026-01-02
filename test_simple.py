import requests
import time
import subprocess
import sys

def test():
    print("STARTING NEURAL ENGINE PROBE")
    # Launch server
    proc = subprocess.Popen([sys.executable, "neural_engine/server.py"], cwd="d:/Projects/Monarch-AI")
    time.sleep(15) # Wait for models to load
    
    try:
        # Check Health
        r = requests.get("http://127.0.0.1:11435/health")
        print(f"HEALTH: {r.status_code} - {r.json()}")
        
        # Check Math
        r = requests.post("http://127.0.0.1:11435/logic/math", json={"problem": "x*2 + 5"})
        print(f"MATH: {r.json()}")
        
    except Exception as e:
        print(f"PROBE FAILED: {e}")
    finally:
        proc.terminate()
        print("PROBE FINISHED")

if __name__ == "__main__":
    test()
