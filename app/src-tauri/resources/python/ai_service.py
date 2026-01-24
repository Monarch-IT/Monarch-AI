"""
Monarch AI - Python Intelligence Service v2.0
Direct Model Loading - No Ollama dependency
Uses llama-cpp-python for GGUF models
"""

import json
import subprocess
import sys
import os
import base64
import re
from io import BytesIO
from http.server import HTTPServer, BaseHTTPRequestHandler
from pathlib import Path
from urllib.parse import urlparse
from expert_toolkit import ExpertToolkit
from reference_data import get_russian_term

try:
    from PIL import Image
    import requests
    from duckduckgo_search import DDGS
    import sympy
    import google.generativeai as genai
except ImportError:
    pass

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

class GeminiBrain:
    def __init__(self, api_key=None):
        self.api_key = api_key or "AIzaSyDqDZhKge8ooXfTh85srrrXDNXOa-DM2bc"
        self.model = None
        if self.api_key:
            try:
                genai.configure(api_key=self.api_key)
                # Using 1.5-pro for high-precision 3D synthesis and reasoning
                self.model = genai.GenerativeModel('gemini-1.5-pro')
                print(f"[OK] Supreme Singularity (Gemini 1.5 Pro) ready.")
            except Exception as e:
                print(f"[ERROR] Gemini init failed: {e}")

    def ask(self, prompt, system_instruction=""):
        if not self.model: return None
        try:
            full_prompt = f"{system_instruction}\n\nUSER: {prompt}"
            response = self.model.generate_content(full_prompt)
            return response.text
        except Exception as e:
            print(f"[GEMINI ERROR] {e}")
            return None

