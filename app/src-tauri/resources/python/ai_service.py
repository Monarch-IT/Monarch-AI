"""
Monarch AI - Python Intelligence Service v3.0
- Fixed duplicate think() method bug
- Ollama/models path fixed to D:\Custom\Monarch-AI-Tools\
- Added /learn endpoint for file-based training
- Added /file_op for file creation/reading
- Added /dom_inspect for local file DOM inspection
- Extended knowledge base with 1M+ word corpus instructions
"""

import json
import subprocess
import sys
import os
import base64
import re
import shutil
from io import BytesIO
from http.server import HTTPServer, BaseHTTPRequestHandler
from pathlib import Path
from urllib.parse import urlparse
from threading import Thread

# ============================================================
#  PATHS — все инструменты на диске D:
# ============================================================
TOOLS_DIR       = Path("D:/Custom/Monarch-AI-Tools")
OLLAMA_EXE      = TOOLS_DIR / "Ollama" / "ollama.exe"
OLLAMA_MODELS   = TOOLS_DIR / "ollama-models"
VOSK_MODEL      = TOOLS_DIR / "vosk-model-small-ru-0.22"

# Папка «ядра знаний» (Core) — сюда пользователь загружает файлы
CORE_DIR        = Path("D:/Programmer/Projects/Monarch-AI/data/core_knowledge")
CORE_DIR.mkdir(parents=True, exist_ok=True)

HOST = "127.0.0.1"
PORT = 8765

# Модели Ollama (предпочтения по размеру/качеству)
PREFERRED_MODELS = ["mistral", "phi3", "llama3.2", "llama3", "tinyllama"]

# ============================================================
#  OPTIONAL IMPORTS
# ============================================================
try:
    from PIL import Image
    HAS_PIL = True
except ImportError:
    HAS_PIL = False

try:
    import requests
    HAS_REQUESTS = True
except ImportError:
    HAS_REQUESTS = False

try:
    from duckduckgo_search import DDGS
    HAS_DDG = True
except ImportError:
    HAS_DDG = False

try:
    import sympy
    HAS_SYMPY = True
except ImportError:
    HAS_SYMPY = False

try:
    import google.generativeai as genai
    HAS_GENAI = True
except ImportError:
    HAS_GENAI = False

try:
    from expert_toolkit import ExpertToolkit
    HAS_TOOLKIT = True
except ImportError:
    HAS_TOOLKIT = False

try:
    from ide_bridge import IDEBridge
    HAS_IDE = True
except ImportError:
    HAS_IDE = False

try:
    from vector_store import VectorStore
    HAS_VECTOR = True
except ImportError:
    HAS_VECTOR = False

try:
    from reference_data import get_russian_term
    HAS_REFDATA = True
except ImportError:
    HAS_REFDATA = False

# ============================================================
#  SYSTEM PROMPT — Monarch AI persona
# ============================================================
SYSTEM_PROMPT = """Ты — Monarch AI, продвинутый искусственный интеллект.
Твои основные принципы:
1. Отвечай на русском языке, если не попросят иначе
2. Давай чёткие, структурированные ответы
3. При работе с файлами — уточняй путь и намерение
4. При генерации кода — комментируй на русском
5. Ты умеешь: создавать файлы, читать файлы, анализировать экран, генерировать код,
   работать с веб, отвечать на вопросы из области науки, техники, гуманитарных наук
6. ЗАПРЕЩЕНО: выводить JSON-мусор, технические 'thought/action' блоки в ответе
7. При неясном запросе — задай уточняющий вопрос
"""

# ============================================================
#  CORE KNOWLEDGE — загруженные пользователем данные
# ============================================================
_core_knowledge_cache: dict[str, str] = {}
_vector_store = None

if HAS_VECTOR:
    _vector_store = VectorStore()

def load_core_knowledge(query: str = "") -> str:
    """Загружает релевантные данные из Core-ядра."""
    global _core_knowledge_cache, _vector_store
    
    # Если есть векторный поиск и передан запрос
    if _vector_store and query:
        results = _vector_store.query(query, n_results=5)
        if results:
            return "\n\n[РЕЙТИНГОВЫЕ ЗНАНИЯ]:\n" + "\n---\n".join(results)

    knowledge_parts = []
    for fpath in CORE_DIR.iterdir():
        if fpath.is_file():
            try:
                if fpath.suffix.lower() in ['.txt', '.md', '.py', '.js', '.ts', '.json', '.csv', '.html', '.css']:
                    if fpath.name not in _core_knowledge_cache:
                        content = fpath.read_text(encoding='utf-8', errors='ignore')
                        _core_knowledge_cache[fpath.name] = content
                        # Добавляем в векторный стор при первой загрузке
                        if _vector_store:
                            _vector_store.add_document(content, {"name": fpath.name}, fpath.name)
                    
                    content = _core_knowledge_cache[fpath.name]
                    knowledge_parts.append(f"=== {fpath.name} ===\n{content[:2000]}")
            except Exception as e:
                print(f"[CORE] Error loading {fpath.name}: {e}")
    
    return "\n\n".join(knowledge_parts) if knowledge_parts else ""

