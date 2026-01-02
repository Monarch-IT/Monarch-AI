import requests
import time
import subprocess
import sys

def test_cortex():
    print("Launching Cortex Server...")
    # Start server
    proc = subprocess.Popen([sys.executable, "neural_engine/server.py"], cwd="d:/Projects/Monarch-AI")
    
    try:
        print("Waiting for server startup (10s)...")
        time.sleep(10)
        
        # 1. Health Check
        print("\nTesting /health...")
        try:
            resp = requests.get("http://127.0.0.1:11435/health")
            print(f"Status: {resp.status_code}")
            print(f"Body: {resp.json()}")
        except Exception as e:
            print(f"Health Check Failed: {e}")

        # 2. Math Check (SymPy)
        print("\nTesting /logic/math (Neuro-Symbolic)...")
        try:
             # Test: Derivative of x^2
            payload = {"problem": "diff(x**2, x)"}
            start = time.time()
            resp = requests.post("http://127.0.0.1:11435/logic/math", json=payload)
            print(f"Time: {time.time() - start:.2f}s")
            print(f"Response: {resp.json()}")
        except Exception as e:
            print(f"Math Check Failed: {e}")

        # 3. Literary Check (DistilGPT2 - First Run might be slow due to download)
        print("\nTesting /imaginarium/literary (DistilGPT2)...")
        print("   (This triggers model loading, might take time)")
        try:
            payload = {"prompt": "The future of AI is"}
            start = time.time()
            resp = requests.post("http://127.0.0.1:11435/imaginarium/literary", json=payload)
            print(f"Time: {time.time() - start:.2f}s")
            print(f"Response: {resp.json()}")
        except Exception as e:
            print(f"Literary Check Failed: {e}")

        # 4. Evolution Check
        print("\nTesting /cortex/evolve (Self-Improvement)...")
        try:
            payload = {"code": "print('Hello from the Sandbox!')", "purpose": "Test evolution"}
            resp = requests.post("http://127.0.0.1:11435/cortex/evolve", json=payload)
            print(f"Response: {resp.json()}")
        except Exception as e:
            print(f"Evolution Check Failed: {e}")

        # 5. Inspection Check
        print("\nTesting /control/inspect_process (DPI)...")
        try:
            resp = requests.post("http://127.0.0.1:11435/control/inspect_process", json={})
            print(f"Response: {resp.json()}")
        except Exception as e:
            print(f"Inspection Check Failed: {e}")

    finally:
        print("\nTerminating Server...")
        proc.terminate()
        proc.wait()

if __name__ == "__main__":
    test_cortex()