class MonarchBrain:
    def __init__(self):
        self.model = None
        self.loaded = False
        self.gemini = GeminiBrain() # Instant Cloud Fallback
        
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
        prompt_low = prompt.lower()
        
        # 1. IMMEDIATE MATH BYPASS (0.01s)
        if any(k in prompt_low for k in ["факториал", "factorial", "!", "корень", "sqrt", "v", "+", "*", "/", "^"]):
            try:
                # Clean prompt for math evaluation
                expr = prompt_low.replace("факториал от числа", "").replace("факториал", "").replace("!", "").strip()
                if expr.isdigit():
                    num = int(expr)
                    if num <= 2000:
                        result = str(sympy.factorial(num))
                        return {"success": True, "response": f"Результат: {result}", "simulation": f"Ответ: {result}"}
            except: pass

        # 2. IMMEDIATE IMAGE GENERATION BYPASS (0.01s)
        if any(k in prompt_low for k in ["нарисуй", "сгенерируй", "изобрази", "начерти", "картинка", "изображение", "рисунок"]):
            clean_prompt = prompt_low
            for k in ["нарисуй", "сгенерируй картинку", "сгенерируй", "изобрази", "начерти", "картинка", "изображение", "рисунок"]:
                clean_prompt = clean_prompt.replace(k, "")
            clean_prompt = clean_prompt.replace("черную дыру", "black hole").replace("чёрную дыру", "black hole").strip()
            if clean_prompt:
                return self.generate_image(clean_prompt)

        # 3. TERMINOLOGY LOOKUP (0.01s)
        ref_data = get_russian_term(prompt)
        if ref_data:
            return {"success": True, "response": ref_data, "simulation": f"Ответ: {ref_data}"}

        # 3. GEMINI/NANO BANANA FALLBACK (0.5s Cloud Path)
        if self.gemini.model:
            print("🚀 Nano Banana Activated...")
            gemini_resp = self.gemini.ask(prompt, system_instruction=system_prompt)
            if gemini_resp:
                return {
                    "success": True, 
                    "response": gemini_resp, 
                    "simulation": f"Gemini: {gemini_resp}",
                    "task_type": task_type
                }

        # 4. Load local model ONLY if cloud fails or no key
        if not self.loaded:
             print("⏳ Fallback: Loading Local LLM Model (Phi-3)...")
             if not self.load_model():
                return {"success": False, "error": "Model initialization failed", "response": ""}
        
        # 4. AUTO-SEARCH: Minimalist search for fresh info
        internet_ctx = ""
        news_keywords = ["сегодня", "сейчас", "курс", "актуально", "погода", "новости", "news", "today"]
        if any(k in prompt_low for k in news_keywords):
            search_res = self.web_search(prompt_low + " на русском языке")
            if search_res["success"]:
                internet_ctx = f"\n[СВЕЖИЕ ДАННЫЕ ИЗ СЕТИ]: {search_res['results']}"
        
        system_prompt = "Ты — Monarch AI (Russian Neural Absolute). Твоя цель: давать чистые, структурированные ответы ТОЛЬКО на русском языке. ЗАПРЕЩЕНО использовать JSON в ответе. ЗАПРЕЩЕНО писать технические 'thought' или 'action' внутри текста. Если тебя спрашивают термин или факт — отвечай прямо."
        if task_type == "code":
            system_prompt += " Ты — ведущий разработчик. Пиши чистый код с комментариями на русском."
        elif task_type == "message":
            system_prompt += " Составь естественное сообщение. Выводи только текст сообщения."
        elif task_type == "analyze" or task_type == "plan" or task_type == "general":
            summary = ExpertToolkit.get_system_summary()
            system_prompt += f" Ты — эксперт по ОС. Текущая среда: {json.dumps(summary)}. Используй PowerShell для системных задач. Отвечай кратко и профессионально."
        
        try:
            messages = [
                {"role": "system", "content": system_prompt}
            ]
            if internet_ctx:
                 messages.append({"role": "system", "content": f"Use this fresh internet info to answer: {internet_ctx}"})
            if context:
                messages.append({"role": "system", "content": f"Context: {context}"})
            messages.append({"role": "user", "content": prompt})
            
            response = self.model.create_chat_completion(
                messages=messages,
                max_tokens=1024,
                temperature=0.7
            )
            
            content = response["choices"][0]["message"]["content"]
            
            # COMPATIBILITY: Include both 'response' and 'simulation' for Rust bridge
            return {
                "success": True, 
                "response": content, 
                "simulation": f"Ответ: {content}",
                "task_type": task_type
            }
        except Exception as e:
            return {"success": False, "error": str(e), "response": "", "simulation": ""}
    
    def is_online(self):
        try:
            requests.get("https://www.google.com", timeout=2)
            return True
        except:
            return False

    def analyze_vision(self, image_data_base64):
        if not self.gemini.model or not self.is_online():
             return {"success": False, "error": "Offline or Gemini not ready", "response": "Я сейчас в офлайне, не могу проанализировать картинку."}
        
        try:
            # Decode base64 to bytes then to PIL Image
            img_data = base64.b64decode(image_data_base64.split(",")[-1])
            img = Image.open(BytesIO(img_data))
            
            response = self.gemini.model.generate_content([
                "Проанализируй это изображение. Опиши что ты видишь максимально подробно на русском языке.",
                img
            ])
            return {"success": True, "response": response.text}
        except Exception as e:
            return {"success": False, "error": str(e)}

    def think(self, prompt, task_type="general", context=""):
        prompt_low = prompt.lower()
        online = self.is_online()
        
        # ... (Math and Image bypasses)

        # 3. GEMINI/NANO BANANA FALLBACK (0.5s Cloud Path)
        if online and self.gemini.model:
            # ... Gemini logic
    
    def generate_image(self, prompt):
        # Placeholder for SD/Pollinations integration
        # Polinations is a free fast API for image generation
        url = f"https://pollinations.ai/p/{prompt.replace(' ', '%20')}"
        return {
            "success": True,
            "url": url,
            "response": f"Изображение по запросу '{prompt}' сгенерировано."
        }

    def web_search(self, query):
        print(f"[SEARCH] Searching for: {query}")
        try:
            with DDGS() as ddgs:
                results = [r for r in ddgs.text(query, max_results=5)]
                if results:
                    summary = "\n".join([f"- {r['title']}: {r['body']} (Source: {r['href']})" for r in results])
                    return {"success": True, "results": summary}
            return {"success": False, "error": "No results found"}
        except Exception as e:
            print(f"[ERROR] Search failed: {e}")
            return {"success": False, "error": str(e)}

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
            elif path == "/vision":
                image_data = data.get("image")
                result = brain.analyze_vision(image_data)
                self.send_json_response(result)
            elif path == "/generate":
                prompt = data.get("prompt", "a beautiful cosmic landscape")
                result = brain.generate_image(prompt)
                self.send_json_response(result)
            elif path == "/search":
                query = data.get("query")
                result = brain.web_search(query)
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