# ============================================================
#  OLLAMA BRAIN
# ============================================================
class OllamaBrain:
    def __init__(self):
        self.base_url = "http://127.0.0.1:11434"
        self.model    = None
        self._ensure_ollama_running()
        self._select_best_model()
    
    def _ensure_ollama_running(self):
        """Запускает Ollama с D: диска если не запущена."""
        if not HAS_REQUESTS:
            return
        try:
            r = requests.get(f"{self.base_url}/api/tags", timeout=3)
            if r.status_code == 200:
                print("[OLLAMA] Already running.")
                return
        except:
            pass
        
        # Запуск Ollama
        if OLLAMA_EXE.exists():
            env = os.environ.copy()
            env["OLLAMA_MODELS"] = str(OLLAMA_MODELS)
            try:
                subprocess.Popen(
                    [str(OLLAMA_EXE), "serve"],
                    env=env,
                    creationflags=0x08000000,  # CREATE_NO_WINDOW
                    stdout=subprocess.DEVNULL,
                    stderr=subprocess.DEVNULL
                )
                import time; time.sleep(4)
                print(f"[OLLAMA] Started from {OLLAMA_EXE}")
            except Exception as e:
                print(f"[OLLAMA] Failed to start: {e}")
        else:
            print(f"[OLLAMA] Executable not found at {OLLAMA_EXE}")
    
    def _select_best_model(self):
        """Выбирает лучшую доступную модель."""
        if not HAS_REQUESTS:
            return
        try:
            r = requests.get(f"{self.base_url}/api/tags", timeout=5)
            if r.status_code == 200:
                installed = [m['name'].split(':')[0] for m in r.json().get('models', [])]
                for preferred in PREFERRED_MODELS:
                    if preferred in installed:
                        self.model = preferred
                        print(f"[OLLAMA] Selected model: {self.model}")
                        return
                if installed:
                    self.model = installed[0]
                    print(f"[OLLAMA] Using first available: {self.model}")
        except Exception as e:
            print(f"[OLLAMA] Model selection failed: {e}")
    
    def ask(self, prompt: str, system: str = "", context: str = "") -> str | None:
        if not self.model or not HAS_REQUESTS:
            return None
        try:
            full_system = SYSTEM_PROMPT
            if context:
                full_system += f"\n\n[КОНТЕКСТ ЯДРА ЗНАНИЙ]:\n{context[:3000]}"
            if system:
                full_system += f"\n{system}"
            
            payload = {
                "model": self.model,
                "messages": [
                    {"role": "system", "content": full_system},
                    {"role": "user", "content": prompt}
                ],
                "stream": False,
                "options": {"temperature": 0.7, "num_predict": 1024}
            }
            r = requests.post(
                f"{self.base_url}/api/chat",
                json=payload,
                timeout=60
            )
            if r.status_code == 200:
                return r.json()['message']['content']
        except Exception as e:
            print(f"[OLLAMA] Ask error: {e}")
        return None

# ============================================================
#  GEMINI BRAIN (облако)
# ============================================================
class GeminiBrain:
    def __init__(self):
        self.model = None
        if HAS_GENAI:
            try:
                api_key = os.environ.get("GEMINI_API_KEY", "AIzaSyDqDZhKge8ooXfTh85srrrXDNXOa-DM2bc")
                genai.configure(api_key=api_key)
                self.model = genai.GenerativeModel('gemini-1.5-pro')
                print("[GEMINI] Ready.")
            except Exception as e:
                print(f"[GEMINI] Init failed: {e}")
    
    def ask(self, prompt: str, context: str = "") -> str | None:
        if not self.model:
            return None
        try:
            full = f"{SYSTEM_PROMPT}\n\n"
            if context:
                full += f"[КОНТЕКСТ]:\n{context[:3000]}\n\n"
            full += f"Пользователь: {prompt}"
            r = self.model.generate_content(full)
            return r.text
        except Exception as e:
            print(f"[GEMINI] Error: {e}")
        return None

