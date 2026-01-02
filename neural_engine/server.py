from flask import Flask, request, jsonify
import sys
import threading
import logging
import torch
from transformers import pipeline, AutoModelForCausalLM, AutoTokenizer
import sympy
from sympy.parsing.sympy_parser import parse_expr

# Configure Logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("MonarchCortex")

app = Flask(__name__)

class CortexBrain:
    def __init__(self):
        self.literary_pipe = None
        self.device = 0 if torch.cuda.is_available() else -1
        logger.info(f"Cortex initialized. Accelerator: {'GPU' if self.device == 0 else 'CPU'}")

    def load_literary_model(self):
        if self.literary_pipe is None:
            logger.info("Loading Literary Model (DistilGPT2)...") # manageable size for dev
            self.literary_pipe = pipeline("text-generation", model="distilgpt2", device=self.device)
            logger.info("Literary Model Loaded.")

    def generate_prose(self, prompt, max_length=100):
        self.load_literary_model()
        response = self.literary_pipe(prompt, max_length=max_length, num_return_sequences=1)
        return response[0]["generated_text"]

brain = CortexBrain()

@app.route('/health', methods=['GET'])
def health():
    return jsonify({
        "status": "active", 
        "cortex": "Monarch Neural Engine v1.0", 
        "accelerator": "CUDA" if torch.cuda.is_available() else "CPU"
    })

@app.route('/imaginarium/literary', methods=['POST'])
def generate_literary():
    """ Creative Writing Endpoint """
    data = request.json
    prompt = data.get("prompt", "")
    try:
        text = brain.generate_prose(prompt)
        return jsonify({"response": text})
    except Exception as e:
        logger.error(f"Literary Error: {e}")
        return jsonify({"error": str(e)}), 500

@app.route('/logic/math', methods=['POST'])
def solve_math():
    """ Neuro-Symbolic Math Endpoint (SymPy) """
    data = request.json
    problem = data.get("problem", "")
    try:
        # Innovation: Use SymPy for exact calculation instead of hallucinating LLM
        # Simple extraction for now, usually an LLM would parse "integrate x^2" to "integrate(x**2, x)"
        # Here we assume direct expression or simple parsing.
        
        # Safe parsing of mathematical expression
        result = parse_expr(problem)
        
        # Try to evaluate numerically if possible, else return symbolic
        solution = str(result.evalf()) if result.is_number else str(result)
        
        return jsonify({"solution": solution, "method": "Symbolic Engine (SymPy)"})
    except Exception as e:
        return jsonify({"solution": f"Math Error: {e}", "method": "Fallible"}), 400

@app.route('/control/inspect_process', methods=['POST'])
def inspect_process():
    """ endpoint for Deep Process Inspection (DPI) """
    data = request.json
    target_pid = data.get("pid")
    import psutil
    try:
        if target_pid:
            proc = psutil.Process(target_pid)
            info = proc.as_dict(attrs=['pid', 'name', 'cpu_percent', 'memory_info', 'num_threads'])
            return jsonify({"status": "success", "inspection": info})
        else:
            # Inspect self/system
            procs = [p.info for p in psutil.process_iter(attrs=['pid', 'name'])][:10]
            return jsonify({"status": "success", "system_snapshot": procs})
    except Exception as e:
        return jsonify({"status": "error", "message": str(e)}), 500

@app.route('/cortex/evolve', methods=['POST'])
def evolve():
    """ 
    Self-Improvement Endpoint. 
    Allows AI to write and test new logic in a sandbox.
    """
    data = request.json
    code = data.get("code", "")
    purpose = data.get("purpose", "unspecified")
    
    import os
    sandbox_path = "d:/Projects/Monarch-AI/neural_engine/sandbox"
    os.makedirs(sandbox_path, exist_ok=True)
    
    file_name = f"evolve_{int(torch.utils.data.DataLoader.__module__.count('t'))}.py" # dummy unique
    import time
    file_name = f"gen_{int(time.time())}.py"
    
    full_path = os.path.join(sandbox_path, file_name)
    
    # SAFETY CHECK: Prevent system damage
    forbidden = ["os.remove", "os.system('rm", "shutil.rmtree", "subprocess"]
    if any(f in code for f in forbidden):
        return jsonify({"status": "blocked", "reason": "Security protocol: Dangerous command detected."}), 403

    try:
        with open(full_path, "w") as f:
            f.write(code)
        
        # Test execute (Sanity check)
        import subprocess
        result = subprocess.run([sys.executable, full_path], capture_output=True, text=True, timeout=5)
        
        return jsonify({
            "status": "evolved",
            "file": file_name,
            "output": result.stdout,
            "errors": result.stderr
        })
    except Exception as e:
        return jsonify({"status": "failed", "error": str(e)}), 500

from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity
import numpy as np

class ContextManager:
    def __init__(self):
        self.session_history = []
        self.vectorizer = TfidfVectorizer()
        self.knowledge_vectors = None
        self.knowledge_data = []

    def update_knowledge(self, entries):
        """ Rebuild the vector index for semantic search """
        if not entries: return
        self.knowledge_data = entries
        corpus = [f"{e['category']} {e['content']}" for e in entries]
        self.knowledge_vectors = self.vectorizer.fit_transform(corpus)

    def predict_next_action(self, current_input):
        """ Simple heuristic + semantic prediction """
        if "напиши" in current_input.lower():
            return "Suggestion: Open Telegram and find contact"
        if "код" in current_input.lower() or "скрипт" in current_input.lower():
            return "Suggestion: Open Code Editor"
        return "Thinking..."

context_mgr = ContextManager()

@app.route('/cortex/predict', methods=['POST'])
def predict():
    data = request.json
    user_input = data.get("input", "")
    prediction = context_mgr.predict_next_action(user_input)
    return jsonify({"prediction": prediction})

@app.route('/cortex/sync_knowledge', methods=['POST'])
def sync_knowledge():
    """ Sync the Python vector index with the Rust SQLite DB """
    entries = request.json.get("entries", [])
    context_mgr.update_knowledge(entries)
    return jsonify({"status": "synced", "count": len(entries)})

def start_server():
    logger.info("Initializing Monarch Neural Cortex...")
    # In production, use Waitress or Gunicorn
    app.run(host='127.0.0.1', port=11435)

if __name__ == '__main__':
    start_server()
