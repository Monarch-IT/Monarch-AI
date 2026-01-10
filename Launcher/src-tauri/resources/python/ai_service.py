"""
Monarch AI - Python Intelligence Service v2.0
Direct Model Loading - No Ollama dependency
Uses llama-cpp-python for GGUF models
"""

import json
import subprocess
import sys
import os
from http.server import HTTPServer, BaseHTTPRequestHandler
from pathlib import Path
from urllib.parse import urlparse

HOST = "127.0.0.1"
PORT = 8765
MODELS_DIR = Path(__file__).parent / "models"
DEFAULT_MODEL_REPO = "TheBloke/TinyLlama-1.1B-Chat-v1.0-GGUF"
DEFAULT_MODEL_FILE = "tinyllama-1.1b-chat-v1.0.Q4_K_M.gguf"

def install_deps():
    pkgs = ["llama-cpp-python", "huggingface-hub"]
    for pkg in pkgs:
        try:
            name = pkg.replace("-", "_")
            __import__(name)
        except ImportError:
            print(f"[INSTALL] Installing {pkg}...")
            # Try to use pre-built wheels for Windows
            cmd = [sys.executable, "-m", "pip", "install", pkg, "--prefer-binary"]
            if pkg == "llama-cpp-python":
                 cmd.extend(["--extra-index-url", "https://abetlen.github.io/llama-cpp-python/whl/cpu"])
            subprocess.check_call(cmd)

# Ensure dependencies are available before importing
install_deps()

from llama_cpp import Llama
from huggingface_hub import hf_hub_download

class MonarchBrain:
    def __init__(self):
        self.model = None
        self.loaded = False
        
    def download_model(self):
        MODELS_DIR.mkdir(exist_ok=True)
        local_path = MODELS_DIR / DEFAULT_MODEL_FILE
        if local_path.exists():
            print(f"[OK] Model found: {local_path}")
            return str(local_path)
        
        print(f"[DOWNLOAD] Downloading {DEFAULT_MODEL_FILE} from HF...")
        return hf_hub_download(
            repo_id=DEFAULT_MODEL_REPO,
            filename=DEFAULT_MODEL_FILE,
            local_dir=str(MODELS_DIR),
            local_dir_use_symlinks=False
        )
    
    def load_model(self, path=None):
        if self.loaded:
            return True
        try:
            if path is None:
                gguf_files = list(MODELS_DIR.glob("*.gguf"))
                if gguf_files:
                    path = str(gguf_files[0])
                else:
                    path = self.download_model()
            
            print(f"[LOAD] Loading: {path}")
            # n_gpu_layers=0 for CPU compatibility, set to -1 for auto GPU
            self.model = Llama(
                model_path=path,
                n_ctx=2048,
                n_gpu_layers=0,
                verbose=False
            )
            self.loaded = True
            print("[OK] Model ready!")
            return True
        except Exception as e:
            print(f"[ERROR] Failed to load model: {e}")
            return False
    
    def think(self, prompt, task_type="general", context=""):
        if not self.loaded and not self.load_model():
            return {"success": False, "error": "Model initialization failed", "response": ""}
        
        system_prompt = "You are Monarch AI, a sophisticated assistant. Always respond in Russian."
        if task_type == "code":
            system_prompt += " You are a senior developer. Write clean, documented code. Use Russian comments."
        elif task_type == "message":
            system_prompt += " Compose a natural human-like message. Only output the message text."
        
        try:
            messages = [
                {"role": "system", "content": system_prompt}
            ]
            if context:
                messages.append({"role": "system", "content": f"Context: {context}"})
            messages.append({"role": "user", "content": prompt})
            
            response = self.model.create_chat_completion(
                messages=messages,
                max_tokens=1024,
                temperature=0.7
            )
            
            content = response["choices"][0]["message"]["content"]
            return {"success": True, "response": content, "task_type": task_type}
        except Exception as e:
            return {"success": False, "error": str(e), "response": ""}

brain = MonarchBrain()

class RequestHandler(BaseHTTPRequestHandler):
    def do_POST(self):
        content_length = int(self.headers.get("Content-Length", 0))
        body = self.rfile.read(content_length).decode("utf-8")
        
        try:
            data = json.loads(body)
            path = urlparse(self.path).path
            print(f"[POST] {path} request received")
            
            if path in ["/think", "/code", "/message", "/plan", "/analyze"]:
                task = path[1:]
                if task == "think": task = "general"
                
                prompt = data.get("prompt") or data.get("description") or data.get("topic") or data.get("task") or data.get("situation") or ""
                context = data.get("context") or data.get("goal") or ""
                
                result = brain.think(prompt, task_type=task, context=context)
                self.send_json_response(result)
            else:
                self.send_json_response({"error": f"Endpoint {path} not found"}, 404)
        except Exception as e:
            import traceback
            traceback.print_exc()
            self.send_json_response({"error": str(e), "traceback": traceback.format_exc()}, 500)

    def do_GET(self):
        path = urlparse(self.path).path
        if path == "/health":
            self.send_json_response({"status": "ok", "loaded": brain.loaded})
        else:
            self.send_json_response({"service": "Monarch Python AI v2"})

    def send_json_response(self, data, status=200):
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Access-Control-Allow-Origin", "*")
        self.end_headers()
        self.wfile.write(json.dumps(data, ensure_ascii=False).encode("utf-8"))

    def do_OPTIONS(self):
        self.send_response(200)
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "POST, GET, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type")
        self.end_headers()

def run():
    print(f"[INFO] Monarch Python Brain at http://{HOST}:{PORT}")
    server = HTTPServer((HOST, PORT), RequestHandler)
    server.serve_forever()

if __name__ == "__main__":
    run()

if __name__ == "__main__":
    run()