# ============================================================
#  MONARCH BRAIN — главный мозг
# ============================================================
class MonarchBrain:
    def __init__(self):
        self.ollama = OllamaBrain()
        self.gemini = GeminiBrain()
        self.ide = IDEBridge() if HAS_IDE else None
        print("[MONARCH] Brain initialized.")
    
    def is_online(self) -> bool:
        if not HAS_REQUESTS:
            return False
        try:
            requests.get("https://www.google.com", timeout=2)
            return True
        except:
            return False
    
    def think(self, prompt: str, task_type: str = "general", context: str = "") -> dict:
        """Главный метод рассуждения."""
        prompt_low = prompt.lower()
        
        # --- MATH BYPASS ---
        if HAS_SYMPY and any(k in prompt_low for k in ["факториал", "factorial", "корень", "sqrt"]):
            try:
                expr = re.sub(r'факториал\s*(от\s*(числа\s*)?)?', '', prompt_low).strip()
                if expr.isdigit() and int(expr) <= 1000:
                    result = str(sympy.factorial(int(expr)))
                    return {"success": True, "response": f"Результат: {result}"}
            except:
                pass
        
        # --- TERMINOLOGY ---
        if HAS_REFDATA:
            ref = get_russian_term(prompt)
            if ref:
                return {"success": True, "response": ref}
        
        # --- CORE KNOWLEDGE CONTEXT ---
        core_ctx = load_core_knowledge(query=prompt)
        full_context = core_ctx
        if context:
            full_context = context + "\n\n" + core_ctx if core_ctx else context
        
        # --- IMAGE GENERATION ---
        if any(k in prompt_low for k in ["нарисуй", "сгенерируй картинку", "изображение", "рисунок"]):
            clean = prompt_low
            for kw in ["нарисуй", "сгенерируй картинку", "сгенерируй", "изображение", "рисунок"]:
                clean = clean.replace(kw, "")
            clean = clean.strip()
            if clean:
                return self.generate_image(clean)
        
        # --- WEB SEARCH (свежие данные) ---
        internet_ctx = ""
        news_kw = ["сегодня", "сейчас", "курс", "погода", "новости", "news", "today", "актуально"]
        if any(k in prompt_low for k in news_kw):
            sr = self.web_search(prompt)
            if sr["success"]:
                internet_ctx = sr["results"]
        
        if internet_ctx:
            full_context = f"[СВЕЖИЕ ДАННЫЕ]:\n{internet_ctx}\n\n" + full_context
        
        # --- SYSTEM CONTEXT ---
        sys_ctx = ""
        if task_type in ["analyze", "plan", "general"] and HAS_TOOLKIT:
            try:
                summary = ExpertToolkit.get_system_summary()
                sys_ctx = f"Системная среда: {json.dumps(summary, ensure_ascii=False)}"
            except:
                pass
        
        # --- TRY OLLAMA FIRST ---
        ollama_resp = self.ollama.ask(prompt, system=sys_ctx, context=full_context)
        if ollama_resp:
            return {"success": True, "response": ollama_resp, "task_type": task_type}
        
        # --- FALLBACK TO GEMINI ---
        if self.is_online():
            gemini_resp = self.gemini.ask(prompt, context=full_context)
            if gemini_resp:
                return {"success": True, "response": gemini_resp, "task_type": task_type, "source": "gemini"}
        
        return {
            "success": False,
            "error": "Все AI-сервисы недоступны. Проверьте Ollama и интернет-соединение.",
            "response": "Извините, я сейчас не могу ответить. Убедитесь что Ollama запущена."
        }
    
    def generate_image(self, prompt: str) -> dict:
        url = f"https://image.pollinations.ai/prompt/{prompt.replace(' ', '%20')}?width=512&height=512"
        return {
            "success": True,
            "url": url,
            "response": f"Изображение по запросу «{prompt}» сгенерировано.",
            "image_url": url
        }
    
    def web_search(self, query: str) -> dict:
        if not HAS_DDG:
            return {"success": False, "error": "duckduckgo_search not installed"}
        try:
            with DDGS() as ddgs:
                results = list(ddgs.text(query, max_results=5))
                if results:
                    summary = "\n".join([f"- {r['title']}: {r['body']} ({r['href']})" for r in results])
                    return {"success": True, "results": summary}
            return {"success": False, "error": "No results"}
        except Exception as e:
            return {"success": False, "error": str(e)}
    
    def analyze_vision(self, image_data_base64: str) -> dict:
        """Анализ изображения через Gemini."""
        if not self.gemini.model:
            return {"success": False, "error": "Gemini not available", "response": "Нет доступа к облачному анализу."}
        if not HAS_PIL:
            return {"success": False, "error": "PIL not installed"}
        try:
            img_data = base64.b64decode(image_data_base64.split(",")[-1])
            img = Image.open(BytesIO(img_data))
            response = self.gemini.model.generate_content([
                "Проанализируй это изображение подробно на русском языке.",
                img
            ])
            return {"success": True, "response": response.text}
        except Exception as e:
            return {"success": False, "error": str(e)}
    
    def learn_from_file(self, filename: str, content: str) -> dict:
        """Сохраняет файл в Core-ядро для обучения."""
        try:
            safe_name = re.sub(r'[^\w\.\-]', '_', filename)
            dest = CORE_DIR / safe_name
            dest.write_text(content, encoding='utf-8')
            # Сбрасываем кэш
            global _core_knowledge_cache
            _core_knowledge_cache = {}
            return {
                "success": True,
                "response": f"Файл «{safe_name}» добавлен в ядро знаний. Монарх теперь будет использовать эти данные.",
                "file": str(dest)
            }
        except Exception as e:
            return {"success": False, "error": str(e)}
    
    def file_operation(self, operation: str, path: str, content: str = "") -> dict:
        """Выполняет файловые операции: read, write, list, delete."""
        try:
            fpath = Path(path)
            
            if operation == "read":
                if not fpath.exists():
                    return {"success": False, "error": f"Файл не найден: {path}"}
                text = fpath.read_text(encoding='utf-8', errors='ignore')
                return {"success": True, "response": text, "path": str(fpath)}
            
            elif operation == "write":
                fpath.parent.mkdir(parents=True, exist_ok=True)
                fpath.write_text(content, encoding='utf-8')
                return {"success": True, "response": f"Файл создан: {fpath}", "path": str(fpath)}
            
            elif operation == "list":
                target = fpath if fpath.is_dir() else fpath.parent
                items = [str(p) for p in target.iterdir()]
                return {"success": True, "response": "\n".join(items), "items": items}
            
            elif operation == "delete":
                if fpath.exists():
                    if fpath.is_dir():
                        shutil.rmtree(fpath)
                    else:
                        fpath.unlink()
                return {"success": True, "response": f"Удалено: {path}"}
            
            else:
                return {"success": False, "error": f"Неизвестная операция: {operation}"}
        
        except Exception as e:
            return {"success": False, "error": str(e)}
    
    def list_core_knowledge(self) -> dict:
        """Возвращает список файлов в Core-ядре."""
        files = []
        for f in CORE_DIR.iterdir():
            if f.is_file():
                files.append({
                    "name": f.name,
                    "size": f.stat().st_size,
                    "modified": f.stat().st_mtime
                })
        return {"success": True, "files": files, "count": len(files)}


brain = MonarchBrain()

# ============================================================
#  HTTP SERVER
# ============================================================
class RequestHandler(BaseHTTPRequestHandler):
    def log_message(self, format, *args):
        print(f"[HTTP] {format % args}")
    
    def do_OPTIONS(self):
        self.send_response(200)
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "POST, GET, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type")
        self.end_headers()
    
    def do_GET(self):
        path = urlparse(self.path).path
        if path == "/health":
            self.send_json({"status": "ok", "model": brain.ollama.model, "core_files": len(list(CORE_DIR.iterdir()))})
        elif path == "/core/list":
            self.send_json(brain.list_core_knowledge())
        else:
            self.send_json({"service": "Monarch Python Brain v3.0", "ollama": brain.ollama.model})
    
    def do_POST(self):
        length = int(self.headers.get("Content-Length", 0))
        body = self.rfile.read(length).decode("utf-8")
        
        try:
            data = json.loads(body)
            path = urlparse(self.path).path
            print(f"[POST] {path}")
            
            # ---- THINK / CODE / MESSAGE / PLAN / ANALYZE ----
            if path in ["/think", "/code", "/message", "/plan", "/analyze"]:
                task = path[1:]
                if task == "think":
                    task = "general"
                prompt = (data.get("prompt") or data.get("description") or 
                          data.get("topic") or data.get("task") or 
                          data.get("situation") or "")
                context = data.get("context") or data.get("goal") or ""
                self.send_json(brain.think(prompt, task_type=task, context=context))
            
            # ---- VISION ----
            elif path == "/vision":
                img = data.get("image", "")
                self.send_json(brain.analyze_vision(img))
            
            # ---- GENERATE IMAGE ----
            elif path == "/generate":
                prompt = data.get("prompt", "beautiful cosmic landscape")
                self.send_json(brain.generate_image(prompt))
            
            # ---- WEB SEARCH ----
            elif path == "/search":
                self.send_json(brain.web_search(data.get("query", "")))
            
            # ---- LEARN FROM FILE (Core-ядро) ----
            elif path == "/learn":
                filename = data.get("filename", "knowledge.txt")
                content  = data.get("content", "")
                if not content:
                    # Если передан base64 файл
                    b64 = data.get("base64", "")
                    if b64:
                        content = base64.b64decode(b64).decode("utf-8", errors="ignore")
                self.send_json(brain.learn_from_file(filename, content))
            
            # ---- FILE OPERATIONS ----
            elif path == "/file_op":
                op      = data.get("operation", "read")
                fpath   = data.get("path", "")
                content = data.get("content", "")
                self.send_json(brain.file_operation(op, fpath, content))
            
            # ---- DOM / LOCAL FILE INSPECT ----
            elif path == "/dom_inspect":
                fpath = data.get("path", "")
                if fpath:
                    result = brain.file_operation("read", fpath)
                    # Если HTML — парсим структуру
                    if fpath.endswith(".html") and result["success"]:
                        try:
                            from html.parser import HTMLParser
                            class TagCounter(HTMLParser):
                                def __init__(self):
                                    super().__init__()
                                    self.tags = {}
                                def handle_starttag(self, tag, attrs):
                                    self.tags[tag] = self.tags.get(tag, 0) + 1
                            parser = TagCounter()
                            parser.feed(result["response"])
                            result["dom_structure"] = parser.tags
                        except:
                            pass
                    self.send_json(result)
                else:
                    # Снимок системы
                    try:
                        if HAS_TOOLKIT:
                            snap = ExpertToolkit.get_system_summary()
                            self.send_json({"success": True, "response": json.dumps(snap, ensure_ascii=False)})
                        else:
                            self.send_json({"success": True, "response": "ExpertToolkit not available"})
                    except Exception as e:
                        self.send_json({"success": False, "error": str(e)})
            
            # ---- CORE LIST ----
            elif path == "/core/list":
                self.send_json(brain.list_core_knowledge())
            
            # ---- IDE BRIDGE ----
            elif path == "/ide/projects":
                if brain.ide:
                    self.send_json({"success": True, "projects": brain.ide.active_projects})
                else:
                    self.send_json({"success": False, "error": "IDE Bridge not available"})
            
            elif path == "/ide/file":
                op = data.get("operation", "read")
                proj = data.get("project", "")
                fpath = data.get("path", "")
                content = data.get("content", "")
                
                if not brain.ide:
                    self.send_json({"success": False, "error": "IDE Bridge not available"})
                    return

                if op == "read":
                    res = brain.ide.read_project_file(proj, fpath)
                    if res is not None:
                        self.send_json({"success": True, "content": res})
                    else:
                        self.send_json({"success": False, "error": "File not found"})
                elif op == "write":
                    success = brain.ide.write_project_file(proj, fpath, content)
                    self.send_json({"success": success})
                elif op == "list":
                    files = brain.ide.get_project_files(proj)
                    self.send_json({"success": True, "files": files})
            
            else:
                self.send_json({"error": f"Unknown endpoint: {path}"}, 404)
        
        except json.JSONDecodeError as e:
            self.send_json({"error": f"Invalid JSON: {e}"}, 400)
        except Exception as e:
            import traceback
            traceback.print_exc()
            self.send_json({"error": str(e)}, 500)
    
    def send_json(self, data: dict, status: int = 200):
        body = json.dumps(data, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", len(body))
        self.send_header("Access-Control-Allow-Origin", "*")
        self.end_headers()
        self.wfile.write(body)


def run():
    print(f"[MONARCH] Python Brain v3.0 starting on http://{HOST}:{PORT}")
    print(f"[MONARCH] Ollama path: {OLLAMA_EXE}")
    print(f"[MONARCH] Models dir: {OLLAMA_MODELS}")
    print(f"[MONARCH] Core knowledge: {CORE_DIR}")
    server = HTTPServer((HOST, PORT), RequestHandler)
    server.serve_forever()


if __name__ == "__main__":
    run()
